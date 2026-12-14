// client/systems/Juice.js — SF100: THE FEEL TOOLKIT.
// Stardew's actions feel good because every one answers with motion. Every
// function here takes the Phaser scene as its first argument and never imports
// Phaser — so the headless node test stubs can drive the whole toolkit with
// chainable fakes. Pure + tiny, colony palette only (slate, teal, cream, amber).
import { reducedMotion } from './Motion.js';

// Small world-space circles burst outward 6-14px and fade — dust kicked by a
// till, spray from a watering can, a puff over a shipped crate.
export function puff(scene, x, y, { color = 0xb89a7a, n = 6 } = {}) {
  if (reducedMotion()) return;
  for (let i = 0; i < n; i++) {
    const dot = scene.add.circle(x, y, 2.2, color);
    dot.setDepth(900);
    const ang = Math.PI * 2 * (i / n) + (i % 2 ? 0.3 : 0);
    const dist = i % 2 ? 10 : 14;               // alternating bursts: 10 px and 14 px
    const tx = x + Math.cos(ang) * dist;
    const ty = y + Math.sin(ang) * dist;
    scene.tweens.add({
      targets: dot,
      x: tx, y: ty,
      alpha: 0,
      duration: 340 + (i % 3) * 90,
      onComplete: () => dot.destroy(),
    });
  }
}

// World-space text that rises, fades, then destroys itself. The one tool that
// still answers under reduced motion: the "+1 wheat" feedback shows, minus the rise.
export function popText(scene, x, y, text, { color = '#f8d797', rise = 28, ms = 700 } = {}) {
  const t = scene.add.text(x, y, text, {
    fontFamily: "system-ui,'Segoe UI','Trebuchet MS',sans-serif",
    fontSize: '13px',
    fontStyle: 'bold',
    color,
    stroke: '#061015',
    strokeThickness: 3,
  }).setOrigin(0.5, 0.5).setDepth(901);
  if (reducedMotion()) {
    // Still answer, still fade: no rise, no motion, just a quiet hold.
    scene.tweens.add({ targets: t, alpha: 0, duration: ms, delay: ms * 0.6, onComplete: () => t.destroy() });
    return t;
  }
  scene.tweens.add({
    targets: t,
    y: y - rise,
    alpha: 0,
    duration: ms,
    ease: 'Quad.easeOut',
    onComplete: () => t.destroy(),
  });
  return t;
}

// An item icon that arcs from the world point to the bag/hotbar. The icon is
// created at the world position, converted to screen space through the main
// camera's worldView, then setScrollFactor(0) so the tween reads on screen.
export function flyToBag(scene, worldX, worldY, iconKey, { targetX, targetY, ms = 520 } = {}) {
  if (reducedMotion()) return;
  const cam = scene.cameras.main;
  const wv = cam.worldView;
  const sx = worldX - wv.x;
  const sy = worldY - wv.y;
  const tx = typeof targetX === 'number' ? targetX : scene.hotbar.x;
  const ty = typeof targetY === 'number' ? targetY : scene.hotbar.y;
  const icon = scene.add.image(sx, sy, iconKey).setScrollFactor(0).setDepth(1002);
  // Mid arc raised ABOVE the straight line so the flight reads as a toss, not
  // a slide: x lerps straight toward the bag while y follows a quadratic —
  // straight lerp plus one arc bump 4h·k(1-k) that peaks at mid-flight.
  const arcPeak = Math.min(sy, ty) - 60;
  const arcH = Math.max(0, (sy + ty) / 2 - arcPeak);
  let progress = 0;
  scene.tweens.add({
    targets: icon,
    duration: ms,
    ease: 'Linear',
    onUpdate: (tween) => {
      // Phaser passes the tween; its .progress is 0..1 across the duration.
      progress = tween && typeof tween.progress === 'number' ? tween.progress : progress;
      const k = Math.min(1, Math.max(0, progress));
      icon.x = sx + (tx - sx) * k;
      icon.y = sy + (ty - sy) * k - arcH * 4 * k * (1 - k);
    },
    onComplete: () => icon.destroy(),
  });
  scene.tweens.add({ targets: icon, scaleX: 0.45, scaleY: 0.45, duration: ms, onComplete: () => icon.destroy() });
  return icon;
}

// Squash & stretch, relative to whatever scale the sprite already has — a crop
// pops 12% wide / 12% short, then yoyos back to its own size.
export function squash(scene, sprite, { x = 1.12, y = 0.88, ms = 90 } = {}) {
  if (reducedMotion()) return;
  if (!sprite || !sprite.active) return;
  const baseX = sprite.scaleX || 1;
  const baseY = sprite.scaleY || 1;
  scene.tweens.add({
    targets: sprite,
    scaleX: baseX * x,
    scaleY: baseY * y,
    duration: ms / 2,
    yoyo: true,
    ease: 'Quad.easeOut',
    onComplete: () => { sprite.setScale(baseX, baseY); },
  });
}

// Camera shake — the thud of a rock breaking, the crate landing.
export function shake(scene, { ms = 90, amt = 0.003 } = {}) {
  if (reducedMotion()) return;
  scene.cameras.main.shake(ms, amt);
}
