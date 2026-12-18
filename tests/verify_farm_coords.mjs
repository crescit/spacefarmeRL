#!/usr/bin/env node
// verify_farm_coords.mjs — SF114: THE FARM SPEAKS ONE LANGUAGE.
// The planet map lays out a 17x12 soil field in map coordinates; the server
// owns an 8x8 plot at x,y 0-7. shared/farmGrid.js is the one bridge, so a hoe
// swing at map (mx,my) names the SAME server square the farm room holds, and
// every server tile reads back onto the map tile that drew it.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '..');
const require2 = createRequire(import.meta.url);

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) { passed++; console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};

// ── 1. The bridge module loads and states its contract ──
const farmGrid = require2(path.join(root, 'shared/farmGrid.js'));
check('shared/farmGrid.js loads as CommonJS/UMD', typeof farmGrid.toServer === 'function' && typeof farmGrid.toMap === 'function');
check('FARM_SIZE is 8 (the server grid)', farmGrid.FARM_SIZE === 8, String(farmGrid.FARM_SIZE));
// the plot moved off the barn (map 4-7, 4-7) and inside the solid farm fence (SF122)
check('FARM_ORIGIN is {x:8,y:7} (map tile of server tile 0,0)',
  farmGrid.FARM_ORIGIN && farmGrid.FARM_ORIGIN.x === 8 && farmGrid.FARM_ORIGIN.y === 7,
  JSON.stringify(farmGrid.FARM_ORIGIN));

// ── 2. Round trip: all 64 server tiles map out and back unchanged ──
let rtBad = 0, ids = 0;
for (let sy = 0; sy < farmGrid.FARM_SIZE; sy++) {
  for (let sx = 0; sx < farmGrid.FARM_SIZE; sx++) {
    const m = farmGrid.toMap(sx, sy);
    if (m.x !== sx + 8 || m.y !== sy + 7) rtBad++;
    const s = farmGrid.toServer(m.x, m.y);
    if (!s || s.x !== sx || s.y !== sy) rtBad++;
    ids++;
  }
}
check('toMap/toServer round-trip for all 64 tiles', rtBad === 0, `${ids} tiles, ${rtBad} mismatches`);
check('server tile 0,0 ↔ map tile 8,7',
  (() => { const m = farmGrid.toMap(0, 0); const s = farmGrid.toServer(8, 7); return m.x === 8 && m.y === 7 && s.x === 0 && s.y === 0; })());
check('server tile 7,7 ↔ map tile 15,14',
  (() => { const m = farmGrid.toMap(7, 7); const s = farmGrid.toServer(15, 14); return m.x === 15 && m.y === 14 && s.x === 7 && s.y === 7; })());

// ── 3. Outside the plot → null (locked soil, forest, lake are unnameable) ──
const outside = [
  [7, 7], [8, 6], [16, 7], [8, 15],   // one step past each edge of the plot
  [4, 4], [5, 5],                     // under the barn: no longer part of the plot
  [0, 0], [20, 8], [27, 22],          // far soil, deep field, lake shore
  [-1, 4], [4, -1], [64, 48],         // out of the map entirely
];
const outsideBad = outside.filter(([x, y]) => farmGrid.toServer(x, y) !== null);
check('toServer returns null outside the 8x8 plot', outsideBad.length === 0,
  outsideBad.length ? `map tiles still resolving: ${JSON.stringify(outsideBad)}` : `${outside.length} probes → null`);
const edgeInside = [[8, 7], [15, 7], [8, 14], [15, 14]];
check('the plot edges still resolve', edgeInside.every(([x, y]) => farmGrid.toServer(x, y) !== null));

// ── 4. Every farm send in PlanetScene goes through the bridge ──
const scene = readFileSync(path.join(root, 'client/scenes/PlanetScene.js'), 'utf8');
const SEND_ACTIONS = ['till', 'plant', 'water', 'harvest'];
const sendRe = /\.send\(\s*'(till|plant|water|harvest)'/g;
let rawSends = 0, convertedSends = 0, sendMatches = [];
let m;
while ((m = sendRe.exec(scene)) !== null) {
  sendMatches.push(m);
  rawSends++;
  // the tile arguments must come from toServerTile (a srv var or an inline call)
  const tail = scene.slice(m.index, scene.indexOf('});', m.index) + 3);
  if (/tileX:\s*srv\w*\.x/.test(tail) && /tileY:\s*srv\w*\.y/.test(tail)) convertedSends++;
  else if (/toServerTile\(/.test(tail)) convertedSends++;
}
check(`every farm send names ${SEND_ACTIONS.join('/')} uses server coords`, rawSends > 0 && rawSends === convertedSends,
  `${rawSends} sends, ${convertedSends} converted`);
check('no farm send still passes raw map coords',
  !/\.send\(\s*'(till|plant|water|harvest)'\s*,\s*\{[^}]*tileX:\s*s\.x/.test(scene));
check('the tile action and the crop picker both resolve their tile through toServerTile',
  (scene.match(/const srv = toServerTile\(s\.x, s\.y\)/g) || []).length >= 2);

// ── 5. _syncFarmState reads server tiles back through toMap ──
const syncIdx = scene.indexOf('_syncFarmState()');
check('_syncFarmState exists', syncIdx > 0);
const syncBody = scene.slice(syncIdx, scene.indexOf('\n  // ── SF30', syncIdx) > 0 ? scene.indexOf('\n  // ── SF30', syncIdx) : syncIdx + 3000);
check('_syncFarmState maps server tiles with toMapTile', /toMapTile\(\s*tile\.x\s*,\s*tile\.y\s*\)/.test(syncBody));
check('_syncFarmState no longer matches raw server x,y',
  !/this\.farmTiles\.find\(t => t\.x === tile\.x/.test(syncBody));

// ── 6. Locked soil outside the plot ──
check("locked tiles read 'Locked — expand the farm'", scene.includes("'Locked — expand the farm'"));
check("handleTileAction refuses a locked tile before touching state",
  /handleTileAction\(ft\) \{\s*const s = ft\.state;\s*(\/\/[^\n]*\s*)*if \(s\.locked\) \{ this\.showToast\('Locked — expand the farm'\); return; \}/.test(scene));
check('debris is cleared through the bridge too (_clearDebris)',
  /_clearDebris\(s, srv\) \{[\s\S]*?net\.send\(rock \? 'mine' : 'harvest', \{ tileX: srv\.x, tileY: srv\.y \}\)/.test(scene));
check("tilled labels never optimistic-lock soil",
  !/_tileActionLabel\(s\) \{\s*\n\s*if \(s\.type === 'empty'\) return 'Locked/.test(scene));

// ── 7. The plot outline draws the real 8x8 plot (teal, colony palette) ──
check('a faint teal plot outline marks the real plot', /plotOutline/.test(scene) && /0x39c5bb/.test(scene.slice(scene.indexOf('plotOutline') - 200, scene.indexOf('plotOutline') + 400)));
check('the outline derives from farmGrid (no hardcoded 4/11 tile literals in it)',
  /toMapTile\(0, 0\)/.test(scene) && /toMapTile\(_farmSize - 1, _farmSize - 1\)/.test(scene));

// ── 8. index.html loads the UMD global before the game module ──
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
check('index.html loads shared/farmGrid.js as a plain script',
  /<script src="shared\/farmGrid\.js"><\/script>/.test(html));
check('farmGrid loads before the game module',
  html.indexOf('shared/farmGrid.js') < html.indexOf('client/game.js'));

// ── 9. The scene reads the UMD global first (browser path) ──
check('PlanetScene reads window.SpaceFarmerFarmGrid', /globalThis\.SpaceFarmerFarmGrid/.test(scene));

if (failed) {
  console.error(`\nFARM COORDS: ${failed} check(s) failed`);
  process.exit(1);
}
console.log(`\nFARM COORDS: ${passed} checks — the field and the farm speak one language ✓`);
