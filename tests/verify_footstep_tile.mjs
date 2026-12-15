// verify_footstep_tile.mjs — SF113 gate: the footstep surface lookup in
// PlanetScene.update() only indexes this.ground with names declared earlier in
// update(). SF102 shipped `this.ground[groundY][groundX]` with neither name
// defined; the ReferenceError on the first step stopped Phaser's frame loop
// and froze the game, while every static gate stayed green.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'client/scenes/PlanetScene.js'), 'utf8');

// update(time, delta) { ... } — slice to the next top-level method.
const start = src.search(/\n  update\(time,?\s*\w*\)\s*\{/);
check('PlanetScene has update()', start >= 0);
const rest = src.slice(start + 1);
const end = rest.search(/\n  [A-Za-z_]\w*\([^)]*\)\s*\{/);
const body = end > 0 ? rest.slice(0, end) : rest;

const uses = [...body.matchAll(/this\.ground\[\s*([A-Za-z_]\w*)\s*\](?:\s*\[\s*([A-Za-z_]\w*)\s*\])?/g)];
check('update() reads the ground grid for footsteps', uses.length > 0);
for (const u of uses) {
  const before = body.slice(0, u.index);
  for (const name of [u[1], u[2]].filter(Boolean)) {
    const declared = new RegExp(`\\b(const|let|var)\\s+${name}\\b`).test(before)
      || new RegExp(`\\b(const|let|var)\\s+\\w+\\s*=[^;\\n]*,\\s*${name}\\s*=`).test(before);
    check(`'${name}' is declared before this.ground[...] in update()`, declared);
  }
}
check('footstep lookup guards a missing row', /this\.ground\s*&&\s*this\.ground\[/.test(body));

console.log(`\nfootstep tile lookup: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
