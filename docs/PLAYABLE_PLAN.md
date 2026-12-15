# Playable plan: Space Farmer as a real Harvest Moon / Stardew game (rev 1, 2026-12-10)

The rules engine is deep (crops, seasons, stamina, tools + tiers, fishing, mining, ranch, cooking, gifts,
hearts, festivals, quests, NG+). What's missing is the layer a player touches every second in Stardew.

## Gaps found (code + a live frame, 2026-12-10)

| Gap | Today | Stardew bar |
|---|---|---|
| Clock / date / money HUD | one telemetry strip, `DAY 3` text, no time of day | top-right dial: weekday + date, 9:40 AM, gold |
| Hotbar | equip only through the Backpack modal (keys 1-5) | always-visible 10-slot bar, 1-0 keys, wheel |
| Inventory | text lists | icon grid with stacks |
| Item art | **no item icons at all** | an icon for every item |
| Crop art | 3 generic sprites (`farm.seeded/growing/mature`) for all 6 crops | per-crop growth stages |
| Weather | cosmetic only (season particles) | rain days water crops, forecast |
| Selling | instant sell at a counter | shipping bin, paid overnight with a tally |
| Tool feel | no swing animation | tool swing frames |

Not in scope now: real-time clock (the clock is action-ticked so humans and agents share it: charter law 1),
farm expansion, crafting/sprinklers, forage, birthdays. Backlog at the end.

## Rules for every change

- Charter: one experience. HUD/hotbar/inventory/art are camera-only (no rule change). Weather and the
  shipping bin change rules in `FarmRoom`; a new action also gets the minimum RL plumbing in the same commit so
  `npm run test:offline` and `rl/python/run_tests.py` stay green.
- Colony aesthetic: slate + teal + cream + amber. Not fantasy, not wood/rust.
- Pure logic goes in small modules with node tests; PlanetScene wiring cards name exact line anchors.

## Cards

Inkling (dsh-runner, `SF7x/SF8x`): pure modules then PlanetScene wiring.
Hermes by hand (`gate: true`, runner skips them): art `SF90-94`. Rules `SF95-96` are Inkling cards.

| Card | What | Depends |
|---|---|---|
| SF70 | `client/systems/ItemCatalog.js`: label/category/icon key/blurb for every item | |
| SF71 | `client/systems/Clock.js`: clock label, weekday, date label | |
| SF72 | `shared/weather.js`: deterministic weather + forecast | |
| SF73 | `client/systems/Hotbar.js`: 10-slot hotbar model + layout | SF70 |
| SF74 | `client/systems/InventoryGrid.js`: icon grid model + hit test | SF70 |
| SF76 | HUD clock/date/credits panel in PlanetScene | SF71 |
| SF77 | Hotbar wired (1-0, wheel, click, equips) | SF73, SF91, SF92 |
| SF78 | Inventory grid panel (I) | SF74, SF91, SF92 |
| SF79 | Shop rows with icons | SF70, SF91 |
| SF80 | Weather on screen: rain FX, HUD icon, home TV forecast | SF95, SF94 |
| SF81 | Shipping bin on the farm + ship panel | SF96, SF92 |
| SF82 | Per-crop growth sprites in `_setCropSprite` | SF90 |
| SF90 | ART: per-crop growth stages (6 crops x 4 stages) | |
| SF91 | ART: item icons for the catalog | SF70 |
| SF92 | ART: hotbar / inventory slot frames + clock dial plate | |
| SF93 | ART: tool swing frames (hoe, can, pickaxe, rod) | |
| SF94 | ART: rain + storm FX, wet soil tint | |
| SF95 | RULES: weather in FarmRoom (rain waters crops) | SF72 |
| SF96 | RULES: shipping bin `ship` action in FarmRoom + RL env | SF70 |

Test files new cards create are registered in `scripts/test.mjs` by Hermes after each batch lands.

## Batch 2 (2026-12-11)

Batch 1 is done (SF70-SF96). Lesson: Inkling finishes pure modules and server rules; it times out on big
PlanetScene wiring, so batch 2 keeps scene cards small with grep anchors.

| Card | What | Depends |
|---|---|---|
| SF83 | Seed packets per crop (generic seeds still work) | |
| SF84 | Weekly gift limit (2/NPC) + NPC birthdays (x8 gifts) | |
| SF85 | `shared/forage.js`: deterministic seasonal forage spots | |
| SF86 | Farm debris: rocks/weeds on a new farm, cleared by pickaxe/hands | |
| SF87 | Pass out at 2 AM: lose 10% credits (max 100), half stamina | |
| SF88 | Sprinklers: craft from ore, place, water neighbours each morning | SF86 |
| SF89 | Forage on the server: daily spawns + `forage` action | SF85 |
| SF97 | Forage drawn on the map, SPACE to pick up | SF89 |
| SF98 | Debris drawn on farm tiles (rock/weed sprites) | SF86 |
| SF99 | Birthday line on the clock + gift-limit toasts | SF84 |

## Backlog (next batches)

Farm expansion, crafting menu beyond sprinklers, fertilizer, museum/collections, mines floors, marriage polish.

## Focus

Game first (user, 2026-12-10). RL reward/benchmark work is out of scope for this batch; rule cards only add the
minimum env plumbing so the existing tests keep passing.

## Batch 3 (2026-12-14): feel + fun, worker GLM (glm-5.3-flash)

Grounded in real frames: HUD, hotbar, inventory and crop art exist. What still reads unfinished: actions have no
feedback motion or sound, the bottom of the screen has two HUD strips, world labels clutter the map, and the
loops that make Stardew sticky (fishing minigame, mine descent, skills) are missing.

| Card | What | Depends |
|---|---|---|
| SF100 | `Juice.js`: pop-text, fly-to-bag, squash, puff, shake | |
| SF101 | Juice on till/water/plant/harvest/ship/sell | SF100 |
| SF102 | Sound pass: footsteps, tool hits, UI clicks | |
| SF103 | One clean HUD: vertical stamina bar, old strip retired | |
| SF104 | Control hint fixed (I = Pack), context hints | |
| SF105 | World labels fade in on approach | |
| SF106 | Inventory drag/reorder, pin to hotbar, tooltip box | |
| SF107 | Fishing minigame model (pure) | |
| SF108 | Fishing minigame on screen (feel only; server decides the catch) | SF107 |
| SF109 | The Mines: floors, ore rocks, ladder (server) | |
| SF110 | The Mines on screen: cave room | SF109 |
| SF111 | Skills: farming/fishing/mining/foraging 1-10 with perks | |
| SF112 | Skills page + level-up banner | SF111 |

## Batch 4 (2026-12-14): basics first, worker GLM (glm-5.3-flash)

A walk-through playtest (intro → ship → planet, real keys) found the game unplayable even though every Batch 3 gate
was green: the gates read source text, and the live smoke never walked. Two blockers were fixed by hand before this
batch: the planet froze on the first footstep (cad3d29) and the ship's greenhouse deck had no door (4f3c986,
guarded by tests/verify_ship_reachable.mjs). SF113 adds a walking smoke that later cards extend. SF109-SF112 (mines,
skills) wait for this batch.

| Card | What | Depends |
|---|---|---|
| SF113 | Walk smoke: real keys intro → ship → planet, no teleports | |
| SF114 | Planet farm: client field ↔ server 8x8 grid coordinates | SF113 |
| SF115 | Pack panel clicks register (SF106 drag/pin/tooltip live) | SF113 |
| SF116 | One press, one action: closing a dialogue never re-fires | SF113 |
| SF117 | Cast from any lake edge; tool beats an NPC on your tile | SF116 |
| SF118 | Intro: clean box, full-bleed art, continue/skip hint | SF113 |
| SF119 | Ship text layout: labels, cues, toasts, tracker | SF113 |
| SF120 | Ship tutorial flow: lines, checklist, hotbar keys, 300 cr gate | SF119, SF116 |
| SF121 | Planet HUD: hotbar/stamina out of dialogues, truthful hints | SF113 |
| SF122 | Planet bodies: fences, building depth, NPC personal space | SF113 |
