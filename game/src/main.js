// Emberfall Vale — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, play, paused, game over, win.
//
// ?seed=N fixes the island. ?shot=day|night|craft|ashfall (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, DAY, STEP, VIEW, WORLD } from './config.js';
import { createWorld, isNight, stepWorld } from './world.js';
import {
  ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_1, ACTION_CRAFT_2,
  ACTION_CRAFT_3, ACTION_CRAFT_4, ACTION_CRAFT_PANEL, ACTION_EAT,
  ACTION_GATHER, ACTION_PAUSE, createInput,
} from './input.js';
import { attack, createPlayer, eatBerry, gatherTick, movePlayer, stepPlayer } from './player.js';
import { canAfford, craft, RECIPES } from './crafting.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(seed);
const player = createPlayer(1280, 880);
const renderer = createRenderer(canvas);

// A few soft synth blips (WebAudio, no assets): gather tick, craft clink,
// hurt thud. Silent until the first click or keypress creates the context.
let audio = null;
function beep(freq, seconds, type, gain) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.06, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // Sound is garnish; a game with no audio still plays.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: the best run lasts this visit only.
  }
}

function objectiveFor() {
  if (state.day === 1 && !isNight(state)) {
    return 'Day 1: gather emberwood + stone (E), then build a campfire [1] before dusk.';
  }
  if (isNight(state)) {
    return `Night ${state.day}: stay in the firelight — wraiths cannot enter it. Swing [Space] if they close in.`;
  }
  return `Day ${state.day}: gather, craft, eat berries (Q). Dusk brings the wraiths — be ready.`;
}

function runShot(name) {
  const scene = stageShot(name, state, player);
  const ui = {
    screen: scene.screen,
    best: scene.best,
    craftOpen: scene.craftOpen,
    toast: name === 'night'
      ? 'Night falls — the wraiths are coming. Keep the fire between you and them.'
      : name === 'craft'
        ? 'Workbench open — every craft spends what the night may need.'
        : name === 'ashfall'
          ? 'Ashfall! Visibility down, warmth draining — find shelter or fire.'
          : 'Day 1 — gather emberwood, build a campfire before dusk.',
    objective: objectiveFor(),
    recipes: RECIPES,
    canAfford: RECIPES.map((r) => canAfford(player.inventory, r)),
  };
  let painted = 0;
  function paint() {
    renderer.draw(state, player, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let craftOpen = false;
  let toast = '';
  let toastUntil = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function say(message, seconds) {
    toast = message;
    toastUntil = performance.now() + (seconds || 3.5) * 1000;
  }

  function startGame() {
    const fresh = createWorld(seed);
    Object.assign(state, fresh);
    const p = createPlayer(1280, 880);
    Object.assign(player, p);
    craftOpen = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    say('Day 1 — gather emberwood and stone, build a campfire before dusk.', 5);
    announce('Playing. Day 1. Gather wood and stone, build a campfire before night.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (state.day > best) {
      best = state.day;
      saveBest(best);
    }
    announce(won
      ? `Asha survived all 7 days. The vale lets her go.`
      : `Game over on day ${state.day}. ${state.causeOfDeath}`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_CRAFT_PANEL) {
      craftOpen = !craftOpen;
      return;
    }
    const craftFlags = [
      [ACTION_CRAFT_1, 'campfire'],
      [ACTION_CRAFT_2, 'axe'],
      [ACTION_CRAFT_3, 'shelter'],
      [ACTION_CRAFT_4, 'torch'],
    ];
    for (const [flag, id] of craftFlags) {
      if (actions & flag) {
        const message = craft(player, state, id);
        if (message) say(message);
        if (message && message.includes('ready')) beep(660, 0.18, 'triangle', 0.08);
        craftOpen = false;
      }
    }
    if (actions & ACTION_EAT) {
      if (eatBerry(player, state)) beep(520, 0.12, 'sine', 0.06);
      else say('No berries — gather from red bushes (E).');
    }
    if (actions & ACTION_ATTACK) {
      const mouse = input.mouse();
      // Aim at the mouse relative to Asha's place on screen, not the centre.
      const camX = Math.min(WORLD.width - VIEW.width, Math.max(0, player.x - VIEW.width / 2));
      const camY = Math.min(WORLD.height - VIEW.height, Math.max(0, player.y - VIEW.height / 2));
      const angle = mouse.inside
        ? Math.atan2(mouse.y - (player.y - camY), mouse.x - (player.x - camX))
        : player.facing >= 0 ? 0 : Math.PI;
      if (attack(player, angle, state)) beep(180, 0.1, 'square', 0.05);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    movePlayer(player, dir, STEP, state);
    // Holding E channels the gather; standing still by a node fills the ring.
    if (input.gatherHeld()) {
      const before = player.inventory.wood + player.inventory.stone
        + player.inventory.berry + player.inventory.shard;
      gatherTick(player, STEP, state);
      const after = player.inventory.wood + player.inventory.stone
        + player.inventory.berry + player.inventory.shard;
      if (after > before) beep(520, 0.09, 'sine', 0.06);
    }
    stepPlayer(player, STEP, state);
    stepWorld(state, STEP, player);
    if (state.won) endGame(true);
    else if (state.gameOver) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const ui = {
      screen,
      best,
      craftOpen,
      toast: now < toastUntil ? toast : '',
      objective: objectiveFor(),
      recipes: RECIPES,
      canAfford: RECIPES.map((r) => canAfford(player.inventory, r)),
    };
    renderer.draw(state, player, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Vale. Press Space or click to begin Day 1.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
