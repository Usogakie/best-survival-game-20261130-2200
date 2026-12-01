// Emberfall Vale — every tuning number, colour and recipe cost in one place.
// The game renders a fixed 1280x720 logical view; the world itself is bigger
// (WORLD_W x WORLD_H) and the camera follows Asha through it, so no rule here
// depends on the browser window size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1760 };

// One full day: 75 s of daylight to gather and build, then 45 s of night when
// the ash wraiths and ember wolves come out. Survive 7 days to win.
export const DAY = { seconds: 120, dayFraction: 0.625, totalDays: 7 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 215,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrain: 0.9, // per second while awake
  warmthDrainNight: 2.4, // per second at night, away from fire
  warmthDrainAshfall: 1.1,
  warmthRegenFire: 9, // per second inside a campfire's glow
  healthRegenFed: 1.6, // per second while hunger is above 60 and warm
  healthDrainStarving: 2.2,
  healthDrainFreezing: 3.0,
  gatherSeconds: 1.1, // base seconds to finish one gather
  axeGatherMultiplier: 2.1,
  attackCooldown: 0.42,
  attackRange: 62,
  attackArc: 1.9, // radians of the swing
  attackDamage: 34,
  hurtCooldown: 0.8,
};

export const NODES = {
  tree: { kind: 'tree', yield: 'wood', amount: 3, gather: 1.0, count: 46 },
  rock: { kind: 'rock', yield: 'stone', amount: 3, gather: 1.0, count: 30 },
  bush: { kind: 'bush', yield: 'berry', amount: 4, gather: 0.7, count: 22 },
  vent: { kind: 'vent', yield: 'shard', amount: 2, gather: 1.3, count: 10 },
};

export const ENEMY = {
  wraith: { hp: 40, speed: 96, damage: 9, radius: 17, score: 25 },
  wolf: { hp: 60, speed: 158, damage: 13, radius: 15, score: 40 },
  nightSpawnInterval: 7, // seconds between night spawns, shrinking as days pass
  maxNight: 6,
};

export const FIRE = {
  lightRadius: 240, // wraiths will not enter this circle
  warmthRadius: 210,
  wolfRepelRadius: 120, // wolves circle outside this ring until the fire dies
  fuelSeconds: 9999, // campfires burn all night; feeding them wood extends nothing, they are home
};

export const WEATHER = {
  ashfallChancePerSecond: 0.012, // during the day only
  ashfallMinSeconds: 14,
  ashfallMaxSeconds: 26,
};

export const PALETTE = {
  skyDay: '#f2b25c',
  skyDusk: '#c65f3c',
  skyNight: '#0d1026',
  groundDay: '#7a5a34',
  groundNight: '#241c2e',
  grass: '#5d7a3a',
  ash: '#8d8578',
  lava: '#ff6a1f',
  ember: '#ffb347',
  treeTrunk: '#4a2f1d',
  treeTop: '#2e5d33',
  treeEmber: '#ff8c2e',
  rock: '#8f8a80',
  rockDark: '#5f5a52',
  berry: '#d93a4e',
  wraith: '#b9c8ff',
  wolf: '#6b5a49',
  playerCoat: '#c94f2e',
  playerSkin: '#e8b98a',
  hudPanel: 'rgba(20, 14, 10, 0.72)',
  hudText: '#ffe9c4',
  hudMuted: '#c9a582',
  danger: '#ff5340',
  good: '#7ee081',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", serif';

export const BEST_KEY = 'emberfall-vale.best-days';
