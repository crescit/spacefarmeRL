// verify_hud_clean.mjs — SF103: one clean HUD. The old telemetry strip is
// retired and a vertical stamina bar (Stardew-style) carries the stamina readout
// beside the hotbar, with a tank bar inside the watering-can slot.
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'fs';

const SRC = readFileSync('client/scenes/PlanetScene.js', 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// Slice buildHUD out of the file so checks stay anchored to the HUD builder.
const hudBody = SRC.slice(
  SRC.indexOf('buildHUD(width, height) {'),
  SRC.indexOf('buildDialogue(width, height) {'),
);

// 1. The old telemetry strip objects survive (other code references them)…
check('old strip objects kept (hudBar/hudText/hudDay/energyTrack/energyFill)',
  ['this.hudBar =', 'this.hudText =', 'this.hudDay =', 'this.energyTrack =', 'this.energyFill =']
    .every(s => hudBody.includes(s)));
// …but every one of them is hidden at build time.
check('old strip hidden in buildHUD (setVisible(false) on all six)',
  /\[this\.hudBar,[\s\S]*?this\.energyFill,[\s\S]*?this\.hudDay\]\s*\n?\s*\.forEach\(o => o && o\.setVisible\(false\)\)/.test(hudBody));
check('old strip re-hidden in closeAllPanels',
  /\[this\.hudBar,[\s\S]*?this\.hudDay\]\s*\n?\s*\.forEach\(o => o && o\.setVisible\(false\)\)/
    .test(SRC.slice(SRC.indexOf('closeAllPanels() {'))));

// 2. Vertical stamina bar: slate track just right of the hotbar, screen-fixed.
check('vertical stamina track exists (staminaTrack)',
  hudBody.includes('this.staminaTrack = this.add.rectangle('));
check('vertical stamina fill exists, hung from its top edge (origin 0.5,0 — SF121)',
  /this\.staminaFill = this\.add\.rectangle\([^\n]*\n\s*\.setOrigin\(0\.5, 0\)/.test(hudBody));
check('lightning glyph above the stamina bar (SF121; was an E)',
  /this\.staminaLabel = this\.add\.text\([^\n]*'⚡'/.test(hudBody));
check('stamina bar registered screen-fixed (screenFix)',
  ['screenFix.push(this.staminaTrack)', 'screenFix.push(this.staminaFill)',
   'screenFix.push(this.staminaLabel)', 'screenFix.push(this.staminaText)']
    .every(s => hudBody.includes(s)));
check('stamina bar sits right of the hotbar (barX from the slot width)',
  /barX = width \/ 2 \+ 5 \* hotbarSlotW/.test(hudBody) && /hotbarSlotW = 46/.test(hudBody));

// 3. Colour thresholds: teal healthy, amber under 55%, red under 25%.
check('updateHUD colours the fill with the 25/55 thresholds',
  /ratio < 0\.25 \? 0xf06f68 : ratio < 0\.55 \? 0xf3bd67 : 0x6be7d0/.test(SRC));
check('fill grows from the bottom of the 110px track',
  /this\.staminaFill\.height = fullH \* ratio/.test(SRC) &&
  /this\.staminaFill\.y = this\.staminaTrack\.y \+ fullH \/ 2 - fullH \* ratio/.test(SRC));
check('fill height driven from energy / staminaMax',
  /this\.energy \/ \(this\.staminaMax \|\| 100\)/.test(SRC));
check("'84/100' numeric readout only while below 25%",
  /this\.staminaText\.setVisible\(low\)/.test(SRC) &&
  /this\.staminaText\.setText\(`\$\{Math\.round\(this\.energy\)\}\/\$\{Math\.round\(this\.staminaMax \|\| 100\)\}`/.test(SRC));

// 4. Watering-can tank bar inside the hotbar slot (thin teal, amber when low).
check('tank bar objects exist in every hotbar slot (tankTrack/tankFill)',
  /this\._hotbarSlots\.push\(\{ frame, icon, count, tankTrack, tankFill \}\)/.test(hudBody));
check('tank bar only on the watering-can slot (slot.id === watering)',
  /slot\.kind === 'tool' && slot\.id === 'watering'/.test(SRC));
check('tank fill shrinks with waterLevel / _tankMaxFor()',
  /tankRatio = tankMax > 0 \? tankLevel \/ tankMax : 0/.test(SRC) &&
  /s\.tankFill\.width = 40 \* tankRatio/.test(SRC));
check('tank fill amber under 25%',
  /s\.tankFill\.setFillStyle\(tankRatio < 0\.25 \? 0xf3bd67 : 0x6be7d0\)/.test(SRC));
check('empty/tool slots hide the tank bar',
  /s\.tankTrack\.setVisible\(false\);\s*\n\s*s\.tankFill\.setVisible\(false\);/.test(SRC));

console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
