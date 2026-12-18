// SF122 — planet bodies: the farm fence blocks along every drawn segment (bottom
// AND right) except its gates, buildings stand on their footprint and sort by its
// bottom row, and walking NPCs keep off the player's tile + its 4 neighbours.
// MapData is plain ESM (no Phaser) so its blocks grid is imported directly; the
// scene parts are static + stub checks. Plain node, no npm install.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'client/scenes/PlanetScene.js'), 'utf8');
const M = await import(pathToFileURL(join(root, 'client/systems/MapData.js')).href);

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};

const { FARM, blocks, farmFence } = M;
check('farmFence() exported', typeof farmFence === 'function');
const fence = farmFence();
// a stub isBlocked over the real grid (the scene's own isBlocked reads the same array)
const isBlocked = (tx, ty) => tx < 0 || ty < 0 || tx >= M.MAP_W || ty >= M.MAP_H || blocks[ty][tx];
const southGate = fence.gates.south.map((g) => g.x), eastGate = fence.gates.east.map((g) => g.y);
check('the south edge has a gate', southGate.length >= 1, JSON.stringify(southGate));
check('the east edge has a gate', eastGate.length >= 1, JSON.stringify(eastGate));

const bottomSolid = [], bottomOpen = [];
for (let x = FARM.x0; x <= FARM.x1; x++) (southGate.includes(x) ? bottomOpen : bottomSolid).push([x, isBlocked(x, FARM.y1)]);
check('bottom fence blocks every non-gate tile', bottomSolid.every(([, b]) => b), JSON.stringify(bottomSolid.filter(([, b]) => !b)));
check('bottom gate tiles are open', bottomOpen.every(([, b]) => !b), JSON.stringify(bottomOpen));
const rightSolid = [], rightOpen = [];
for (let y = FARM.y0; y <= FARM.y1; y++) (eastGate.includes(y) ? rightOpen : rightSolid).push([y, isBlocked(FARM.x1, y)]);
check('right fence blocks every non-gate tile', rightSolid.every(([, b]) => b), JSON.stringify(rightSolid.filter(([, b]) => !b)));
check('right gate tiles are open', rightOpen.every(([, b]) => !b), JSON.stringify(rightOpen));
let westTop = true;
for (let y = FARM.y0; y <= FARM.y1; y++) westTop = westTop && isBlocked(FARM.x0, y);
for (let x = FARM.x0; x <= FARM.x1; x++) westTop = westTop && isBlocked(x, FARM.y0);
check('west and north fence edges block too', westTop);

// walking north from below the bottom fence (not at the gate) stops at it: a
// straight column scan from row y1+3 up hits a blocked tile at y1
const col = FARM.x0 + 2;
let stop = null;
for (let y = FARM.y1 + 3; y >= FARM.y0; y--) if (isBlocked(col, y)) { stop = y; break; }
check(`holding W up column ${col} stops at the bottom fence row ${FARM.y1}`, stop === FARM.y1, String(stop));
// and through the gate you get in
const gx = southGate[Math.floor(southGate.length / 2)];
check('the south gate lets you walk into the field', !isBlocked(gx, FARM.y1) && !isBlocked(gx, FARM.y1 - 1));
check('the right gate opens onto the road', !isBlocked(FARM.x1 + 1, eastGate[0]) && !isBlocked(FARM.x1 - 1, eastGate[0]));
check('the retired row-16 laser line no longer blocks the lake shore', !isBlocked(30, 16) && !isBlocked(36, 16));
check('fenceSpans() draws no laser line', M.fenceSpans().length === 0);
const walk = M.verifyWalkability();
check('every NPC home, door, the mine and the deep drop stay reachable', walk.ok, JSON.stringify(walk.unreachable));

// the drawn fence matches: the scene breaks the run at both gates
check('scene breaks the south run at the gate (no beam across it)',
  /edgeY === sby1 && x === southSlot\) \{ layFenceRun\(run\); run = \[\]; continue; \}/.test(src));
check('scene breaks the east run at the gate (no beam across it)',
  /edgeX === sbx1 && \(y === gateSlot \|\| y === gateSlot \+ 1\)\) \{ layFenceRun\(run\); run = \[\]; continue; \}/.test(src));

check('gate tiles are painted so the opening is visible',
  /this\.farmGateMarks = this\.add\.graphics\(\)/.test(src) && /const fg = farmFence\(\)\.gates;/.test(src));

// buildings stand on their footprint, sorted by its bottom row
check('building art anchored bottom-centre on the footprint',
  /this\.add\.image\(\(b\.x \+ b\.w \/ 2\) \* T, \(b\.y \+ b\.h\) \* T, bldKey\)\.setOrigin\(0\.5, 1\)/.test(src));
check('building depth = footprint bottom row + 0.5', /img\.setDepth\(b\.y \+ b\.h - 1 \+ 0\.5\)/.test(src));
for (const b of M.BUILDINGS) {
  const bldDepth = b.y + b.h - 1 + 0.5, southPlayer = (b.y + b.h) + 1, besideUpper = (b.y + 1) + 1;
  check(`${b.key}: a player south of it draws in front, one beside its upper rows behind`, southPlayer > bldDepth && besideUpper < bldDepth);
}

// NPCs keep off the player: drive the real _npcPlayerZone on a stub
const zSrc = src.match(/\n  _npcPlayerZone\(px_, py_\) \{([\s\S]*?)\n  \}\n/);
check('_npcPlayerZone exists', !!zSrc);
if (zSrc) {
  const zone = new Function('T', `return function (px_, py_) {${zSrc[1]}};`)(32);
  const sc = { playerSpr: { x: 10 * 32 + 16, y: 10 * 32 + 16 } };
  const at = (tx, ty) => zone.call(sc, tx * 32 + 16, ty * 32 + 16);
  check('player tile is off-limits', at(10, 10));
  check('the 4 neighbours are off-limits', at(9, 10) && at(11, 10) && at(10, 9) && at(10, 11));
  check('diagonals and 2 tiles away are free', !at(11, 11) && !at(12, 10) && !at(10, 8));
}
const walkStep = src.slice(src.indexOf('// ── walk ──'), src.indexOf('// soft separation'));
check('walking NPCs sidestep or wait outside the player zone',
  /this\._npcPlayerZone\(b\.x, b\.y\) && !this\._npcPlayerZone\(ox, oy\)/.test(walkStep) && /else \{ b\.x = ox; b\.y = oy; \}/.test(walkStep));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
