// verify_juice.mjs — SF100: EVERY ACTION ANSWERS WITH MOTION.
// The Juice toolkit is pure + tiny: five functions, each taking the scene
// first, none importing Phaser. Here a fake scene with chainable stubs records
// exactly what each function creates, tweens and destroys, so the feel of the
// game is contract-tested like its stamina. Reduced-motion behaviour (the
// localStorage key Motion.js reads) is asserted too: everything is a no-op
// EXCEPT popText, which must still answer — minus the rise.
import { popText, flyToBag, squash, puff, shake } from '../client/systems/Juice.js';
import { setReducedMotion } from '../client/systems/Motion.js';

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' :: ' + detail : ''));
  if (!cond) failures++;
};

// ── headless localStorage stub (Motion.js reads `sf.reducedMotion`) ──
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

// ── the fake scene: chainable stubs recording every call ──
function stubObj(kind, props = {}) {
  const obj = {
    kind,
    ...props,
    destroyed: false,
    active: true,
    scaleX: props.scaleX ?? 1,
    scaleY: props.scaleY ?? 1,
    alpha: props.alpha ?? 1,
    depth: 0,
    scrollFactor: 1,
    origin: null,
    x: props.x ?? 0,
    y: props.y ?? 0,
    setDepth(d) { this.depth = d; return this; },
    setScrollFactor(f) { this.scrollFactor = f; return this; },
    setOrigin(a, b) { this.origin = [a, b]; return this; },
    setText(s) { this.text = s; return this; },
    setVisible() { return this; },
    setScale(x, y) { this.scaleX = x; this.scaleY = y ?? x; return this; },
    setAlpha(a) { this.alpha = a; return this; },
    destroy() { this.destroyed = true; },
  };
  return obj;
}

function fakeScene() {
  const created = [];
  const tweens = [];
  const scene = {
    created,
    tweens: {
      list: tweens,
      add(cfg) { tweens.push(cfg); return { stop() {} }; },
    },
    cameras: {
      main: {
        worldView: { x: 100, y: 200, width: 960, height: 540 },
        shakeCalls: [],
        shake(ms, amt) { this.shakeCalls.push({ ms, amt }); return this; },
      },
    },
    hotbar: { x: 480, y: 456 },
    add: {
      text(x, y, txt, style) { const o = stubObj('text', { x, y, text: txt, style }); created.push(o); return o; },
      image(x, y, key) { const o = stubObj('image', { x, y, texture: key }); created.push(o); return o; },
      circle(x, y, r, color) { const o = stubObj('circle', { x, y, radius: r, color }); created.push(o); return o; },
    },
  };
  return scene;
}

function runTweens(scene, progress = 0.5) {
  for (const tw of scene.tweens.list) {
    if (tw.onUpdate) tw.onUpdate({ progress });
    if (tw.onComplete) tw.onComplete();
  }
}

// normal motion first: clear any stored override
store.delete('sf.reducedMotion');
if (globalThis.window) delete globalThis.window.matchMedia;

// 1. popText: cream world-space text, chainable, rises + fades + destroys.
{
  const s = fakeScene();
  const t = popText(s, 300, 400, '+1 space-wheat');
  check('popText creates one world-space text object', s.created.length === 1 && s.created[0] === t && t.kind === 'text');
  check('popText uses the cream default color', t.style.color === '#f8d797', t.style.color);
  check('popText centers on the world point', JSON.stringify(t.origin) === '[0.5,0.5]', JSON.stringify(t.origin));
  check('popText tweens rise above the spawn point', s.tweens.list.length === 1 && s.tweens.list[0].targets === t &&
    s.tweens.list[0].y === 400 - 28, `y ${s.tweens.list[0]?.y}`);
  check('popText tween lasts ms=700 and fades alpha', s.tweens.list[0].duration === 700 && s.tweens.list[0].alpha === 0);
  check('popText honors a custom color/rise/ms', (() => {
    const s2 = fakeScene();
    popText(s2, 10, 10, 'MISS', { color: '#9fe8d0', rise: 12, ms: 250 });
    const tw = s2.tweens.list[0];
    return s2.created[0].style.color === '#9fe8d0' && tw.y === -2 && tw.duration === 250;
  })(), 'teal, rise 12, ms 250');
  check('popText destroys its text in onComplete', (t.destroyed = false, runTweens(s), t.destroyed));
}

// 2. flyToBag: starts at the world point converted through worldView, scrollFactor 0,
//    arcs to the hotbar, shrinks, destroys.
{
  const s = fakeScene();
  const icon = flyToBag(s, 400, 500, 'item.space-wheat');
  check('flyToBag creates one icon image', s.created.length === 1 && s.created[0] === icon && icon.kind === 'image');
  check('flyToBag uses the given icon key', icon.texture === 'item.space-wheat', icon.texture);
  check('flyToBag converts the world point via worldView', icon.x === 400 - 100 && icon.y === 500 - 200,
    `screen (${icon.x},${icon.y})`);
  check('flyToBag pins the icon to the screen', icon.scrollFactor === 0);
  const flight = s.tweens.list[0];
  check('flyToBag tweens the icon for ms=520', flight && flight.targets === icon && flight.duration === 520);
  check('flyToBag shrinks toward the bag', s.tweens.list.length >= 2 && s.tweens.list[1].scaleX === 0.45 && s.tweens.list[1].scaleY === 0.45);
  // mid-flight the icon must be above the straight line (the arc reads as a toss)
  const midStart = 400 - 100, midEnd = 480;
  const straightY = 300 + (456 - 300) * 0.5;
  runTweens(s, 0.5);
  check('flyToBag arcs above the straight line at mid-flight', icon.y < straightY, `arc ${icon.y} < line ${straightY}`);
  check('flyToBag lands on the default hotbar x/y', (() => {
    const s2 = fakeScene();
    const i2 = flyToBag(s2, 400, 500, 'item.space-wheat');
    runTweens(s2, 1);
    return i2.x === 480 && i2.y === 456;
  })(), 'hotbar (480,456)');
  check('flyToBag destroys the icon in onComplete', (icon.destroyed = false, runTweens(s), icon.destroyed));
  check('flyToBag honors an explicit screen target', (() => {
    const s2 = fakeScene();
    const i2 = flyToBag(s2, 400, 500, 'item.crate', { targetX: 60, targetY: 30, ms: 300 });
    runTweens(s2, 1);
    return i2.x === 60 && i2.y === 30 && s2.tweens.list[0].duration === 300;
  })(), '(60,30) in 300ms');
}

// 3. squash: yoyo scale relative to the sprite's CURRENT scale, restores it.
{
  const s = fakeScene();
  const spr = stubObj('image'); spr.scaleX = 2; spr.scaleY = 2; // already enlarged art
  squash(s, spr);
  const tw = s.tweens.list[0];
  check('squash tweens to 1.12x / 0.88y of the current scale', tw.scaleX === 2 * 1.12 && tw.scaleY === 2 * 0.88,
    `${tw.scaleX}/${tw.scaleY}`);
  check('squash yoyos back within ms=90', tw.yoyo === true && tw.duration === 45, `yoyo ${tw.yoyo}, dur ${tw.duration}`);
  check('squash restores the original scale in onComplete', (() => {
    runTweens(s);
    return spr.scaleX === 2 && spr.scaleY === 2;
  })(), `${spr.scaleX}/${spr.scaleY}`);
  check('squash honors custom x/y/ms', (() => {
    const s2 = fakeScene();
    squash(s2, stubObj('image'), { x: 1.3, y: 0.7, ms: 140 });
    const tw2 = s2.tweens.list[0];
    return tw2.scaleX === 1.3 && tw2.scaleY === 0.7 && tw2.duration === 70;
  })());
  check('squash ignores a dead sprite', (() => {
    const s2 = fakeScene();
    const dead = stubObj('image'); dead.destroyed = true; dead.active = false;
    squash(s2, dead);
    return s2.tweens.list.length === 0;
  })());
}

// 4. puff: n small circles burst outward 6-14 px, fade, destroy.
{
  const s = fakeScene();
  puff(s, 250, 330, { color: 0xb89a7a, n: 6 });
  const dots = s.created.filter((o) => o.kind === 'circle');
  check('puff spawns exactly n circles', s.created.length === 6 && dots.length === 6, `${s.created.length} objects`);
  check('puff dots use the colony dust color', dots.every((d) => d.color === 0xb89a7a));
  check('puff dots are small circles at the world point', dots.every((d) => d.radius <= 3 && d.x === 250 && d.y === 330));
  const puffs = s.tweens.list.filter((tw) => dots.includes(tw.targets));
  check('puff tweens every dot outward and fades it', puffs.length === 6 && puffs.every((tw) => tw.alpha === 0 && tw.x !== undefined && tw.y !== undefined));
  const dists = puffs.map((tw) => Math.hypot(tw.x - 250, tw.y - 330));
  check('puff bursts travel 6-14 px outward', dists.every((d) => d >= 6 - 1e-6 && d <= 14 + 1e-6),
    `distances ${dists.map((d) => d.toFixed(1)).join(', ')}`);
  check('puff dots spread in different directions', new Set(puffs.map((tw) => Math.round(Math.atan2(tw.y - 330, tw.x - 250) * 10))).size >= 4);
  check('puff destroys every dot in onComplete', (runTweens(s), dots.every((d) => d.destroyed)));
  check('puff honors n=3 with the default color', (() => {
    const s2 = fakeScene();
    puff(s2, 0, 0, { n: 3 });
    return s2.created.length === 3 && s2.created.every((o) => o.color === 0xb89a7a);
  })());
}

// 5. shake: camera shake with the colony defaults.
{
  const s = fakeScene();
  shake(s);
  check('shake hits the main camera once', s.cameras.main.shakeCalls.length === 1);
  check('shake defaults to ms=90 amt=0.003', s.cameras.main.shakeCalls[0].ms === 90 && s.cameras.main.shakeCalls[0].amt === 0.003,
    JSON.stringify(s.cameras.main.shakeCalls[0]));
  check('shake honors custom ms/amt', (() => {
    const s2 = fakeScene();
    shake(s2, { ms: 200, amt: 0.008 });
    return s2.cameras.main.shakeCalls[0].ms === 200 && s2.cameras.main.shakeCalls[0].amt === 0.008;
  })());
}

// ── reduced motion: everything is a no-op EXCEPT popText ──
setReducedMotion(true);
check('Motion.js override is stored under the key Juice reads', store.get('sf.reducedMotion') === '1');
{
  const s = fakeScene();
  shake(s);
  puff(s, 10, 10);
  flyToBag(s, 10, 10, 'item.unknown');
  squash(s, stubObj('image'));
  check('reduced motion: shake is a no-op', s.cameras.main.shakeCalls.length === 0);
  check('reduced motion: puff creates nothing and tweens nothing', s.created.length === 0 && s.tweens.list.length === 0);
  check('reduced motion: flyToBag is a no-op', !s.created.some((o) => o.kind === 'image'));
  check('reduced motion: squash is a no-op', !s.tweens.list.some((tw) => tw.scaleX !== undefined));
  const t = popText(s, 50, 60, '+1 wheat');
  check('reduced motion: popText STILL shows the text', !!t && s.created.some((o) => o === t && o.text === '+1 wheat'));
  const tw = s.tweens.list.find((w) => w.targets === t);
  check('reduced motion: popText keeps the fade but drops the rise', tw && tw.y === undefined && tw.alpha === 0 && tw.duration === 700,
    JSON.stringify({ y: tw && tw.y, alpha: tw && tw.alpha }));
  check('reduced motion: popText still destroys in onComplete', (runTweens(s), t.destroyed));
}
setReducedMotion(false);
check('override off returns to full motion', store.get('sf.reducedMotion') === '0');

if (failures) {
  console.error(`\nJUICE: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nJUICE: pop, fly, squash, puff, shake — every action answers with motion, reduced-motion respected ✓');
