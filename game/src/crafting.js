// Emberfall Vale — crafting: the recipes that turn a gathered pile into
// survival. Each recipe names its cost, what it makes, and where it lands:
// campfires and shelters are built on the ground beside Asha, the axe and
// the torch are carried. Every craft is a trade — wood spent on a fire is
// wood not spent on a shelter — and night punishes the wrong one.

import { addFloater, burstParticles } from './world.js';

export const RECIPES = [
  {
    id: 'campfire',
    key: '1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    blurb: 'Light that wraiths will not enter. Warmth all night.',
    kind: 'structure',
  },
  {
    id: 'axe',
    key: '2',
    name: 'Stone Axe',
    cost: { wood: 2, stone: 2 },
    blurb: 'Gather twice as fast. Swing it at wolves and wraiths.',
    kind: 'tool',
  },
  {
    id: 'shelter',
    key: '3',
    name: 'Ember Shelter',
    cost: { wood: 8, stone: 4 },
    blurb: 'A lean-to of wood and stone. Rest inside to mend and warm.',
    kind: 'structure',
  },
  {
    id: 'torch',
    key: '4',
    name: 'Ember Torch',
    cost: { wood: 1, shard: 1 },
    blurb: 'A shard of the volcano, carried. Pushes back the dark.',
    kind: 'tool',
  },
];

export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function missingCost(inventory, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, n]) => (inventory[item] || 0) < n)
    .map(([item, n]) => `${n - (inventory[item] || 0)} more ${item}`);
}

function payCost(inventory, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) inventory[item] -= n;
}

/**
 * Craft `recipeId` for `player` in `state`. Structures land just in front of
 * Asha so the fire is never built on top of her. Returns a message for the
 * toast line, or null when nothing was crafted.
 */
export function craft(player, state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || player.dead) return null;
  if (recipe.id === 'axe' && player.hasAxe) return 'Stone axe already in hand.';
  if (recipe.id === 'torch' && player.hasTorch) return 'Ember torch already lit.';
  if (!canAfford(player.inventory, recipe)) {
    return `Need ${missingCost(player.inventory, recipe).join(', ')} for ${recipe.name}.`;
  }
  payCost(player.inventory, recipe);
  state.crafted += 1;
  if (recipe.kind === 'tool') {
    if (recipe.id === 'axe') player.hasAxe = true;
    if (recipe.id === 'torch') player.hasTorch = true;
    addFloater(state, player.x, player.y - 40, `${recipe.name} crafted!`, '#7ee081');
  } else {
    const angle = player.facing >= 0 ? 0 : Math.PI;
    const x = player.x + Math.cos(angle) * 56;
    const y = player.y + 26;
    state.structures.push({
      kind: recipe.id,
      x: Math.min(2520, Math.max(40, x)),
      y: Math.min(1720, Math.max(40, y)),
      born: state.time,
    });
    burstParticles(state, x, y, '#ffb347', 14, 120);
    addFloater(state, x, y - 44, `${recipe.name} built!`, '#7ee081');
  }
  return `${recipe.name} ready — ${recipe.blurb}`;
}
