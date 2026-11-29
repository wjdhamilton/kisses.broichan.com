import { createRouteSearch } from './navigation-search.js?v=3-route-admission';
import { isSightBlocked } from "./visibility.js?v=1";
export { isSightBlocked } from "./visibility.js?v=1";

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

// Layout probes need an immediate answer. Live actors advance this same A*
// search through the frame-budgeted navigation queue.
export function findForcedReturnRoute({ start, returnData, isWalkable, canTraverse }) {
  if (!returnData.navigation) return returnData.route;
  const { bounds, cellSize } = returnData.navigation;
  const search = createRouteSearch({
    start, target: returnData.safeReturnPoint, bounds, cellSize, isWalkable, canTraverse,
  });
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value;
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
