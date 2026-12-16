// verify_walk_smoke_wired.mjs — SF113 gate: the walking smoke exists, plays
// with real keys only (never teleports the player or writes game state), and
// scripts/live_smoke.sh runs it and fails when it fails.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walkPath = path.join(root, 'client/_qa/walk_smoke.mjs');
check('client/_qa/walk_smoke.mjs exists', existsSync(walkPath));
const walk = existsSync(walkPath) ? readFileSync(walkPath, 'utf8') : '';
const smoke = readFileSync(path.join(root, 'scripts/live_smoke.sh'), 'utf8');

// strip comments so the rules below judge code, not prose
const code = walk.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

check('drives the game with trusted CDP key events', code.includes("'Input.dispatchKeyEvent'"));
check('never moves the player by assignment', !/playerSpr\.(x|y)\s*=[^=]/.test(code));
check('never writes credits, tutorialStep or equipped', !/\.(credits|tutorialStep|equipped)\s*=[^=]/.test(code));
check('never calls setPosition on the player', !/playerSpr\.setPosition\(/.test(code));
check('fails on runtime exceptions', code.includes("'Runtime.exceptionThrown'"));
check('walks through the ship deck door to the planters', /walkPath\(SHIP,[^\n]*1008, 672/.test(code));
check('walks on the planet with held keys', /hold\(code, 600\)/.test(code) && code.includes("'PlanetScene'"));
check('checks the game loop keeps running', code.includes('game.loop.frame'));
check('has a watchdog so the gate always ends', /WATCHDOG_MS/.test(code) && /process\.exit\(1\)/.test(code));
check('prints a WALK summary line', code.includes('===== WALK:'));

check('live_smoke.sh runs walk_smoke.mjs', smoke.includes('node client/_qa/walk_smoke.mjs'));
const runLine = smoke.split('\n').find((l) => l.includes('node client/_qa/walk_smoke.mjs')) || '';
check('live_smoke.sh captures its exit code', /wrc=\$\?/.test(runLine));
check('live_smoke.sh fails when the walk fails', /\[ \$rc -eq 0 \] && rc=\$wrc/.test(smoke) && /exit \$rc\s*$/.test(smoke.trim()));

console.log(`\nwalk smoke wired: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
