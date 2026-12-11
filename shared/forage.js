// shared/forage.js — THE B-612 forage service. Single source of truth.
// Loads everywhere:
//   - Node (CommonJS):      const { FORAGE, FORAGE_PRICE, forageSpots, forageKey } = require('../shared/forage.js');
//   - Browser (plain script): <script src="shared/forage.js"> → window.SpaceFarmerForage
//   - ESM client wrapper:     re-exports it.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SpaceFarmerForage = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORAGE = {
    0: ['star-blossom', 'dew-sprout'],
    1: ['sun-pod', 'glass-shell'],
    2: ['ember-cap', 'dusk-nut'],
    3: ['frost-lichen', 'ice-crystal'],
  };

  const FORAGE_PRICE = {
    'star-blossom': 25,
    'dew-sprout': 30,
    'sun-pod': 35,
    'glass-shell': 40,
    'ember-cap': 45,
    'dusk-nut': 50,
    'frost-lichen': 55,
    'ice-crystal': 60,
  };

  // Deterministic PRNG (mulberry32) keyed on (seed, day).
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

  function forageKey(day, x, y) {
    return `forage-${day}-${x}-${y}`;
  }

  function forageSpots(seed, day, season, candidates, count = 6) {
    if (!Array.isArray(candidates) || candidates.length === 0) return [];
    const seasonItems = FORAGE[season] || FORAGE[0];
    const n = Math.min(count, candidates.length);
    // Deterministic shuffle of candidates using a seeded PRNG of (seed, day).
    const draw = mulberry32((seed * 100003 + day) >>> 0);
    const order = candidates.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    const spots = [];
    for (let i = 0; i < n; i++) {
      const c = order[i];
      const itemIndex = Math.floor(draw() * seasonItems.length);
      spots.push({ x: c.x, y: c.y, item: seasonItems[itemIndex] });
    }
    return spots;
  }

  return { FORAGE, FORAGE_PRICE, forageSpots, forageKey };
});
