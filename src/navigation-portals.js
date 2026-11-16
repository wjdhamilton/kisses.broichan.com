// Navigation hints describe authored openings and narrow furniture clearances.
// They never grant passage: the cooperative search validates every point/link
// against its current full-body collision and floor predicates.
const EPSILON = 0.000001;
const lateralFractions = [0, -0.5, 0.5, -1, 1];
const point = (x, y) => Object.freeze({ x, y });

function checkedBounds(bounds) {
  if (!bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
    || bounds.width <= 0 || bounds.height <= 0) throw new RangeError('Navigation hints need finite positive bounds.');
  return { ...bounds };
}

function checkedScale(radius, cellSize) {
  if (!Number.isFinite(radius) || radius < 0 || !Number.isFinite(cellSize) || cellSize <= 0) {
    throw new RangeError('Navigation hints need a non-negative radius and positive cell size.');
  }
}

function validRect(rect) {
  return rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)
    && rect.width > 0 && rect.height > 0;
}

function clipRect(rect, bounds) {
  const x = Math.max(rect.x, bounds.x), y = Math.max(rect.y, bounds.y);
  const right = Math.min(rect.x + rect.width, bounds.x + bounds.width);
  const bottom = Math.min(rect.y + rect.height, bounds.y + bounds.height);
  return right > x && bottom > y ? Object.freeze({ x, y, width: right - x, height: bottom - y }) : null;
}

function unionRect(a, b) {
  if (!b) return a;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y };
}

function isOpen(entry) {
  return entry.exterior !== true && entry.traversable !== false && entry.closed !== true
    && entry.open !== false && entry.isOpen !== false;
}

export function createNavigationPortals({ architecture = {}, collisionGeometry = {}, bounds, cellSize = 12 }) {
  const worldBounds = checkedBounds(bounds);
  checkedScale(0, cellSize);
  const bridges = new Map((collisionGeometry.doorwayBridges ?? [])
    .filter(bridge => validRect(bridge.rect)).map(bridge => [bridge.id, { ...bridge.rect }]));
  const openings = [
    ...(architecture.doors ?? []).filter(isOpen).map(door => ({ id: door.id, rect: door.portal })),
    ...(architecture.passages ?? []).filter(isOpen).map(passage => ({ id: passage.id, rect: passage.rect })),
  ].filter(opening => typeof opening.id === 'string' && validRect(opening.rect))
    .map(opening => ({ id: opening.id, rect: { ...opening.rect }, bridge: bridges.get(`${opening.id}-bridge`) }));
  const cache = new Map();

  return Object.freeze({
    forRadius(radius) {
      checkedScale(radius, cellSize);
      if (cache.has(radius)) return cache.get(radius);
      const portals = [], refineRegions = [], seen = new Set();
      for (const opening of openings) {
        if (seen.has(opening.id)) continue;
        seen.add(opening.id);
        const rect = opening.rect, horizontal = rect.width >= rect.height;
        const aperture = horizontal ? rect.width : rect.height;
        const thickness = horizontal ? rect.height : rect.width;
        const clearance = aperture / 2 - radius;
        if (clearance < -EPSILON) continue;
        const centre = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        const normal = thickness / 2 + radius + 1;
        for (let index = 0; index < lateralFractions.length; index += 1) {
          if (clearance <= EPSILON && index > 0) break;
          const tangent = lateralFractions[index] * Math.max(0, clearance);
          const threshold = point(centre.x + (horizontal ? tangent : 0), centre.y + (horizontal ? 0 : tangent));
          const sideA = point(threshold.x - (horizontal ? 0 : normal), threshold.y - (horizontal ? normal : 0));
          const sideB = point(threshold.x + (horizontal ? 0 : normal), threshold.y + (horizontal ? normal : 0));
          const points = [sideA, threshold, sideB];
          if (points.some(p => p.x < worldBounds.x || p.y < worldBounds.y
            || p.x > worldBounds.x + worldBounds.width || p.y > worldBounds.y + worldBounds.height)) continue;
          portals.push(Object.freeze({ id: `${opening.id}:${index}`, points: Object.freeze(points) }));
        }
        const padding = Math.max(30, radius + 2 * cellSize);
        const region = clipRect(unionRect({ x: rect.x - padding, y: rect.y - padding,
          width: rect.width + 2 * padding, height: rect.height + 2 * padding }, opening.bridge), worldBounds);
        if (region) refineRegions.push(Object.freeze({ id: opening.id, rect: region }));
      }
      const result = Object.freeze({ portals: Object.freeze(portals), refineRegions: Object.freeze(refineRegions) });
      cache.set(radius, result);
      return result;
    },
  });
}

function rectangleProjection(solid) {
  if (!['rect', 'rotated-rect'].includes(solid.type) || !validRect(solid)) return null;
  const degrees = solid.type === 'rotated-rect' ? solid.rotationDegrees ?? 0 : 0;
  if (!Number.isFinite(degrees)) return null;
  // Rectangle axes are equivalent modulo a quarter turn. This also admits
  // authored 90/180-degree furniture beside ordinary axis-aligned walls.
  const axisDegrees = ((degrees % 90) + 90) % 90;
  const angle = degrees * Math.PI / 180, axisAngle = axisDegrees * Math.PI / 180;
  const cosine = Math.cos(angle), sine = Math.sin(angle), u = { x: Math.cos(axisAngle), y: Math.sin(axisAngle) };
  const v = { x: -u.y, y: u.x }, cx = solid.x + solid.width / 2, cy = solid.y + solid.height / 2;
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = cx + cosine * dx * solid.width / 2 - sine * dy * solid.height / 2;
    const y = cy + sine * dx * solid.width / 2 + cosine * dy * solid.height / 2;
    const pu = x * u.x + y * u.y, pv = x * v.x + y * v.y;
    minU = Math.min(minU, pu); maxU = Math.max(maxU, pu);
    minV = Math.min(minV, pv); maxV = Math.max(maxV, pv);
  }
  return { axisDegrees, u, v, minU, maxU, minV, maxV };
}

function projectedRectToWorld(minU, minV, maxU, maxV, u, v) {
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [pu, pv] of [[minU, minV], [maxU, minV], [maxU, maxV], [minU, maxV]]) {
    const px = pu * u.x + pv * v.x, py = pu * u.y + pv * v.y;
    x = Math.min(x, px); right = Math.max(right, px);
    y = Math.min(y, py); bottom = Math.max(bottom, py);
  }
  return { x, y, width: right - x, height: bottom - y };
}

// Run only after the base grid fails. Preprocessing and pair examinations each
// yield, so dense furniture cannot consume an unbounded movement frame.
export function* createGapRefinementRegions({ solids, radius, bounds, cellSize = 12 }) {
  const worldBounds = checkedBounds(bounds);
  checkedScale(radius, cellSize);
  const rectangles = [];
  for (let index = 0; index < solids.length; index += 1) {
    const projection = rectangleProjection(solids[index]);
    if (projection) rectangles.push({ ...projection, index });
    yield;
  }
  const regions = [], seen = new Set(), padding = radius + cellSize;
  const add = (a, b, axis, gapStart, gapEnd, overlapStart, overlapEnd) => {
    const width = gapEnd - gapStart;
    if (width <= 2 * radius + EPSILON || width > 2 * radius + 2 * cellSize + EPSILON
      || overlapEnd - overlapStart <= EPSILON) return;
    const coordinates = axis === 'u'
      ? [gapStart - padding, overlapStart - padding, gapEnd + padding, overlapEnd + padding]
      : [overlapStart - padding, gapStart - padding, overlapEnd + padding, gapEnd + padding];
    const rect = clipRect(projectedRectToWorld(...coordinates, a.u, a.v), worldBounds);
    if (!rect) return;
    const key = [rect.x, rect.y, rect.width, rect.height].map(value => value.toFixed(6)).join(',');
    if (seen.has(key)) return;
    seen.add(key);
    regions.push(Object.freeze({ id: `gap:${a.index}:${b.index}:${axis}`, rect }));
  };
  for (let first = 0; first < rectangles.length; first += 1) {
    const a = rectangles[first];
    for (let second = first + 1; second < rectangles.length; second += 1) {
      const b = rectangles[second];
      if (Math.abs(a.axisDegrees - b.axisDegrees) <= EPSILON) {
        const overlapU = [Math.max(a.minU, b.minU), Math.min(a.maxU, b.maxU)];
        const overlapV = [Math.max(a.minV, b.minV), Math.min(a.maxV, b.maxV)];
        if (a.maxU <= b.minU) add(a, b, 'u', a.maxU, b.minU, ...overlapV);
        else if (b.maxU <= a.minU) add(a, b, 'u', b.maxU, a.minU, ...overlapV);
        if (a.maxV <= b.minV) add(a, b, 'v', a.maxV, b.minV, ...overlapU);
        else if (b.maxV <= a.minV) add(a, b, 'v', b.maxV, a.minV, ...overlapU);
      }
      yield;
    }
  }
  return Object.freeze(regions);
}
