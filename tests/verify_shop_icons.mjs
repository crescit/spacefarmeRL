// verify_shop_icons.mjs — STATIC check: the shop rows (and the Grand Exchange
// sell rows) draw each item's texture icon via itemInfo(...).icon, and the
// shop row labels/sub lines still show the price and 'have N' counts.
import { readFileSync } from 'node:fs';
import { itemInfo } from '../client/systems/ItemCatalog.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const src = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');

// Slice openShop()'s body so the checks are scoped to the shop panel only.
const shopStart = src.indexOf('openShop() {');
const shopEnd = src.indexOf('// ── The Colony Hub', shopStart);
const shopBody = src.slice(shopStart, shopEnd);

// openShop references itemInfo and .icon for every row
check('openShop references itemInfo', shopBody.includes('itemInfo('));
check('openShop passes .icon to each row', (shopBody.match(/\.icon/g) || []).length >= 4,
  `found ${(shopBody.match(/\.icon/g) || []).length} .icon references`);
check('openShop rows call tex() through _panelRows', src.includes('tex(d.icon)'));

// Rows still show the price and the 'have N' count
check('SPACE SEEDS row shows 5 CR price', shopBody.includes('5 CR · have'));
check('STARDUST CRYSTAL row shows 100 CR price', shopBody.includes('100 CR · have'));
check('TECH PART row shows 40 CR price', shopBody.includes('40 CR · have'));
check('COOKED FOOD row shows 40 CR price', shopBody.includes('40 CR · have'));
check('row labels keep the [1-4] key tap convention',
  shopBody.includes('[1] SPACE SEEDS') && shopBody.includes('[2] STARDUST CRYSTAL')
  && shopBody.includes('[3] TECH PART') && shopBody.includes('[4] COOKED FOOD'));

// Blurbs ride along as the sub line
check('row sub lines carry the item blurb',
  shopBody.includes("itemInfo('seeds').blurb")
  && shopBody.includes("itemInfo('stardust-crystal').blurb")
  && shopBody.includes("itemInfo('tech-part').blurb")
  && shopBody.includes("itemInfo('cooked-food').blurb"));

// The Grand Exchange sell rows expose an icon too
const geStart = src.indexOf('openGrandExchange() {') === -1
  ? src.indexOf('_geTapRows')
  : src.indexOf('openGrandExchange() {');
const geBody = src.slice(Math.max(0, src.lastIndexOf('_panelRows(\'_geTapRows\'')),
                                  src.indexOf('_pingSpot', geStart));
check('Grand Exchange sell rows carry .icon', (geBody.match(/icon:/g) || []).length >= 4,
  `found ${(geBody.match(/icon:/g) || []).length} icon defs`);

// Every icon key used exists in the catalog with a matching item.* texture key
for (const id of ['seeds', 'stardust-crystal', 'tech-part', 'cooked-food',
                  'space-wheat', 'moonfish', 'egg', 'asteroid-dust']) {
  const info = itemInfo(id);
  check(`itemInfo('${id}') icon is item.${id}`, info.icon === `item.${id}`, info.icon);
}

if (failures) {
  console.error(`\nSHOP ICONS: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nSHOP ICONS: shop + sell rows draw item icons — prices and counts intact ✓');
