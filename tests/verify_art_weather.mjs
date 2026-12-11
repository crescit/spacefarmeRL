// verify_art_weather.mjs — SF94: rain streak, splash, wet-soil overlay.
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';
import { tex } from '../client/systems/AssetTheme.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
for (const k of ['fx.rain', 'fx.splash', 'farm.wet']) check(`${k} registered`, !!TEXTURES[k]);
let roles = true;
try { roles = tex('fx.rain') === 'fx.rain' && tex('fx.splash') === 'fx.splash' && tex('farm.wet') === 'farm.wet'; } catch { roles = false; }
check('theme roles resolve', roles);
if (TEXTURES['fx.rain']) {
  const cv = TEXTURES['fx.rain'];
  check('rain streak is taller than wide', cv.height >= cv.width * 3);
  check('rain streak has transparent edges (alpha-blended)', px(cv, 0, 9)[3] === 0 && px(cv, cv.width - 1, 9)[3] === 0);
  check('rain streak fades in from the top', px(cv, 1, 0)[3] < px(cv, 1, cv.height - 1)[3]);
}
if (TEXTURES['farm.wet']) {
  const cv = TEXTURES['farm.wet']; const a = px(cv, 3, 3);
  check('wet overlay is a translucent dark tint', a[3] > 60 && a[3] < 200 && a[0] < 60, String(a));
}
console.log(failures ? `FAILED ${failures}` : 'ALL PASS');
process.exit(failures ? 1 : 0);
