const STOREY = 3.5;

const TRIM = 0xd8d0bf;
const PILASTER = 0x8c8577;
const PIPE = 0x4a4a4a;
const AWNINGS = [0x7a2e2a, 0x2f5a6b, 0x6b5a2a, 0x2e4a2e, 0x4a3b6b];
const PLANTER = 0x3f6b35;
const DOOR = 0x4a3323;
const METAL = 0x8a9097;
const DARK_METAL = 0x3a3f46;
const ROOF_TRIM = 0x55504a;

const SIDEWALK = 0xa8a59b;
const CURB = 0x6c6a64;
const LINE = 0xe6e2c8;
const MANHOLE = 0x2a2a2a;
const PATCH = 0x222225;
const TRUNK = 0x4a3520;
const LEAF = 0x3f6e33;
const BIN = 0x2f4a33;
const POLE = 0x3a3d42;
const LAMP = 0xfff0b8;

export function detailRng(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function windowCenters(L) {
  const n = Math.max(1, Math.floor(L / 5));
  return Array.from({ length: n }, (_, k) => (L * (k + 1)) / (n + 1));
}

function facadeBox(b, side, u0, v0, u1, v1, depth, hex, box) {
  let x0, x1, z0, z1;
  if (side === 'n' || side === 's') {
    x0 = b.x0 + u0;
    x1 = b.x0 + u1;
    if (side === 'n') {
      z0 = b.z1 - 0.02;
      z1 = b.z1 + depth;
    } else {
      z0 = b.z0 - depth;
      z1 = b.z0 + 0.02;
    }
  } else {
    z0 = b.z0 + u0;
    z1 = b.z0 + u1;
    if (side === 'e') {
      x0 = b.x1 - 0.02;
      x1 = b.x1 + depth;
    } else {
      x0 = b.x0 - depth;
      x1 = b.x0 + 0.02;
    }
  }
  box(x0, v0, z0, x1, v1, z1, hex);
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
    if (open) {
      for (let s = 0; s < b.storeys; s++) {
        const v0 = s * STOREY + 1.0;
        const v1 = s * STOREY + 2.6;
        for (const c of windowCenters(L)) {
          facadeBox(b, side, c - 0.95, v0 - 0.12, c + 0.95, v0, 0.14, TRIM, api.box);
          facadeBox(b, side, c - 0.95, v1, c + 0.95, v1 + 0.14, 0.1, TRIM, api.box);
          if (rng() < 0.25) facadeBox(b, side, c - 0.9, v0 - 0.22, c + 0.9, v0 - 0.12, 0.3, PLANTER, api.box);
        }
      }
      if (rng() < 0.4) {
        const dc = 1.3;
        facadeBox(b, side, dc - 0.6, 0, dc - 0.5, 2.25, 0.14, TRIM, api.box);
        facadeBox(b, side, dc + 0.5, 0, dc + 0.6, 2.25, 0.14, TRIM, api.box);
        facadeBox(b, side, dc - 0.6, 2.25, dc + 0.6, 2.35, 0.14, TRIM, api.box);
        facadeBox(b, side, dc - 0.5, 0, dc + 0.5, 2.2, 0.05, DOOR, api.box);
        facadeBox(b, side, dc - 0.7, 2.4, dc + 1.2, 2.55, 0.6, AWNINGS[Math.floor(rng() * AWNINGS.length)], api.box);
      }
    }
    for (let s = 1; s < b.storeys; s++) {
      facadeBox(b, side, -0.1, s * STOREY - 0.08, L + 0.1, s * STOREY + 0.02, 0.08, TRIM, api.box);
    }
    facadeBox(b, side, -0.1, H - 0.4, L + 0.1, H, 0.32, TRIM, api.box);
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
  if (b.storeys >= 4 && rng() < 0.35) {
    const tx = x0 + 3 + rng() * (x1 - x0 - 7);
    const tz = z0 + 3 + rng() * (z1 - z0 - 7);
    for (const [dx, dz] of [[0, 0], [1.4, 0], [0, 1.4], [1.4, 1.4]]) {
      api.box(tx + dx, base, tz + dz, tx + dx + 0.12, base + 2.6, tz + dz + 0.12, DARK_METAL);
    }
    api.box(tx - 0.2, base + 2.6, tz - 0.2, tx + 1.8, base + 4.3, tz + 1.8, 0x6b4a2b);
    api.box(tx - 0.25, base + 4.3, tz - 0.25, tx + 1.85, base + 4.45, tz + 1.85, DARK_METAL);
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

    if (rng() < 0.3) api.box(cx + 17.5, 0, cz - 7.5, cx + 18.5, 0.03, cz - 6.5, MANHOLE);
    if (rng() < 0.25) {
      const px = cx + 15 + rng() * 6;
      const pz = cz - 10 + rng() * 20;
      api.box(px, 0, pz, px + 2, 0.012, pz + 2, PATCH);
    }

    api.box(cx + 12.5, 0.14, cz - 13.8, cx + 13.1, 1.04, cz - 13.2, BIN);
    api.box(cx + 12.45, 1.04, cz - 13.85, cx + 13.15, 1.1, cz - 13.15, DARK_METAL);

    if (rng() < 0.5) {
      api.box(cx - 13.11, 0.14, cz + 12.89, cx - 12.89, 2.54, cz + 13.11, TRUNK);
      api.box(cx - 14.0, 2.4, cz + 11.9, cx - 12.0, 4.2, cz + 13.9, LEAF);
    }

    api.box(cx + 13.1, 0.14, cz + 13.1, cx + 13.3, 6.2, cz + 13.3, POLE);
    api.box(cx + 13.1, 6.0, cz + 13.1, cx + 15.2, 6.15, cz + 13.3, POLE);
    api.box(cx + 14.9, 5.85, cz + 13.1, cx + 15.4, 6.0, cz + 13.3, LAMP);
  }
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

  const beam = 0x4a3a2a;
  for (const z of [-4, 0, 4]) api.box(b.x0 + 0.3, STOREY * 3 - 0.4, z - 0.12, b.x1 - 0.3, STOREY * 3, z + 0.12, beam);

  api.box(2.98, 9.7, -0.02, 3.02, STOREY * 3 - 0.4, 0.02, 0x222222);
  api.box(2.7, 9.45, -0.3, 3.3, 9.7, 0.3, 0xe8dcae);

  api.box(-0.5, T, -3.5, 3.5, T + 0.03, 3.5, 0x6b2f2a);

  api.box(-0.9, 8.1, -4.7, -0.84, 9.5, -2.8, 0x3a2a1a);
  api.box(-0.84, 8.2, -4.6, -0.82, 9.4, -2.9, 0xd8cfb0);

  const bench = 0x6e4e2e;
  const steel = 0x2d3033;
  const top = T + 0.9;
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
}
