export const RESOURCES = {
  scrap: { name: 'Scrap', sell: 10 },
  powder: { name: 'Gunpowder', sell: 25 },
  steel: { name: 'Steel', sell: 60 },
  optics: { name: 'Optics', sell: 150 },
};

export const AMMO = {
  '22': { name: '.22 LR', craft: { scrap: 2, powder: 1 }, yield: 10 },
  '556': { name: '5.56mm', craft: { scrap: 3, powder: 2 }, yield: 10 },
  '308': { name: '.308 Win', craft: { steel: 2, powder: 2 }, yield: 10 },
  '50': { name: '.50 BMG', craft: { steel: 4, powder: 3 }, yield: 10 },
  cell: { name: 'Power Cell', craft: { steel: 1, optics: 1 }, yield: 2 },
};

export const WEAPONS = {
  hunter: {
    action: 'bolt',
    name: 'Hunting Rifle',
    desc: 'Bolt-action. Your starting rifle. Reliable headshots.',
    ammo: '308',
    damage: 70,
    cooldown: 1.2,
    mag: 5,
    reload: 2.4,
    velocity: 880,
    zoom: [4, 6],
    sway: 1.0,
    spread: 0.0004,
    silent: false,
    color: 0x6b4a2b,
    length: 1.1,
    cost: null,
  },
  dmr: {
    name: 'DMR-7 Marksman',
    desc: 'Semi-auto designated marksman rifle.',
    ammo: '308',
    damage: 58,
    cooldown: 0.5,
    mag: 10,
    reload: 2.6,
    velocity: 840,
    zoom: [4, 6, 8],
    sway: 0.8,
    spread: 0.0003,
    silent: false,
    color: 0x2f3b2f,
    length: 1.2,
    cost: { money: 600, steel: 8, powder: 6, scrap: 10 },
  },
  ghost: {
    action: 'bolt',
    name: 'Ghost .22 Suppressed',
    desc: 'Subsonic and suppressed. Shots do not alert nearby zombies.',
    ammo: '22',
    damage: 42,
    cooldown: 1.0,
    mag: 8,
    reload: 2.2,
    velocity: 330,
    zoom: [6, 10],
    sway: 0.7,
    spread: 0.0003,
    silent: true,
    color: 0x1d1d22,
    length: 1.0,
    cost: { money: 1200, steel: 6, optics: 3, scrap: 8 },
  },
  carbine: {
    name: 'AR Carbine 5.56',
    desc: 'Fast-cycling carbine. Low damage, high volume.',
    ammo: '556',
    damage: 34,
    cooldown: 0.18,
    mag: 30,
    reload: 2.0,
    velocity: 920,
    zoom: [2, 4],
    sway: 1.2,
    spread: 0.0006,
    silent: false,
    auto: true,
    color: 0x3a3f2a,
    length: 0.9,
    cost: { money: 900, scrap: 20, powder: 10, steel: 4 },
  },
  lrm: {
    action: 'bolt',
    name: 'LRM-50 Magnum',
    desc: 'Heavy .50 BMG. Hits hard at extreme range.',
    ammo: '50',
    damage: 210,
    cooldown: 2.4,
    mag: 3,
    reload: 3.6,
    velocity: 950,
    zoom: [8, 12, 16],
    sway: 1.6,
    spread: 0.0003,
    silent: false,
    color: 0x4a2f2f,
    length: 1.4,
    cost: { money: 1800, steel: 25, optics: 4, powder: 10 },
  },
  railgun: {
    name: 'Prototype Railgun',
    desc: 'Nearly flat trajectory. Power cells only.',
    ammo: 'cell',
    damage: 400,
    cooldown: 3.0,
    mag: 1,
    reload: 3.0,
    velocity: 2400,
    zoom: [12, 16, 24],
    sway: 1.4,
    spread: 0.0002,
    silent: true,
    color: 0x1f3a5a,
    length: 1.5,
    cost: { money: 6000, steel: 60, optics: 20 },
  },
};

export const WEAPON_ORDER = ['hunter', 'dmr', 'ghost', 'carbine', 'lrm', 'railgun'];

export const MODS = {
  barrel: {
    name: 'Barrel',
    desc: '+20% damage per level',
    max: 3,
    cost: (lvl) => ({ money: 250 * (lvl + 1), steel: 2 * (lvl + 1) }),
  },
  trigger: {
    name: 'Trigger',
    desc: '-15% cooldown per level',
    max: 3,
    cost: (lvl) => ({ money: 200 * (lvl + 1), powder: 2 * (lvl + 1) }),
  },
  stock: {
    name: 'Stock',
    desc: '-20% sway and spread per level',
    max: 3,
    cost: (lvl) => ({ money: 200 * (lvl + 1), scrap: 3 * (lvl + 1) }),
  },
  scope: {
    name: 'Scope',
    desc: '+2x max magnification per level',
    max: 3,
    cost: (lvl) => ({ money: 400 * (lvl + 1), optics: lvl + 1 }),
  },
  mag: {
    name: 'Magazine',
    desc: '+25% magazine capacity per level',
    max: 3,
    cost: (lvl) => ({ money: 300 * (lvl + 1), scrap: 4 * (lvl + 1) }),
  },
};

export const BASE_UPGRADES = {
  radar: {
    name: 'Radar Dish',
    desc: 'Shows zombies within 300 m on your HUD radar.',
    cost: { money: 800, steel: 6, optics: 2 },
  },
  reloadBench: {
    name: 'Reloading Bench',
    desc: '-20% reload time for all weapons.',
    cost: { money: 500, scrap: 10 },
  },
  tripod: {
    name: 'Tripod Mount',
    desc: '+3 s breath hold and -15% sway.',
    cost: { money: 600, steel: 4 },
  },
};

export const ZOMBIES = {
  walker: {
    name: 'Walker',
    hp: 60,
    speed: [0.6, 1.2],
    scale: 1,
    money: [80, 120],
    drops: { scrap: [1, 2], powder: [0, 1] },
    weight: 60,
    skin: 0x6f8f57,
    cloth: 0x3d4a5c,
    lean: 0.28,
    bulk: 1,
    eye: 0xd9ff66,
    lines: ['Down.', 'Another one for the pile.', 'Never even turned around.', 'Slow ones are easy.'],
  },
  runner: {
    name: 'Runner',
    hp: 40,
    speed: [2.2, 3.2],
    scale: 0.95,
    money: [120, 170],
    drops: { scrap: [0, 1], powder: [1, 2] },
    weight: 25,
    skin: 0x9aa873,
    cloth: 0x7a3a2a,
    lean: 0.5,
    bulk: 0.85,
    eye: 0xff4a3a,
    lines: ['Sprinter down.', 'Too fast to keep up.', 'That one will not run again.'],
  },
  brute: {
    name: 'Brute',
    hp: 220,
    speed: [0.5, 0.8],
    scale: 1.35,
    money: [300, 400],
    drops: { steel: [1, 2], optics: [0, 1] },
    weight: 15,
    skin: 0x4f6b44,
    cloth: 0x2a2a2a,
    lean: 0.12,
    bulk: 1.4,
    eye: 0xffa030,
    lines: ['Big one down.', 'That was a lot of body.', 'Heavy. Not heavy enough.'],
  },
};

export const CONTRACTS = [
  { id: 'c1', text: 'Kill 10 walkers', metric: 'kills_walker', target: 10, reward: { money: 300 } },
  { id: 'c2', text: 'Land 5 headshots', metric: 'headshots', target: 5, reward: { money: 400, steel: 5 } },
  { id: 'c3', text: 'Kill a zombie at 150 m or more', metric: 'longestKill', target: 150, reward: { money: 500, powder: 10 } },
  { id: 'c4', text: 'Kill 3 brutes', metric: 'kills_brute', target: 3, reward: { money: 800, steel: 10, optics: 2 } },
  { id: 'c5', text: 'Kill 50 zombies', metric: 'kills', target: 50, reward: { money: 1000, scrap: 20 } },
  { id: 'c6', text: 'Kill a zombie at 250 m or more', metric: 'longestKill', target: 250, reward: { money: 1500, optics: 5 } },
  { id: 'c7', text: 'Kill 25 runners', metric: 'kills_runner', target: 25, reward: { money: 700, powder: 15 } },
  { id: 'c8', text: 'Fire 200 shots', metric: 'shots', target: 200, reward: { money: 600, scrap: 15 } },
];

// Maps you can play, picked on the main menu. Each map keeps its own run until you take the pill there.
// population: zombies alive at once. rigRange: zombies closer than this get a full body, the rest are drawn as silhouettes.
// spawnRange: how far from you new zombies may appear. insideChance: share that spawn inside buildings.
// warmth: the map has body warmth, which drains outside the shack and dies at zero.
export const MAPS = [
  {
    id: 'street',
    name: 'The Street',
    desc: 'An abandoned city block at dusk. Your sniper nest is on the top floor of the building in the middle.',
    population: 110,
    rigRange: Infinity,
    spawnRange: [30, 260],
    insideChance: 0.35,
    winKills: 50,
    warmth: false,
    win: { title: 'THE STREET IS CLEAR', text: 'You have put down enough of them to clear the block. The rest can wait.' },
  },
  {
    id: 'wall',
    name: 'The Wall',
    desc: 'A concrete wall twelve metres high with a thousand dead in the forest beyond it. Your shack is on top, with a stove, a workbench and a slit to shoot through. Outside the shack you lose warmth, and if it runs out you die.',
    population: 1000,
    rigRange: 50,
    spawnRange: [12, 320],
    insideChance: 0,
    winKills: 100,
    warmth: true,
    win: { title: 'THE WALL HOLDS', text: 'A hundred of them down, and the forest is a little quieter for it. The rest can wait.' },
  },
];

// Body warmth on maps with `warmth`. It drains outside the shack and comes back by the stove.
export const WARMTH = {
  max: 100,
  lossPerSec: 1.4, // about a minute from full to dead on the walkway
  gainPerSec: 14, // about seven seconds from dead to full by the stove
  warnAt: 30, // the game warns you when you drop under this
};

// Prestige: points come from play and bank when you take the pill. Taking it after a win also
// raises the prestige level, which makes zombies weaker in every later run.
export const PRESTIGE = {
  streak: 5, // headshots in a row for one point
  streakPoints: 1,
  luckyChance: 0.03, // chance that any kill pays a point
  luckyPoints: 1,
  hpCut: 0.05, // zombies lose this share of their HP per level...
  maxHpCut: 0.4, // ...up to this much.
};

// Perks bought with prestige points in the main menu's shop. They apply at the start of every run after you buy them.
// `weapon` and `upgrade` grant an item owned from the start; `cash` and `ammo` add per level.
export const PERKS = {
  dmr: { name: 'DMR-7 Marksman', desc: 'Start every run owning the DMR-7.', cost: 2, max: 1, weapon: 'dmr' },
  carbine: { name: 'AR Carbine 5.56', desc: 'Start every run owning the AR Carbine.', cost: 2, max: 1, weapon: 'carbine' },
  ghost: { name: 'Ghost .22 Suppressed', desc: 'Start every run owning the Ghost .22.', cost: 3, max: 1, weapon: 'ghost' },
  lrm: { name: 'LRM-50 Magnum', desc: 'Start every run owning the LRM-50.', cost: 4, max: 1, weapon: 'lrm' },
  railgun: { name: 'Prototype Railgun', desc: 'Start every run owning the Railgun.', cost: 6, max: 1, weapon: 'railgun' },
  radar: { name: 'Radar Dish', desc: 'Start every run with the Radar Dish installed.', cost: 2, max: 1, upgrade: 'radar' },
  reloadBench: { name: 'Reloading Bench', desc: 'Start every run with the Reloading Bench installed.', cost: 2, max: 1, upgrade: 'reloadBench' },
  tripod: { name: 'Tripod Mount', desc: 'Start every run with the Tripod Mount installed.', cost: 2, max: 1, upgrade: 'tripod' },
  cash: { name: 'Head start', desc: '+$400 starting cash per level.', cost: 1, max: 3, cash: 400 },
  ammo: { name: 'Stocked', desc: '+10 rounds of every ammo type at the start, per level.', cost: 1, max: 3, ammo: 10 },
};

// The street's sniper nest, workbench and pill table. The wall has its own in wall.js.
export const NEST = { x: 3, z: 0, feet: 7, yaw: Math.PI };
export const WORKBENCH = { x: -6.5, z: -4 };
// The pill table in the sniper nest. Taking the pill ends the run and returns you to the main menu.
export const PILL = { x: 1.4, z: -1.4 };

export const START = {
  money: 300,
  resources: { scrap: 6, powder: 4, steel: 0, optics: 0 },
  ammo: { '308': 10, '22': 0, '556': 0, '50': 0, cell: 0 },
};

// Shown on the pause screen. Short, practical, and a bit of the mood.
export const TIPS = [
  'Hold Shift while scoped to steady your breath. It recharges when you let go.',
  'Bullets drop with distance. Aim high on long shots, or buy a better scope.',
  'Headshots pay double and hit hardest.',
  'Gunshots carry about 220 m. Suppressed weapons do not wake anyone.',
  'The dead cannot touch you. Take your time.',
  'Brutes soak up 220 damage. Bring the LRM.',
  'A kill at 250 m pays about twice what the same kill pays at point-blank range.',
  'Sell salvage you do not need at the trader. Mods are what make the difference.',
  'The Radar Dish shows zombies within 300 m.',
  'A shot makes nearby zombies turn toward the sound and freeze for a while.',
];
