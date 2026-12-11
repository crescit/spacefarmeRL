// verify_inventory_grid.mjs — inventory grid layout, filter, overflow, hit test, tooltip.
import { layoutGrid, hitTest, tooltip } from '../client/systems/InventoryGrid.js';
import { itemInfo } from '../client/systems/ItemCatalog.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const inventory = {
  'moon-melon': 3,
  'space-wheat': 2,
  'seeds': 1,
  'stardust-crystal': 1,
  'hoe': 1,
};

// 1. layout: default 9x4 grid, items sorted via sortItems (seed, crop, material, tool).
const layout = layoutGrid(inventory);
check('grid is 9x4 = 36 slots', layout.slots.length === 36);
check('width and height', layout.width === 9 * 44 + 8 * 6 && layout.height === 4 * 44 + 3 * 6);
check('order: seeds, moon-melon, space-wheat, stardust-crystal, hoe',
  layout.slots[0].id === 'seeds' && layout.slots[1].id === 'moon-melon' &&
  layout.slots[2].id === 'space-wheat' && layout.slots[3].id === 'stardust-crystal' &&
  layout.slots[4].id === 'hoe');
check('slot coords are cell + gap steps',
  layout.slots[0].x === 0 && layout.slots[0].y === 0 && layout.slots[1].x === 50 && layout.slots[1].y === 0);
check('empty slots have id null and count 0',
  layout.slots[5].id === null && layout.slots[5].count === 0);
check('slot labels and icons match catalog',
  layout.slots[1].label === 'Moon Melon' && layout.slots[1].icon === 'item.moon-melon');
check('overflow is 0', layout.overflow === 0);

// 2. category filter.
const cropOnly = layoutGrid(inventory, { filter: 'crop' });
check('filter crop keeps only crop items in order',
  cropOnly.slots[0].id === 'moon-melon' && cropOnly.slots[1].id === 'space-wheat' &&
  cropOnly.slots[2].id === null);

// 3. overflow beyond cols*rows.
const big = {};
const knownIds = Object.keys(inventory);
// fill with all known ids then unknown ids to exceed 36
const allKnown = ['seeds', 'space-wheat', 'star-berry', 'moon-melon', 'plasma-tomato', 'nebula-pepper',
  'glow-kelp', 'stardust-crystal', 'nebulite-ore', 'egg', 'milk', 'wool', 'moonfish',
  'stardust-salmon', 'comet-trout', 'nebula-marlin', 'asteroid-dust', 'nickel-iron',
  'silicon-carbide', 'void-diamond', 'cooked-food', 'tech-part', 'starlight-crystal',
  'exotic-seed', 'space-feather', 'data-crystal', 'rare-mineral', 'weeds', 'flowers',
  'hoe', 'watering', 'pickaxe', 'rod'];
for (const id of allKnown) big[id] = 1;
for (let i = 0; i < 7; i++) big[`mystery-${i}`] = 1; // 33 + 7 = 40 items
const bigLayout = layoutGrid(big);
check('overflow counts items beyond 36 cells', bigLayout.overflow === 4, `overflow=${bigLayout.overflow}`);
check('capacity slots still 36', bigLayout.slots.length === 36);
check('no null padding beyond filtered items', bigLayout.slots.every((s) => s.id !== null));

// 4. hit test: edges inclusive of x, exclusive of x+w; gaps return null.
const s0 = layout.slots[0];
check('hitTest at slot origin returns slot', hitTest(layout, s0.x, s0.y) === s0);
check('hitTest at right edge x = x+w returns null', hitTest(layout, s0.x + s0.w, s0.y) === null);
check('hitTest at bottom edge y = y+h returns null', hitTest(layout, s0.x, s0.y + s0.h) === null);
check('hitTest inside last pixel returns slot', hitTest(layout, s0.x + s0.w - 1, s0.y + s0.h - 1) === s0);
check('hitTest in gap returns null', hitTest(layout, s0.x + s0.w + 3, s0.y) === null); // gap area
check('hitTest on second cell starts at cell+gap', hitTest(layout, layout.slots[1].x, layout.slots[1].y) === layout.slots[1]);
check('hitTest outside grid returns null', hitTest(layout, layout.width + 1, layout.height + 1) === null);

// 5. tooltip: line + blurb.
const tip = tooltip(layout.slots[1]);
check('tooltip first line is "Moon Melon x3 · sells 50 CR"',
  tip.split('\n')[0] === 'Moon Melon x3 · sells 50 CR', tip.split('\n')[0]);
check('tooltip second line is the blurb',
  tip.split('\n')[1] === itemInfo('moon-melon').blurb);
check('tooltip of empty slot is null', tooltip(layout.slots[5]) === null);

console.log(failures === 0 ? 'PASS' : `FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
