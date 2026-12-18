// verify_pack_input.mjs — SF115: the pack panel receives the mouse in the real game.
// Static wiring checks; client/_qa/walk_smoke.mjs drags real slots with a real pointer.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../client/scenes/PlanetScene.js', import.meta.url), 'utf8');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};
const body = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
const num = (re) => Number((src.match(re) || [])[1]);

const render = body('  _renderBackpack() {', '  _packHover(slot, pointer) {');
check('every rendered pack child is pinned to the screen (scrollFactor 0, children included)',
  render.includes('this.backpackPanel.list.forEach((o) => o.setScrollFactor(0));')
  && render.lastIndexOf('this.backpackPanel.add(') < render.lastIndexOf('this.backpackPanel.list.forEach((o) => o.setScrollFactor(0));'));   // SF112: the Skills branch pins its own rows too

const hover = body('  _packHover(slot, pointer) {', '  _makePackFloat(');
check('hover declares its label once (no shadowed const that throws)', (hover.match(/const text\b/g) || []).length === 1);
check('a press starts the drag', /_packPress\(slot, pointer\) \{[\s\S]*?this\._drag = \{/.test(src));

const drop = body('  _packDrop(pointer) {', '  openSmithy() {');
check('a reorder starts from the visible order, so a first drag moves something',
  drop.indexOf('this._packOrder = [...shown, ...rest];') > 0
  && drop.indexOf('this._packOrder = [...shown, ...rest];') < drop.indexOf('moveItem('));

const titleY = num(/const bkTitle = this\.add\.text\(0, (-?\d+), 'PACK'/);
const stripY = num(/const stripY = (-?\d+);/);
const pinY = num(/const pinY = (-?\d+);/);
const gridY = num(/this\._backpackGridY = (-?\d+);/);
check('the title sits above the tool strip (cells are 46 px tall)', titleY + 10 <= stripY - 23, `title ${titleY}, strip ${stripY}`);
check('the grid starts right below the pin hint', gridY - (pinY + 54) >= 12 && gridY - (pinY + 54) <= 40, `hint ${pinY + 54}, grid ${gridY}`);

if (failed) { console.error(`\nPACK INPUT: ${failed} check(s) failed`); process.exit(1); }
console.log('\nPACK INPUT: all checks passed');
