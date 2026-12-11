// verify_crop_sprites_wired.mjs — SF82: per-crop growth sprites wired in _setCropSprite.
// Static checks: 'crop.' key built from s.crop, maturityDays used, fallback kept.
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'client', 'scenes', 'PlanetScene.js'), 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// extract the _setCropSprite body
const m = src.match(/_setCropSprite\(ft\)\s*\{[\s\S]*?\n  \}/);
const body = m ? m[0] : '';
check('_setCropSprite found', !!body);

check("'crop.' key built from s.crop", /tex\('crop\.' \+ s\.crop \+ '\.' \+ stage\)/.test(body));
check('maturityDays used', /maturityDays\(\)/.test(body));
check('seeded -> stage 0', /s\.type === 'seeded'\) stage = 0/.test(body));
check('growing -> 1/2 by growth vs half maturity', /s\.type === 'growing'/.test(body) && /maturity \/ 2/.test(body));
check('mature -> stage 3', /stage = 3/.test(body));
check('unknown crop fallback to tex(\'farm.\' + s.type)', /tex\('farm\.' \+ s\.type\)/.test(body));
check('fallback kept in catch path', /catch/.test(body));

// growth-only refresh: the sync compares growth, so a growth change re-triggers _setCropSprite
check('sync compares growth', /\(local\.state\.growth \|\| 0\) !== \(tile\.growthDay \|\| 0\)/.test(src));

if (failures) {
  console.error(`\nCROP SPRITES: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nCROP SPRITES: per-crop growth sprites wired ✓');
