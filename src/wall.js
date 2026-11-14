import * as THREE from 'three';
import { box, solidBox, addGeom, commitMesh, resetWorld, walkPads } from './city.js';
import { detailRng } from './detail.js';

// The wall: a long concrete barrier, twelve metres high, with a walkway along its top. The forest
// is on the outside (north, +z) and the compound on the inside (south, -z). The shack sits on the
// walkway, with a stove, a workbench, the pill and one slit to shoot through.
const H = 12; // top of the wall: the walkway and the shack floor
const LEN = 350; // the wall runs from -LEN to LEN along x
const HALF = 2.5; // half the thickness: five metres across the top
const INNER = HALF - 0.3; // the walkway's edge, just inside the parapets
const PARAPET = 1.0; // low enough to see over while standing on the walkway
const WALK = 80; // towers at x = ±WALK close the walkway off
const FIELD_END = 350; // the forest runs out to here, and the fog takes over

const SHACK_H = 2.6;
const SHACK_T = 0.22; // thickness of the shack walls
const SHACK = { x0: -2.5, x1: 2.5, z0: -INNER, z1: 1.2 }; // outer footprint
const SHACK_IN = { x0: -2.28, x1: 2.28, z0: -1.98, z1: 0.98 }; // inside the walls: where the stove warms you
const SLIT = { half: 0.11, y0: 1.35, y1: 1.85 }; // the slit in the north wall, above the shack floor

const WALL_SPAWN = { x: 0, z: -0.2, feet: H, yaw: Math.PI }; // in front of the slit, facing north
const WALL_WORKBENCH = { x: -1.6, z: -1.6 };
const WALL_PILL = { x: 1.7, z: -1.5 };
const STOVE_AT = { x: 1.6, z: 0.35 };

const CONCRETE = 0x8e8a82;
const CONCRETE_DARK = 0x6c6963;
const DECK = 0x7a766e;
const STEEL = 0x5d646c;
const STEEL_DARK = 0x33373d;
const LAMP = 0xf2efe0;
const WIRE = 0x2a2d31;
const TOWER = 0x4f5a52;
const FOREST = 0x2c3d24;
const GRAVEL = 0x5f5b54;
const CONTAINER = [0x7a3b2a, 0x3b5566, 0x5c6b3a, 0x6b5a3a];
const TIMBER = 0x6a5238;
const ROOF = 0x2e2c2a;
const PLYWOOD = 0x9a7d55;
const BENCH = 0x6e4e2e;
const TOOLBOX = 0x8a2e26;
const PEGBOARD = 0x8c7b5e;
const PILL_RED = 0xc83a3a;
const PILL_WHITE = 0xf2f0ea;
const STOVE = 0x2a2a2d;
const FLUE = 0x4a4d52;
const FIRE = 0xffa040;
const TRUNK = 0x3e2c1b;
const LEAVES = [0x2e4f25, 0x3a5e2b, 0x27431f];

const TREES = 900;
const STOVE_LIGHT = 1.6; // candela. Enough to warm the room without washing out the timber.

// Builds the wall into `root`. Returns the merged mesh, the zombie bounds, the layout the game needs, and
// an update(dt) for the stove's flicker.
export function buildWall(root) {
  resetWorld();
  const rnd = detailRng(2024);
  buildGround();
  buildWallBody();
  const update = buildShack(root);
  buildForest(rnd);
  buildCompound(rnd);
  const mesh = commitMesh();
  root.add(mesh);
  return {
    mesh,
    bounds: { x0: -LEN, x1: LEN, z0: HALF + 3, z1: FIELD_END },
    layout: { spawn: WALL_SPAWN, workbench: WALL_WORKBENCH, pill: WALL_PILL, shack: SHACK_IN },
    update,
  };
}

function buildGround() {
  box(-LEN - 60, -0.1, HALF, LEN + 60, 0, FIELD_END + 60, FOREST);
  box(-LEN - 60, -0.1, -FIELD_END - 60, LEN + 60, 0, -HALF, GRAVEL);
}

function buildWallBody() {
  solidBox(-LEN, 0, -HALF, LEN, H, HALF, CONCRETE);
  // Parapets on both edges. The outer one has razor wire along its top.
  solidBox(-LEN, H, HALF - 0.3, LEN, H + PARAPET, HALF, CONCRETE_DARK);
  solidBox(-LEN, H, -HALF, LEN, H + PARAPET, -HALF + 0.3, CONCRETE_DARK);
  for (let x = -LEN; x < LEN; x += 3) {
    box(x, H + PARAPET, HALF - 0.12, x + 0.06, H + PARAPET + 0.45, HALF - 0.06, WIRE);
  }
  box(-LEN, H + PARAPET + 0.42, HALF - 0.14, LEN, H + PARAPET + 0.46, HALF - 0.1, WIRE);

  // The walkway. Its walkable pad is the wall top itself, so you stand at the same height as the shack floor.
  walkPads.push({ x0: -WALK, x1: WALK, z0: -INNER, z1: INNER, h0: H, h1: H });
  box(-WALK, H, -INNER, WALK, H + 0.02, INNER, DECK);
  for (const x0 of [-WALK - 3, WALK]) {
    solidBox(x0, H, -HALF, x0 + 3, H + 4.2, HALF, TOWER);
    box(x0 - 0.2, H + 4.2, -HALF - 0.2, x0 + 3.2, H + 4.5, HALF + 0.2, CONCRETE_DARK);
  }

  // Pilasters on the outer face, and floodlights on poles in front of the wall.
  for (let x = -LEN + 5; x < LEN; x += 10) box(x, 0, HALF, x + 0.6, H - 0.2, HALF + 0.35, CONCRETE_DARK);
  for (let x = -LEN + 25; x < LEN; x += 50) {
    solidBox(x, 0, HALF + 1.2, x + 0.3, H + 5, HALF + 1.5, STEEL_DARK);
    box(x - 0.2, H + 4.6, HALF + 1.2, x + 0.5, H + 5.1, HALF + 3.4, STEEL);
    box(x - 0.2, H + 4.2, HALF + 3.0, x + 0.5, H + 4.6, HALF + 3.4, LAMP);
  }
}

// The shack on the walkway. Returns the function that flickers the stove light.
function buildShack(root) {
  const { x0, x1, z0, z1 } = SHACK;
  const top = H + SHACK_H;
  const T = SHACK_T;
  const I = SHACK_IN;

  // South and east walls.
  solidBox(x0, H, z0, x1, top, z0 + T, TIMBER);
  solidBox(x1 - T, H, z0, x1, top, z1, TIMBER);
  // North wall (faces the forest): the slit is the only gap, a hand's width of open air at eye height.
  solidBox(x0, H, z1 - T, -SLIT.half, top, z1, TIMBER);
  solidBox(SLIT.half, H, z1 - T, x1, top, z1, TIMBER);
  solidBox(-SLIT.half, H, z1 - T, SLIT.half, H + SLIT.y0, z1, TIMBER);
  solidBox(-SLIT.half, H + SLIT.y1, z1 - T, SLIT.half, top, z1, TIMBER);
  // West wall, with the doorway onto the walkway (z from -1.2 to -0.1).
  solidBox(x0, H, z0, x0 + T, top, -1.2, TIMBER);
  solidBox(x0, H, -0.1, x0 + T, top, z1, TIMBER);
  solidBox(x0, H + 2.2, -1.2, x0 + T, top, -0.1, TIMBER);
  box(x0 - 0.15, top, z0 - 0.15, x1 + 0.15, top + 0.25, z1 + 0.15, ROOF);
  box(I.x0, H + 0.02, I.z0, I.x1, H + 0.03, I.z1, PLYWOOD);

  // Workbench on the west side, with a pegboard on the wall above it and a toolbox on top.
  const wb = WALL_WORKBENCH;
  solidBox(wb.x - 0.6, H, wb.z - 0.3, wb.x + 0.6, H + 0.9, wb.z + 0.3, BENCH);
  box(wb.x - 0.65, H + 0.9, wb.z - 0.35, wb.x + 0.65, H + 0.96, wb.z + 0.35, PLYWOOD);
  box(I.x0, H + 1.2, -1.9, I.x0 + 0.03, H + 2.2, -1.3, PEGBOARD);
  box(wb.x + 0.2, H + 0.96, wb.z - 0.2, wb.x + 0.5, H + 1.1, wb.z + 0.2, TOOLBOX);

  // Pill table on the east side. The pill sits on top, red and white.
  const pl = WALL_PILL;
  solidBox(pl.x - 0.5, H, pl.z - 0.4, pl.x + 0.5, H + 0.9, pl.z + 0.4, BENCH);
  box(pl.x - 0.55, H + 0.9, pl.z - 0.45, pl.x + 0.55, H + 0.95, pl.z + 0.45, PLYWOOD);
  box(pl.x - 0.05, H + 0.95, pl.z - 0.02, pl.x, H + 1.0, pl.z + 0.02, PILL_RED);
  box(pl.x, H + 0.95, pl.z - 0.02, pl.x + 0.05, H + 1.0, pl.z + 0.02, PILL_WHITE);

  // Stove against the east wall, its flue going up through the roof.
  const st = STOVE_AT;
  solidBox(st.x - 0.3, H, st.z - 0.3, st.x + 0.3, H + 0.85, st.z + 0.3, STOVE);
  addGeom(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8).translate(st.x, H + 0.85 + 1.2, st.z), FLUE);

  const light = new THREE.PointLight(FIRE, STOVE_LIGHT, 6, 2);
  light.position.set(st.x, H + 1.1, st.z);
  root.add(light);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.02), new THREE.MeshBasicMaterial({ color: FIRE }));
  glow.position.set(st.x, H + 0.4, st.z - 0.3 - 0.01);
  root.add(glow);

  let t = 0;
  return (dt) => {
    t += dt;
    light.intensity = STOVE_LIGHT * (1 + 0.08 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7));
  };
}

// Trees on the forest floor. Trunks are solid, so zombies walk round them and shots stop at them.
// Canopies are not, so a zombie behind a crown is hidden from you but still in the line of fire.
function buildForest(rnd) {
  for (let i = 0; i < TREES; i++) {
    const x = (rnd() * 2 - 1) * (LEN - 4);
    const z = HALF + 10 + rnd() * (FIELD_END - HALF - 14);
    const h = 3.4 + rnd() * 1.2;
    const r = 1.5 + rnd() * 1.1;
    solidBox(x - 0.2, 0, z - 0.2, x + 0.2, h, z + 0.2, TRUNK);
    addGeom(new THREE.SphereGeometry(r, 7, 5).translate(x, h + r * 0.5, z), LEAVES[i % LEAVES.length]);
  }
}

// Shipping containers in rows on the inside, out of the zombies' reach.
function buildCompound(rnd) {
  for (const z of [-14, -25, -36]) {
    for (let x = -LEN + 10; x < LEN - 10; x += 9) {
      if (rnd() < 0.6) continue;
      solidBox(x, 0, z - 1.22, x + 6.1, 2.6, z + 1.22, CONTAINER[Math.floor(rnd() * CONTAINER.length)]);
    }
  }
}
