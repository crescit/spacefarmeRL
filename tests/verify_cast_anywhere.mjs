// SF117 — fishing from any lake edge; a tool with work to do beats an NPC.
// Drives the real _castSpot / _toolWorksOn / _canTalkTo method source from
// client/scenes/PlanetScene.js on a stub scene — plain node, no npm install.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'client/scenes/PlanetScene.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};

// pull one method's source text (2-space class indent) and rebuild it as a function
function method(name) {
  const start = src.indexOf(`\n  ${name}(`);
  if (start < 0) return null;
  const end = src.indexOf('\n  }\n', start);
  const text = src.slice(start, end + 4);
  const args = text.slice(text.indexOf('(') + 1, text.indexOf(')'));
  const body = text.slice(text.indexOf('{') + 1, text.lastIndexOf('}'));
  return new Function('T', `return function (${args}) {${body}};`)(32);
}
const castSpot = method('_castSpot');
const toolWorksOn = method('_toolWorksOn');
const canTalkTo = method('_canTalkTo');
check('_castSpot exists', !!castSpot);
check('_toolWorksOn exists', !!toolWorksOn);
check('_canTalkTo exists', !!canTalkTo);
if (!castSpot || !toolWorksOn || !canTalkTo) { console.log(`\nFAIL ${fail} failed`); process.exit(1); }

// a 50x30 field of grass with a river at x 42..45 (the real lake's east arm)
const ground = Array.from({ length: 30 }, () => Array.from({ length: 50 }, (_, x) => (x >= 42 && x <= 45 ? 'water' : 'grass_a')));
const at = (tx, ty) => ({ ground, playerSpr: { x: (tx + 0.5) * 32, y: (ty + 0.5) * 32 } });

check('lake edge (41,10) → stardust', castSpot.call(at(41, 10)) === 'stardust', castSpot.call(at(41, 10)));
check('east bank (46,12) → stardust', castSpot.call(at(46, 12)) === 'stardust');
check('near the deep drop (38,21) → deep', castSpot.call(at(38, 21)) === 'deep');
check('inland (30,10) → null', castSpot.call(at(30, 10)) === null);
check('two tiles from water (40,10) → null', castSpot.call(at(40, 10)) === null);
check('the old stardust point (27,22) with no water → null', castSpot.call(at(27, 22)) === null);

// tool targets
const tw = (equipped, s) => toolWorksOn.call({ equipped }, s);
check('hoe works on empty soil', tw('hoe', { type: 'empty' }) === true);
check('hoe does nothing on a seeded tile', tw('hoe', { type: 'seeded' }) === false);
check('can works on a dry seeded tile', tw('watering', { type: 'seeded', watered: false }) === true);
check('can idle on a watered tile', tw('watering', { type: 'growing', watered: true }) === false);
check('pickaxe works on a rock', tw('pickaxe', { type: 'empty', debris: 'rock' }) === true);
check('hoe refused on a rock', tw('hoe', { type: 'empty', debris: 'rock' }) === false);
check('locked soil is never a tool target', tw('hoe', { type: 'empty', locked: true }) === false);

// talk rule
const me = { x: 10.5 * 32, y: 10.5 * 32 };
const talk = (equipped, bx, by, facing) => canTalkTo.call({ equipped }, { x: bx * 32, y: by * 32 }, me.x / 32, me.y / 32, facing);
check('empty hands talk to a nearby NPC', talk('', 11.9, 10.5, [0, 1]) === true);
check('with a tool, an NPC behind you is ignored', talk('hoe', 10.5, 9.7, [0, 1]) === false);
check('with a tool, facing an NPC 1 tile away talks', talk('hoe', 10.5, 11.4, [0, 1]) === true);
check('with a tool, an NPC 1.4 tiles ahead is too far', talk('hoe', 10.5, 11.9, [0, 1]) === false);

// static wiring
const outside = src.replace(/\n  _castSpot\(\) \{[\s\S]*?\n  \}\n/, '');
check('no hard-coded Math.hypot(px - 27 remains', !/Math\.hypot\(px - 27/.test(outside));
check('no Math.hypot(px - 38 outside _castSpot', !/Math\.hypot\(px - 38/.test(outside));
check('fish() uses _castSpot', /fish\(\) \{[\s\S]{0,700}this\._castSpot\(\)/.test(src));
check('_useEquippedTool uses _castSpot', /_useEquippedTool\(\) \{[\s\S]{0,400}this\._castSpot\(\)/.test(src));
check('cast hint uses _castSpot', /_updateFishHint\(\) \{[\s\S]{0,200}this\._castSpot\(\)/.test(src));
check('no-water toast names a direction', /_noWaterToast\(\)/.test(src) && /the lake is \$\{/.test(src));
const res = src.slice(src.indexOf('\n  _resolveInteractTarget('), src.indexOf('\n  _roomPointLabel('));
check('tool tile target resolves before NPCs', res.indexOf('_toolWorksOn') > 0 && res.indexOf('_toolWorksOn') < res.indexOf('npcBrains'));
check('NPC talk gated by _canTalkTo', /npcHit\.d < 1\.6 && this\._canTalkTo\(/.test(res));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
