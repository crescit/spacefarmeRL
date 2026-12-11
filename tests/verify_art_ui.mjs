// verify_art_ui.mjs — SF92: hotbar slot frames, selected slot, clock plate, shipping bin.
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';
import { tex } from '../client/systems/AssetTheme.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
const dims = (k, w, h) => !!TEXTURES[k] && TEXTURES[k].width === w && TEXTURES[k].height === h;

check('ui.slot 44x44', dims('ui.slot', 44, 44));
check('ui.slot_sel 44x44', dims('ui.slot_sel', 44, 44));
check('ui.clock_plate 200x72', dims('ui.clock_plate', 200, 72));
check('decor.ship_bin 64x64 (pixel-doubled world decor)', dims('decor.ship_bin', 64, 64));
let roles = true;
try { roles = tex('ui.slot') === 'ui.slot' && tex('ui.slot_sel') === 'ui.slot_sel' && tex('ui.clock_plate') === 'ui.clock_plate' && tex('decor.ship_bin') === 'decor.ship_bin'; } catch { roles = false; }
check('theme roles resolve', roles);
if (TEXTURES['ui.slot'] && TEXTURES['ui.slot_sel']) {
  const a = px(TEXTURES['ui.slot'], 1, 22), b = px(TEXTURES['ui.slot_sel'], 1, 22);
  check('selected slot has an amber rim the plain slot lacks', b[0] > 200 && b[0] - b[2] > 80 && a[0] < 120, `${a} vs ${b}`);
}
if (TEXTURES['decor.ship_bin']) {
  const cv = TEXTURES['decor.ship_bin']; let mixed = 0;
  for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) {
    const p = px(cv, x, y); if ([[1, 0], [0, 1], [1, 1]].some(([dx, dy]) => px(cv, x + dx, y + dy).some((v, i) => v !== p[i]))) mixed++;
  }
  check('ship bin is crisp (no mixed 2x2 blocks)', mixed === 0, `${mixed} mixed`);
  check('ship bin corners transparent', px(cv, 0, 0)[3] === 0 && px(cv, 63, 0)[3] === 0);
}
console.log(failures ? `FAILED ${failures}` : 'ALL PASS');
process.exit(failures ? 1 : 0);
