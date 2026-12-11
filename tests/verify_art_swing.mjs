// verify_art_swing.mjs — SF93: 3-frame tool swings for every tool x direction, wired into _swingTool.
import { readFileSync } from 'node:fs';
import { TEXTURES, px } from '../client/systems/SpriteSystem.js';

let failures = 0;
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) failures++; };
const diff = (a, b) => { let n = 0; for (let y = 0; y < 80; y++) for (let x = 0; x < 64; x++) {
  const p = px(a, x, y), q = px(b, x, y); if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) > 60) n++; } return n; };
for (const tool of ['hoe', 'watering', 'pickaxe', 'rod']) for (const dir of ['front', 'back', 'left', 'right']) {
  const fr = [0, 1, 2].map((f) => TEXTURES[`player.swing.${tool}.${dir}.${f}`]);
  const ok = fr.every((c) => c && c.width === 64 && c.height === 80);
  check(`${tool}/${dir}: 3 frames 64x80`, ok);
  if (!ok) continue;
  check(`${tool}/${dir}: frames differ by >= 12 px`, diff(fr[0], fr[1]) >= 12 && diff(fr[1], fr[2]) >= 12);
  const walk = TEXTURES[`player.${dir}_0`];
  check(`${tool}/${dir}: the tool adds pixels over the walk frame`, diff(walk, fr[2]) >= 20);
}
const scene = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');
const swing = (scene.match(/_swingTool\(\)\s*\{[\s\S]*?\n  \}/) || [''])[0];
check('_swingTool plays player.swing frames', swing.includes('player.swing.') && swing.includes('_swingUntil'));
check('update() does not overwrite a swing in progress', /if \(!\(this\._swingUntil && this\.time\.now < this\._swingUntil\)\)/.test(scene));
console.log(failures ? `FAILED ${failures}` : 'ALL PASS');
process.exit(failures ? 1 : 0);
