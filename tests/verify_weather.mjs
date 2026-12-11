// verify_weather.mjs — WEATHER IS ONE AUTHORITY (deterministic, seed-driven).
// The shared weather service (shared/weather.js) is the single source of truth
// for B-612 skies; server, client and RL mirror all read the same draws.
import pkg from '../shared/weather.js';
const { WEATHER, weatherFor, forecast, watersCrops, forecastLine } = pkg;

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. Determinism: same inputs produce same output.
const a = weatherFor(7, 42, 0, false);
const b = weatherFor(7, 42, 0, false);
check('same inputs produce same weather', a === b, `${a} vs ${b}`);

// 2. Festival and day 1 are always sunny.
check('festival day is sun', weatherFor(3, 55, 1, true) === 'sun');
check('day 1 is sun', weatherFor(3, 1, 3, false) === 'sun');
check('forecast day 2 (tomorrow of day 1) is sun', forecast(3, 1, 3, false) === 'sun');

// 3. Spring (season 0) rain rate over seeds 1..50 x days 2..121 stays in 0.22..0.38.
let rain = 0, total = 0;
for (let seed = 1; seed <= 50; seed++) {
  for (let day = 2; day <= 121; day++) {
    if (weatherFor(seed, day, 0, false) === 'rain') rain++;
    total++;
  }
}
const rate = rain / total;
check('spring rain rate within 0.22..0.38', rate >= 0.22 && rate <= 0.38, `${rate.toFixed(3)} (${rain}/${total})`);

// 4. Winter (season 3) never rains — only snow or sun.
let winterRain = 0;
for (let seed = 1; seed <= 50; seed++) {
  for (let day = 2; day <= 121; day++) {
    if (weatherFor(seed, day, 3, false) === 'rain') winterRain++;
  }
}
check('winter never rains (only snow/sun)', winterRain === 0, `${winterRain} rain days`);

// 5. watersCrops flags rain and storm only.
check('rain waters crops', watersCrops('rain') === true);
check('storm waters crops', watersCrops('storm') === true);
check('sun does not water crops', watersCrops('sun') === false);
check('snow does not water crops', watersCrops('snow') === false);

// 6. Every forecastLine is non-empty.
for (const w of WEATHER) {
  const line = forecastLine(w);
  check(`forecastLine(${w}) non-empty`, typeof line === 'string' && line.trim().length > 0, line);
}

// 7. Forecast reflects tomorrow's draw.
check('forecast = weatherFor(day+1)', forecast(9, 10, 2, false) === weatherFor(9, 11, 2, false));

if (failures) {
  console.error(`\nWEATHER: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nWEATHER: deterministic B-612 skies, one authority — humans and agents agree ✓');
