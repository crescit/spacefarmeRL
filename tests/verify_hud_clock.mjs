// verify_hud_clock.mjs — SF76: HUD clock/date/credits panel static checks.
import { readFileSync } from 'fs';

const src = readFileSync('client/scenes/PlanetScene.js', 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

check('imports from ../systems/Clock.js', src.includes("from '../systems/Clock.js'"));
check('calls clockLabel', src.includes('clockLabel('));
check('calls dateLabel', src.includes('dateLabel('));
check('calls isLate', src.includes('isLate('));
check("uses 'ui.clock_plate' texture", src.includes("'ui.clock_plate'"));
check('clock panel texts get setScrollFactor(0)',
  src.includes('this.clockDate.setScrollFactor(0)') &&
  src.includes('this.clockTime.setScrollFactor(0)') &&
  src.includes('this.clockCredits.setScrollFactor(0)'));
check('clock panel container gets setScrollFactor(0)',
  src.includes('this.clockPanel') && src.includes('setScrollFactor(0)'));
check('clockPanel registered in closeAllPanels',
  src.includes('if (this.clockPanel) this.clockPanel.setVisible(false)'));
// SF103 — the old telemetry strip is retired; the clock plate is the one
// date/time readout, so the strip objects must be hidden at build time.
const hudBody = src.slice(src.indexOf('buildHUD(width, height) {'), src.indexOf('buildDialogue(width, height) {'));
check('retired telemetry strip hidden in buildHUD',
  /hudBar[\s\S]*?hudDay[\s\S]*?\.forEach\(o => o && o\.setVisible\(false\)\)/.test(hudBody));
check('credits removed from long hudText line',
  !src.includes('crPart') && !src.includes('${crPart}'));
check('time text turns amber when late', src.includes("'#f3bd67'"));

console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
