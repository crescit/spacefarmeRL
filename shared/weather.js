// shared/weather.js — THE B-612 weather service. Single source of truth.
// Loads everywhere:
//   - Node (CommonJS):      const { WEATHER, weatherFor, forecast, watersCrops, forecastLine } = require('../shared/weather.js');
//   - Browser (plain script): <script src="shared/weather.js"> → window.SpaceFarmerWeather
//   - ESM client wrapper:     re-exports it.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SpaceFarmerWeather = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WEATHER = ['sun', 'rain', 'storm', 'snow'];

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

  function weatherFor(seed, day, season, isFestival) {
    if (isFestival || day === 1) return 'sun';
    const draw = mulberry32((seed * 100003 + day) >>> 0);
    const r = draw();
    if (season === 3) {
      return r < 0.25 ? 'snow' : 'sun';
    }
    if (season === 0 || season === 2) {
      return r < 0.30 ? 'rain' : 'sun';
    }
    if (season === 1) {
      if (r < 0.05) return 'storm';          // one third of the 15% rain band
      if (r < 0.15) return 'rain';
      return 'sun';
    }
    return 'sun';
  }

  function forecast(seed, day, season, isFestival) {
    return weatherFor(seed, day + 1, season, isFestival);
  }

  function watersCrops(w) {
    return w === 'rain' || w === 'storm';
  }

  function forecastLine(w) {
    switch (w) {
      case 'sun': return 'B-612 radio: clear skies over the colony — full sun for field work.';
      case 'rain': return 'B-612 radio: rain moving in — crops will get watered by the sky.';
      case 'storm': return 'B-612 radio: storm cell approaching — gusty winds, heavy rain, stay sharp.';
      case 'snow': return 'B-612 radio: snow expected — cold skies, no rain on the fields.';
      default: return 'B-612 radio: weather unknown — keep an eye on the sky.';
    }
  }

  return { WEATHER, weatherFor, forecast, watersCrops, forecastLine };
});
