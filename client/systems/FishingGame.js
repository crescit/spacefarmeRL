// client/systems/FishingGame.js — SF107: the fishing minigame MODEL (pure, deterministic).
// Stardew's hook is the minigame: a green catch bar chases a darting fish along a
// vertical track. This file is the rules only — no Phaser, no DOM, no network.
// The server still decides WHICH fish you catch (FarmRoom `fish` handler);
// this model decides whether your cast SUCCEEDS. SF108 draws it on screen.
//
// Everything here is deterministic: one seed → one run. Same inputs, same
// outcome, so tests (and replays) can assert exact trajectories.
//
// Colony palette note for SF108 (the renderer, not here): the catch bar reads
// teal (0x39c5bb), the fish amber (#ffe9a0), the track slate (0x1d2138), and the
// progress fill cream (0xf8e7c8) — no fantasy wood, no rust.

// Deterministic PRNG (mulberry32 — the same family shared/weather.js uses).
function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Species temperament. Harder fish are twitchier and travel farther between
//    targets, so the bar has to work harder to stay on them. ──
const DIFFICULTY = {
  'moonfish': 0.25,
  'stardust-salmon': 0.45,
  'comet-trout': 0.65,
  'nebula-marlin': 0.85,
};

export function difficultyFor(fishId) {
  return DIFFICULTY[fishId] ?? 0.5;
}

const FISH_MIN = 0.02;   // the fish never hugs the exact rail
const FISH_MAX = 0.98;

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

// Pick a new fish target position from the seeded PRNG. At low difficulty the
// fish drifts gently (targets near its current spot); at high difficulty it
// darts across the whole track.
function nextFishTarget(state) {
  const d = state.difficulty;
  const span = 0.3 + 0.6 * d;                 // how far a dart can reach
  const center = FISH_MIN + span / 2;
  const lo = clamp(state.fish - span / 2, FISH_MIN, Math.min(FISH_MAX, center + span / 2));
  const hi = clamp(state.fish + span / 2, Math.max(FISH_MIN, center - span / 2), FISH_MAX);
  let target = lo + state.rng() * (hi - lo);
  // bias the darts toward the far side of the track at higher difficulty so the
  // bar has to cross open water (the feel: a marlin bolts, a moonfish drifts)
  if (d > 0.5 && state.rng() < 0.35) {
    target = state.fish < 0.5 ? FISH_MAX - state.rng() * 0.2 : FISH_MIN + state.rng() * 0.2;
  }
  state.fishTarget = clamp(target, FISH_MIN, FISH_MAX);
  return state.fishTarget;
}

// ── The catch bar's motion. Holding accelerates it UP, releasing lets it FALL —
//    the Stardew feel: you are piloting a heavy bucket, not teleporting a cursor.
//    Gentle bounce at 0 and at 1 - barHeight so the bar never sticks or snaps. ──
function stepZone(state, holding, dt) {
  const s = 1 / 16;                       // dt is in ms; 16 ms is one "step unit"
  if (holding) {
    state.zoneV += 0.0018 * dt * s;       // accelerate upward while held
  } else {
    state.zoneV -= 0.0016 * dt * s;       // gravity while released
  }
  const cap = 0.024;                      // terminal speed either way
  state.zoneV = clamp(state.zoneV, -cap, cap);
  state.zone += state.zoneV * dt * s;

  const top = 1 - state.barHeight;
  // Gentle bounce: the rail reverses the velocity (damped) and, when a long
  // frame buries the bar into the rail in one integration, resets its position —
  // so what leaves the bounce always leaves moving AWAY from the rail, never
  // hovering on it. (zoneV after a bounce keeps its sign for the rest of the
  // frame, so a short frame at the rail still steps off it next frame.)
  if (state.zone > top) {
    state.zone = top;
    // bounce down, damped — with the same one-frame-of-thrust floor so a bar
    // resting on the ceiling rail is pushed clear of it next frame.
    state.zoneV = -Math.max(Math.abs(state.zoneV) * 0.45, 0.0019);
  }
  if (state.zone < 0) {
    state.zone = 0;
    // bounce up, damped — but at least one frame's worth of gravity, so a
    // resting-on-the-rail bar is pushed clear of it next frame instead of
    // jittering at v≈0 (gravity per frame otherwise beats the damped impulse).
    state.zoneV = Math.max(Math.abs(state.zoneV) * 0.45, 0.0017);
  }
  state.zone = clamp(state.zone, 0, top);
  return state;
}

// ── One frame. dt is in milliseconds (the caller's frame delta; default 16).
//    Returns a NEW state object — no mutation — so the caller can keep the old
//    one for interpolation, undo, or tests. ──
export function step(state, holding, dt = 16) {
  const ms = clamp(dt, 0, 200);           // one big hitch is clamped, not exploded
  const s = ms / 16;

  const next = {
    ...state,
    zone: state.zone,
    zoneV: state.zoneV,
    fish: state.fish,
    fishTarget: state.fishTarget,
    progress: state.progress,
    done: state.done,
    rng: state.rng,
  };

  if (next.done !== null) return next;    // the minigame is over: freeze everything

  // 1) the bar
  stepZone(next, holding, ms);

  // 2) the fish: drift toward its target, re-pick targets more often and farther
  //    at higher difficulty
  next.fish += clamp(next.fishTarget - next.fish, -0.006 * s, 0.006 * s);
  if (next.rng() < (0.006 + 0.03 * next.difficulty) * s) nextFishTarget(next);

  // 3) progress: in the zone you reel it in, out of the zone it slips
  const inZone = next.fish >= next.zone && next.fish <= next.zone + next.barHeight;
  next.progress += (inZone ? 0.0035 : -0.0025) * s;
  next.progress = clamp(next.progress, 0, 1);

  if (next.progress >= 1) next.done = 'caught';
  else if (next.progress <= 0) next.done = 'escaped';
  return next;
}

export function createFishing({ difficulty = 0.5, seed = 1, barHeight = 0.22 } = {}) {
  const state = {
    difficulty,
    barHeight,
    zone: 0.5 - barHeight / 2,   // the bar starts centered on the track
    zoneV: 0,
    fish: 0.5,
    fishTarget: 0.5,
    progress: 0.3,
    done: null,
    rng: mulberry32(seed >>> 0),
  };
  nextFishTarget(state);          // roll the first target so step 1 already moves
  return state;
}
