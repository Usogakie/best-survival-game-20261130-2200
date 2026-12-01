// Emberfall Vale — the world: a seeded volcanic island, its gather nodes, its
// night creatures, the day/night clock and the ashfall weather. Nothing here
// draws anything; render.js paints this state. Nothing here reads input;
// player.js drives the one character that lives in it.

import { DAY, ENEMY, NODES, WEATHER, WORLD } from './config.js';
import { hurtPlayer } from './player.js';

/** mulberry32: a tiny deterministic generator so ?seed=N replays one island. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const KIND_WRAITH = 'wraith';
export const KIND_WOLF = 'wolf';

function scatter(rng, count, margin, avoid) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = margin + rng() * (WORLD.width - margin * 2);
    const y = margin + rng() * (WORLD.height - margin * 2);
    if (avoid && avoid(x, y)) continue;
    if (points.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 70 * 70)) continue;
    points.push({ x, y });
  }
  return points;
}

function makeNodes(rng) {
  // The volcano crater crowns the north; nothing grows inside it.
  const crater = (x, y) => (x - WORLD.width / 2) ** 2 + (y - 170) ** 2 < 260 * 260;
  const nodes = [];
  let id = 0;
  for (const [kind, spec] of Object.entries(NODES)) {
    for (const p of scatter(rng, spec.count, 90, crater)) {
      nodes.push({
        id: id++,
        kind,
        yield: spec.yield,
        x: p.x,
        y: p.y,
        amount: spec.amount,
        maxAmount: spec.amount,
        gather: spec.gather,
        sway: rng() * Math.PI * 2,
        size: 0.85 + rng() * 0.4,
      });
    }
  }
  return nodes;
}

function makeGroundSpeckles(rng) {
  // Pre-rolled ground detail (pebbles, ash drifts, grass tufts) so the island
  // looks the same every frame without re-rolling noise per paint.
  const speckles = [];
  for (let i = 0; i < 900; i += 1) {
    speckles.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 2 + rng() * 7,
      tone: rng(),
    });
  }
  return speckles;
}

/** A fresh world for one seed. `state` is the whole simulation, plain data. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    time: 0, // seconds since dawn of day 1
    day: 1,
    ashfall: 0, // seconds of ashfall left; 0 means clear sky
    ashfallCooldown: 20,
    nodes: makeNodes(rng),
    speckles: makeGroundSpeckles(rng),
    enemies: [],
    structures: [], // campfires and shelters the player builds
    particles: [],
    floaters: [], // pickup / damage numbers that drift up and fade
    spawnTimer: 6,
    kills: 0,
    gathered: 0,
    crafted: 0,
    gameOver: false,
    won: false,
    causeOfDeath: '',
  };
  return state;
}

/** 0..1 through the current day: 0 is dawn, DAY.dayFraction is dusk. */
export function timeOfDay(state) {
  return (state.time % DAY.seconds) / DAY.seconds;
}

export function isNight(state) {
  return timeOfDay(state) > DAY.dayFraction;
}

/** 0 = noon brightness, 1 = midnight dark; eases through dusk and dawn. */
export function darkness(state) {
  const t = timeOfDay(state);
  if (t < DAY.dayFraction - 0.08) return 0;
  if (t < DAY.dayFraction + 0.06) return (t - (DAY.dayFraction - 0.08)) / 0.14;
  if (t < 0.94) return 1;
  return 1 - (t - 0.94) / 0.06;
}

export function isAshfall(state) {
  return state.ashfall > 0;
}

/** Distance from a point to the nearest lit campfire, or Infinity. */
export function nearestFireDistance(state, x, y) {
  let best = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < best) best = d;
  }
  return best;
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffe9c4', life: 1.2, maxLife: 1.2 });
}

export function burstParticles(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function spawnEnemy(state, kind) {
  // Night creatures crawl in from the dark edge of the map, never on top of Asha.
  const angle = Math.random() * Math.PI * 2;
  const px = state.playerX ?? WORLD.width / 2;
  const py = state.playerY ?? WORLD.height / 2;
  const dist = 620 + Math.random() * 260;
  const x = Math.min(WORLD.width - 40, Math.max(40, px + Math.cos(angle) * dist));
  const y = Math.min(WORLD.height - 40, Math.max(40, py + Math.sin(angle) * dist));
  const spec = ENEMY[kind];
  state.enemies.push({
    kind,
    x, y,
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed * (1 + (state.day - 1) * 0.05),
    damage: spec.damage,
    radius: spec.radius,
    hitFlash: 0,
    attackCooldown: 0,
    wander: Math.random() * Math.PI * 2,
    bob: Math.random() * Math.PI * 2,
  });
}

function stepWeather(state, dt) {
  if (state.ashfall > 0) {
    state.ashfall -= dt;
    return;
  }
  if (isNight(state)) return;
  state.ashfallCooldown -= dt;
  if (state.ashfallCooldown <= 0) {
    if (Math.random() < WEATHER.ashfallChancePerSecond * 10) {
      state.ashfall = WEATHER.ashfallMinSeconds
        + Math.random() * (WEATHER.ashfallMaxSeconds - WEATHER.ashfallMinSeconds);
      state.ashfallCooldown = 30 + Math.random() * 30;
    } else {
      state.ashfallCooldown = 2;
    }
  }
}

function stepEnemies(state, dt, player) {
  // Dawn burns the wraiths away; wolves slink off. Night spawns fresh ones.
  if (!isNight(state)) {
    for (const e of state.enemies) {
      if (e.kind === KIND_WRAITH) {
        e.hp -= dt * 30;
        if (Math.random() < dt * 8) burstParticles(state, e.x, e.y, '#b9c8ff', 1, 40);
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    return;
  }
  state.spawnTimer -= dt;
  const cap = Math.min(ENEMY.maxNight, 2 + state.day);
  if (state.spawnTimer <= 0 && state.enemies.length < cap) {
    spawnEnemy(state, Math.random() < 0.55 ? KIND_WRAITH : KIND_WOLF);
    state.spawnTimer = Math.max(3, ENEMY.nightSpawnInterval - state.day * 0.6);
  }
  for (const e of state.enemies) {
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.bob += dt * 3;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fireDist = nearestFireDistance(state, e.x, e.y);
    let mx = dx / dist;
    let my = dy / dist;
    if (e.kind === KIND_WRAITH && fireDist < 240) {
      // Wraiths cannot stand the firelight: they slide around its edge.
      mx = -mx;
      my = -my;
    } else if (e.kind === KIND_WOLF && fireDist < 120 && playerWarm(state, player)) {
      // Wolves circle a guarded fire instead of charging straight through it.
      const tx = -my;
      const ty = mx;
      mx = tx * 0.7 + mx * 0.3;
      my = ty * 0.7 + my * 0.3;
    } else if (e.kind === KIND_WOLF && dist > 420) {
      e.wander += (Math.random() - 0.5) * dt * 2;
      mx = Math.cos(e.wander);
      my = Math.sin(e.wander);
    }
    e.x += mx * e.speed * dt;
    e.y += my * e.speed * dt;
    e.x = Math.min(WORLD.width - 30, Math.max(30, e.x));
    e.y = Math.min(WORLD.height - 30, Math.max(30, e.y));
    // Bite when close enough.
    if (dist < e.radius + 20 && e.attackCooldown <= 0) {
      e.attackCooldown = 1.1;
      hurtPlayer(player, e.damage, state);
      burstParticles(state, player.x, player.y, '#ff5340', 8, 110);
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function playerWarm(state, player) {
  return nearestFireDistance(state, player.x, player.y) < 210;
}

function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function stepRegrowth(state, dt) {
  // Each dawn a few stripped bushes and trees sprout back: the vale provides.
  if (timeOfDay(state) < 0.02 && state._regrewDay !== state.day) {
    state._regrewDay = state.day;
    for (const n of state.nodes) {
      if (n.amount === 0 && Math.random() < 0.35) n.amount = n.maxAmount;
    }
  }
}

/**
 * Advance the world one fixed step. `player` is the live player object so
 * enemies can chase and bite it; returns nothing, mutates state in place.
 */
export function stepWorld(state, dt, player) {
  if (state.gameOver || state.won) return;
  state.time += dt;
  const newDay = Math.floor(state.time / DAY.seconds) + 1;
  if (newDay !== state.day) {
    state.day = newDay;
    if (state.day > DAY.totalDays) {
      state.won = true;
      return;
    }
    addFloater(state, player.x, player.y - 40, `Day ${state.day} — the vale wakes`, '#ffd27a');
  }
  state.playerX = player.x;
  state.playerY = player.y;
  stepWeather(state, dt);
  stepEnemies(state, dt, player);
  stepParticles(state, dt);
  stepRegrowth(state, dt);
}

/** True when Asha stands close enough to a node to gather from it. */
export function nearestGatherable(state, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const n of state.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}
