// verify_art_icons.mjs — SF91: every ItemCatalog item has a real, distinct icon.
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';
import { tex } from '../client/systems/AssetTheme.js';
import { ITEMS, itemInfo } from '../client/systems/ItemCatalog.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
const sig = (cv) => { const out = []; for (let y = 0; y < 32; y += 2) for (let x = 0; x < 32; x += 2) { const p = px(cv, x, y); out.push(p[3] > 40 ? (p[0] >> 5) * 64 + (p[1] >> 5) * 8 + (p[2] >> 5) : -1); } return out; };
const same = (a, b) => a.reduce((n, v, i) => n + (v === b[i] ? 1 : 0), 0) / a.length;

const icons = [...new Set([...Object.values(ITEMS).map((v) => v.icon), itemInfo('no-such-item').icon])];
const missing = icons.filter((k) => { try { return !TEXTURES[tex(k)]; } catch { return true; } });
check(`every catalog icon resolves to a texture (${icons.length})`, missing.length === 0, missing.join(', '));
const present = icons.filter((k) => !missing.includes(k));
const bad = present.filter((k) => { const cv = TEXTURES[tex(k)]; return cv.width !== 32 || cv.height !== 32 || px(cv, 0, 0)[3] !== 0 || px(cv, 31, 31)[3] !== 0; });
check('icons are 32x32 with transparent corners', bad.length === 0, bad.join(', '));
const sigs = present.map((k) => [k, sig(TEXTURES[tex(k)])]);
const clones = [];
for (let i = 0; i < sigs.length; i++) for (let j = i + 1; j < sigs.length; j++) if (same(sigs[i][1], sigs[j][1]) > 0.92) clones.push(`${sigs[i][0]}~${sigs[j][0]}`);
check('no two icons are near-identical', clones.length === 0, clones.join(', '));
const tools = ['item.hoe', 'item.pickaxe'].map((k) => TEXTURES[k]).filter(Boolean);
check('hoe and pickaxe icons are clearly different', tools.length === 2 && same(sig(tools[0]), sig(tools[1])) < 0.85);
console.log(failures ? `FAILED ${failures}` : 'ALL PASS');
process.exit(failures ? 1 : 0);
