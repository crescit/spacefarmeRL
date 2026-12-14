// verify_forage_rules.mjs — SF89 FORAGE SPOTS.
// Each day advance re-rolls six deterministic forage spots; picking a spot
// adds the item to inventory and removes the spot; picking the same spot
// twice is refused; forage items sell at their FORAGE_PRICE.
import { FarmEnv } from '../rl/env_core.cjs';
import { SELL_PRICES } from '../server/rooms/FarmRoom.js';
import pkg from '../shared/forage.js';
const { FORAGE_PRICE } = pkg;

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const env = new FarmEnv({ horizonDays: 28 });
env.reset({ seed: 1 });

// ── advance one day: today's forage spots appear ──
env.step({ type: 'advance' });
const obs = env.obs();
const forage = obs.forage || {};
const keys = Object.keys(forage);
check('forage spots spawned after advance', keys.length === 6, `${keys.length} spots`);
check('forage keys are forage-<day>-<x>-<y>', keys.every((k) => /^forage-\d+-\d+-\d+$/.test(k)), keys.join(', '));

// pick the first spot: item enters inventory, spot disappears
const key = keys[0];
const m = key.match(/^forage-(\d+)-(\d+)-(\d+)$/);
const x = Number(m[2]);
const y = Number(m[3]);
const item = forage[key];
const before = env.player().inventory.get(item) || 0;
const pick = env.step({ type: 'forage', x, y });
check('forage pick ok', pick.info.ok === true, `reason ${pick.info.result && pick.info.result.reason}`);
check('picked item added to inventory', (env.player().inventory.get(item) || 0) === before + 1,
  `${item} count ${env.player().inventory.get(item) || 0}`);
check('spot removed from forage map', !env.obs().forage[key], `key ${key}`);

// picking the same spot again is refused
const again = env.step({ type: 'forage', x, y });
check('second pick refused', again.info.ok === false && again.info.result && again.info.result.reason === 'no-forage',
  `reason ${again.info.result && again.info.result.reason}`);

// forage prices are in SELL_PRICES and the item sells at its FORAGE_PRICE
check('forage item price registered in SELL_PRICES', SELL_PRICES[item] === FORAGE_PRICE[item],
  `sell ${SELL_PRICES[item]} vs forage ${FORAGE_PRICE[item]}`);
const creditsBefore = env.player().credits;
env.step({ type: 'sell', item, quantity: 1 });
const delta = env.player().credits - creditsBefore;
check('forage item sells at FORAGE_PRICE', delta === FORAGE_PRICE[item], `+${delta}`);

if (failures) {
  console.error(`\nFORAGE RULES: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nFORAGE RULES: spots spawn daily, picks add the item and remove the spot, forage sells at price ✓');
