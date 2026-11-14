import * as settings from './settings.js';

const { OPTIONS } = settings;

const $ = (id) => document.getElementById(id);
const screen = $('settings');
const body = $('settingsBody');
let origin = null;

function fmt(opt, v) {
  return opt.unit ? `${v}${opt.unit}` : `${v}`;
}

function control(opt) {
  const v = settings.get(opt.key);
  if (opt.type === 'toggle') {
    return `<input type="checkbox" data-key="${opt.key}" ${v ? 'checked' : ''}>`;
  }
  if (opt.type === 'select') {
    const options = opt.choices
      .map(([val, label]) => `<option value="${val}" ${val === v ? 'selected' : ''}>${label}</option>`)
      .join('');
    return `<select data-key="${opt.key}">${options}</select>`;
  }
  return `<input type="range" data-key="${opt.key}" min="${opt.min}" max="${opt.max}" step="${opt.step}" value="${v}">
    <output data-out="${opt.key}">${fmt(opt, v)}</output>`;
}

function render() {
  let html = '';
  let group = '';
  for (const opt of OPTIONS) {
    if (opt.group !== group) {
      group = opt.group;
      html += `<h3 class="setting-group">${group}</h3>`;
    }
    html += `<label class="setting"><span>${opt.label}</span><span class="control">${control(opt)}</span></label>`;
  }
  body.innerHTML = html;
}

function sync() {
  for (const opt of OPTIONS) {
    const v = settings.get(opt.key);
    const input = body.querySelector(`[data-key="${opt.key}"]`);
    if (!input) continue;
    if (opt.type === 'toggle') input.checked = v;
    else input.value = v;
    const out = body.querySelector(`[data-out="${opt.key}"]`);
    if (out) out.textContent = fmt(opt, v);
  }
}

function onInput(e) {
  const input = e.target.closest('[data-key]');
  if (!input) return;
  const opt = OPTIONS.find((o) => o.key === input.dataset.key);
  if (!opt) return;
  const v = opt.type === 'toggle' ? input.checked : Number(input.value);
  settings.set(opt.key, v);
  const out = body.querySelector(`[data-out="${opt.key}"]`);
  if (out) out.textContent = fmt(opt, v);
}

export function isOpen() {
  return !screen.classList.contains('hidden');
}

// Opens the options screen on top of whichever screen called it (main menu or pause).
export function open(from) {
  origin = from;
  origin.classList.add('hidden');
  screen.classList.remove('hidden');
  sync();
}

export function close() {
  screen.classList.add('hidden');
  if (origin) origin.classList.remove('hidden');
  origin = null;
}

export function init() {
  render();
  body.addEventListener('input', onInput);
  body.addEventListener('change', onInput);
  $('closeSettings').addEventListener('click', close);
  $('resetSettings').addEventListener('click', () => {
    settings.reset();
    sync();
  });
  for (const id of ['settingsStart', 'settingsPause']) {
    $(id).addEventListener('click', (e) => {
      // The pause screen resumes on click, so keep this click from reaching it.
      e.stopPropagation();
      open($(id === 'settingsStart' ? 'menu' : 'pause'));
    });
  }
}
