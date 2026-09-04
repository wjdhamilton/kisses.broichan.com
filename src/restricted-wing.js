import { localPoint } from "./collision-geometry.js?v=1";

function pointInsideRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height;
}

function pointInsidePolygon(point, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const currentPoint = polygon[index];
    const previousPoint = polygon[previous];
    const crossesRay = (currentPoint.y > point.y) !== (previousPoint.y > point.y);
    if (crossesRay && point.x < (previousPoint.x - currentPoint.x) * (point.y - currentPoint.y) / (previousPoint.y - currentPoint.y) + currentPoint.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function pointInsideShape(point, shape) {
  if (shape.type === "rect") return pointInsideRect(point, shape);
  if (shape.type === "polygon") return pointInsidePolygon(point, shape.points);
  throw new Error(`Unsupported restricted-wing shape: ${shape.type}`);
}

export function isInRestrictedRegion(point, region) {
  return pointInsideShape(point, region.shape);
}

function normalise(vector) {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
}

function segmentTouchesRect(start, end, rect) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let enter = 0;
  let exit = 1;
  for (const [origin, delta, minimum, maximum] of [
    [start.x, deltaX, rect.x, rect.x + rect.width],
    [start.y, deltaY, rect.y, rect.y + rect.height],
  ]) {
    if (Math.abs(delta) < 0.000001) {
      if (origin < minimum || origin > maximum) return false;
      continue;
    }
    const first = (minimum - origin) / delta;
    const second = (maximum - origin) / delta;
    enter = Math.max(enter, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (enter > exit) return false;
  }
  return enter < 0.999;
}

function segmentTouchesCircle(start, end, circle) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX ** 2 + deltaY ** 2 || 1;
  const fraction = Math.max(0, Math.min(1, ((circle.x - start.x) * deltaX + (circle.y - start.y) * deltaY) / lengthSquared));
  const closestX = start.x + deltaX * fraction;
  const closestY = start.y + deltaY * fraction;
  return fraction < 0.999 && Math.hypot(circle.x - closestX, circle.y - closestY) <= circle.radius;
}

export function isSightBlocked(start, end, occluders) {
  return occluders.some((occluder) => (
    occluder.type === "rotated-rect"
      ? segmentTouchesRect(localPoint(start, occluder), localPoint(end, occluder), occluder)
      : occluder.type === "rect"
      ? segmentTouchesRect(start, end, occluder)
      : segmentTouchesCircle(start, end, occluder)
  ));
}

export function initialWatcherState(watcher) {
  const { waypoints } = watcher.patrol;
  return {
    position: { ...waypoints[0] },
    nextWaypointIndex: 1,
    facing: normalise({ x: waypoints[1].x - waypoints[0].x, y: waypoints[1].y - waypoints[0].y }),
  };
}

export function nextWatcherPatrolStep({ watcher, watcherState, dt }) {
  const { waypoints, speed } = watcher.patrol;
  const target = waypoints[watcherState.nextWaypointIndex];
  const deltaX = target.x - watcherState.position.x;
  const deltaY = target.y - watcherState.position.y;
  const distance = Math.hypot(deltaX, deltaY);
  const maximumStep = speed * dt;
  const facing = distance > 0.001 ? normalise({ x: deltaX, y: deltaY }) : watcherState.facing;
  if (distance > maximumStep) {
    return {
      ...watcherState,
      position: {
        x: watcherState.position.x + facing.x * maximumStep,
        y: watcherState.position.y + facing.y * maximumStep,
      },
      facing,
    };
  }
  const nextWaypointIndex = (watcherState.nextWaypointIndex + 1) % waypoints.length;
  return {
    position: { ...target },
    nextWaypointIndex,
    facing: normalise({ x: waypoints[nextWaypointIndex].x - target.x, y: waypoints[nextWaypointIndex].y - target.y }),
  };
}

export function detectionAt(point, region, watchers, watcherStates, occluders) {
  if (!isInRestrictedRegion(point, region)) return null;
  for (const watcher of watchers) {
    if (watcher.regionId !== region.id) continue;
    const watcherState = watcherStates[watcher.id];
    if (!watcherState) continue;
    const delta = { x: point.x - watcherState.position.x, y: point.y - watcherState.position.y };
    const distance = Math.hypot(delta.x, delta.y);
    if (distance > watcher.sight.range || distance < 0.001) continue;
    const direction = normalise(delta);
    const dot = direction.x * watcherState.facing.x + direction.y * watcherState.facing.y;
    if (dot < Math.cos(watcher.sight.fieldOfViewRadians / 2)) continue;
    if (!isSightBlocked(watcherState.position, point, occluders)) return { watcher, watcherState };
  }
  return null;
}

export function beginForcedReturn(returnData) {
  return { routeIndex: 0, returnData };
}

// Keeping the player as one value makes the intended inventory behaviour
// explicit: a sighting redirects Broichan but does not discard his mouth item.
export function beginRestrictedReturn(player, returnData) {
  return {
    ...player,
    velocity: { x: 0, y: 0 },
    forcedReturn: beginForcedReturn(returnData),
  };
}

export function isPlayerControlLocked(player) {
  return Boolean(player.forcedReturn);
}

function routeKey(column, row) {
  return `${column},${row}`;
}

function routeCoordinates(key) {
  return key.split(",").map(Number);
}

function pushRouteHeap(heap, entry) {
  heap.push(entry);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (heap[parent].priority <= entry.priority) break;
    heap[index] = heap[parent];
    index = parent;
  }
  heap[index] = entry;
}

function popRouteHeap(heap) {
  const first = heap[0];
  const last = heap.pop();
  if (heap.length === 0) return first;
  let index = 0;
  while (index * 2 + 1 < heap.length) {
    let child = index * 2 + 1;
    if (child + 1 < heap.length && heap[child + 1].priority < heap[child].priority) child += 1;
    if (heap[child].priority >= last.priority) break;
    heap[index] = heap[child];
    index = child;
  }
  heap[index] = last;
  return first;
}

// The forced return is still physical movement, but this small grid planner
// chooses a valid route from wherever Broichan was spotted. Its bounds/cell
// size are structured return data; walkability comes from existing collision.
export function findForcedReturnRoute({ start, returnData, isWalkable, canTraverse }) {
  const navigation = returnData.navigation;
  if (!navigation) return returnData.route;
  const { bounds, cellSize } = navigation;
  const columns = Math.floor(bounds.width / cellSize);
  const rows = Math.floor(bounds.height / cellSize);
  const pointFor = (column, row) => ({
    x: bounds.x + (column + 0.5) * cellSize,
    y: bounds.y + (row + 0.5) * cellSize,
  });
  // `movePlayer` resolves X then Y. Joining an arbitrary player position to
  // the grid therefore uses the same axis-by-axis path instead of a diagonal
  // that only looks clear to a ray/segment test.
  const axisConnector = (from, to) => {
    if (Math.abs(from.x - to.x) < 0.001 && Math.abs(from.y - to.y) < 0.001) return [];
    if (Math.abs(from.x - to.x) < 0.001 || Math.abs(from.y - to.y) < 0.001) {
      return canTraverse(from, to) ? [to] : null;
    }
    const xThenY = { x: to.x, y: from.y };
    if (isWalkable(xThenY) && canTraverse(from, xThenY) && canTraverse(xThenY, to)) return [xThenY, to];
    const yThenX = { x: from.x, y: to.y };
    if (isWalkable(yThenX) && canTraverse(from, yThenX) && canTraverse(yThenX, to)) return [yThenX, to];
    return null;
  };
  const nearestNode = (point, connectorFor) => {
    const column = Math.max(0, Math.min(columns - 1, Math.round((point.x - bounds.x) / cellSize - 0.5)));
    const row = Math.max(0, Math.min(rows - 1, Math.round((point.y - bounds.y) / cellSize - 0.5)));
    for (let radius = 0; radius <= 8; radius += 1) {
      for (let y = Math.max(0, row - radius); y <= Math.min(rows - 1, row + radius); y += 1) {
        for (let x = Math.max(0, column - radius); x <= Math.min(columns - 1, column + radius); x += 1) {
          if (Math.max(Math.abs(x - column), Math.abs(y - row)) !== radius) continue;
          const candidate = pointFor(x, y);
          const connector = isWalkable(candidate) ? connectorFor(candidate) : null;
          if (connector) return { key: routeKey(x, y), connector };
        }
      }
    }
    return null;
  };
  const target = returnData.safeReturnPoint;
  const startNode = nearestNode(start, (candidate) => axisConnector(start, candidate));
  const targetNode = nearestNode(target, (candidate) => axisConnector(candidate, target));
  if (!startNode || !targetNode) return null;
  const { key: startKey } = startNode;
  const { key: targetKey } = targetNode;

  const costs = new Map([[startKey, 0]]);
  const previous = new Map();
  const open = [];
  const heuristic = (key) => {
    const [column, row] = routeCoordinates(key);
    const [targetColumn, targetRow] = routeCoordinates(targetKey);
    return (Math.abs(column - targetColumn) + Math.abs(row - targetRow)) * cellSize;
  };
  pushRouteHeap(open, { key: startKey, priority: heuristic(startKey) });
  while (open.length > 0) {
    const current = popRouteHeap(open);
    const currentCost = costs.get(current.key);
    if (current.priority > currentCost + heuristic(current.key) + 0.001) continue;
    if (current.key === targetKey) {
      const route = [];
      let key = targetKey;
      while (key !== startKey) {
        const [column, row] = routeCoordinates(key);
        route.push(pointFor(column, row));
        key = previous.get(key);
      }
      route.reverse();
      return [...startNode.connector, ...route, ...targetNode.connector];
    }
    const [column, row] = routeCoordinates(current.key);
    const from = pointFor(column, row);
    for (const [offsetX, offsetY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextColumn = column + offsetX;
      const nextRow = row + offsetY;
      if (nextColumn < 0 || nextColumn >= columns || nextRow < 0 || nextRow >= rows) continue;
      const next = pointFor(nextColumn, nextRow);
      if (!isWalkable(next) || !canTraverse(from, next)) continue;
      const nextKey = routeKey(nextColumn, nextRow);
      const nextCost = currentCost + cellSize;
      if (nextCost >= (costs.get(nextKey) ?? Infinity)) continue;
      costs.set(nextKey, nextCost);
      previous.set(nextKey, current.key);
      pushRouteHeap(open, { key: nextKey, priority: nextCost + heuristic(nextKey) });
    }
  }
  return null;
}

// This chooses the next position along an authored route. The game still
// passes the step through normal collision movement, so this rule never acts
// as an invisible barrier or a teleport.
export function nextForcedReturnStep({ position, forcedReturn, dt }) {
  const { returnData, routeIndex } = forcedReturn;
  const target = returnData.route[routeIndex] ?? returnData.safeReturnPoint;
  const deltaX = target.x - position.x;
  const deltaY = target.y - position.y;
  const distance = Math.hypot(deltaX, deltaY);
  const maximumStep = returnData.runSpeed * dt;
  if (distance <= maximumStep) {
    const nextRouteIndex = routeIndex + 1;
    const complete = nextRouteIndex >= returnData.route.length;
    return {
      position: { x: target.x, y: target.y },
      facing: distance > 0.001 ? { x: deltaX / distance, y: deltaY / distance } : { x: 0, y: 1 },
      forcedReturn: complete ? null : { ...forcedReturn, routeIndex: nextRouteIndex },
      complete,
    };
  }
  return {
    position: {
      x: position.x + deltaX / distance * maximumStep,
      y: position.y + deltaY / distance * maximumStep,
    },
    facing: { x: deltaX / distance, y: deltaY / distance },
    forcedReturn,
    complete: false,
  };
}
