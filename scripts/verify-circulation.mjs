import { LEVEL_DATA } from "../src/level-data.js";

const { layers, startingLocation } = LEVEL_DATA;
const radius = layers.collisionGeometry.playerRadius;
const entitiesById = new Map(
  [...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]),
);

function collider(entity) {
  if (entity.rect) return { type: "rect", ...entity.rect };
  if (entity.ellipse) return { type: "circle", x: entity.ellipse.x, y: entity.ellipse.y, radius: Math.max(entity.ellipse.radiusX, entity.ellipse.radiusY) };
  return { type: "circle", ...entity.circle };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

const solids = [
  ...layers.collisionGeometry.structuralSolids.map((rect) => ({ type: "rect", ...rect })),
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

const step = 2;
const key = (point) => `${point.x},${point.y}`;
const reachable = [startingLocation.spawn];
const seen = new Set([key(startingLocation.spawn)]);

for (let index = 0; index < reachable.length; index += 1) {
  const point = reachable[index];
  for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
    const next = { x: point.x + dx, y: point.y + dy };
    if (!seen.has(key(next)) && canStandAt(next.x, next.y)) {
      seen.add(key(next));
      reachable.push(next);
    }
  }
}

const inaccessible = layers.architecture.floorZones.filter((zone) => !reachable.some((point) => (
  point.x >= zone.rect.x + radius && point.x <= zone.rect.x + zone.rect.width - radius &&
  point.y >= zone.rect.y + radius && point.y <= zone.rect.y + zone.rect.height - radius
)));

if (inaccessible.length) {
  throw new Error(`Inaccessible room zones: ${inaccessible.map((zone) => zone.id).join(", ")}`);
}

function sampleSegment(from, to) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const samples = Math.max(1, Math.ceil(distance));
  return Array.from({ length: samples + 1 }, (_, index) => ({
    x: from.x + (to.x - from.x) * index / samples,
    y: from.y + (to.y - from.y) * index / samples,
  }));
}

function assertOpenRoute(label, points) {
  for (let index = 0; index < points.length - 1; index += 1) {
    const blocked = sampleSegment(points[index], points[index + 1]).find((point) => !canStandAt(point.x, point.y));
    if (blocked) throw new Error(`${label} is blocked near (${blocked.x.toFixed(1)}, ${blocked.y.toFixed(1)})`);
  }
}

const doorwayRoutes = [
  ["master-corridor-door", [{ x: 130, y: 410 }, { x: 130, y: 450 }]],
  ["master-ensuite-door", [{ x: 394, y: 410 }, { x: 394, y: 450 }]],
  ["elizabeth-bedroom-door", [{ x: 170, y: 758 }, { x: 210, y: 758 }]],
  ["elizabeth-ensuite-door", [{ x: 223, y: 679 }, { x: 223, y: 719 }]],
  ["julia-bedroom-door", [{ x: 170, y: 1090 }, { x: 210, y: 1090 }]],
  ["julia-ensuite-door", [{ x: 223, y: 1102 }, { x: 223, y: 1142 }]],
  ["lucy-bedroom-door", [{ x: 170, y: 1338 }, { x: 210, y: 1338 }]],
  ["lucy-ensuite-door", [{ x: 438, y: 1263 }, { x: 438, y: 1303 }]],
  ["corridor-reading-door", [{ x: 145, y: 1475 }, { x: 145, y: 1515 }]],
  ["bathroom-door", [{ x: 1237, y: 1636 }, { x: 1237, y: 1679 }]],
  ["utility-door", [{ x: 1493, y: 1636 }, { x: 1493, y: 1679 }]],
];

const internalDoorIds = new Set(
  layers.architecture.doors
    .filter((door) => !door.id.includes("exterior") && door.id !== "boot-lobby-back-door")
    .map((door) => door.id),
);
for (const [id, route] of doorwayRoutes) {
  if (!internalDoorIds.delete(id)) throw new Error(`Doorway probe does not match an internal v66 door: ${id}`);
  assertOpenRoute(id, route);
}
if (internalDoorIds.size) throw new Error(`Internal doors lack direct crossing probes: ${[...internalDoorIds].join(", ")}`);

const passageRoutes = [
  ["reading-living-north-passage", [{ x: 361, y: 1532 }, { x: 401, y: 1532 }]],
  ["reading-living-south-passage", [{ x: 361, y: 1817 }, { x: 401, y: 1817 }]],
  ["living-dining-north-passage", [{ x: 696, y: 1521 }, { x: 770, y: 1521 }]],
  ["living-dining-south-passage", [{ x: 696, y: 1833 }, { x: 770, y: 1833 }]],
  ["dining-kitchen-passage", [{ x: 918, y: 1521 }, { x: 997, y: 1521 }]],
  ["kitchen-boot-lobby-passage", [{ x: 1143, y: 1521 }, { x: 1221, y: 1521 }]],
];
for (const [label, route] of passageRoutes) assertOpenRoute(label, route);

const masterSouth = { x: 315, y: 360 };
const masterNorth = { x: 315, y: 130 };
assertOpenRoute("master west divider passage", [masterSouth, { x: 180, y: 360 }, { x: 180, y: 130 }, masterNorth]);
assertOpenRoute("master east divider passage", [masterSouth, { x: 438, y: 360 }, { x: 438, y: 130 }, masterNorth]);

for (const [label, point] of [
  ["master cupboard divider", { x: 315, y: 322 }],
  ["library-passage shelving", { x: 270, y: 1588 }],
  ["north-wall library shelving", { x: 270, y: 1744 }],
  ["south-wall library shelving", { x: 270, y: 1848 }],
  ["service wall west of Utility door", { x: 1420, y: 1658 }],
]) {
  if (canStandAt(point.x, point.y)) throw new Error(`${label} should be solid at (${point.x}, ${point.y})`);
}

const readingChair = entitiesById.get("reading-chair").rect;
for (const id of ["stairs", "library-north-shelving", "library-south-shelving"]) {
  if (rectsOverlap(readingChair, entitiesById.get(id).rect)) {
    throw new Error(`Red reading chair overlaps ${id}`);
  }
}

const northLibraryShelf = entitiesById.get("library-north-shelving").rect;
const southLibraryShelf = entitiesById.get("library-south-shelving").rect;
if (northLibraryShelf.x !== southLibraryShelf.x || northLibraryShelf.width !== southLibraryShelf.width) {
  throw new Error("North and south library shelving must have matching length and alignment");
}

console.log(
  `Circulation PASS: ${layers.architecture.floorZones.length} room zones, ${doorwayRoutes.length} internal doors, ` +
  `${passageRoutes.length} passages and both master-divider routes verified from ${startingLocation.label}.`,
);
