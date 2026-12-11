// InventoryGrid.js — pure ES module for the colony inventory grid. No Phaser import.
// Colony palette: slate, teal, cream, amber.

import { itemInfo, sortItems } from './ItemCatalog.js';

function layoutGrid(inventory, { cols = 9, rows = 4, cell = 44, gap = 6, filter = null } = {}) {
  const inv = inventory || {};
  const owned = Object.keys(inv).filter((id) => (inv[id] || 0) > 0);
  const ordered = sortItems(owned);
  const filtered = filter
    ? ordered.filter((id) => itemInfo(id).category === filter)
    : ordered;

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

export { layoutGrid, hitTest, tooltip };
