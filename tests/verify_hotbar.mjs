// verify_hotbar.mjs — hotbar contract checks.
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { SLOT_KEYS, buildHotbar, slotForKey, scroll, slotAction } from '../client/systems/Hotbar.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const inv = {
  seeds: 5,
  'space-wheat': 3,
  'star-berry': 2,
  'moon-melon': 1,
  'nebula-pepper': 4,
  'hoe': 1,
};

// 1. Fixed tool slots 1-5.
const bar = buildHotbar(inv);
check('10 slots', bar.length === 10, String(bar.length));
check('slot 1 is hands (tool, id empty)', bar[0].kind === 'tool' && bar[0].id === '');
check('slot 2 is hoe', bar[1].kind === 'tool' && bar[1].id === 'hoe');
check('slot 3 is watering', bar[2].kind === 'tool' && bar[2].id === 'watering');
check('slot 4 is pickaxe', bar[3].kind === 'tool' && bar[3].id === 'pickaxe');
check('slot 5 is rod', bar[4].kind === 'tool' && bar[4].id === 'rod');

// 2. Seeds land in slot 6.
check('slot 6 is seeds', bar[5].kind === 'item' && bar[5].id === 'seeds');
check('seeds count carried', bar[5].count === 5, String(bar[5].count));

// 3. Remaining slots filled with owned items in sortItems order (seeds category first).
check('slot 7 is moon-melon (crop, label order)', bar[6].kind === 'item' && bar[6].id === 'moon-melon' && bar[6].count === 1);
check('slot 8 is nebula-pepper', bar[7].kind === 'item' && bar[7].id === 'nebula-pepper' && bar[7].count === 4);
check('slot 9 is space-wheat', bar[8].kind === 'item' && bar[8].id === 'space-wheat' && bar[8].count === 3);
check('slot 10 is star-berry', bar[9].kind === 'item' && bar[9].id === 'star-berry' && bar[9].count === 2);

// 4. Pinned order: pinned owned ids come first in slots 6-10.
const pinnedBar = buildHotbar(inv, ['moon-melon', 'star-berry']);
check('slot 6 is pinned moon-melon', pinnedBar[5].kind === 'item' && pinnedBar[5].id === 'moon-melon' && pinnedBar[5].count === 1);
check('slot 7 is pinned star-berry', pinnedBar[6].kind === 'item' && pinnedBar[6].id === 'star-berry' && pinnedBar[6].count === 2);
check('slot 8 is seeds (after pinned)', pinnedBar[7].kind === 'item' && pinnedBar[7].id === 'seeds' && pinnedBar[7].count === 5);

// Pinned id not owned is skipped.
const pinnedMissing = buildHotbar(inv, ['void-diamond']);
check('pinned unowned id skipped', pinnedMissing[5].kind === 'item' && pinnedMissing[5].id === 'seeds');

// 5. No duplicate ids across the hotbar.
const ids = bar.filter((s) => s.kind === 'item').map((s) => s.id);
check('no duplicate item ids', new Set(ids).size === ids.length, ids.join(','));
const pinnedIds = pinnedBar.filter((s) => s.kind === 'item').map((s) => s.id);
check('no duplicate item ids with pinned', new Set(pinnedIds).size === pinnedIds.length, pinnedIds.join(','));

// 6. Missing slots become empty.
const sparse = buildHotbar({ seeds: 2 });
check('slot 6 is seeds', sparse[5].kind === 'item' && sparse[5].id === 'seeds');
for (let i = 6; i < 10; i++) {
  check(`slot ${i + 1} is empty`, sparse[i].kind === 'empty');
}

// 7. slotForKey mapping; '0' -> 9.
check("key '1' -> 0", slotForKey('1') === 0);
check("key '5' -> 4", slotForKey('5') === 4);
check("key '6' -> 5", slotForKey('6') === 5);
check("key '0' -> 9", slotForKey('0') === 9);
check("unknown key -> -1", slotForKey('x') === -1);
check('SLOT_KEYS length 10', SLOT_KEYS.length === 10);

// 8. scroll wraps both ways.
check('scroll 9 +1 wraps to 0', scroll(9, 1) === 0);
check('scroll 0 -1 wraps to 9', scroll(0, -1) === 9);
check('scroll 5 +2 -> 7', scroll(5, 2) === 7);
check('scroll 3 -5 wraps to 8', scroll(3, -5) === 8);

// 9. slotAction mapping.
check('tool slot -> equip', JSON.stringify(slotAction(bar[1])) === JSON.stringify({ type: 'equip', tool: 'hoe' }));
check('hands slot -> equip empty tool', JSON.stringify(slotAction(bar[0])) === JSON.stringify({ type: 'equip', tool: '' }));
check('seeds slot -> selectSeed', JSON.stringify(slotAction(bar[5])) === JSON.stringify({ type: 'selectSeed' }));
check('other item -> hold', JSON.stringify(slotAction(bar[8])) === JSON.stringify({ type: 'hold', item: 'space-wheat' }));
check('empty slot -> null', slotAction(sparse[6]) === null);

if (failures) {
  console.error(`\nHOTBAR: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nHOTBAR: slots, keys, scroll, actions — all ✓');
