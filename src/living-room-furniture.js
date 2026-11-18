import { entityCollider, circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';
import { furnitureBounds, furnitureOrigin, positionedFurniture } from './furniture-placements.js?v=115-character-fart';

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
const envelope = (a, b) => {
  // Elliptical furniture deliberately uses the shared conservative circular
  // collider, so reserve its full collision extent during the whole move.
  const left = solidBounds(entityCollider(a)), right = solidBounds(entityCollider(b));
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
  const candidates = [
    { x: cx, y: sweep.y - WORK_CLEARANCE },
    { x: sweep.x + sweep.width + WORK_CLEARANCE, y: cy },
    { x: cx, y: sweep.y + sweep.height + WORK_CLEARANCE },
    { x: sweep.x - WORK_CLEARANCE, y: cy },
    ...[-1, 1].flatMap(x => [-1, 1].map(y => ({
      x: cx + x * (sweep.width / 2 + WORK_CLEARANCE),
      y: cy + y * (sweep.height / 2 + WORK_CLEARANCE),
    }))),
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
    const labels = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
    for (let y = 0; y <= ny; y += 1) for (let x = 0; x <= nx; x += 1) {
      if (!clearPoint(point(x, y), WORK_RADIUS, obstacles, isFloorClear)) labels[y * (nx + 1) + x] = -2;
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
          if (!clearPoint(p, WORK_RADIUS, obstacles, isFloorClear)) continue;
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
      const candidate = { ...positionedFurniture(homeEntity, { x: origin.x + dx, y: origin.y + dy }), collides: true };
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
