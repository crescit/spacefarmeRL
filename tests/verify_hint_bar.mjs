// verify_hint_bar.mjs — SF104: THE HINT STRIP TELLS THE TRUTH.
// The bottom strip is the only "manual" most players ever read, so every key
// it names must do exactly that. `I` opens the inventory PACK (the backpack
// grid) — it has never been the shop since the pack landed; the shop lives in
// the Colony Hub under M. Each screen context gets a shorter, relevant line.
import { CONTROLS_HINT_TEXT, hintFor } from '../client/systems/TouchControls.js';
import { readFileSync } from 'node:fs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. The default strip names the pack, not the shop.
check('default hint has "I Pack"', /I Pack/.test(CONTROLS_HINT_TEXT), CONTROLS_HINT_TEXT);
check('default hint does NOT say "I: Shop"', !/I:\s*Shop/.test(CONTROLS_HINT_TEXT));
check('default hint keeps the spine (WASD / SPACE / hotbar / M / U / ESC)',
  /WASD/.test(CONTROLS_HINT_TEXT) && /SPACE/.test(CONTROLS_HINT_TEXT) &&
  /1-0 Hotbar/.test(CONTROLS_HINT_TEXT) && /M Menu/.test(CONTROLS_HINT_TEXT) &&
  /U Upgrades/.test(CONTROLS_HINT_TEXT) && /ESC Close/.test(CONTROLS_HINT_TEXT));

// 2. Every context line is its own shorter string — no context echoes the
//    default back verbatim, and no two contexts share a line.
const contexts = ['farm', 'panel', 'dialogue', 'anything-else'];
const lines = contexts.map((c) => hintFor(c));
check('hintFor(default context) returns CONTROLS_HINT_TEXT', hintFor() === CONTROLS_HINT_TEXT);
check('farm hint adds "Wheel Switch tool"', /Wheel Switch tool/.test(lines[0]), lines[0]);
check('panel hint is shorter and says "1-4 Pick"',
  lines[1] !== CONTROLS_HINT_TEXT && lines[1].length < CONTROLS_HINT_TEXT.length &&
  /1-4 Pick/.test(lines[1]), lines[1]);
check('dialogue hint says "SPACE Next"',
  lines[2] !== CONTROLS_HINT_TEXT && lines[2].length < CONTROLS_HINT_TEXT.length &&
  /SPACE Next/.test(lines[2]), lines[2]);
check('every context line is distinct',
  new Set(lines).size === lines.length, lines.join(' | '));
check('unknown context falls back to the default', lines[3] === CONTROLS_HINT_TEXT);

// 3. The strip is single-sourced: the exact default string appears once across
//    the client sources that render it (TouchControls defines it; index.html
//    and the scenes only consume the export).
const sources = [
  readFileSync('client/systems/TouchControls.js', 'utf8'),
  readFileSync('index.html', 'utf8'),
  readFileSync('client/scenes/PlanetScene.js', 'utf8'),
  readFileSync('client/scenes/SpaceshipScene.js', 'utf8'),
];
const total = sources.reduce((n, s) => n + s.split(CONTROLS_HINT_TEXT).length - 1, 0);
check('hint string appears exactly once across client sources', total === 1, `hits=${total}`);
check('old "I: Shop" wording is gone from the codebase',
  sources.every((s) => !/I:\s*Shop/.test(s)));

// 4. The strip is filled from the export, never hand-typed in a scene.
check('TouchControls still routes the strip through CONTROLS_HINT_TEXT',
  /info\.textContent = CONTROLS_HINT_TEXT/.test(sources[0]));
check('scenes consume hintFor / the export, not a literal shop line',
  !/I:\s*Shop/.test(sources[2]) && !/I:\s*Shop/.test(sources[3]));

if (failures) {
  console.error(`\nHINT BAR: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nHINT BAR: the strip tells the truth — I opens the Pack, every screen gets its own line ✓');
