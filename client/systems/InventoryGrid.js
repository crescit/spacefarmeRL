// InventoryGrid.js — pure ES module for the colony inventory grid. No Phaser import.
// Colony palette: slate, teal, cream, amber.
// SF106: the pack can be ARRANGED — moveItem() is the pure reorder primitive the
// drag handler feeds, and layoutGrid() honours a caller order so what the player
// arranged is what the pack draws.

import { itemInfo, sortItems } from './ItemCatalog.js';

function layoutGrid(inventory, { cols = 9, rows = 4, cell = 44, gap = 6, filter = null, order = null } = {}) {
  const inv = inventory || {};
  const owned = Object.keys(inv).filter((id) => (inv[id] || 0) > 0);
  const ordered = sortItems(owned);
  const filtered = filter
    ? ordered.filter((id) => itemInfo(id).category === filter)
    : ordered;

  // A player order pins those ids to the front (kept even when a tab hides one
  // of them); everything else follows the catalog sort, unowned entries skipped.
  if (Array.isArray(order) && order.length) {
    const ownedSet = new Set(filtered);
    const head = [];
    const seen = new Set();
    for (const id of order) {
      if (ownedSet.has(id) && !seen.has(id)) { seen.add(id); head.push(id); }
    }
    const tail = filtered.filter((id) => !seen.has(id));
    filtered.length = 0;
    filtered.push(...head, ...tail);
  }

  const capacity = cols * rows;
  const width = cols * cell + (cols - 1) * gap;
  const height = rows * cell + (rows - 1) * gap;

  const slots = [];
  for (let i = 0; i < capacity; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * (cell + gap);
    const y = row * (cell + gap);
    const id = i < filtered.length ? filtered[i] : null;
    const count = id ? (inv[id] || 0) : 0;
    const info = id ? itemInfo(id) : null;
    slots.push({
      index: i,
      col,
      row,
      x,
      y,
      w: cell,
      h: cell,
      id,
      count,
      label: info ? info.label : null,
      icon: info ? info.icon : null,
    });
  }

  return { width, height, slots, overflow: Math.max(0, filtered.length - capacity) };
}

// SF106 — the pure reorder primitive behind pack drag-and-drop. Remove the id
// from its current slot and re-insert at toIndex; an id that isn't in the order
// is a NO-OP (dragging an empty slot does nothing); toIndex clamps into range.
// Returns a NEW array — the caller keeps ownership of its own order.
function moveItem(order, fromId, toIndex) {
  const list = Array.isArray(order) ? order.slice() : [];
  const from = list.indexOf(fromId);
  if (from === -1) return list;                 // unknown id — nothing to move
  const to = Math.max(0, Math.min(list.length - 1, toIndex | 0));
  if (to === from) return list;
  list.splice(from, 1);
  list.splice(to, 0, fromId);
  return list;
}

function hitTest(layout, x, y) {
  if (!layout || !layout.slots) return null;
  for (const slot of layout.slots) {
    if (x >= slot.x && x < slot.x + slot.w && y >= slot.y && y < slot.y + slot.h) {
      return slot;
    }
  }
  return null;
}

function tooltip(slot) {
  if (!slot || !slot.id) return null;
  const info = itemInfo(slot.id);
  const line = `${info.label} x${slot.count} · sells ${info.sell} CR`;
  return info.blurb ? `${line}\n${info.blurb}` : line;
}

export { layoutGrid, moveItem, hitTest, tooltip };
