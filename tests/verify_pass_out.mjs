// verify_pass_out.mjs — SF87 PASS OUT AT 2 AM.
// When the colony clock reaches DAY_UNITS (2:00 AM), the sleeper passes out:
//   credits -= min(100, floor(credits * 0.1)),
//   next morning's energy is half the stamina ceiling (not the normal rest),
//   daySummary carries passedOut: true and the credits lost.
// A normal sleep before 2 AM still gives the full rest.
// Driven through new FarmEnv() exactly like verify_energy.mjs.
import { FarmEnv } from '../rl/env_core.cjs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const CLOCK_TICK = 22;
const DAY_UNITS = 880;
const TICKS_TO_2AM = Math.ceil(DAY_UNITS / CLOCK_TICK); // 40 cheap clocked actions

// ── A. Passing out at 2 AM: credit loss, half energy, daySummary flags ──
{
  const env = new FarmEnv({ horizonDays: 28 });
  env.reset({ seed: 1 });
  const p = env.player();
  p.credits = 200;
  const dayBefore = env.info ? null : null;
  // spam cheap clocked actions (equip) until the clock hits 2 AM
  let passoutStep = null;
  for (let i = 0; i < TICKS_TO_2AM; i++) {
    const r = env.step({ type: 'equip', tool: i % 2 ? 'hoe' : 'watering' });
    if (r.info.messages.some((m) => m.type === 'daySummary' && m.data && m.data.passedOut)) {
      passoutStep = r;
      break;
    }
  }
  check('clock reached 2 AM and passed out', !!passoutStep, 'daySummary with passedOut not seen');
  const after = env.player();
  const expectedLoss = Math.min(100, Math.floor(200 * 0.1)); // 20
  check('credits reduced by min(100, 10%)', after.credits === 200 - expectedLoss, `${after.credits} (lost ${expectedLoss})`);
  check('energy is half the stamina ceiling', after.energy === Math.floor((after.staminaMax || 100) / 2), `energy ${after.energy}, ceiling ${after.staminaMax}`);
  const sum = passoutStep && passoutStep.info.messages.find((m) => m.type === 'daySummary');
  check('daySummary carries passedOut: true', sum && sum.data.passedOut === true, JSON.stringify(sum && sum.data));
  check('daySummary carries the credits lost', sum && sum.data.creditsLost === expectedLoss, `creditsLost ${sum && sum.data.creditsLost}`);
  check('day advanced past 2 AM', passoutStep && passoutStep.info.day === 2, `day ${passoutStep && passoutStep.info.day}`);
}

// ── B. Credit loss capped at 100 ──
{
  const env = new FarmEnv({ horizonDays: 28 });
  env.reset({ seed: 1 });
  const p = env.player();
  p.credits = 1500;
  for (let i = 0; i < TICKS_TO_2AM; i++) env.step({ type: 'equip', tool: 'hoe' });
  const after = env.player();
  check('credit loss capped at 100', after.credits === 1500 - 100, `${after.credits}`);
}

// ── C. A normal sleep before 2 AM gives the full rest (no pass-out penalty) ──
{
  const env = new FarmEnv({ horizonDays: 28 });
  env.reset({ seed: 1 });
  const p = env.player();
  p.credits = 200;
  // drain some energy with real work, then rest early (clock is NOT at 2 AM)
  env.step({ type: 'equip', tool: 'hoe' });
  env.step({ type: 'till', tileX: 0, tileY: 0 });
  env.step({ type: 'till', tileX: 1, tileY: 0 });
  const energyBeforeRest = env.player().energy;
  const r = env.step({ type: 'advance' });
  const after = env.player();
  const rested = Math.min(after.staminaMax || 100, energyBeforeRest + 30);
  check('normal advance gives full rest (+30 toward ceiling)', after.energy === rested, `energy ${after.energy} (expected ${rested})`);
  check('normal advance does not pass out', !after.passedOut, `passedOut ${after.passedOut}`);
  const sum = r.info.messages.find((m) => m.type === 'daySummary');
  check('daySummary reports passedOut: false with no loss', sum && sum.data.passedOut === false && sum.data.creditsLost === 0, JSON.stringify(sum && sum.data));
  check('credits untouched by a normal sleep', after.credits === 200, `${after.credits}`);
}

if (failures) {
  console.error(`\nPASS OUT: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nPASS OUT: 2 AM sleep costs credits and half the morning ceiling ✓');
