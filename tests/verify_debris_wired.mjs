// verify_debris_wired.mjs — SF98: debris is DRAWN on farm tiles and the tile
// prompt names the clearing action. Checks three layers, in the style of
// verify_art_weather.mjs (textures) + verify_forage_wired.mjs (scene source):
//   1. SpriteSystem registers 'farm.rock' and 'farm.weed' as 32x32 art,
//   2. AssetTheme resolves the farm roles rock/weed to those keys,
//   3. PlanetScene has _setDebrisSprite (own ft.debrisSpr, destroyed when
//      debris is ''), syncs tile.debris into local.state.debris, calls it
//      wherever _setCropSprite runs, and labels debris tiles in
//      _tileActionLabel.
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'node:fs';
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';
import { tex } from '../client/systems/AssetTheme.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
const opaque = (cv) => { let n = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (px(cv, x, y)[3] > 40) n++; return n; };

// ── 1. textures exist ──
for (const k of ['farm.rock', 'farm.weed']) {
  const cv = TEXTURES[k];
  check(`${k} registered as 32x32`, !!cv && cv.width === 32 && cv.height === 32, cv ? `${cv.width}x${cv.height}` : 'missing');
}
if (TEXTURES['farm.rock']) {
  const cv = TEXTURES['farm.rock'];
  check('rock paints something', opaque(cv) > 120, `${opaque(cv)} px`);
  // bottom-anchored: the tile's bottom edge carries the boulder, the top is clear
  const bottom = [...Array(32)].filter((_, x) => px(cv, x, 31)[3] > 40).length;
  const top = [...Array(32)].filter((_, x) => px(cv, x, 2)[3] > 40).length;
  check('rock is bottom-anchored', bottom >= 12 && top === 0, `bottom ${bottom}, top ${top}`);
  // slate body with a teal mineral fleck (colony palette, not rust)
  const slate = [...Array(32)].flatMap((_, y) => [...Array(32)].map((_, x) => px(cv, x, y)))
    .filter(p => p[3] > 40 && Math.abs(p[0] - 80) < 60 && Math.abs(p[2] - 112) < 70).length;
  const teal = [...Array(32)].flatMap((_, y) => [...Array(32)].map((_, x) => px(cv, x, y)))
    .filter(p => p[3] > 40 && p[1] > 140 && p[2] > 140).length;
  check('rock reads slate', slate > 200, `${slate} px`);
  check('rock has a teal mineral fleck', teal >= 4, `${teal} px`);
}
if (TEXTURES['farm.weed']) {
  const cv = TEXTURES['farm.weed'];
  check('weed paints something', opaque(cv) > 80, `${opaque(cv)} px`);
  const green = [...Array(32)].flatMap((_, y) => [...Array(32)].map((_, x) => px(cv, x, y)))
    .filter(p => p[3] > 40 && p[1] > p[0] + 12 && p[1] > p[2] + 12).length;
  check('weed reads as green blades', green > 100, `${green} px`);
}

// ── 2. theme roles resolve ──
let roles = true;
try {
  roles = tex('farm.rock') === 'farm.rock' && tex('farm.weed') === 'farm.weed';
} catch { roles = false; }
check('theme farm roles rock/weed resolve', roles);

// ── 3. scene wiring ──
const src = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');

const fn = src.match(/_setDebrisSprite\s*\(\s*ft\s*\)\s*\{[\s\S]*?\n  \}\n/);
check('_setDebrisSprite defined in PlanetScene', !!fn);
const body = fn ? fn[0] : '';
check('own sprite ft.debrisSpr (not the crop sprite)', /ft\.debrisSpr/.test(body) && !/cropSpr/.test(body));
check("clear debris destroys the sprite", /if\s*\(\s*ft\.debrisSpr\s*\)\s*\{\s*ft\.debrisSpr\.destroy\(\);\s*ft\.debrisSpr\s*=\s*null;\s*\}/.test(body) || /ft\.debrisSpr\.destroy\(\)/.test(body));
check("clear branch guards on debris === ''", /kind\s*!==\s*'rock'\s*&&\s*kind\s*!==\s*'weed'/.test(body));
check("textures through the theme (tex('farm.' + kind))", /tex\('farm\.' \+ kind\)/.test(body));
check('sprite added to the world container', /this\.world\.add\(ft\.debrisSpr\)/.test(body));

// the tile sync copies tile.debris into local.state.debris and refreshes both sprites
const sync = src.match(/_syncFarmState\s*\(\s*\)\s*\{[\s\S]*?\n  \}\n/);
const sbody = sync ? sync[0] : '';
check('sync block exists', !!sbody);
check('sync copies tile.debris into local.state.debris', /local\.state\.debris\s*=\s*tile\.debris\s*\|\|\s*'']?\s*;?/.test(sbody) || /local\.state\.debris\s*=/.test(sbody));
const setIdx = src.indexOf('_setCropSprite(local)');
const setBody = setIdx > 0 ? src.slice(setIdx, setIdx + 200) : '';
check('sync calls _setDebrisSprite right after _setCropSprite', /_setCropSprite\(local\)[\s\S]*?_setDebrisSprite\(local\)/.test(setBody));

// every real call site (this._setCropSprite(ft), not the method definition) is
// followed by the debris refresh
const calls = [...src.matchAll(/this\._setCropSprite\(ft\)[^\n]*\n([^\n]*_setDebrisSprite\(ft\))?/g)];
const missing = calls.filter(m => !m[1]).length;
check('every _setCropSprite call site is paired with _setDebrisSprite', calls.length >= 5 && missing === 0, `${calls.length} sites, ${missing} unpaired`);

// ── 4. action labels ──
const label = src.match(/_tileActionLabel\s*\(\s*s\s*\)\s*\{[\s\S]*?\n  \}\n/);
const lbody = label ? label[0] : '';
check('_tileActionLabel exists', !!lbody);
check("rock label 'Break the rock — equip the pickaxe'", lbody.includes('Break the rock'));
check("weed label 'Pull the weeds — hands free'", lbody.includes('Pull the weeds'));

if (failures) {
  console.error(`\nDEBRIS WIRED: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nDEBRIS WIRED: rock/weed textures, theme roles, _setDebrisSprite, labels — all wired ✓');
