// Player options: mouse, view, graphics and audio. Kept apart from the save so
// a progress reset does not wipe your controls.

const KEY = 'zombie-sniper-settings-v1';

// Every option the menu shows. Ranges are whole numbers (percent where it says so)
// so the sliders stay simple; the game converts them where it uses them.
export const OPTIONS = [
  { group: 'Mouse', key: 'sensitivity', label: 'Mouse sensitivity', type: 'range', min: 10, max: 300, step: 5, unit: '%' },
  { group: 'Mouse', key: 'scopeSensitivity', label: 'Scope sensitivity', type: 'range', min: 10, max: 200, step: 5, unit: '%' },
  { group: 'Mouse', key: 'invertY', label: 'Invert vertical look', type: 'toggle' },
  { group: 'View', key: 'fov', label: 'Field of view', type: 'range', min: 60, max: 100, step: 1, unit: '°' },
  { group: 'View', key: 'brightness', label: 'Brightness', type: 'range', min: 60, max: 140, step: 5, unit: '%' },
  { group: 'Graphics', key: 'renderScale', label: 'Resolution scale', type: 'range', min: 50, max: 100, step: 5, unit: '%' },
  { group: 'Graphics', key: 'shadows', label: 'Shadows', type: 'toggle' },
  {
    group: 'Graphics',
    key: 'frameCap',
    label: 'Frame rate cap',
    type: 'select',
    choices: [
      [0, 'Unlimited'],
      [30, '30 FPS'],
      [60, '60 FPS'],
      [120, '120 FPS'],
      [144, '144 FPS'],
      [240, '240 FPS'],
    ],
  },
  { group: 'Graphics', key: 'showFps', label: 'Show FPS counter', type: 'toggle' },
  { group: 'Audio', key: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
];

export const DEFAULTS = {
  sensitivity: 100,
  scopeSensitivity: 100,
  invertY: false,
  fov: 70,
  brightness: 100,
  renderScale: 100,
  shadows: true,
  frameCap: 0,
  showFps: false,
  volume: 90,
};

const values = { ...DEFAULTS };
const listeners = new Set();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    for (const key of Object.keys(DEFAULTS)) {
      if (typeof data[key] === typeof DEFAULTS[key]) values[key] = data[key];
    }
  } catch (e) {
    console.warn('Settings could not be loaded', e);
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(values));
  } catch (e) {
    console.warn('Settings save failed', e);
  }
}

export function get(key) {
  return values[key];
}

export function set(key, value) {
  if (values[key] === value) return;
  values[key] = value;
  save();
  for (const fn of listeners) fn(key, value);
}

export function reset() {
  for (const key of Object.keys(DEFAULTS)) set(key, DEFAULTS[key]);
}

// Called with (key, value) whenever one option changes.
export function onChange(fn) {
  listeners.add(fn);
}
