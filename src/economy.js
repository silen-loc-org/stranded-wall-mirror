import { WEAPONS, MODS, BASE_UPGRADES, CONTRACTS, START, RESOURCES, AMMO, PRESTIGE } from './config.js';

const SAVE_KEY = 'zombie-sniper-save-v1';

// A new run. `prestige` is the level it starts at: each level adds starting cash and salvage.
function freshState(prestige = 0) {
  const owned = { hunter: true };
  const mods = {};
  for (const id of Object.keys(WEAPONS)) {
    mods[id] = { barrel: 0, trigger: 0, stock: 0, scope: 0, mag: 0 };
  }
  const resources = { ...START.resources };
  for (const k of Object.keys(resources)) resources[k] += prestige * PRESTIGE.salvage;
  return {
    prestige,
    money: START.money + prestige * PRESTIGE.money,
    resources,
    ammo: { ...START.ammo },
    owned,
    mods,
    upgrades: {},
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

export const state = freshState();

export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    const base = freshState();
    Object.assign(state, base, data);
    for (const id of Object.keys(WEAPONS)) {
      state.mods[id] = { ...base.mods[id], ...(data.mods?.[id] || {}) };
    }
    state.resources = { ...base.resources, ...(data.resources || {}) };
    state.ammo = { ...base.ammo, ...(data.ammo || {}) };
    state.stats = { ...base.stats, ...(data.stats || {}) };
  } catch (e) {
    console.warn('Save could not be loaded', e);
  }
}

export function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Save failed', e);
  }
}

// Multiplier on zombie HP for the current prestige level.
export function hpMult() {
  return 1 - Math.min(PRESTIGE.maxHpCut, state.prestige * PRESTIGE.hpCut);
}

// What the next prestige level would give you, for the menus.
export function prestigeSummary() {
  const next = state.prestige + 1;
  const cut = Math.round(Math.min(PRESTIGE.maxHpCut, next * PRESTIGE.hpCut) * 100);
  return `Next run: +$${PRESTIGE.money} starting cash, +${PRESTIGE.salvage} of each salvage, zombies ${cut}% weaker`;
}

// Only after a win. Starts a new run and keeps the prestige level. Returns false if not won yet.
export function prestige() {
  if (!state.won) return false;
  Object.assign(state, freshState(state.prestige + 1));
  save();
  return true;
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
  Object.assign(state, freshState());
  save();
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
