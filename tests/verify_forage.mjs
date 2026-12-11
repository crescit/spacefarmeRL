// verify_forage.mjs — FORAGE IS DETERMINISTIC, SEASON-MATCHED, AND CAPPED.
// The shared forage service (shared/forage.js) picks distinct spots from the
// walkable candidate list using a seeded PRNG of (seed, day).
import pkg from '../shared/forage.js';
const { FORAGE, FORAGE_PRICE, forageSpots, forageKey } = pkg;

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// Candidate pool: walkable colony hexes.
const candidates = [];
for (let x = 0; x < 12; x++) {
  for (let y = 0; y < 12; y++) candidates.push({ x, y });
}

// 1. Determinism: same inputs produce the same spots.
const a = forageSpots(7, 42, 0, candidates, 6);
const b = forageSpots(7, 42, 0, candidates, 6);
check('same inputs produce same spots', JSON.stringify(a) === JSON.stringify(b));

// 2. Distinct spots (no duplicate coordinates).
const keys = a.map(s => `${s.x},${s.y}`);
check('spots are distinct', new Set(keys).size === keys.length);

// 3. Items match the season list.
for (let season = 0; season < 4; season++) {
  const spots = forageSpots(11, 17, season, candidates, 6);
  const ok = spots.every(s => FORAGE[season].includes(s.item));
  check(`season ${season} items match season list`, ok, spots.map(s => s.item).join(','));
}

// 4. Count capped by candidates (fewer candidates than count).
const small = candidates.slice(0, 3);
const capped = forageSpots(5, 9, 2, small, 6);
check('count capped by candidates', capped.length === small.length, `${capped.length} spots from ${small.length} candidates`);

// 5. Spots are drawn from the candidate list.
const inCandidates = a.every(s => candidates.some(c => c.x === s.x && c.y === s.y));
check('spots come from candidates', inCandidates);

// 6. FORAGE_PRICE covers every item and ranges 25..60.
const allItems = Object.values(FORAGE).flat();
for (const item of allItems) {
  const p = FORAGE_PRICE[item];
  check(`price for ${item} in 25..60`, typeof p === 'number' && p >= 25 && p <= 60, `${p}`);
}

// 7. forageKey is stable.
check('forageKey stable', forageKey(42, 3, 4) === forageKey(42, 3, 4) && forageKey(42, 3, 4) === 'forage-42-3-4');

if (failures) {
  console.error(`\nFORAGE: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nFORAGE: all checks passed');
