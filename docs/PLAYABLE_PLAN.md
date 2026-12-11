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
  shipping bin change rules, so they land in `FarmRoom` AND the RL env (obs + prose + action surface) in the
  same commit, with `rl/python/run_tests.py` and `npm run test:offline` green. These are hand cards.
- Colony aesthetic: slate + teal + cream + amber. Not fantasy, not wood/rust.
- Pure logic goes in small modules with node tests; PlanetScene wiring cards name exact line anchors.

## Cards

Inkling (dsh-runner, `SF7x/SF8x`): pure modules then PlanetScene wiring.
Hermes by hand (`gate: true`, runner skips them): art `SF90-94`, rules `SF95-96`.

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
| SF95 | RULES: weather in FarmRoom + RL env (rain waters crops) | SF72 |
| SF96 | RULES: shipping bin `ship` action in FarmRoom + RL env | SF70 |

Test files new cards create are registered in `scripts/test.mjs` by Hermes after each batch lands.

## Backlog (next batches)

Tool swing wiring (after SF93), birthdays + weekly gift limit, forage spawns, farm debris clearing,
sprinklers/crafting, farm expansion, seed packets per crop, pass-out at 2 AM.

## Known issue to raise separately

The scripted farmer baseline still ends a season negative (seed 1: -7.4), so reward winnability is broken
(see the space-farmer skill). Weather and shipping change income timing; re-run the benchmark after SF95/SF96.
