// SF108 — the fishing minigame is WIRED to the screen: the panel opens beside
// the player, the model steps every frame while it is up, ESC/panels close it,
// and reduced motion skips the whole thing (keeping today's toast).
// Static checks over client/scenes/PlanetScene.js — plain node, no npm install.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'client/scenes/PlanetScene.js'), 'utf8');
const fgSrc = readFileSync(join(root, 'client/systems/FishingGame.js'), 'utf8');

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}`); }
};

// 1 — FishingGame is imported (createFishing + step + difficultyFor all used)
check('FishingGame imported',
  /import \{[^}]*createFishing[^}]*\} from ['"]\.\.\/systems\/FishingGame\.js['"]/.test(src));
check('createFishing used to seed the model',
  /createFishing\(\{[^}]*difficultyFor\(item\)[^}]*\}\)/.test(src));
check('step imported and called',
  /import \{[^}]*step as stepFishing[^}]*\} from ['"]\.\.\/systems\/FishingGame\.js['"]/.test(src)
  && /stepFishing\(/.test(src));

// 2 — step() is called from update(), gated on this._fishing
const updIdx = src.indexOf('update(time) {');
check('update() exists', updIdx >= 0);
// the update() body runs until the next method at the same indent level
const updBody = src.slice(updIdx, src.indexOf('\n  _update', updIdx + 20));
check('step() called from update() gated on this._fishing',
  /if \(this\._fishing\) \{[\s\S]{0,320}stepFishing\(this\._fishing\.state,/.test(updBody));
check('holding driven by SPACE or the pointer',
  /this\._fishing\.holding = this\.spaceKey\.isDown \|\| this\.input\.activePointer\.isDown/.test(updBody));
check('ESC closes the panel from update()',
  /JustDown\(this\.escKey\)[\s\S]{0,80}_closeFishingPanel/.test(updBody));
check('model redraws the panel every frame',
  /_drawFishingFrame\(\)/.test(updBody));

// 3 — panel opens beside the player: scrollFactor 0, depth 1015
check('_openFishingPanel defined', /_openFishingPanel\(item, worth\) \{/.test(src));
check('panel is screen-space beside the player',
  /setScrollFactor\(0\)\.setDepth\(1015\)/.test(src));
check('panel clamped near the player',
  /Phaser\.Math\.Clamp\(this\.playerSpr\.x \+ 46/.test(src));
check('tall slate track with a teal zone',
  /46, 180, 0x1d2138/.test(src) && /0x39c5bb, 0\.85\)/.test(src));
check('fish icon uses the server item texture',
  /tex\('item\.' \+ item\)/.test(src));
check('progress meter drawn',
  /178 \* f\.state\.progress/.test(src)
  && /rectangle\(30, 0, 7, 180, 0x0b1120/.test(src)
  && /rectangle\(30, 0, 5, 178, 0xf8e7c8/.test(src));
check('hold SPACE title shown',
  /HOOKED · hold SPACE/.test(src));

// 4 — close paths: toast + label, catch always stands
const closeIdx = src.indexOf('_closeFishingPanel(escaped) {');
check('_closeFishingPanel defined', closeIdx >= 0);
const closeBody = src.slice(closeIdx, closeIdx + 1200);
check('caught toast uses itemInfo label',
  /Caught a \$\{label\}!/.test(closeBody));
check('escaped toast keeps the catch ("second try")',
  /It slipped\.\.\. but you landed the \$\{label\} on the second try\./.test(closeBody));
check('_fishCatch lands in both branches',
  (closeBody.match(/_fishCatch\(f\.item, f\.worth/g) || []).length === 2);

// 5 — ESC / panels integration
check('panel counted in _panelsOpen()', /\|\| !!this\._fishing/.test(src));
check('panel closed in closeAllPanels()',
  /closeAllPanels\(\) \{[\s\S]{0,200}if \(this\._fishing\) this\._closeFishingPanel\(/.test(src));
check('pointerup listener removed on close',
  /removeListener\('pointerup', this\._fishingPanelUp\)/.test(src));

// 6 — reduced motion skips the minigame entirely (today's toast stays)
const fishIdx = src.indexOf("net.request('fish'");
check("fish() reply branches on reducedMotion()",
  fishIdx >= 0 && /if \(reducedMotion\(\)\) \{[\s\S]{0,300}\} else \{\s*this\._openFishingPanel/.test(src.slice(fishIdx, fishIdx + 900)));
check('reduced motion keeps the catch toast path',
  /fish_catch[\s\S]{0,120}_fishCatch\(r\.item, r\.worth/.test(src.slice(fishIdx, fishIdx + 900)));

// 7 — the model module itself still exports what we bind to
check('FishingGame exports createFishing/step/difficultyFor',
  /export function createFishing/.test(fgSrc) && /export function step/.test(fgSrc)
  && /export function difficultyFor/.test(fgSrc));

console.log(`\n===== ${pass} passed, ${fail} failed =====`);
process.exit(fail ? 1 : 0);
