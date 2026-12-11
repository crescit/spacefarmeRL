// Hotbar.js — pure ES module for the colony hotbar. No Phaser import.
// Colony palette: slate, teal, cream, amber.

import { sortItems } from './ItemCatalog.js';

const SLOT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

const FIXED_TOOLS = ['', 'hoe', 'watering', 'pickaxe', 'rod'];

function ownedIds(inventory) {
  const inv = inventory || {};
  return Object.keys(inv).filter((id) => (inv[id] || 0) > 0);
}

function buildHotbar(inventory, pinned = []) {
  const inv = inventory || {};
  const slots = [];
  for (const tool of FIXED_TOOLS) {
    slots.push({ kind: 'tool', id: tool });
  }

  const picked = [];
  const seen = new Set();
  const add = (id) => {
    if (!id || seen.has(id)) return;
    if ((inv[id] || 0) <= 0) return;
    seen.add(id);
    picked.push(id);
  };

  // Pinned item ids first (if owned).
  for (const id of pinned || []) add(id);
  // Then seeds if owned.
  add('seeds');
  // Then owned items in sortItems order.
  const rest = ownedIds(inv).filter((id) => !seen.has(id));
  for (const id of sortItems(rest)) add(id);

  for (let i = 0; i < 5; i++) {
    const id = picked[i];
    if (id) slots.push({ kind: 'item', id, count: inv[id] || 0 });
    else slots.push({ kind: 'empty' });
  }

  return slots;
}

function slotForKey(key) {
  return SLOT_KEYS.indexOf(key);
}

function scroll(index, delta) {
  const n = SLOT_KEYS.length;
  return ((index + delta) % n + n) % n;
}

function slotAction(slot) {
  if (!slot) return null;
  if (slot.kind === 'tool') return { type: 'equip', tool: slot.id };
  if (slot.kind === 'item') {
    if (slot.id === 'seeds') return { type: 'selectSeed' };
    return { type: 'hold', item: slot.id };
  }
  return null;
}

export { SLOT_KEYS, buildHotbar, slotForKey, scroll, slotAction };
