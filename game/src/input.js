// Emberfall Vale — keyboard and mouse. Held keys steer; one-shot presses
// (gather, attack, eat, craft, pause) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_ATTACK = 8;
export const ACTION_EAT = 16;
export const ACTION_CRAFT_PANEL = 32;
export const ACTION_CRAFT_1 = 64;
export const ACTION_CRAFT_2 = 128;
export const ACTION_CRAFT_3 = 256;
export const ACTION_CRAFT_4 = 512;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['KeyQ']);
const CRAFT_PANEL = new Set(['KeyC']);
const CRAFT_KEYS = new Map([
  ['Digit1', ACTION_CRAFT_1],
  ['Digit2', ACTION_CRAFT_2],
  ['Digit3', ACTION_CRAFT_3],
  ['Digit4', ACTION_CRAFT_4],
]);

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, gather: false };
  let actions = 0;
  let mouse = { x: 0, y: 0, inside: false };

  function queue(flag, event) {
    if (!event.repeat) actions |= flag;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (CONFIRM.has(event.code)) queue(ACTION_CONFIRM, event);
    else if (PAUSE.has(event.code)) queue(ACTION_PAUSE, event);
    else if (GATHER.has(event.code)) {
      held.gather = true;
      queue(ACTION_GATHER, event);
    }
    else if (EAT.has(event.code)) queue(ACTION_EAT, event);
    else if (CRAFT_PANEL.has(event.code)) queue(ACTION_CRAFT_PANEL, event);
    else if (CRAFT_KEYS.has(event.code)) queue(CRAFT_KEYS.get(event.code), event);
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (GATHER.has(event.code)) held.gather = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.gather = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      inside: true,
    };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      inside: true,
    };
    actions |= ACTION_ATTACK;
  });

  return {
    /** Steering direction, each axis -1..1. */
    direction() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** True while the gather key (E) is held down: gathering channels. */
    gatherHeld() {
      return held.gather;
    },
    /** Mouse position in the canvas's own 1280x720 space. */
    mouse() {
      return mouse;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
