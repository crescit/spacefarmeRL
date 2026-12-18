// SF109 — the Mines (server): descend lays 12 rocks with one hidden ladder,
// breaking rocks yields the mapped ore, the revealed ladder lets you go deeper,
// deeper floors lean to iron/crystal, ascend resets, the old vein still works.
// Rules are driven through `new FarmEnv()` from rl/env_core.cjs (plain node).
import { FarmEnv } from '../rl/env_core.cjs';
import { MINE_ROCK_ITEM } from '../server/rooms/FarmRoom.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
};

function fresh(seed = 7) {
  const env = new FarmEnv({ horizonDays: 28 });
  env.reset({ seed });
  env.step({ type: 'equip', tool: 'pickaxe' });
  const p = env.player();
  p.energy = 100;
  return env;
}
// one action through the env; returns the handler's reply ({ok, …})
const act = (env, a) => { const out = env.step(a); return Object.assign({ ok: !!out.info.ok }, out.info.result || {}); };
const rocksOf = (p) => { const o = {}; p.mineRocks.forEach((v, k) => { o[k] = v; }); return o; };
const inv = (p, item) => p.inventory.get(item) || 0;

// 1 — descend from the surface: floor 1, 12 rocks on the 6x4 grid, one ladder hidden in them
let env = fresh();
let p = env.player();
let r = act(env, { type: 'descend' });
let rocks = rocksOf(p);
check('descend from the surface is allowed', r && r.ok === true && p.mineFloor === 1, JSON.stringify(r));
check('a floor has 12 rocks', Object.keys(rocks).length === 12, String(Object.keys(rocks).length));
check('every rock sits on the 6x4 grid', Object.keys(rocks).every((k) => /^[0-5]-[0-3]$/.test(k)));
check('rock kinds are stone/copper/iron/crystal', Object.values(rocks).every((v) => ['stone', 'copper', 'iron', 'crystal'].includes(v)));
check('exactly one rock hides the ladder', !!p.mineLadder && rocks[p.mineLadder] !== undefined);
check('a second descend is refused while the ladder is hidden', act(env, { type: 'descend' }).ok === false && p.mineFloor === 1);

// 2 — breaking rocks yields the mapped item; the ladder rock becomes 'ladder'
const firstNonLadder = Object.keys(rocks).find((k) => k !== p.mineLadder);
const kind = rocks[firstNonLadder], item = MINE_ROCK_ITEM[kind];
const before = inv(p, item), eBefore = p.energy;
r = act(env, { type: 'mine', rock: firstNonLadder });
check(`breaking a ${kind} rock yields ${item}`, r.ok && r.item === item && inv(p, item) === before + 1, JSON.stringify(r));
check('the broken rock is gone', p.mineRocks.get(firstNonLadder) === undefined);
check('a swing costs stamina', p.energy < eBefore, `${eBefore} → ${p.energy}`);
check('the item map is stone→dust, copper→nickel, iron→carbide, crystal→diamond',
  MINE_ROCK_ITEM.stone === 'asteroid-dust' && MINE_ROCK_ITEM.copper === 'nickel-iron'
  && MINE_ROCK_ITEM.iron === 'silicon-carbide' && MINE_ROCK_ITEM.crystal === 'void-diamond');
check('mining an empty cell is refused', act(env, { type: 'mine', rock: firstNonLadder }).ok === false);
const ladderKey = p.mineLadder;
r = act(env, { type: 'mine', rock: ladderKey });
check('the ladder rock becomes a ladder instead of vanishing', r.ok && r.ladder === true && p.mineRocks.get(ladderKey) === 'ladder', JSON.stringify(r));
check('the ladder itself cannot be mined', act(env, { type: 'mine', rock: ladderKey }).ok === false);

// 3 — the revealed ladder allows a second descend
r = act(env, { type: 'descend' });
check('the revealed ladder lets you descend to floor 2', r.ok && p.mineFloor === 2 && Object.keys(rocksOf(p)).length === 12, JSON.stringify(r));

// 4 — ascend resets
r = act(env, { type: 'ascend' });
check('ascend returns to the surface and clears the floor', r.ok && p.mineFloor === 0 && p.mineRocks.size === 0 && p.mineLadder === '');
check('mining a rock on the surface is refused', act(env, { type: 'mine', rock: '0-0' }).ok === false);

// 5 — over 20 seeds floor 5 holds more iron/crystal than floor 1
const rich = (floor) => {
  let n = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const e = fresh(seed), q = e.player();
    q.mineFloor = floor - 1;                 // the floor before; let descend lay `floor`
    if (floor > 1) { q.mineRocks.clear(); q.mineRocks.set('0-0', 'ladder'); }
    act(e, { type: 'descend' });
    q.mineRocks.forEach((v) => { if (v === 'iron' || v === 'crystal') n++; });
  }
  return n;
};
const f1 = rich(1), f5 = rich(5);
check('floor 5 has more iron/crystal than floor 1 over 20 seeds', f5 > f1, `floor1 ${f1} vs floor5 ${f5}`);

// 6 — the old vein (no data.rock) still works
env = fresh(3); p = env.player();
let broke = null;
for (let i = 0; i < 10 && !broke; i++) { const s = act(env, { type: 'mine' }); if (s && s.broken) broke = s; }
check('the surface vein still breaks into ore', !!broke && !!broke.item, JSON.stringify(broke));

// 7 — saves keep the floor
env = fresh(5); p = env.player();
act(env, { type: 'descend' });
const save = env.room._playerToData(p, env.farm());
check('a save records the floor, rocks and ladder', (save.mineFloor === 1 && Object.keys(save.mineRocks).length === 12 && save.mineLadder === p.mineLadder), JSON.stringify({ f: save.mineFloor, n: Object.keys(save.mineRocks || {}).length }));

// 8 — RL plumbing: the new actions are exposed like 'forage'
const obs = env.obs();
check('obs carries mineFloor and mineRocks', obs.mineFloor === 1 && Object.keys(obs.mineRocks).length === 12);

console.log(`\n${fail ? 'FAIL' : 'PASS'} ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
