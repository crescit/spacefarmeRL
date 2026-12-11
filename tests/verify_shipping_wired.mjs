// verify_shipping_wired.mjs — SF96: the shipping bin is wired end-to-end.
// Static checks: DECOR carries decor.ship_bin inside FARM bounds, walkability
// stays ok, PlanetScene sends the 'ship' action, and NetworkSystem routes the
// 'ship' reply through the action-reply hook.
import fs from 'node:fs';
import { DECOR, FARM, verifyWalkability } from '../client/systems/MapData.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// 1. The bin exists in DECOR, anchored inside the farm bounds.
const bin = DECOR.find(d => d.tex === 'decor.ship_bin');
check('DECOR has decor.ship_bin', !!bin, bin ? `tile (${bin.x},${bin.y})` : 'missing');
if (bin) {
  check('decor.ship_bin sits inside FARM bounds',
    bin.x >= FARM.x0 && bin.x <= FARM.x1 && bin.y >= FARM.y0 && bin.y <= FARM.y1,
    `FARM x${FARM.x0}-${FARM.x1} y${FARM.y0}-${FARM.y1}`);
}

// 2. Walkability still passes (the bin is not blocking decor).
const report = verifyWalkability();
check('verifyWalkability() returns ok', report.ok === true,
  report.unreachable.length ? `unreachable: ${report.unreachable.join(', ')}` : 'ok');

// 3. PlanetScene sends the 'ship' action (offline-fallback + net.request).
const planet = fs.readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');
check('PlanetScene requests ship via net.request', planet.includes("net.request('ship'"));
check('PlanetScene handles the shipping bin interact (ship_bin)',
  planet.includes("decor.ship_bin"));
check('PlanetScene toasts the dawn-settlement line',
  planet.includes('Shipped — paid at dawn'));

// 4. NetworkSystem routes the 'ship' reply.
const netSys = fs.readFileSync(new URL('../client/systems/NetworkSystem.js', import.meta.url), 'utf8');
check("NetworkSystem routes the 'ship' reply",
  netSys.includes("this.room.onMessage('ship', (d) => routeReply('ship', d))"));
check("NetworkSystem routeReply fans 'ship' to onActionReply",
  netSys.includes("onActionReply") && netSys.includes("'ship'"));

if (failures) {
  console.error(`\nSHIPPING: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nSHIPPING: bin placed, walkable, wired to the server — paid at dawn ✓');
