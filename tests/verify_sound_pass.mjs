// verify_sound_pass.mjs — SF102 gate: every sound-pass sound EXISTS in sounds/
// (< 120 KB each, < 400 KB total for the new set), is PRELOADED by
// AudioSystem, is REFERENCED by an sfx() call in PlanetScene, and the
// footstep call is gated on `_panelsOpen()` so steps never play under a menu.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) pass++;
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

const KEYS = ['step_deck', 'step_grass', 'water_pour', 'hoe_hit', 'pick_hit', 'ui_tick', 'ui_open', 'ui_close'];

const audioJs = read('client/systems/AudioSystem.js');
const sceneJs = read('client/scenes/PlanetScene.js');
const genPy = read('gen_sounds.py');

// sfx() calls in PlanetScene: capture key + optional explicit volume. A step
// call goes through the `stepKey` variable that picks 'step_deck' or
// 'step_grass' — expand it so both keys count as referenced.
const callRe = /\.sfx\(\s*'([\w-]+)'(?:\s*,\s*\{\s*volume\s*:\s*([\d.]+))?/g;
const varCallRe = /\.sfx\(\s*stepKey\b\s*,\s*\{\s*volume\s*:\s*([\d.]+)\s*\}/g;
const calls = [];
let m;
while ((m = callRe.exec(sceneJs)) !== null) {
  calls.push({ key: m[1], volume: m[2] === undefined ? null : parseFloat(m[2]) });
}
while ((m = varCallRe.exec(sceneJs)) !== null) {
  calls.push({ key: 'step_deck', volume: parseFloat(m[1]) });
  calls.push({ key: 'step_grass', volume: parseFloat(m[1]) });
}

let newBytes = 0;
for (const key of KEYS) {
  const p = path.join(root, 'sounds', `${key}.wav`);
  // 1. the wav file exists and is small (< 120 KB)
  check(`wav exists: sounds/${key}.wav`, existsSync(p));
  let size = 0;
  try { size = statSync(p).size; } catch { /* missing already flagged */ }
  check(`wav < 120 KB: sounds/${key}.wav (${size} B)`, size > 0 && size < 120 * 1024);
  newBytes += size;
  // 2. gen_sounds.py actually declares it (so regeneration keeps it)
  check(`gen_sounds declares '${key}.wav'`, genPy.includes(`'${key}.wav':`));
  // 3. preloaded by AudioSystem.preload()
  check(`preloaded '${key}'`, audioJs.includes(`scene.load.audio('${key}', '/sounds/${key}.wav')`));
  // 4. referenced by at least one sfx() call in PlanetScene
  const used = calls.filter(c => c.key === key);
  check(`referenced '${key}' by >=1 sfx() call`, used.length >= 1, `(found ${used.length})`);
  if (used.length === 0) continue;
  // 5. soft cues: every explicit volume <= 0.5
  for (const c of used) {
    check(`volume <=0.5 for '${key}'`, c.volume === null || c.volume <= 0.5, `(volume ${c.volume})`);
  }
}

// 6. the new audio set stays under 400 KB total
check(`new audio set < 400 KB total (${newBytes} B)`, newBytes < 400 * 1024);

// 7. the footstep call is gated on _panelsOpen() — a step cue must never fire
//    while a panel/dialogue is open. Find the line that plays a step cue
//    (either a literal 'step_deck'/'step_grass' key or the stepKey variable
//    that picks one of the two) and require _panelsOpen() in the guard block.
const isStepCall = (line) =>
  /sfx\(\s*'(step_deck|step_grass)'/.test(line) || /sfx\(\s*stepKey\b/.test(line);
const stepLines = sceneJs.split('\n').map((line, i) => ({ line, n: i + 1 }))
  .filter(l => isStepCall(l.line));
check(`footstep cue present`, stepLines.length >= 1, `(found ${stepLines.length})`);
for (const s of stepLines) {
  // walk backwards from the call to the start of its statement: _panelsOpen()
  // must be evaluated in the guarding condition (within ~8 lines above).
  const before = sceneJs.split('\n').slice(Math.max(0, s.n - 9), s.n).join('\n');
  check(`footstep gated on _panelsOpen() (line ${s.n})`, before.includes('_panelsOpen()'));
}

console.log(`\nsound pass wired: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
