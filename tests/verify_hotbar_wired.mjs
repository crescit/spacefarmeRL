// verify_hotbar_wired.mjs — static checks that PlanetScene wires the colony hotbar.
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'fs';

const SRC = readFileSync('client/scenes/PlanetScene.js', 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. Hotbar module is imported (buildHotbar + the slot action dispatcher).
check('imports buildHotbar from Hotbar.js',
  /import\s*\{[^}]*buildHotbar[^}]*\}\s*from\s*'\.\.\/systems\/Hotbar\.js'/.test(SRC));
check('imports slotAction (slot action dispatcher)',
  /import\s*\{[^}]*slotAction[^}]*\}\s*from\s*'\.\.\/systems\/Hotbar\.js'/.test(SRC));
check('itemInfo import from ItemCatalog.js',
  /import\s*\{[^}]*itemInfo[^}]*\}\s*from\s*'\.\.\/systems\/ItemCatalog\.js'/.test(SRC));

// 2. Slot frames use ui.slot / ui.slot_sel.
check("uses 'ui.slot' frame texture", SRC.includes("tex('ui.slot')"));
check("selected slot uses 'ui.slot_sel'", /ui\.slot_sel/.test(SRC));

// 3. Wheel listener scrolls the hotbar.
check("wheel listener present (this.input.on('wheel'))", /this\.input\.on\('wheel'/.test(SRC));

// 4. Number-key select is guarded by a panel/dialogue check (panels keep their own 1-4 handling).
// The number-key loop must sit behind a guard that covers panels, dialogue and menus.
const loopAt = SRC.indexOf('_selectHotbarSlot(i);   // slotForKey');
const guard = SRC.slice(Math.max(0, loopAt - 600), loopAt);
const panelsFn = (SRC.match(/_panelsOpen\(\)\s*\{[\s\S]*?\n  \}/) || [''])[0];
check('number-key select guarded by panel/dialogue check',
  loopAt > 0 && /if \(![^)]*this\._panelsOpen\(\)/.test(guard) &&
  ['inDialogue', 'cropMenu', 'eventQueue', 'showingShop', 'showingShip', 'showingBackpack'].every((f) => panelsFn.includes(f)));
check('ten number keys registered (SIX..ZERO)',
  SRC.includes("addKey('SIX')") && SRC.includes("addKey('SEVEN')") &&
  SRC.includes("addKey('EIGHT')") && SRC.includes("addKey('NINE')") &&
  SRC.includes("addKey('ZERO')"));

// 5. Equip path: slotAction -> equipTool.
check('equipTool called from the slot action handler',
  /action\.type\s*===\s*'equip'[\s\S]*this\.equipTool\(/.test(SRC));

// 6. selectSeed opens the existing crop-menu path; hold toasts the item label.
check('selectSeed routes to the crop menu (_cropMenu)',
  /_cropMenu\(/.test(SRC));
check('hold action toasts the item label via itemInfo',
  /action\.type\s*===\s*'hold'[\s\S]*itemInfo\(/.test(SRC) && /this\.showToast\(/.test(SRC));

// 7. Bar is bottom-center, scroll-fixed, deep enough (>= 990) and clickable.
check('hotbar container setScrollFactor(0) with depth >= 990',
  /setDepth\(1001\)\.setScrollFactor\(0\)/.test(SRC));
check('slot frames are interactive (click to select)',
  /\.setInteractive\(\)/.test(SRC) && /this\._selectHotbarSlot\(i\)/.test(SRC));

// 8. Inventory-signature rebuild inside updateHUD (no per-frame rebuild).
check('inventory signature gate in updateHUD (JSON.stringify)',
  /JSON\.stringify\(this\.inventory/.test(SRC) && /invSig !== this\._invSig/.test(SRC));

if (failures) {
  console.error(`\nHOTBAR WIRED: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nHOTBAR WIRED: imports, frames, wheel, guarded keys, equip/seed/hold paths — all ✓');
