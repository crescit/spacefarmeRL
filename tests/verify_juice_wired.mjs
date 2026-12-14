// verify_juice_wired.mjs — SF101: every SUCCESS action answers with motion.
// Static checks, in the style of verify_hotbar_wired.mjs + verify_debris_wired.mjs:
//   1. Juice.js is imported into PlanetScene (puff, squash, flyToBag, popText),
//   2. each of the four tools is called from the RIGHT method — each method is
//      sliced to its closing brace and the call is asserted inside it,
//   3. the success toasts still fire (refusal paths stay quiet — no Juice on
//      a refusal branch).
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'node:fs';

const SRC = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
};

// Slice a method body: from `name(...) {` to the first `\n  }\n` (a
// two-space-indented closing brace on its own line = end of a class method).
function sliceMethod(re) {
  const m = SRC.match(re);
  if (!m) return null;
  const start = m.index;
  const end = SRC.indexOf('\n  }\n', start);
  return end > start ? SRC.slice(start, end) : null;
}

// ── 1. the feel toolkit is imported ──
check('imports puff/squash/flyToBag/popText from Juice.js',
  /import\s*\{[^}]*puff[^}]*squash[^}]*flyToBag[^}]*popText[^}]*\}\s*from\s*'\.\.\/systems\/Juice\.js'/.test(SRC));

// ── 2. till: dust puff at the tile + the player squashes ──
const till = sliceMethod(/handleTileAction\s*\(\s*ft\s*\)\s*\{/);
check('handleTileAction exists', !!till);
check('till puffs dust at the tile (puff + tile center)',
  !!till && /puff\(this,\s*s\.x \* T \+ T \/ 2,\s*s\.y \* T \+ T \/ 2/.test(till));
check('till squashes the player sprite (squash + this.playerSpr)',
  !!till && /squash\(this,\s*this\.playerSpr/.test(till));

// ── 3. water: four small teal puffs ──
check('water puffs 4 teal droplets (0x6be7d0, n: 4)',
  !!till && /puff\(this,\s*s\.x \* T \+ T \/ 2,\s*s\.y \* T \+ T \/ 2,\s*\{\s*color:\s*0x6be7d0,\s*n:\s*4\s*\}\)/.test(till));

// ── 4. plant: squash on the crop sprite ──
const plant = sliceMethod(/_plantCrop\s*\(\s*ft,\s*key\s*\)\s*\{/);
check('_plantCrop exists', !!plant);
check('plant squashes the crop sprite (squash + ft.cropSpr)',
  !!plant && /squash\(this,\s*ft\.cropSpr/.test(plant));

// ── 5. harvest: item flies to the bag + amber credit pop ──
check('harvest flies the crop item to the bag (flyToBag + tex(\'item.\' + crop))',
  !!till && /flyToBag\(this,[\s\S]{0,120}tex\('item\.' \+ s\.crop\)/.test(till));
check('harvest pops the credit total in amber (popText + sellPrice)',
  !!till && /popText\(this,[\s\S]{0,120}info\.sellPrice[\s\S]{0,40}#f7d698/.test(till));

// ── 6. ship/sell: the total answers at the player ──
const sell = sliceMethod(/sellCategory\s*\(\s*kind\s*\)\s*\{/);
check('sellCategory exists', !!sell);
check('sell success pops the total at the player (popText + playerSpr)',
  !!sell && /popText\(this,\s*this\.playerSpr\.x,\s*this\.playerSpr\.y - 40,\s*\`\+\$\{r\.credits\} CR\`/.test(sell));

const shipOne = sliceMethod(/shipCategory\s*\(\s*kind,\s*qty\s*\)\s*\{/);
check('shipCategory exists', !!shipOne);
check('ship success pops the total at the player (popText + playerSpr)',
  !!shipOne && /popText\(this,\s*this\.playerSpr\.x,\s*this\.playerSpr\.y - 40/.test(shipOne));

const shipAll = sliceMethod(/shipAllCategories\s*\(\s*\)\s*\{/);
check('shipAllCategories exists', !!shipAll);
check('ship-all success pops the load at the player (popText + playerSpr)',
  !!shipAll && /popText\(this,\s*this\.playerSpr\.x,\s*this\.playerSpr\.y - 40/.test(shipAll));

// ── 7. success toasts still speak (refusals stay quiet — no Juice there) ──
check('till success toast survives', !!till && till.includes("showToast('Tilled the cosmic soil')"));
check('water success toast survives', !!till && till.includes('Watered with stardust dew'));
check('plant success toast survives', !!plant && /Planted \$\{/.test(plant));
check('harvest success toast survives', !!till && /Harvested \$\{info\.label\}/.test(till));
check('sell success toast survives', !!sell && /Sold 1 \$\{item/.test(sell));
check('ship success toast survives', !!shipOne && shipOne.includes('Shipped — paid at dawn'));

// ── 8. refusals never call Juice: every wrong-tool / no-item branch is quiet ──
const refusalBranches = [
  /Equip the HOE to till/, /Equip the WATERING CAN to water/, /Wrong tool — empty your hands/,
  /Out of seeds/, /No \$\{kind\} to sell\./, /No \$\{kind\} to ship\./,
  /Offline — the Exchange is closed/, /Offline — the shipping bin is closed/,
];
// ── 8. refusals never call Juice: every wrong-tool / no-item branch is quiet ──
// Slice from the refusal toast to the branch's `break;` / `return;` — only the
// refusal branch itself, never the success code further down the method.
for (const re of refusalBranches) {
  const m = SRC.match(re);
  if (!m) { check(`refusal branch present: ${re}`, false); continue; }
  const stop = SRC.slice(m.index).search(/break;|return;|return\s+\{/);
  const local = SRC.slice(m.index, m.index + (stop > -1 ? stop : 0));
  check('refusal branch stays quiet (no puff/squash/flyToBag/popText)',
    local.length > 0 && !/puff\(|squash\(|flyToBag\(|popText\(/.test(local), re);
}

if (failures) {
  console.error(`\nJUICE WIRED: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nJUICE WIRED: Juice.js imported; puff/squash on till, teal spray on water, squash on plant, flyToBag+popText on harvest, popText on sell/ship — all wired ✓');
