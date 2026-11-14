import { MAPS, PERKS, PRESTIGE } from './config.js';
import * as eco from './economy.js';

// The main menu you see before a run: pick a map, or open the prestige shop.
const $ = (id) => document.getElementById(id);
const menu = $('menu');
const shop = $('shop');
const shopBody = $('shopBody');
let onPlay = () => {};
let shopMsg = '';

function zombieCut(level) {
  return Math.round(Math.min(PRESTIGE.maxHpCut, level * PRESTIGE.hpCut) * 100);
}

function renderMenu() {
  const { prestige, points } = eco.meta;
  $('menuBar').innerHTML = `Prestige <b>${prestige}</b> · Points <b>${points}</b> · Zombies <b>${zombieCut(prestige)}%</b> weaker`;
  $('mapList').innerHTML = MAPS.map(
    (m) => `<div class="map-card">
      <div>
        <h3>${m.name}</h3>
        <p class="small">${m.desc}</p>
      </div>
      <button data-map="${m.id}">${eco.hasRun(m.id) ? 'Continue' : 'New run'}</button>
    </div>`
  ).join('');
}

function renderShop() {
  const perks = Object.entries(PERKS)
    .map(([id, p]) => {
      const lvl = eco.perkLevel(id);
      const label = p.max > 1 ? ` ${lvl}/${p.max}` : '';
      const buy =
        lvl >= p.max
          ? '<span class="tag ok">Owned</span>'
          : `<button data-perk="${id}" ${eco.meta.points < p.cost ? 'disabled' : ''}>Buy — ${p.cost} pts</button>`;
      return `<div class="mod"><span><b>${p.name}</b>${label} — ${p.desc}</span>${buy}</div>`;
    })
    .join('');
  shopBody.innerHTML = `<div class="bar">Prestige <b>${eco.meta.prestige}</b> · Points <b>${eco.meta.points}</b></div>${perks}<p class="small">${shopMsg}</p>`;
}

export function init(cb) {
  onPlay = cb.onPlay;
  $('mapList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-map]');
    if (b) onPlay(b.dataset.map);
  });
  $('prestigeBtn').addEventListener('click', openShop);
  $('closeShop').addEventListener('click', closeShop);
  shopBody.addEventListener('click', (e) => {
    const b = e.target.closest('[data-perk]');
    if (!b || b.disabled) return;
    const id = b.dataset.perk;
    shopMsg = eco.buyPerk(id) ? `${PERKS[id].name} bought. It applies from your next run.` : 'Not enough points';
    renderShop();
  });
  renderMenu();
}

export function hide() {
  menu.classList.add('hidden');
}

export function isShopOpen() {
  return !shop.classList.contains('hidden');
}

function openShop() {
  menu.classList.add('hidden');
  shopMsg = '';
  renderShop();
  shop.classList.remove('hidden');
}

export function closeShop() {
  shop.classList.add('hidden');
  menu.classList.remove('hidden');
  renderMenu();
}
