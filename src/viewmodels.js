import * as THREE from 'three';

const { BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, Mesh, Group, MeshStandardMaterial, MeshBasicMaterial } = THREE;
const HALF_PI = Math.PI / 2;

const matCache = new Map();
function mat(kind, color = 0xffffff) {
  const key = kind + ':' + color;
  if (!matCache.has(key)) {
    let m;
    switch (kind) {
      case 'steel':
        m = new MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.32 });
        break;
      case 'wood':
        m = new MeshStandardMaterial({ color, metalness: 0, roughness: 0.7 });
        break;
      case 'poly':
        m = new MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.8 });
        break;
      case 'rubber':
        m = new MeshStandardMaterial({ color: 0x141414, metalness: 0, roughness: 0.95 });
        break;
      case 'brass':
        m = new MeshStandardMaterial({ color: 0xc0a04a, metalness: 0.9, roughness: 0.25 });
        break;
      case 'glass':
        m = new MeshStandardMaterial({
          color: 0x1d4a6b,
          metalness: 0.1,
          roughness: 0.08,
          transparent: true,
          opacity: 0.75,
          emissive: 0x0b2a40,
          emissiveIntensity: 0.6,
        });
        break;
      case 'glow':
        m = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.4 });
        break;
    }
    matCache.set(key, m);
  }
  return matCache.get(key);
}

const box = (w, h, d) => new BoxGeometry(w, h, d);
const yCyl = (rt, rb, len, seg = 16) => new CylinderGeometry(rt, rb, len, seg);
const zCyl = (rBack, rFront, len, seg = 16) => new CylinderGeometry(rBack, rFront, len, seg);

function part(g, geom, m, x = 0, y = 0, z = 0, rot = [0, 0, 0]) {
  const mesh = new Mesh(geom, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  g.add(mesh);
  return mesh;
}

function receiver(g, { len, w, h, z, m, top = 0.012 }) {
  part(g, box(w, h, len), m, 0, 0, z);
  part(g, box(w * 0.7, top, len * 0.9), m, 0, h / 2 + top / 2, z);
  return z - len / 2;
}

function barrel(g, { rBreech, rMuzzle, len, z0, m }) {
  part(g, zCyl(rBreech, rMuzzle, len), m, 0, 0, z0 - len / 2, [HALF_PI, 0, 0]);
  return z0 - len;
}

function stock(g, { len, m, gripM, pad = true, cheek = true, grip = true, rubberM = mat('rubber') }) {
  const z0 = 0.1;
  part(g, box(0.07, 0.13, len), m, 0, -0.025, z0 + len / 2);
  if (cheek) part(g, box(0.075, 0.03, len * 0.55), m, 0, 0.045, z0 + len * 0.35);
  if (pad) part(g, box(0.078, 0.15, 0.03), rubberM, 0, -0.025, z0 + len + 0.015);
  if (grip) part(g, box(0.05, 0.14, 0.055), gripM || m, 0, -0.13, -0.02, [-0.3, 0, 0]);
}

function triggerGroup(g, m) {
  part(g, new TorusGeometry(0.035, 0.007, 8, 16, Math.PI), m, 0, -0.075, -0.02, [0, HALF_PI, Math.PI]);
  part(g, box(0.012, 0.03, 0.012), mat('rubber'), 0, -0.05, -0.03);
}

function scope(g, { y, z, tube = 0.028, tubeLen = 0.26, bell = 0.036, bellLen = 0.07, eye = 0.04, eyeLen = 0.06 }) {
  const sm = mat('steel', 0x1a1d20);
  part(g, box(0.035, 0.04, 0.085), sm, 0, y - tube - 0.012, z - 0.06);
  part(g, box(0.035, 0.04, 0.085), sm, 0, y - tube - 0.012, z + 0.06);
  part(g, zCyl(tube, tube, tubeLen), sm, 0, y, z, [HALF_PI, 0, 0]);
  const frontZ = z - tubeLen / 2 - bellLen / 2;
  part(g, zCyl(bell * 0.85, bell, bellLen), sm, 0, y, frontZ, [HALF_PI, 0, 0]);
  part(g, zCyl(bell * 0.9, bell * 0.9, 0.004), mat('glass'), 0, y, z - tubeLen / 2 - bellLen - 0.002, [HALF_PI, 0, 0]);
  const eyeZ = z + tubeLen / 2 + eyeLen / 2;
  part(g, zCyl(eye * 1.1, eye * 0.95, eyeLen), sm, 0, y, eyeZ, [HALF_PI, 0, 0]);
  part(g, zCyl(eye * 0.9, eye * 0.9, 0.004), mat('glass'), 0, y, z + tubeLen / 2 + eyeLen + 0.002, [HALF_PI, 0, 0]);
  part(g, yCyl(0.014, 0.014, 0.03, 12), mat('brass'), 0, y + tube + 0.015, z);
  part(g, yCyl(0.012, 0.012, 0.03, 12), mat('brass'), tube + 0.012, y, z + 0.03, [0, 0, HALF_PI]);
}

function boltHandle(g, { z, x = 0.05, m, brass }) {
  const bolt = new Group();
  g.add(bolt);
  part(bolt, zCyl(0.014, 0.014, 0.12), m, 0, 0.018, z);
  part(bolt, yCyl(0.006, 0.006, 0.05, 8), m, x, 0.018, z, [0, 0, HALF_PI]);
  part(bolt, new SphereGeometry(0.011, 10, 8), brass, x + 0.028, 0.018, z);
  return bolt;
}

function magBox(g, { w, h, d, y, z, m, rot = [0, 0, 0] }) {
  const grp = new Group();
  grp.position.set(0, y, z);
  grp.rotation.set(rot[0], rot[1], rot[2]);
  g.add(grp);
  part(grp, box(w, h, d), m, 0, 0, 0);
  return grp;
}

function flash(g, z, color = 0xffd08a, r = 0.035) {
  const m = new Mesh(new SphereGeometry(r, 8, 6), new MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.position.set(0, 0, z);
  m.visible = false;
  g.add(m);
  return m;
}

function buildHunter() {
  const g = new Group();
  const steel = mat('steel', 0x2a2e33);
  const dark = mat('steel', 0x111417);
  const wood = mat('wood', 0x6b4a2b);
  const brass = mat('brass');
  receiver(g, { len: 0.3, w: 0.07, h: 0.1, z: -0.05, m: steel });
  for (let i = 0; i < 7; i++) part(g, box(0.012, 0.008, 0.016), dark, 0, 0.062, -0.2 + i * 0.04);
  part(g, box(0.004, 0.034, 0.1), dark, 0.036, 0.008, -0.06);
  const muzzleZ = barrel(g, { rBreech: 0.017, rMuzzle: 0.013, len: 0.62, z0: -0.2, m: steel });
  part(g, zCyl(0.018, 0.018, 0.05, 16), steel, 0, 0, muzzleZ + 0.025, [HALF_PI, 0, 0]);
  part(g, zCyl(0.019, 0.019, 0.008, 16), dark, 0, 0, muzzleZ + 0.004, [HALF_PI, 0, 0]);
  part(g, box(0.03, 0.03, 0.006), dark, 0, 0, muzzleZ + 0.052);
  part(g, box(0.06, 0.05, 0.26), wood, 0, -0.045, -0.33);
  part(g, yCyl(0.008, 0.008, 0.024, 10), steel, 0, -0.09, -0.46);
  stock(g, { len: 0.36, m: wood, pad: true, cheek: true });
  part(g, yCyl(0.008, 0.008, 0.024, 10), steel, 0, -0.1, 0.37);
  triggerGroup(g, steel);
  part(g, box(0.05, 0.06, 0.08), steel, 0, -0.085, -0.06);
  part(g, box(0.052, 0.012, 0.082), dark, 0, -0.115, -0.06);
  scope(g, { y: 0.12, z: -0.05, tube: 0.026, tubeLen: 0.26, bell: 0.034, bellLen: 0.06, eye: 0.034, eyeLen: 0.05 });
  const bolt = boltHandle(g, { z: -0.07, m: steel, brass });
  const f = flash(g, muzzleZ - 0.06);
  return { group: g, bolt, mag: null, flash: f, cycle: 'bolt', cycleTime: 0.5, travel: 0.05 };
}

function buildDmr() {
  const g = new Group();
  const dark = mat('steel', 0x22262a);
  const poly = mat('poly', 0x1f2a1f);
  receiver(g, { len: 0.32, w: 0.075, h: 0.1, z: -0.06, m: dark });
  const muzzleZ = barrel(g, { rBreech: 0.02, rMuzzle: 0.018, len: 0.56, z0: -0.22, m: dark });
  part(g, zCyl(0.03, 0.03, 0.3, 20), poly, 0, 0, -0.38, [HALF_PI, 0, 0]);
  part(g, zCyl(0.024, 0.024, 0.06, 12), dark, 0, 0, muzzleZ + 0.03, [HALF_PI, 0, 0]);
  part(g, box(0.07, 0.07, 0.16), poly, 0, -0.04, -0.28);
  for (const x of [-0.02, 0.02]) {
    part(g, box(0.012, 0.14, 0.012), dark, x, -0.1, -0.5, [0.25, 0, 0]);
  }
  stock(g, { len: 0.34, m: poly, gripM: poly, pad: true, cheek: true });
  triggerGroup(g, dark);
  magBox(g, { w: 0.05, h: 0.13, d: 0.06, y: -0.11, z: -0.07, m: dark, rot: [0.1, 0, 0] });
  scope(g, { y: 0.13, z: -0.06, tube: 0.03, tubeLen: 0.3, bell: 0.04, bellLen: 0.07, eye: 0.04, eyeLen: 0.06 });
  const bolt = new Group();
  g.add(bolt);
  part(bolt, box(0.02, 0.025, 0.06), dark, 0.04, 0.035, -0.02);
  part(bolt, box(0.035, 0.012, 0.012), dark, 0.055, 0.035, -0.02);
  const f = flash(g, muzzleZ - 0.06, 0xffc26b, 0.04);
  return { group: g, bolt, mag: null, flash: f, cycle: 'slide', cycleTime: 0.1, travel: 0.02 };
}

function buildGhost() {
  const g = new Group();
  const body = mat('steel', 0x3b3f44);
  const black = mat('poly', 0x141418);
  receiver(g, { len: 0.24, w: 0.07, h: 0.1, z: -0.04, m: body });
  const muzzleZ = barrel(g, { rBreech: 0.012, rMuzzle: 0.012, len: 0.25, z0: -0.16, m: body });
  part(g, zCyl(0.026, 0.026, 0.3, 20), black, 0, 0, muzzleZ - 0.14, [HALF_PI, 0, 0]);
  part(g, zCyl(0.028, 0.028, 0.02, 20), body, 0, 0, muzzleZ - 0.29, [HALF_PI, 0, 0]);
  stock(g, { len: 0.28, m: black, gripM: black, pad: true, cheek: false });
  triggerGroup(g, body);
  magBox(g, { w: 0.05, h: 0.07, d: 0.06, y: -0.08, z: -0.05, m: body });
  scope(g, { y: 0.11, z: -0.04, tube: 0.02, tubeLen: 0.18, bell: 0.026, bellLen: 0.05, eye: 0.026, eyeLen: 0.04 });
  const bolt = boltHandle(g, { z: -0.06, m: body, brass: mat('steel', 0x222222) });
  const f = flash(g, muzzleZ - 0.25, 0x9fd8ff, 0.02);
  return { group: g, bolt, mag: null, flash: f, cycle: 'bolt', cycleTime: 0.45, travel: 0.04 };
}

function buildCarbine() {
  const g = new Group();
  const olive = mat('poly', 0x3a3f2a);
  const black = mat('poly', 0x17171a);
  receiver(g, { len: 0.3, w: 0.065, h: 0.09, z: -0.06, m: olive, top: 0.01 });
  for (let i = 0; i < 6; i++) part(g, box(0.035, 0.012, 0.02), black, 0, 0.055, -0.27 + i * 0.045);
  const muzzleZ = barrel(g, { rBreech: 0.011, rMuzzle: 0.011, len: 0.42, z0: -0.2, m: black });
  part(g, zCyl(0.04, 0.04, 0.3, 16), black, 0, 0, -0.38, [HALF_PI, 0, 0]);
  part(g, zCyl(0.014, 0.014, 0.04, 10), black, 0, 0, muzzleZ + 0.02, [HALF_PI, 0, 0]);
  part(g, box(0.035, 0.1, 0.04), black, 0, -0.08, -0.36);
  stock(g, { len: 0.26, m: black, gripM: black, pad: true, cheek: false });
  triggerGroup(g, black);
  part(g, box(0.04, 0.05, 0.06), black, 0, 0.08, -0.06);
  part(g, box(0.03, 0.03, 0.004), mat('glass'), 0, 0.08, -0.095);
  part(g, new SphereGeometry(0.005, 6, 4), mat('glow', 0xff2020), 0, 0.08, -0.06);
  magBox(g, { w: 0.045, h: 0.15, d: 0.06, y: -0.13, z: -0.04, m: olive, rot: [0.15, 0, 0] });
  const mag = g.children[g.children.length - 1];
  const bolt = new Group();
  g.add(bolt);
  part(bolt, box(0.02, 0.02, 0.1), black, 0, 0.065, -0.02);
  const f = flash(g, muzzleZ - 0.04, 0xffd08a, 0.03);
  return { group: g, bolt, mag, flash: f, cycle: 'slide', cycleTime: 0.08, travel: 0.012 };
}

function buildLrm() {
  const g = new Group();
  const steel = mat('steel', 0x2f2a2a);
  const tan = mat('poly', 0x4a3f33);
  const brass = mat('brass');
  receiver(g, { len: 0.36, w: 0.11, h: 0.12, z: -0.05, m: steel, top: 0.014 });
  const muzzleZ = barrel(g, { rBreech: 0.026, rMuzzle: 0.024, len: 0.85, z0: -0.23, m: steel });
  part(g, zCyl(0.034, 0.034, 0.09, 16), steel, 0, 0, muzzleZ + 0.05, [HALF_PI, 0, 0]);
  part(g, box(0.07, 0.012, 0.09), mat('rubber'), 0, 0.032, muzzleZ + 0.05);
  part(g, box(0.07, 0.012, 0.09), mat('rubber'), 0, -0.032, muzzleZ + 0.05);
  part(g, box(0.08, 0.08, 0.3), tan, 0, -0.06, -0.4);
  for (const x of [-0.03, 0.03]) part(g, box(0.014, 0.15, 0.014), steel, x, -0.12, -0.56, [0.2, 0, 0]);
  stock(g, { len: 0.34, m: tan, gripM: tan, pad: true, cheek: true });
  triggerGroup(g, steel);
  magBox(g, { w: 0.07, h: 0.12, d: 0.08, y: -0.12, z: -0.08, m: steel });
  scope(g, { y: 0.16, z: -0.06, tube: 0.034, tubeLen: 0.34, bell: 0.05, bellLen: 0.09, eye: 0.05, eyeLen: 0.07 });
  const bolt = boltHandle(g, { z: -0.08, x: 0.065, m: steel, brass });
  const f = flash(g, muzzleZ - 0.08, 0xffb060, 0.06);
  return { group: g, bolt, mag: null, flash: f, cycle: 'bolt', cycleTime: 0.8, travel: 0.06 };
}

function buildRailgun() {
  const g = new Group();
  const hull = mat('steel', 0x1d2b3a);
  const cyan = mat('glow', 0x40e0ff);
  receiver(g, { len: 0.36, w: 0.09, h: 0.12, z: -0.1, m: hull, top: 0.01 });
  const muzzleZ = barrel(g, { rBreech: 0.024, rMuzzle: 0.02, len: 0.85, z0: -0.28, m: hull });
  for (let i = 0; i < 10; i++) {
    part(g, new TorusGeometry(0.042, 0.007, 8, 20), cyan, 0, 0, -0.32 - i * 0.07);
  }
  for (const x of [-0.046, 0.046]) part(g, box(0.004, 0.03, 0.8), cyan, x, 0, -0.62);
  stock(g, { len: 0.3, m: hull, gripM: hull, pad: true, cheek: false });
  for (let i = 0; i < 3; i++) part(g, box(0.05, 0.02, 0.04), cyan, 0, 0.075, 0.26 + i * 0.07);
  triggerGroup(g, hull);
  magBox(g, { w: 0.055, h: 0.1, d: 0.06, y: -0.11, z: -0.05, m: hull });
  scope(g, { y: 0.13, z: -0.06, tube: 0.02, tubeLen: 0.22, bell: 0.03, bellLen: 0.05, eye: 0.026, eyeLen: 0.04 });
  const f = flash(g, muzzleZ - 0.05, 0x66f0ff, 0.06);
  return { group: g, bolt: null, mag: null, flash: f, cycle: 'none', cycleTime: 0.3, travel: 0 };
}

const BUILDERS = {
  hunter: buildHunter,
  dmr: buildDmr,
  ghost: buildGhost,
  carbine: buildCarbine,
  lrm: buildLrm,
  railgun: buildRailgun,
};

export function buildViewModel(id) {
  const vm = BUILDERS[id]();
  vm.group.position.set(0.24, -0.22, -0.46);
  vm.restZ = vm.group.position.z;
  vm.restY = vm.group.position.y;
  vm.magBaseY = vm.mag ? vm.mag.position.y : 0;
  vm.shotT = 10;
  return vm;
}

export function animateViewModel(vm, dt, { recoil, reloadProgress, scoped, sprinting }) {
  vm.shotT += dt;
  vm.group.visible = !scoped;
  vm.sprintK = (vm.sprintK ?? 0) + ((sprinting ? 1 : 0) - (vm.sprintK ?? 0)) * Math.min(1, dt * 8);
  vm.group.rotation.z = vm.sprintK * 0.35;
  vm.group.position.y = vm.restY - vm.sprintK * 0.12;
  const kick = Math.max(0, 1 - vm.shotT / 0.1);
  vm.group.rotation.x = recoil * 1.5 + kick * 0.04;
  vm.group.position.z = vm.restZ + kick * 0.02;

  if (vm.bolt && vm.cycle !== 'none') {
    const c = Math.min(1, vm.shotT / vm.cycleTime);
    vm.bolt.position.z = Math.sin(c * Math.PI) * vm.travel;
  }

  if (vm.mag) {
    vm.mag.position.y = vm.magBaseY - Math.sin(reloadProgress * Math.PI) * 0.16;
  }

  vm.flash.visible = vm.shotT < 0.05;
  if (vm.flash.visible) vm.flash.scale.setScalar(0.8 + Math.random() * 0.6);
}
