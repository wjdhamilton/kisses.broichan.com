import { LEVEL_DATA } from "../src/level-data.js";
import {
  beginRestrictedReturn,
  detectionAt,
  findForcedReturnRoute,
  initialWatcherState,
  isInRestrictedRegion,
  isPlayerControlLocked,
  nextForcedReturnStep,
  nextWatcherPatrolStep,
  pointInsideShape,
} from "../src/restricted-wing.js";

const { layers } = LEVEL_DATA;
const region = layers.restrictedRegions.find((candidate) => candidate.id === "bedroom-wing");
const watcher = layers.detectionGeometry.watchers.find((candidate) => candidate.id === "lorna-bedroom-patrol");
const lucyHide = layers.concealmentZones.find((candidate) => candidate.id === "lucy-daybed-under");
if (!region || !watcher || !lucyHide) throw new Error("Bedroom-wing restriction data is incomplete.");
if (!region.permittedBoundary?.safeReturnPoint || !region.forcedReturn?.route?.length) {
  throw new Error("The designated bedroom-corridor return boundary is not data-authored.");
}

const entitiesById = new Map([...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]));
function collider(entity) {
  if (entity.rect) return { type: "rect", ...entity.rect };
  if (entity.ellipse) return { type: "circle", x: entity.ellipse.x, y: entity.ellipse.y, radius: Math.max(entity.ellipse.radiusX, entity.ellipse.radiusY) };
  return { type: "circle", ...entity.circle };
}
const occluders = [
  ...layers.collisionGeometry.structuralSolids.map((shape) => ({ type: "rect", ...shape })),
  ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
    .map((id) => entitiesById.get(id))
    .filter(Boolean)
    .map(collider),
];
const playerRadius = layers.collisionGeometry.playerRadius;
const floors = [...layers.collisionGeometry.walkableRegions, ...layers.collisionGeometry.doorwayBridges.map((bridge) => bridge.rect)];
function touchesOccluder(point, occluder) {
  if (occluder.type === "circle") return Math.hypot(point.x - occluder.x, point.y - occluder.y) < playerRadius + occluder.radius;
  const nearestX = Math.max(occluder.x, Math.min(point.x, occluder.x + occluder.width));
  const nearestY = Math.max(occluder.y, Math.min(point.y, occluder.y + occluder.height));
  return (point.x - nearestX) ** 2 + (point.y - nearestY) ** 2 < playerRadius ** 2;
}
function canStandAt(point) {
  return floors.some((floor) => (
    point.x >= floor.x + playerRadius && point.x <= floor.x + floor.width - playerRadius &&
    point.y >= floor.y + playerRadius && point.y <= floor.y + floor.height - playerRadius
  )) && !occluders.some((occluder) => touchesOccluder(point, occluder));
}

const unseenPoint = { x: 145, y: 1360 };
if (!isInRestrictedRegion(unseenPoint, region)) throw new Error("Broichan cannot enter the restricted bedroom wing.");
let watcherState = initialWatcherState(watcher);
if (watcherState.position.x !== 270 || watcherState.position.y !== 820) {
  throw new Error("The roving sightline does not start in Elizabeth's bedroom.");
}
if (detectionAt(unseenPoint, region, [watcher], { [watcher.id]: watcherState }, occluders)) {
  throw new Error("Broichan is seen in the lower wing before the patrol has reached the corridor.");
}
if (isInRestrictedRegion({ x: 145, y: 1520 }, region)) {
  throw new Error("The permitted corridor boundary does not lead out of the restricted region.");
}

for (let elapsed = 0; elapsed < 5; elapsed += 1 / 60) {
  watcherState = nextWatcherPatrolStep({ watcher, watcherState, dt: 1 / 60 });
}
if (watcherState.nextWaypointIndex !== 3 || watcherState.facing.y < 0.99) {
  throw new Error("Lorna does not patrol from Elizabeth's bedroom to scan the corridor southwards.");
}
if (detectionAt(unseenPoint, region, [watcher], { [watcher.id]: watcherState }, occluders)?.watcher.id !== watcher.id) {
  throw new Error("A human patrol cannot see the full clear bedroom corridor.");
}

const coverTarget = { x: 450, y: 820 };
const coverWatcherState = { position: { x: 270, y: 880 }, facing: { x: 180 / Math.hypot(180, -60), y: -60 / Math.hypot(180, -60) } };
if (detectionAt(coverTarget, region, [watcher], { [watcher.id]: coverWatcherState }, occluders)) {
  throw new Error("Elizabeth's bunk does not block a sight ray to Broichan behind it.");
}
const underLucy = { x: 365, y: 1460 };
if (!lucyHide.hidesFromWatchers || !lucyHide.allowsHiding || !pointInsideShape(underLucy, { type: "rect", ...lucyHide.traversalRect })) {
  throw new Error("Lucy’s daybed is not an authored hiding space.");
}
if (!lucyHide.entryRegion || lucyHide.entryRegion.width < 100 || lucyHide.entryRegion.height < 20) {
  throw new Error("Lucy’s bed does not have a forgiving authored hide-entry area.");
}
if (!lucyHide.allowsHiding) {
  throw new Error("Lucy’s bed cannot be distinguished from an empty-mouth crawl-only space.");
}

const seenPoint = { x: 145, y: 560 };
const routeFrom = (start) => findForcedReturnRoute({
  start,
  returnData: region.forcedReturn,
  isWalkable: canStandAt,
  canTraverse: (from, to) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      if (!canStandAt({ x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction })) return false;
    }
    return true;
  },
});
const lucyReturnRoute = routeFrom({ x: 365, y: 1413 });
if (!lucyReturnRoute?.length || lucyReturnRoute.some((point) => !canStandAt(point))) {
  throw new Error("A spotted Broichan in Lucy’s bedroom cannot find a collision-free return route.");
}
function canFollowRoute(start, route) {
  const position = { ...start };
  for (const target of route) {
    const segmentStart = { ...position };
    const distance = Math.hypot(target.x - position.x, target.y - position.y);
    const steps = Math.max(1, Math.ceil(distance / 3));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      const next = {
        x: segmentStart.x + (target.x - segmentStart.x) * fraction,
        y: segmentStart.y + (target.y - segmentStart.y) * fraction,
      };
      if (!canStandAt({ x: next.x, y: position.y })) return false;
      position.x = next.x;
      if (!canStandAt({ x: position.x, y: next.y })) return false;
      position.y = next.y;
    }
  }
  return true;
}
if (!canFollowRoute({ x: 365, y: 1413 }, lucyReturnRoute)) {
  throw new Error("Lucy’s return route is not valid for the game’s axis-by-axis collision movement.");
}
for (const start of [
  { x: 360, y: 760, label: "Elizabeth’s bedroom" },
  { x: 360, y: 1040, label: "Julia’s bedroom" },
  { x: 365, y: 1413, label: "Lucy’s bedroom" },
  { x: 145, y: 1360, label: "the lower corridor" },
]) {
  const returnRoute = routeFrom(start);
  if (!returnRoute?.length || !canFollowRoute(start, returnRoute)) {
    throw new Error(`A spotted Broichan in ${start.label} cannot physically return to the corridor doorway.`);
  }
}
let position = { ...seenPoint };
const route = routeFrom(position);
if (!route?.length) throw new Error("A spotted Broichan in the bedroom corridor cannot find a return route.");
if (!canFollowRoute(position, route)) throw new Error("The corridor return route is not physically followable.");
const returningPlayer = beginRestrictedReturn({ carryingId: "loose-hand-towel" }, { ...region.forcedReturn, route });
let forcedReturn = returningPlayer.forcedReturn;
let returnElapsed = 0;
if (!isPlayerControlLocked({ forcedReturn })) throw new Error("Player input is not locked during the forced return.");
while (forcedReturn) {
  const step = nextForcedReturnStep({ position, forcedReturn, dt: 1 / 60 });
  position = step.position;
  forcedReturn = step.forcedReturn;
  returnElapsed += 1 / 60;
  if (returnElapsed > 20) throw new Error("Forced return did not reach the bedroom-corridor doorway.");
}
if (returnElapsed <= 0) throw new Error("Forced return consumes no global level time.");
if (Math.hypot(position.x - region.permittedBoundary.safeReturnPoint.x, position.y - region.permittedBoundary.safeReturnPoint.y) > 0.001) {
  throw new Error("Forced return does not end at the designated bedroom-corridor doorway.");
}
if (isInRestrictedRegion(position, region) || detectionAt(position, region, [watcher], { [watcher.id]: watcherState }, occluders)) {
  throw new Error("The forced return leaves Broichan where Lorna can immediately see him again.");
}
for (let y = seenPoint.y; y <= position.y; y += 2) {
  if (!canStandAt({ x: position.x, y })) throw new Error(`Forced return is blocked near the corridor doorway at y=${y}.`);
}
if (returningPlayer.carryingId !== "loose-hand-towel") throw new Error("Forced return changed the carried item.");
if (isPlayerControlLocked({ forcedReturn })) throw new Error("Player control does not return at the corridor doorway.");

console.log(
  `Restricted bedroom wing PASS: Lorna patrols from Elizabeth's bedroom, sees the full clear corridor, furniture blocks sight, Lucy's bed hides Broichan, and a spotted carried item returns in ${returnElapsed.toFixed(2)} s of global time.`,
);
