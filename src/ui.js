import { WEAPONS, WEAPON_ORDER, MODS, BASE_UPGRADES, CONTRACTS, RESOURCES, AMMO, TIPS, WIN_KILLS, PERKS, PRESTIGE } from './config.js';
import { icon } from './icons.js';
import * as eco from './economy.js';
import { state } from './economy.js';
import { weaponStats } from './combat.js';

const $ = (id) => document.getElementById(id);
const el = {};
const cache = new Map();
let callbacks = { onEquip: () => {}, onChange: () => {} };
let baseTab = 'armory';

export function init(cb) {
  callbacks = { ...callbacks, ...cb };
  for (const id of [
    'money', 'res', 'weaponName', 'ammo', 'reserve', 'zoomLabel', 'breathFill', 'crosshair',
    'scope', 'scopeZoom', 'kills', 'notices', 'prompt', 'hitmarker', 'radar', 'pause', 'start',
    'base', 'baseBody', 'baseTabs', 'hudRoot', 'reloadLabel', 'tip', 'goal', 'win', 'winStats', 'prestigeInfo', 'prestigePause',
  ]) {
    el[id] = $(id);
  }
  el.baseTabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    baseTab = b.dataset.tab;
    renderBase();
  });
  el.baseBody.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    act(b.dataset.act);
  });
}

function setText(node, v) {
  if (cache.get(node) !== v) {
    cache.set(node, v);
    node.textContent = v;
  }
}

function setHtml(node, html) {
  if (cache.get(node) !== html) {
    cache.set(node, html);
    node.innerHTML = html;
  }
}

function setVisible(node, on) {
  node.classList.toggle('hidden', !on);
}

export function fmtCost(cost) {
  if (!cost) return 'Free';
  const parts = [];
  if (cost.money) parts.push(`<span class="cost">${icon('money')}${cost.money}</span>`);
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'money') continue;
    parts.push(`<span class="cost">${icon(k)}${v}</span>`);
  }
  return parts.join(' ');
}

export function hud(d) {
  setText(el.money, `$${state.money}`);
  setText(el.goal, `Kills ${Math.min(state.stats.kills, WIN_KILLS)} / ${WIN_KILLS}${state.prestige ? ` · Prestige ${state.prestige}` : ''}`);
  setHtml(el.res, Object.keys(RESOURCES).map((k) => `<span class="chip" title="${RESOURCES[k].name}">${icon(k)}<b>${state.resources[k] || 0}</b></span>`).join(''));
  setText(el.weaponName, d.weaponName);
  setText(el.ammo, `${d.loaded}`);
  setText(el.reserve, `/ ${d.reserve}`);
  el.ammo.classList.toggle('low', d.mag > 0 && d.loaded <= Math.ceil(d.mag * 0.25));
  setText(el.zoomLabel, d.zoomLabel);
  setText(el.reloadLabel, d.reloading ? `RELOADING ${Math.round(d.reloadPct * 100)}%` : '');
  el.breathFill.style.transform = `scaleX(${d.breath})`;
  el.breathFill.classList.toggle('active', d.breathing);
  setVisible(el.crosshair, !d.scoped);
  setVisible(el.scope, d.scoped && d.zoom > 1);
  if (d.scoped && d.zoom > 1) setText(el.scopeZoom, `${d.zoom}×`);
  setVisible(el.radar, !!d.radar);
}

export function drawRadar(zombies, player, radarOn) {
  if (!radarOn) return;
  const c = el.radar;
  const ctx = c.getContext('2d');
  const R = c.width / 2;
  const range = 300;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(10,20,14,0.75)';
  ctx.beginPath();
  ctx.arc(R, R, R - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,255,160,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const f = [-Math.sin(player.yaw), -Math.cos(player.yaw)];
  const rt = [Math.cos(player.yaw), -Math.sin(player.yaw)];
  const colors = { walker: '#9fe870', runner: '#ffb347', brute: '#c07bff' };
  for (const z of zombies) {
    if (z.dead) continue;
    const dx = z.x - player.x;
    const dz = z.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > range) continue;
    const sx = dx * rt[0] + dz * rt[1];
    const sy = dx * f[0] + dz * f[1];
    ctx.fillStyle = colors[z.type] || '#fff';
    ctx.beginPath();
    ctx.arc(R + (sx / range) * (R - 8), R - (sy / range) * (R - 8), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(R, R - 8);
  ctx.lineTo(R - 5, R + 5);
  ctx.lineTo(R + 5, R + 5);
  ctx.closePath();
  ctx.fill();
}

export function notify(text, cls = '', html = false) {
  const n = document.createElement('div');
  n.className = `notice ${cls}`;
  if (html) n.innerHTML = text;
  else n.textContent = text;
  el.notices.prepend(n);
  while (el.notices.children.length > 5) el.notices.lastChild.remove();
  setTimeout(() => n.remove(), 3500);
}

let killTimer = null;
export function killText(text, head, flavor = '') {
  const main = document.createElement('div');
  main.textContent = text;
  const line = document.createElement('div');
  line.className = 'flavor';
  line.textContent = flavor;
  el.kills.replaceChildren(main, line);
  el.kills.className = head ? 'show head' : 'show';
  clearTimeout(killTimer);
  killTimer = setTimeout(() => (el.kills.className = ''), 1800);
}

let hitTimer = null;
export function hitMarker(kill) {
  el.hitmarker.className = kill ? 'show kill' : 'show';
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => (el.hitmarker.className = ''), 180);
}

export function prompt(text) {
  if (text) {
    setText(el.prompt, text);
    setVisible(el.prompt, true);
  } else {
    setVisible(el.prompt, false);
  }
}

export function setPaused(on) {
  if (on && el.tip) el.tip.textContent = `Tip: ${TIPS[Math.floor(Math.random() * TIPS.length)]}`;
  setVisible(el.pause, on);
  setVisible(el.prestigePause, on && state.won);
}

export function setStart(on) {
  setVisible(el.start, on);
}

export function showWin(stats) {
  setText(el.winStats, stats);
  setText(el.prestigeInfo, eco.prestigeSummary());
  setWin(true);
}

export function setWin(on) {
  setVisible(el.win, on);
}

export function isWinOpen() {
  return !el.win.classList.contains('hidden');
}

export function isBaseOpen() {
  return !el.base.classList.contains('hidden');
}

export function openBase() {
  setVisible(el.base, true);
  renderBase();
}

export function closeBase() {
  setVisible(el.base, false);
}

function btn(label, act, disabled = false) {
  return `<button data-act="${act}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}

function renderBase() {
  for (const b of el.baseTabs.querySelectorAll('[data-tab]')) {
    b.classList.toggle('active', b.dataset.tab === baseTab);
  }
  const money = `<div class="bar">Money <b>$${state.money}</b></div>`;
  let html = '';
  if (baseTab === 'armory') html = money + `<p class="desc">${FLAVOR.armory}</p>` + armory();
  if (baseTab === 'workshop') html = money + `<p class="desc">${FLAVOR.workshop}</p>` + workshop();
  if (baseTab === 'trader') html = money + `<p class="desc">${FLAVOR.trader}</p>` + trader();
  if (baseTab === 'contracts') html = money + `<p class="desc">${FLAVOR.contracts}</p>` + contracts();
  if (baseTab === 'prestige') html = money + `<p class="desc">${FLAVOR.prestige}</p>` + prestigeTab();
  if (baseTab === 'save') html = money + saveTab();
  el.baseBody.innerHTML = html;
}

const FLAVOR = {
  armory: 'Everything you have put together so far, racked and oiled. Equip one, or tune it.',
  workshop: 'Press salvage into rounds, and bolt on whatever you have scraped together.',
  trader: 'Sell salvage for cash. He does not ask where it came from.',
  contracts: 'Jobs left on the board by people who used to run this town.',
  prestige: 'Win the street and you leave with prestige points. Spend them here on perks that every later run starts with.',
};

function armory() {
  return `<div class="grid">${WEAPON_ORDER.map(weaponCard).join('')}</div>`;
}

function weaponCard(id) {
  const w = WEAPONS[id];
  const owned = !!state.owned[id];
  const s = weaponStats(id);
  const equipped = state.equipped === id && owned;
  let html = `<div class="card">
    <h3>${w.name} ${owned ? '' : '<span class="tag">Not crafted</span>'}</h3>
    <p class="desc">${w.desc}</p>
    <p class="stats">Damage ${Math.round(s.damage)} · Cooldown ${s.cooldown.toFixed(2)}s · Magazine ${s.mag} · Zoom ${s.zoom.join('/')}× · Sway ${(s.sway * 100).toFixed(0)}% · Ammo ${AMMO[w.ammo].name}${w.silent ? ' · Silent' : ''}${w.auto ? ' · Auto' : ''}</p>`;
  if (!owned) {
    html += `<div class="row">${btn(`Craft — ${fmtCost(w.cost)}`, `craft:${id}`, !eco.canAfford(w.cost))}</div>`;
  } else {
    html += `<div class="row">${equipped ? '<span class="tag ok">Equipped</span>' : btn('Equip', `equip:${id}`)}</div>`;
    for (const [key, def] of Object.entries(MODS)) {
      const lvl = eco.modLevel(id, key);
      const cost = lvl < def.max ? def.cost(lvl) : null;
      html += `<div class="mod"><span><b>${def.name}</b> ${lvl}/${def.max} — ${def.desc}</span>${
        cost ? btn(`Upgrade — ${fmtCost(cost)}`, `mod:${id}:${key}`, !eco.canAfford(cost)) : '<span class="tag ok">MAX</span>'
      }</div>`;
    }
  }
  return html + '</div>';
}

function workshop() {
  const ammo = Object.entries(AMMO)
    .map(
      ([k, a]) => `<div class="mod"><span>${icon('ammo')} <b>${a.name}</b> — have ${state.ammo[k] || 0} · craft ${a.yield} for ${fmtCost(a.craft)}</span>${btn(`Craft ${a.yield}`, `ammo:${k}`, !eco.canAfford(a.craft))}</div>`
    )
    .join('');
  const ups = Object.entries(BASE_UPGRADES)
    .map(
      ([k, u]) => `<div class="mod"><span><b>${u.name}</b> — ${u.desc}</span>${
        state.upgrades[k] ? '<span class="tag ok">Installed</span>' : btn(`Install — ${fmtCost(u.cost)}`, `upgrade:${k}`, !eco.canAfford(u.cost))
      }</div>`
    )
    .join('');
  return `<h3>Ammo press</h3>${ammo}<h3>Base upgrades</h3>${ups}`;
}

function trader() {
  return `<p class="desc">Sell salvage for cash.</p>${Object.entries(RESOURCES)
    .map(
      ([k, r]) => `<div class="mod"><span>${icon(k)} <b>${r.name}</b> — have ${state.resources[k] || 0} · $${r.sell} each</span>
      <span>${btn('Sell 1', `sell:${k}:1`, !state.resources[k])} ${btn('Sell 10', `sell:${k}:10`, (state.resources[k] || 0) < 1)} ${btn('Sell all', `sell:${k}:all`, !state.resources[k])}</span></div>`
    )
    .join('')}`;
}

function contracts() {
  return CONTRACTS.map((c) => {
    const p = eco.contractProgress(c);
    const done = p >= c.target;
    const claimed = !!state.claimed[c.id];
    return `<div class="mod"><span><b>${c.text}</b> — ${p}/${c.target} · Reward ${fmtCost(c.reward)}</span>${
      claimed ? '<span class="tag ok">Claimed</span>' : btn('Claim', `claim:${c.id}`, !done)
    }</div>`;
  }).join('');
}

function prestigeTab() {
  const head = `<div class="bar">Prestige <b>${state.prestige}</b> · Points <b>${state.points}</b></div>`;
  const perks = Object.entries(PERKS)
    .map(([id, p]) => {
      const lvl = eco.perkLevel(id);
      const maxed = lvl >= p.max;
      const label = p.max > 1 ? ` ${lvl}/${p.max}` : '';
      return `<div class="mod"><span><b>${p.name}</b>${label} — ${p.desc}</span>${
        maxed ? '<span class="tag ok">Owned</span>' : btn(`Buy — ${p.cost} pts`, `perk:${id}`, state.points < p.cost)
      }</div>`;
    })
    .join('');
  const note = state.won
    ? `<p class="small">Prestige from the win screen or the pause menu.</p>`
    : `<p class="small">Win the street (${WIN_KILLS} kills) to earn ${PRESTIGE.points} points.</p>`;
  return head + perks + note;
}

function saveTab() {
  const s = state.stats;
  return `<div class="card"><p class="stats">Kills ${s.kills} (walkers ${s.kills_walker || 0}, runners ${s.kills_runner || 0}, brutes ${s.kills_brute || 0}) · Headshots ${s.headshots} · Longest kill ${s.longestKill} m · Shots ${s.shots} · Total earned $${s.earned}</p>
  <p class="desc">Progress saves automatically in this browser.</p>
  <div class="row">${btn('Reset all progress', 'reset')}</div></div>`;
}

function act(a) {
  const [verb, p1, p2] = a.split(':');
  let ok = false;
  let msg = '';
  switch (verb) {
    case 'craft':
      ok = eco.craftWeapon(p1);
      msg = ok ? `Crafted ${WEAPONS[p1].name}` : 'Cannot afford';
      break;
    case 'equip':
      ok = callbacks.onEquip(p1);
      break;
    case 'mod':
      ok = eco.upgradeMod(p1, p2);
      if (ok) callbacks.onChange();
      msg = ok ? `${MODS[p2].name} upgraded` : 'Cannot afford';
      break;
    case 'ammo':
      ok = eco.craftAmmo(p1);
      msg = ok ? `Crafted ${AMMO[p1].yield} ${AMMO[p1].name}` : 'Cannot afford';
      break;
    case 'upgrade':
      ok = eco.buyUpgrade(p1);
      if (ok) callbacks.onChange();
      msg = ok ? `${BASE_UPGRADES[p1].name} installed` : 'Cannot afford';
      break;
    case 'sell': {
      const have = state.resources[p1] || 0;
      const n = p2 === 'all' ? have : Number(p2);
      const gain = eco.sellResource(p1, n);
      ok = gain > 0;
      msg = ok ? `Sold for $${gain}` : 'Nothing to sell';
      break;
    }
    case 'perk':
      ok = eco.buyPerk(p1);
      msg = ok ? `${PERKS[p1].name} bought` : 'Not enough points';
      break;
    case 'claim':
      ok = eco.claimContract(p1);
      msg = ok ? 'Contract complete! Reward received.' : '';
      break;
    case 'reset':
      if (confirm('Delete all progress and start over?')) {
        eco.resetSave();
        location.reload();
      }
      break;
  }
  if (msg) notify(msg, ok ? 'ok' : 'warn');
  renderBase();
}
