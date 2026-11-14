import { WEAPONS, MODS, BASE_UPGRADES, CONTRACTS, START, RESOURCES, AMMO, PRESTIGE, PERKS, MAPS } from './config.js';

// Two kinds of save. The prestige meta survives every run. Each map keeps its own run until the pill ends it.
const META_KEY = 'zombie-sniper-prestige-v1';
const LEGACY_KEY = 'zombie-sniper-save-v1';
const runKey = (mapId) => `zombie-sniper-run-v1-${mapId}`;

// Survives every run: the prestige level, points banked by the pill, and bought perks.
export const meta = { prestige: 0, points: 0, perks: {} };

// A new run. Perks bought in the menu shop are applied here.
function freshRun() {
  const owned = { hunter: true };
  const mods = {};
  for (const id of Object.keys(WEAPONS)) {
    mods[id] = { barrel: 0, trigger: 0, stock: 0, scope: 0, mag: 0 };
  }
  const upgrades = {};
  const ammo = { ...START.ammo };
  let money = START.money;
  for (const [id, lvl] of Object.entries(meta.perks)) {
    const perk = PERKS[id];
    if (!perk || !lvl) continue;
    if (perk.weapon) owned[perk.weapon] = true;
    if (perk.upgrade) upgrades[perk.upgrade] = true;
    if (perk.cash) money += perk.cash * lvl;
    if (perk.ammo) for (const k of Object.keys(ammo)) ammo[k] += perk.ammo * lvl;
  }
  return {
    runPoints: 0, // earned this run. Banked into meta.points when the pill is taken.
    money,
    resources: { ...START.resources },
    ammo,
    owned,
    mods,
    upgrades,
    equipped: 'hunter',
    stats: {
      kills: 0,
      kills_walker: 0,
      kills_runner: 0,
      kills_brute: 0,
      headshots: 0,
      longestKill: 0,
      shots: 0,
      earned: 0,
    },
    claimed: {},
    won: false,
  };
}

export const state = freshRun();

// The map whose run is being played. Nothing is saved until a run starts.
let activeMap = null;

// The first build kept prestige inside the run save. Move it out once, so nobody loses points.
function moveLegacySave(data) {
  const { prestige = 0, points = 0, perks = {}, ...run } = data;
  Object.assign(meta, { prestige, points, perks });
  saveMeta();
  localStorage.setItem(runKey(MAPS[0].id), JSON.stringify(run));
  localStorage.removeItem(LEGACY_KEY);
}

export function loadMeta() {
  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) moveLegacySave(JSON.parse(legacy));
    const raw = localStorage.getItem(META_KEY);
    if (raw) Object.assign(meta, JSON.parse(raw));
  } catch (e) {
    console.warn('Prestige could not be loaded', e);
  }
}

export function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch (e) {
    console.warn('Prestige save failed', e);
  }
}

// Whether a map has a run in progress, so the menu can say Continue instead of New run.
export function hasRun(mapId) {
  return localStorage.getItem(runKey(mapId)) !== null;
}

// Starts a new run on a map, or resumes the one in progress.
export function startRun(mapId) {
  activeMap = mapId;
  const base = freshRun();
  try {
    const raw = localStorage.getItem(runKey(mapId));
    if (raw) {
      const data = JSON.parse(raw);
      Object.assign(state, base, data);
      for (const id of Object.keys(WEAPONS)) {
        state.mods[id] = { ...base.mods[id], ...(data.mods?.[id] || {}) };
      }
      state.resources = { ...base.resources, ...(data.resources || {}) };
      state.ammo = { ...base.ammo, ...(data.ammo || {}) };
      state.stats = { ...base.stats, ...(data.stats || {}) };
      return;
    }
  } catch (e) {
    console.warn('Run could not be loaded', e);
  }
  Object.assign(state, base);
  save();
}

export function save() {
  if (!activeMap) return;
  try {
    localStorage.setItem(runKey(activeMap), JSON.stringify(state));
  } catch (e) {
    console.warn('Save failed', e);
  }
}

// Multiplier on zombie HP for the current prestige level.
export function hpMult() {
  return 1 - Math.min(PRESTIGE.maxHpCut, meta.prestige * PRESTIGE.hpCut);
}

// The pill, or death. Banks this run's points and ends the run. Only the pill raises the prestige level,
// and only after a win.
export function endRun({ died = false } = {}) {
  if (!activeMap) return false;
  if (state.won && !died) meta.prestige += 1;
  meta.points += state.runPoints;
  saveMeta();
  localStorage.removeItem(runKey(activeMap));
  activeMap = null;
  return true;
}

export function earnPoints(n) {
  state.runPoints += n;
  save();
}

export function perkLevel(id) {
  return meta.perks[id] || 0;
}

// Spends banked prestige points on a perk. It applies from the next run.
export function buyPerk(id) {
  const perk = PERKS[id];
  const lvl = perkLevel(id);
  if (!perk || lvl >= perk.max || meta.points < perk.cost) return false;
  meta.points -= perk.cost;
  meta.perks[id] = lvl + 1;
  saveMeta();
  return true;
}

export function canAfford(cost) {
  if (!cost) return true;
  if ((cost.money || 0) > state.money) return false;
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'money') continue;
    if ((state.resources[k] || 0) < v) return false;
  }
  return true;
}

export function pay(cost) {
  if (!canAfford(cost)) return false;
  if (!cost) return true;
  state.money -= cost.money || 0;
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'money') continue;
    state.resources[k] -= v;
  }
  save();
  return true;
}

export function addReward(reward) {
  if (!reward) return;
  if (reward.money) state.money += reward.money;
  for (const [k, v] of Object.entries(reward)) {
    if (k === 'money') continue;
    state.resources[k] = (state.resources[k] || 0) + v;
  }
}

export function craftWeapon(id) {
  const w = WEAPONS[id];
  if (state.owned[id] || !w) return false;
  if (!pay(w.cost)) return false;
  state.owned[id] = true;
  save();
  return true;
}

export function modLevel(weaponId, mod) {
  return state.mods[weaponId]?.[mod] || 0;
}

export function upgradeMod(weaponId, mod) {
  const def = MODS[mod];
  const lvl = modLevel(weaponId, mod);
  if (lvl >= def.max) return false;
  if (!pay(def.cost(lvl))) return false;
  state.mods[weaponId][mod] = lvl + 1;
  save();
  return true;
}

export function buyUpgrade(id) {
  const def = BASE_UPGRADES[id];
  if (!def || state.upgrades[id]) return false;
  if (!pay(def.cost)) return false;
  state.upgrades[id] = true;
  save();
  return true;
}

export function craftAmmo(type) {
  const def = AMMO[type];
  if (!def) return false;
  if (!pay(def.craft)) return false;
  state.ammo[type] = (state.ammo[type] || 0) + def.yield;
  save();
  return true;
}

export function sellResource(res, amount) {
  const have = state.resources[res] || 0;
  const n = Math.min(amount, have);
  if (n <= 0) return 0;
  state.resources[res] -= n;
  const gain = n * RESOURCES[res].sell;
  state.money += gain;
  save();
  return gain;
}

export function claimContract(id) {
  const c = CONTRACTS.find((x) => x.id === id);
  if (!c || state.claimed[id] || contractProgress(c) < c.target) return false;
  state.claimed[id] = true;
  addReward(c.reward);
  save();
  return true;
}

export function contractProgress(c) {
  return Math.min(state.stats[c.metric] || 0, c.target);
}

export function recordKill(type, headshot, dist) {
  const s = state.stats;
  s.kills += 1;
  s['kills_' + type] = (s['kills_' + type] || 0) + 1;
  if (headshot) s.headshots += 1;
  s.longestKill = Math.max(s.longestKill, Math.round(dist));
}
