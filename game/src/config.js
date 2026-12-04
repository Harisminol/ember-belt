// Ember Belt — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical viewport; the sector itself is
// a larger world (WORLD) that the camera pans across as the ship flies.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 15,
  thrust: 430, // px/s^2 while a thrust key is held
  drag: 0.45, // velocity lost per second while coasting
  maxSpeed: 360,
  invulnerable: 1.2, // seconds of grace after a hit
};

export const HULL = { max: 100, asteroidHit: 12, planetBump: 4, flarePerSecond: 6 };

export const FUEL = {
  max: 100,
  thrustPerSecond: 1.2,
  scanCost: 2,
  beamPerSecond: 0.5,
  cacheRefill: 30,
  creditsPerFuel: 0.5, // 1 credit buys 2 fuel at the Forge
};

export const MINE = {
  range: 260, // beam reach from the ship
  aimSnap: 70, // how close the aim point must be to snap onto a rock
  orePerSecond: 7, // rock ore drained per second of beaming
  rockOreMin: 8,
  rockOreMax: 14,
  crystalOreMin: 30,
  crystalOreMax: 45,
  crystalCreditEach: 3, // each crystal ore unit refines to 3 credits
};

export const SCAN = { radius: 520, cooldown: 1.2, surveyOre: 25 };

export const SALVAGE = { range: 95, dwell: 1.0, relicCredits: 150 };
export const CACHE = { range: 60 };
export const FORGE = { range: 135 };

/** Ore refined needed to open the next sector, per sector (1-based). */
export const QUOTAS = [300, 500, 800];
export const SECTOR_COUNT = 3;

export const FLARE = { everySeconds: 45, warnSeconds: 3, activeSeconds: 6, radius: 230 };

export const RELIC_NAMES = [
  'Star Chart of the First Cartographers',
  'The Ember Crown',
  'Void-Born Compass',
  'Heart of the Hollow Sun',
  "The Cartographer's Orrery",
  'Ashen Idol of Keth',
];

export const PLANET_NAMES = [
  'Keth-3 Rustworld',
  'Veyl Ice Shelf',
  'Cinder Rock',
  'The Hollow',
  'Marrow Deep',
  "Gull's Rest",
  "Tarn's Anvil",
  'Pale Ember',
  'Sootfall',
  'The Brine Moon',
  'Husk of Oran',
  "Vigil's Rest",
];

export const PLANET_PALETTES = [
  { base: '#b5502a', dark: '#6e2f18', light: '#e07a4a', ring: false }, // rust red
  { base: '#2fa8a0', dark: '#17625d', light: '#6fd6cd', ring: false }, // teal
  { base: '#d99a2b', dark: '#8a5f14', light: '#f2c25c', ring: true }, // amber, ringed
  { base: '#ddd6c4', dark: '#9a927c', light: '#f5efe0', ring: false }, // bone white
  { base: '#7a5fd0', dark: '#46328a', light: '#a58ef0', ring: true }, // violet, ringed
  { base: '#e06a1f', dark: '#8f3d0c', light: '#f59a52', ring: false }, // ember orange
];

export const PALETTE = {
  backdrop: '#0a0618',
  deep: '#120a2e',
  nebulaPurple: 'rgba(124, 58, 237, 0.20)',
  nebulaEmber: 'rgba(234, 88, 12, 0.16)',
  star: '#ff4d2e',
  starCore: '#ffd166',
  ship: '#e8ecf4',
  shipTrim: '#f59e0b',
  engine: '#ff9f1c',
  beam: '#7dd3fc',
  beamCore: '#e0f2fe',
  crystal: '#22d3ee',
  crystalGlow: 'rgba(34, 211, 238, 0.45)',
  rock: '#8d7d6b',
  rockDark: '#5d5347',
  derelict: '#9aa5b1',
  forge: '#f59e0b',
  flare: '#fbbf24',
  flareZone: 'rgba(251, 191, 36, 0.20)',
  panel: 'rgba(10, 8, 26, 0.78)',
  panelEdge: 'rgba(148, 163, 184, 0.35)',
  text: '#eef1f5',
  muted: '#94a3b8',
  good: '#4ade80',
  warn: '#fbbf24',
  bad: '#f87171',
  accent: '#c084fc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-belt.best-credits';
