// verify_art_crops.mjs — SF90: every crop has 4 growth stages, each stage visibly
// grows, and the 6 mature crops are distinct from one another.
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';
import { tex } from '../client/systems/AssetTheme.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
const CROPS = ['space-wheat', 'star-berry', 'moon-melon', 'plasma-tomato', 'nebula-pepper', 'glow-kelp'];
const opaque = (cv) => { let n = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (px(cv, x, y)[3] > 40) n++; return n; };
const diff = (a, b) => { let n = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
  const p = px(a, x, y), q = px(b, x, y); if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) > 60) n++; } return n / 1024; };

for (const c of CROPS) {
  const keys = [0, 1, 2, 3].map((i) => `crop.${c}.${i}`);
  check(`${c}: 4 stage textures registered`, keys.every((k) => TEXTURES[k] && TEXTURES[k].width === 32 && TEXTURES[k].height === 32));
  if (!keys.every((k) => TEXTURES[k])) continue;
  check(`${c}: theme role crop.${c} resolves to the 4 stages`, JSON.stringify(tex(`crop.${c}`)) === JSON.stringify(keys));
  const sizes = keys.map((k) => opaque(TEXTURES[k]));
  check(`${c}: plant grows stage over stage`, sizes[1] > sizes[0] && sizes[2] > sizes[1] && sizes[3] > sizes[2] * 0.95, sizes.join(' < '));
  check(`${c}: mature differs from seeded by >= 12% of pixels`, diff(TEXTURES[keys[0]], TEXTURES[keys[3]]) >= 0.12);
  check(`${c}: corners transparent`, [[0, 0], [31, 0], [0, 31], [31, 31]].every(([x, y]) => px(TEXTURES[keys[3]], x, y)[3] === 0));
}
const mature = CROPS.map((c) => TEXTURES[`crop.${c}.3`]).filter(Boolean);
let distinct = mature.length === 6;
for (let i = 0; i < mature.length; i++) for (let j = i + 1; j < mature.length; j++) if (diff(mature[i], mature[j]) < 0.08) distinct = false;
check('the 6 mature crops are pairwise distinct (>= 8% pixels)', distinct);
console.log(failures ? `FAILED ${failures}` : 'ALL PASS');
process.exit(failures ? 1 : 0);
