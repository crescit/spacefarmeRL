// verify_birthdays.mjs — birthday gift multipliers + weekly gift limit.
// Drives the real server logic through new FarmEnv() from rl/env_core.cjs.
import { FarmEnv } from '../rl/env_core.cjs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const NPC_DATA = require(path.join(__dirname, '..', 'shared', 'story', 'npcs.js'));

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const FESTIVAL = [[0, 25], [1, 24], [2, 29], [3, 25]];

console.log('== Birthdays: unique, in-range, non-festival ==');
const ids = Object.keys(NPC_DATA);
check('10 NPCs', ids.length === 10, `${ids.length} found`);
const seen = new Set();
for (const id of ids) {
  const b = NPC_DATA[id].birthday;
  const ok = b && Number.isInteger(b.season) && Number.isInteger(b.day)
    && b.season >= 0 && b.season <= 3 && b.day >= 1 && b.day <= 30;
  check(`${id} has a valid birthday`, ok, b ? `season ${b.season} day ${b.day}` : 'missing');
  if (ok) seen.add(`${b.season}:${b.day}`);
  const isFest = FESTIVAL.some(([s, d]) => s === b?.season && d === b?.day);
  check(`${id} birthday is not a festival day`, !isFest);
}
check('all birthdays are unique', seen.size === ids.length, `${seen.size} unique of ${ids.length}`);

console.log('== Weekly gift limit (2 per NPC per week) ==');
const env = new FarmEnv({ horizonDays: 30 });
env.reset({ seed: 1 });
const r1 = env.step({ type: 'gift', npc: 'nova', item: 'tech-part' });
const r2 = env.step({ type: 'gift', npc: 'nova', item: 'tech-part' });
const r3 = env.step({ type: 'gift', npc: 'nova', item: 'tech-part' });
check('first gift ok', r1.info.ok === true, `tier ${r1.info.result?.tier}`);
check('second gift ok', r2.info.ok === true, `tier ${r2.info.result?.tier}`);
check('third gift refused with gift-limit', r3.info.ok === false && r3.info.result?.reason === 'gift-limit',
  `ok=${r3.info.ok} reason=${r3.info.result?.reason}`);

console.log('== Next week resets the limit ==');
for (let i = 0; i < 7; i++) env.step({ type: 'advance' });
check('week advanced (day >= 8)', env.room.state.day >= 8, `day ${env.room.state.day}`);
const r4 = env.step({ type: 'gift', npc: 'nova', item: 'data-crystal' });
check('gift allowed again next week', r4.info.ok === true, `ok=${r4.info.ok}`);

console.log('== Birthday multiplier (loved/liked x8) ==');
const bEnv = new FarmEnv({ horizonDays: 30 });
bEnv.reset({ seed: 1 });
for (let i = 0; i < 4; i++) bEnv.step({ type: 'advance' });  // day 5 → Nova's birthday (season 0, day 5)
check('day is nova birthday', bEnv.room.state.season === 0 && (bEnv.room.state.day - 1) % 30 + 1 === 5,
  `day ${bEnv.room.state.day} season ${bEnv.room.state.season}`);
const rb = bEnv.step({ type: 'gift', npc: 'nova', item: 'tech-part' });
check('loved birthday gift delta is x8 (15*8=120)', rb.info.result?.delta === 120, `delta ${rb.info.result?.delta}`);
check('reply carries birthday: true', rb.info.result?.birthday === true);
check('birthday gift still counted toward weekly limit', bEnv.player().giftWeek.get('nova') === 1,
  `count ${bEnv.player().giftWeek.get('nova')}`);

const lEnv = new FarmEnv({ horizonDays: 30 });
lEnv.reset({ seed: 1 });
for (let i = 0; i < 11; i++) lEnv.step({ type: 'advance' });  // day 12 → Luna's birthday (season 0, day 12)
check('day is luna birthday', lEnv.room.state.season === 0 && (lEnv.room.state.day - 1) % 30 + 1 === 12,
  `day ${lEnv.room.state.day} season ${lEnv.room.state.season}`);
const rl = lEnv.step({ type: 'gift', npc: 'luna', item: 'exotic-seed' });
check('liked birthday gift delta is x8 (5*8=40)', rl.info.result?.delta === 40 && rl.info.result?.tier === 'liked',
  `delta ${rl.info.result?.delta} tier ${rl.info.result?.tier}`);
check('liked reply carries birthday: true', rl.info.result?.birthday === true);

const hEnv = new FarmEnv({ horizonDays: 30 });
hEnv.reset({ seed: 1 });
for (let i = 0; i < 4; i++) hEnv.step({ type: 'advance' });  // Nova's birthday again
const rh = hEnv.step({ type: 'gift', npc: 'nova', item: 'weeds' });
check('hated birthday gift is NOT multiplied', rh.info.result?.delta === -8 && rh.info.result?.birthday === true,
  `delta ${rh.info.result?.delta} birthday ${rh.info.result?.birthday}`);

if (failures) {
  console.log(`FAIL — ${failures} check(s) failed`);
  process.exit(1);
}
console.log('PASS — birthdays and weekly gift limits verified');
