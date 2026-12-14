// tests/verify_fishing_game.mjs — SF107: THE FISHING MINIGAME MODEL IS REAL.
// Stardew's hook is the minigame, not the toast. This checks the pure model in
// client/systems/FishingGame.js: deterministic runs, a catch bar you can steer,
// a fish you can follow, and a track the bar can never leave. No Phaser, no
// network, no server — just rules.
import { createFishing, step, difficultyFor } from '../client/systems/FishingGame.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const BAR = 0.22;
const ZONE_TOP = 1 - BAR;

// ── 1. Shape: createFishing hands back the full state the renderer (SF108)
//    needs, at the documented starting point. ──
const s0 = createFishing({ difficulty: 0.5, seed: 1 });
check('createFishing returns the documented shape',
  ['zone', 'zoneV', 'fish', 'fishTarget', 'progress', 'done', 'rng'].every((k) => k in s0),
  Object.keys(s0).join(','));
check('the catch bar starts centered on the track', Math.abs(s0.zone - (0.5 - BAR / 2)) < 1e-9, `zone ${s0.zone.toFixed(4)}`);
check('the fish starts mid-track', Math.abs(s0.fish - 0.5) < 1e-9, `fish ${s0.fish.toFixed(4)}`);
check('progress starts at 0.3', s0.progress === 0.3, `progress ${s0.progress}`);
check('the minigame is open (done === null)', s0.done === null);
check('barHeight defaults to 0.22', s0.barHeight === BAR);

// ── 2. Holding accelerates the bar UP, releasing lets it FALL — the Stardew
//    bucket feel. Two identical starts, opposite inputs, opposite drift. ──
const rise = step(createFishing({ seed: 3 }), true, 16);
const fall = step(createFishing({ seed: 3 }), false, 16);
check('holding accelerates the zone up', rise.zone > rise.zoneV * 0 + 0.5 - BAR / 2, `${(0.5 - BAR / 2).toFixed(4)} -> ${rise.zone.toFixed(4)}`);
check('releasing lets the zone fall', fall.zone < 0.5 - BAR / 2, `${(0.5 - BAR / 2).toFixed(4)} -> ${fall.zone.toFixed(4)}`);

// bounce: pin the bar at the floor with 60 released frames — it must never sink
// below 0, and each rail hit must hand back a bar LEAVING the rail (v > 0),
// never one hovering on it.
let b = createFishing({ seed: 5 });
let bounces = 0, badBounce = 0;
for (let i = 0; i < 60; i++) {
  const wasOnFloor = b.zone <= 0.0005;
  b = step(b, false, 16);
  if (b.zone < -1e-9) badBounce++;
  if (wasOnFloor && b.zone > 0.0005) { bounces++; if (b.zoneV <= 0) badBounce++; }
}
check('gentle bounce at the floor keeps zone >= 0 and leaves it moving up', badBounce === 0 && bounces > 0, `${bounces} bounces, ${badBounce} bad`);
let c = createFishing({ seed: 5 });
let cBad = 0, cBounces = 0;
for (let i = 0; i < 60; i++) {
  const wasOnTop = c.zone >= ZONE_TOP - 0.0005;
  c = step(c, true, 16);
  if (c.zone > ZONE_TOP + 1e-9) cBad++;
  if (wasOnTop && c.zone < ZONE_TOP - 0.0005) { cBounces++; if (c.zoneV >= 0) cBad++; }
}
check('gentle bounce at the ceiling keeps zone <= 1-barHeight and leaves it moving down', cBad === 0 && cBounces > 0, `${cBounces} bounces, ${cBad} bad`);

// ── 3. The zone NEVER leaves the track, under any input rhythm. ──
let outside = 0;
let z = createFishing({ difficulty: 0.85, seed: 99 });
for (let i = 0; i < 3000; i++) {
  z = step(z, (i % 9) < 4, 16);        // jittery real-player rhythm
  if (z.zone < -1e-9 || z.zone > ZONE_TOP + 1e-9) outside++;
}
check('zone stays inside [0, 1-barHeight] across 3000 jittery steps', outside === 0, `${outside} violations`);

// ── 4. Same seed, same run — byte-for-byte identical trajectories. ──
const trace = (seed) => {
  let s = createFishing({ difficulty: 0.65, seed });
  const out = [];
  for (let i = 0; i < 500; i++) {
    s = step(s, (i % 7) < 3, 16);
    out.push(s.zone, s.fish, s.progress);
  }
  return out;
};
const tA = trace(2024), tB = trace(2024), tC = trace(2025);
check('same seed reproduces the exact same run', JSON.stringify(tA) === JSON.stringify(tB));
check('a different seed diverges', JSON.stringify(tA) !== JSON.stringify(tC));

// step is pure: passing a state twice does not corrupt it.
const before = { zone: s0.zone, fish: s0.fish, progress: s0.progress };
step(s0, true, 16); step(s0, false, 16);
check('step never mutates the state you pass in',
  s0.zone === before.zone && s0.fish === before.fish && s0.progress === before.progress,
  `zone ${s0.zone.toFixed(4)} fish ${s0.fish.toFixed(4)} progress ${s0.progress}`);

// ── 5. difficultyFor: species temperament, with a sane default. ──
check('moonfish is easy (0.25)', difficultyFor('moonfish') === 0.25, String(difficultyFor('moonfish')));
check('stardust-salmon is fair (0.45)', difficultyFor('stardust-salmon') === 0.45);
check('comet-trout is tricky (0.65)', difficultyFor('comet-trout') === 0.65);
check('nebula-marlin is brutal (0.85)', difficultyFor('nebula-marlin') === 0.85);
check('unknown fish falls back to 0.5', difficultyFor('glowfin') === 0.5 && difficultyFor(undefined) === 0.5);

// ── 6. A scripted "follow the fish" input catches an easy fish within 12 s of
//    steps (750 frames at 16 ms). The controller is honest: it only knows where
//    the bar and the fish are — it steers the bar's center onto the fish. ──
const followTheFish = (difficulty, seed) => {
  let s = createFishing({ difficulty, seed });
  let i = 0;
  while (s.done === null && i < 750) {
    const hold = s.zone + BAR / 2 < s.fish;   // bar center below the fish → lift
    s = step(s, hold, 16);
    i++;
  }
  return { done: s.done, steps: i, state: s };
};
const easy = followTheFish(0.25, 1);
check('a "follow the fish" player catches the easy fish within 12 s of steps',
  easy.done === 'caught' && easy.steps <= 750, `${easy.done} after ${easy.steps} steps`);
check('the catch registers as done: caught, progress 1', easy.state.done === 'caught' && easy.state.progress === 1, `progress ${easy.state.progress.toFixed(3)}`);

// and the easy fish keeps being catchable across seeds — the feel is learnable,
// not a coin flip.
let easyCaught = 0;
for (let seed = 1; seed <= 20; seed++) if (followTheFish(0.25, seed).done === 'caught') easyCaught++;
check('the easy fish is catchable across 20 seeds', easyCaught === 20, `${easyCaught}/20 caught`);

// ── 7. Doing nothing lets a hard fish escape — the minigame has real teeth. ──
const idle = (difficulty, seed) => {
  let s = createFishing({ difficulty, seed });
  let i = 0;
  while (s.done === null && i < 1500) { s = step(s, false, 16); i++; }
  return { done: s.done, steps: i };
};
const marlin = idle(0.85, 1);
check('ignoring a nebula-marlin lets it escape', marlin.done === 'escaped', `${marlin.done} after ${marlin.steps} steps`);
let idleEscapes = 0;
for (let seed = 1; seed <= 20; seed++) if (idle(0.85, seed).done === 'escaped') idleEscapes++;
check('a hard fish escapes under idle hands across 20 seeds', idleEscapes === 20, `${idleEscapes}/20 escaped`);

// ── 8. Progress moves both ways: reeling in while the fish is in the zone,
//    slipping when it is not. ──
const holdForever = () => {
  let s = createFishing({ difficulty: 0.25, seed: 4 });
  const out = [];
  for (let i = 0; i < 60; i++) { s = step(s, i % 2 === 0, 16); out.push(s.progress); }
  return out;
};
const prog = holdForever();
check('progress moves during play (not frozen)', prog[0] !== prog[prog.length - 1], `${prog[0].toFixed(4)} -> ${prog[prog.length - 1].toFixed(4)}`);
check('progress never leaves [0, 1]', prog.every((p) => p >= 0 && p <= 1));
check('done === null while progress is mid-bar', createFishing({ seed: 4 }).done === null);

// ── 9. dt scaling: one 64 ms hitch advances the world like four 16 ms frames
//    (same physics, not four times the jerk). ──
const longFrame = step(createFishing({ seed: 8 }), false, 64);
let acc = createFishing({ seed: 8 });
for (let i = 0; i < 4; i++) acc = step(acc, false, 16);
check('a 64 ms frame tracks four 16 ms frames (within a step)',
  Math.abs(longFrame.zone - acc.zone) < 0.01 && Math.abs(longFrame.progress - acc.progress) < 0.002,
  `zone ${longFrame.zone.toFixed(4)} vs ${acc.zone.toFixed(4)}`);

console.log(failures === 0 ? '\nPASS: fishing minigame model' : `\nFAIL: ${failures} fishing minigame checks`);
process.exit(failures === 0 ? 0 : 1);
