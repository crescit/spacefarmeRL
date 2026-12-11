// preview_playable.mjs — contact sheet for the SF90-SF94 playable art:
// crops by stage over soil, item icons, hotbar slots, clock plate, ship bin, rain.
// Usage: node tests/preview_playable.mjs [out.png]   (default /tmp/playable.png)
import { TEXTURES, px, CROP_STAGES } from '../client/systems/SpriteSystem.js';
import { ITEMS } from '../client/systems/ItemCatalog.js';
import { writePNG } from './png.mjs';

const out = process.argv[2] || '/tmp/playable.png';
const SC = 3, W = 900, H = 820;
const fb = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) fb.set([34, 40, 52, 255], i * 4);
function blit(cv, ox, oy, s = SC) {
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const p = px(cv, x, y); if (!p[3]) continue;
    const a = p[3] / 255;
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
      const X = ox + x * s + dx, Y = oy + y * s + dy; if (X >= W || Y >= H) continue;
      const i = (Y * W + X) * 4;
      for (let c = 0; c < 3; c++) fb[i + c] = Math.round(fb[i + c] * (1 - a) + p[c] * a);
    }
  }
}
// crops: one row per crop, 4 stages, each over a tilled-soil tile
let y = 10;
for (const id of Object.keys(CROP_STAGES)) {
  CROP_STAGES[id].forEach((cv, i) => { blit(TEXTURES['tile.tilled'], 10 + i * 104, y); blit(cv, 10 + i * 104, y); });
  y += 102;
}
// icons grid (right side)
const icons = [...Object.values(ITEMS).map((v) => v.icon), 'item.unknown'];
icons.forEach((k, i) => { const cv = TEXTURES[k]; if (cv) blit(cv, 440 + (i % 6) * 74, 10 + Math.floor(i / 6) * 74, 2); });
// UI row
blit(TEXTURES['ui.slot'], 440, 470, 2); blit(TEXTURES['ui.slot_sel'], 540, 470, 2);
blit(TEXTURES['item.moon-melon'], 446, 476, 2); blit(TEXTURES['item.hoe'], 546, 476, 2);
blit(TEXTURES['ui.clock_plate'], 440, 570, 2);
blit(TEXTURES['decor.ship_bin'], 660, 470, 2);
for (let i = 0; i < 12; i++) blit(TEXTURES['fx.rain'], 640 + i * 18, 720 + (i % 3) * 9, 2);
blit(TEXTURES['tile.tilled'], 440, 720, 2); blit(TEXTURES['farm.wet'], 440, 720, 2);
writePNG(out, fb, W, H);
console.log('wrote', out);
