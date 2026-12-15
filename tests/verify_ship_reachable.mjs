// verify_ship_reachable.mjs — every tutorial stop on the ship can be reached
// ON FOOT from the spawn tile. Until 2026-12-14 map rows 16-17 were solid wall
// edge to edge, sealing the greenhouse deck (planters, tap) away from the
// upper deck (cryo pod, bunk, bridge, airlock): the tutorial could not be
// finished by walking, and QA that set playerSpr.x/y directly never noticed.
// Walls are tile value 1 (the only value SpaceshipScene's movement blocks on).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'client/scenes/SpaceshipScene.js'), 'utf8');

const W = Number(src.match(/const MAP_W = (\d+)/)[1]);
const H = Number(src.match(/const MAP_H = (\d+)/)[1]);
// the map literal: the first `[` ... `];` block made only of digits/commas
const mapMatch = src.match(/=\s*\[\s*((?:\d\s*,\s*)+\d)\s*\]\s*;/);
check('ship map literal found', !!mapMatch);
const map = mapMatch[1].split(',').map(s => Number(s.trim()));
check(`map has ${W}x${H} cells`, map.length === W * H, `got ${map.length}`);

const walk = (x, y) => x >= 0 && y >= 0 && x < W && y < H && map[y * W + x] !== 1;

// spawn: playerSpr starts at tile (4, 6)
const spawn = src.match(/this\.playerSpr = this\.add\.image\(TILE_SIZE \* (\d+) \+ TILE_SIZE \/ 2, TILE_SIZE \* (\d+)/);
check('spawn tile found', !!spawn);
const [sx, sy] = [Number(spawn[1]), Number(spawn[2])];
check('spawn tile is walkable', walk(sx, sy));

const seen = new Set([sy * W + sx]);
const q = [[sx, sy]];
while (q.length) {
  const [x, y] = q.shift();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (walk(nx, ny) && !seen.has(ny * W + nx)) { seen.add(ny * W + nx); q.push([nx, ny]); }
  }
}
// a stop counts as reached when its tile or a neighbour is reachable
// (interaction is by distance, so standing next to it is enough)
const near = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
  .some(([dx, dy]) => seen.has((y + dy) * W + (x + dx)));

const grab = (re, name) => {
  const m = src.match(re);
  check(`${name} position found`, !!m);
  return m ? [Number(m[1]), Number(m[2])] : [-1, -1];
};
const stops = {
  'cryo pod':       grab(/this\.cryoPod = \{ x: (\d+), y: (\d+)/, 'cryo pod'),
  'bunk':           grab(/this\.bunk = \{ x: (\d+), y: (\d+)/, 'bunk'),
  'bridge console': grab(/this\.bridgeConsole = \{ x: (\d+), y: (\d+)/, 'bridge console'),
  'airlock':        grab(/this\.airlock = \{ x: (\d+), y: (\d+)/, 'airlock'),
  'greenhouse tap': grab(/const SHIP_TAP = \{ x: (\d+), y: (\d+)/, 'greenhouse tap'),
};
const planters = [...src.matchAll(/\{ x: (\d+), y: (\d+), state: 'empty'/g)];
check('four planters found', planters.length === 4, `got ${planters.length}`);
planters.forEach((m, i) => { stops[`planter ${i + 1}`] = [Number(m[1]), Number(m[2])]; });

for (const [name, [x, y]] of Object.entries(stops)) {
  check(`${name} (${x},${y}) reachable on foot from spawn`, near(x, y));
}

console.log(`\nship reachability: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
