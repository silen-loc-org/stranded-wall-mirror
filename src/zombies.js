import * as THREE from 'three';
import { ZOMBIES } from './config.js';
import { buildings, blockedAt, inBuilding, nearPlayerBuilding, WORLD_HALF, STOREY } from './city.js';
import * as audio from './audio.js';
import * as eco from './economy.js';

const { BoxGeometry, SphereGeometry, CylinderGeometry, CircleGeometry, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, Quaternion, Vector3 } = THREE;
const UP = new Vector3(0, 1, 0);
const POOL_MAX = 140;

const HOUSE_CLEARANCE = 14;

let GEO = null;
function geometry() {
  if (GEO) return GEO;
  const B = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);
  GEO = {
    pelvis: B(0.38, 0.2, 0.24, 0, 0, 0),
    chest: B(0.44, 0.5, 0.26, 0, 0.25, 0),
    rags: B(0.46, 0.08, 0.27, 0, 0.02, 0),
    belly: new SphereGeometry(0.2, 12, 8).scale(1, 1.1, 0.9).translate(0, 0.14, 0.12),
    neck: new CylinderGeometry(0.055, 0.065, 0.12, 8).translate(0, 0.56, 0),
    skull: new SphereGeometry(0.13, 14, 10).scale(1, 1.15, 1.05).translate(0, 0.13, 0),
    jaw: B(0.13, 0.05, 0.12, 0, -0.03, 0.04),
    eye: new SphereGeometry(0.022, 6, 4),
    hair: [B(0.1, 0.05, 0.1, -0.05, 0.25, -0.02), B(0.08, 0.06, 0.09, 0.05, 0.26, 0), B(0.12, 0.04, 0.08, 0, 0.22, -0.07)],
    upperArm: B(0.13, 0.32, 0.14, 0, -0.16, 0),
    forearm: B(0.12, 0.3, 0.13, 0, -0.15, 0),
    hand: B(0.12, 0.12, 0.1, 0, -0.36, 0.02),
    thigh: B(0.17, 0.44, 0.18, 0, -0.22, 0),
    shin: B(0.14, 0.42, 0.15, 0, -0.21, 0),
    foot: B(0.15, 0.08, 0.26, 0, -0.46, 0.06),
    blood: B(0.12, 0.14, 0.01, 0.08, 0.3, 0.135),
  };
  return GEO;
}

const MATS = {};
function mats(type) {
  if (!MATS[type]) {
    const d = ZOMBIES[type];
    MATS[type] = {
      skin: new MeshLambertMaterial({ color: d.skin }),
      cloth: new MeshLambertMaterial({ color: d.cloth }),
      pants: new MeshLambertMaterial({ color: 0x2c2c33 }),
      shoes: new MeshLambertMaterial({ color: 0x1a1816 }),
      hair: new MeshLambertMaterial({ color: 0x2a2019 }),
      blood: new MeshLambertMaterial({ color: 0x5a0d0d }),
      eye: new MeshBasicMaterial({ color: d.eye }),
    };
  }
  return MATS[type];
}

// Zombies receive shadows but do not cast them: about 30 meshes per body would
// double the draw calls for the crowd, and they are small in the sun anyway.
function mesh(geo, mat) {
  const m = new Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

// Every body gets its own skin and clothing shade so a crowd does not look cloned.
// These are disposed with the body when it is removed.
function tintedMats(type) {
  const base = mats(type);
  const own = [];
  const tint = (src) => {
    const c = src.color.clone();
    c.offsetHSL(rand(-0.01, 0.01), rand(-0.05, 0.03), rand(-0.07, 0.05));
    const m = new MeshLambertMaterial({ color: c });
    own.push(m);
    return m;
  };
  return { m: { ...base, skin: tint(base.skin), cloth: tint(base.cloth) }, own };
}

function pivot(parent, x, y, z) {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function buildZombieMesh(type) {
  const def = ZOMBIES[type];
  const { m, own } = tintedMats(type);
  const G = geometry();
  const bulk = def.bulk;

  const root = new Group();
  root.rotation.order = 'YXZ';
  root.scale.setScalar(def.scale);

  const hips = pivot(root, 0, 0.98, 0);
  hips.add(mesh(G.pelvis, m.pants));
  const spine = pivot(hips, 0, 0.08, 0);

  const chest = mesh(G.chest, m.cloth);
  chest.scale.set(bulk, 1, 1.05);
  spine.add(chest);
  spine.add(mesh(G.rags, m.cloth));
  spine.add(mesh(G.blood, m.blood));
  if (bulk > 1.2) spine.add(mesh(G.belly, m.cloth));
  spine.add(mesh(G.neck, m.skin));

  const head = pivot(spine, 0, 0.62, 0);
  head.add(mesh(G.skull, m.skin));
  const jaw = pivot(head, 0, 0.02, 0.06);
  jaw.add(mesh(G.jaw, m.skin));
  for (const x of [-0.05, 0.05]) {
    const e = mesh(G.eye, m.eye);
    e.position.set(x, 0.16, 0.13);
    head.add(e);
  }
  for (const h of G.hair) head.add(mesh(h, m.hair));

  const arms = {};
  for (const side of [-1, 1]) {
    const shoulder = pivot(spine, side * 0.3 * bulk, 0.44, 0);
    shoulder.add(mesh(G.upperArm, m.skin));
    const elbow = pivot(shoulder, 0, -0.32, 0);
    elbow.add(mesh(G.forearm, m.skin));
    elbow.add(mesh(G.hand, m.skin));
    arms[side] = { shoulder, elbow };
  }

  const legs = {};
  for (const side of [-1, 1]) {
    const hip = pivot(hips, side * 0.11, -0.05, 0);
    hip.add(mesh(G.thigh, m.pants));
    const knee = pivot(hip, 0, -0.44, 0);
    knee.add(mesh(G.shin, m.pants));
    const ankle = pivot(knee, 0, -0.42, 0);
    ankle.add(mesh(G.foot, m.shoes));
    legs[side] = { hip, knee };
  }

  root.add(hips);
  return {
    group: root,
    own,
    p: { hips, spine, head, jaw, armL: arms[-1].shoulder, elL: arms[-1].elbow, armR: arms[1].shoulder, elR: arms[1].elbow, legL: legs[-1].hip, kneeL: legs[-1].knee, legR: legs[1].hip, kneeR: legs[1].knee },
  };
}

function segmentSphere(p0, d, c, r) {
  const fx = p0.x - c.x;
  const fy = p0.y - c.y;
  const fz = p0.z - c.z;
  const a = d.x * d.x + d.y * d.y + d.z * d.z;
  const b = 2 * (fx * d.x + fy * d.y + fz * d.z);
  const cc = fx * fx + fy * fy + fz * fz - r * r;
  const disc = b * b - 4 * a * cc;
  if (disc < 0 || a < 1e-12) return -1;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  return -1;
}

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let POOL_GEO = null;
let POOL_MAT = null;
function poolAssets() {
  if (!POOL_GEO) {
    POOL_GEO = new CircleGeometry(0.5, 14).rotateX(-Math.PI / 2);
    POOL_MAT = new MeshBasicMaterial({ color: 0x3a0707, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  return { geo: POOL_GEO, mat: POOL_MAT };
}

export const PARTS = {
  head: { mult: 2.5, y: 1.8, r: 0.2 },
  torso: { mult: 1, y: 1.3, r: 0.34 },
  legs: { mult: 0.5, y: 0.5, r: 0.3 },
};

export class Zombies {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.pools = [];
    this.target = 110;
    this.types = Object.keys(ZOMBIES);
    this.player = null;
    this.groanT = rand(2, 5);
  }

  alive() {
    return this.list.filter((z) => !z.dead);
  }

  pickType() {
    let total = 0;
    for (const t of this.types) total += ZOMBIES[t].weight;
    let r = Math.random() * total;
    for (const t of this.types) {
      r -= ZOMBIES[t].weight;
      if (r <= 0) return t;
    }
    return this.types[0];
  }

  spawnOne(player, isVisible) {
    const type = this.pickType();
    for (let tries = 0; tries < 12; tries++) {
      const inside = Math.random() < 0.35;
      let x, z, y = 0, b = null;
      if (inside) {
        b = pick(buildings.filter((bb) => !bb.player));
        x = rand(b.x0 + 1, b.x1 - 1);
        z = rand(b.z0 + 1, b.z1 - 1);
        y = Math.floor(rand(0, b.storeys)) * STOREY + 0.1;
      } else {
        x = rand(-WORLD_HALF + 4, WORLD_HALF - 4);
        z = rand(-WORLD_HALF + 4, WORLD_HALF - 4);
      }
      const dist = Math.hypot(x - player.x, z - player.z);
      if (dist < 30 || dist > 260) continue;
      if (!inside && (blockedAt(x, z, 0.5) || inBuilding(x, z, 0.8) || nearPlayerBuilding(x, z, HOUSE_CLEARANCE))) continue;
      if (isVisible(x, y + 1, z)) continue;
      this.create(type, x, y, z, inside);
      return true;
    }
    return false;
  }

  create(type, x, y, z, inside) {
    const def = ZOMBIES[type];
    const built = buildZombieMesh(type);
    built.group.position.set(x, y, z);
    this.scene.add(built.group);
    const zo = {
      type,
      def,
      x,
      y,
      z,
      yaw: Math.random() * Math.PI * 2,
      inside,
      hp: def.hp * eco.hpMult(),
      speed: rand(def.speed[0], def.speed[1]),
      state: 'wander',
      target: null,
      pause: rand(0, 2),
      alertT: 0,
      walkT: rand(0, 6),
      moving: 0,
      dead: false,
      deathT: 0,
      fall: null,
      hitT: 0,
      hitKick: 0,
      group: built.group,
      own: built.own,
      p: built.p,
    };
    this.list.push(zo);
    return zo;
  }

  // Free a body's scene graph and its per-body materials.
  release(z) {
    this.scene.remove(z.group);
    for (const m of z.own) m.dispose();
    z.own = [];
  }

  update(dt, player, isVisible) {
    this.player = player;
    this.groanT -= dt;
    if (this.groanT <= 0) {
      this.groanT = rand(3, 7);
      const near = this.list.filter((z) => !z.dead && !z.inside && Math.hypot(z.x - player.x, z.z - player.z) < 120);
      if (near.length) this.groanFrom(pick(near), 0.6);
    }

    let spawns = 0;
    const count = this.list.filter((z) => !z.dead).length;
    while (count + spawns < this.target && spawns < 2) {
      if (!this.spawnOne(player, isVisible)) break;
      spawns++;
      if (this.list.filter((z) => !z.dead).length >= this.target) break;
    }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const z = this.list[i];
      if (z.dead) {
        z.deathT += dt;
        // Ease over onto the ground, away from the shot, then sink into the street.
        const k = Math.min(1, z.deathT / 0.45);
        this.topple(z, (1 - Math.pow(1 - k, 3)) * (Math.PI / 2));
        if (z.deathT > 4.5) z.group.position.y -= dt * 0.35;
        if (z.deathT > 6.5) {
          this.release(z);
          this.list.splice(i, 1);
        }
        continue;
      }
      const dist = Math.hypot(z.x - player.x, z.z - player.z);
      if (dist > 340 && !isVisible(z.x, z.y + 1, z.z)) {
        this.release(z);
        this.list.splice(i, 1);
        continue;
      }
      if (z.hitT > 0) z.hitT -= dt;
      this.think(z, dt);
      this.animate(z, dt);
    }
  }

  think(z, dt) {
    if (z.inside) {
      z.moving = 0;
      return;
    }
    if (z.state === 'alert') {
      z.moving = 0;
      z.alertT -= dt;
      if (z.alertT <= 0) {
        z.state = 'wander';
        z.target = null;
        z.pause = rand(1, 3);
      }
      return;
    }
    if (z.pause > 0) {
      z.pause -= dt;
      z.moving = 0;
      return;
    }
    if (!z.target) {
      z.target = this.randomTarget(z);
      if (!z.target) {
        z.pause = rand(0.5, 2);
        return;
      }
    }
    const dx = z.target.x - z.x;
    const dz = z.target.z - z.z;
    const d = Math.hypot(dx, dz);
    if (d <= 0.6) {
      z.target = null;
      z.moving = 0;
      z.pause = rand(1, 4);
      return;
    }
    const step = Math.min(d, z.speed * dt);
    const mx = (dx / d) * step;
    const mz = (dz / d) * step;
    z.yaw = Math.atan2(mx, mz);
    z.moving = z.speed;
    const r = 0.4;
    let moved = false;
    if (!blockedAt(z.x + mx, z.z, r)) {
      z.x += mx;
      moved = true;
    }
    if (!blockedAt(z.x, z.z + mz, r)) {
      z.z += mz;
      moved = true;
    }
    if (!moved) {
      z.target = null;
      z.pause = 0.5;
    }
  }

  randomTarget(z) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = rand(4, 16);
      const tx = z.x + Math.cos(a) * d;
      const tz = z.z + Math.sin(a) * d;
      if (Math.abs(tx) > WORLD_HALF || Math.abs(tz) > WORLD_HALF) continue;
      if (blockedAt(tx, tz, 0.5) || inBuilding(tx, tz, 0.6) || nearPlayerBuilding(tx, tz, HOUSE_CLEARANCE)) continue;
      return { x: tx, z: tz };
    }
    return null;
  }

  animate(z, dt) {
    const g = z.group;
    g.position.set(z.x, z.y, z.z);
    g.rotation.y = z.yaw;
    const walking = z.moving > 0.05;
    z.walkT += dt * (walking ? z.moving * 3 : 1.2);
    const m = walking ? Math.min(1, z.moving / 1.5) : 0.15;
    const s = Math.sin(z.walkT);
    const c = Math.cos(z.walkT);
    const p = z.p;

    p.hips.position.y = 0.98 + Math.abs(c) * 0.03 * m;
    p.spine.rotation.x = z.def.lean + 0.04 * m * Math.sin(2 * z.walkT);
    p.head.rotation.x = 0.12 + 0.05 * Math.sin(z.walkT * 0.6);
    p.head.rotation.z = 0.15 * Math.sin(z.walkT * 0.4);
    p.jaw.rotation.x = 0.25 + 0.12 * Math.sin(z.walkT * 0.7);

    if (z.hitT > 0) {
      const kick = (z.hitT / 0.3) * z.hitKick;
      p.spine.rotation.x -= 0.35 * kick;
      p.head.rotation.x -= 0.5 * kick;
      p.head.rotation.z += 0.3 * kick * Math.sin(z.hitT * 60);
    }

    p.legL.rotation.x = s * 0.55 * m;
    p.legR.rotation.x = -s * 0.55 * m;
    p.kneeL.rotation.x = 0.1 + Math.max(0, -s) * 0.9 * m;
    p.kneeR.rotation.x = 0.1 + Math.max(0, s) * 0.9 * m;

    p.armL.rotation.x = -1.25 + 0.12 * s * m;
    p.armR.rotation.x = -1.25 - 0.12 * s * m;
    p.elL.rotation.x = -0.35 + 0.1 * Math.sin(z.walkT + 1) * m;
    p.elR.rotation.x = -0.35 + 0.1 * Math.sin(z.walkT + 2.5) * m;
  }

  alertAt(x, z, radius) {
    const heard = [];
    for (const zo of this.list) {
      if (zo.dead) continue;
      if (Math.hypot(zo.x - x, zo.z - z) > radius) continue;
      this.flinch(zo, x, z, rand(6, 14));
      if (!zo.inside) heard.push(zo);
    }
    if (heard.length && Math.random() < 0.5) this.groanFrom(pick(heard), 1);
  }

  // Moan from a zombie, positioned relative to where the player is looking.
  groanFrom(zo, loud) {
    const p = this.player;
    if (!p) return;
    const dx = zo.x - p.x;
    const dz = zo.z - p.z;
    const dist = Math.hypot(dx, dz) || 1;
    // Player's right-hand vector is (cos yaw, -sin yaw); the dot product gives the pan.
    const pan = (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / dist;
    audio.groan(dist, pan, loud);
  }

  // A stagger on hit: the body folds back, and a head hit snaps it harder.
  hit(zo, part) {
    zo.hitT = 0.3;
    zo.hitKick = part === 'head' ? 1 : part === 'torso' ? 0.6 : 0.2;
  }

  flinch(zo, x, z, time = 8) {
    zo.state = 'alert';
    zo.target = null;
    zo.alertT = time;
    zo.moving = 0;
    zo.yaw = Math.atan2(x - zo.x, z - zo.z);
  }

  kill(z, dirX = 0, dirZ = 0) {
    z.dead = true;
    z.deathT = 0;
    z.target = null;
    // Fall in the direction the round was travelling. A shot straight down falls forward.
    const len = Math.hypot(dirX, dirZ);
    z.fall = len > 0.01 ? { x: dirX / len, z: dirZ / len } : { x: Math.sin(z.yaw), z: Math.cos(z.yaw) };
    this.addPool(z);
  }

  addPool(z) {
    const { geo, mat } = poolAssets();
    const pool = new Mesh(geo, mat);
    const s = z.def.scale * rand(0.9, 1.4);
    pool.scale.set(s * 1.3, 1, s * (rand(0.8, 1.1)));
    pool.rotation.y = rand(0, Math.PI);
    pool.position.set(z.x + rand(-0.1, 0.1), z.y + 0.02 + this.pools.length * 0.0004, z.z + rand(-0.1, 0.1));
    this.scene.add(pool);
    this.pools.push(pool);
    if (this.pools.length > POOL_MAX) this.scene.remove(this.pools.shift());
  }

  topple(z, angle) {
    const f = z.fall;
    // Axis perpendicular to the fall, so that tilting the body moves its head toward f.
    const axis = new Vector3(f.z, 0, -f.x).normalize();
    const tilt = new Quaternion().setFromAxisAngle(axis, angle);
    const yaw = new Quaternion().setFromAxisAngle(UP, z.yaw);
    z.group.quaternion.copy(tilt).multiply(yaw);
  }

  segmentHit(p0, d) {
    let best = { t: Infinity, z: null, part: null };
    for (const z of this.list) {
      if (z.dead) continue;
      const s = z.def.scale;
      for (const [name, p] of Object.entries(PARTS)) {
        const t = segmentSphere(p0, d, { x: z.x, y: z.y + p.y * s, z: z.z }, p.r * s);
        if (t >= 0 && t < best.t) best = { t, z, part: name };
      }
    }
    return best;
  }
}
