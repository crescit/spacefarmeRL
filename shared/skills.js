// shared/skills.js — SF111: Stardew-style skills. Single source of truth.
// Loads everywhere:
//   - Node (CommonJS):      const { SKILLS, XP_TABLE, levelFor, perkFor } = require('../shared/skills.js');
//   - Browser (plain script): <script src="shared/skills.js"> → window.SpaceFarmerSkills
//   - ESM client:             reads window.SpaceFarmerSkills (same as SpaceFarmerWeather).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SpaceFarmerSkills = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SKILLS = ['farming', 'fishing', 'mining', 'foraging'];

  // cumulative xp needed for levels 1..10 (level 0 below 100 xp)
  const XP_TABLE = [100, 380, 770, 1300, 2150, 3300, 4800, 6900, 10000, 15000];

  // xp each kind of work earns (the server adds it on success)
  const XP_GAIN = { harvest: 12, fish: 18, rock: 6, forage: 7 };

  function levelFor(xp) {
    const v = Number(xp) || 0;
    let level = 0;
    for (let i = 0; i < XP_TABLE.length; i++) if (v >= XP_TABLE[i]) level = i + 1;
    return level;
  }

  // xp still needed for the next level, and progress 0..1 inside this level
  function progressFor(xp) {
    const v = Number(xp) || 0;
    const level = levelFor(v);
    if (level >= XP_TABLE.length) return { level, next: null, frac: 1 };
    const lo = level === 0 ? 0 : XP_TABLE[level - 1];
    const hi = XP_TABLE[level];
    return { level, next: hi, frac: Math.max(0, Math.min(1, (v - lo) / (hi - lo))) };
  }

  // the level-5 perk of each skill, or null below 5
  //   farming 5  → crop credits +10%
  //   fishing 5  → casting costs 2 less stamina
  //   mining 5   → +1 ore 20% of the time
  //   foraging 5 → double forage 20% of the time
  const PERKS = {
    farming: { level: 5, kind: 'cropBonus', value: 0.10, text: 'Level 5: crops pay 10% more' },
    fishing: { level: 5, kind: 'fishStamina', value: 2, text: 'Level 5: casting costs 2 less stamina' },
    mining: { level: 5, kind: 'extraOre', value: 0.20, text: 'Level 5: 20% chance of +1 ore' },
    foraging: { level: 5, kind: 'doubleForage', value: 0.20, text: 'Level 5: 20% chance to forage double' },
  };
  function perkFor(skill, level) {
    const p = PERKS[skill];
    if (!p || (Number(level) || 0) < p.level) return null;
    return { kind: p.kind, value: p.value, text: p.text };
  }
  function perkText(skill) { return PERKS[skill] ? PERKS[skill].text : ''; }

  return { SKILLS, XP_TABLE, XP_GAIN, levelFor, progressFor, perkFor, perkText };
});
