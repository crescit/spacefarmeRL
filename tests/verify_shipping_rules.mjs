// verify_shipping_rules.mjs — STARDEW-STYLE SHIPPING BIN.
// The shipping bin pays out overnight: goods placed in it settle into credits
// on the next day advance, exactly like a market sale — same fixed price, no
// immediate credit, no room for credits to move until the day turns. Driven
// through new FarmEnv() exactly like verify_energy.mjs.
import { FarmEnv } from '../rl/env_core.cjs';
import { SELL_PRICES } from '../server/rooms/FarmRoom.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const env = new FarmEnv({ horizonDays: 28 });
env.reset({ seed: 1 });
const wheatPrice = SELL_PRICES['space-wheat'];

// ── grow two space-wheat tiles: hoe, plant, water daily until mature ──
env.step({ type: 'equip', tool: 'hoe' });
env.step({ type: 'till', tileX: 0, tileY: 0 });
env.step({ type: 'till', tileX: 1, tileY: 0 });
env.step({ type: 'plant', tileX: 0, tileY: 0, crop: 'space-wheat' });
env.step({ type: 'plant', tileX: 1, tileY: 0, crop: 'space-wheat' });
env.step({ type: 'equip', tool: 'watering' });
for (let day = 0; day < 6; day++) {
  env.step({ type: 'fillWater' });
  env.step({ type: 'water', tileX: 0, tileY: 0 });
  env.step({ type: 'water', tileX: 1, tileY: 0 });
  env.step({ type: 'advance' });
}
env.step({ type: 'equip', tool: '' });
const h0 = env.step({ type: 'harvest', tileX: 0, tileY: 0 });
const h1 = env.step({ type: 'harvest', tileX: 1, tileY: 0 });
check('both wheat tiles harvested', h0.info.ok && h1.info.ok);
check('inventory holds 2 space-wheat', (env.player().inventory.get('space-wheat') || 0) === 2,
  `wheat ${env.player().inventory.get('space-wheat') || 0}`);

// ── ship one wheat: credits do NOT move, the item leaves inventory, bin value reported ──
const creditsBeforeShip = env.player().credits;
const ship = env.step({ type: 'ship', item: 'space-wheat', quantity: 1 });
check('ship ok', ship.info.ok === true);
check('binValue reported (price × count in bin)', ship.info.result.binValue === wheatPrice, `binValue ${ship.info.result.binValue}`);
check('credits unchanged by ship', env.player().credits === creditsBeforeShip, `${creditsBeforeShip} -> ${env.player().credits}`);
check('item leaves inventory', (env.player().inventory.get('space-wheat') || 0) === 1,
  `wheat ${env.player().inventory.get('space-wheat') || 0}`);
check('bin holds the shipped wheat', (env.player().shippingBin.get('space-wheat') || 0) === 1);

// ── next day advance: bin pays out exactly the sell price, bin is cleared ──
const creditsBeforeAdvance = env.player().credits;
env.step({ type: 'advance' });
const shipDelta = env.player().credits - creditsBeforeAdvance;
check('advance pays exactly the SELL_PRICES total', shipDelta === wheatPrice, `+${shipDelta} vs price ${wheatPrice}`);
check('shipping bin is cleared', !(env.player().shippingBin.get('space-wheat') || 0));

// ── shipping an unowned item is refused with need-item ──
const refused = env.step({ type: 'ship', item: 'moon-melon', quantity: 1 });
check('unowned ship refused', refused.info.ok === false && refused.info.result.reason === 'need-item', `reason ${refused.info.result && refused.info.result.reason}`);
const refusedQty = env.step({ type: 'ship', item: 'space-wheat', quantity: 2 });
check('over-qty ship refused with need-item', refusedQty.info.ok === false && refusedQty.info.result.reason === 'need-item', `reason ${refusedQty.info.result && refusedQty.info.result.reason}`);

// ── ship and sell pay the same total for the same item ──
const sellBefore = env.player().credits;
env.step({ type: 'sell', item: 'space-wheat', quantity: 1 });
const sellDelta = env.player().credits - sellBefore;
check('sell pays SELL_PRICES', sellDelta === wheatPrice, `sell +${sellDelta}`);
check('ship (via advance) paid SELL_PRICES', shipDelta === wheatPrice, `ship +${shipDelta}`);
check('ship and sell pay the same total', sellDelta === shipDelta, `sell ${sellDelta} vs ship ${shipDelta}`);

if (failures) {
  console.error(`\nSHIPPING RULES: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nSHIPPING RULES: bin pays overnight, same price as the market — humans and agents agree ✓');
