import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  decorateBuilding,
  decorateStreets,
  decorateInterior,
  decorateRoof,
  decorateCar,
  decorateRooms,
  decorateRubble,
  damageFor,
} from './detail.js';
import { NEST, PILL, WORKBENCH } from './config.js';

export const STOREY = 3.5;
export const LOT = 36;
export const LOT_RANGE = 6;
export const WORLD_HALF = (LOT_RANGE + 0.5) * LOT;
const WALL_T = 0.3;
const CELL = 12;
const PALETTE = [0x8a5a44, 0x9c8a74, 0x6e6a66, 0xa8a095, 0x5d4a3f, 0x7b6b5a, 0x7d7f85, 0x9a6d55];
const ROOF = 0x5a5a60;
const FLOOR = 0x8c7f68;
const GRASS = 0x3d5a2c;
const ASPHALT = 0x2e2e31;
const CAR_COLORS = [0x8c1d18, 0x1d3a6b, 0xcfcfcf, 0x2b2b2b, 0x6d7a3a, 0xb08b2e];
const PLAYER_B = { x0: -9, x1: 9, z0: -7, z1: 7, storeys: 3 };
const STEP = 0.6;
const STEP_HEX = 0x8f8a82;
const RAIL_HEX = 0x4a4a4a;
const PARAPET_HEX = 0x6b6358;
export const walkPads = [];

export const solids = [];
export const buildings = [];
let playerB = null;
const grid = new Map();
const geoms = [];

// Empties the shared world state, so the next map can be built into a clean slate.
export function resetWorld() {
  solids.length = 0;
  buildings.length = 0;
  walkPads.length = 0;
  grid.clear();
  geoms.length = 0;
  playerB = null;
}

// Merges every box added since the last reset into one mesh. Builders call this once at the end.
export function commitMesh() {
  const geo = mergeGeometries(geoms, false);
  for (const g of geoms) g.dispose();
  geoms.length = 0;
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  geo.deleteAttribute('uv');
  return geo;
}

export function box(x0, y0, z0, x1, y1, z1, hex) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  geoms.push(paint(g, hex));
}

function cellKeys(x0, z0, x1, z1) {
  const keys = [];
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
    for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++) {
      keys.push(i * 100003 + k);
    }
  }
  return keys;
}

export function solidBox(x0, y0, z0, x1, y1, z1, hex) {
  const s = { x0, y0, z0, x1, y1, z1 };
  solids.push(s);
  for (const key of cellKeys(x0, z0, x1, z1)) {
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(s);
  }
  box(x0, y0, z0, x1, y1, z1, hex);
}

export function querySolids(x0, z0, x1, z1) {
  const out = new Set();
  for (const key of cellKeys(x0, z0, x1, z1)) {
    const list = grid.get(key);
    if (list) for (const s of list) out.add(s);
  }
  return out;
}

export function blockedAt(x, z, r, yMin = 0, yMax = 1.8) {
  for (const s of querySolids(x - r, z - r, x + r, z + r)) {
    if (s.y1 <= yMin || s.y0 >= yMax) continue;
    const dx = Math.max(s.x0 - x, 0, x - s.x1);
    const dz = Math.max(s.z0 - z, 0, z - s.z1);
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

export function inBuilding(x, z, margin = 0) {
  for (const b of buildings) {
    if (x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin) return true;
  }
  return false;
}

export function segmentSolidHit(p0, p1) {
  const x0 = Math.min(p0.x, p1.x), x1 = Math.max(p0.x, p1.x);
  const z0 = Math.min(p0.z, p1.z), z1 = Math.max(p0.z, p1.z);
  let best = Infinity;
  for (const s of querySolids(x0, z0, x1, z1)) {
    const t = segmentAABB(p0, p1, s);
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

export function segmentAABB(p0, p1, b) {
  let tmin = 0;
  let tmax = 1;
  const o = [p0.x, p0.y, p0.z];
  const d = [p1.x - p0.x, p1.y - p0.y, p1.z - p0.z];
  const mn = [b.x0, b.y0, b.z0];
  const mx = [b.x1, b.y1, b.z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mn[i] || o[i] > mx[i]) return -1;
    } else {
      let t1 = (mn[i] - o[i]) / d[i];
      let t2 = (mx[i] - o[i]) / d[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
  }
  return tmin;
}

function facadeRects(L, H, openings) {
  const us = [...new Set([0, L, ...openings.flatMap((o) => [o[0], o[2]])])].sort((a, b) => a - b);
  const vs = [...new Set([0, H, ...openings.flatMap((o) => [o[1], o[3]])])].sort((a, b) => a - b);
  const rects = [];
  for (let j = 0; j < vs.length - 1; j++) {
    let runStart = null;
    const vc = (vs[j] + vs[j + 1]) / 2;
    for (let i = 0; i < us.length - 1; i++) {
      const uc = (us[i] + us[i + 1]) / 2;
      const open = openings.some((o) => uc > o[0] && uc < o[2] && vc > o[1] && vc < o[3]);
      if (!open) {
        if (runStart === null) runStart = us[i];
      } else if (runStart !== null) {
        rects.push([runStart, vs[j], us[i], vs[j + 1]]);
        runStart = null;
      }
    }
    if (runStart !== null) rects.push([runStart, vs[j], us[us.length - 1], vs[j + 1]]);
  }
  return rects;
}

function windowOpenings(L, storeys, enabled) {
  const out = [];
  if (!enabled) return out;
  const n = Math.max(1, Math.floor(L / 5));
  for (let s = 0; s < storeys; s++) {
    for (let k = 0; k < n; k++) {
      const c = (L * (k + 1)) / (n + 1);
      out.push([c - 0.8, s * STOREY + 1.0, c + 0.8, s * STOREY + 2.6]);
    }
  }
  return out;
}

function addFacade(b, side, hex, enabled, solid) {
  const alongX = side === 'n' || side === 's';
  const L = alongX ? b.x1 - b.x0 : b.z1 - b.z0;
  const H = b.storeys * STOREY;
  const rects = facadeRects(L, H, [...windowOpenings(L, b.storeys, enabled), ...(b.doors?.[side] ?? [])]);
  for (const [u0, v0, u1, v1] of rects) {
    if (alongX) {
      const z0 = side === 'n' ? b.z1 - WALL_T : b.z0;
      const z1 = side === 'n' ? b.z1 : b.z0 + WALL_T;
      solid(b.x0 + u0, v0, z0, b.x0 + u1, v1, z1, hex);
    } else {
      const x0 = side === 'e' ? b.x1 - WALL_T : b.x0;
      const x1 = side === 'e' ? b.x1 : b.x0 + WALL_T;
      solid(x0, v0, b.z0 + u0, x1, v1, b.z0 + u1, hex);
    }
  }
}

// Boxes for a half destroyed building: anything above the cut plane on the far side is dropped,
// and anything straddling the cut is trimmed to it. Undamaged buildings get the plain API.
function clipApi(b) {
  const d = b.damage;
  if (!d) return detailApi;
  const trimX1 = (x0, y0, x1) => {
    if (y0 < d.cutH - 0.01) return x1;
    if (x0 >= d.cutX) return null;
    return Math.min(x1, d.cutX);
  };
  return {
    box(x0, y0, z0, x1, y1, z1, hex) {
      const nx1 = trimX1(x0, y0, x1);
      if (nx1 !== null) box(x0, y0, z0, nx1, y1, z1, hex);
    },
    solidBox(x0, y0, z0, x1, y1, z1, hex) {
      const nx1 = trimX1(x0, y0, x1);
      if (nx1 !== null) solidBox(x0, y0, z0, nx1, y1, z1, hex);
    },
    add(g, hex) {
      g.computeBoundingBox();
      const { min } = g.boundingBox;
      if (min.y < d.cutH - 0.01 || min.x < d.cutX) detailApi.add(g, hex);
    },
  };
}

function buildShell(b, rnd) {
  const hex = PALETTE[Math.floor(rnd() * PALETTE.length)];
  const api = clipApi(b);
  b.open = {};
  for (const side of ['n', 's', 'e', 'w']) {
    const open = b.player ? true : rnd() < 0.8;
    b.open[side] = open;
    addFacade(b, side, hex, open, api.solidBox);
  }
  api.box(b.x0, 0.05, b.z0, b.x1, 0.1, b.z1, FLOOR);
  if (!b.player) {
    for (let s = 1; s < b.storeys; s++) {
      api.box(b.x0 + 0.3, s * STOREY - 0.15, b.z0 + 0.3, b.x1 - 0.3, s * STOREY, b.z1 - 0.3, FLOOR);
    }
  }
  const H = b.storeys * STOREY;
  api.box(b.x0 - 0.2, H, b.z0 - 0.2, b.x1 + 0.2, H + 0.3, b.z1 + 0.2, ROOF);
  decorateBuilding(api, b);
  if (!b.player) decorateRooms(api, b);
  if (b.damage) decorateRubble(detailApi, b);
}

// Adds any geometry, painted in one colour, to the merged mesh. For builders outside this file.
export function addGeom(g, hex) {
  geoms.push(paint(g, hex));
}

const detailApi = { box, solidBox, add: addGeom };

// The street. Builds into `root` and returns its mesh, bounds and the layout the game needs.
export function buildCity(root) {
  resetWorld();
  const rnd = mulberry32(1337);
  const lotCenters = [];

  box(-WORLD_HALF - 20, -0.1, -WORLD_HALF - 20, WORLD_HALF + 20, 0, WORLD_HALF + 20, ASPHALT);

  for (let ix = -LOT_RANGE; ix <= LOT_RANGE; ix++) {
    for (let iz = -LOT_RANGE; iz <= LOT_RANGE; iz++) {
      const cx = ix * LOT;
      const cz = iz * LOT;
      box(cx - 12, 0, cz - 12, cx + 12, 0.05, cz + 12, GRASS);
      lotCenters.push({ cx, cz });
      if (ix === 0 && iz === 0) continue;
      if (rnd() < 0.15) continue;
      const fw = 12 + rnd() * 8;
      const fd = 12 + rnd() * 8;
      const ox = (rnd() * 2 - 1) * (11 - fw / 2);
      const oz = (rnd() * 2 - 1) * (11 - fd / 2);
      const b = {
        x0: cx + ox - fw / 2,
        x1: cx + ox + fw / 2,
        z0: cz + oz - fd / 2,
        z1: cz + oz + fd / 2,
        storeys: 1 + Math.floor(rnd() * 5),
      };
      b.damage = damageFor(b);
      buildShell(b, rnd);
      buildings.push(b);
    }
  }

  decorateStreets(detailApi, lotCenters);
  buildPlayerBuilding();

  let cars = 0;
  for (let tries = 0; tries < 400 && cars < 45; tries++) {
    const x = (rnd() * 2 - 1) * WORLD_HALF;
    const z = (rnd() * 2 - 1) * WORLD_HALF;
    if (Math.hypot(x, z) < 25 || inBuilding(x, z, 2) || blockedAt(x, z, 3)) continue;
    const along = rnd() < 0.5;
    const L = 4.2;
    const W = 1.9;
    const hex = CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)];
    const hx = along ? L / 2 : W / 2;
    const hz = along ? W / 2 : L / 2;
    solidBox(x - hx, 0, z - hz, x + hx, 0.8, z + hz, hex);
    decorateCar(detailApi, x, z, along, hex);
    cars++;
  }

  const mesh = commitMesh();
  root.add(mesh);
  const bounds = { x0: -WORLD_HALF, x1: WORLD_HALF, z0: -WORLD_HALF, z1: WORLD_HALF };
  return { mesh, bounds, layout: { spawn: NEST, workbench: WORKBENCH, pill: PILL } };
}

export function groundAt(x, z, feet) {
  let best = 0;
  for (const p of walkPads) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    const t = p.z1 === p.z0 ? 0 : (z - p.z0) / (p.z1 - p.z0);
    const h = p.h0 + (p.h1 - p.h0) * t;
    if (h <= feet + STEP && h > best) best = h;
  }
  return best;
}

// Outside stairs, deck -> roof only: a landing on the east wall at deck height
// (reached through a door in the wall), then one flight of small rises up to
// the open roof deck. The flight ends inside the roof's footprint, so you step
// straight onto the roof instead of into a corner. Nothing goes down to the
// ground, and every pad is entered from its neighbour, so there are no gaps
// for groundAt to fall through.
const LANDING_Z = [-0.9, 1.2];
const FLIGHT_STEPS = 9;
const FLIGHT_RUN = 0.35;

function buildOutsideStairs(b) {
  const deck = 2 * STOREY;
  const roof = b.storeys * STOREY + 0.3;
  const xIn = b.x1 - WALL_T;
  const xOut = b.x1 + 1.4;
  const [lz0, lz1] = LANDING_Z;

  walkPads.push({ x0: xIn, x1: xOut, z0: lz0, z1: lz1, h0: deck, h1: deck });
  box(b.x1, deck - 0.2, lz0, xOut, deck, lz1, STEP_HEX);
  solidBox(xIn, deck, lz0 - 0.1, xOut + 0.1, deck + 1, lz0, RAIL_HEX);
  solidBox(xOut, deck, lz0, xOut + 0.1, deck + 1, lz1, RAIL_HEX);
  for (const z of [lz0 + 0.1, lz1 - 0.1]) box(b.x1 + 0.6, 0, z - 0.1, b.x1 + 0.8, deck - 0.2, z + 0.1, STEP_HEX);

  const rise = (roof - deck) / FLIGHT_STEPS;
  for (let k = 1; k <= FLIGHT_STEPS; k++) {
    const z0 = lz1 + (k - 1) * FLIGHT_RUN;
    const z1 = z0 + FLIGHT_RUN;
    const h = deck + k * rise;
    walkPads.push({ x0: xIn, x1: xOut, z0, z1, h0: h, h1: h });
    box(b.x1, h - 0.2, z0, xOut, h, z1, STEP_HEX);
    solidBox(xOut, h, z0, xOut + 0.1, h + 1, z1, RAIL_HEX);
  }

  // Roof deck (third floor), open to the sky; parapet stops where the stairs arrive.
  const flightTop = lz1 + FLIGHT_STEPS * FLIGHT_RUN;
  walkPads.push({ x0: b.x0 - 0.2, x1: b.x1 + 0.2, z0: b.z0 - 0.2, z1: b.z1 + 0.2, h0: roof, h1: roof });
  // Where the flight arrives, the roof reaches out to the stair rail, so the top step opens onto the roof.
  walkPads.push({ x0: b.x1 - 0.2, x1: xOut, z0: flightTop, z1: b.z1 + 0.2, h0: roof, h1: roof });
  box(b.x1 - 0.2, roof - 0.2, flightTop, xOut, roof, b.z1 + 0.2, ROOF);
  solidBox(xOut, roof, flightTop, xOut + 0.1, roof + 1, b.z1 + 0.2, PARAPET_HEX);
  solidBox(b.x0 - 0.3, roof, b.z0 - 0.3, b.x1 + 0.3, roof + 1, b.z0 - 0.2, PARAPET_HEX);
  solidBox(b.x0 - 0.3, roof, b.z0 - 0.2, b.x0 - 0.2, roof + 1, b.z1 + 0.2, PARAPET_HEX);
  // Runs out to the stair rail so the top of the flight has no open end.
  solidBox(b.x0 - 0.3, roof, b.z1 + 0.2, xOut + 0.1, roof + 1, b.z1 + 0.3, PARAPET_HEX);
  solidBox(b.x1 + 0.2, roof, b.z0 - 0.2, b.x1 + 0.3, roof + 1, lz1, PARAPET_HEX);
  decorateRoof(detailApi, b, solidBox, roof);
}

function buildPlayerBuilding() {
  const b = { ...PLAYER_B, player: true };
  playerB = b;
  const partH = STOREY * b.storeys;
  const top = 2 * STOREY;
  // East wall door at deck level, between the two upper-storey windows (z -0.6..0.6).
  b.doors = { e: [[6.4, top, 7.6, top + 2.0]] };
  buildShell(b, () => 0.5);
  solidBox(-1 - WALL_T / 2, 0, -7, -1 + WALL_T / 2, partH, -2, 0x8a7f72);
  solidBox(-1 - WALL_T / 2, 0, 2, -1 + WALL_T / 2, partH, 7, 0x8a7f72);

  for (const h of [STOREY, top]) {
    box(b.x0 + 0.3, h - 0.15, b.z0 + 0.3, b.x1 - 0.3, h, b.z1 - 0.3, FLOOR);
  }
  walkPads.push({ x0: b.x0 + 0.3, x1: b.x1 - 0.3, z0: b.z0 + 0.3, z1: b.z1 - 0.3, h0: top, h1: top });

  solidBox(-7.5, top, -5, -5.5, top + 0.9, -3, 0x6b5238);
  solidBox(-8.6, top, 3.5, -7.4, top + 2.0, 4.7, 0x35404a);
  solidBox(3.6, top, 5.0, 5.4, top + 0.9, 6.0, 0x4a3b2c);
  decorateInterior(detailApi, b, solidBox);
  buildOutsideStairs(b);
  buildings.push(b);
}

export function nearPlayerBuilding(x, z, margin) {
  const b = playerB;
  if (!b) return false;
  return x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin;
}
