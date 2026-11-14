import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as city from './city.js';
import * as wall from './wall.js';
import { Zombies } from './zombies.js';
import { Player } from './player.js';
import { Combat } from './combat.js';
import * as audio from './audio.js';
import * as ui from './ui.js';
import * as eco from './economy.js';
import { state } from './economy.js';
import { MAPS, WEAPON_ORDER, TIPS, WARMTH } from './config.js';
import { Warmth, within } from './warmth.js';
import { createAtmosphere, HORIZON } from './atmosphere.js';
import * as settings from './settings.js';
import * as settingsMenu from './settingsMenu.js';
import * as menu from './menu.js';

const SENS = 0.0022;

eco.loadMeta();
settings.load();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const canvas = renderer.domElement;
canvas.id = 'game';
document.body.prepend(canvas);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.fog = new THREE.Fog(HORIZON, 60, 340);
const atmosphere = createAtmosphere(scene);

const camera = new THREE.PerspectiveCamera(settings.get('fov'), window.innerWidth / window.innerHeight, 0.05, 900);
scene.add(new THREE.HemisphereLight(0xd6e0ee, 0x7d7262, 1.9));
// Low warm sun, so buildings and cars throw long shadows across the streets.
const SUN_DIR = new THREE.Vector3(0.55, 0.8, 0.3).normalize();
const sun = new THREE.DirectionalLight(0xffdcae, 1.3);
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 400;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun);
scene.add(sun.target);

ui.init({
  onEquip: (id) => combat.equip(id),
  onChange: () => combat.refreshAll(),
});

const player = new Player(camera, scene);
const zombies = new Zombies(scene);
const combat = new Combat(scene, camera, player, zombies);

const keys = {};
let locked = false;
let started = false;
let holdFire = false;
let gameOver = false;
// The map being played, and its body warmth (only used on maps with warmth).
let world = null;
const cold = new Warmth();

const nearWorkbench = () => Math.hypot(player.x - world.layout.workbench.x, player.z - world.layout.workbench.z) < 3;
const nearPill = () => Math.hypot(player.x - world.layout.pill.x, player.z - world.layout.pill.z) < 2;

// The pill ends the run at any time and returns you to the main menu. Its points are banked there.
// After a win it also raises the prestige level.
function takePill() {
  const after = state.won ? ` Your prestige rises to ${eco.meta.prestige + 1}.` : '';
  if (!confirm(`Take the pill? This run ends and ${state.runPoints} prestige points are banked.${after}`)) return;
  eco.endRun();
  location.reload();
}

function resume() {
  const p = canvas.requestPointerLock();
  if (p && p.catch) p.catch(() => ui.setPaused(true));
}

menu.init({
  onPlay: (mapId) => {
    audio.initAudio();
    loadWorld(mapId);
    eco.startRun(mapId);
    cold.reset();
    started = true;
    menu.hide();
    resume();
  },
});

document.getElementById('keepPlaying').addEventListener('click', () => {
  ui.setWin(false);
  resume();
});

document.getElementById('unstuck').addEventListener('click', (e) => {
  // Hardlock escape: only moves the player back to the sniper nest.
  e.stopPropagation();
  player.teleport(world.layout.spawn);
  resume();
});

// Back to the main menu after dying. The run's points are banked, but prestige only rises from the pill.
document.getElementById('backToMenu').addEventListener('click', () => {
  eco.endRun({ died: true });
  location.reload();
});

document.getElementById('pause').addEventListener('click', () => {
  if (!ui.isBaseOpen()) resume();
});

document.getElementById('closeBase').addEventListener('click', () => {
  ui.closeBase();
  resume();
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) {
    ui.setPaused(false);
  } else {
    holdFire = false;
    if (started && !gameOver && !ui.isBaseOpen() && !ui.isWinOpen()) ui.setPaused(true);
  }
});

document.addEventListener('mousemove', (e) => {
  if (!locked || ui.isBaseOpen() || gameOver) return;
  const scopeMult = combat.scoped ? settings.get('scopeSensitivity') / 100 : 1;
  const sens = SENS * (settings.get('sensitivity') / 100) * scopeMult * combat.sensMult();
  player.look(e.movementX, settings.get('invertY') ? -e.movementY : e.movementY, sens);
});

document.addEventListener('mousedown', (e) => {
  if (!locked || ui.isBaseOpen() || gameOver) return;
  if (e.button === 0) {
    holdFire = true;
    combat.fire();
  } else if (e.button === 2) {
    combat.toggleScope();
  }
});

document.addEventListener('mouseup', (e) => {
  if (e.button === 0) holdFire = false;
});

document.addEventListener(
  'wheel',
  (e) => {
    if (locked && !ui.isBaseOpen() && !gameOver) combat.cycleZoom(Math.sign(e.deltaY));
  },
  { passive: true }
);

document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && settingsMenu.isOpen()) {
    settingsMenu.close();
    return;
  }
  if (e.code === 'Escape' && menu.isShopOpen()) {
    menu.closeShop();
    return;
  }
  if (e.code === 'Escape' && ui.isBaseOpen()) {
    ui.closeBase();
    resume();
    return;
  }
  if (!locked || ui.isBaseOpen() || gameOver) return;
  if (e.code === 'KeyR') combat.reload();
  if (e.code === 'KeyE' && nearWorkbench()) {
    ui.openBase();
    document.exitPointerLock();
  }
  if (e.code === 'KeyE' && nearPill()) takePill();
  const m = /^Digit([1-6])$/.exec(e.code);
  if (m) combat.equip(WEAPON_ORDER[Number(m[1]) - 1]);
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  holdFire = false;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

window.addEventListener('beforeunload', () => eco.save());
setInterval(() => eco.save(), 30000);

function winGame() {
  const s = state.stats;
  state.won = true;
  eco.save();
  document.exitPointerLock();
  ui.showWin(`Kills ${s.kills} · Headshots ${s.headshots} · Longest kill ${s.longestKill} m · Money earned $${s.earned}`, world.map.win);
}

// Out of warmth: the run ends where you stand.
function die() {
  gameOver = true;
  holdFire = false;
  document.exitPointerLock();
  const banked = state.runPoints;
  ui.showDead(`Kills ${state.stats.kills} · ${banked} prestige ${banked === 1 ? 'point' : 'points'} banked`);
}

const frustum = new THREE.Frustum();
const pv = new THREE.Matrix4();
const probe = new THREE.Vector3();
const isVisible = (x, y, z) => {
  probe.set(x, y, z);
  return frustum.containsPoint(probe);
};

function updateFrustum() {
  camera.updateMatrixWorld();
  pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pv);
}

function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
}

// Builds a map and puts the player at its spawn. Building the map already in play does nothing.
// Each map lives in its own group, so starting another map removes the last one.
function loadWorld(mapId) {
  if (world?.id === mapId) return;
  if (world) {
    scene.remove(world.root);
    disposeGroup(world.root);
  }
  const map = MAPS.find((m) => m.id === mapId);
  const root = new THREE.Group();
  const built = mapId === 'wall' ? wall.buildWall(root) : city.buildCity(root);
  built.mesh.receiveShadow = true;
  built.mesh.castShadow = settings.get('shadows');
  scene.add(root);
  world = { id: mapId, map, root, mesh: built.mesh, layout: built.layout, update: built.update };
  player.teleport(built.layout.spawn);
  player.applyCamera();
  updateFrustum();
  zombies.load(
    { population: map.population, rigRange: map.rigRange, spawnRange: map.spawnRange, insideChance: map.insideChance, bounds: built.bounds },
    player,
    isVisible
  );
}

const fpsEl = document.getElementById('fps');
let fpsFrames = 0;
let fpsSince = performance.now();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const cap = settings.get('frameCap');
  // Skip this frame if the cap says it is too soon. The 1 ms slack keeps 60 Hz vsync from dropping frames.
  if (cap && now - last < 1000 / cap - 1) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  audio.tickAmbient(dt);

  if (fpsEl) {
    fpsFrames++;
    const span = now - fpsSince;
    if (span >= 500) {
      fpsEl.textContent = `${Math.round((fpsFrames * 1000) / span)} FPS`;
      fpsFrames = 0;
      fpsSince = now;
    }
  }

  const playing = locked && !ui.isBaseOpen() && !gameOver;
  const shiftHeld = !!(keys.ShiftLeft || keys.ShiftRight);
  const mv = player.move(dt, playing ? keys : {}, shiftHeld && !combat.scoped);
  combat.update(dt, {
    holding: shiftHeld,
    fireHeld: holdFire,
    playing,
    moving: mv.moving,
    sprinting: mv.sprinting,
  });

  if (started && !gameOver && !state.won && state.stats.kills >= world.map.winKills) winGame();

  // Warmth drains while you are playing, not while paused or on the win screen. Once dead, it stays dead.
  if (world.map.warmth && started && !gameOver && (locked || ui.isBaseOpen())) {
    if (cold.update(dt, within(world.layout.shack, player.x, player.z)) === 'cold') {
      ui.notify('You are getting cold. Get back to the stove.', 'warn');
    }
    if (cold.dead) die();
  }

  updateFrustum();
  zombies.update(dt, player, isVisible);
  world.update?.(dt);
  atmosphere.update(dt, player);
  sun.target.position.set(player.x, 0, player.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 160);

  const s = combat.stats;
  ui.hud({
    weaponName: s.name,
    loaded: combat.loaded[combat.current],
    mag: s.mag,
    reserve: state.ammo[s.ammo] ?? 0,
    zoomLabel: combat.scoped ? `${combat.zoom}× scope` : 'Hip fire',
    zoom: combat.zoom,
    scoped: combat.scoped,
    reloading: combat.reloadT > 0,
    reloadPct: combat.reloadT > 0 ? 1 - combat.reloadT / combat.reloadTotal : 0,
    breath: combat.breathMax ? combat.breath / combat.breathMax : 0,
    breathing: combat.breathing,
    radar: state.upgrades.radar,
    goal: world.map.winKills,
    warmth: world.map.warmth ? { fill: cold.value / WARMTH.max, low: cold.value < WARMTH.warnAt } : null,
    frost: world.map.warmth ? Math.max(0, Math.min(1, (50 - cold.value) / 50)) : 0,
  });
  ui.drawRadar(zombies.list, player, state.upgrades.radar);
  ui.prompt(playing && nearWorkbench() ? '[E] Workbench' : playing && nearPill() ? '[E] Take the pill' : null);

  renderer.render(scene, camera);
}

// Applies every setting now, and again whenever one changes.
function applySettings() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * (settings.get('renderScale') / 100));
  renderer.toneMappingExposure = 1.15 * (settings.get('brightness') / 100);
  const shadows = settings.get('shadows');
  renderer.shadowMap.enabled = shadows;
  sun.castShadow = shadows;
  if (world) world.mesh.castShadow = shadows;
  audio.setVolume(settings.get('volume') / 100);
  fpsEl.classList.toggle('hidden', !settings.get('showFps'));
}

loadWorld(MAPS[0].id);

settingsMenu.init();
applySettings();
settings.onChange(applySettings);

ui.setPaused(false);
requestAnimationFrame(frame);
window.zombieSniper = { player, zombies, combat, state, warmth: cold, ui, get world() { return world; } };
