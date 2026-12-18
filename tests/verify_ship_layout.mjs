// verify_ship_layout.mjs — SF119 "Ship text layout: labels, cues, toasts, tracker".
// The ship's HUD was a layout hazard: the GO-HERE marker painted on top of the
// POI badges, the droid cue bled off the right edge and printed over the bottom
// stats strip, the toast covered the tutorial tracker, the credit counter
// overlapped the checklist, the four planters were invisible until tilled
// (plain deck floor under val-4 tiles), the stats strip was a 1188-px bar on a
// 1280-px screen, and C.O.R.A.'s portrait floated detached above the dialogue
// box. This gate pins every fix in SpaceshipScene.js statically (the scene runs
// only inside Phaser, so the rules are read from the source, like
// verify_ship_reachable.mjs does for the map).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'client/scenes/SpaceshipScene.js');
const src = readFileSync(file, 'utf8');
// strip comments so the rules judge code, not prose
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

// ── 1. GO HERE marker sits ABOVE the POI badge, never on it ──
// The marker stack must be built so the arrow tip hangs above the badge plate
// (which lives 26 px above the target tile), the hint text (list[1]) sits
// higher than the plate top, and the per-frame layout positions the container
// at least 40 px above the tile's centre line.
const markerBlock = code.match(/this\.objMarker = this\.add\.container\(0, 0\);[\s\S]*?this\._markerBaseY = 0;/);
check('GO HERE marker block found', !!markerBlock);
if (markerBlock) {
  const m = markerBlock[0];
  check('marker keeps the flash hint as list[1] (GO HERE first, arrow second)', /this\.objMarker\.add\(this\.add\.text\(0, 0, 'GO HERE'/i.test(m));
  const arrow = m.match(/this\.objMarker\.add\(this\.add\.text\(0, (-\d+), '▼'/);
  check('arrow tip sits above the badge plate (y ≤ -26)', !!arrow && Number(arrow[1]) <= -26, arrow && arrow[1]);
  check('marker draws a stem that bridges the gap down to the badge', /this\.objMarker\.add\(this\.add\.rectangle\(0, \d+, \d+, \d+, 0x[0-9a-f]+/.test(m) && /0x67e1cd/.test(m));
}
const markerY = code.match(/this\.objMarker\.y = wyBase - (\d+)/);
check('marker hangs >= 40 px above the target tile', !!markerY && Number(markerY[1]) >= 40, markerY && markerY[1]);
check('marker stack clears the badge plate (plate top ≈ 26 px above the tile, marker ≥ 40 px)',
  !!markerY && Number(markerY[1]) >= 40);
const badgeBlock = code.match(/const plate = this\.add\.rectangle\(wx, wy - (\d+)/);
check('POI badge plate still lives 26 px above its tile', !!badgeBlock && Number(badgeBlock[1]) === 26, badgeBlock && badgeBlock[1]);

// ── 2. Cue text: 16-px clamp + wrap ≤ 640 px + above the stats strip ──
const cueWrap = code.match(/const CUE_WRAP = (\d+);/);
check('cue wrap width constant declared', !!cueWrap);
check('cue wrap width ≤ 640 px', !!cueWrap && Number(cueWrap[1]) <= 640, cueWrap && cueWrap[1]);
const cueMargin = code.match(/const CUE_MARGIN = (\d+);/);
check('cue clamp margin is 16 px', !!cueMargin && Number(cueMargin[1]) === 16, cueMargin && cueMargin[1]);
const clamp = code.match(/_clampCue\(text\)\s*\{[\s\S]*?\n  \}/);
check('_clampCue helper exists', !!clamp);
if (clamp) {
  const c = clamp[0];
  check('cue clamps horizontally inside the canvas with a 16-px margin',
    /Phaser\.Math\.Clamp\(/.test(c) && /w - CUE_MARGIN/.test(c) && /CUE_MARGIN \+/g.test(c));
  check('cue wraps at CUE_WRAP (≤ 640 px)', /setWordWrapWidth\(CUE_WRAP\)/.test(c));
  check('cue clamps above the stats strip (bottom limit above the HUD band)',
    /h - 48/.test(c));
}
check('_cueText routes through the clamp helper', /_cueText\(msg\)\s*\{[\s\S]*?this\._clampCue\(msg\)/.test(code));
check('guideDroidTo clamps its bubble too (objective hints stay on screen)',
  /guideDroidTo\(wx, wy, msg\)\s*\{[\s\S]*?Phaser\.Math\.Clamp\(/.test(code));
check('cue respects reduced motion before fading', /_cueText\(msg\)[\s\S]{0,900}if \(reducedMotion\(\)\)/.test(code));

// ── 3. Toasts go top-center BELOW the tracker's bottom edge ──
const toast = code.match(/showToast\(msg\)\s*\{[\s\S]*?\n  \}/);
check('showToast block found', !!toast);
if (toast) {
  const t = toast[0];
  check('toast parks below the tracked tracker bottom edge',
    /trackerBottom/.test(t) && /\(this\.trackerBottom \|\| 52\) \+ 10/.test(t));
  check('toast sits top-center (x = width/2)', /add\.text\(width \/ 2, y, msg/.test(t));
  check('toast wraps so long lines never bleed off the canvas', /wordWrap: \{ enable: true, width: TOAST_WRAP \}/.test(t));
  check('toast respects reduced motion (destroys itself, no tween)', /if \(reducedMotion\(\)\)/.test(t) && /toast\.destroy\(\)/.test(t));
}
check('_refreshTracker records the panel bottom edge', /this\.trackerBottom = 12 \+ trackH;/.test(code));

// ── 4. Tracker: credit counter sits on its own line ──
check('credit counter owns a line under the fuel bar (no checklist overlap)',
  /fuelLabel\.setPosition\(fuelX \+ fuelW, fuelY - 10\)/.test(code) &&
  /this\.trackerText\.setText\(\[[\s\S]*?Reach \$\{DESCEND_CR\} cr & descend/.test(code));   // SF120: gate is a constant
check('fuel bar Y derives from the rendered checklist (never under it)',
  /const fuelY = Math\.round\(textBottom \+ 8\);/.test(code));

// ── 5. Empty planters read as a soil bed with a teal rim ──
check('val-4 (planter) tiles render the farm soil texture', /if \(val === 4\) texKey = tex\('farm\.empty'\);/.test(code));
check('each planter tile gets a teal rim rectangle in create()',
  /if \(val === 4\) \{\s*\n\s*const rim = this\.add\.rectangle\(/.test(code) && /0x67e1cd/.test(code));
check('the rim tracks planter state (fades once the bed is worked)',
  /rim\.setAlpha\(p\.state === 'empty' \? 1 : 0\)/.test(code));
check('rim colours are colony palette teal (0x39c5bb / 0x67e1cd), not the wood planter box',
  /0x39c5bb, 0/.test(code) && /0x67e1cd/.test(code));
const rimCount = (src.match(/planter-rim-/g) || []).length;
check('rim tile is named planter-rim-<idx> (QA can find them)', rimCount === 1, `${rimCount}`);

// ── 6. Stats strip spans the full canvas width ──
check('HUD plate spans the whole canvas (rectangle at width/2, size width)',
  /this\.hudBg = this\.add\.rectangle\(width \/ 2, height - 20, width, 40,/.test(code));
const hudMargin = code.match(/const HUD_MARGIN = (\d+);/);
check('HUD text keeps a 16-px side margin', !!hudMargin && Number(hudMargin[1]) === 16, hudMargin && hudMargin[1]);
check('HUD text wraps inside the full-width strip (not the 1188-px worldView)',
  /wordWrap: \{ enable: true, width: width - HUD_MARGIN \* 2 \}/.test(code));
check('HUD text is screen-fixed', /this\.hudText = this\.add\.text\(HUD_MARGIN[\s\S]*?setScrollFactor\(0\)/.test(code));

// ── 7. C.O.R.A. portrait sits ON the dialogue box's top-left corner ──
const dial = code.match(/showDialogue\(lines, footer = 'Press SPACE to continue'\)\s*\{[\s\S]*?\n  \}/);
check('showDialogue block found', !!dial);
if (dial) {
  const d = dial[0];
  check('bust anchors at the box top-left corner (x = boxL, y = boxT, origin 0.5,1)',
    /b\.x - b\.width \/ 2, b\.y - b\.height \/ 2/.test(d) && !/size \/ 2 \+ 12/.test(d));
  check('a corner brace plate anchors the bust into the panel', /_coraCornerPlate/.test(d));
}
check('the corner plate is created on the scene (not by editing DialoguePanel)',
  /this\._coraCornerPlate = this\.add\.rectangle\(0, 0, 36, 26, 0x141426, 1\)/.test(code));
check('dismissDialogue hides the corner plate with the bust',
  /dismissDialogue\(\)\s*\{[\s\S]*?_coraCornerPlate\) this\._coraCornerPlate\.setVisible\(false\);/.test(code));
check('DialoguePanel.js is untouched by this card (bust stays scene-side)',
  readFileSync(path.join(root, 'client/systems/DialoguePanel.js'), 'utf8').includes('const ppx = boxL + 21'));

console.log(`\nship layout: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
