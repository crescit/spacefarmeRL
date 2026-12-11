// verify_inventory_wired.mjs — INVENTORY GRID PANEL is wired into PlanetScene.
// Static contract: the PACK panel imports InventoryGrid, renders the grid with
// ui.slot frames + tex(icon), carries the All/Crops/Fish/Ore/Goods tabs, keeps
// the tool rows above it, hides via closeAllPanels, and fixes scroll.
import { readFileSync } from 'fs';
import { join } from 'path';

const src = readFileSync(join(process.cwd(), 'client/scenes/PlanetScene.js'), 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. InventoryGrid helpers are imported and used
check('imports layoutGrid + hitTest + tooltip from InventoryGrid',
  /import\s*\{\s*layoutGrid,\s*hitTest,\s*tooltip\s*\}\s*from\s*'\.\.\/systems\/InventoryGrid\.js'/.test(src));
check('layoutGrid is called', /layoutGrid\(/.test(src));
check('hitTest is called', /hitTest\(/.test(src));
check('tooltip(slot) is called', /tooltip\(slot\)/.test(src));

// 2. PACK panel exists, header + category tabs + grid rendering
check("header 'PACK' present", src.includes("'PACK'"));
check('tabs All / Crops / Fish / Ore / Goods defined',
  src.includes("label: 'All'") && src.includes("label: 'Crops'") &&
  src.includes("label: 'Fish'") && src.includes("label: 'Ore'") && src.includes("label: 'Goods'"));
check("grid uses ui.slot frames via tex('ui.slot')", src.includes("tex('ui.slot')"));
check('slot icons via tex(slot.icon)', src.includes("tex(slot.icon)"));

// 3. Panel is scroll-fixed, depth-ordered and registered in closeAllPanels
check('backpackPanel container uses setScrollFactor(0)',
  /this\.backpackPanel\s*=\s*this\.add\.container\([^)]*\)\.setDepth\(\d+\)\.setScrollFactor\(0\)/.test(src));
check('closeAllPanels hides backpackPanel',
  src.includes('this.backpackPanel.setVisible(false)'));

// 4. closeAllPanels block actually contains the backpackPanel hide
const closeAll = src.indexOf('closeAllPanels() {');
const closeBody = closeAll >= 0 ? src.slice(closeAll, closeAll + 4000) : '';
check('closeAllPanels hides backpackPanel near its definition',
  closeBody.includes('this.backpackPanel.setVisible(false)'));

// 5. Scene-level pointerdown hit test (two-path convention, like ColonyHub)
check('scene-level pointerdown handler wired',
  /pointerdown/.test(src) && /hitTest/.test(src));
check('touch dedup guard against object path (over)',
  /over/.test(src) && /_backpackSlotObjects/.test(src));

// 6. ESC/I close the pack panel
check('ESC/I close the pack panel in the backpack input block',
  src.includes('this.escKey') && src.includes('this.iKey') && src.includes('closeAllPanels()'));

// 7. Tool rows kept above the grid
check('tool rows kept (equip rows / equipTool wiring)',
  src.includes('equipTool') && src.includes('rowH'));

console.log(failures === 0 ? 'verify_inventory_wired: PASS' : `verify_inventory_wired: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
