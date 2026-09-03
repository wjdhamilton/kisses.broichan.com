import { LEVEL_DATA } from "../src/level-data.js";

const { layers, startingLocation } = LEVEL_DATA;
const radius = layers.collisionGeometry.playerRadius;
const requiredItems = layers.looseObjects.filter((item) => item.required);
const destinationsById = new Map(layers.storageDestinations.map((destination) => [destination.id, destination]));
const concealmentById = new Map(layers.concealmentZones.map((zone) => [zone.id, zone]));
const fixturesById = new Map(layers.fixedFixtures.map((fixture) => [fixture.id, fixture]));
const entitiesById = new Map(
  [...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]),
);

function collider(entity) {
  if (entity.rect) return { type: "rect", ...entity.rect };
  if (entity.ellipse) return { type: "circle", x: entity.ellipse.x, y: entity.ellipse.y, radius: Math.max(entity.ellipse.radiusX, entity.ellipse.radiusY) };
  return { type: "circle", ...entity.circle };
}

const solids = [
  ...layers.collisionGeometry.structuralSolids.map((shape) => ({ type: "rect", ...shape })),
  ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
    .map((id) => entitiesById.get(id))
    .filter(Boolean)
    .map(collider),
];
const floors = [
  ...layers.collisionGeometry.walkableRegions,
  ...layers.collisionGeometry.doorwayBridges.map((bridge) => bridge.rect),
];

function touchesSolid(x, y, shape) {
  if (shape.type === "circle") return Math.hypot(x - shape.x, y - shape.y) < radius + shape.radius;
  const nearestX = Math.max(shape.x, Math.min(x, shape.x + shape.width));
  const nearestY = Math.max(shape.y, Math.min(y, shape.y + shape.height));
  return (x - nearestX) ** 2 + (y - nearestY) ** 2 < radius ** 2;
}

function canStandAt(x, y) {
  return floors.some((floor) => (
    x >= floor.x + radius && x <= floor.x + floor.width - radius &&
    y >= floor.y + radius && y <= floor.y + floor.height - radius
  )) && !solids.some((solid) => touchesSolid(x, y, solid));
}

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
  } else if (!canStandAt(item.position.x, item.position.y)) {
    throw new Error(`${item.id} is not on reachable standable floor.`);
  }
  if (!canStandAt(destination.position.x, destination.position.y)) throw new Error(`${destination.id} is not on reachable standable floor.`);
}

if (!canStandAt(startingLocation.spawn.x, startingLocation.spawn.y)) {
  throw new Error(`${startingLocation.label} spawn is not standable.`);
}

const step = 2;
const key = (point) => `${point.x},${point.y}`;
const reachable = [startingLocation.spawn];
const seen = new Set([key(startingLocation.spawn)]);
for (let index = 0; index < reachable.length; index += 1) {
  const current = reachable[index];
  for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
    const next = { x: current.x + dx, y: current.y + dy };
    if (!seen.has(key(next)) && canStandAt(next.x, next.y)) {
      seen.add(key(next));
      reachable.push(next);
    }
  }
}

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
