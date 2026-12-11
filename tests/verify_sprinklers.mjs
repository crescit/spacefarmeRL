// verify_sprinklers.mjs — SPRINKLERS: craft, place, overnight irrigation.
// Drives new FarmEnv() exactly like verify_shipping_rules.mjs.
import { FarmEnv } from '../rl/env_core.cjs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const env = new FarmEnv({ horizonDays: 28 });
env.reset({ seed: 1 });

// ── craft refused without ore ──
const refused = env.step({ type: 'craft', recipe: 'sprinkler' });
check('craft refused without ore', refused.info.ok === false && refused.info.result && refused.info.result.reason === 'need-ingredients',
  `reason ${refused.info.result && refused.info.result.reason}`);
check('no sprinkler in inventory after refused craft', (env.player().inventory.get('sprinkler') || 0) === 0);

// ── craft with ore: 2 nickel-iron + 1 silicon-carbide → 1 sprinkler ──
env.player().inventory.set('nickel-iron', 2);
env.player().inventory.set('silicon-carbide', 1);
const crafted = env.step({ type: 'craft', recipe: 'sprinkler' });
check('craft ok with ore', crafted.info.ok === true && crafted.info.result && crafted.info.result.item === 'sprinkler',
  `result ${JSON.stringify(crafted.info.result)}`);
check('ore consumed (2 nickel-iron, 1 silicon-carbide)',
  (env.player().inventory.get('nickel-iron') || 0) === 0 && (env.player().inventory.get('silicon-carbide') || 0) === 0);
check('sprinkler in inventory', (env.player().inventory.get('sprinkler') || 0) === 1);

// ── place the sprinkler on an empty, debris-free tile ──
env.step({ type: 'equip', tool: 'hoe' });
// tile (1,1): row 1 is clear of debris
const place = env.step({ type: 'place', tileX: 1, tileY: 1 });
check('place ok on empty tile', place.info.ok === true, `result ${JSON.stringify(place.info.result)}`);
check('sprinkler consumed from inventory', (env.player().inventory.get('sprinkler') || 0) === 0);

// placing on the same tile again is refused (already-sprinkler)
const again = env.step({ type: 'place', tileX: 1, tileY: 1 });
check('re-place on sprinkler tile refused', again.info.ok === false && again.info.result && again.info.result.reason === 'already-sprinkler',
  `reason ${again.info.result && again.info.result.reason}`);

// ── the sprinkler tile itself cannot be tilled ──
const till = env.step({ type: 'till', tileX: 1, tileY: 1 });
check('sprinkler tile refuses till', till.info.ok === false && till.info.result && till.info.result.reason === 'sprinkler',
  `reason ${till.info.result && till.info.result.reason}`);

// ── plant the four orthogonal neighbours ──
const neighbours = [[0, 1], [2, 1], [1, 0], [1, 2]];
for (const [x, y] of neighbours) {
  const t = env.step({ type: 'till', tileX: x, tileY: y });
  check(`till neighbour (${x},${y})`, t.info.ok === true);
  const p = env.step({ type: 'plant', tileX: x, tileY: y, crop: 'space-wheat' });
  check(`plant neighbour (${x},${y})`, p.info.ok === true);
}

// ── next morning: sprinkler waters the four neighbours ──
env.step({ type: 'advance' });
const farm = env.farm();
const byPos = (x, y) => farm.tiles.find(t => t.x === x && t.y === y);
for (const [x, y] of neighbours) {
  const tile = byPos(x, y);
  check(`neighbour (${x},${y}) watered after advance`, tile && tile.watered === true, `watered ${tile && tile.watered}`);
}
const sprinklerTile = byPos(1, 1);
check('sprinkler tile itself stays unwatered', sprinklerTile && sprinklerTile.watered === false);

console.log(failures === 0 ? 'PASS' : `FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
