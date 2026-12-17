// verify_hud_layers.mjs — SF121: the hotbar and stamina bar leave the screen to dialogues and panels, the cast
// hint tells the truth, and the HUD's corner pieces do not overlap.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};
const method = (head) => { const at = src.indexOf(`\n  ${head} {`); return src.slice(at + 1, src.indexOf('\n  }\n', at) + 4); };
const num = (re) => Number((src.match(re) || [])[1]);

// run the real toggle on a stub scene
const Hud = (reduced) => new Function('reducedMotion', `return class { ${method('_updateHudLayers()')} }`)(() => reduced);
for (const reduced of [false, true]) {
  const h = new (Hud(reduced))();
  const tweens = []; let open = false;
  h.tweens = { killTweensOf() {}, add: (t) => { tweens.push(t); t.targets.forEach((o) => { o.alpha = t.alpha; }); } };
  h._panelsOpen = () => open; h._hudHidden = false;
  const parts = ['hotbar', 'staminaFrame', 'staminaTrack', 'staminaFill', 'staminaLabel', 'staminaText'];
  for (const p of parts) h[p] = { alpha: 1, setAlpha(a) { this.alpha = a; } };
  const all = (a) => parts.every((p) => h[p].alpha === a);
  const tag = reduced ? 'reduced motion' : 'normal';
  open = true; h._updateHudLayers();
  check(`${tag}: opening a dialogue or panel hides hotbar + stamina`, all(0));
  open = false; h._updateHudLayers();
  check(`${tag}: closing it brings them back`, all(1));
  check(`${tag}: ${reduced ? 'no tween' : '120 ms fade'}`, reduced ? tweens.length === 0 : tweens.length === 2 && tweens.every((t) => t.duration === 120));
}
const panels = method('_panelsOpen()');
check('dialogues and full panels all count as open',
  ['inDialogue', 'inAlienContact', 'showingShop', 'showingBackpack', 'showingQuests', 'showingHub', 'showingSmithy'].every((k) => panels.includes(`this.${k}`)));
const upd = src.slice(src.indexOf('\n  update(time) {'));
check('update() toggles it before any early return', upd.indexOf('this._updateHudLayers()') > 0 && upd.indexOf('this._updateHudLayers()') < upd.indexOf('return;'));

const hint = method('_updateFishHint()');
check('cast hint checks the rod', /rod = this\.equipped === 'rod'/.test(hint) && (hint.match(/rod \? 'CAST[^']*' : 'equip the rod \(5\) to cast'/g) || []).length === 2);
check('cast hint is drawn over the player (the map sits at a world offset)', /this\.playerSpr\.x \+ this\.worldX, this\.playerSpr\.y \+ this\.worldY - 46/.test(hint));
check('no hint claims a rod in hand', !src.includes('rod in hand'));

// top-right corner at 1280x690: the title sits clear of the clock plate (200x72, centred on its container)
const clockY = num(/this\.clockPanel = this\.add\.container\(width - 108, (\d+)\)/);
const titleY = num(/this\.colonyMark = this\.add\.text\(width - 18, (\d+),/);
const art = readFileSync(new URL('../client/systems/SpriteSystem.js', import.meta.url), 'utf8').match(/const UI_CLOCK_PLATE = paintSurface\(200, 72,[\s\S]*?P\.box\(10, 10, 189, (\d+)/);
check('title and clock rects do not intersect at 1280x690', titleY >= clockY - 36 + Number(art[1]) + 1, `clock bottom ${clockY - 36 + Number(art[1])}, title top ${titleY}`);
check('quest outline is resized with its fill', /this\.questPlate\.setSize\(Math\.max\(160, Math\.min\(wMax, this\.questChip\.width \+ 24\)\), 38\)/.test(src));

if (failed) { console.error(`\nHUD LAYERS: ${failed} check(s) failed`); process.exit(1); }
console.log('\nHUD LAYERS: all checks passed');
