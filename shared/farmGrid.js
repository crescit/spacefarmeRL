// shared/farmGrid.js — SF114: the ONE coordinate bridge between the planet map
// and the server's 8x8 farm plot. Single source of truth.
//
// The planet map lays out a big soil field (every 'soil'/'soil_b' map tile);
// the server owns an 8x8 farm plot whose tiles are x,y 0-7. A hoe swing at map
// tile (mx,my) must name the SAME square the server's farm holds — otherwise
// only the 4x4 overlap at map (4-7, 4-7) ever records and debris lands in the
// wrong place. Both sides read this module, so they can never disagree.
//
// Loads everywhere:
//   - Node (CommonJS):      const { FARM_ORIGIN, FARM_SIZE, toServer, toMap } = require('../shared/farmGrid.js');
//   - Browser (plain script): <script src="shared/farmGrid.js"> → window.SpaceFarmerFarmGrid
//   - ESM client wrapper:     the scene imports the UMD global (see PlanetScene.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SpaceFarmerFarmGrid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // The 8x8 plot's top-left corner in MAP coordinates: map (4,4) is server (0,0).
  const FARM_ORIGIN = { x: 8, y: 7 };   // clear of the barn (map 4-7, 4-7) and the farm fence edges
  const FARM_SIZE = 8;

  // Map tile → server tile. Returns { x, y } (0-7) when the map tile lies
  // inside the plot, or null when it is outside it (locked soil, forest, lake).
  function toServer(mx, my) {
    const x = mx - FARM_ORIGIN.x;
    const y = my - FARM_ORIGIN.y;
    if (x < 0 || y < 0 || x >= FARM_SIZE || y >= FARM_SIZE) return null;
    return { x, y };
  }

  // Server tile → map tile. Returns { x, y } in map coordinates; server tiles
  // are always 0-7 so this never misses the plot.
  function toMap(sx, sy) {
    return { x: sx + FARM_ORIGIN.x, y: sy + FARM_ORIGIN.y };
  }

  return { FARM_ORIGIN, FARM_SIZE, toServer, toMap };
});
