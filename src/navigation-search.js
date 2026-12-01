// Cooperative A*: collision queries, joins, graph admission and reconstruction
// all yield bounded work. Extra doorway links never grant collision permission;
// the fine lattice is materialised only inside a few selected local patches.
import { pushNode, popNode } from './navigation-heap.js?v=1';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const axisDistance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const CARDINAL_STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const EIGHT_STEPS = [...CARDINAL_STEPS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const copyPoint = point => ({ x: point.x, y: point.y });
const EPSILON = 0.000001;

export function* createRouteSearch({
  start: requestedStart, target: requestedTarget, bounds: requestedBounds,
  cellSize = 12, isWalkable, canTraverse, connector = 'axis', reach = 0,
  canReachTarget = () => true, canContinue = () => true,
  portals = [], refineRegions = [], getRefineRegions,
  fineCellSize = 2, maxRefineRegions = 4, maxFineNodes = 16000,
  refine = Boolean(portals.length || refineRegions.length || getRefineRegions),
}) {
  const start = copyPoint(requestedStart), target = copyPoint(requestedTarget), bounds = { ...requestedBounds };
  if (![start.x, start.y, target.x, target.y, bounds.x, bounds.y, bounds.width, bounds.height,
    cellSize, reach, fineCellSize].every(Number.isFinite) || cellSize <= 0 || reach < 0 || fineCellSize <= 0
    || !Number.isInteger(maxRefineRegions) || maxRefineRegions < 0 || !Number.isInteger(maxFineNodes) || maxFineNodes < 0) {
    throw new RangeError('Route search needs finite geometry, positive cells and bounded refinement limits.');
  }
  if (!['axis', 'direct'].includes(connector)) throw new RangeError('Unknown route connector.');
  const columns = Math.floor(bounds.width / cellSize), rows = Math.floor(bounds.height / cellSize);
  if (columns <= 0 || rows <= 0) return null;
  const contains = (rect, p, padding = 0) => p.x >= rect.x - padding && p.y >= rect.y - padding
    && p.x <= rect.x + rect.width + padding && p.y <= rect.y + rect.height + padding;

  function* segment(from, to) {
    const count = Math.max(1, Math.ceil(distance(from, to) / 3));
    let previous = from;
    for (let step = 1; step <= count; step += 1) {
      const fraction = step / count;
      const next = step === count ? to : { x: from.x + (to.x - from.x) * fraction,
        y: from.y + (to.y - from.y) * fraction };
      const clear = canTraverse(previous, next);
      yield;
      if (!clear) return false;
      previous = next;
    }
    return true;
  }

  function* connect(from, to) {
    if (distance(from, to) < EPSILON) return [];
    if (connector === 'direct' || Math.abs(from.x - to.x) < EPSILON || Math.abs(from.y - to.y) < EPSILON) {
      return (yield* segment(from, to)) ? [copyPoint(to)] : null;
    }
    for (const corner of [{ x: to.x, y: from.y }, { x: from.x, y: to.y }]) {
      const clear = isWalkable(corner);
      yield;
      if (clear && (yield* segment(from, corner)) && (yield* segment(corner, to))) return [corner, copyPoint(to)];
    }
    return null;
  }

  // Preserve the inexpensive first goal query and direct-route path. Hint
  // factories and refinement metadata are untouched if this already succeeds.
  const goals = [], candidates = [target];
  if (reach > 2) {
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI / 8, radius = Math.max(0, reach - 2);
      candidates.push({ x: target.x + Math.cos(angle) * radius, y: target.y + Math.sin(angle) * radius });
      yield;
    }
  }
  for (const goal of candidates) {
    const clear = isWalkable(goal);
    yield;
    if (!clear) continue;
    const reachable = canReachTarget(goal);
    yield;
    if (reachable) goals.push(goal);
  }
  if (!goals.length) return null;
  const connectorDistance = connector === 'axis' ? axisDistance : distance;
  goals.sort((a, b) => connectorDistance(start, a) - connectorDistance(start, b));
  yield;
  let directRoute = null, directCost = Infinity;
  for (let index = 0; index < goals.length; index++) {
    const goal = goals[index];
    const direct = yield* connect(start, goal);
    if (!direct) continue;
    directCost = connectorDistance(start, goal);
    if (directCost <= connectorDistance(start, goals[0]) + EPSILON) return direct;
    // A nearer goal can still have a shorter detour. The validated direct
    // route bounds that search; farther goals cannot improve on its length.
    directRoute = direct;
    goals.length = index;
    break;
  }
  const lengthOf = (from, route) => {
    let length = 0, previous = from;
    for (const p of route) { length += distance(previous, p); previous = p; }
    return length;
  };
  const gridPoint = (column, row, cell) => ({ x: bounds.x + (column + 0.5) * cell,
    y: bounds.y + (row + 0.5) * cell });
  const keyFor = (kind, column, row) => `${kind}:${column},${row}`;
  const portalNodes = [], portalEdges = new Map(), portalBuckets = new Map();
  const portalBucketSize = cellSize * 3;
  const portalBucketKey = (column, row) => `${column},${row}`;
  const addEdge = (edges, a, b) => {
    if (a === b) return;
    if (!edges.has(a)) edges.set(a, new Set());
    if (!edges.has(b)) edges.set(b, new Set());
    edges.get(a).add(b); edges.get(b).add(a);
  };
  const pointForKey = key => {
    if (key[0] === 'p') return portalNodes[Number(key.slice(2))];
    const [column, row] = key.slice(2).split(',').map(Number);
    return gridPoint(column, row, key[0] === 'f' ? fineCellSize : cellSize);
  };
  function* buildPortals() {
    for (const portal of portals) {
      let previous = null;
      for (const supplied of portal.points ?? []) {
        if (![supplied.x, supplied.y].every(Number.isFinite) || !contains(bounds, supplied)) {
          previous = null; yield; continue;
        }
        const p = copyPoint(supplied), key = `p:${portalNodes.length}`;
        portalNodes.push(p);
        const bucket = portalBucketKey(Math.floor((p.x - bounds.x) / portalBucketSize),
          Math.floor((p.y - bounds.y) / portalBucketSize));
        if (!portalBuckets.has(bucket)) portalBuckets.set(bucket, []);
        portalBuckets.get(bucket).push(portalNodes.length - 1);
        if (previous) addEdge(portalEdges, previous, key);
        previous = key;
        const column = Math.round((p.x - bounds.x) / cellSize - 0.5);
        const row = Math.round((p.y - bounds.y) / cellSize - 0.5);
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          const x = column + dx, y = row + dy;
          if (x >= 0 && y >= 0 && x < columns && y < rows) addEdge(portalEdges, key, keyFor('c', x, y));
          yield;
        }
      }
    }
  }

  const frontier = [];
  function recordBlocked(from, p) {
    const score = Math.max(0, distance(p, target) - reach);
    const existing = frontier.findIndex(entry => distance(entry.point, p) < cellSize * 2);
    if (existing >= 0 && frontier[existing].score <= score) return;
    if (existing >= 0) frontier.splice(existing, 1);
    frontier.push({ point: copyPoint(p), from: copyPoint(from), score });
    frontier.sort((a, b) => a.score - b.score);
    if (frontier.length > 16) frontier.pop();
  }

  function* runGraph(regions) {
    const fine = regions.length > 0;
    const fineColumns = Math.floor(bounds.width / fineCellSize), fineRows = Math.floor(bounds.height / fineCellSize);
    const insideFine = p => fine && regions.some(region => contains(region.rect, p));
    const localEdges = new Map();
    if (fine) {
      for (const region of regions) {
        const rect = region.rect;
        const minimumX = Math.max(0, Math.ceil((rect.x - bounds.x) / fineCellSize - 0.5));
        const maximumX = Math.min(fineColumns - 1, Math.floor((rect.x + rect.width - bounds.x) / fineCellSize - 0.5));
        const minimumY = Math.max(0, Math.ceil((rect.y - bounds.y) / fineCellSize - 0.5));
        const maximumY = Math.min(fineRows - 1, Math.floor((rect.y + rect.height - bounds.y) / fineCellSize - 0.5));
        const left = Math.max(0, Math.floor((rect.x - bounds.x) / cellSize - 0.5) - 1);
        const right = Math.min(columns - 1, Math.ceil((rect.x + rect.width - bounds.x) / cellSize - 0.5) + 1);
        const top = Math.max(0, Math.floor((rect.y - bounds.y) / cellSize - 0.5) - 1);
        const bottom = Math.min(rows - 1, Math.ceil((rect.y + rect.height - bounds.y) / cellSize - 0.5) + 1);
        // Sparse, bidirectional stitching. Fine coordinates use a common world
        // origin, so overlapping patches share nodes rather than forming islands.
        for (let y = top; y <= bottom; y += 1) for (let x = left; x <= right; x += 1) {
          const coarse = gridPoint(x, y, cellSize);
          const nearestX = Math.max(minimumX, Math.min(maximumX, Math.round((coarse.x - bounds.x) / fineCellSize - 0.5)));
          const nearestY = Math.max(minimumY, Math.min(maximumY, Math.round((coarse.y - bounds.y) / fineCellSize - 0.5)));
          for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
            const fx = nearestX + dx, fy = nearestY + dy;
            if (fx >= minimumX && fx <= maximumX && fy >= minimumY && fy <= maximumY) {
              addEdge(localEdges, keyFor('c', x, y), keyFor('f', fx, fy));
            }
            yield;
          }
        }
        // A narrow doorway may have no usable coarse centre at either side.
        // Join its anchors directly to nearby fine nodes as well as the coarse
        // graph; search still checks every joining segment physically.
        for (let index = 0; index < portalNodes.length; index += 1) {
          const p = portalNodes[index];
          if (!contains(rect, p, cellSize)) { yield; continue; }
          const nearestX = Math.max(minimumX, Math.min(maximumX, Math.round((p.x - bounds.x) / fineCellSize - 0.5)));
          const nearestY = Math.max(minimumY, Math.min(maximumY, Math.round((p.y - bounds.y) / fineCellSize - 0.5)));
          for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
            const fx = nearestX + dx, fy = nearestY + dy;
            if (fx >= minimumX && fx <= maximumX && fy >= minimumY && fy <= maximumY) {
              addEdge(localEdges, `p:${index}`, keyFor('f', fx, fy));
            }
            yield;
          }
        }
      }
    }

    // An off-grid endpoint may have a clear connector into more than one
    // component of the grid. Its closest centre can even be a dead end.
    // Admit the surrounding centres, then search outward only when none fit.
    function* admitGridNodes(p, kind, connection, result) {
      const cell = kind === 'f' ? fineCellSize : cellSize;
      const width = kind === 'f' ? fineColumns : columns, height = kind === 'f' ? fineRows : rows;
      const clampIndex = (index, count) => Math.max(0, Math.min(count - 1, index));
      const column = (p.x - bounds.x) / cell - 0.5, row = (p.y - bounds.y) / cell - 0.5;
      const left = clampIndex(Math.floor(column), width), right = clampIndex(Math.ceil(column), width);
      const top = clampIndex(Math.floor(row), height), bottom = clampIndex(Math.ceil(row), height);
      function* tryNode(x, y) {
        const candidate = gridPoint(x, y, cell);
        const clear = (kind !== 'f' || insideFine(candidate)) && isWalkable(candidate);
        yield;
        if (!clear) return false;
        const joined = yield* connection(candidate);
        if (joined === null) return false;
        result.set(keyFor(kind, x, y), joined);
        return true;
      }
      const initialSize = result.size;
      for (let y = top; y <= bottom; y += 1) for (let x = left; x <= right; x += 1) {
        yield* tryNode(x, y);
      }
      if (result.size > initialSize) return;
      const cx = clampIndex(Math.round(column), width), cy = clampIndex(Math.round(row), height);
      for (let radius = 1; radius <= 32; radius += 1) {
        for (let y = Math.max(0, cy - radius); y <= Math.min(height - 1, cy + radius); y += 1) {
          for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x += 1) {
            if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== radius) continue;
            if (x >= left && x <= right && y >= top && y <= bottom) continue;
            if (yield* tryNode(x, y)) return;
          }
        }
      }
    }

    function* admissions(p, outward) {
      const result = new Map();
      const connection = candidate => outward ? connect(p, candidate) : connect(candidate, p);
      yield* admitGridNodes(p, 'c', connection, result);
      if (fine && regions.some(region => contains(region.rect, p, cellSize * 2))) {
        yield* admitGridNodes(p, 'f', connection, result);
      }
      if (portalNodes.length) {
        const column = Math.floor((p.x - bounds.x) / portalBucketSize), row = Math.floor((p.y - bounds.y) / portalBucketSize);
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          const nearby = portalBuckets.get(portalBucketKey(column + dx, row + dy)) ?? [];
          yield;
          for (const index of nearby) {
            const candidate = portalNodes[index];
            if (distance(candidate, p) > cellSize * 3) { yield; continue; }
            const clear = isWalkable(candidate);
            yield;
            if (!clear) continue;
            const joined = yield* connection(candidate);
            if (joined) result.set(`p:${index}`, joined);
          }
        }
      }
      return result;
    }

    const starts = yield* admissions(start, true);
    if (!starts.size && !refine) return { route: null, startMissing: true };
    const endpoints = new Map();
    for (const goal of goals) {
      const nodes = yield* admissions(goal, false);
      for (const [key, joined] of nodes) {
        const point = pointForKey(key);
        const length = lengthOf(point, joined);
        if (!endpoints.has(key) || endpoints.get(key).length > length) endpoints.set(key, { point, connector: joined, length });
        yield;
      }
    }
    if (!starts.size || !endpoints.size) return { route: null, startMissing: !starts.size, goalMissing: !endpoints.size };
    // Even portal and refinement joins pay Manhattan distance in axis mode.
    // Direct mode can cut diagonally only when those extra edges are present.
    const estimateDistance = connector === 'direct' && (fine || portalNodes.length) ? distance : axisDistance;
    const heuristic = p => {
      let best = Infinity;
      for (const endpoint of endpoints.values()) {
        best = Math.min(best, estimateDistance(p, endpoint.point) + endpoint.length);
      }
      return best;
    };
    const costs = new Map(), previous = new Map(), open = [];
    for (const [key, joined] of starts) {
      const cost = lengthOf(start, joined);
      costs.set(key, cost); previous.set(key, { key: 's', route: joined });
      pushNode(open, { key, cost, priority: cost + heuristic(pointForKey(key)), tieBreak: -cost });
      yield;
    }

    function* neighbours(key) {
      if (key[0] !== 'p') {
        const kind = key[0], [column, row] = key.slice(2).split(',').map(Number);
        const cell = kind === 'f' ? fineCellSize : cellSize;
        const width = kind === 'f' ? fineColumns : columns, height = kind === 'f' ? fineRows : rows;
        const offsets = kind === 'f' && connector === 'direct'
          ? EIGHT_STEPS : CARDINAL_STEPS;
        for (const [dx, dy] of offsets) {
          const x = column + dx, y = row + dy;
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const p = gridPoint(x, y, cell);
          if (kind !== 'f' || insideFine(p)) yield keyFor(kind, x, y);
        }
      }
      for (const next of portalEdges.get(key) ?? []) yield next;
      for (const next of localEdges.get(key) ?? []) yield next;
    }

    let bestGoal = null;
    while (open.length) {
      if (open[0].priority >= (bestGoal?.total ?? directCost) - EPSILON) break;
      const current = popNode(open);
      yield;
      if (costs.get(current.key) !== current.cost) continue;
      const endpoint = endpoints.get(current.key);
      if (endpoint && current.cost + endpoint.length < (bestGoal?.total ?? directCost)) {
        bestGoal = { key: current.key, connector: endpoint.connector, total: current.cost + endpoint.length };
        if (current.priority >= bestGoal.total - EPSILON) break;
      }
      const from = pointForKey(current.key);
      for (const key of neighbours(current.key)) {
        const to = pointForKey(key);
        if (current.cost + distance(from, to) >= (costs.get(key) ?? Infinity)) continue;
        const clear = isWalkable(to);
        yield;
        if (!clear) { if (!fine) recordBlocked(from, to); continue; }
        const joined = yield* connect(from, to);
        if (!joined) { if (!fine) recordBlocked(from, to); continue; }
        const cost = current.cost + lengthOf(from, joined);
        if (cost >= (costs.get(key) ?? Infinity)) continue;
        costs.set(key, cost); previous.set(key, { key: current.key, route: joined });
        pushNode(open, { key, cost, priority: cost + heuristic(to), tieBreak: -cost });
        yield;
      }
    }
    if (!bestGoal) return { route: null };
    const reverse = [];
    for (let key = bestGoal.key; key !== 's';) {
      const edge = previous.get(key);
      if (!edge) return { route: null };
      reverse.push(edge.route); key = edge.key;
      yield;
    }
    const route = [];
    while (reverse.length) for (const p of reverse.pop()) { route.push(copyPoint(p)); yield; }
    for (const p of bestGoal.connector) { route.push(copyPoint(p)); yield; }
    return { route };
  }

  let coarse = yield* runGraph([]);
  if (coarse.route || directRoute) return coarse.route ?? directRoute;
  const continueAfterCoarse = canContinue();
  yield;
  if (!continueAfterCoarse) return null;
  if (portals.length) {
    yield* buildPortals();
    coarse = yield* runGraph([]);
    if (coarse.route) return coarse.route;
    const continueAfterPortals = canContinue();
    yield;
    if (!continueAfterPortals) return null;
  }
  if (!refine || !maxRefineRegions || fineCellSize >= cellSize || !maxFineNodes) return null;

  const pool = [];
  const addRegion = (hint, bonus = 0) => {
    const raw = hint.rect ?? hint;
    if (![raw.x, raw.y, raw.width, raw.height].every(Number.isFinite) || raw.width <= 0 || raw.height <= 0) return;
    const x = Math.max(bounds.x, raw.x), y = Math.max(bounds.y, raw.y);
    const rect = { x, y, width: Math.min(bounds.x + bounds.width, raw.x + raw.width) - x,
      height: Math.min(bounds.y + bounds.height, raw.y + raw.height) - y };
    if (rect.width <= 0 || rect.height <= 0) return;
    let score = distance({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, target) + cellSize * 20;
    for (const entry of frontier) if (contains(rect, entry.point, cellSize * 2)) score = Math.min(score, entry.score);
    if (coarse.startMissing && contains(rect, start)) score -= cellSize * 1000;
    if (coarse.goalMissing && goals.some(goal => contains(rect, goal))) score -= cellSize * 1000;
    pool.push({ id: hint.id, rect, score: score + bonus });
    pool.sort((a, b) => a.score - b.score);
    if (pool.length > 64) pool.pop();
  };
  for (const hint of refineRegions) { addRegion(hint, -cellSize * 4); yield; }
  if (getRefineRegions) {
    const additional = yield* getRefineRegions();
    for (const hint of additional ?? []) { addRegion(hint, -cellSize * 4); yield; }
  }
  const box = (p, id) => ({ id, rect: { x: p.x - cellSize * 3, y: p.y - cellSize * 3,
    width: cellSize * 6, height: cellSize * 6 } });
  if (coarse.startMissing) { addRegion(box(start, 'start')); yield; }
  if (coarse.goalMissing) for (const goal of goals) { addRegion(box(goal, 'goal')); yield; }
  for (const entry of frontier) { addRegion(box(entry.point, 'frontier')); yield; }
  // Admit both ends before spending remaining slots around one endpoint.
  // Otherwise several overlapping goal hints can crowd out a missing start.
  const ordered = [], orderedSet = new Set();
  for (const p of [...(coarse.startMissing ? [start] : []), ...(coarse.goalMissing ? goals : [])]) {
    const candidate = pool.find(region => contains(region.rect, p));
    if (candidate && !orderedSet.has(candidate)) { ordered.push(candidate); orderedSet.add(candidate); }
    yield;
  }
  for (const candidate of pool) {
    if (!orderedSet.has(candidate)) ordered.push(candidate);
    yield;
  }
  const selected = [];
  let fineNodes = 0;
  const nodeCount = r => Math.max(0, Math.floor((r.x + r.width - bounds.x) / fineCellSize - 0.5)
    - Math.ceil((r.x - bounds.x) / fineCellSize - 0.5) + 1)
    * Math.max(0, Math.floor((r.y + r.height - bounds.y) / fineCellSize - 0.5)
      - Math.ceil((r.y - bounds.y) / fineCellSize - 0.5) + 1);
  for (const candidate of ordered) {
    const r = candidate.rect;
    const count = nodeCount(r);
    const duplicate = selected.some(({ rect: q }) => contains(q, r)
      && contains(q, { x: r.x + r.width, y: r.y + r.height }));
    yield;
    if (!count || duplicate) continue;
    // Overlapping endpoint/frontier hints should not exhaust the patch slots.
    // Extend the selected patch instead of discarding the rest of a long gap.
    const related = selected.findIndex(({ rect: q }) => {
      const overlap = Math.max(0, Math.min(r.x + r.width, q.x + q.width) - Math.max(r.x, q.x))
        * Math.max(0, Math.min(r.y + r.height, q.y + q.height) - Math.max(r.y, q.y));
      return overlap > 0.65 * Math.min(r.width * r.height, q.width * q.height);
    });
    if (related >= 0) {
      const q = selected[related].rect, x = Math.min(r.x, q.x), y = Math.min(r.y, q.y);
      const rect = { x, y, width: Math.max(r.x + r.width, q.x + q.width) - x,
        height: Math.max(r.y + r.height, q.y + q.height) - y };
      const mergedCount = fineNodes - nodeCount(q) + nodeCount(rect);
      if (mergedCount <= maxFineNodes) {
        selected[related] = { ...selected[related], rect }; fineNodes = mergedCount;
        continue;
      }
    }
    if (selected.length >= maxRefineRegions || fineNodes + count > maxFineNodes) continue;
    selected.push(candidate); fineNodes += count;
  }
  if (!selected.length) return null;
  return (yield* runGraph(selected)).route;
}
