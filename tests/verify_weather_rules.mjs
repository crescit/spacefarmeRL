// verify_weather_rules.mjs — B-612 WEATHER RULES (deterministic, seed-driven).
// The room drives weather via shared/weather.js (weatherFor/watersCrops) keyed
// to weatherSeed — never the shared random stream. Rain/storm water crops
// overnight; winter never rains; forecast mirrors tomorrow's draw.
import { FarmEnv } from '../rl/env_core.cjs';
import pkg from '../shared/weather.js';
const { weatherFor, watersCrops } = pkg;

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. Seed 7, plant a tile and do NOT water it; advance until a rain day appears.
const env = new FarmEnv({ horizonDays: 130 });
env.reset({ seed: 7 });
env.step({ type: 'equip', tool: 'hoe' });
env.step({ type: 'till', tileX: 0, tileY: 0 });
env.step({ type: 'plant', tileX: 0, tileY: 0, crop: 'space-wheat' });

let rainDay = null;
let rainWatered = false;
let winterRain = 0;
let forecastOk = true;
for (let i = 0; i < 40; i++) {
  env.step({ type: 'advance' });
  const st = env.room.state;
  const tile = env.farm().tiles.find((t) => t.x === 0 && t.y === 0);
  // forecast must equal the next day's weather draw
  const nextSeason = env.room.calendar ? env.room.calendar.seasonIndex(st.day + 1) : 0;
  const festivalTomorrow = !!env.room.calendar.festivalForDay(st.day + 1);
  if (st.forecast !== weatherFor(7, st.day + 1, nextSeason, festivalTomorrow)) forecastOk = false;
  if (watersCrops(st.weather)) {
    if (tile.type === 'seeded' || tile.type === 'growing') {
      if (tile.watered && rainDay === null) {
        rainDay = st.day;
        rainWatered = tile.watered;
      }
    }
  }
  if (st.season === 3 && st.weather === 'rain') winterRain++;
}
check('a rain (or storm) day occurs within 40 days', rainDay !== null, rainDay ? `day ${rainDay}` : 'none found');
check('on the rain day the tile is watered without a water action', rainDay !== null && rainWatered);
check('winter days never report rain', winterRain === 0, `${winterRain} rain days in winter`);
check('state.forecast equals the next day\'s weather', forecastOk);

// 2. The weather sequence for seed 7 is identical across two fresh envs.
const seq = [];
for (const seed of [7, 7]) {
  const e = new FarmEnv({ horizonDays: 40 });
  e.reset({ seed });
  const s = [];
  for (let i = 0; i < 40; i++) {
    e.step({ type: 'advance' });
    s.push(e.room.state.weather);
  }
  seq.push(s);
}
check('weather sequence for seed 7 identical across two fresh envs', JSON.stringify(seq[0]) === JSON.stringify(seq[1]));

// 3. Winter coverage: advance far enough to reach winter and confirm no rain.
const winter = new FarmEnv({ horizonDays: 130 });
winter.reset({ seed: 7 });
let sawWinter = false;
let winterBad = 0;
for (let i = 0; i < 120; i++) {
  winter.step({ type: 'advance' });
  const st = winter.room.state;
  if (st.season === 3) {
    sawWinter = true;
    if (st.weather === 'rain') winterBad++;
  }
}
check('winter was reached and never reports rain', sawWinter && winterBad === 0, `winter rain days: ${winterBad}`);

if (failures) {
  console.error(`\nWEATHER RULES: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nWEATHER RULES: seed-driven skies, rain waters crops, winter stays dry ✓');
