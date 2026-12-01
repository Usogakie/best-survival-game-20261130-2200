// Emberfall Vale — Asha herself: movement, hunger, warmth, health, gathering,
// the axe swing, eating, and the trade-offs that make survival a choice.
// The player object is plain data; these functions are its only behaviour.

import { PLAYER, WORLD } from './config.js';
import {
  addFloater, burstParticles, isAshfall, isNight, nearestFireDistance,
  nearestGatherable,
} from './world.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 1, // -1 left, 1 right; the sprite mirrors on this
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    inventory: { wood: 0, stone: 0, berry: 0, shard: 0 },
    hasAxe: false,
    hasTorch: false,
    gatherTarget: null,
    gatherProgress: 0,
    attackTimer: 0, // counts down the swing cooldown
    attackAnim: 0, // counts down the visible swing arc
    attackAngle: 0,
    hurtTimer: 0,
    eatCooldown: 0,
    steps: 0,
    dead: false,
  };
}

function clampToWorld(p) {
  p.x = Math.min(WORLD.width - 24, Math.max(24, p.x));
  p.y = Math.min(WORLD.height - 24, Math.max(24, p.y));
}

function drainNeeds(p, dt, state) {
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  const nearFire = nearestFireDistance(state, p.x, p.y) < 210;
  const sheltered = state.structures.some(
    (s) => s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 130,
  );
  if (nearFire || sheltered) {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthRegenFire * dt);
  } else if (isNight(state)) {
    p.warmth = Math.max(0, p.warmth - PLAYER.warmthDrainNight * dt);
  } else if (isAshfall(state)) {
    p.warmth = Math.max(0, p.warmth - PLAYER.warmthDrainAshfall * dt);
  } else {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 1.2 * dt);
  }
  // Fed and warm, Asha mends; starving or freezing, she fades.
  if (p.hunger > 60 && p.warmth > 50) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.healthRegenFed * dt);
  }
  if (p.hunger <= 0) p.health -= PLAYER.healthDrainStarving * dt;
  if (p.warmth <= 0) p.health -= PLAYER.healthDrainFreezing * dt;
  if (p.health <= 0 && !p.dead) {
    p.health = 0;
    p.dead = true;
    state.gameOver = true;
    state.causeOfDeath = p.hunger <= 0
      ? 'Asha starved on the third night without food.'
      : p.warmth <= 0
        ? 'The cold ash night took Asha.'
        : 'The wraiths took Asha in the dark.';
  }
}

/**
 * Move Asha. `dir` is {x, y} in -1..1; diagonal movement is normalised so
 * it is never faster than straight movement.
 */
export function movePlayer(p, dir, dt, state) {
  const len = Math.hypot(dir.x, dir.y);
  p.moving = len > 0.01;
  if (p.moving) {
    const nx = dir.x / (len || 1);
    const ny = dir.y / (len || 1);
    p.x += nx * PLAYER.speed * dt;
    p.y += ny * PLAYER.speed * dt;
    if (Math.abs(nx) > 0.2) p.facing = nx > 0 ? 1 : -1;
    p.steps += dt * 9;
  }
  clampToWorld(p);
  // Gathering needs a still hand: moving breaks the channel.
  if (p.moving) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }
}

/**
 * Hold-to-gather: stand by a node and channel. Returns the node being
 * gathered, or null. Finishing a channel banks one unit and pops a floater.
 */
export function gatherTick(p, dt, state) {
  const node = nearestGatherable(state, p.x, p.y, 74);
  if (!node) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    return null;
  }
  p.gatherTarget = node;
  const rate = (p.hasAxe ? PLAYER.axeGatherMultiplier : 1) / (PLAYER.gatherSeconds * node.gather);
  p.gatherProgress += rate * dt;
  if (Math.random() < dt * 6) {
    burstParticles(state, node.x, node.y - 10, node.kind === 'tree' ? '#ffb347' : '#d8cfc0', 1, 40);
  }
  if (p.gatherProgress >= 1) {
    p.gatherProgress = 0;
    node.amount -= 1;
    p.inventory[node.yield] += 1;
    state.gathered += 1;
    addFloater(state, node.x, node.y - 34, `+1 ${node.yield}`, '#ffe9c4');
    burstParticles(state, node.x, node.y - 8, '#ffd27a', 7, 80);
    return node;
  }
  return node;
}

/** Swing the axe (or a bare hand) toward `angle`. Hits every enemy in the arc. */
export function attack(p, angle, state) {
  if (p.attackTimer > 0 || p.dead) return false;
  p.attackTimer = PLAYER.attackCooldown;
  p.attackAnim = 0.22;
  p.attackAngle = angle;
  let hitAny = false;
  for (const e of state.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > PLAYER.attackRange + e.radius) continue;
    let diff = Math.atan2(dy, dx) - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > PLAYER.attackArc / 2 && dist > 34) continue;
    e.hp -= PLAYER.attackDamage;
    e.hitFlash = 0.18;
    hitAny = true;
    burstParticles(state, e.x, e.y, '#ffdf8a', 9, 130);
    addFloater(state, e.x, e.y - 24, `-${PLAYER.attackDamage}`, '#ffdf8a');
    if (e.hp <= 0) {
      state.kills += 1;
      burstParticles(state, e.x, e.y, e.kind === 'wraith' ? '#b9c8ff' : '#c9a582', 16, 150);
      addFloater(state, e.x, e.y - 40, e.kind === 'wraith' ? 'Wraith banished!' : 'Wolf driven off!', '#7ee081');
    }
  }
  return hitAny;
}

/** Eat one berry: +28 hunger, a little warmth. Berries are the day's wages. */
export function eatBerry(p, state) {
  if (p.eatCooldown > 0 || p.inventory.berry <= 0 || p.dead) return false;
  p.inventory.berry -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 28);
  p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 6);
  p.eatCooldown = 0.6;
  addFloater(state, p.x, p.y - 34, '+28 hunger', '#ff9db0');
  burstParticles(state, p.x, p.y - 6, '#d93a4e', 6, 60);
  return true;
}

/** A bite or a claw: damage, a brief invulnerability window, and a red flash. */
export function hurtPlayer(p, damage, state) {
  if (p.hurtTimer > 0 || p.dead) return;
  p.hurtTimer = PLAYER.hurtCooldown;
  p.health = Math.max(0, p.health - damage);
  addFloater(state, p.x, p.y - 34, `-${damage}`, '#ff5340');
  if (p.health <= 0) {
    p.dead = true;
    state.gameOver = true;
    state.causeOfDeath = 'The wraiths took Asha in the dark.';
  }
}

export function tickPlayerTimers(p, dt) {
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.attackAnim = Math.max(0, p.attackAnim - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  p.eatCooldown = Math.max(0, p.eatCooldown - dt);
}

/** One fixed step of everything Asha is: needs drain, then timers. */
export function stepPlayer(p, dt, state) {
  if (p.dead) return;
  drainNeeds(p, dt, state);
  tickPlayerTimers(p, dt);
}
