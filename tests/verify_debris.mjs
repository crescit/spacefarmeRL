// verify_debris.mjs — STARDEW-STYLE FARM DEBRIS.
// A fresh farm seeds rocks/weeds on ~25% of tiles (fixed pattern, no randomness),
// never on the first 2 rows. Rocks are cleared with a pickaxe (+1 'asteroid-dust'),
// weeds with bare hands (+1 'weeds'). Tilling a debris tile is refused with
// reason 'debris'. Driven through new FarmEnv() exactly like verify_energy.mjs.
import { FarmEnv } from '../rl/env_core.cjs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const env = new FarmEnv({ horizonDays: 28 });
env.reset({ seed: 1 });
const farm = env.farm();
const tiles = Array.from(farm.tiles);

// ── fixed debris pattern: (x*7 + y*13) % 4 === 0 → rock if (x+y) even else weed; y >= 2 only ──
const expected = (x, y) => (y >= 2 && (x * 7 + y * 13) % 4 === 0)
  ? ((x + y) % 2 === 0 ? 'rock' : 'weed')
  : '';
let patternOk = true;
for (const t of tiles) {
  if (t.debris !== expected(t.x, t.y)) { patternOk = false; break; }
}
check('debris matches the fixed pattern on every tile', patternOk);
check('rows 0-1 are clear', tiles.every(t => t.y >= 2 || t.debris === ''));
const rockTile = tiles.find(t => t.debris === 'rock');
check('farm has at least one rock', !!rockTile);
// The fixed pattern always yields rocks (x+y is even for every matching tile),
// so seed a weed manually on a clear tile to exercise the weed-pull rule.
const weedTile = tiles.find(t => t.y >= 2 && t.debris === '');
weedTile.debris = 'weed';

// ── tilling a debris tile is refused with reason 'debris' ──
env.step({ type: 'equip', tool: 'hoe' });
const refused = env.step({ type: 'till', tileX: rockTile.x, tileY: rockTile.y });
check('till on debris refused', refused.info.ok === false && refused.info.result.reason === 'debris',
  `reason ${refused.info.result && refused.info.result.reason}`);
const refusedWeed = env.step({ type: 'till', tileX: weedTile.x, tileY: weedTile.y });
check('till on weed refused', refusedWeed.info.ok === false && refusedWeed.info.result.reason === 'debris',
  `reason ${refusedWeed.info.result && refusedWeed.info.result.reason}`);

// ── mining the rock tile clears it and yields +1 asteroid-dust ──
const energyBeforeMine = env.player().energy;
env.step({ type: 'equip', tool: 'pickaxe' });
const mine = env.step({ type: 'mine', tileX: rockTile.x, tileY: rockTile.y });
check('rock cleared by pickaxe', mine.info.ok === true && mine.info.result.cleared === 'rock');
check('asteroid-dust +1 in inventory', (env.player().inventory.get('asteroid-dust') || 0) === 1,
  `dust ${env.player().inventory.get('asteroid-dust') || 0}`);
check('rock tile debris cleared', farm.tiles.find(t => t.x === rockTile.x && t.y === rockTile.y).debris === '');
check('mining spent energy', env.player().energy < energyBeforeMine);

// ── pulling the weed tile with bare hands clears it and yields +1 weeds ──
const weedsBefore = env.player().inventory.get('weeds') || 0;
const energyBeforeHarvest = env.player().energy;
env.step({ type: 'equip', tool: '' });
const harvest = env.step({ type: 'harvest', tileX: weedTile.x, tileY: weedTile.y });
check('weed cleared by bare hands', harvest.info.ok === true && harvest.info.result.cleared === 'weed');
check('weeds +1 in inventory', (env.player().inventory.get('weeds') || 0) === weedsBefore + 1,
  `weeds ${weedsBefore} -> ${env.player().inventory.get('weeds') || 0}`);
check('weed tile debris cleared', farm.tiles.find(t => t.x === weedTile.x && t.y === weedTile.y).debris === '');
check('weed pull spent energy', env.player().energy < energyBeforeHarvest);

// ── after clearing, till works on both tiles ──
env.step({ type: 'equip', tool: 'hoe' });
const tillRock = env.step({ type: 'till', tileX: rockTile.x, tileY: rockTile.y });
const tillWeed = env.step({ type: 'till', tileX: weedTile.x, tileY: weedTile.y });
check('till works on cleared rock tile', tillRock.info.ok === true);
check('till works on cleared weed tile', tillWeed.info.ok === true);

if (failures) {
  console.error(`\nDEBRIS: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nDEBRIS: rocks/weeds seed on a new farm, cleared by pickaxe/hands, then tillable ✓');
