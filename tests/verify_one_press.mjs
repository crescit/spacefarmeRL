// verify_one_press.mjs — SF116: the press that closes a dialogue never fires the thing you stand on.
// Runs each scene's real latch methods on a stub, plus static wiring checks; walk_smoke.mjs plays it with real keys.
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };

for (const [label, file] of [['ship', 'client/scenes/SpaceshipScene.js'], ['planet', 'client/scenes/PlanetScene.js']]) {
  const src = read(file);
  const method = (name) => {
    const at = src.indexOf(`\n  ${name}() {`);
    const oneLine = src.slice(at + 1, src.indexOf('\n', at + 1));
    return oneLine.trimEnd().endsWith('}') ? oneLine : src.slice(at + 1, src.indexOf('\n  }', at) + 4);
  };
  // JustDown reads a press once, like Phaser's
  const JustDown = (k) => { const j = k.just; k.just = false; return j; };
  const Scene = new Function('Phaser', `return class { ${method('_latchInteract')}\n${method('_interactPressed')} }`)(
    { Input: { Keyboard: { JustDown } } });
  const s = new Scene();
  s.spaceKey = { isDown: false, just: false }; s.eKey = { isDown: false, just: false };
  const press = () => { s.spaceKey.isDown = true; s.spaceKey.just = true; };
  press();
  check(`${label}: a fresh press interacts`, s._interactPressed() === true);
  s._latchInteract(); s.spaceKey.just = true;
  check(`${label}: the press that closed a box is swallowed while held`, s._interactPressed() === false);
  check(`${label}: the swallowed press does not fire a frame later`, s._interactPressed() === false);
  s.spaceKey.isDown = false;
  check(`${label}: releasing alone does nothing`, s._interactPressed() === false);
  press();
  check(`${label}: the next press interacts again`, s._interactPressed() === true);

  check(`${label}: keyup on SPACE and E clears the latch`,
    /keyup-SPACE', \(\) => \{ this\._interactLatch = false; \}/.test(src) && /keyup-E', \(\) => \{ this\._interactLatch = false; \}/.test(src));
  check(`${label}: _pressAction runs only behind the latch`,
    /if \(this\._interactPressed\(\)\) \{\s*this\._pressAction\(\);/.test(src));
  check(`${label}: closing panels latches`, /\n  closeAllPanels\(\) \{[\s\S]{0,400}this\._latchInteract\(\)/.test(src));
}
const ship = read('client/scenes/SpaceshipScene.js');
check('ship: dismissing a dialogue latches', /dismissDialogue\(\) \{\s*this\._latchInteract\(\)/.test(ship));
const act = ship.slice(ship.indexOf('\n  _pressAction() {'));
check('ship: an open dialogue takes the press before a nearby object',
  act.indexOf('this.dismissDialogue()') > 0 && act.indexOf('this.dismissDialogue()') < act.indexOf('this.handleInteract()'));

if (failed) { console.error(`\nONE PRESS: ${failed} check(s) failed`); process.exit(1); }
console.log('\nONE PRESS: all checks passed');
