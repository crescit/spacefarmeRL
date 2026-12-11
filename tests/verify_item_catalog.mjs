// verify_item_catalog.mjs — item catalog: every env id present, unique icons, crops categorized, blurbs short, stable sort.
import { readFileSync } from 'node:fs';
import { ITEMS, CATEGORY_ORDER, itemInfo, sortItems } from '../client/systems/ItemCatalog.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// Read rl/env_core.cjs as TEXT and regex-extract the ITEMS array (not require it).
const envText = readFileSync(new URL('../rl/env_core.cjs', import.meta.url), 'utf8');
const itemsMatch = envText.match(/const ITEMS = \[([^\]]*)\]/);
const envIds = itemsMatch
  ? itemsMatch[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean)
  : [];

// Read server/rooms/FarmRoom.js as text and regex-extract CROP_INFO keys.
const farmText = readFileSync(new URL('../server/rooms/FarmRoom.js', import.meta.url), 'utf8');
const cropMatch = farmText.match(/const CROP_INFO = \{([\s\S]*?)\};/);
const cropIds = cropMatch
  ? (cropMatch[1].match(/'([^']+)'/g) || []).map((s) => s.replace(/^'|'$/g, ''))
  : [];

const toolIds = ['hoe', 'watering', 'pickaxe', 'rod'];
const allIds = [...envIds, ...toolIds];

// 1. Every id in env_core ITEMS plus tools is present in the catalog.
check('env ITEMS extracted', envIds.length > 0, `${envIds.length} ids`);
for (const id of allIds) {
  check(`catalog has '${id}'`, !!ITEMS[id]);
}

// 2. Icons are unique and prefixed 'item.'
const icons = allIds.map((id) => ITEMS[id] && ITEMS[id].icon);
check('all icons present', icons.every(Boolean));
check('icons unique', new Set(icons).size === icons.length);
check('icons prefixed item.', allIds.every((id) => ITEMS[id].icon === 'item.' + id));

// 3. Every crop in CROP_INFO is categorized 'crop'.
check('CROP_INFO extracted', cropIds.length > 0, `${cropIds.length} crops`);
for (const crop of cropIds) {
  check(`crop '${crop}' categorized 'crop'`, ITEMS[crop] && ITEMS[crop].category === 'crop');
}

// 4. Blurbs <= 70 chars.
for (const id of allIds) {
  check(`blurb '${id}' <= 70 chars`, ITEMS[id].blurb.length <= 70, `${ITEMS[id].blurb.length}`);
}

// 5. Categories are valid and CATEGORY_ORDER covers all used categories.
const valid = new Set(CATEGORY_ORDER);
check('categories valid', allIds.every((id) => valid.has(ITEMS[id].category)));

// 6. itemInfo fallback for unknown id.
const fb = itemInfo('nonexistent-item');
check('itemInfo fallback', fb.id === 'nonexistent-item' && fb.category === 'misc' && fb.icon === 'item.unknown' && fb.sell === 0 && fb.label === 'nonexistent-item');

// 7. sortItems is stable: sorts by CATEGORY_ORDER then label, preserves input order for ties.
const sample = ['moon-melon', 'space-wheat', 'hoe', 'seeds', 'star-berry', 'rod', 'moonfish'];
const sorted = sortItems(sample);
const orderIndex = {};
CATEGORY_ORDER.forEach((c, i) => { orderIndex[c] = i; });
const keys = sorted.map((id) => [orderIndex[itemInfo(id).category], itemInfo(id).label]);
let ordered = true;
for (let i = 1; i < keys.length; i++) {
  const [pc, pl] = keys[i - 1];
  const [cc, cl] = keys[i];
  if (pc > cc || (pc === cc && pl > cl)) { ordered = false; break; }
}
check('sortItems ordered by CATEGORY_ORDER then label', ordered, sorted.join(','));
// Stability: same input -> same output; equal keys keep original relative order.
check('sortItems deterministic', JSON.stringify(sortItems(sample)) === JSON.stringify(sorted));
const tieInput = ['weeds', 'flowers', 'tech-part']; // all 'misc'
const tieSorted = sortItems(tieInput);
check('sortItems tie labeled alphabetically', JSON.stringify(tieSorted) === JSON.stringify(['flowers', 'tech-part', 'weeds']));

// 8. Sell prices match SELL_PRICES (spot check known values).
const sellChecks = { 'space-wheat': 20, 'star-berry': 35, 'moon-melon': 50, 'plasma-tomato': 40, 'stardust-crystal': 100, 'nebulite-ore': 75, egg: 25, milk: 30, wool: 45, moonfish: 25, 'stardust-salmon': 45, 'comet-trout': 65, 'nebula-marlin': 120, 'asteroid-dust': 40, 'nickel-iron': 75, 'silicon-carbide': 110, 'void-diamond': 250, 'cooked-food': 40 };
for (const [id, sell] of Object.entries(sellChecks)) {
  check(`sell '${id}' = ${sell}`, ITEMS[id].sell === sell);
}

if (failures > 0) {
  console.log(`FAIL (${failures})`);
  process.exit(1);
}
console.log('PASS');
