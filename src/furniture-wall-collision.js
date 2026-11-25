import { furnitureOrigin, positionedFurniture } from './furniture-placements.js?v=115-character-fart';

const EPSILON = 1e-8;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const unit = (x, y) => { const length = Math.hypot(x, y); return { x: x / length, y: y / length }; };

function polygonFor(item) {
  if (!item.rect) {
    // Circumscribed curved footprint: never let a chord cut through a wall.
    // A 64-sided envelope differs from the ellipse by at most 0.13%.
    const e = item.circle ?? item.ellipse, angle = (item.rotationDegrees ?? 0) * Math.PI / 180;
    const rx = (e.radius ?? e.radiusX) / Math.cos(Math.PI / 64), ry = (e.radius ?? e.radiusY) / Math.cos(Math.PI / 64);
    return Array.from({ length: 64 }, (_, i) => {
      const a = (i + 0.5) * Math.PI / 32, x = rx * Math.cos(a), y = ry * Math.sin(a);
      return { x: e.x + Math.cos(angle) * x - Math.sin(angle) * y, y: e.y + Math.sin(angle) * x + Math.cos(angle) * y };
    });
  }
  const r = item.rect, cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  const angle = (item.rotationDegrees ?? 0) * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const corners = item.outline === 'triangle'
    ? [[r.x, r.y], [r.x + r.width, r.y], [cx, r.y + r.height]]
    : [[r.x, r.y], [r.x + r.width, r.y], [r.x + r.width, r.y + r.height], [r.x, r.y + r.height]];
  return corners.map(([x, y]) => ({ x: cx + c * (x - cx) - s * (y - cy), y: cy + s * (x - cx) + c * (y - cy) }));
}

// Swept separating-axis test: check the whole translation, not just the drop
// position. Even one pointer event spanning a thin wall must stop at its near face.
function polygonHit(points, wall, movement, overlapExit) {
  const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    axes.push(unit(a.y - b.y, b.x - a.x));
  }
  const centre = { x: wall.x + wall.width / 2, y: wall.y + wall.height / 2 };
  let enter = -Infinity, exit = Infinity, normal = null, overlapping = true;
  let escapeDepth = Infinity, escapeNormal;
  for (const axis of axes) {
    const values = points.map(point => dot(point, axis));
    const low = Math.min(...values), high = Math.max(...values);
    const middle = dot(centre, axis), radius = Math.abs(axis.x) * wall.width / 2 + Math.abs(axis.y) * wall.height / 2;
    const wallLow = middle - radius, wallHigh = middle + radius;
    const negativeDepth = high - wallLow, positiveDepth = wallHigh - low;
    if (negativeDepth <= EPSILON || positiveDepth <= EPSILON) overlapping = false;
    if (negativeDepth < escapeDepth) { escapeDepth = negativeDepth; escapeNormal = { x: -axis.x, y: -axis.y }; }
    if (positiveDepth < escapeDepth) { escapeDepth = positiveDepth; escapeNormal = axis; }
    const speed = dot(movement, axis);
    if (Math.abs(speed) < EPSILON) {
      // Motion tangent to a touching face is allowed.
      if (negativeDepth <= EPSILON || positiveDepth <= EPSILON) return null;
      continue;
    }
    const near = speed > 0 ? -negativeDepth / speed : positiveDepth / speed;
    const far = speed > 0 ? positiveDepth / speed : -negativeDepth / speed;
    if (near > enter) { enter = near; normal = speed > 0 ? { x: -axis.x, y: -axis.y } : axis; }
    exit = Math.min(exit, far);
  }
  // A recessed piece may already overlap a wall. Use the specified interior
  // face when present, otherwise the shortest way out of the overlap.
  if (overlapping) {
    const normal = overlapExit ?? escapeNormal;
    return dot(movement, normal) < -EPSILON ? { time: 0, normal } : null;
  }
  if (enter > 1 || exit <= Math.max(0, enter) + 1e-12 || enter < -EPSILON || !normal) return null;
  return { time: Math.max(0, enter), normal };
}

// Scale an ellipse to a unit circle, then sweep its centre against the wall's
// straight faces and rounded corners. This retains the actual curved footprint.
function ellipseHit(item, wall, movement) {
  const shape = item.circle ?? item.ellipse;
  const rx = shape.radius ?? shape.radiusX, ry = shape.radius ?? shape.radiusY;
  const p = { x: shape.x / rx, y: shape.y / ry }, v = { x: movement.x / rx, y: movement.y / ry };
  const left = wall.x / rx, right = (wall.x + wall.width) / rx;
  const top = wall.y / ry, bottom = (wall.y + wall.height) / ry;
  const dx = p.x - Math.max(left, Math.min(p.x, right)), dy = p.y - Math.max(top, Math.min(p.y, bottom));
  const distance = Math.hypot(dx, dy);
  if (distance < 1 - EPSILON) {
    let normal;
    if (distance > EPSILON) normal = unit(dx / rx, dy / ry);
    else {
      const sides = [
        { depth: (p.x - left + 1) * rx, normal: { x: -1, y: 0 } },
        { depth: (right - p.x + 1) * rx, normal: { x: 1, y: 0 } },
        { depth: (p.y - top + 1) * ry, normal: { x: 0, y: -1 } },
        { depth: (bottom - p.y + 1) * ry, normal: { x: 0, y: 1 } },
      ];
      normal = sides.sort((a, b) => a.depth - b.depth)[0].normal;
    }
    return dot(movement, normal) < -EPSILON ? { time: 0, normal } : null;
  }
  let hit = null;
  function candidate(time, nx, ny) {
    if (time < -EPSILON || time > 1) return;
    const normal = unit(nx / rx, ny / ry);
    if (dot(movement, normal) >= -EPSILON) return;
    if (!hit || time < hit.time) hit = { time: Math.max(0, time), normal };
  }
  if (Math.abs(v.x) > EPSILON) {
    for (const [x, nx] of [[left - 1, -1], [right + 1, 1]]) {
      const time = (x - p.x) / v.x, y = p.y + time * v.y;
      if (y >= top && y <= bottom) candidate(time, nx, 0);
    }
  }
  if (Math.abs(v.y) > EPSILON) {
    for (const [y, ny] of [[top - 1, -1], [bottom + 1, 1]]) {
      const time = (y - p.y) / v.y, x = p.x + time * v.x;
      if (x >= left && x <= right) candidate(time, 0, ny);
    }
  }
  const speedSquared = dot(v, v);
  if (speedSquared > EPSILON ** 2) {
    for (const [x, sx] of [[left, -1], [right, 1]]) for (const [y, sy] of [[top, -1], [bottom, 1]]) {
      const offset = { x: p.x - x, y: p.y - y }, projection = dot(offset, v);
      const discriminant = projection ** 2 - speedSquared * (dot(offset, offset) - 1);
      if (discriminant < 0) continue;
      const time = (-projection - Math.sqrt(discriminant)) / speedSquared;
      const nx = offset.x + time * v.x, ny = offset.y + time * v.y;
      if (nx * sx >= -EPSILON && ny * sy >= -EPSILON) candidate(time, nx, ny);
    }
  }
  return hit;
}

export function moveFurnitureAgainstWalls(item, target, walls) {
  let position = furnitureOrigin(item);
  let movement = { x: target.x - position.x, y: target.y - position.y };
  // Resolve successive contacts so a piece can slide along walls and stop at
  // corners. Stopping after the bound is safer than applying unresolved motion.
  for (let pass = 0; pass < 8 && Math.hypot(movement.x, movement.y) > EPSILON; pass++) {
    const placed = positionedFurniture(item, position);
    const points = placed.rect || (placed.ellipse && placed.rotationDegrees % 180) ? polygonFor(placed) : null;
    let first = null;
    for (const { rect: wall, overlapExit } of walls) {
      const hit = points ? polygonHit(points, wall, movement, overlapExit) : ellipseHit(placed, wall, movement);
      if (hit && (!first || hit.time < first.time)) first = hit;
    }
    const time = first?.time ?? 1;
    position = { x: position.x + movement.x * time, y: position.y + movement.y * time };
    if (!first) break;
    movement = { x: movement.x * (1 - time), y: movement.y * (1 - time) };
    const inward = Math.min(0, dot(movement, first.normal));
    movement = { x: movement.x - first.normal.x * inward, y: movement.y - first.normal.y * inward };
  }
  return position;
}

function resizeFootprint(item) {
  if (item.rect) return polygonFor({ rect: item.rect, rotationDegrees: item.rotationDegrees });
  const shape = item.circle ?? item.ellipse, rx = shape.radius ?? shape.radiusX, ry = shape.radius ?? shape.radiusY;
  return polygonFor({ rect: { x: shape.x - rx, y: shape.y - ry, width: rx * 2, height: ry * 2 }, rotationDegrees: item.rotationDegrees });
}

// Resizing keeps orientation fixed. Each edge projection therefore changes
// linearly. Sweep those changing intervals, retaining the opposite-edge anchor.
// For curved/triangular pieces, use the full width/depth envelope while resizing.
export function resizeFurnitureAgainstWalls(item, target, walls) {
  const start = furniturePlacement(item), finish = { ...start, ...target };
  const points = resizeFootprint(item), endPoints = resizeFootprint(positionedFurniture(item, finish));
  const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    axes.push(unit(a.y - b.y, b.x - a.x));
  }
  let fraction = 1;
  for (const { rect: wall } of walls) {
    const centre = { x: wall.x + wall.width / 2, y: wall.y + wall.height / 2 };
    let enter = 0, exit = 1, separated = false, overlap = true;
    let shallowest = Infinity, deeper = false;
    for (const axis of axes) {
      const a = points.map(point => dot(point, axis)), b = endPoints.map(point => dot(point, axis));
      const middle = dot(centre, axis), radius = Math.abs(axis.x) * wall.width / 2 + Math.abs(axis.y) * wall.height / 2;
      const gaps = [
        [Math.max(...a) - middle + radius, Math.max(...b) - Math.max(...a)],
        [middle + radius - Math.min(...a), Math.min(...a) - Math.min(...b)],
      ];
      for (const [gap, speed] of gaps) {
        if (gap <= EPSILON) overlap = false;
        if (gap < shallowest) { shallowest = gap; deeper = speed > EPSILON; }
        if (Math.abs(speed) < EPSILON) { if (gap <= EPSILON) separated = true; }
        else if (speed > 0) enter = Math.max(enter, -gap / speed);
        else exit = Math.min(exit, -gap / speed);
      }
    }
    if (overlap) { if (deeper) fraction = 0; }
    else if (!separated && enter < exit - 1e-12) fraction = Math.min(fraction, Math.max(0, enter));
  }
  return Object.fromEntries(Object.keys(start).map(key => [key, start[key] + (finish[key] - start[key]) * fraction]));
}

export function furniturePlacement(item) {
  const shape = item.rect ?? item.circle ?? item.ellipse;
  return { x: shape.x, y: shape.y, width: shape.width ?? 2 * (shape.radius ?? shape.radiusX),
    height: shape.height ?? 2 * (shape.radius ?? shape.radiusY) };
}

export function furnitureResizeHandles(item) {
  const p = furniturePlacement(item);
  const centre = item.rect ? { x: p.x + p.width / 2, y: p.y + p.height / 2 } : p;
  const angle = (item.rotationDegrees ?? 0) * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  return [['west', -p.width / 2, 0], ['east', p.width / 2, 0], ['north', 0, -p.height / 2], ['south', 0, p.height / 2]]
    .map(([edge, x, y]) => ({ edge, x: centre.x + c * x - s * y, y: centre.y + s * x + c * y }));
}

export function resizeFurnitureFromHandle(item, edge, delta) {
  const old = furniturePlacement(item), angle = (item.rotationDegrees ?? 0) * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle), horizontal = edge === 'west' || edge === 'east';
  const sign = edge === 'west' || edge === 'north' ? -1 : 1;
  const change = sign * (horizontal ? c * delta.x + s * delta.y : -s * delta.x + c * delta.y);
  const extent = Math.max(0.75, (horizontal ? old.width : old.height) + change);
  const width = horizontal || item.circle ? extent : old.width;
  const height = !horizontal || item.circle ? extent : old.height;
  const shift = sign * (extent - (horizontal ? old.width : old.height)) / 2;
  const dx = horizontal ? c * shift : -s * shift, dy = horizontal ? s * shift : c * shift;
  return { x: old.x + dx + (item.rect ? (old.width - width) / 2 : 0),
    y: old.y + dy + (item.rect ? (old.height - height) / 2 : 0), width, height };
}

function polygonPenetration(points, wall) {
  const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    axes.push(unit(a.y - b.y, b.x - a.x));
  }
  const centre = { x: wall.x + wall.width / 2, y: wall.y + wall.height / 2 };
  let depth = Infinity;
  for (const axis of axes) {
    const values = points.map(point => dot(point, axis)), middle = dot(centre, axis);
    const radius = Math.abs(axis.x) * wall.width / 2 + Math.abs(axis.y) * wall.height / 2;
    depth = Math.min(depth, Math.max(...values) - middle + radius, middle + radius - Math.min(...values));
  }
  return Math.max(0, depth);
}

export function canRotateFurnitureAgainstWalls(item, degrees, walls) {
  if (item.circle) return true;
  const before = polygonFor(item), after = polygonFor({ ...item, rotationDegrees: degrees });
  return walls.every(({ rect }) => polygonPenetration(after, rect) <= polygonPenetration(before, rect) + EPSILON);
}
