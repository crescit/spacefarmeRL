// SF110 — the Mines on screen: the pickaxe at the vein's mouth offers 'Enter the
// mines' (send 'descend', then the 'mine' room); the room draws rocks from the
// server's mineRocks; rock / ladder / exit points route through _roomAction;
// a FLOOR n plate sits top-left and the floor redraws on state sync.
// Static checks over client/scenes/PlanetScene.js — plain node, no npm install.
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
const body = (header) => {
  const i = src.indexOf(`\n  ${header}`);
  if (i < 0) return '';
  return src.slice(i, src.indexOf('\n  }\n', i) + 4);
};

// entrance
const res = body('_resolveInteractTarget() {');
check("pickaxe at the vein's mouth offers 'Enter the mines'",
  /equipped === 'pickaxe'\) \{[\s\S]{0,300}label: 'Enter the mines'[\s\S]{0,80}this\.enterMines\(\)/.test(res));
check('the same press from the tool path enters the mines',
  /if \(e === 'pickaxe'\) \{\s*if \(Math\.hypot\(px - this\.mineX, py - this\.mineY\) <= 1\.6\) \{ this\.enterMines\(\); return true; \}/.test(src));
const enter = body('enterMines() {');
check("enterMines sends 'descend' then opens the 'mine' room",
  /net\.request\('descend'/.test(enter) && enter.indexOf("enterInterior('mine')") > enter.indexOf("request('descend'"));

// room kind
const deco = body('_decorateRoom(kind, room, stage) {');
check("'mine' is a room kind with a dark slate shell", /if \(kind === 'mine'\) \{[\s\S]{0,400}0x3a3f4a/.test(deco));
check("FLOOR plate drawn top-left", /room\.floorText = this\.add\.text\(cx - W \/ 2 \+ 14, cy - H \/ 2 \+ 12, 'FLOOR 1'/.test(deco));

// actions
const ra = body('_roomAction(action) {');
check("rock points route to a 'mine' request with {rock}", /action\.startsWith\('rock:'\)\) \{ this\._breakMineRock\(action\.slice\(5\)\)/.test(ra)
  && /net\.request\('mine', \{ rock: key \}\)/.test(body('_breakMineRock(key) {')));
check("the revealed ladder routes to 'descend'", /case 'descend': this\._descendMines\(\)/.test(ra) && /net\.request\('descend'/.test(body('_descendMines() {')));
check("the exit ascends, then leaves", /if \(this\.intKind === 'mine'\) \{ this\._ascendMines\(\); break; \}/.test(ra)
  && /net\.request\('ascend', \{\}\)\.then\(leave, leave\)/.test(body('_ascendMines() {')));
check('leaving the mines lands at the vein mouth', /this\.intKind === 'mine' \? \{ x: this\.mineX, y: this\.mineY \+ 1 \}/.test(src));

// rendering
const rr = body('_renderMineRocks(force) {');
check('rocks render from the server mineRocks map', /ps\.mineRocks\.forEach/.test(rr) && /for \(const \[key, kind\] of Object\.entries\(rocks\)\)/.test(rr));
check('ore rocks show the item icon on a dark rock', /tex\(`item\.\$\{ore\}`\)/.test(rr) && /0x2a2e36/.test(rr));
check('stone is a plain grey rock', /ore \? 0x2a2e36 : 0x8a8f98/.test(rr));
check('a revealed ladder draws a ladder glyph and a descend point', /kind === 'ladder'/.test(rr) && /action: 'descend'/.test(rr));
check('FLOOR n label follows the server floor', /room\.floorText\.setText\(`FLOOR \$\{floor\}`\)/.test(rr));
check('the floor redraws on state sync while inside', /if \(this\.inInterior && this\.intKind === 'mine'\) this\._renderMineRocks\(\);/.test(src));
check('break flash respects reduced motion', /if \(!reducedMotion\(\) && this\.intStage\)/.test(body('_breakMineRock(key) {')));
check('world tool hints hide on the way into a room', /for \(const h of \[this\.mineHint, this\.fishHint\]\) if \(h\) h\.setVisible\(false\);/.test(src));
check('nearest interior point wins', /_nearestRoomPoint\(\)/.test(res));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
