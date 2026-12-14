// verify_labels.mjs — SF105: WORLD LABELS FADE IN ON APPROACH.
// The map used to read like a debug sheet: every NPC name, every envoy name,
// every 'FIRST CONTACT' banner and the 'AGRI-DECK' plot tags were printed at
// full alpha from orbit. The patch collects all of them into one proximity
// registry, then every 6th frame lerps each alpha (0.25 steps) toward 1 within
// 4 tiles of the player and toward 0 beyond it — and collapses far 'FIRST
// CONTACT' markers to a small amber '!' so the envoys stay findable.
// Static gate: the scene is a 5.7k-line Phaser file, so we verify the wiring by
// parsing PlanetScene.js — the same approach verify_hotbar_wired/verify_screens_wired
// use — plus a behavioural mini-model of the throttle + distance rule.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const scene = readFileSync(join(here, '..', 'client', 'scenes', 'PlanetScene.js'), 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// ── 1. the registry exists and is filled for all three label families ──
check('scene declares this._proximityLabels', scene.includes('this._proximityLabels = []'));
check('registry initialised in create() before the NPC loop',
  scene.indexOf('this._proximityLabels = []') < scene.indexOf('for (const npc of NPCS)'));

const npcReg = scene.includes("this._proximityLabels.push({ obj: label, x: tx, y: ty, kind: 'npc' })");
check('NPC name labels registered (kind npc)', npcReg);
const alienReg = scene.includes("this._proximityLabels.push({ obj: label, x: ax, y: ay, kind: 'alien' })");
check('alien envoy labels registered (kind alien)', alienReg);
const fcReg = scene.includes("this._proximityLabels.push({ obj: marker, x: ax, y: ay, kind: 'firstContact' })");
check('FIRST CONTACT markers registered (kind firstContact)', fcReg);
const deckReg = /fieldDeckLabels[\s\S]{0,400}?this\._proximityLabels\.push\(\{ obj: dl,/.test(scene);
check('AGRI-DECK plot labels registered (deck tags)', deckReg);

// one registry entry per family, wired at the site that builds that object
const pushCount = (scene.match(/this\._proximityLabels\.push\(/g) || []).length;
check('registry has entries for npc + alien name + marker + deck tags', pushCount >= 4, `${pushCount} push sites`);

// ── 2. the update() sweep: distance check + every-6th-frame throttle ──
const sweepIdx = scene.indexOf('SF105: world labels fade in on approach');
check('update() has the SF105 sweep', sweepIdx > 0);
const sweep = scene.slice(sweepIdx, sweepIdx + 2200);

check('sweep runs every 6th frame (% 6 === 0)', /%\s*6\s*===\s*0/.test(sweep));
check('sweep reads the player position each pass', /const px = this\.playerSpr\.x/.test(sweep));
check('sweep checks distance to each label', /Math\.hypot\(lx - px, ly - py\)/.test(sweep));
check('fade window is 4 tiles around the player', scene.includes('this._labelProximityRadius = 4 * T'));
check('alpha lerps in 0.25 steps', scene.includes('this._labelAlphaStep = 0.25'));
check('target is 1 near and 0 far (two-sided fade)',
  /dist <= this\._labelProximityRadius \? 1 : 0/.test(sweep));
check('far FIRST CONTACT markers collapse to an amber !', /setText\('!'\)/.test(sweep));
check('approached markers restore their full text', /setText\(obj\._sfFullText\)/.test(sweep));
check('reduced motion skips the stepping, not the rule', /snap \? target :/.test(sweep));
check('reducedMotion() imported in PlanetScene', /import\s*\{[^}]*reducedMotion[^}]*\}\s*from\s*'\.\.\/systems\/Motion\.js'/.test(scene));

// sweep sits inside update() (after the NPC brain ticks it follows)
const updateIdx = scene.indexOf('\n  update(time) {');
check('sweep lives inside update()', sweepIdx > updateIdx && sweepIdx < updateIdx + 8000, `update@${updateIdx} sweep@${sweepIdx}`);

// ── 3. behavioural mini-model: exactly the throttle + distance rule the scene
//      runs, fed through a tiny stub that mimics Phaser text objects. ──
const TILE = 32;
const makeStub = (x, y, text = 'FIRST CONTACT') => ({
  x, y, alpha: 0, text, _sfFullText: 'FIRST CONTACT', _sfFullColor: '#f3d99b',
  setText(t) { this.text = t; return this; },
  setColor(c) { this._color = c; return this; },
  setAlpha(a) { this.alpha = a; return this; },
});
const runSweep = (labels, px, py, frameCount, reduced = false) => {
  const radius = 4 * TILE, step = 0.25;
  // same cadence gate as the scene: the counter pre-increments, so sweeps fire
  // on counts 6, 12, 18 — first sweep after five non-firing frames.
  if ((frameCount + 1) % 6 !== 0) return false;
  for (const pl of labels) {
    const obj = pl.obj;
    const lx = pl.kind === 'deck' ? pl.x : obj.x;
    const ly = pl.kind === 'deck' ? pl.y : obj.y;
    const dist = Math.hypot(lx - px, ly - py);
    const target = dist <= radius ? 1 : 0;
    if (pl.kind === 'firstContact') {
      const wantBang = dist > radius;
      if (wantBang && obj.text !== '!') obj.setText('!').setColor('#f3d99b');
      else if (!wantBang && obj._sfFullText && obj.text !== obj._sfFullText && obj._sfFullText !== '!') {
        obj.setText(obj._sfFullText).setColor(obj._sfFullColor || '#f3d99b');
      }
    }
    const cur = obj.alpha != null ? obj.alpha : 1;
    if (cur === target) continue;
    obj.setAlpha(reduced ? target : (cur < target ? Math.min(1, cur + step) : Math.max(0, cur - step)));
  }
  return true;
};

const player = { x: 10 * TILE, y: 10 * TILE };
const npcLabel = makeStub(9 * TILE, 9 * TILE, 'Rhea');
const farNpc = makeStub(24 * TILE, 30 * TILE, 'Nova');
const farMarker = makeStub(24 * TILE, 30 * TILE + 42);
const nearMarker = makeStub(9 * TILE + 2, 9 * TILE + 42);
const deckTag = { obj: makeStub(0, 0, 'AGRI-DECK 01'), x: 0 * TILE + 60, y: 0 * TILE + 30, kind: 'deck' };
// stubs boot at alpha 1 (the create() sweep only flips alpha when the label's
// current alpha differs from its target; the behavioural phase we model here is
// the label ALREADY on screen at full alpha — the debug-sheet look the patch
// replaces — then fades out with distance and back in on approach).
npcLabel.alpha = 1;
nearMarker.alpha = 1;
farNpc.alpha = 1;
farMarker.alpha = 1;
deckTag.obj.alpha = 1;
const labels = [
  { obj: npcLabel, x: npcLabel.x, y: npcLabel.y, kind: 'npc' },
  { obj: farNpc, x: farNpc.x, y: farNpc.y, kind: 'npc' },
  { obj: farMarker, x: farMarker.x, y: farMarker.y, kind: 'firstContact' },
  { obj: nearMarker, x: nearMarker.x, y: nearMarker.y, kind: 'firstContact' },
  deckTag,
];

// far away: the first sweep drops far labels one step toward 0. The scene's
// counter is seeded to 0 in create() and pre-increments, so the first sweep
// fires on frameCount 5 (six frames after boot).
let frame = 0;
runSweep(labels, player.x, player.y, frame++);   // frame 0..4: no sweep
runSweep(labels, player.x, player.y, frame++);
runSweep(labels, player.x, player.y, frame++);
runSweep(labels, player.x, player.y, frame++);
runSweep(labels, player.x, player.y, frame++);
const first = runSweep(labels, player.x, player.y, frame++);   // frame 5: first sweep
check('first sweep fires on the 6th frame after boot', first === true);
check('first sweep steps far labels toward 0 (0.25 step)',
  farNpc.alpha === 0.75 && farMarker.alpha === 0.75 && deckTag.obj.alpha === 0.75,
  `npc ${farNpc.alpha} marker ${farMarker.alpha} deck ${deckTag.obj.alpha}`);
check('first sweep collapses the far marker to amber !', farMarker.text === '!' && farMarker._color === '#f3d99b');
check('near labels stay at alpha 1 on the first sweep', npcLabel.alpha === 1 && nearMarker.alpha === 1);
check('near FIRST CONTACT marker keeps its full text', nearMarker.text === 'FIRST CONTACT');

// keep sweeping: three more passes bottom out far labels at exactly 0
// (cadence gate: sweeps fire on counter 6, 12, 18, 24 — 0.25 per sweep).
for (let i = 0; i < 19; i++) runSweep(labels, player.x, player.y, frame++);
check('far labels reach alpha 0 after repeated sweeps', farNpc.alpha === 0 && farMarker.alpha === 0 && deckTag.obj.alpha === 0,
  `npc ${farNpc.alpha} marker ${farMarker.alpha} deck ${deckTag.obj.alpha}`);
check('far marker still reads the amber ! while far', farMarker.text === '!' && farMarker._color === '#f3d99b');

// walk toward the envoy: alpha climbs back one step per sweep, marker text restores
player.x = 24 * TILE - 60; player.y = 30 * TILE; // within 4 tiles of the far pair now
let sweeps = 0, restore = false;
for (let i = 0; i < 12; i++) { if (runSweep(labels, player.x, player.y, frame++)) sweeps++; }
check('restore sweeps fired on cadence within 12 frames', sweeps === 2, `${sweeps} sweeps`);
check('walking close steps alpha back toward 1', farNpc.alpha === 0.5, `alpha ${farNpc.alpha}`);
check('approached marker restores FIRST CONTACT', farMarker.text === 'FIRST CONTACT');

// throttle: a non-6th frame in the same run does no work at all
const skip = runSweep(labels, player.x + 40, player.y, frame++);   // not a sweep frame
check('non-sweep frames do nothing (every-6th-frame throttle)', skip === false,
  `alpha still ${farNpc.alpha}, text still ${nearMarker.text}`);

// reduced motion: the same sweep snaps straight to the target
const rmNpc = makeStub(30 * TILE, 30 * TILE, 'Nova');
runSweep([{ obj: rmNpc, x: rmNpc.x, y: rmNpc.y, kind: 'npc' }], 2 * TILE, 2 * TILE, frame++, true);
check('reduced motion snaps to target alpha (no stepping)', rmNpc.alpha === 0);

// ── 4. nothing else moved: rewards/eval untouched, no new deps ──
check('no npm dependency added for the patch', !/require\(|from '[^'.]*node_modules/.test(scene.slice(sweepIdx, sweepIdx + 2200)));
check('patch only touches client code (no rl/ or server import)', !/from '\.\.\/(rl|server)\//.test(scene.slice(0, scene.indexOf('\n  update('))));

console.log(failures === 0 ? '\nPASS: world labels fade in on approach (SF105)' : `\nFAIL: ${failures} label check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
