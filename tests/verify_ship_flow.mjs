// SF120 — ship tutorial flow: the checklist ticks 'Plant, water, harvest' only on
// the first HARVEST, one DESCEND_CR gate drives tracker + airlock + dialogue,
// and 1-5 / I work on the ship. Drives the real method source from
// client/scenes/SpaceshipScene.js on a stub scene — plain node, no npm install.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'client/scenes/SpaceshipScene.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};

const constOf = (name) => { const m = src.match(new RegExp(`^const ${name} = (.+);`, 'm')); return m ? eval(m[1]) : undefined; };
const DESCEND_CR = constOf('DESCEND_CR');
const SHIP_KEY_TOOLS = constOf('SHIP_KEY_TOOLS');
check('DESCEND_CR is 300', DESCEND_CR === 300, String(DESCEND_CR));
check('ship key map is hands/hoe/can/pickaxe/rod', JSON.stringify(SHIP_KEY_TOOLS) === JSON.stringify(['', 'hoe', 'watering', 'pickaxe', 'rod']));

let justDown = new Set();
const Phaser = { Input: { Keyboard: { JustDown: (k) => justDown.has(k) } } };
function method(name) {
  const start = src.indexOf(`\n  ${name}(`);
  if (start < 0) return null;
  const end = src.indexOf('\n  }\n', start);
  const text = src.slice(start, end + 4);
  const args = text.slice(text.indexOf('(') + 1, text.indexOf(')'));
  const body = text.slice(text.indexOf('{') + 1, text.lastIndexOf('}'));
  return new Function('Phaser', 'SHIP_KEY_TOOLS', 'SHIP_WATER_COST', 'SHIP_TAP', 'DESCEND_CR',
    `return function (${args}) {${body}};`)(Phaser, SHIP_KEY_TOOLS, 20, { x: 34, y: 21 }, DESCEND_CR);
}
const handlePlanter = method('handlePlanter'), handleHarvest = method('handleHarvest');
const hotbarKeys = method('_hotbarKeys');
check('handlePlanter / handleHarvest / _hotbarKeys found', !!(handlePlanter && handleHarvest && hotbarKeys));
if (!handlePlanter || !handleHarvest || !hotbarKeys) { console.log(`\nFAIL ${fail} failed`); process.exit(1); }

const objectives = [];
const ship = {
  checks: { wake: true, equip: true, power: true, plant: false, sleep: false, descend: false },
  equipped: 'hoe', waterLevel: 100, credits: 120, cropsPlanted: 0, cropsHarvested: 0,
  objective: { id: 'plant' }, bridgeConsole: { x: 40, y: 4 },
  _cueText() {}, _swingTool() {}, showToast() {}, _refreshTracker() {},
  setObjective(id) { this.objective = { id }; objectives.push(id); },
};
ship.handleHarvest = handleHarvest;
const p = { x: 30, y: 22, state: 'empty', crop: '', growth: 0, watered: false };
handlePlanter.call(ship, p);                 // till
handlePlanter.call(ship, p);                 // plant
ship.equipped = 'watering';
handlePlanter.call(ship, p);                 // water
check('watering moves the planter to growing', p.state === 'growing');
check("watering does NOT tick 'Plant, water, harvest'", ship.checks.plant === false);
check('after watering the objective is sleep', ship.objective.id === 'sleep', JSON.stringify(objectives));
p.growth = 3; p.state = 'mature';
ship.equipped = 'hoe';
handlePlanter.call(ship, p);
check('harvest refused with a tool in hand', ship.checks.plant === false && p.state === 'mature');
ship.equipped = '';
handlePlanter.call(ship, p);
check("first HARVEST ticks 'Plant, water, harvest'", ship.checks.plant === true);
check('harvest pays 50 cr', ship.credits === 170, String(ship.credits));

// 1-5 equip directly
const keys = ['k1', 'k2', 'k3', 'k4', 'k5'];
const eq = [];
const kb = { oneKey: 'k1', twoKey: 'k2', threeKey: 'k3', fourKey: 'k4', fiveKey: 'k5', equipped: '', equipTool(t) { this.equipped = t; eq.push(t); } };
keys.forEach((k, i) => { justDown = new Set([k]); hotbarKeys.call(kb); check(`key ${i + 1} equips ${SHIP_KEY_TOOLS[i] || 'hands'}`, kb.equipped === SHIP_KEY_TOOLS[i]); });

// static: one gate everywhere, keys wired in update(), practice day
check('no literal 500 cr gate left', !/\b500 cr\b|credits >= 500|\/ 500\b|500 \*/.test(src));
check('airlock checks DESCEND_CR', /if \(this\.credits >= DESCEND_CR\) \{\s*this\.checks\.descend = true;/.test(src));
check('airlock refusal quotes DESCEND_CR', /Need \$\{DESCEND_CR\} cr to descend/.test(src));
check('tracker line quotes DESCEND_CR', /line\('fuel', `Reach \$\{DESCEND_CR\} cr & descend`\)/.test(src));
check('fuel bar fills against DESCEND_CR', /this\.credits \/ DESCEND_CR/.test(src));
check('greenhouse dialogue quotes DESCEND_CR', /Earn \$\{DESCEND_CR\} credits total/.test(src));
check('airlock POI badge quotes DESCEND_CR', /sub: `\$\{DESCEND_CR\} cr → descend`/.test(src));
const upd = src.slice(src.indexOf('\n  update(time, delta) {'), src.indexOf('\n  handleInteract() {'));
check('update() opens the backpack on I', /JustDown\(this\.iKey\)\) \{ this\.openBackpack\(\)/.test(upd));
check('update() runs the 1-5 hotbar keys', /this\._hotbarKeys\(\)/.test(upd));
check("stats strip says 'Practice day N'", /📅 Practice day \$\{this\.dayCount\}/.test(src));
check('no MENU → BACKPACK detours left in ship coaching', !/MENU \(M\) → BACKPACK|\(MENU → BACKPACK\)/.test(src));
check("cryo line no longer asks for what you just did", !/Now approach the cryo-pod console and press SPACE/.test(src));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
