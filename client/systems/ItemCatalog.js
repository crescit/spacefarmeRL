// ItemCatalog.js — pure data + functions for the colony item catalog.
// Every id from rl/env_core.cjs ITEMS plus the four tools. No Phaser import.

const ITEMS = {
  'seeds':            { id: 'seeds',            label: 'Seed Packet',        category: 'seed',     icon: 'item.seeds',            blurb: 'Colony seed stock for planting rows on the farm.', sell: 0 },
  'space-wheat':      { id: 'space-wheat',      label: 'Space Wheat',        category: 'crop',     icon: 'item.space-wheat',      blurb: 'Staple grain for the colony mess hall.',           sell: 20 },
  'star-berry':       { id: 'star-berry',       label: 'Star Berry',         category: 'crop',     icon: 'item.star-berry',       blurb: 'Bright berries picked under starlight.',           sell: 35 },
  'moon-melon':       { id: 'moon-melon',       label: 'Moon Melon',         category: 'crop',     icon: 'item.moon-melon',       blurb: 'Heavy melon ripened under a pale moon.',           sell: 50 },
  'plasma-tomato':    { id: 'plasma-tomato',    label: 'Plasma Tomato',      category: 'crop',     icon: 'item.plasma-tomato',    blurb: 'Charged tomatoes grown in plasma beds.',           sell: 40 },
  'nebula-pepper':    { id: 'nebula-pepper',    label: 'Nebula Pepper',      category: 'crop',     icon: 'item.nebula-pepper',    blurb: 'Spicy pepper drawn from nebula fields.',           sell: 0 },
  'glow-kelp':        { id: 'glow-kelp',        label: 'Glow Kelp',          category: 'crop',     icon: 'item.glow-kelp',        blurb: 'Luminous kelp from the tidal farm bays.',          sell: 0 },
  'stardust-crystal': { id: 'stardust-crystal', label: 'Stardust Crystal',   category: 'material', icon: 'item.stardust-crystal', blurb: 'Gleaming shard gathered from comet trails.',       sell: 100 },
  'nebulite-ore':     { id: 'nebulite-ore',     label: 'Nebulite Ore',       category: 'ore',      icon: 'item.nebulite-ore',     blurb: 'Dense ore veined with nebula metal.',              sell: 75 },
  'egg':              { id: 'egg',              label: 'Egg',                category: 'animal',   icon: 'item.egg',              blurb: 'Fresh egg from the colony coop.',                  sell: 25 },
  'milk':             { id: 'milk',             label: 'Milk',               category: 'animal',   icon: 'item.milk',             blurb: 'Creamy milk from pasture cows.',                   sell: 30 },
  'wool':             { id: 'wool',             label: 'Wool',               category: 'animal',   icon: 'item.wool',             blurb: 'Soft wool sheared from colony sheep.',             sell: 45 },
  'moonfish':         { id: 'moonfish',         label: 'Moonfish',           category: 'fish',     icon: 'item.moonfish',         blurb: 'Pale fish caught in moonlit shallows.',            sell: 25 },
  'stardust-salmon':  { id: 'stardust-salmon',  label: 'Stardust Salmon',    category: 'fish',     icon: 'item.stardust-salmon',  blurb: 'Silvery salmon swimming comet streams.',           sell: 45 },
  'comet-trout':      { id: 'comet-trout',      label: 'Comet Trout',        category: 'fish',     icon: 'item.comet-trout',      blurb: 'Night-only trout from fast comet runs.',           sell: 65 },
  'nebula-marlin':    { id: 'nebula-marlin',    label: 'Nebula Marlin',      category: 'fish',     icon: 'item.nebula-marlin',    blurb: 'Deep-sea marlin pulsing with nebula light.',       sell: 120 },
  'asteroid-dust':    { id: 'asteroid-dust',    label: 'Asteroid Dust',      category: 'ore',      icon: 'item.asteroid-dust',    blurb: 'Fine ore dust swept from old asteroids.',          sell: 40 },
  'nickel-iron':      { id: 'nickel-iron',      label: 'Nickel Iron',        category: 'ore',      icon: 'item.nickel-iron',      blurb: 'Sturdy alloy for colony tools and frames.',        sell: 75 },
  'silicon-carbide':  { id: 'silicon-carbide',  label: 'Silicon Carbide',    category: 'ore',      icon: 'item.silicon-carbide',  blurb: 'Hard industrial compound for crafting rigs.',      sell: 110 },
  'void-diamond':     { id: 'void-diamond',     label: 'Void Diamond',       category: 'ore',      icon: 'item.void-diamond',     blurb: 'Rare deep-vein diamond from the void shafts.',     sell: 250 },
  'cooked-food':      { id: 'cooked-food',      label: 'Cooked Food',        category: 'cooked',   icon: 'item.cooked-food',      blurb: 'Prepared meal served at the colony mess hall.',    sell: 40 },
  'tech-part':        { id: 'tech-part',        label: 'Tech Part',          category: 'misc',     icon: 'item.tech-part',        blurb: 'Spare machine component for colony repairs.',      sell: 0 },
  'starlight-crystal':{ id: 'starlight-crystal',label: 'Starlight Crystal',  category: 'material', icon: 'item.starlight-crystal',blurb: 'Radiant crystal harvested from starlight veins.',  sell: 0 },
  'exotic-seed':      { id: 'exotic-seed',      label: 'Exotic Seed',        category: 'seed',     icon: 'item.exotic-seed',      blurb: 'Rare seed stock for special colony strains.',      sell: 0 },
  'space-feather':    { id: 'space-feather',    label: 'Space Feather',      category: 'misc',     icon: 'item.space-feather',    blurb: 'Light feather shed by sky-drifting colony birds.', sell: 0 },
  'data-crystal':     { id: 'data-crystal',     label: 'Data Crystal',       category: 'material', icon: 'item.data-crystal',     blurb: 'Encoded crystal storing colony telemetry.',        sell: 0 },
  'rare-mineral':     { id: 'rare-mineral',     label: 'Rare Mineral',       category: 'material', icon: 'item.rare-mineral',     blurb: 'Scarce mineral prized by colony geologists.',      sell: 0 },
  'weeds':            { id: 'weeds',            label: 'Weeds',              category: 'misc',     icon: 'item.weeds',            blurb: 'Common growth cluttering farm rows.',              sell: 0 },
  'flowers':          { id: 'flowers',          label: 'Flowers',            category: 'misc',     icon: 'item.flowers',          blurb: 'Bright blooms grown along colony pathways.',       sell: 0 },
  'seed-space-wheat':        { id: 'seed-space-wheat',       label: 'Space Wheat Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Space Wheat seeds for colony rows.',  sell: 0 },
  'seed-star-berry':        { id: 'seed-star-berry',       label: 'Star Berry Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Star Berry seeds for colony rows.',  sell: 0 },
  'seed-moon-melon':        { id: 'seed-moon-melon',       label: 'Moon Melon Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Moon Melon seeds for colony rows.',  sell: 0 },
  'seed-plasma-tomato':        { id: 'seed-plasma-tomato',       label: 'Plasma Tomato Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Plasma Tomato seeds for colony rows.',  sell: 0 },
  'seed-nebula-pepper':        { id: 'seed-nebula-pepper',       label: 'Nebula Pepper Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Nebula Pepper seeds for colony rows.',  sell: 0 },
  'seed-glow-kelp':        { id: 'seed-glow-kelp',       label: 'Glow Kelp Seeds',        category: 'seed',     icon: 'item.seeds',        blurb: 'Packet of Glow Kelp seeds for colony rows.',  sell: 0 },
  'sprinkler':             { id: 'sprinkler',            label: 'Sprinkler',              category: 'material', icon: 'item.tech-part',    blurb: 'Colony irrigation rig that waters the four neighbours overnight.', sell: 0 },
  'hoe':              { id: 'hoe',              label: 'Hoe',                category: 'tool',     icon: 'item.hoe',              blurb: 'Tilling blade for breaking colony soil.',          sell: 0 },
  'watering':         { id: 'watering',         label: 'Watering Can',       category: 'tool',     icon: 'item.watering',         blurb: 'Can for watering young colony crops.',             sell: 0 },
  'pickaxe':          { id: 'pickaxe',          label: 'Pickaxe',            category: 'tool',     icon: 'item.pickaxe',          blurb: 'Mining pick for shafts and ore seams.',            sell: 0 },
  'rod':              { id: 'rod',              label: 'Fishing Rod',        category: 'tool',     icon: 'item.rod',              blurb: 'Casting rod for colony fishing spots.',            sell: 0 },
};

const CATEGORY_ORDER = ['seed', 'crop', 'fish', 'ore', 'animal', 'cooked', 'material', 'tool', 'misc'];

function itemInfo(id) {
  const entry = ITEMS[id];
  if (entry) return entry;
  return { id, label: id, category: 'misc', icon: 'item.unknown', blurb: '', sell: 0 };
}

function sortItems(ids) {
  const orderIndex = {};
  CATEGORY_ORDER.forEach((c, i) => { orderIndex[c] = i; });
  const decorated = ids.map((id, index) => ({ id, index, info: itemInfo(id) }));
  decorated.sort((a, b) => {
    const ca = orderIndex[a.info.category] ?? CATEGORY_ORDER.length;
    const cb = orderIndex[b.info.category] ?? CATEGORY_ORDER.length;
    if (ca !== cb) return ca - cb;
    if (a.info.label !== b.info.label) return a.info.label < b.info.label ? -1 : 1;
    return a.index - b.index;
  });
  return decorated.map((d) => d.id);
}

export { ITEMS, CATEGORY_ORDER, itemInfo, sortItems };
