import { layoutFixture, reachableFloor } from './lib/layout-reachability.mjs';
import { LEVEL_DATA } from "../src/level-data.js";

const { layers, startingLocation } = LEVEL_DATA;
const radius = layers.collisionGeometry.playerRadius;
const { canStandAt, entitiesById } = layoutFixture(layers);
const reachable = reachableFloor(startingLocation.spawn, canStandAt);

const inaccessible = layers.architecture.floorZones.filter((zone) => !reachable.some((point) => (
  point.x >= zone.rect.x + radius && point.x <= zone.rect.x + zone.rect.width - radius &&
  point.y >= zone.rect.y + radius && point.y <= zone.rect.y + zone.rect.height - radius
)));

if (inaccessible.length !== 1 || inaccessible[0].id !== 'master-store') {
  throw new Error(`Only the shut linen cupboard should be inaccessible. Inaccessible zones: ${inaccessible.map((zone) => zone.id).join(", ")}`);
}

// Sample the circle centre from 20 units before the opening to 20 beyond it.
function blockedCrossing(rect, acrossX, offset) {
  const start = (acrossX ? rect.x : rect.y) - 20;
  const length = (acrossX ? rect.width : rect.height) + 40;
  const samples = Math.ceil(length);
  for (let index = 0; index <= samples; index++) {
    const along = start + length * index / samples;
    const point = acrossX ? { x: along, y: offset } : { x: offset, y: along };
    if (!canStandAt(point)) return point;
  }
  return null;
}

const openDoors = layers.architecture.doors.filter(door => !door.exterior && !door.closed);
for (const { id, portal } of openDoors) {
  const acrossX = portal.width <= portal.height;
  const centre = acrossX ? portal.y + portal.height / 2 : portal.x + portal.width / 2;
  const blocked = blockedCrossing(portal, acrossX, centre);
  if (blocked) throw new Error(`${id} is blocked near (${blocked.x.toFixed(1)}, ${blocked.y.toFixed(1)})`);
}

function passageHasCrossing(rect) {
  const acrossX = rect.width < rect.height;
  const edge = acrossX ? rect.y : rect.x;
  const width = acrossX ? rect.height : rect.width;
  for (let offset = edge + radius; offset <= edge + width - radius; offset += 2) {
    if (!blockedCrossing(rect, acrossX, offset)) return true;
  }
  return false;
}
for (const { id, rect } of layers.architecture.passages) {
  if (!passageHasCrossing(rect)) throw new Error(`${id} has no usable crossing`);
}

for (const id of ['master-cupboard-divider', 'library-bookcase', 'library-north-shelving', 'library-south-shelving']) {
  const rect = entitiesById.get(id).rect;
  if (canStandAt({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })) throw new Error(`${id} must be solid`);
}
const north = entitiesById.get('library-north-shelving').rect;
const south = entitiesById.get('library-south-shelving').rect;
if (Math.abs((south.y - north.y - north.height) / 0.75 - 142) > 1e-8) throw new Error('Lower library aisle must be 142 cm');
console.log(`Circulation PASS: ${layers.architecture.floorZones.length - inaccessible.length} room zones reached; linen cupboard closed; ${openDoors.length} open internal doors and all passages crossed; library 142 cm aisle.`);
