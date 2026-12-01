import { UNITS_PER_CM as cm } from './house-plan.js?v=125-character-fart';
import { localPoint } from './collision-geometry.js?v=2-prepared-colliders';

// Master's 10 November sketch: straight sides for 54 cm, then a 16 cm
// rounded front. Its corner radius is a greybox interpretation of the drawn curve.
export const BEDROOM_DESK = Object.freeze({ widthCm: 76, straightCm: 54, depthCm: 70 });
const beds = [{ id: 'elizabeth-bunk', name: 'Elizabeth', direction: -1 },
  { id: 'julia-bunk', name: 'Julia', direction: 1 }];

function transform(point, bed) {
  const r = bed.rect, a = (bed.rotationDegrees ?? 0) * Math.PI / 180;
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  return { x: cx + Math.cos(a) * (point.x - cx) - Math.sin(a) * (point.y - cy),
    y: cy + Math.sin(a) * (point.x - cx) + Math.cos(a) * (point.y - cy) };
}
function rectangle(rect, bed) {
  const centre = transform({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, bed);
  return { x: centre.x - rect.width / 2, y: centre.y - rect.height / 2,
    width: rect.width, height: rect.height, ...(bed.rotationDegrees ? { rotationDegrees: bed.rotationDegrees } : {}) };
}
function geometry(bed, direction) {
  const width = BEDROOM_DESK.widthCm * cm;
  const straight = BEDROOM_DESK.straightCm * cm, depth = BEDROOM_DESK.depthCm * cm;
  // Local east is the window end of both accepted east-west beds. Rotating
  // the bed in the editor carries its desk, entrances and crawlspace with it.
  const x = bed.rect.x + bed.rect.width - width;
  const edge = direction > 0 ? bed.rect.y + bed.rect.height : bed.rect.y;
  return { x, edge, width, straight, depth, direction };
}
export function bedroomDeskFurniture(furniture) {
  const result = furniture.filter(item => !item.bedDesk);
  for (const config of beds) {
    const bed = result.find(item => item.id === config.id);
    if (!bed || bed.visible === false) continue;
    const g = geometry(bed, config.direction);
    const rect = rectangle({ x: g.x, y: g.direction > 0 ? g.edge : g.edge - g.depth, width: g.width, height: g.depth }, bed);
    const part = (offset, height, width) => rectangle({ x: g.x + (g.width - width) / 2,
      y: g.direction > 0 ? g.edge + offset : g.edge - offset - height, width, height }, bed);
    const parts = [part(0, g.straight, g.width)];
    // Conservative 1 cm bands reuse the shared rotated-rectangle collision
    // and sight systems. Each band stays within 1 cm of the drawn cap.
    const cap = g.depth - g.straight, count = 16;
    for (let i = 0; i < count; i++) {
      parts.push(part(g.straight + cap * i / count, cap / count,
        g.width - cap * 2 + cap * 2 * Math.sqrt(1 - (i / count) ** 2)));
    }
    result.push({ id: `${bed.id}-desk`, label: `${config.name} pull-out desk (extended)`, kind: 'desk',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      ...(rect.rotationDegrees ? { rotationDegrees: rect.rotationDegrees } : {}),
      collides: bed.groundCollisionOverride ?? true,
      bedDesk: { parentId: bed.id, direction: config.direction, straight: g.straight },
      collisionParts: parts });
  }
  return result;
}
export function bedroomDeskZones(furniture, radius = 12) {
  return beds.flatMap(config => {
    const bed = furniture.find(item => item.id === config.id);
    if (!bed || bed.visible === false) return [];
    const g = geometry(bed, config.direction);
    const tunnel = { x: g.x, y: config.direction > 0 ? bed.rect.y : bed.rect.y - g.straight,
      width: g.width, height: bed.rect.height + g.straight };
    const centreY = g.edge + config.direction * g.straight / 2;
    const entries = [-1, 1].map(side => {
      const edgeX = side < 0 ? g.x : g.x + g.width;
      return {
        point: transform({ x: edgeX + side * (radius + 2), y: centreY }, bed),
        normal: { x: side * Math.cos((bed.rotationDegrees ?? 0) * Math.PI / 180),
          y: side * Math.sin((bed.rotationDegrees ?? 0) * Math.PI / 180) },
        region: rectangle({ x: side < 0 ? edgeX - radius - 10 : edgeX + radius,
          y: centreY - (g.straight - radius * 2) / 2, width: 10, height: Math.max(0, g.straight - radius * 2) }, bed),
        corridor: rectangle({ x: side < 0 ? edgeX - radius - 10 : edgeX - radius,
          y: centreY - (g.straight - radius * 2) / 2, width: radius * 2 + 10, height: Math.max(0, g.straight - radius * 2) }, bed),
      };
    });
    return [{ id: `${bed.id}-under`, label: `Under ${config.name}'s bed and desk`, furnitureId: bed.id,
      ignoredSolidIds: [bed.id, `${bed.id}-desk`], itemIds: [], entries,
      traversalRect: rectangle(tunnel, bed), entryPoint: transform({ x: g.x + radius, y: centreY }, bed),
      entryNormal: entries[0].normal, entryRadius: 0, allowsHiding: true, hidesFromWatchers: true,
      entryBlocked: bed.rect.width < g.width || g.width < radius * 2 || g.straight < radius * 2,
      partialBedCrawl: true }];
  });
}
export function insideCrawlRect(point, rect, inset = 0) {
  const p = localPoint(point, { ...rect, type: rect.rotationDegrees ? 'rotated-rect' : 'rect' });
  return p.x >= rect.x + inset - 1e-7 && p.x <= rect.x + rect.width - inset + 1e-7
    && p.y >= rect.y + inset - 1e-7 && p.y <= rect.y + rect.height - inset + 1e-7;
}
export function bedCrawlFits(zone, point, radius) {
  if (zone.entryBlocked) return false;
  return insideCrawlRect(point, zone.traversalRect, radius)
    || zone.entries.some(entry => insideCrawlRect(point, entry.corridor));
}
