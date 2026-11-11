import * as THREE from 'three';

// Dusk palette: a cool sky overhead, warm haze at the horizon, and dark
// street-level murk below it. The fog uses the horizon colour so distant
// blocks melt into the same light.
export const HORIZON = 0xc8b59a;
const ZENITH = new THREE.Color(0x4f6a86);
const HORIZON_C = new THREE.Color(HORIZON);
const MURK = new THREE.Color(0x5e5a50);

const DOME_R = 850;
const MOTE_COUNT = 280;
const MOTE_BOX = 14;

const rand = (a, b) => a + Math.random() * (b - a);

function buildSky() {
  const geo = new THREE.SphereGeometry(DOME_R, 32, 18);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / DOME_R;
    if (y >= 0) {
      c.copy(HORIZON_C).lerp(ZENITH, Math.pow(y, 0.55));
    } else {
      c.copy(HORIZON_C).lerp(MURK, Math.min(1, -y * 5));
    }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -1;
  return sky;
}

// Slow dust and ash drifting in the light. It lives in a box that follows the
// player, so it is always around you without costing much.
function buildMotes() {
  const base = new Float32Array(MOTE_COUNT * 3);
  const vel = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    base[i * 3] = rand(-MOTE_BOX, MOTE_BOX);
    base[i * 3 + 1] = rand(0.2, 9);
    base[i * 3 + 2] = rand(-MOTE_BOX, MOTE_BOX);
    vel[i * 3] = rand(-0.12, 0.12);
    vel[i * 3 + 1] = rand(-0.03, 0.05);
    vel[i * 3 + 2] = rand(-0.12, 0.12);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MOTE_COUNT * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe6b8,
    size: 0.03,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, base, vel, pos };
}

const wrap = (v) => ((((v + MOTE_BOX) % (2 * MOTE_BOX)) + 2 * MOTE_BOX) % (2 * MOTE_BOX)) - MOTE_BOX;

export function createAtmosphere(scene) {
  const sky = buildSky();
  const motes = buildMotes();
  scene.add(sky);
  scene.add(motes.points);
  let t = 0;

  return {
    update(dt, player) {
      t += dt;
      sky.position.set(player.x, 0, player.z);
      // Keep the motes in a box around the player and let them drift.
      motes.points.position.set(player.x, player.viewFeet, player.z);
      const { base, vel, pos } = motes;
      for (let i = 0; i < MOTE_COUNT; i++) {
        const k = i * 3;
        pos[k] = wrap(base[k] + vel[k] * t);
        pos[k + 1] = Math.max(0.2, base[k + 1] + vel[k + 1] * t + Math.sin(t * 0.5 + i) * 0.05);
        pos[k + 2] = wrap(base[k + 2] + vel[k + 2] * t);
      }
      motes.points.geometry.attributes.position.needsUpdate = true;
    },
  };
}
