// AssetTheme.js — the ONE place scenes resolve texture keys by SEMANTIC ROLE.
//
// WHY: scenes used to hardcode raw Phaser keys ('tile.grass_a', 'bld.shop').
// That made every art retheme require touching scene code. Now a scene asks for
// a ROLE ('ground.grass', 'bld.shop') and this module returns the current theme's
// texture key. Retheming — or shipping an alternate skin — means editing (or
// registering) a THEME here; scenes never change.
//
// HOW TO THEME:
//   const myTheme = { ...THEME, bld: { ...THEME.bld, shop: 'bld.shop_night' } };
//   setTheme(myTheme);          // swap the whole active theme at runtime
//   registerTheme('night', myTheme);  // keep it for later / QA contact sheet
//
// Roles are namespaced: 'ground.*', 'farm.*', 'ship.*', 'player.*', 'npc.*',
// 'decor.*', 'bld.*', 'fx.*', 'int.*', 'alien.*', 'port.*'.
//
// The default THEME mirrors the SpriteSystem registry exactly, so the game runs
// identically today — but every lookup now flows through one resolvable place.

// ── Default theme: role → texture key ──
export const THEME = {
  // ground tiles (variant arrays let scenes pick per-position determinism)
  ground: {
    grass: ['tile.grass_a', 'tile.grass_b', 'tile.grass_c', 'tile.grass_d', 'tile.grass_e', 'tile.grass_f'],
    path: 'tile.path',
    plaza: 'tile.plaza',
    // ART-03: 4×4 macro deck, index = (y%4)*4 + x%4
    plazaDeck: Array.from({ length: 16 }, (_, i) => `tile.plaza_deck${i}`),
    // 3 caustic families; the lake assigns a family per tile position and the
    // shimmer cycles each family on its own offset, so open water never reads
    // as one flat cyan billboard even on a still frame.
    water: ['tile.water', 'tile.water2', 'tile.water3'],
    water2: 'tile.water2',
    // QA 0904B.9: untilled soil carries a per-position variant family
    // (plain + 3 ridge-row variants) so the farm block never reads as one
    // flat rust slab; tex() keeps working for ship-interior plots.
    soil: ['tile.soil', 'tile.soil_b', 'tile.soil_c', 'tile.soil_d'],
    soilB: 'tile.soil_b',
    // packed sand/slate border ring drawn over soil tiles that touch grass
    soilEdge: 'tile.soil_edge',
    sand: 'tile.sand',
    wetSand: 'tile.wet_sand',
    cliff: 'tile.cliff',
    forest: 'tile.forest',
  },
  // SF90-SF94 playable art: crop growth stages, item icons, hotbar UI
  crop: {
    'space-wheat': ['crop.space-wheat.0', 'crop.space-wheat.1', 'crop.space-wheat.2', 'crop.space-wheat.3'],
    'star-berry': ['crop.star-berry.0', 'crop.star-berry.1', 'crop.star-berry.2', 'crop.star-berry.3'],
    'moon-melon': ['crop.moon-melon.0', 'crop.moon-melon.1', 'crop.moon-melon.2', 'crop.moon-melon.3'],
    'plasma-tomato': ['crop.plasma-tomato.0', 'crop.plasma-tomato.1', 'crop.plasma-tomato.2', 'crop.plasma-tomato.3'],
    'nebula-pepper': ['crop.nebula-pepper.0', 'crop.nebula-pepper.1', 'crop.nebula-pepper.2', 'crop.nebula-pepper.3'],
    'glow-kelp': ['crop.glow-kelp.0', 'crop.glow-kelp.1', 'crop.glow-kelp.2', 'crop.glow-kelp.3'],
  },
  item: {
    'seeds': 'item.seeds',
    'space-wheat': 'item.space-wheat',
    'star-berry': 'item.star-berry',
    'moon-melon': 'item.moon-melon',
    'plasma-tomato': 'item.plasma-tomato',
    'nebula-pepper': 'item.nebula-pepper',
    'glow-kelp': 'item.glow-kelp',
    'stardust-crystal': 'item.stardust-crystal',
    'nebulite-ore': 'item.nebulite-ore',
    'egg': 'item.egg',
    'milk': 'item.milk',
    'wool': 'item.wool',
    'moonfish': 'item.moonfish',
    'stardust-salmon': 'item.stardust-salmon',
    'comet-trout': 'item.comet-trout',
    'nebula-marlin': 'item.nebula-marlin',
    'asteroid-dust': 'item.asteroid-dust',
    'nickel-iron': 'item.nickel-iron',
    'silicon-carbide': 'item.silicon-carbide',
    'void-diamond': 'item.void-diamond',
    'cooked-food': 'item.cooked-food',
    'tech-part': 'item.tech-part',
    'starlight-crystal': 'item.starlight-crystal',
    'exotic-seed': 'item.exotic-seed',
    'space-feather': 'item.space-feather',
    'data-crystal': 'item.data-crystal',
    'rare-mineral': 'item.rare-mineral',
    'weeds': 'item.weeds',
    'flowers': 'item.flowers',
    'hoe': 'item.hoe',
    'watering': 'item.watering',
    'pickaxe': 'item.pickaxe',
    'rod': 'item.rod',
    'unknown': 'item.unknown',
  },
  ui: { slot: 'ui.slot', slot_sel: 'ui.slot_sel', clock_plate: 'ui.clock_plate' },
  // farm-state overrides once a tile is worked
  farm: {
    empty: 'tile.soil',
    tilled: 'tile.tilled',
    seeded: 'tile.seeded',
    growing: 'tile.growing',
    mature: 'tile.mature',
    wet: 'farm.wet',
    // SF98 debris sprites layered over the soil tile
    rock: 'farm.rock',
    weed: 'farm.weed',
  },
  // spaceship interior
  ship: {
    floor: 'ship.floor',
    floorSeamR: 'ship.floorSeamR',
    floorSeamB: 'ship.floorSeamB',
    floorSeamRB: 'ship.floorSeamRB',
    wall: 'ship.wall',
    cryopod: 'ship.cryopod',
    console: 'ship.console',
    planter: 'ship.planter',
    door: 'ship.door',
    airlock: 'ship.airlock',
    porthole: 'ship.porthole',
    droid: 'ship.droid',
  },
  // player body (walk frames resolved via playerFrame())
  player: {
    front: 'player.front',
    back: 'player.back',
    left: 'player.left',
    right: 'player.right',
  },
  // world decor
  decor: {
    ship_bin: 'decor.ship_bin',
    fencePost: 'decor.fence_post',
    fenceBeamA: 'decor.fence_beam_a',
    fenceBeamB: 'decor.fence_beam_b',
    // SF10 farm fence — colony palette (slate metal + teal cap)
    farmPost: 'decor.farm_post',
    farmBeam: 'decor.farm_beam',
    lamp: 'decor.lamp',
    lampGlow: 'decor.lamp_glow',
    planter: 'decor.planter',
    barrelWater: 'decor.barrel_water',
    barrelCargo: 'decor.barrel_cargo',
    bush: 'decor.bush',
    treeLeaf: 'decor.tree_leaf',
    treeBloom: 'decor.tree_bloom',
    alienFlora: 'decor.alien_flora',
    pond: 'decor.pond',
    colonySolar: 'decor.colony_solar',
    colonyAntenna: 'decor.colony_antenna',
    colonyCrate: 'decor.colony_crate',
    colonyHolosign: 'decor.colony_holosign',
  },
  // buildings
  bld: {
    house: 'bld.house',
    houseGlow: 'bld.house_glow',
    barnGlow: 'bld.barn_glow',
    barracksGlow: 'bld.barracks_glow',
    shop: 'bld.shop',
    shopGlow: 'bld.shop_glow',
    exchange: 'bld.exchange_a',
    exchangeAlt: 'bld.exchange_b',
    exchangeGlow: 'bld.exchange_glow',
    tavern: ['bld.tavern_a', 'bld.tavern_b', 'bld.tavern_c'],
    tavernGlow: 'bld.tavern_glow',
    barn: 'bld.barn',
    // ROADMAP A1 'The first bell' — plaza landmark (decor role, not enterable)
    bellTower: 'bld.bell_tower',
    // MapData semantic key 'bld.bell_tower' resolves through this role
    bell_tower: 'bld.bell_tower',
    // SF51 'Companion Corridor' — plaza agent terminal (decor role, not enterable)
    corridor_terminal: 'bld.corridor_terminal',
  },
  // screen-space fx / atmosphere
  fx: {
    rain: 'fx.rain',
    splash: 'fx.splash',
    nebula: 'fx.nebula',
    'nebula-cloud': 'fx.nebula-cloud', // SF12 intro cloud sprites
    planet: 'fx.planet',
    sun: 'fx.sun',
    moon: 'fx.moon',
    cloud: 'fx.cloud',
    vignette: 'fx.vignette',
    scanlines: 'fx.scanlines',
    asteroid: 'fx.asteroid',
    meteor: 'fx.meteor',
    skyDusk: 'fx.sky_dusk',
    fog: 'fx.fog',
    lampGlow: 'fx.lamp_glow',
    poolWarm: 'fx.pool_warm',
    poolCool: 'fx.pool_cool',
    poolPlayer: 'fx.pool_player',
    shadow: 'fx.shadow',
    bldShadow: 'fx.bld_shadow',
  },
  // home interior furniture
  int: {
    bed: 'int.bed',
    table: 'int.table',
    window: 'int.window',
    bookcase: 'int.bookcase',
    rug: 'int.rug',
    plant: 'int.plant',
    wall: 'int.wall',
    floor: 'int.floor',
  },
  // colony festival kit (Earth Day / Hearthnight plaza)
  fest: {
    stage: 'fest.stage',
    stall: 'fest.stall',
    pennant: ['fest.pennant_0', 'fest.pennant_1', 'fest.pennant_2'],
    bulb: 'fest.bulb',
    confetti: ['fest.confetti_0', 'fest.confetti_1', 'fest.confetti_2'],
  },
  // held tool kit — equipped tool beside the player + use swing
  tool: {
    hoe: 'tool.hoe',
    watering: 'tool.watering',
    pickaxe: 'tool.pickaxe',
    rod: 'tool.rod',
  },
};

// ── Active theme (mutable; scenes read through getTheme/tex) ──
let active = THEME;

export function setTheme(theme) { active = theme || THEME; }
export function getTheme() { return active; }
export function registerTheme(name, theme) { themes[name] = theme; }
const themes = { default: THEME };

// ── Resolve a dotted role ('ground.grass') → texture key ──
// Throws loudly on a missing role so a typo never silently renders a blank
// sprite — better a crash at author time than a gray box in-game.
export function tex(role) {
  const [ns, ...rest] = role.split('.');
  const group = active[ns];
  if (!group) throw new Error(`AssetTheme: unknown namespace '${ns}' in role '${role}'`);
  let node = group;
  for (const part of rest) {
    if (node == null) throw new Error(`AssetTheme: missing role '${role}'`);
    node = node[part];
  }
  if (node == null) throw new Error(`AssetTheme: role '${role}' has no texture in active theme`);
  return node;
}

// Resolve a role that resolves to an ARRAY of variants → pick one.
export function texAt(role, index) {
  const v = tex(role);
  const i = ((index % v.length) + v.length) % v.length;
  return v[i];
}

// Resolve a MapData-style semantic key ('bld.shop', 'decor.lamp') through the
// active theme when it names a known role; otherwise pass it through unchanged.
// This lets declarative data (MapData) stay theme-agnostic while still honoring
// a runtime theme override. Returns a texture key string.
export function resolveKey(semantic) {
  if (typeof semantic !== 'string') return semantic;
  const [ns, ...rest] = semantic.split('.');
  const group = active[ns];
  if (group && rest.length) {
    let node = group;
    for (const part of rest) {
      node = node == null ? undefined : node[part];
    }
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node[0];
  }
  return semantic;
}

// Convenience: player walk-frame key 'player.<dir>_<frame>'.
export function playerFrame(dir, frame) {
  return `player.${dir}_${frame}`;
}

// Convenience: npc walk-frame key 'npc.<id>_<frame>'.
export function npcFrame(id, frame) {
  return `npc.${id}_${frame}`;
}
