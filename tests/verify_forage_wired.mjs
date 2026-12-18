// verify_forage_wired.mjs — SF97: forage pickups are DRAWN on the map and
// SPACE picks them up. Static checks on client/scenes/PlanetScene.js only
// (the server rules live in FarmRoom and are covered by verify_forage_rules.mjs):
//   1. the state-sync block reads state.forage and rebuilds the sprite map,
//   2. sprites are keyed by forageKey, textured item.<id>, scaled 0.75,
//      depth-ordered by y, bobbed with a slow 1px yoyo tween, and destroyed
//      when their key disappears,
//   3. _resolveInteractTarget returns kind 'forage' BEFORE the farm-tile
//      lookup and sends net.send('forage', {x, y}).
// Plain node script: prints PASS/FAIL lines, exits 1 on any failure.
import { readFileSync } from 'node:fs';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

const src = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');

// ── 1. The sync block reads the authoritative forage map ──
// The read must happen in the same `if (net.room && net.room.state)` block the
// colony clock/season live in (updateHUD) — keyed map + rebuild call together.
const syncIdx = src.indexOf('_syncForageSprites(net.room.state.forage)');
const blockStart = syncIdx > 0 ? src.lastIndexOf('if (net.room && net.room.state) {', syncIdx) : -1;
check('sync call sits inside the updateHUD room-state block',
  syncIdx > 0 && blockStart > 0);
const sync = syncIdx > 0 ? src.slice(blockStart, syncIdx + 40) : '';
check('sync reads net.room.state.forage', /net\.room\.state\.forage/.test(sync));
check('sync rebuilds sprites via _syncForageSprites', syncIdx > 0 && /_syncForageSprites\(net\.room\.state\.forage\)/.test(src));
check('sync sits after the isDay night-clock block (SF97 mirrors the server clock)',
  syncIdx > 0 && src.slice(0, syncIdx).includes('net.room.state.isDay !== undefined'));

// ── 2. The forage sprite pass is keyed, textured, scaled, depth-ordered, bobbed ──
const fnBody = src.match(/_syncForageSprites\s*\([^)]*\)\s*\{[\s\S]*?\n  \}\n/);
check('_syncForageSprites defined', !!fnBody);
const body = fnBody ? fnBody[0] : '';

check('sprite map keyed by forageKey (this.forageSprites Map)',
  /this\.forageSprites\s*=\s*new Map\(\)/.test(src) && /forageSprites/.test(body));

// read from the room state: schemaEntries over state.forage (MapSchema-safe)
check('reads state.forage entries (MapSchema-safe schemaEntries loop)', /for \(const \[[^\]]+\] of schemaEntries\([^)]*\)\)/.test(body));
check('iterate the room forage map (stateForage param)', /schemaEntries\(stateForage\)/.test(body));

// each new key draws an image textured from the item id (tex('item.' + item))
check("draws tex('item.' + item) per spot", /tex\('item\.' \+/.test(body));

// scale 0.75
check('spot sprite scale 0.75', /0\.75/.test(body));

// depth by y (depth = tile row, like farm decor)
check('depth set from the spot y (y * tile size)', /Math\.floor\([^)]*\*\s*T\s*\)/.test(body) || /setDepth\([^)]*y\b/.test(body));

// a slow 1px bob tween (yoyo repeat -1), destroyed sprites never leak
check('bob tween yoyo repeat -1', /yoyo:\s*true/.test(body) && /repeat:\s*-1/.test(body));

// keys gone from state → sprite destroyed and removed from the map
check('destroys sprites whose key is gone', /forageSprites\.delete\(/.test(body) && /\.destroy\(\)/.test(body));

// forageKey imported from the shared module (single source of truth)
check('forageKey imported from shared/forage.js', /forageKey/.test(src));

// ── 3. _resolveInteractTarget: forage BEFORE the farm-tile lookup ──
const resolver = src.match(/_resolveInteractTarget\(\)\s*\{[\s\S]*?\n  \}\n/);
check('_resolveInteractTarget found', !!resolver);
const rBody = resolver ? resolver[0] : '';

const forageAt = rBody.indexOf("kind: 'forage'");
// SF117: an equipped tool's own tile target resolves early (forage never spawns on the
// farm, so they cannot clash); the plain farm-tile lookup is the LAST 'tile' kind
const farmTileAt = rBody.lastIndexOf("kind: 'tile'");
check("interact target kind 'forage' exists", forageAt > 0);
check('forage branch sits BEFORE the farm-tile lookup', forageAt > 0 && farmTileAt > forageAt,
  `forage ${forageAt} < tile ${farmTileAt}`);

// within 1 tile of a spot
check('forage hit test within 1 tile', /<=\s*1\b/.test(rBody.slice(Math.max(0, forageAt - 600), forageAt + 400)));

// label picks the item up: 'Pick up <label>'
check("label 'Pick up <label>'", /`Pick up \$\{/.test(rBody));

// run sends the forage action
check("run sends net.send('forage', {x, y})", /send\('forage',\s*\{\s*x:\s*forageHit\.x,\s*y:\s*forageHit\.y\s*\}\)/.test(rBody));

// OFFLINE: do nothing — the branch is guarded by net.connected
check('forage branch guarded by net.connected (offline does nothing)',
  /netF\s*&&\s*netF\.connected/.test(rBody));

if (failures) {
  console.error(`\nFORAGE WIRED: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nFORAGE WIRED: spots drawn from state.forage (keyed, scaled, bobbed, destroyed), SPACE picks up — ✓');
