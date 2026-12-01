// Emberfall Vale — the screenshot scenes behind ?shot=day|night|craft|ashfall.
// Each one stages a real game state (the same state the loop plays, the same
// renderer painting it) and returns the screen to draw, so a screenshot is
// exactly what a player sees mid-game. A fixed seed makes the island identical.

import { DAY } from './config.js';
import { SCREEN_PLAY } from './render.js';

function firstNode(state, kind) {
  return state.nodes.find((n) => n.kind === kind && n.amount > 0);
}

/** The node of `kind` nearest the island's heart, so staged scenes frame mid-island. */
function centralNode(state, kind) {
  let best = null;
  let bestDist = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== kind || n.amount <= 0) continue;
    const d = (n.x - 1280) ** 2 + (n.y - 880) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best || firstNode(state, kind);
}

function buildCampfire(state, x, y) {
  state.structures.push({ kind: 'campfire', x, y, born: state.time });
}

function stageDay(state, player) {
  state.time = 30; // high noon on day 1
  const tree = centralNode(state, 'tree');
  player.x = tree.x + 46;
  player.y = tree.y + 30;
  player.inventory = { wood: 6, stone: 4, berry: 3, shard: 1 };
  player.hasAxe = true;
  player.gatherTarget = tree;
  player.gatherProgress = 0.62;
  buildCampfire(state, player.x + 150, player.y + 60);
  return { screen: SCREEN_PLAY, craftOpen: false, best: 0 };
}

function stageNight(state, player) {
  state.time = DAY.seconds * 0.78; // deep night
  player.x = 1280;
  player.y = 880;
  player.health = 72;
  player.hunger = 58;
  player.warmth = 64;
  player.inventory = { wood: 3, stone: 2, berry: 2, shard: 1 };
  player.hasAxe = true;
  player.hasTorch = true;
  buildCampfire(state, player.x + 90, player.y + 40);
  const wraith = (x, y) => ({
    kind: 'wraith', x, y, hp: 40, maxHp: 40, speed: 96, damage: 9,
    radius: 17, hitFlash: 0, attackCooldown: 0, wander: 0, bob: 1.2,
  });
  state.enemies.push(
    wraith(player.x - 260, player.y - 120),
    wraith(player.x + 300, player.y + 90),
    {
      kind: 'wolf', x: player.x + 230, y: player.y - 190, hp: 60, maxHp: 60,
      speed: 158, damage: 13, radius: 15, hitFlash: 0, attackCooldown: 0,
      wander: 0, bob: 0.5,
    },
  );
  return { screen: SCREEN_PLAY, craftOpen: false, best: 0 };
}

function stageCraft(state, player) {
  state.time = DAY.seconds * 0.56; // late afternoon, dusk coming
  const bush = centralNode(state, 'bush');
  player.x = bush.x + 40;
  player.y = bush.y + 60;
  player.inventory = { wood: 12, stone: 9, berry: 5, shard: 3 };
  player.hasAxe = true;
  buildCampfire(state, player.x - 140, player.y - 40);
  state.structures.push({ kind: 'shelter', x: player.x + 170, y: player.y + 50, born: state.time });
  return { screen: SCREEN_PLAY, craftOpen: true, best: 0 };
}

function stageAshfall(state, player) {
  state.time = 42; // midday, but the sky is falling
  state.ashfall = 20;
  const bush = centralNode(state, 'bush');
  player.x = bush.x + 46;
  player.y = bush.y + 40;
  player.inventory = { wood: 4, stone: 3, berry: 6, shard: 0 };
  player.hasAxe = false;
  player.gatherTarget = bush;
  player.gatherProgress = 0.4;
  return { screen: SCREEN_PLAY, craftOpen: false, best: 0 };
}

/** Stage `name` on a fresh world+player and return what to draw over it. */
export function stageShot(name, state, player) {
  if (name === 'night') return stageNight(state, player);
  if (name === 'craft') return stageCraft(state, player);
  if (name === 'ashfall') return stageAshfall(state, player);
  return stageDay(state, player);
}
