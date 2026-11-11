import * as THREE from 'three';
import { WEAPONS, ZOMBIES, AMMO } from './config.js';
import { state, save, recordKill } from './economy.js';
import { segmentSolidHit } from './city.js';
import { PARTS } from './zombies.js';
import * as audio from './audio.js';
import * as ui from './ui.js';
import { icon } from './icons.js';
import { buildViewModel, animateViewModel } from './viewmodels.js';

const G = 9.81;
const ZERO_RANGE = 150;
const BASE_SWAY = 0.0012;
const BASE_FOV = 70;
const MAX_BULLET_LIFE = 6;

export function weaponStats(id) {
  const w = WEAPONS[id];
  const m = state.mods[id] || {};
  const zoom = w.zoom.slice();
  if (m.scope) zoom[zoom.length - 1] += 2 * m.scope;
  const stock = Math.pow(0.8, m.stock || 0);
  return {
    id,
    name: w.name,
    ammo: w.ammo,
    damage: w.damage * (1 + 0.2 * (m.barrel || 0)),
    cooldown: w.cooldown * Math.pow(0.85, m.trigger || 0),
    mag: Math.ceil(w.mag * (1 + 0.25 * (m.mag || 0))),
    reload: w.reload * (state.upgrades.reloadBench ? 0.8 : 1),
    velocity: w.velocity,
    zoom,
    sway: w.sway * stock * (state.upgrades.tripod ? 0.85 : 1),
    spread: w.spread * stock,
    silent: w.silent,
    auto: !!w.auto,
    heavy: w.ammo === '50' || w.ammo === 'cell',
    color: w.color,
    length: w.length,
  };
}

export function fovFor(zoom) {
  const t = Math.tan((BASE_FOV * Math.PI) / 360) / zoom;
  return (2 * Math.atan(t) * 180) / Math.PI;
}

const bulletGeo = new THREE.BoxGeometry(0.03, 0.03, 0.45);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffe39a });
const fxGeo = new THREE.SphereGeometry(0.12, 6, 4);
const fxMats = {};
function fxMat(hex) {
  if (!fxMats[hex]) fxMats[hex] = new THREE.MeshBasicMaterial({ color: hex });
  return fxMats[hex];
}

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));

export class Combat {
  constructor(scene, camera, player, zombies) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.zombies = zombies;
    this.bullets = [];
    this.effects = [];
    this.loaded = {};
    this.reloadT = 0;
    this.cd = 0;
    this.scoped = false;
    this.zoomIdx = 0;
    this.zoom = 1;
    this.recoil = 0;
    this.breath = 0;
    this.breathing = false;
    this.t = 0;
    this.sway = { yaw: 0, pitch: 0 };
    this.vm = null;
    this.current = state.owned[state.equipped] ? state.equipped : 'hunter';
    this.refresh();
    this.equip(this.current, true);
  }

  get stats() {
    return this._stats;
  }

  refresh() {
    this._stats = weaponStats(this.current);
    this.breathMax = 4 + (state.upgrades.tripod ? 3 : 0);
    if (this.loaded[this.current] === undefined) this.loaded[this.current] = this._stats.mag;
    this.loaded[this.current] = Math.min(this.loaded[this.current], this._stats.mag);
  }

  refreshAll() {
    for (const id of Object.keys(WEAPONS)) {
      if (id === this.current) continue;
      if (this.loaded[id] !== undefined) this.loaded[id] = Math.min(this.loaded[id], weaponStats(id).mag);
    }
    this.refresh();
    this.setViewModel();
  }

  equip(id, silent = false) {
    if (!state.owned[id]) return false;
    if (this.current !== id || silent) {
      this.current = id;
      this.reloadT = 0;
      this.scoped = false;
      this.zoomIdx = 0;
      this.refresh();
      this.setViewModel();
      state.equipped = id;
      save();
      if (!silent) ui.notify(`Equipped ${this._stats.name}`);
    }
    return true;
  }

  setViewModel() {
    if (this.vm) this.camera.remove(this.vm.group);
    this.vm = buildViewModel(this.current);
    this.camera.add(this.vm.group);
  }

  toggleScope() {
    if (this.scoped) {
      this.scoped = false;
      return;
    }
    this.scoped = true;
    this.zoomIdx = 0;
  }

  cycleZoom(dir) {
    if (!this.scoped) return;
    const n = this._stats.zoom.length;
    this.zoomIdx = (this.zoomIdx + (dir > 0 ? 1 : -1) + n) % n;
  }

  sensMult() {
    return this.zoom > 1 ? 1 / Math.pow(this.zoom, 0.7) : 1;
  }

  reload() {
    const s = this._stats;
    if (this.reloadT > 0 || this.loaded[this.current] >= s.mag) return;
    if (!state.ammo[s.ammo]) {
      ui.notify(`No ${AMMO[s.ammo].name} ammo. Craft some at the workbench.`, 'warn');
      audio.empty();
      return;
    }
    this.reloadT = s.reload;
    this.reloadTotal = s.reload;
    audio.reload();
  }

  finishReload() {
    const s = this._stats;
    const need = s.mag - this.loaded[this.current];
    const take = Math.min(need, state.ammo[s.ammo]);
    this.loaded[this.current] += take;
    state.ammo[s.ammo] -= take;
    save();
  }

  fire() {
    const s = this._stats;
    if (this.reloadT > 0 || this.cd > 0) return false;
    if (this.loaded[this.current] <= 0) {
      if (state.ammo[s.ammo] > 0) this.reload();
      else {
        audio.empty();
        ui.notify(`Out of ${AMMO[s.ammo].name} ammo`, 'warn');
        this.cd = 0.3;
      }
      return false;
    }
    this.loaded[this.current]--;
    this.cd = s.cooldown;
    this.vm.shotT = 0;
    state.stats.shots++;

    const hipMult = this.scoped ? 1 : 2.5;
    const rx = rand(-1, 1) * s.spread * hipMult;
    const ry = rand(-1, 1) * s.spread * hipMult;
    const lift = (0.5 * G * ZERO_RANGE) / (s.velocity * s.velocity);
    const yaw = this.player.yaw + this.sway.yaw + rx;
    const pitch = this.player.pitch + this.recoil + this.sway.pitch + ry + lift;
    const dir = forward(yaw, pitch);
    this.recoil = Math.min(0.08, this.recoil + 0.012 * Math.min(1, s.damage / 150) + 0.003);
    const v = dir.multiplyScalar(s.velocity);
    const origin = new THREE.Vector3(this.player.x, this.player.viewFeet + this.player.eye, this.player.z);
    const mesh = new THREE.Mesh(bulletGeo, bulletMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.bullets.push({ p: origin.clone(), origin, v, mesh, life: 0, damage: s.damage });

    audio.shot(s.silent, s.heavy);
    if (!s.silent) this.zombies.alertAt(this.player.x, this.player.z, 220);
    return true;
  }

  update(dt, { holding, fireHeld, playing, moving, sprinting }) {
    const s = this._stats;
    this.t += dt;
    this.cd = Math.max(0, this.cd - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        this.finishReload();
      }
    }

    this.breathing = playing && holding && this.scoped && this.breath > 0;
    if (this.breathing) this.breath = Math.max(0, this.breath - dt);
    else this.breath = Math.min(this.breathMax, this.breath + dt * 0.8);

    if (playing && fireHeld && s.auto) this.fire();

    const moveMult = sprinting ? 3 : moving ? 1.6 : 1;
    const amp = s.sway * BASE_SWAY * (this.scoped ? 1 : 2.5) * (this.breathing ? 0.25 : 1) * moveMult;
    const t = this.t;
    this.sway.yaw = amp * (Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9 + 1.3) * 0.3 + Math.sin(t * 4.3) * 0.1);
    this.sway.pitch = amp * (Math.sin(t * 0.9 + 2) * 0.6 + Math.sin(t * 2.7) * 0.3 + Math.sin(t * 5.7 + 0.5) * 0.12);
    this.recoil *= Math.exp(-dt * 9);

    this.zoom = this.scoped ? s.zoom[this.zoomIdx] : 1;
    const fov = this.zoom > 1 ? fovFor(this.zoom) : BASE_FOV;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const reloadProgress = this.reloadT > 0 ? 1 - this.reloadT / this.reloadTotal : 0;
    animateViewModel(this.vm, dt, { recoil: this.recoil, reloadProgress, scoped: this.scoped, sprinting });
    this.player.applyCamera(this.recoil + this.sway.pitch, this.sway.yaw);

    this.updateBullets(dt);
    this.updateEffects(dt);
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life += dt;
      b.v.y -= G * dt;
      const d = b.v.clone().multiplyScalar(dt);
      const p1 = b.p.clone().add(d);

      let best = Infinity;
      let hit = null;
      const st = segmentSolidHit(b.p, p1);
      if (st <= 1 && st < best) {
        best = st;
        hit = { kind: 'solid' };
      }
      const zh = this.zombies.segmentHit(b.p, d);
      if (zh.z && zh.t <= 1 && zh.t < best) {
        best = zh.t;
        hit = { kind: 'zombie', z: zh.z, part: zh.part };
      }
      if (p1.y < 0) {
        const tg = b.p.y / (b.p.y - p1.y);
        if (tg >= 0 && tg <= 1 && tg < best) {
          best = tg;
          hit = { kind: 'ground' };
        }
      }

      if (hit) {
        const hp = b.p.clone().addScaledVector(d, best);
        this.onImpact(b, hit, hp);
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
        continue;
      }

      b.p.copy(p1);
      b.mesh.position.copy(b.p);
      b.mesh.lookAt(b.p.x + b.v.x, b.p.y + b.v.y, b.p.z + b.v.z);
      if (b.life > MAX_BULLET_LIFE) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  onImpact(b, hit, hp) {
    if (hit.kind !== 'zombie') {
      this.spawnFx(hp, 0x9a8a6a, 0.4);
      audio.impact();
      return;
    }
    const z = hit.z;
    const head = hit.part === 'head';
    const mult = PARTS[hit.part].mult;
    z.hp -= b.damage * mult;
    const dist = b.origin.distanceTo(hp);
    this.spawnFx(hp, 0x8a1010, 0.5);

    if (z.hp > 0) {
      this.zombies.flinch(z, this.player.x, this.player.z, 8);
      ui.hitMarker(false);
      return;
    }
    this.zombies.kill(z);
    audio.kill();
    ui.hitMarker(true);
    const def = ZOMBIES[z.type];
    const reward = Math.round(randInt(def.money[0], def.money[1]) * (1 + dist / 250) * (head ? 2 : 1));
    state.money += reward;
    state.stats.earned += reward;
    recordKill(z.type, head, dist);
    const gains = [];
    for (const [res, [lo, hi]] of Object.entries(def.drops)) {
      const n = randInt(lo, hi);
      if (n > 0) {
        state.resources[res] = (state.resources[res] || 0) + n;
        gains.push(`<span class="gain">+${n} ${icon(res)}</span>`);
      }
    }
    save();
    ui.killText(`+$${reward}${head ? ' HEADSHOT' : ''}  ·  ${Math.round(dist)} m`, head);
    if (gains.length) ui.notify(gains.join(' '), '', true);
  }

  spawnFx(p, hex, life) {
    const m = new THREE.Mesh(fxGeo, fxMat(hex));
    m.position.copy(p);
    this.scene.add(m);
    this.effects.push({ m, life, t: 0 });
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const k = e.t / e.life;
      e.m.scale.setScalar(1 + k * 2);
      if (e.t >= e.life) {
        this.scene.remove(e.m);
        this.effects.splice(i, 1);
      }
    }
  }
}

function forward(yaw, pitch) {
  return new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
}
