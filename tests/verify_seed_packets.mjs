// verify_seed_packets.mjs — seed-packet shop items: each crop has its own
// seed id, bought at round(cr * 0.4) (min 5), planting consumes the crop seed
// first and falls back to generic 'seeds'.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { SHOP_PRICES, CROP_INFO } = require(path.join(__dirname, '..', 'server', 'rooms', 'FarmRoom.js'));
const { FarmEnv, ITEMS } = require(path.join(__dirname, '..', 'rl', 'env_core.cjs'));
const { ITEMS: catalog } = await import(path.join(__dirname, '..', 'client', 'systems', 'ItemCatalog.js'));

let pass = 0, fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) pass++; else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

const crops = Object.keys(CROP_INFO);
const seedIds = crops.map((c) => `seed-${c}`);

console.log('== Seed packet prices ==');
for (const crop of crops) {
  const expected = Math.max(5, Math.round(CROP_INFO[crop].cr * 0.4));
  check(`price seed-${crop}`, SHOP_PRICES[`seed-${crop}`] === expected,
    `expected ${expected}, got ${SHOP_PRICES[`seed-${crop}`]}`);
}

console.log('== Seed ids in RL observation vector ==');
for (const id of seedIds) {
  check(`ITEMS contains ${id}`, ITEMS.includes(id));
}
// appended after the original vocabulary (later batches append more after them)
const firstSeed = ITEMS.indexOf(seedIds[0]);
check('seeds appended after the original vocabulary', firstSeed > ITEMS.indexOf('flowers') && ITEMS.slice(firstSeed, firstSeed + 6).join(',') === seedIds.join(','));

console.log('== ItemCatalog entries ==');
for (const crop of crops) {
  const id = `seed-${crop}`;
  const entry = catalog[id];
  const label = `${crop.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')} Seeds`;
  check(`catalog ${id} exists`, !!entry);
  if (entry) {
    check(`catalog ${id} category/icon/label`,
      entry.category === 'seed' && entry.icon === 'item.seeds' && entry.label === label,
      `got category=${entry.category} icon=${entry.icon} label=${entry.label}`);
  }
}

console.log('== Buy and plant moon-melon consumes seed-moon-melon ==');
{
  const env = new FarmEnv({ seed: 7 });
  env.reset({ seed: 7 });
  env.step({ type: 'equip', tool: 'hoe' });
  env.step({ type: 'till', tileX: 0, tileY: 0 });
  const buy = env.step({ type: 'buy', item: 'seed-moon-melon', quantity: 1 });
  check('buy seed-moon-melon ok', buy.info.ok === true);
  const p = env.player();
  check('moon-melon seed in inventory', (p.inventory.get('seed-moon-melon') || 0) === 1);
  const beforeSeeds = p.inventory.get('seeds') || 0;
  const plant = env.step({ type: 'plant', tileX: 0, tileY: 0, crop: 'moon-melon' });
  check('plant ok', plant.info.ok === true);
  const after = env.player();
  check('seed-moon-melon consumed', (after.inventory.get('seed-moon-melon') || 0) === 0);
  check('generic seeds untouched', (after.inventory.get('seeds') || 0) === beforeSeeds);
}

console.log('== Plant with only generic seeds still works ==');
{
  const env = new FarmEnv({ seed: 8 });
  env.reset({ seed: 8 });
  env.step({ type: 'equip', tool: 'hoe' });
  env.step({ type: 'till', tileX: 0, tileY: 0 });
  const p = env.player();
  const beforeSeeds = p.inventory.get('seeds') || 0;
  const plant = env.step({ type: 'plant', tileX: 0, tileY: 0, crop: 'moon-melon' });
  check('plant with generic seeds ok', plant.info.ok === true);
  const after = env.player();
  check('generic seeds consumed', (after.inventory.get('seeds') || 0) === beforeSeeds - 1);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} (${pass} checks passed, ${fail} failed)`);
process.exit(fail === 0 ? 0 : 1);
