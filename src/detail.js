import * as THREE from 'three';
import { PILL } from './config.js';

const STOREY = 3.5;

const TRIM = 0xd8d0bf;
const PILASTER = 0x8c8577;
const PIPE = 0x4a4a4a;
const AWNINGS = [0x7a2e2a, 0x2f5a6b, 0x6b5a2a, 0x2e4a2e, 0x4a3b6b];
const PLANTER = 0x3f6b35;
const DOOR = 0x4a3323;
const DOOR_GLASS = 0x1d2a34;
const METAL = 0x8a9097;
const DARK_METAL = 0x3a3f46;
const ROOF_TRIM = 0x55504a;
const PLINTH = 0x6f6a63;
const CORBEL = 0xc4bba6;
const STOOP = 0x8f8a82;
const SHUTTERS = [0x2e4a3a, 0x3a3f5a, 0x5a2e2a, 0x2b3b2b];
const CHIMNEY = 0x7a4a3a;
const WATER_TANK = 0x6b4a2b;

const SIDEWALK = 0xa8a59b;
const CURB = 0x6c6a64;
const LINE = 0xe6e2c8;
const MANHOLE = 0x2a2a2a;
const PATCH = 0x222225;
const TRUNK = 0x4a3520;
const LEAF = [0x3f6e33, 0x4c7f3c, 0x35592b];
const BIN = 0x2f4a33;
const POLE = 0x3a3d42;
const LAMP = 0xfff0b8;
const HYDRANT = 0xb32a1f;
const SIGN_RED = 0xb3261e;
const WOOD = 0x6e4e2e;

const CAR_GLASS = 0x2a3440;
const CAR_TRIM = 0x1b1b1b;
const CAR_LIGHT = 0xfff2c0;
const CAR_TAIL = 0xa01818;
const TYRE = 0x141414;

export function detailRng(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function vcyl(api, x, y0, z, rBot, rTop, h, hex, seg = 12) {
  api.add(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y0 + h / 2, z), hex);
}

function ball(api, x, y, z, r, hex, seg = 8) {
  api.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).translate(x, y, z), hex);
}

function windowCenters(L) {
  const n = Math.max(1, Math.floor(L / 5));
  return Array.from({ length: n }, (_, k) => (L * (k + 1)) / (n + 1));
}

function facadeSlab(b, side, u0, v0, u1, v1, d0, d1, hex, box) {
  let x0, x1, z0, z1;
  if (side === 'n' || side === 's') {
    x0 = b.x0 + u0;
    x1 = b.x0 + u1;
    if (side === 'n') {
      z0 = b.z1 + d0;
      z1 = b.z1 + d1;
    } else {
      z0 = b.z0 - d1;
      z1 = b.z0 - d0;
    }
  } else {
    z0 = b.z0 + u0;
    z1 = b.z0 + u1;
    if (side === 'e') {
      x0 = b.x1 + d0;
      x1 = b.x1 + d1;
    } else {
      x0 = b.x0 - d1;
      x1 = b.x0 - d0;
    }
  }
  box(x0, v0, z0, x1, v1, z1, hex);
}

function facadeBox(b, side, u0, v0, u1, v1, depth, hex, box) {
  facadeSlab(b, side, u0, v0, u1, v1, -0.02, depth, hex, box);
}

export function decorateBuilding(api, b) {
  const rng = detailRng(Math.floor((b.x0 + 500) * 7919 + (b.z0 + 500) * 104729));
  const H = b.storeys * STOREY;
  const sides = [
    { side: 'n', L: b.x1 - b.x0 },
    { side: 's', L: b.x1 - b.x0 },
    { side: 'e', L: b.z1 - b.z0 },
    { side: 'w', L: b.z1 - b.z0 },
  ];

  for (const { side, L } of sides) {
    const open = b.open ? b.open[side] : true;
    facadeSlab(b, side, -0.1, 0, L + 0.1, 0.9, -0.02, 0.03, PLINTH, api.box);
    if (open) {
      for (let s = 0; s < b.storeys; s++) {
        const v0 = s * STOREY + 1.0;
        const v1 = s * STOREY + 2.6;
        for (const c of windowCenters(L)) {
          facadeSlab(b, side, c - 0.8, v0, c - 0.74, v1, -0.12, 0.03, TRIM, api.box);
          facadeSlab(b, side, c + 0.74, v0, c + 0.8, v1, -0.12, 0.03, TRIM, api.box);
          // Start at the wall face (d0 = 0, not facadeBox's -0.02): the -0.02 overlap
          // put the sill top / lintel underside coplanar with the wall's -> z-fighting.
          facadeSlab(b, side, c - 0.95, v0 - 0.12, c + 0.95, v0, 0, 0.14, TRIM, api.box);
          facadeSlab(b, side, c - 0.95, v1, c + 0.95, v1 + 0.14, 0, 0.1, TRIM, api.box);
          if (rng() < 0.25) facadeBox(b, side, c - 0.9, v0 - 0.22, c + 0.9, v0 - 0.12, 0.3, PLANTER, api.box);
          if (rng() < 0.2) {
            const sh = SHUTTERS[Math.floor(rng() * SHUTTERS.length)];
            facadeSlab(b, side, c - 1.2, v0, c - 0.97, v1, -0.02, 0.06, sh, api.box);
            facadeSlab(b, side, c + 0.97, v0, c + 1.2, v1, -0.02, 0.06, sh, api.box);
          }
        }
      }
      if (rng() < 0.4) {
        const dc = 1.3;
        facadeBox(b, side, dc - 0.6, 0, dc - 0.5, 2.25, 0.14, TRIM, api.box);
        facadeBox(b, side, dc + 0.5, 0, dc + 0.6, 2.25, 0.14, TRIM, api.box);
        facadeBox(b, side, dc - 0.6, 2.25, dc + 0.6, 2.35, 0.14, TRIM, api.box);
        facadeBox(b, side, dc - 0.5, 0, dc + 0.5, 2.2, 0.05, DOOR, api.box);
        facadeSlab(b, side, dc - 0.3, 1.45, dc + 0.3, 1.95, 0.05, 0.06, DOOR_GLASS, api.box);
        facadeSlab(b, side, dc - 0.8, 0, dc + 0.8, 0.14, -0.02, 0.5, STOOP, api.box);
        facadeBox(b, side, dc - 0.7, 2.4, dc + 1.2, 2.55, 0.6, AWNINGS[Math.floor(rng() * AWNINGS.length)], api.box);
      }
    }
    for (let s = 1; s < b.storeys; s++) {
      facadeBox(b, side, -0.1, s * STOREY - 0.08, L + 0.1, s * STOREY + 0.02, 0.08, TRIM, api.box);
    }
    facadeBox(b, side, -0.1, H - 0.4, L + 0.1, H, 0.32, TRIM, api.box);
    for (let u = 1.2; u < L - 1; u += 2.4) {
      facadeSlab(b, side, u, H - 0.85, u + 0.2, H - 0.4, 0.05, 0.3, CORBEL, api.box);
    }
    facadeBox(b, side, 0, 0, 0.4, H, 0.12, PILASTER, api.box);
    facadeBox(b, side, L - 0.4, 0, L, H, 0.12, PILASTER, api.box);
    if (rng() < 0.5) facadeBox(b, side, L * 0.5 + 0.3, 0, L * 0.5 + 0.42, H, 0.1, PIPE, api.box);
  }

  const x0 = b.x0 - 0.2;
  const x1 = b.x1 + 0.2;
  const z0 = b.z0 - 0.2;
  const z1 = b.z1 + 0.2;
  const base = H + 0.3;
  const ph = 0.7;
  const pt = 0.22;
  api.box(x0, base, z0, x1, base + ph, z0 + pt, ROOF_TRIM);
  api.box(x0, base, z1 - pt, x1, base + ph, z1, ROOF_TRIM);
  api.box(x0, base, z0, x0 + pt, base + ph, z1, ROOF_TRIM);
  api.box(x1 - pt, base, z0, x1, base + ph, z1, ROOF_TRIM);

  const units = Math.floor(rng() * 3);
  for (let i = 0; i < units; i++) {
    const ux = x0 + 1.5 + rng() * (x1 - x0 - 4.2);
    const uz = z0 + 1.5 + rng() * (z1 - z0 - 4);
    api.box(ux, base, uz, ux + 1.3, base + 0.9, uz + 1.0, METAL);
    api.box(ux + 0.1, base + 0.9, uz + 0.1, ux + 1.2, base + 0.95, uz + 0.9, DARK_METAL);
  }
  if (rng() < 0.35) {
    const hx = x0 + 1.2 + rng() * (x1 - x0 - 2.4);
    const hz = z0 + 1.2 + rng() * (z1 - z0 - 2.4);
    vcyl(api, hx, base, hz, 0.22, 0.2, 1.4, CHIMNEY, 10);
    api.box(hx - 0.28, base + 1.4, hz - 0.28, hx + 0.28, base + 1.5, hz + 0.28, DARK_METAL);
  }
  if (b.storeys >= 4 && rng() < 0.35) {
    const tx = x0 + 3 + rng() * (x1 - x0 - 7);
    const tz = z0 + 3 + rng() * (z1 - z0 - 7);
    for (const [dx, dz] of [[0, 0], [1.4, 0], [0, 1.4], [1.4, 1.4]]) {
      api.box(tx + dx, base, tz + dz, tx + dx + 0.12, base + 2.6, tz + dz + 0.12, DARK_METAL);
    }
    vcyl(api, tx + 0.7, base + 2.6, tz + 0.7, 0.95, 0.95, 1.7, WATER_TANK, 14);
    api.add(new THREE.ConeGeometry(1.05, 0.5, 14).translate(tx + 0.7, base + 4.55, tz + 0.7), DARK_METAL);
  }
}

export function decorateStreets(api, lots) {
  const rng = detailRng(99991);
  for (const { cx, cz } of lots) {
    api.box(cx + 12, 0, cz - 14, cx + 14, 0.14, cz + 14, SIDEWALK);
    api.box(cx - 14, 0, cz - 14, cx - 12, 0.14, cz + 14, SIDEWALK);
    api.box(cx - 12, 0, cz + 12, cx + 12, 0.14, cz + 14, SIDEWALK);
    api.box(cx - 12, 0, cz - 14, cx + 12, 0.14, cz - 12, SIDEWALK);

    api.box(cx + 14, 0, cz - 14, cx + 14.2, 0.2, cz + 14, CURB);
    api.box(cx - 14.2, 0, cz - 14, cx - 14, 0.2, cz + 14, CURB);
    api.box(cx - 14, 0, cz + 14, cx + 14, 0.2, cz + 14.2, CURB);
    api.box(cx - 14, 0, cz - 14.2, cx + 14, 0.2, cz - 14, CURB);

    for (const d of [-10, -2, 6]) {
      api.box(cx + 17.94, 0, cz + d, cx + 18.06, 0.02, cz + d + 4, LINE);
      api.box(cx + d, 0, cz + 17.94, cx + d + 4, 0.02, cz + 18.06, LINE);
    }

    for (let k = 0; k < 7; k++) {
      api.box(cx + 14.7 + k, 0, cz - 13.5, cx + 15.2 + k, 0.03, cz - 10.5, LINE);
      api.box(cx + 10.7, 0, cz + 14.7 + k, cx + 13.7, 0.03, cz + 15.2 + k, LINE);
    }

    if (rng() < 0.3) api.box(cx + 17.5, 0, cz - 7.5, cx + 18.5, 0.03, cz - 6.5, MANHOLE);
    if (rng() < 0.25) {
      const px = cx + 15 + rng() * 6;
      const pz = cz - 10 + rng() * 20;
      api.box(px, 0, pz, px + 2, 0.012, pz + 2, PATCH);
    }

    vcyl(api, cx + 12.8, 0.14, cz - 13.5, 0.27, 0.25, 0.9, BIN, 10);
    vcyl(api, cx + 12.8, 1.04, cz - 13.5, 0.3, 0.3, 0.06, DARK_METAL, 10);

    if (rng() < 0.6) {
      const z0 = cz + 3;
      const z1 = cz + 5.2;
      api.box(cx + 12.3, 0.42, z0, cx + 13.5, 0.5, z1, WOOD);
      api.box(cx + 12.3, 0.5, z0, cx + 12.4, 0.95, z1, WOOD);
      for (const x of [cx + 12.4, cx + 13.35]) {
        for (const z of [z0 + 0.15, z1 - 0.15]) {
          api.box(x - 0.04, 0.14, z - 0.04, x + 0.04, 0.42, z + 0.04, DARK_METAL);
        }
      }
    }

    if (rng() < 0.7) {
      const hx = cx - 13;
      const hz = cz - 5.5;
      vcyl(api, hx, 0.14, hz, 0.12, 0.11, 0.55, HYDRANT, 10);
      ball(api, hx, 0.69, hz, 0.12, HYDRANT, 8);
      api.box(hx - 0.22, 0.3, hz - 0.04, hx - 0.1, 0.38, hz + 0.04, HYDRANT);
    }

    if (rng() < 0.5) {
      const tx = cx - 13;
      const tz = cz + 13;
      vcyl(api, tx, 0.14, tz, 0.13, 0.1, 2.5, TRUNK, 8);
      ball(api, tx, 3.1, tz, 1.0, LEAF[Math.floor(rng() * LEAF.length)], 10);
      ball(api, tx + 0.45, 3.6, tz - 0.35, 0.7, LEAF[Math.floor(rng() * LEAF.length)], 8);
      ball(api, tx - 0.5, 2.9, tz + 0.3, 0.65, LEAF[Math.floor(rng() * LEAF.length)], 8);
    }

    const lx = cx + 13.2;
    const lz = cz + 13.2;
    vcyl(api, lx, 0.14, lz, 0.2, 0.16, 0.5, POLE, 10);
    vcyl(api, lx, 0.64, lz, 0.08, 0.06, 5.5, POLE, 10);
    api.box(lx, 6.0, lz - 0.06, lx + 2.0, 6.12, lz + 0.06, POLE);
    api.box(lx + 1.7, 5.9, lz - 0.2, lx + 2.2, 6.0, lz + 0.2, POLE);
    api.box(lx + 1.75, 5.84, lz - 0.16, lx + 2.15, 5.9, lz + 0.16, LAMP);

    if (rng() < 0.5) {
      const sx = cx - 13.4;
      const sz = cz - 13.4;
      vcyl(api, sx, 0.14, sz, 0.035, 0.035, 2.3, POLE, 6);
      api.add(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 8).rotateZ(Math.PI / 2).translate(sx, 2.25, sz), SIGN_RED);
    }
  }
}

export function decorateCar(api, x, z, along, hex) {
  const at = (u, v) => (along ? [x + u, z + v] : [x + v, z + u]);
  const bx = (u0, y0, v0, u1, y1, v1, col) => {
    const [ax, az] = at(u0, v0);
    const [cx2, cz2] = at(u1, v1);
    api.box(Math.min(ax, cx2), y0, Math.min(az, cz2), Math.max(ax, cx2), y1, Math.max(az, cz2), col);
  };

  bx(-1.26, 0.8, -0.57, 1.26, 1.4, 0.57, CAR_GLASS);
  bx(-1.05, 1.4, -0.52, 1.05, 1.46, 0.52, hex);
  bx(-2.16, 0.22, -0.9, -2.08, 0.5, 0.9, CAR_TRIM);
  bx(2.08, 0.22, -0.9, 2.16, 0.5, 0.9, CAR_TRIM);
  bx(2.09, 0.55, 0.45, 2.12, 0.68, 0.8, CAR_LIGHT);
  bx(2.09, 0.55, -0.8, 2.12, 0.68, -0.45, CAR_LIGHT);
  bx(-2.12, 0.55, 0.5, -2.09, 0.66, 0.85, CAR_TAIL);
  bx(-2.12, 0.55, -0.85, -2.09, 0.66, -0.5, CAR_TAIL);

  for (const u of [-1.35, 1.35]) {
    for (const v of [-0.95, 0.95]) {
      const [wx, wz] = at(u, v);
      const g = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12);
      if (along) g.rotateX(Math.PI / 2);
      else g.rotateZ(Math.PI / 2);
      api.add(g.translate(wx, 0.34, wz), TYRE);
    }
  }
}

// Open roof deck (third floor): crates, planters, a picnic table and a lantern.
// Everything the player can bump into is solid so it doesn't clip.
export function decorateRoof(api, b, solidBox, y) {
  const CRATE = 0x7a5a36;
  const CRATE_TOP = 0x8f6d44;
  const TUB = 0x5a4a3a;
  const LEAF_TOP = [0x3f6e33, 0x4c7f3c, 0x35592b];

  const crate = (x, z, ly) => solidBox(x, y + ly, z, x + 1, y + ly + 0.9, z + 1, CRATE);
  crate(-6, -4, 0);
  crate(-4.8, -4, 0);
  crate(-5.4, -4, 0.9);
  crate(-6, -2.6, 0);

  const planter = (x, z, i) => {
    solidBox(x, y, z, x + 1.4, y + 0.6, z + 0.6, TUB);
    ball(api, x + 0.7, y + 1.05, z + 0.3, 0.5, LEAF_TOP[i % LEAF_TOP.length]);
  };
  planter(-8.2, 2.5, 0);
  planter(-8.2, 4.2, 1);
  planter(6.4, -6.0, 2);

  solidBox(-1.0, y + 0.75, -0.6, 1.0, y + 0.85, 0.6, WOOD);
  solidBox(-0.9, y, -0.5, -0.8, y + 0.75, 0.5, DARK_METAL);
  solidBox(0.8, y, -0.5, 0.9, y + 0.75, 0.5, DARK_METAL);

  solidBox(2.6, y, -3.4, 2.7, y + 2.4, -3.3, DARK_METAL);
  ball(api, 2.65, y + 2.5, -3.35, 0.2, LAMP, 10);
}

export function decorateInterior(api, b, solidBox) {
  const rng = detailRng(4242);
  const T = 2 * STOREY;
  const plank = [0x8a6a48, 0x7d5f3f, 0x947452, 0x735636];
  let i = 0;
  for (let x = b.x0 + 0.3; x < b.x1 - 0.3; x += 0.32, i++) {
    api.box(x, T, b.z0 + 0.3, Math.min(x + 0.3, b.x1 - 0.3), T + 0.02, b.z1 - 0.3, plank[i % plank.length]);
  }
  const BASE = 0x2a2420;
  api.box(b.x0 + 0.3, T, b.z0 + 0.3, b.x0 + 0.36, T + 0.12, b.z1 - 0.3, BASE);
  api.box(b.x1 - 0.36, T, b.z0 + 0.3, b.x1 - 0.3, T + 0.12, b.z1 - 0.3, BASE);
  api.box(b.x0 + 0.3, T, b.z1 - 0.36, b.x1 - 0.3, T + 0.12, b.z1 - 0.3, BASE);
  api.box(b.x0 + 0.3, T, b.z0 + 0.3, b.x1 - 0.3, T + 0.12, b.z0 + 0.36, BASE);

  const PANEL = 0x4a3a2a;
  const RAIL = 0x5a4632;
  const walls = [
    [b.x0 + 0.3, b.z0 + 0.3, b.x0 + 0.33, b.z1 - 0.3],
    [b.x1 - 0.33, b.z0 + 0.3, b.x1 - 0.3, b.z1 - 0.3],
    [b.x0 + 0.3, b.z0 + 0.3, b.x1 - 0.3, b.z0 + 0.33],
    [b.x0 + 0.3, b.z1 - 0.33, b.x1 - 0.3, b.z1 - 0.3],
  ];
  for (const [a0, c0, a1, c1] of walls) {
    api.box(a0, T + 0.12, c0, a1, T + 0.85, c1, PANEL);
    api.box(a0, T + 0.85, c0, a1, T + 0.9, c1, RAIL);
  }

  const beam = 0x4a3a2a;
  for (const z of [-4, 0, 4]) api.box(b.x0 + 0.3, STOREY * 3 - 0.4, z - 0.12, b.x1 - 0.3, STOREY * 3, z + 0.12, beam);

  const sill = 0x8a6a48;
  const sillTop = T + 1.0;
  // Inner edge stops exactly at the wall face (WALL_T = 0.3); going past it
  // makes the sill top coplanar with the wall's window-bottom face -> z-fighting.
  for (const c of windowCenters(b.x1 - b.x0)) {
    facadeSlab(b, 'n', c - 0.9, sillTop - 0.07, c + 0.9, sillTop, -0.46, -0.3, sill, api.box);
    facadeSlab(b, 's', c - 0.9, sillTop - 0.07, c + 0.9, sillTop, -0.46, -0.3, sill, api.box);
  }
  for (const c of windowCenters(b.z1 - b.z0)) {
    facadeSlab(b, 'e', c - 0.9, sillTop - 0.07, c + 0.9, sillTop, -0.46, -0.3, sill, api.box);
    facadeSlab(b, 'w', c - 0.9, sillTop - 0.07, c + 0.9, sillTop, -0.46, -0.3, sill, api.box);
  }

  const pendant = (x, z) => {
    api.box(x - 0.01, 9.67, z - 0.01, x + 0.01, STOREY * 3, z + 0.01, 0x222222);
    vcyl(api, x, 9.45, z, 0.28, 0.1, 0.22, 0xe8dcae, 14);
  };
  pendant(3, 0);
  pendant(-6.5, -4);
  pendant(4.5, 5.5);

  api.box(-0.5, T, -3.5, 3.5, T + 0.03, 3.5, 0x6b2f2a);

  // Small side table with the pill on it (see PILL in config.js).
  solidBox(0.9, T, -2.0, 1.9, T + 0.9, -1.0, 0x5d4a35);
  // The pill is two capsule halves, red and white.
  api.box(PILL.x - 0.05, T + 0.9, PILL.z - 0.02, PILL.x, T + 0.95, PILL.z + 0.02, 0xc83a3a);
  api.box(PILL.x, T + 0.9, PILL.z - 0.02, PILL.x + 0.05, T + 0.95, PILL.z + 0.02, 0xf2f0ea);

  api.box(-0.9, 8.1, -4.7, -0.84, 9.5, -2.8, 0x3a2a1a);
  api.box(-0.84, 8.2, -4.6, -0.82, 9.4, -2.9, 0xd8cfb0);

  const bench = 0x6e4e2e;
  const steel = 0x2d3033;
  const top = T + 0.9;
  api.box(-7.6, T, -5.1, -5.5, top, -2.9, 0x5a3f25);
  api.box(-7.6, top, -5.1, -5.4, top + 0.08, -2.9, bench);
  for (const [z0, z1] of [[-4.9, -4.0], [-3.9, -3.0]]) {
    for (const [y0, y1] of [[T + 0.08, T + 0.4], [T + 0.45, T + 0.75]]) {
      api.box(-5.5, y0, z0, -5.44, y1, z1, 0x7a5a38);
      api.box(-5.44, (y0 + y1) / 2 - 0.03, (z0 + z1) / 2 - 0.1, -5.4, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2 + 0.1, 0x2a2a2a);
    }
  }
  api.box(-7.4, top + 0.08, -4.9, -6.9, top + 0.34, -4.4, steel);
  api.box(-7.4, top + 0.34, -4.9, -7.35, top + 0.5, -4.4, steel);
  api.box(-6.0, top + 0.08, -3.9, -5.6, top + 0.34, -3.4, steel);
  api.box(-5.85, top + 0.34, -3.8, -5.75, top + 0.7, -3.5, steel);
  api.box(-6.6, top + 0.08, -4.3, -6.52, top + 0.12, -4.25, 0x222222);
  api.box(-6.9, top + 0.08, -3.1, -6.2, top + 0.11, -3.0, 0x6a6e74);
  for (let k = 0; k < 8; k++) {
    const sx = -7.3 + rng() * 1.8;
    const sz = -4.8 + rng() * 1.6;
    api.box(sx, top + 0.08, sz, sx + 0.04, top + 0.1, sz + 0.02, 0xc0a04a);
  }
  api.box(-7.2, top + 0.08, -6.6, -7.0, top + 0.13, -6.5, 0x9a4a2a);
  api.box(-6.8, top + 0.08, -6.6, -6.4, top + 0.25, -6.5, 0x5a5f3a);

  api.box(-7.4, top + 1.1, -6.68, -5.6, top + 1.8, -6.62, 0x9a7d55);
  api.box(-7.0, top + 1.3, -6.6, -6.9, top + 1.5, -6.55, DARK_METAL);
  api.box(-6.2, top + 1.3, -6.6, -6.1, top + 1.5, -6.55, DARK_METAL);
  api.box(-6.4, top + 1.45, -6.6, -6.2, top + 1.7, -6.52, 0x222222);

  api.box(-6.4, top + 1.9, -6.6, -6.2, top + 2.1, -6.3, DARK_METAL);
  api.box(-6.4, top + 2.2, -6.4, -6.2, top + 2.4, -6.0, DARK_METAL);
  api.box(-6.8, top + 2.0, -6.0, -5.8, top + 2.25, -5.4, 0x2b3a2b);

  vcyl(api, -4.3, T, -2.3, 0.22, 0.22, 0.04, 0x222222, 12);
  vcyl(api, -4.3, T + 0.04, -2.3, 0.035, 0.035, 0.55, steel, 8);
  vcyl(api, -4.3, T + 0.59, -2.3, 0.2, 0.2, 0.07, bench, 12);

  api.box(-4.5, T + 0.44, -4.4, -3.9, T + 0.5, -3.9, 0x3a2e22);
  for (const [sx, sz] of [[-4.45, -4.35], [-3.95, -4.35], [-4.45, -3.95], [-3.95, -3.95]]) {
    api.box(sx - 0.03, T, sz - 0.03, sx + 0.03, T + 0.44, sz + 0.03, 0x2a2a2a);
  }

  const cab = 0x35404a;
  api.box(-7.4, T + 0.05, 3.6, -7.36, T + 1.95, 4.6, 0x2a3138);
  api.box(-7.36, T + 0.95, 4.02, -7.34, T + 1.0, 4.08, 0x111111);
  api.box(-7.36, T + 1.0, 4.02, -7.34, T + 1.04, 4.08, 0x111111);
  for (let r = 0; r < 3; r++) {
    api.box(-8.5, T + 2.02, 3.7 + r * 0.25, -7.5, T + 2.1, 3.78 + r * 0.25, 0x222a22);
  }
  api.box(-8.4, T, 2.2, -7.9, T + 0.45, 2.8, 0x5a5f3a);
  api.box(-8.4, T + 0.45, 2.2, -7.9, T + 0.8, 2.8, 0x5a5f3a);
  api.box(-7.7, T, 2.3, -7.2, T + 0.35, 2.9, 0x6a5a3a);

  const table = 0x4a3b2c;
  api.box(3.5, T + 0.9, 4.9, 5.5, T + 0.96, 6.1, 0x5d4a35);
  api.box(3.7, T + 0.96, 5.1, 4.1, T + 1.08, 5.45, 0xa8925e);
  api.box(4.15, T + 0.96, 5.1, 4.55, T + 1.08, 5.45, 0xa8925e);
  api.box(3.9, T + 1.08, 5.1, 4.35, T + 1.2, 5.3, 0xa8925e);
  api.box(4.6, T + 0.96, 5.6, 5.1, T + 1.16, 5.85, 0x5a5f3a);
  api.box(4.8, T + 0.96, 5.1, 4.82, T + 1.3, 5.12, 0x222222);

  api.box(3.6, T + 0.45, 3.9, 4.5, T + 0.5, 4.6, 0x3a2e22);
  api.box(3.6, T + 0.5, 4.55, 4.5, T + 0.95, 4.6, 0x3a2e22);

  solidBox(8.2, T, -6.0, 8.7, T + 1.2, -2.0, 0x4a4a48);
  for (let k = 0; k < 6; k++) {
    api.box(8.3 + (k % 3) * 0.12, T + 1.2, -5.6 + Math.floor(k / 3) * 0.6 + k * 0.1, 8.4 + (k % 3) * 0.12, T + 1.36, -5.5 + Math.floor(k / 3) * 0.6 + k * 0.1, 0x9aa0a6);
  }

  api.box(4.6, T, -4.2, 5.4, T + 0.6, -3.4, 0x6b5238);
  api.box(4.7, T + 0.6, -4.1, 5.3, T + 1.2, -3.5, 0x5d4a35);

  vcyl(api, 7.4, T, -5.6, 0.3, 0.3, 0.9, 0x3d4a3a, 12);
  vcyl(api, 7.4, T + 0.15, -5.6, 0.31, 0.31, 0.05, 0x222222, 12);
  vcyl(api, 7.4, T + 0.7, -5.6, 0.31, 0.31, 0.05, 0x222222, 12);
  vcyl(api, 7.4, T + 0.9, -5.6, 0.27, 0.27, 0.03, 0x2a2a2a, 12);

  vcyl(api, 7.7, T, 6.0, 0.2, 0.17, 0.45, 0x8a4a2a, 10);
  ball(api, 7.7, T + 0.85, 6.0, 0.38, PLANTER, 8);
  ball(api, 7.45, T + 0.7, 6.2, 0.25, 0x4a7d3c, 8);
}
