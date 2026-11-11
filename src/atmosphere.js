import * as THREE from 'three';

// Dusk palette: a cool sky overhead, warm haze at the horizon, and dark
// street-level murk below it. The fog uses the horizon colour so distant
// blocks melt into the same light.
export const HORIZON = 0xc8b59a;
const ZENITH = new THREE.Color(0x4f6a86);
const HORIZON_C = new THREE.Color(HORIZON);
const MURK = new THREE.Color(0x5e5a50);

const DOME_R = 850;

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

export function createAtmosphere(scene) {
  const sky = buildSky();
  scene.add(sky);

  return {
    update(dt, player) {
      sky.position.set(player.x, 0, player.z);
    },
  };
}
