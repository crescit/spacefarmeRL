// walk_smoke.mjs — SF113: play the opening like a person. Real CDP key events
// only: this script NEVER writes playerSpr.x/y, credits or tutorial state; it
// reads state with Runtime.evaluate to steer and to check. The one shortcut is
// the ship → planet jump, which calls the same landOnPlanet() the airlock uses.
// Batch 3 shipped green while the planet froze on the first step and the
// greenhouse deck was walled off; this gate walks, so both would have failed.
//
// Runs in its own browser context (fresh storage = a brand-new player), so it
// does not depend on what playtest_full.mjs left behind.
// Usage: node client/_qa/walk_smoke.mjs   (Chrome on :9333, game on :8900)
// Later cards extend it: reuse key()/hold()/walkTo()/closeDialogs().
const BASE = process.env.SF_CDP_BASE || 'http://127.0.0.1:9333';
const GAME = process.env.SF_GAME_URL || 'http://localhost:8900';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── CDP plumbing: browser socket (contexts) + page socket (the game) ──
function socket(url) {
  const ws = new WebSocket(url);
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) listeners.forEach((fn) => fn(m));
  };
  const ready = new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  // every CDP call times out (30 s): a wedged renderer must FAIL, not hang the gate
  const cmd = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); rej(new Error(method + ': no reply in 30 s')); }, 30000);
    pending.set(i, (m) => { clearTimeout(t); m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m.result); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { ws, ready, cmd, on: (fn) => listeners.push(fn) };
}

// Whole-run watchdog: the accept line must end. 8 minutes is ~2x a slow run.
const WATCHDOG_MS = Number(process.env.WALK_TIMEOUT_MS || 8 * 60 * 1000);
setTimeout(() => {
  console.log(`FAIL walk smoke finished in time  — watchdog after ${WATCHDOG_MS / 1000} s`);
  console.log('\n===== WALK: watchdog, 1 failed =====');
  summaryPrinted = true;
  process.exit(1);
}, WATCHDOG_MS).unref();
// Any other way out (a CDP timeout, a thrown error) still prints a WALK line
// so live_smoke.sh's grep shows why.
let summaryPrinted = false;
process.on('exit', (code) => {
  if (!summaryPrinted) console.log(`FAIL walk smoke ended early (exit ${code})\n===== WALK: ended early, 1 failed =====`);
});

const version = await (await fetch(BASE + '/json/version')).json();
const browser = socket(version.webSocketDebuggerUrl);
await browser.ready;
// A game tab left open by an earlier QA script (playtest_full) keeps its renderer busy and this tab's main
// thread never answers (Runtime.evaluate times out, Phaser never boots). Close leftover game tabs first.
for (const t of await (await fetch(BASE + '/json/list')).json()) {
  if (t.type === 'page' && t.url.startsWith(GAME)) await browser.cmd('Target.closeTarget', { targetId: t.id }).catch(() => {});
}
const { browserContextId } = await browser.cmd('Target.createBrowserContext', { disposeOnDetach: true });
const { targetId } = await browser.cmd('Target.createTarget', { url: 'about:blank', browserContextId });
let pageInfo = null;
for (let i = 0; i < 20 && !pageInfo; i++) {
  pageInfo = (await (await fetch(BASE + '/json/list')).json()).find((t) => t.id === targetId);
  if (!pageInfo) await sleep(100);
}
const page = socket(pageInfo.webSocketDebuggerUrl);
await page.ready;
// A tab left open by an earlier QA script (playtest_full) stays the foreground page; Chrome then throttles
// requestAnimationFrame here and Phaser never boots. Bring this tab to the front.
await browser.cmd('Target.activateTarget', { targetId });
const { cmd } = page;

const errors = [];
page.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errors.push(((d.exception && d.exception.description) || d.text || '?').split('\n').slice(0, 2).join(' | '));
  }
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  — ' + detail : ''));
  return ok;
};
async function done() {
  check('no runtime exceptions during the walk', errors.length === 0, errors.slice(0, 3).join(' || ') || 'clean');
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n===== WALK: ${results.length} checks, ${failed} failed =====`);
  summaryPrinted = true;
  try { await browser.cmd('Target.closeTarget', { targetId }); } catch {}
  try { await browser.cmd('Target.disposeBrowserContext', { browserContextId }); } catch {}
  process.exit(failed ? 1 : 0);
}
async function bail(why) { check(why, false); await done(); }

// A first boot in a fresh profile can hold the page's main thread for tens of
// seconds (swiftshader building textures); a read that gets no reply counts
// as "not ready yet" — callers poll — instead of killing the run.
const evl = async (expr) => {
  let r;
  try { r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); }
  catch (e) { return { __ex: String(e.message || e) }; }
  if (r.exceptionDetails) return { __ex: (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text };
  return r.result.value;
};

// ── trusted keyboard ──
const KEYS = {
  Space: [' ', 32], Escape: ['Escape', 27], Enter: ['Enter', 13],
  KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68],
  KeyE: ['e', 69], KeyI: ['i', 73], KeyM: ['m', 77], KeyN: ['n', 78],
  Digit1: ['1', 49], Digit2: ['2', 50], Digit3: ['3', 51], Digit4: ['4', 52], Digit5: ['5', 53],
};
async function keyEvent(type, code) {
  const [key, vk] = KEYS[code];
  const p = { type, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
  if (type === 'keyDown' && key.length === 1) p.text = key;
  await cmd('Input.dispatchKeyEvent', p);
}
// Headless swiftshader can run the game at ~14 fps, so a key is held for two
// frames (never less than 100 ms) or Phaser may never see it.
let frameMs = 1000 / 60;
async function refreshFrameMs() {
  const fps = await evl('SpaceFarmer && SpaceFarmer.game ? SpaceFarmer.game.loop.actualFps : 60');
  frameMs = 1000 / Math.max(5, Math.min(60, Number(fps) || 60));
}
async function key(code, after = 250) {
  await keyEvent('keyDown', code); await sleep(Math.max(100, frameMs * 2));
  await keyEvent('keyUp', code); await sleep(Math.max(after, frameMs * 2));
}
async function hold(code, ms) { await keyEvent('keyDown', code); await sleep(ms); await keyEvent('keyUp', code); await sleep(frameMs * 2); }
// Press until the game says it worked — a patient player presses again.
async function keyUntil(code, cond, tries = 4) {
  for (let i = 0; i < tries; i++) {
    if (await evl(cond) === true) return true;
    await key(code, 300);
  }
  return (await evl(cond)) === true;
}

// ── scene helpers ──
const SCENE = (k) => `SpaceFarmer.game.scene.getScene('${k}')`;
const activeScenes = async () => {
  const a = await evl(`window.SpaceFarmer && SpaceFarmer.game ? SpaceFarmer.game.scene.getScenes(true).map(s => s.scene.key) : []`);
  return Array.isArray(a) ? a : [];
};
async function waitScene(k, ms) {
  for (const end = Date.now() + ms; Date.now() < end;) {
    if ((await activeScenes()).includes(k)) return true;
    await sleep(250);
  }
  return false;
}
const pos = (k) => evl(`(() => { const s = ${SCENE(k)}; return s && s.playerSpr ? [s.playerSpr.x, s.playerSpr.y] : null; })()`);

// A dialogue box or panel swallows movement; close it like a player would.
async function closeDialogs(k, max = 8) {
  for (let i = 0; i < max; i++) {
    const open = await evl(`(() => { const s = ${SCENE(k)}; if (!s) return false;
      return !!((s.dialogueBox && s.dialogueBox.visible) || s.inDialogue); })()`);
    if (!open) return true;
    await key('Space', 350);
  }
  return false;
}

// Steer to a pixel target: X axis first, then Y. Each hold covers ~80% of the
// gap at the player's real speed (px per frame × measured fps), never shorter
// than 1.5 frames, so the player settles instead of overshooting. FAIL when
// 1.5 s of holding moves nothing.
async function walkTo(k, tx, ty, label) {
  await refreshFrameMs();
  const speed = Number(await evl(`${SCENE(k)}.playerSpeed`)) || 4;   // px per frame
  const tol = Math.max(12, speed * 2);
  for (const axis of [0, 1]) {
    const target = axis === 0 ? tx : ty;
    let stuckMs = 0;
    for (let tries = 0; tries < 80; tries++) {
      const p = await pos(k);
      if (!p) return check(`walk to ${label}`, false, 'no player sprite');
      const d = target - p[axis];
      if (Math.abs(d) <= tol) break;
      const code = axis === 0 ? (d > 0 ? 'KeyD' : 'KeyA') : (d > 0 ? 'KeyS' : 'KeyW');
      const ms = Math.max(frameMs * 1.5, Math.min(900, (Math.abs(d) / speed) * frameMs * 0.8));
      await hold(code, ms);
      const q = await pos(k);
      const moved = Math.abs(q[axis] - p[axis]);
      stuckMs = moved < 1 ? stuckMs + ms : 0;
      if (stuckMs >= 1500) {
        return check(`walk to ${label}`, false, `stuck at (${Math.round(q[0])},${Math.round(q[1])}) heading for (${tx},${ty})`);
      }
    }
  }
  const p = await pos(k);
  const ok = Math.abs(p[0] - tx) <= tol * 2 && Math.abs(p[1] - ty) <= tol * 2;   // the other axis may drift a step
  return check(`walk to ${label}`, ok, `at (${Math.round(p[0])},${Math.round(p[1])})`);
}
async function walkPath(k, points, label) {
  for (let i = 0; i < points.length; i++) {
    const ok = await walkTo(k, points[i][0], points[i][1], i === points.length - 1 ? label : `${label} (leg ${i + 1})`);
    if (!ok) return false;
  }
  return true;
}

// ═══ 1. intro → ship ═══
await cmd('Page.enable'); await cmd('Runtime.enable');
await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
await cmd('Page.navigate', { url: GAME });
if (!check('boot: intro active', await waitScene('IntroScene', 90000))) {
  const diag = await evl(`JSON.stringify({ url: location.href, ready: document.readyState, sf: !!window.SpaceFarmer,
    game: !!(window.SpaceFarmer && SpaceFarmer.game), scenes: window.SpaceFarmer && SpaceFarmer.game ?
    SpaceFarmer.game.scene.scenes.map(s => s.scene.key + ':' + s.sys.settings.status) : null,
    hidden: document.hidden, canvas: document.querySelectorAll('canvas').length })`);
  console.log('boot diag:', typeof diag === 'string' ? diag : JSON.stringify(diag));
  await bail('cannot continue without the intro');
}
await sleep(1500);
let onShip = false;
for (let i = 0; i < 20 && !onShip; i++) {
  await key('Space', 700);
  onShip = (await activeScenes()).includes('SpaceshipScene');
}
if (!check('intro → ship with SPACE only', onShip)) await bail('cannot continue without the ship');
await sleep(800);

// ═══ 2. ship tutorial on foot ═══
const SHIP = 'SpaceshipScene';
const shipState = () => evl(`(() => { const s = ${SCENE(SHIP)}; return { step: s.tutorialStep, eq: s.equipped,
  credits: s.credits, planters: s.planters.map(p => p.state) }; })()`);
await closeDialogs(SHIP);

const S = SCENE(SHIP);
// MENU (M) → BACKPACK (1) → tool digit → ESC, each press repeated until the
// game shows it took (the hub/backpack/equipped flags), like a patient player.
async function shipEquip(tool, digit) {
  await keyUntil('KeyM', `${S}.showingHub || ${S}.showingBackpack`);
  await keyUntil('Digit1', `${S}.showingBackpack`);
  await keyUntil(digit, `${S}.equipped === '${tool}'`);
  await keyUntil('Escape', `!${S}.showingBackpack && !${S}.showingHub`);
  const st = await shipState();
  return check(`MENU → BACKPACK equips the ${tool}`, st.eq === tool, `equipped '${st.eq}'`);
}

// cryo pod (12,8 in tiles)
if (!await walkPath(SHIP, [[400, 208], [400, 280]], 'cryo pod')) await done();
await keyUntil('Space', `${S}.tutorialStep >= 1`, 3);
let st = await shipState();
check('cryo pod: SPACE wakes you (tutorialStep ≥ 1)', st.step >= 1, `step ${st.step}`);
await closeDialogs(SHIP);
// SF120 — the hotbar keys work on the ship: 4 equips the pickaxe, I opens the backpack
await keyUntil('Digit4', `${S}.equipped === 'pickaxe'`);
check("ship: pressing 4 equips the pickaxe", await evl(`${S}.equipped`) === 'pickaxe');
await keyUntil('KeyI', `${S}.showingBackpack`);
check('ship: pressing I opens the backpack', await evl(`${S}.showingBackpack && ${S}.backpackPanel.visible`) === true);
await keyUntil('Escape', `!${S}.showingBackpack`);
await closeDialogs(SHIP);

// bridge console (40,4): up to row 4, along the deck, through the divider door
if (!await walkPath(SHIP, [[400, 144], [1280, 144]], 'bridge console')) await done();
const creditsBefore = (await shipState()).credits;
await keyUntil('Space', `${S}.credits > ${creditsBefore}`, 3);
st = await shipState();
check('bridge console: SPACE mines (step ≥ 2, credits up)', st.step >= 2 && st.credits > creditsBefore,
  `step ${st.step}, credits ${creditsBefore} → ${st.credits}`);
await closeDialogs(SHIP);

// greenhouse: down the right deck, left to the divider door, down through the deck door
await shipEquip('hoe', 'Digit2');
await closeDialogs(SHIP);
if (!await walkPath(SHIP, [[1280, 464], [1008, 464], [1008, 672]], 'greenhouse planters (through the deck door)')) await done();
await keyUntil('Space', `${S}.planters.some(p => p.state === 'tilled')`, 3);
st = await shipState();
check('planter: SPACE with the hoe tills it', st.planters.includes('tilled'), JSON.stringify(st.planters));
await closeDialogs(SHIP);

// SF116 — the bunk (22,4): SPACE sleeps, the SPACE that closes the dawn line must not sleep again
if (!await walkPath(SHIP, [[1008, 464], [1280, 464], [1280, 144], [704, 144]], 'bunk')) await done();
const day0 = await evl(`${S}.dayCount`);
await keyUntil('Space', `${S}.dayCount > ${day0}`, 1);
for (let i = 0; i < 40 && await evl(`${S}._sleeping || !${S}.dialog.visible`) !== false; i++) await sleep(200);
const day1 = await evl(`${S}.dayCount`);
await key('Space', 300);
const dawnClosed = await evl(`!${S}.dialog.visible`);
await sleep(2500);   // a second sleep would fade out and advance the day by now
const day2 = await evl(`${S}.dayCount`);
check('bunk: sleep + close advances the day exactly once', day1 === day0 + 1 && day2 === day1 && dawnClosed === true,
  `day ${day0} → ${day1} → ${day2}, dawn line closed ${dawnClosed}`);

// ═══ 3. planet: the same transition the airlock uses, then real steps ═══
const landed = await evl(`(() => { const s = ${SCENE(SHIP)}; if (!s.landOnPlanet) return 'no landOnPlanet'; s.landOnPlanet(); return 'ok'; })()`);
check('landOnPlanet() available', landed === 'ok', String(landed && landed.__ex || landed));
if (!check('planet scene active', await waitScene('PlanetScene', 20000))) await bail('cannot continue without the planet');
const PLANET = 'PlanetScene';
for (let i = 0; i < 40; i++) {
  const ready = await evl(`(() => { const s = ${SCENE(PLANET)}; const n = SpaceFarmer.net;
    return !!(s && s.playerSpr && n && n.connected); })()`);
  if (ready) break;
  await sleep(250);
}
await sleep(1500);
await closeDialogs(PLANET);

for (const [code, axis, sign] of [['KeyW', 1, -1], ['KeyS', 1, 1], ['KeyA', 0, -1], ['KeyD', 0, 1]]) {
  const p = await pos(PLANET);
  await hold(code, 600);
  const q = await pos(PLANET);
  const moved = (q[axis] - p[axis]) * sign;
  check(`planet: holding ${code.slice(3)} walks the player`, moved >= 8, `moved ${Math.round(moved)} px`);
}
const f1 = await evl('SpaceFarmer.game.loop.frame');
await sleep(2000);
const f2 = await evl('SpaceFarmer.game.loop.frame');
// a frozen loop advances 0 frames; headless swiftshader can run at ~6 fps
check('planet: game loop still running 2 s after walking', f2 - f1 > 2, `frames ${f1} → ${f2}`);

// ═══ 4. SF114: till the farm — the SERVER tile under the map tile records it ═══
const P = SCENE(PLANET);
// SF122 — the bottom fence is solid away from its gate: hold W up column 8 from below it
if (await walkTo(PLANET, 8 * 32 + 16, 18 * 32 + 16, 'below the farm fence (column 8)')) {
  await hold('KeyW', 1500);
  const stopped = await pos(PLANET);
  check('fence: holding W below the bottom fence stops at it', stopped[1] >= 16 * 32, `y ${Math.round(stopped[1])} (fence row 15 ends at ${16 * 32})`);
}
// in through the south gate (column 12) to map (12,14) = server (4,7): inside the plot, no debris
if (!await walkPath(PLANET, [[12 * 32 + 16, 18 * 32 + 16], [12 * 32 + 16, 14 * 32 + 16]], 'farm plot (through the south gate)')) await done();
await keyUntil('Digit2', `${P}.equipped === 'hoe'`);
const underfoot = () => evl(`(() => { const s = ${P}; const t = s._resolveInteractTarget();
  const tx = Math.floor(s.playerSpr.x / 32), ty = Math.floor(s.playerSpr.y / 32);
  return { kind: t && t.kind, label: t && t.label, srv: SpaceFarmerFarmGrid.toServer(tx, ty) }; })()`);
// A wandering NPC next to the player takes SPACE (SF117): wait for them to pass, else move along the plot.
let swung = await underfoot();
for (const ty of [13, 12, 10, 13]) {   // server (4,6) (4,5) (4,3): clear of the debris pattern
  for (const end = Date.now() + 8000; swung.kind !== 'tile' && Date.now() < end;) { await sleep(300); swung = await underfoot(); }
  if (swung.kind === 'tile') break;
  await walkTo(PLANET, 12 * 32 + 16, ty * 32 + 16, `farm plot, row ${ty} (an NPC was in the way)`);
  swung = await underfoot();
}
check('farm: the plot tile underfoot offers to till', swung.kind === 'tile' && !!swung.srv, JSON.stringify(swung));
const serverTile = (t) => evl(`(() => { const f = SpaceFarmer.net.getFarmState();
  const t = f && f.tiles.find(t => t.x === ${t.x} && t.y === ${t.y}); return t ? t.type : null; })()`);
await key('Space', 0);
let tilled = null;
for (const end = Date.now() + 2000; Date.now() < end && tilled !== 'tilled';) {
  tilled = await serverTile(swung.srv || { x: -1, y: -1 });
  await sleep(100);
}
check('farm: SPACE with the hoe tills the server tile within 2 s', tilled === 'tilled', `server ${JSON.stringify(swung.srv)} is ${tilled}`);

// ═══ 5. SF115: the pack answers a real mouse — reorder, then pin ═══
await closeDialogs(PLANET);
await keyUntil('KeyI', `${P}.showingBackpack`);
// centre of a panel-local point in page pixels (the canvas is scaled to fit)
const packPoint = (expr) => evl(`(() => { const s = ${P}; const L = s._backpackLayout; const b = s.backpackPanel;
  const slot = (i) => ({ x: L.slots[i].x + L.slots[i].w / 2 - L.width / 2, y: s._backpackGridY + L.slots[i].y + L.slots[i].h / 2 });
  const pin = (i) => ({ x: s._backpackPinSlots[i].cell.x, y: s._backpackPinSlots[i].cell.y });
  const p = ${expr}; const c = SpaceFarmer.game.canvas.getBoundingClientRect(); const g = SpaceFarmer.game.scale;
  return { x: c.left + (b.x + p.x) * c.width / g.width, y: c.top + (b.y + p.y) * c.height / g.height }; })()`);
const mouse = async (type, p, buttons) => {
  await cmd('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  await sleep(Math.max(120, frameMs * 2));
};
async function drag(from, to) {
  await mouse('mouseMoved', from, 0);
  await mouse('mousePressed', from, 1);
  const held = await evl(`${P}._drag && ${P}._drag.id`);
  await mouse('mouseMoved', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, 1);
  await mouse('mouseMoved', to, 1);
  await mouse('mouseReleased', to, 0);
  return held;
}
const packIds = () => evl(`${P}._backpackLayout.slots.map(s => s.id).filter(Boolean)`);
const before = await packIds();
check('pack: at least 3 items to arrange', before.length >= 3, JSON.stringify(before));
const held = await drag(await packPoint('slot(0)'), await packPoint('slot(2)'));
check('pack: pressing a filled slot picks it up', held === before[0], `held ${held}`);
const order = await evl(`${P}._packOrder`);
check('pack: dragging slot 1 to slot 3 moves the item to index 2', Array.isArray(order) && order[2] === before[0], JSON.stringify(order));
check('pack: the tooltip box shows the item', await evl(`!!(${P}._packFloat && ${P}._packFloat.text.text)`) === true);
const first = (await packIds())[0];
await drag(await packPoint('slot(0)'), await packPoint('pin(0)'));
const pins = await evl(`${P}._hotbarPins`);
check('pack: dropping slot 1 on pin cell 6 pins it', Array.isArray(pins) && pins.includes(first), `${first} → ${JSON.stringify(pins)}`);
await keyUntil('Escape', `!${P}.showingBackpack`);

// ═══ 6. SF116: talk, close — the closing press must not start a second talk ═══
// SF117: with a tool in hand talking needs a face-to-face NPC; empty hands (1) talk to anyone close.
await keyUntil('Digit1', `${P}.equipped === ''`);
// NPCs wander, so chase the nearest one the way a player does until the prompt offers the talk.
const talkTo = () => evl(`(() => { const s = ${P}; const t = s._resolveInteractTarget(); const p = s.playerSpr;
  const near = Object.values(s.npcBrains || {}).map(b => ({ id: b.id, x: b.x, y: b.y, d: Math.hypot(b.x - p.x, b.y - p.y) })).sort((a, b) => a.d - b.d)[0];
  return { kind: t && t.kind, label: t && t.label, near }; })()`);
let talk = await talkTo();
for (let i = 0; i < 25 && !/^talk/i.test(talk.label || ''); i++) {
  const p = await pos(PLANET); const dx = talk.near.x - p[0], dy = talk.near.y - p[1];
  const ms = (d) => Math.max(frameMs * 1.5, Math.min(900, Math.abs(d) / 4 * frameMs * 0.8));
  if (Math.abs(dx) > 24) await hold(dx > 0 ? 'KeyD' : 'KeyA', ms(dx));
  if (Math.abs(dy) > 24) await hold(dy > 0 ? 'KeyS' : 'KeyW', ms(dy));
  talk = await talkTo();
}
if (check('planet: walked up to an NPC', /^talk/i.test(talk.label || ''), JSON.stringify(talk))) {
  await evl(`(() => { const s = ${P}; s.__talks = 0; const f = s.startNPCDialogue; s.startNPCDialogue = function (n) { this.__talks++; return f.call(this, n); }; })()`);
  await key('Space', 300);
  const opened = await evl(`${P}.inDialogue`);
  await closeDialogs(PLANET);
  await sleep(800);
  const end = await evl(`({ open: ${P}.inDialogue, talks: ${P}.__talks })`);
  check('planet: talk + close starts exactly one talk', opened === true && end.open === false && end.talks === 1, JSON.stringify({ opened, ...end }));
}

// ═══ 7. SF117: cast from a lake edge far from the old fixed spots ═══
await closeDialogs(PLANET);
await keyUntil('Digit5', `${P}.equipped === 'rod'`);
const here = await pos(PLANET);
// SF122: the farm's bottom fence opens at its gate (column 12): line up on it, out to
// the open row 22, east along it, then north up the river's west bank to (41,18)
const inFarm = here[0] < 21 * 32 && here[1] < 16 * 32;
const legs = inFarm ? [[12 * 32 + 16, here[1]], [12 * 32 + 16, 22 * 32 + 16]] : [[here[0], 22 * 32 + 16]];
if (await walkPath(PLANET, [...legs, [41 * 32 + 16, 22 * 32 + 16], [41 * 32 + 16, 18 * 32 + 16]], 'lake edge (41,18)')) {
  const spot = await evl(`${P}._castSpot()`);
  check('lake edge: the cast spot is the stardust shore', spot === 'stardust', String(spot));
  await key('Space', 0);
  let opened = false;
  for (const end = Date.now() + 5000; Date.now() < end && !opened;) { opened = await evl(`!!${P}._fishing`); await sleep(150); }
  const why = await evl(`(() => { const s = ${P}; return { casting: s.casting, toast: s._lastToast || (s.toastText && s.toastText.text) }; })()`);
  check('lake edge: SPACE with the rod opens the fishing minigame', opened, JSON.stringify(why));
  if (opened) await keyUntil('Escape', `!${P}._fishing`);
}

await done();
