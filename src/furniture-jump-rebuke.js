import { BUILTIN_JUMP_BLOCKS, containsFurniturePoint } from './furniture-placements.js?v=116-jump-flags';
import { entityCollider, localPoint } from './collision-geometry.js?v=3-swept-circles';
import { furnitureVisualLayer } from './cat-occlusion.js?v=9-character-fart';
import { isSightBlocked } from './visibility.js?v=1';

// Greybox height and witness tuning remain provisional, independently of the
// jump's travel distance or the authored furniture dimensions.
export const FURNITURE_JUMP = Object.freeze({
  surfaceHeight: 18,
  rebukeSeconds: 3,
  range: 480,
  fieldOfViewRadians: 1.9,
});

const FLOOR_OR_OPEN = new Set(['rug', 'dog-bed', 'stairs', 'cupboard-door',
  'coat-hooks', 'towel-rail', 'drying-rack', 'shower-screen']);
const REBUKES = Object.freeze({
  elizabeth: 'Broichan! Get down from there!',
  julia: 'Off the furniture, Broichan!',
  lucy: 'Broichan, get down, please!',
  james: 'Broichan! Four paws on the floor!',
  lorna: 'Broichan! Get off the furniture!',
  'lorna-household': 'Broichan! Get off the furniture!',
  pa: 'Down you get, Broichan!',
  grandma: 'Broichan, you belong on the floor!',
  granny: 'Get down from there, Broichan!',
  grandpa: 'Off you get, Broichan!',
});

function segmentDistance(point, start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const fraction = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy)
    / (dx * dx + dy * dy || 1)));
  return Math.hypot(point.x - start.x - fraction * dx, point.y - start.y - fraction * dy);
}

// Distance beyond the rendered footprint, rather than its conservative movement
// collider. This lets a body descend smoothly at an ellipse or triangle's edge.
export function furnitureOutsideDistance(item, point) {
  if (!item || !point || !(item.rect || item.circle || item.ellipse)
    || ![point.x, point.y].every(Number.isFinite)) return Infinity;
  if (containsFurniturePoint(item, point)) return 0;
  if (item.rect) {
    const p = localPoint(point, entityCollider(item)), r = item.rect;
    if (item.outline !== 'triangle') return Math.hypot(
      Math.max(r.x - p.x, 0, p.x - r.x - r.width),
      Math.max(r.y - p.y, 0, p.y - r.y - r.height));
    const vertices = [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y },
      { x: r.x + r.width / 2, y: r.y + r.height }];
    return Math.min(...vertices.map((vertex, index) => segmentDistance(p, vertex, vertices[(index + 1) % vertices.length])));
  }
  if (item.circle) return Math.max(0,
    Math.hypot(point.x - item.circle.x, point.y - item.circle.y) - item.circle.radius);
  const ellipse = item.ellipse, a = ellipse.radiusX, b = ellipse.radiusY;
  if (!(a > 0) || !(b > 0)) return Infinity;
  const angle = -(item.rotationDegrees ?? 0) * Math.PI / 180;
  const dx = point.x - ellipse.x, dy = point.y - ellipse.y;
  const x = Math.abs(Math.cos(angle) * dx - Math.sin(angle) * dy);
  const y = Math.abs(Math.sin(angle) * dx + Math.cos(angle) * dy);
  // For an exterior point the nearest ellipse point has coordinates
  // (a²x/(a²+lambda), b²y/(b²+lambda)), with one nonnegative multiplier.
  const aa = a * a, bb = b * b;
  let low = 0, high = Math.hypot(a * x, b * y);
  for (let step = 0; step < 64; step += 1) {
    const multiplier = (low + high) / 2;
    const boundary = (a * x / (aa + multiplier)) ** 2 + (b * y / (bb + multiplier)) ** 2;
    if (boundary > 1) low = multiplier; else high = multiplier;
  }
  const multiplier = (low + high) / 2;
  return Math.hypot(x - aa * x / (aa + multiplier), y - bb * y / (bb + multiplier));
}

function supportsBody(item, point, radius) {
  if (!containsFurniturePoint(item, point)) return false;
  if (item.rect) {
    const p = localPoint(point, entityCollider(item));
    const r = item.rect;
    if (item.outline !== 'triangle') {
      return p.x - radius >= r.x && p.x + radius <= r.x + r.width
        && p.y - radius >= r.y && p.y + radius <= r.y + r.height;
    }
    const corners = [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y },
      { x: r.x + r.width / 2, y: r.y + r.height }];
    return corners.every((a, index) => {
      const b = corners[(index + 1) % corners.length];
      const dx = b.x - a.x, dy = b.y - a.y;
      return dx * (p.y - a.y) - dy * (p.x - a.x) >= radius * Math.hypot(dx, dy) - 1e-8;
    });
  }
  if (item.circle) return Math.hypot(point.x - item.circle.x, point.y - item.circle.y)
    + radius <= item.circle.radius + 1e-8;
  // The circumscribed polygon encloses the entire circular body. Requiring
  // every vertex inside the convex ellipse cannot accept a body overhanging
  // between samples; its tiny extra clearance is conservative at the edge.
  const samples = 64, reach = radius / Math.cos(Math.PI / samples);
  for (let index = 0; index < samples; index += 1) {
    const angle = index * Math.PI * 2 / samples;
    if (!containsFurniturePoint(item, {
      x: point.x + Math.cos(angle) * reach, y: point.y + Math.sin(angle) * reach,
    })) return false;
  }
  return true;
}

// The complete circular collision body must fit on a raised furniture surface.
// Higher overlapping surfaces win, so a tucked chair cannot put Broichan below
// the dining tabletop. Missing/hidden pieces and floor-level beds are ignored.
export function furnitureLandingAt(point, radius, items = [], {
  excludedIds = BUILTIN_JUMP_BLOCKS,
  surfaceHeight = FURNITURE_JUMP.surfaceHeight,
} = {}) {
  if (!point || ![point.x, point.y, radius].every(Number.isFinite) || radius < 0) return null;
  const excluded = new Set(excludedIds);
  let support = null, layer = 0;
  for (const item of items) {
    if (!item?.planId || !item.id || item.visible === false || item.areaOnly || item.blocksJump
      || excluded.has(item.id) || FLOOR_OR_OPEN.has(item.kind)
      || !(item.rect || item.circle || item.ellipse)) continue;
    const nextLayer = furnitureVisualLayer(item);
    if (nextLayer <= layer || !supportsBody(item, point, radius)) continue;
    support = item; layer = nextLayer;
  }
  return support ? { id: support.id, height: surfaceHeight } : null;
}

// Callers supply human actors only. Sight uses their current position/facing,
// with the same solid occlusion as the rest of the game. Their own seat and the
// landing surface do not hide somebody standing above those surfaces.
export function furnitureLandingWitnesses(player, actors = [], solids = [], furnitureId, {
  range = FURNITURE_JUMP.range,
  fieldOfViewRadians = FURNITURE_JUMP.fieldOfViewRadians,
} = {}) {
  if (!player || !furnitureId || player.crawlSpaceId || !(range > 0) || !(fieldOfViewRadians > 0)
    || ![player.x, player.y].every(Number.isFinite)) return [];
  return actors.filter(actor => {
    if (!actor || actor.arrived === false || actor.visible === false || actor.mode === 'absent'
      || ![actor.x, actor.y, actor.facing?.x, actor.facing?.y].every(Number.isFinite)) return false;
    const dx = player.x - actor.x, dy = player.y - actor.y;
    const distance = Math.hypot(dx, dy), facingLength = Math.hypot(actor.facing.x, actor.facing.y);
    if (distance > range || !facingLength) return false;
    const gazeDirection = actor.mode === 'lounging' ? -1 : 1;
    if (distance > 1e-8 && gazeDirection * (dx * actor.facing.x + dy * actor.facing.y) / (distance * facingLength)
      < Math.cos(Math.min(Math.PI * 2, fieldOfViewRadians) / 2)) return false;
    const seatId = actor.seat?.furnitureId
      ?? (actor.onSofaPhone ? (actor.sofaRest ?? actor.opening)?.sofaId
        : actor.mode === 'lounging' ? actor.config?.lyingOnSolidId : null);
    return !isSightBlocked(actor, player, solids.filter(solid => solid.id !== furnitureId
      && (!seatId || solid.id !== seatId)));
  });
}

// Invoke once for a completed furniture landing, rather than every frame that
// Broichan remains perched. A separate temporary bubble preserves task speech,
// work and routes; its duration belongs to the caller's paused gameplay clock.
export function rebukeFurnitureLanding({ player, furnitureId, actors = [], solids = [],
  range = FURNITURE_JUMP.range, fieldOfViewRadians = FURNITURE_JUMP.fieldOfViewRadians,
  rebukeSeconds = FURNITURE_JUMP.rebukeSeconds } = {}) {
  const witnesses = furnitureLandingWitnesses(player, actors, solids, furnitureId, { range, fieldOfViewRadians });
  for (const actor of witnesses) {
    actor.furnitureRebuke = {
      text: REBUKES[actor.id] ?? 'Broichan! Get down from the furniture!',
      remaining: rebukeSeconds,
    };
  }
  return witnesses;
}
