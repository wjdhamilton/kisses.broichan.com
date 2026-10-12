import { LEVEL_DATA } from "../src/level-data.js";
import { entityCollider, circleTouchesSolid } from "../src/collision-geometry.js";
import assert from "node:assert/strict";
import { SPRINT_SPEED } from "../src/movement-physics.js";
import { advanceLocomotion } from "../src/broichan-locomotion.js";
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
assert.equal(region.forcedReturn.runSpeed, SPRINT_SPEED, "Being sent back must use running speed.");

const entitiesById = new Map([...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]));
const occluders = [
  ...layers.collisionGeometry.structuralSolids.map((shape) => ({ type: "rect", ...shape })),
  ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
    .map((id) => entitiesById.get(id))
    .filter(Boolean)
    .map(entityCollider),
];
const playerRadius = layers.collisionGeometry.playerRadius;
const floors = [...layers.collisionGeometry.walkableRegions, ...layers.collisionGeometry.doorwayBridges.map((bridge) => bridge.rect)];
function touchesOccluder(point, occluder) {
  return circleTouchesSolid(point.x, point.y, playerRadius, occluder);
}
function canStandAt(point) {
  return floors.some((floor) => (
    point.x >= floor.x + playerRadius && point.x <= floor.x + floor.width - playerRadius &&
    point.y >= floor.y + playerRadius && point.y <= floor.y + floor.height - playerRadius
  )) && !occluders.some((occluder) => touchesOccluder(point, occluder));
}

const unseenPoint = LEVEL_DATA.qaSpawns.restricted;
if (!isInRestrictedRegion(unseenPoint, region)) throw new Error("Broichan cannot enter the restricted bedroom wing.");
let watcherState = initialWatcherState(watcher);
const elizabethRoom = layers.architecture.floorZones.find((zone) => zone.id === "elizabeth-bedroom").rect;
if (!pointInsideShape(watcherState.position, { type: "rect", ...elizabethRoom }) || !canStandAt(watcherState.position)) {
  throw new Error("The roving sightline does not start in Elizabeth's bedroom.");
}
if (detectionAt(unseenPoint, region, [watcher], { [watcher.id]: watcherState }, occluders)) {
  throw new Error("Broichan is seen in the lower wing before the patrol has reached the corridor.");
}
if (isInRestrictedRegion(region.permittedBoundary.safeReturnPoint, region)) {
  throw new Error("The permitted corridor boundary does not lead out of the restricted region.");
}

let patrolElapsed = 0;
while (watcherState.facing.y < 0.99 || watcherState.position.x !== unseenPoint.x) {
  watcherState = nextWatcherPatrolStep({ watcher, watcherState, dt: 1 / 60 });
  patrolElapsed += 1 / 60;
  if (patrolElapsed > 30) throw new Error("Lorna never reaches a south-facing corridor patrol leg.");
}
if (watcherState.facing.y < 0.99) {
  throw new Error("Lorna does not patrol from Elizabeth's bedroom to scan the corridor southwards.");
}
if (detectionAt(unseenPoint, region, [watcher], { [watcher.id]: watcherState }, occluders)?.watcher.id !== watcher.id) {
  throw new Error("A human patrol cannot see the full clear bedroom corridor.");
}

const bunk = entitiesById.get("elizabeth-bunk").rect;
const coverTarget = { x: bunk.x + bunk.width + 10, y: bunk.y - 19 };
const coverWatcherState = { position: { x: bunk.x - 16, y: bunk.y + 41 }, facing: { x: 180 / Math.hypot(180, -60), y: -60 / Math.hypot(180, -60) } };
if (detectionAt(coverTarget, region, [watcher], { [watcher.id]: coverWatcherState }, occluders)) {
  throw new Error("Elizabeth's bunk does not block a sight ray to Broichan behind it.");
}
const lucyBed = entitiesById.get(lucyHide.furnitureId).rect;
const underLucy = { x: lucyBed.x + lucyBed.width / 2, y: lucyBed.y + lucyBed.height / 2 };
if (!lucyHide.hidesFromWatchers || !lucyHide.allowsHiding || !pointInsideShape(underLucy, { type: "rect", ...lucyHide.traversalRect })) {
  throw new Error("Lucy’s daybed is not an authored hiding space.");
}
if (!lucyHide.entryRegion || lucyHide.entryRegion.width < playerRadius*4 || lucyHide.entryRegion.height < playerRadius*2) {
  throw new Error("Lucy’s bed does not have a forgiving authored hide-entry area.");
}
const pullOutDesk=entitiesById.get('lucy-pull-out-desk').rect;
assert.ok(lucyHide.entryRegion.x+lucyHide.entryRegion.width<=pullOutDesk.x-playerRadius+1e-8,'The hiding entrance must clear the extended desk.');
if (!lucyHide.allowsHiding) {
  throw new Error("Lucy’s bed cannot be distinguished from an empty-mouth crawl-only space.");
}

const seenPoint = { ...watcher.patrol.waypoints[3] };
// Every route probe uses the same immutable authored geometry and radius.
// Share exact static collision results across planner searches, while keeping
// the physical route witnesses and all other assertions uncached below.
const routeStandability = new Map();
const routeTraversability = new Map();
const routeCanStandAt = point => {
  const key = `${point.x},${point.y}`;
  if (!routeStandability.has(key)) routeStandability.set(key, canStandAt(point));
  return routeStandability.get(key);
};
const routeCanTraverse = (from, to) => {
  // Keep direction: the original test samples the destination, not the start.
  const key = `${from.x},${from.y}:${to.x},${to.y}`;
  if (routeTraversability.has(key)) return routeTraversability.get(key);
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!routeCanStandAt({ x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction })) {
      routeTraversability.set(key, false);
      return false;
    }
  }
  routeTraversability.set(key, true);
  return true;
};
const routeFrom = (start) => findForcedReturnRoute({
  start,
  returnData: region.forcedReturn,
  isWalkable: routeCanStandAt,
  canTraverse: routeCanTraverse,
});
const lucyReturnStart = LEVEL_DATA.qaSpawns.hide;
const lucyReturnRoute = routeFrom(lucyReturnStart);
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
if (!canFollowRoute(lucyReturnStart, lucyReturnRoute)) {
  throw new Error("Lucy’s return route is not valid for the game’s axis-by-axis collision movement.");
}
for (const start of [
  { x: 360, y: 760, label: "Elizabeth’s bedroom" },
  { x: 360, y: 1040, label: "Julia’s bedroom" },
  { ...lucyReturnStart, label: "Lucy’s bedroom" },
  { ...unseenPoint, label: "the lower corridor" },
]) {
  const returnRoute = routeFrom(start);
  if (!returnRoute?.length || !canFollowRoute(start, returnRoute)) {
    throw new Error(`A spotted Broichan in ${start.label} cannot physically return to the corridor doorway.`);
  }
}

// Patrol movement has no collision resolver, so every authored leg must
// already clear the physical door opening and its jambs.
for (let index = 0; index < watcher.patrol.waypoints.length; index += 1) {
  const start = watcher.patrol.waypoints[index];
  const end = watcher.patrol.waypoints[(index + 1) % watcher.patrol.waypoints.length];
  if (!canStandAt(start) || !canFollowRoute(start, [end])) {
    throw new Error(`Lorna's patrol leg ${index + 1} crosses furniture, a wall or a doorway jamb.`);
  }
}

// Spot checks in each bedroom miss small pockets next to furniture. Cover
// the wing on a regular grid plus points around every rectangular corner.
const sampledStarts = new Map();
function addReturnProbe(point) {
  if (isInRestrictedRegion(point, region) && canStandAt(point)) {
    sampledStarts.set(`${point.x.toFixed(3)},${point.y.toFixed(3)}`, point);
  }
}
const { bounds } = region.forcedReturn.navigation;
for (let y = bounds.y; y <= bounds.y + bounds.height; y += 20) {
  for (let x = bounds.x; x <= bounds.x + bounds.width; x += 20) addReturnProbe({ x, y });
}
for (const solid of occluders.filter((candidate) => candidate.type === "rect")) {
  for (const x of [solid.x, solid.x + solid.width]) {
    for (const y of [solid.y, solid.y + solid.height]) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
        addReturnProbe({ x: x + Math.cos(angle) * (playerRadius + 0.2), y: y + Math.sin(angle) * (playerRadius + 0.2) });
      }
    }
  }
}
for (const start of sampledStarts.values()) {
  const route = routeFrom(start);
  if (!route?.length || !canFollowRoute(start, route)) {
    throw new Error(`Forced return is trapped near (${start.x.toFixed(2)}, ${start.y.toFixed(2)}).`);
  }
}
let position = { ...seenPoint };
const route = routeFrom(position);
if (!route?.length) throw new Error("A spotted Broichan in the bedroom corridor cannot find a return route.");
if (!canFollowRoute(position, route)) throw new Error("The corridor return route is not physically followable.");
// Check the actual route at different frame rates, including short steps into
// waypoints: these must not repeatedly switch his gallop back to a walk.
for (const fps of [30, 60, 144]) {
  let player = { ...beginRestrictedReturn({ ...seenPoint }, { ...region.forcedReturn, route }) };
  let motion;
  for (let frame = 0; player.forcedReturn; frame++) {
    assert.ok(frame < fps * 20, "Running return must finish.");
    const step = nextForcedReturnStep({ position: player, forcedReturn: player.forcedReturn, dt: 1 / fps });
    const dx = step.position.x - player.x, dy = step.position.y - player.y;
    assert.ok(canStandAt({ x:step.position.x, y:player.y }) && canStandAt(step.position),
      "Running steps must remain collision-free.");
    player.velocity = { x:dx * fps, y:dy * fps };
    player.facing = step.facing;
    motion = advanceLocomotion(motion, player, {}, 1 / fps, Math.hypot(dx,dy));
    if (Math.hypot(dx,dy) > .001) {
      assert.equal(motion.state, "run", "Forced return must select the running gait without Shift.");
      if (frame > fps * .2) assert.equal(motion.run, 1, "Waypoint approaches must retain the gallop.");
    }
    Object.assign(player, step.position, { forcedReturn:step.forcedReturn });
  }
  player.velocity = { x:0, y:0 };
  motion = advanceLocomotion(motion, player, {}, .2, 0);
  assert.equal(motion.state, "sit", "Arriving must end the forced running gait.");
}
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
  `Restricted bedroom wing PASS: physical patrol and sightlines, Lucy's hiding space, ${sampledStarts.size} floor/corner return probes, and a spotted carried item returns in ${returnElapsed.toFixed(2)} s of global time.`,
);
