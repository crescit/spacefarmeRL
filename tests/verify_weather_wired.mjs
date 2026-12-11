// verify_weather_wired.mjs — Weather on screen (SF80): rain FX, HUD glyph, home TV forecast.
// Static checks on client/scenes/PlanetScene.js (the only scene touched by SF80).
import { readFileSync } from 'node:fs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const scene = readFileSync('client/scenes/PlanetScene.js', 'utf8');

// 1. fx.rain used for the rain/storm particle emitter
check('fx.rain emitter used (SF94 rain texture)', scene.includes("'fx.rain'"));

// 2. reducedMotion() guards the storm flash
const stormGuard = /weather === 'storm' && !reducedMotion\(\)/.test(scene);
check('reducedMotion() guards the storm flash', stormGuard);

// 3. 'tv' interaction point exists in the home room
const tvPoint = /put\([^)]*'int.terminal'[^)]*'tv'\)/.test(scene);
check("'tv' point exists in the home room (int.terminal)", tvPoint);

// 4. 'tv' action is handled inside _roomAction (with forecastLine dialogue)
const tvAction = /case 'tv':/.test(scene) && scene.includes('forecastLine(');
check("'tv' handled in _roomAction via forecastLine(state.forecast)", tvAction);

// 5. 'tv' label registered in _roomPointLabel
check("_roomPointLabel has 'Watch the colony forecast' for tv",
  scene.includes("tv: 'Watch the colony forecast'"));

// 6. weather read from net.room.state.weather with offline weatherFor fallback
const serverRead = scene.includes('this.roomState && this.roomState.weather');
const offlineFallback = scene.includes('weatherFor(1, this.dayCount');
check('net.room.state.weather read (server-authoritative, SF95)', serverRead);
check('offline fallback weatherFor(1, dayCount, season, false)', offlineFallback);

// 7. weather glyph next to the HUD date
check('weather glyph element (clockWeather) in HUD clock panel', scene.includes('this.clockWeather'));

// 8. storm flash is screen-fixed (setScrollFactor(0))
const flashFixed = /this\.stormFlash[\s\S]*setScrollFactor\(0\)/.test(scene) || /this\.stormFlash = this\.add\.rectangle[\s\S]*setScrollFactor\(0\)/.test(scene);
check('stormFlash is screen-fixed (setScrollFactor(0))', flashFixed);

// 9. snow reuses the winter emitter (this.snow) for snow weather
check('snow weather reuses the winter snow emitter', scene.includes("weather === 'snow'") && scene.includes('this.snow'));

// 10. verify_screens_wired.mjs KNOWN_ACTIONS is NOT edited by the weather wiring
const screensTest = readFileSync('tests/verify_screens_wired.mjs', 'utf8');
check('KNOWN_ACTIONS in verify_screens_wired.mjs unchanged (tv NOT added there)', !/KNOWN_ACTIONS[\s\S]*tv/.test(screensTest.slice(0, screensTest.indexOf('KNOWN_ACTIONS') + 400)));

// 11. shared weather module wired via dual-load (globalThis.SpaceFarmerWeather / createRequire)
check('shared/weather.js dual-load fallback present', scene.includes('SpaceFarmerWeather') && scene.includes('createRequire'));

if (failures) {
  console.log(`FAIL — ${failures} check(s) failed.`);
  process.exit(1);
}
console.log('PASS — weather wired: FX rain, storm flash (reduced-motion guarded), snow reuse, HUD glyph, TV forecast.');
process.exit(0);
