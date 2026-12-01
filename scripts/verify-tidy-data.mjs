import { layoutFixture, reachableFloor } from './lib/layout-reachability.mjs';
import { LEVEL_DATA } from "../src/level-data.js";

const { layers, startingLocation } = LEVEL_DATA;
const radius = layers.collisionGeometry.playerRadius;
const requiredItems = layers.looseObjects.filter((item) => item.required);
const destinationsById = new Map(layers.storageDestinations.map((destination) => [destination.id, destination]));
const concealmentById = new Map(layers.concealmentZones.map((zone) => [zone.id, zone]));
const fixturesById = new Map(layers.fixedFixtures.map((fixture) => [fixture.id, fixture]));
const { canStandAt } = layoutFixture(layers);

if (requiredItems.length < 3 || requiredItems.length > 5) {
  throw new Error(`Representative tidy needs 3–5 required items; found ${requiredItems.length}.`);
}
if (LEVEL_DATA.extensionPoints.inventory.maximumCarriedItems !== 1) {
  throw new Error("Broichan's mouth capacity must remain one item.");
}

const destinationIds = new Set();
for (const item of requiredItems) {
  const destination = destinationsById.get(item.correctStorageId);
  if (!destination) throw new Error(`${item.id} has no correct storage destination.`);
  if (destinationIds.has(destination.id)) throw new Error(`${destination.id} is reused; each item needs a distinct destination.`);
  destinationIds.add(destination.id);
  if (!destination.accepts.includes(item.type)) throw new Error(`${destination.id} rejects the type of its own item, ${item.type}.`);
  if (!fixturesById.has(destination.fixedFixtureId)) throw new Error(`${destination.id} does not point to an existing fixed fixture.`);
  if (item.initialState === "hidden") {
    const concealment = concealmentById.get(item.concealmentZoneId);
    if (!concealment || !concealment.itemIds.includes(item.id)) {
      throw new Error(`${item.id} is hidden without a matching concealment zone.`);
    }
  } else if (!canStandAt(item.position)) {
    throw new Error(`${item.id} is not on reachable standable floor.`);
  }
  if (!canStandAt(destination.position)) throw new Error(`${destination.id} is not on reachable standable floor.`);
}

for (const [id, spawn] of Object.entries(LEVEL_DATA.qaSpawns)) {
  if (id !== 'hide' && !canStandAt(spawn)) throw new Error(`${id} review start overlaps a solid.`);
}

const reachable = reachableFloor(startingLocation.spawn, canStandAt);

function isReachable(target, allowance) {
  return reachable.some((point) => Math.hypot(point.x - target.x, point.y - target.y) <= allowance);
}

for (const item of requiredItems) {
  const destination = destinationsById.get(item.correctStorageId);
  const pickupTarget = item.initialState === "hidden"
    ? concealmentById.get(item.concealmentZoneId).entryPoint
    : item.position;
  const pickupAllowance = item.initialState === "hidden"
    ? concealmentById.get(item.concealmentZoneId).entryRadius
    : item.radius + radius;
  if (!isReachable(pickupTarget, pickupAllowance)) throw new Error(`${item.id} cannot be reached from ${startingLocation.label}.`);
  if (!isReachable(destination.position, destination.radius)) throw new Error(`${destination.id} cannot be reached from ${startingLocation.label}.`);

  for (const wrongDestination of layers.storageDestinations.filter((candidate) => candidate.id !== destination.id)) {
    if (wrongDestination.accepts.includes(item.type)) {
      throw new Error(`${wrongDestination.id} incorrectly accepts ${item.type}; rejection would be ambiguous.`);
    }
  }
}

console.log(
  `Representative tidy PASS: ${requiredItems.length} required items, ${destinationIds.size} distinct fixture-backed destinations, ` +
  `one-item mouth capacity, hidden-item entry reachability, wrong-destination rejection data, and multi-room reachability from ${startingLocation.label}.`,
);
