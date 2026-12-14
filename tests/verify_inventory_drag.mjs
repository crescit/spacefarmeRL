// verify_inventory_drag.mjs — SF106: the pack can be arranged.
// moveItem() is the pure reorder primitive the drag handler feeds (forward,
// backward, unknown-id no-op, index clamp), layoutGrid honours the player
// order, and PlanetScene wires the drag: a 6 px threshold, a ghost that
// follows the pointer, both localStorage keys (sf.packOrder / sf.hotbarPins),
// and a drop on the pin strip that lands in buildHotbar's pinned arg.
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'fs';
import { layoutGrid, moveItem, hitTest } from '../client/systems/InventoryGrid.js';
import { buildHotbar } from '../client/systems/Hotbar.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const SRC = readFileSync('client/scenes/PlanetScene.js', 'utf8');
const GRID = readFileSync('client/systems/InventoryGrid.js', 'utf8');

// ── 1. moveItem: forward move (a→ later index shifts the middle left). ──
const base = ['seeds', 'moon-melon', 'space-wheat', 'stardust-crystal', 'hoe'];
const fwd = moveItem(base, 'seeds', 2);
check('forward move: seeds to index 2',
  JSON.stringify(fwd) === JSON.stringify(['moon-melon', 'space-wheat', 'seeds', 'stardust-crystal', 'hoe']),
  JSON.stringify(fwd));

// ── 2. moveItem: backward move (a→ earlier index shifts the middle right). ──
const bwd = moveItem(base, 'stardust-crystal', 0);
check('backward move: stardust-crystal to index 0',
  JSON.stringify(bwd) === JSON.stringify(['stardust-crystal', 'seeds', 'moon-melon', 'space-wheat', 'hoe']),
  JSON.stringify(bwd));

// ── 3. moveItem: an id not in the order is a no-op (dragging an empty slot). ──
const unknown = moveItem(base, 'void-diamond', 1);
check('unknown id is a no-op', unknown === base || JSON.stringify(unknown) === JSON.stringify(base),
  JSON.stringify(unknown));
check('unknown id returns the same length', unknown.length === base.length);

// ── 4. moveItem: index clamps into range (no holes, no throws). ──
const clampHigh = moveItem(['a', 'b'], 'a', 99);
check('index clamps high', JSON.stringify(clampHigh) === JSON.stringify(['b', 'a']), JSON.stringify(clampHigh));
const clampLow = moveItem(['a', 'b'], 'b', -5);
check('index clamps low', JSON.stringify(clampLow) === JSON.stringify(['b', 'a']), JSON.stringify(clampLow));
const sameSpot = moveItem(base, 'hoe', 4);
check('same-index move returns the order unchanged',
  JSON.stringify(sameSpot) === JSON.stringify(base), JSON.stringify(sameSpot));

// ── 5. moveItem is pure: the input order array is untouched. ──
const held = ['x', 'y', 'z'];
const out = moveItem(held, 'x', 2);
check('input array untouched (pure)', JSON.stringify(held) === JSON.stringify(['x', 'y', 'z']), JSON.stringify(held));
check('returns a NEW array', out !== held);

// ── 6. layoutGrid honours a player order (those ids first, then catalog sort). ──
const inv = { 'moon-melon': 3, 'space-wheat': 2, seeds: 1, 'stardust-crystal': 1, hoe: 1 };
const ordered = layoutGrid(inv, { order: ['hoe', 'space-wheat'] });
check('ordered ids land first in the grid',
  ordered.slots[0].id === 'hoe' && ordered.slots[1].id === 'space-wheat',
  [ordered.slots[0].id, ordered.slots[1].id].join(','));
const rest = layoutGrid(inv, { order: ['hoe'] }).slots.map((s) => s.id).filter(Boolean);
check('the rest follows the catalog sort after the order', rest[1] === 'seeds', rest.join(','));
check('order entries not owned are skipped (no hole)',
  layoutGrid(inv, { order: ['void-diamond', 'hoe'] }).slots[0].id === 'hoe');
check('filter + order compose (crop tab keeps the order)',
  (() => { const l = layoutGrid(inv, { filter: 'crop', order: ['space-wheat', 'moon-melon'] });
    return l.slots[0].id === 'space-wheat' && l.slots[1].id === 'moon-melon'; })());
check('hitTest still lands on a reordered slot', (() => {
  const l = layoutGrid(inv, { order: ['hoe'] });
  return hitTest(l, l.slots[0].x, l.slots[0].y).id === 'hoe';
})());

// ── 7. The pack drag is wired in PlanetScene (static checks). ──
check('imports moveItem from InventoryGrid.js',
  /import\s*\{[^}]*moveItem[^}]*\}\s*from\s*'\.\.\/systems\/InventoryGrid\.js'/.test(SRC));
check('drag threshold constant is exactly 6 px',
  /const\s+PACK_DRAG_THRESHOLD\s*=\s*6\b/.test(SRC), 'PACK_DRAG_THRESHOLD = 6');
check('drag compares pointer movement against the threshold',
  /Math\.abs\(pointer\.x\s*-\s*d\.startX\)\s*<\s*PACK_DRAG_THRESHOLD/.test(SRC));
check('a ghost icon follows the pointer during the drag',
  /_packDragUpdate[\s\S]*?d\.ghost\s*=\s*this\.add\.image\(pointer\.x,\s*pointer\.y/.test(SRC) &&
  /d\.ghost\.setPosition\(pointer\.x,\s*pointer\.y\)/.test(SRC));
check('scene-level pointermove/pointerup drive the drag',
  /this\.input\.on\('pointermove',\s*\(pointer\)\s*=>\s*this\._packDragUpdate\(pointer\)\)/.test(SRC) &&
  /this\.input\.on\('pointerup',\s*\(pointer\)\s*=>\s*this\._packDrop\(pointer\)\)/.test(SRC));

// ── 8. Both localStorage keys persist (read AND write, try-wrapped). ──
check("pack order persists under 'sf.packOrder'",
  /localStorage\.getItem\('sf\.packOrder'\)/.test(SRC) &&
  /localStorage\.setItem\('sf\.packOrder'/.test(SRC));
check("hotbar pins persist under 'sf.hotbarPins'",
  /localStorage\.getItem\('sf\.hotbarPins'\)/.test(SRC) &&
  /localStorage\.setItem\('sf\.hotbarPins'/.test(SRC));
check('both key readers live behind try/catch (privacy mode keeps playing)',
  /_loadPackOrder\(\)\s*\{[\s\S]*?try\s*\{[\s\S]*?localStorage[\s\S]*?\}\s*catch/.test(SRC) &&
  /_loadHotbarPins\(\)\s*\{[\s\S]*?try\s*\{[\s\S]*?localStorage[\s\S]*?\}\s*catch/.test(SRC));

// ── 9. The pin drop lands in buildHotbar's pinned arg (hotbar slots 6-10). ──
check('buildHotbar receives the persisted pins',
  /buildHotbar\(this\.inventory\s*\|\|\s*\{\},\s*this\._hotbarPins\s*\|\|\s*\[\]\)/.test(SRC));
check('drop on the pin strip pins the dragged id (hotbar 6-10)',
  /_packDrop[\s\S]*?_backpackPinSlots[\s\S]*?pins\.push\(d\.id\)/.test(SRC));
check('pins cap at five item slots (the oldest yields)',
  /pins\.length\s*>\s*5\s*\)\s*pins\.shift\(\)/.test(SRC));
check('a pin saves and rebuilds the bar',
  /_saveHotbarPins\(\)[\s\S]*?_refreshHotbar\(\)/.test(SRC));
check('a reorder saves the pack order and re-renders the grid',
  /moveItem\(this\._packOrder\s*\|\|\s*\[\],\s*d\.id,\s*slot\.index\)[\s\S]*?_savePackOrder\(\)[\s\S]*?_renderBackpack\(\)/.test(SRC));

// ── 10. The five equip rows collapsed into one compact tool strip. ──
check('one compact tool strip replaces the five rows (_backpackToolStrip)',
  /_backpackToolStrip\s*=\s*\[\]/.test(SRC) && /stripSlotW\s*=\s*76/.test(SRC));
check('the strip draws five tool cells on a single row',
  /toolDefs\.forEach\(\(d,\s*i\)\s*=>\s*\{[\s\S]*?const x = \(i - 2\) \* stripSlotW/.test(SRC));
check('the equipped tool is highlighted in the strip (teal edge)',
  /const cur = equipped === d\.id;[\s\S]*?0x1a3344 : 0x0d1624/.test(SRC));
check('old five-row geometry is gone (no rowH 54 equip list)',
  !/const rowH = 54, rowGap = 6, topY = -220/.test(SRC));

// ── 11. The slate tooltip box near the pointer (name · category · sell price). ──
check('floating tooltip box is slate (0x0d1624) with a teal-tinged edge',
  /_packFloat\s*=\s*\{\s*box,\s*text\s*\}/.test(SRC) && /0x0d1624, 0\.96\)/.test(SRC));
check('tooltip text carries name, category and sell price',
  /const text = `\$\{label\} ×\$\{slot\.count\}\\n\$\{cat\} · sells \$\{price\} CR`/.test(SRC));
check('the tooltip follows the pointer',
  /this\._packFloat\.box\.setPosition\(bx \+ boxW \/ 2,\s*by \+ 20\)/.test(SRC));
check('the tooltip box is destroyed when the pack closes (no leak)',
  /_hidePackFloatTooltip\(\)/.test(SRC) &&
  SRC.slice(SRC.indexOf('closeAllPanels() {')).includes('this._hidePackFloatTooltip();'));

// ── 12. Reduced motion keeps the drag, drops the ghost tween. ──
check('reducedMotion gates the ghost icon only (rules unchanged)',
  /_packDragUpdate[\s\S]*?if \(!reducedMotion\(\)\) \{/.test(SRC));

// ── 13. End-to-end: pins flow through buildHotbar to slots 6-10. ──
const inv2 = { seeds: 5, 'space-wheat': 3, 'star-berry': 2, 'moon-melon': 1 };
const pinned = buildHotbar(inv2, ['moon-melon']);
check('pinned moon-melon lands in hotbar slot 6', pinned[5].kind === 'item' && pinned[5].id === 'moon-melon');
check('seed packet follows the pin in slot 7', pinned[6].kind === 'item' && pinned[6].id === 'seeds');
check('a second pin lands in slot 7 with the first pin ahead in slot 6',
  (() => { const b = buildHotbar(inv2, ['star-berry', 'moon-melon']);
    return b[5].id === 'star-berry' && b[6].id === 'moon-melon'; })());

if (failures) {
  console.error(`\nPACK DRAG: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nPACK DRAG: moveItem pure, order honoured, drag wired, pins persist — all ✓');
