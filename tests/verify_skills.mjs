// SF111 — skills (server): levelFor edges, harvest adds farming xp, crossing a
// level returns levelUp, farming 5 pays 10% more per crop, fishing 5 casts for
// 2 less stamina. Rules are driven through `new FarmEnv()` (plain node).
import { FarmEnv } from '../rl/env_core.cjs';
import { CROP_INFO, ENERGY_COSTS } from '../server/rooms/FarmRoom.js';
import Skills from '../shared/skills.js';
const { SKILLS, XP_TABLE, levelFor, perkFor } = Skills;

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};

// 1 — the table
check('four skills', JSON.stringify(SKILLS) === JSON.stringify(['farming', 'fishing', 'mining', 'foraging']));
check('XP table matches the design', JSON.stringify(XP_TABLE) === JSON.stringify([100, 380, 770, 1300, 2150, 3300, 4800, 6900, 10000, 15000]));
check('levelFor edges', levelFor(0) === 0 && levelFor(99) === 0 && levelFor(100) === 1 && levelFor(379) === 1
  && levelFor(380) === 2 && levelFor(2150) === 5 && levelFor(14999) === 9 && levelFor(15000) === 10 && levelFor(1e9) === 10);
check('perks unlock at level 5', perkFor('farming', 4) === null && perkFor('farming', 5).value === 0.10
  && perkFor('fishing', 5).value === 2 && perkFor('mining', 5).value === 0.2 && perkFor('foraging', 5).value === 0.2);

// helpers
function fresh(seed = 11) {
  const env = new FarmEnv({ horizonDays: 28 });
  env.reset({ seed });
  env.player().energy = 100;
  return env;
}
const act = (env, a) => { const out = env.step(a); return Object.assign({ ok: !!out.info.ok }, out.info.result || {}); };
function harvestOne(env) {
  const t = env.farm().tiles.find((tile) => !tile.debris);
  t.type = 'mature'; t.crop = 'space-wheat'; t.growthDay = 9;
  act(env, { type: 'equip', tool: '' });
  const c0 = env.player().credits;
  const r = act(env, { type: 'harvest', tileX: t.x, tileY: t.y });
  return { r, earned: env.player().credits - c0 };
}

// 2 — harvest adds farming xp
let env = fresh(); let p = env.player();
let h = harvestOne(env);
check('harvest succeeds', h.r.ok, JSON.stringify(h.r));
check('a harvest adds 12 farming xp', (p.skillXp.get('farming') || 0) === 12, String(p.skillXp.get('farming')));

// 3 — crossing 100 xp returns levelUp
p.skillXp.set('farming', 95);
h = harvestOne(env);
check('crossing 100 xp returns levelUp {farming, 1}', h.r.levelUp && h.r.levelUp.skill === 'farming' && h.r.levelUp.level === 1, JSON.stringify(h.r));
h = harvestOne(env);
check('no levelUp when no level is crossed', !h.r.levelUp);

// 4 — farming 5 raises crop credits by 10%
env = fresh(); p = env.player();
const base = harvestOne(env).earned;
p.skillXp.set('farming', 2150);
const boosted = harvestOne(env).earned;
check('farming 5 pays 10% more per crop', base === CROP_INFO['space-wheat'].cr && boosted === Math.round(base * 1.1), `${base} → ${boosted}`);

// 5 — fishing 5 casts for 2 less stamina
env = fresh(); p = env.player();
act(env, { type: 'equip', tool: 'rod' });
const fishCost = (xp) => { p.skillXp.set('fishing', xp); p.energy = 100; const e0 = p.energy; act(env, { type: 'fish', spot: 'stardust', night: false }); return e0 - p.energy; };
const c0 = fishCost(0), c5 = fishCost(2150);
check('fishing 5 cuts the cast cost by 2', c0 === ENERGY_COSTS.fish && c5 === c0 - 2, `${c0} → ${c5}`);
check('fishing earns 18 xp per catch (or none when nothing bites)', [0, 18, 36].includes((p.skillXp.get('fishing') || 0) - 2150));

// 6 — mining and foraging earn xp
env = fresh(); p = env.player();
act(env, { type: 'equip', tool: 'pickaxe' });
act(env, { type: 'descend' });
const rk = [...p.mineRocks.keys()][0];
act(env, { type: 'mine', rock: rk });
check('breaking a mines rock adds 6 mining xp', (p.skillXp.get('mining') || 0) === 6, String(p.skillXp.get('mining')));

// 7 — saves keep skills
const save = env.room._playerToData(p, env.farm());
check('a save records skill xp', save.skillXp && save.skillXp.mining === 6, JSON.stringify(save.skillXp));

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
