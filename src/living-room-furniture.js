import { entityCollider, circleTouchesSolid, worldVector } from './collision-geometry.js?v=2-prepared-colliders';
import { createCollisionWorld } from './collision-world.js?v=2-indexed-sweeps';
import { furnitureBounds, furnitureLocalPoint, furnitureOrigin, positionedFurniture } from './furniture-placements.js?v=115-character-fart';

// These pieces have no crawl spaces. Cats avoid damaged pieces until Master
// restores them. Homes come from the applied layout; the aftermath is per-run.
export const LIVING_ROOM_FURNITURE_IDS = Object.freeze([
  'living-ottoman', 'living-nesting-table-large', 'living-nesting-table-small',
  'living-floral-chair-b', 'living-black-recliner', 'living-floral-chair-a',
]);
const WORK_RADIUS = 17;
const WORK_CLEARANCE = WORK_RADIUS + 5;
const EPSILON = 1e-7;

const centre = entity => {
  const b = furnitureBounds(entity);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const envelope = (a, b, bounds = item => solidBounds(entityCollider(item))) => {
  // Elliptical furniture deliberately uses the shared conservative circular
  // collider, so reserve its full collision extent during the whole move.
  const left = bounds(a), right = bounds(b);
  const x = Math.min(left.x, right.x), y = Math.min(left.y, right.y);
  return { type: 'rect', x, y,
    width: Math.max(left.x + left.width, right.x + right.width) - x,
    height: Math.max(left.y + left.height, right.y + right.height) - y };
};
const solidBounds = solid => solid.type === 'circle'
  ? { x: solid.x - solid.radius, y: solid.y - solid.radius, width: solid.radius * 2, height: solid.radius * 2 }
  : furnitureBounds({ rect: solid, rotationDegrees: solid.rotationDegrees });
const overlaps = (a, b) => a.x < b.x + b.width - EPSILON && a.x + a.width > b.x + EPSILON
  && a.y < b.y + b.height - EPSILON && a.y + a.height > b.y + EPSILON;
const pointOf = actor => actor?.position ?? actor;
const radiusOf = actor => actor.radius ?? WORK_RADIUS;

function floorFits(bounds, isFloorClear) {
  // Sample the complete envelope, not just its centre, including thin walls
  // between otherwise valid endpoints. Walls are also checked as solids.
  const nx = Math.max(1, Math.ceil(bounds.width / 8)), ny = Math.max(1, Math.ceil(bounds.height / 8));
  for (let y = 0; y <= ny; y += 1) for (let x = 0; x <= nx; x += 1) {
    if (!isFloorClear(bounds.x + bounds.width * x / nx, bounds.y + bounds.height * y / ny, 0)) return false;
  }
  return true;
}

function otherSolids(furniture, solids, exceptId) {
  const ids = new Set(furniture.map(item => item.id));
  return [...solids.filter(solid => solid.id !== exceptId && !ids.has(solid.id)),
    ...furniture.filter(item => item.id !== exceptId && item.collides).map(item => ({ id: item.id, ...entityCollider(item) }))];
}

function clearPoint(point, radius, solids, isFloorClear) {
  return isFloorClear(point.x, point.y, radius)
    && !solids.some(solid => circleTouchesSolid(point.x, point.y, radius, solid));
}

function workPoints(home, mess, solids, isFloorClear) {
  const sweep = envelope(home, mess);
  const cx = sweep.x + sweep.width / 2, cy = sweep.y + sweep.height / 2;
  const edgeOffset = WORK_CLEARANCE + 8;
  const candidates = [
    { x: cx, y: sweep.y - WORK_CLEARANCE },
    { x: sweep.x + sweep.width + WORK_CLEARANCE, y: cy },
    { x: cx, y: sweep.y + sweep.height + WORK_CLEARANCE },
    { x: sweep.x - WORK_CLEARANCE, y: cy },
    ...[-1, 1].flatMap(x => [-1, 1].map(y => ({
      x: cx + x * (sweep.width / 2 + WORK_CLEARANCE),
      y: cy + y * (sweep.height / 2 + WORK_CLEARANCE),
    }))),
    // A neighbour can block the centre of an edge while leaving space at one end.
    ...[0.2, 0.8].flatMap(fraction => [
      { x: sweep.x + sweep.width * fraction, y: sweep.y - edgeOffset },
      { x: sweep.x + sweep.width + edgeOffset, y: sweep.y + sweep.height * fraction },
      { x: sweep.x + sweep.width * fraction, y: sweep.y + sweep.height + edgeOffset },
      { x: sweep.x - edgeOffset, y: sweep.y + sweep.height * fraction },
    ]),
  ];
  // Reserving the complete sweep also keeps the working helper out of the
  // restoration area, even when the job approach stops a few units short.
  return candidates.filter(point => clearPoint(point, WORK_RADIUS, [...solids, sweep], isFloorClear));
}

const workPoint = (home, mess, solids, isFloorClear) => workPoints(home, mess, solids, isFloorClear)[0];

function preservesCirculation(home, mess, solids, isFloorClear) {
  // A small flood-fill checks that an overturned table cannot seal a passage
  // that was usable around its home. Preserve connections between boundary
  // points in the old neighbourhood, even when a custom placement is used.
  const b = envelope(home, mess), step = 10, margin = 65;
  const nx = Math.ceil((b.width + margin * 2) / step), ny = Math.ceil((b.height + margin * 2) / step);
  const point = (x, y) => ({ x: b.x - margin + x * step, y: b.y - margin + y * step });
  const oldSolids = home.collides ? [...solids, entityCollider(home)] : solids;
  const newSolids = mess.collides ? [...solids, entityCollider(mess)] : solids;
  const map = obstacles => {
    const collision = createCollisionWorld(obstacles);
    const fits = ({ x, y }) => isFloorClear(x, y, WORK_RADIUS) && !collision.hitsSolid(x, y, WORK_RADIUS);
    const labels = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
    for (let y = 0; y <= ny; y += 1) for (let x = 0; x <= nx; x += 1) {
      if (!fits(point(x, y))) labels[y * (nx + 1) + x] = -2;
    }
    let group = 0;
    for (let i = 0; i < labels.length; i += 1) {
      if (labels[i] !== -1) continue;
      labels[i] = group;
      const queue = [i];
      for (let read = 0; read < queue.length; read += 1) {
        const at = queue[read], x = at % (nx + 1), y = Math.floor(at / (nx + 1));
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const xx = x + dx, yy = y + dy, next = yy * (nx + 1) + xx;
          if (xx < 0 || xx > nx || yy < 0 || yy > ny || labels[next] !== -1) continue;
          // Midpoint checks keep a narrow diagonal corner from becoming an
          // apparent grid connection that the helper cannot actually cross.
          const p = point(x + dx / 2, y + dy / 2);
          if (!fits(p)) continue;
          labels[next] = group; queue.push(next);
        }
      }
      group += 1;
    }
    return labels;
  };
  const before = map(oldSolids), after = map(newSolids), groups = new Map();
  for (let y = 0; y <= ny; y += 1) for (let x = 0; x <= nx; x += 1) {
    if (x !== 0 && x !== nx && y !== 0 && y !== ny) continue;
    const index = y * (nx + 1) + x;
    if (before[index] < 0) continue;
    if (after[index] < 0) return false;
    const target = groups.get(before[index]);
    if (target != null && target !== after[index]) return false;
    groups.set(before[index], after[index]);
  }
  return true;
}

function protectedFits(mess, protectedPoints) {
  if (!mess.collides) return true;
  const solid = entityCollider(mess);
  return protectedPoints.every(actor => {
    const p = pointOf(actor);
    return !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)
      || !circleTouchesSolid(p.x, p.y, radiusOf(actor), solid);
  });
}

export function createLivingRoomFurniture({ furniture, solids = [], isFloorClear = () => true, protectedPoints = [],
  openingSofa = false, openingCrawlZone = null }) {
  const set = { jobs: [], runtimeFurniture: [...furniture], openingSofaJob: null };
  const offsets = [[25, -12], [-28, -12], [24, 20], [-24, 22], [0, -28], [30, 0], [-30, 0], [0, 28]];
  for (const id of LIVING_ROOM_FURNITURE_IDS) {
    const homeEntity = furniture.find(item => item.id === id);
    if (!homeEntity || homeEntity.visible === false) continue;
    const obstacles = otherSolids(set.runtimeFurniture, solids, id);
    const origin = furnitureOrigin(homeEntity);
    let messEntity, position;
    for (const [dx, dy] of offsets) {
      const candidate = { ...positionedFurniture(homeEntity, { x: origin.x + dx, y: origin.y + dy }),
        collides: homeEntity.groundCollisionOverride ?? true };
      const sweep = envelope(homeEntity, candidate);
      if (!floorFits(sweep, isFloorClear) || obstacles.some(solid => overlaps(sweep, solidBounds(solid)))
        || set.jobs.some(job => overlaps(sweep, envelope(job.homeEntity, job.messEntity)))
        || !protectedFits(candidate, [...protectedPoints, ...set.jobs.filter(job => job.position)
          .map(job => ({ ...job.position, radius: WORK_RADIUS }))])) continue;
      const approach = workPoint(homeEntity, candidate, obstacles, isFloorClear);
      if (!approach || !preservesCirculation(homeEntity, candidate, obstacles, isFloorClear)) continue;
      messEntity = candidate; position = approach; break;
    }
    if (!messEntity) {
      // A tightly packed user layout keeps its exact footprint and original
      // collision contract; the underside still makes the overturned state
      // visible without spawning a new obstacle on an actor or an item.
      messEntity = { ...homeEntity };
      position = workPoint(homeEntity, messEntity, obstacles, isFloorClear);
    }
    const job = { id, label: homeEntity.label, position, focusPoint: centre(messEntity),
      restored: false, workSeconds: 2.2, progress: 0, homeEntity, messEntity,
      // An inaccessible custom-layout piece stays pending until an approach
      // becomes available; it is never silently counted as restored.
      needsApproach: !position };
    set.jobs.push(job);
    set.runtimeFurniture = set.runtimeFurniture.map(item => item.id === id ? messEntity : item);
  }
  if (openingSofa) {
    const sofa = furniture.find(item => item.id === 'living-grey-sofa');
    if (sofa) {
      // The accepted sofa footprint and its crawl-space geometry stay put.
      // Its visible underside is righted in the pre-play moment, not counted
      // as one of the six furniture jobs left for the player and Master.
      const obstacles = otherSolids(set.runtimeFurniture, solids, sofa.id);
      const sofaCentre = centre(sofa);
      const side = point => point.x > sofaCentre.x + 30 ? 0
        : point.x < sofaCentre.x - 30 ? 1 : point.y < sofaCentre.y ? 2 : 3;
      // Master will use one of these points to right the sofa, climb on, and
      // later descend when recruited. Keep the crawl entrance and exit clear.
      const approaches = workPoints(sofa, sofa, obstacles, isFloorClear)
        .filter(point => !openingCrawlZone || !circleTouchesSolid(point.x, point.y, WORK_RADIUS + 12,
          { type: 'rect', ...openingCrawlZone }))
        .sort((a, b) => side(a) - side(b));
      set.openingSofaJob = {
        id: sofa.id, label: sofa.label, position: approaches[0] ?? null,
        alternatePositions: approaches, focusPoint: centre(sofa), restored: false,
        workSeconds: 1.8, progress: 0, homeEntity: sofa, messEntity: { ...sofa },
        needsApproach: approaches.length === 0,
      };
    }
  }
  return set;
}

export function restoreLivingRoomFurniture(set, job, { actors = [], items = [], solids = [], isFloorClear = () => true } = {}) {
  if (!(set?.jobs.includes(job) || set?.openingSofaJob === job) || job.restored) return false;
  const sweep = envelope(job.homeEntity, job.messEntity);
  const obstacles = otherSolids(set.runtimeFurniture, solids, job.id);
  // Non-colliding original tables can legitimately nest in the user's saved
  // layout. An unchanged-footprint righting does not add a collision there.
  const sameFootprint = JSON.stringify(entityCollider(job.homeEntity)) === JSON.stringify(entityCollider(job.messEntity));
  if (!floorFits(sweep, isFloorClear)
    || (!sameFootprint && obstacles.some(solid => overlaps(sweep, solidBounds(solid))))) return false;
  for (const actor of actors) {
    if (!actor || actor.active === false || actor.arrived === false) continue;
    const p = pointOf(actor);
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && circleTouchesSolid(p.x, p.y, radiusOf(actor), sweep)) return false;
  }
  for (const item of items) {
    if (!item || !['loose', 'revealed'].includes(item.state)) continue;
    const p = pointOf(item);
    if (p && circleTouchesSolid(p.x, p.y, item.radius ?? 8, sweep)) return false;
  }
  set.runtimeFurniture = set.runtimeFurniture.map(item => item.id === job.id ? job.homeEntity : item);
  job.restored = true;
  job.progress = 1;
  job.focusPoint = centre(job.homeEntity);
  // Righting one piece changes the clear approaches to its neighbours. In
  // particular, a chair work point chosen beside an overturned table may be
  // covered when that table returns to its accepted home.
  for (const pending of set.jobs.filter(candidate => !candidate.restored)) {
    const nearbySolids = otherSolids(set.runtimeFurniture, solids, pending.id);
    pending.position = workPoint(pending.homeEntity, pending.messEntity, nearbySolids, isFloorClear) ?? null;
    pending.needsApproach = !pending.position;
  }
  return true;
}

const triangle = item => [[0, 0], [1, 0], [0.5, 1]].map(([u, v]) => furnitureLocalPoint(item, { u, v }));

function rugFurnitureBounds(item) {
  if (item.outline !== 'triangle') return solidBounds(entityCollider(item));
  const corners = triangle(item), xs = corners.map(p => p.x), ys = corners.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function rugOverlap(item, rug) {
  const shape = entityCollider(item);
  if (shape.type === 'circle') return circleTouchesSolid(shape.x, shape.y, shape.radius, rug);
  const axes = rect => [{ x: 1, y: 0 }, { x: 0, y: 1 }].map(axis => worldVector(axis, rect));
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const b = axes(rug);
  const extent = (rect, basis, axis) =>
    (Math.abs(dot(basis[0], axis)) * rect.width + Math.abs(dot(basis[1], axis)) * rect.height) / 2;
  if (item.outline === 'triangle') {
    const corners = triangle(item);
    const centre = { x: rug.x + rug.width / 2, y: rug.y + rug.height / 2 };
    const normals = corners.map((p, i) => {
      const next = corners[(i + 1) % corners.length];
      return { x: p.y - next.y, y: next.x - p.x };
    });
    return [...normals, ...b].every(axis => {
      const projections = corners.map(p => dot(p, axis)), middle = dot(centre, axis), half = extent(rug, b, axis);
      return Math.min(...projections) < middle + half - EPSILON && Math.max(...projections) > middle - half + EPSILON;
    });
  }
  const centreOffset = { x: shape.x + shape.width / 2 - rug.x - rug.width / 2,
    y: shape.y + shape.height / 2 - rug.y - rug.height / 2 };
  const a = axes(shape);
  return [...a, ...b].every(axis =>
    Math.abs(dot(centreOffset, axis)) < extent(shape, a, axis) + extent(rug, b, axis) - EPSILON);
}

export function furnitureOnRug(furniture, rug) {
  if (!rug) return [];
  const shape = { ...rug, type: rug.rotationDegrees ? 'rotated-rect' : 'rect' };
  // Pa handles the same loose living-room furniture as Master. The sofas and
  // their attached crawl, seating and resting geometry stay in place.
  return furniture.filter(item => LIVING_ROOM_FURNITURE_IDS.includes(item.id)
    && item.visible !== false && rugOverlap(item, shape));
}

export function planRugFurnitureMove(item, rug, pa, { furniture, solids, isFloorClear }) {
  const shape = { ...rug, type: rug.rotationDegrees ? 'rotated-rect' : 'rect' };
  const origin = furnitureOrigin(item);
  const bounds = rugFurnitureBounds(item);
  const obstacles = otherSolids(furniture, solids, item.id);
  const smallTables = furniture.filter(other => other.id !== item.id && !other.collides
    && LIVING_ROOM_FURNITURE_IDS.includes(other.id)).map(rugFurnitureBounds);
  const candidates = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = i * Math.PI / 8;
    const direction = worldVector({ x: Math.cos(angle), y: Math.sin(angle) }, shape);
    const offset = (p, length) => ({ x: p.x + direction.x * length, y: p.y + direction.y * length });
    let low = 0, high = Math.hypot(rug.width + bounds.width, rug.height + bounds.height);
    // Along a straight push the two convex footprints stop overlapping once.
    while (high - low > 0.25) {
      const middle = (low + high) / 2;
      if (rugOverlap(positionedFurniture(item, offset(origin, middle)), shape)) low = middle;
      else high = middle;
    }
    const length = high + 2;
    const end = positionedFurniture(item, offset(origin, length));
    const sweep = envelope(item, end, rugFurnitureBounds);
    if (obstacles.some(solid => overlaps(sweep, solidBounds(solid))) || !floorFits(sweep, isFloorClear)
      || smallTables.some(table => overlaps(rugFurnitureBounds(end), table)
        || (!overlaps(bounds, table) && overlaps(sweep, table)))) continue;
    // Try several grips across the trailing edge so a nearby chair or wall
    // does not rule out an otherwise clear push.
    const support = (Math.abs(direction.x) * bounds.width + Math.abs(direction.y) * bounds.height) / 2;
    const back = offset({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }, -support - pa.radius - 3);
    const grips = [0, -0.26, 0.26].map(fraction => {
      const side = fraction * (Math.abs(direction.y) * bounds.width + Math.abs(direction.x) * bounds.height);
      return { x: back.x - direction.y * side, y: back.y + direction.x * side };
    });
    const approaches = [];
    for (const start of grips) {
      const steps = Math.ceil(length / 6);
      if (!Array.from({ length: steps + 1 }, (_, n) => offset(start, length * n / steps))
        .every(p => clearPoint(p, pa.radius, obstacles, isFloorClear))) continue;
      approaches.push({ id: item.id, origin, direction, length, start, travelled: 0,
        score: length + Math.hypot(pa.x - start.x, pa.y - start.y) / 4 });
    }
    if (approaches.length && (!item.collides || preservesCirculation(item, end, obstacles, isFloorClear))) {
      candidates.push(...approaches);
    }
  }
  return candidates;
}

export function rugFurnitureSweepClear(item, next, actors, items) {
  const sweep = envelope(item, next, rugFurnitureBounds);
  return !actors.some(actor => circleTouchesSolid(actor.x, actor.y, actor.radius, sweep))
    && !items.some(item => ['loose', 'revealed'].includes(item.state)
      && circleTouchesSolid(item.position.x, item.position.y, item.radius, sweep));
}
