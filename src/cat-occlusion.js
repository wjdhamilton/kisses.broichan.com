import { activeCatFurnitureSpot, catRenderPoint } from './cat-system.js?v=20-character-fart';
import { furnitureBounds } from './furniture-placements.js?v=115-character-fart';

// Greybox surface heights: cats sit above their own surface, while a taller
// overlapping surface hides the part of the cat behind it in the overhead view.
const LOW = new Set(['chair', 'stool', 'ottoman', 'dog-bed', 'bench']);
const HIGH = new Set(['table', 'tables', 'desk', 'counter', 'sideboard', 'chest',
  'keyboard', 'stove', 'sink']);
const TALL = new Set(['storage', 'cupboard', 'bookcase', 'shelf']);
const OPEN = new Set(['coat-hooks', 'towel-rail', 'drying-rack', 'shower-screen']);

export function furnitureVisualLayer(item) {
  if (!item || item.visible === false || item.areaOnly || OPEN.has(item.kind)) return 0;
  if (item.kind === 'rug' || item.kind === 'stairs') return 0;
  if (LOW.has(item.kind)) return 1;
  if (HIGH.has(item.kind)) return 3;
  if (TALL.has(item.kind)) return 4;
  return 2;
}

export function catOccludingFurniture(cat, furnitureItems = []) {
  if (!cat || cat.surface === 'carried') return [];
  const hostId = activeCatFurnitureSpot(cat)?.furnitureId ?? null;
  const host = furnitureItems.find(item => item.id === hostId);
  const catLayer = cat.surface === 'floor' ? 0 : furnitureVisualLayer(host);
  const point = catRenderPoint(cat);
  // Include the greybox name and speech as well as the body in the cull area.
  const reach = 120;
  return furnitureItems.filter(item => {
    if (item.id === hostId || furnitureVisualLayer(item) <= catLayer) return false;
    const bounds = furnitureBounds(item);
    return bounds.x < point.x + reach && bounds.x + bounds.width > point.x - reach
      && bounds.y < point.y + reach && bounds.y + bounds.height > point.y - reach;
  });
}
