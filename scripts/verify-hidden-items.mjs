import { LEVEL_DATA } from "../src/level-data.js";
import { furnitureDepthRange, crawlSpeedAtDepth } from "../src/crawl-physics.js";
import { entityCollider, circleTouchesSolid } from "../src/collision-geometry.js";
import { bedCrawlFits } from '../src/bedroom-desks.js';

const { layers } = LEVEL_DATA;
const playerRadius = layers.collisionGeometry.playerRadius;
const entitiesById = new Map([...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]));
const solids = [
  ...layers.collisionGeometry.structuralSolids.map((shape) => ({ type: "rect", ...shape })),
  ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
    .map((id) => ({ id, ...entityCollider(entitiesById.get(id)) })),
];
const floors = [...layers.collisionGeometry.walkableRegions, ...layers.collisionGeometry.doorwayBridges.map((bridge) => bridge.rect)];
function canStandAt(point, ignoredFurnitureId = null) {
  return floors.some((floor) => (
    point.x >= floor.x + playerRadius && point.x <= floor.x + floor.width - playerRadius &&
    point.y >= floor.y + playerRadius && point.y <= floor.y + floor.height - playerRadius
  )) && !solids.some((solid) => !(Array.isArray(ignoredFurnitureId) ? ignoredFurnitureId.includes(solid.id) : solid.id === ignoredFurnitureId)
    && circleTouchesSolid(point.x, point.y, playerRadius, solid));
}
const hiddenItems = layers.looseObjects.filter((item) => item.initialState === "hidden");
if (hiddenItems.length !== 1) {
  throw new Error(`Hidden-item greybox requires exactly one concealed item; found ${hiddenItems.length}.`);
}

const item = hiddenItems[0];
const zone = layers.concealmentZones.find((candidate) => candidate.id === item.concealmentZoneId);
if (!zone) throw new Error(`${item.id} has no concealment zone.`);
if (!zone.itemIds.includes(item.id)) throw new Error(`${zone.id} does not include ${item.id}.`);

const sofa = layers.furniture.find((candidate) => candidate.id === zone.furnitureId);
if (!sofa?.rect || sofa.id !== "living-grey-sofa") {
  throw new Error("The first hidden item must use the grey living-room sofa.");
}

const containsPoint = (rect, point) => (
  point.x >= rect.x && point.x <= rect.x + rect.width &&
  point.y >= rect.y && point.y <= rect.y + rect.height
);
if (!containsPoint(sofa.rect, item.position)) throw new Error(`${item.id} is not beneath the sofa footprint.`);
if (!containsPoint(zone.traversalRect, item.position)) throw new Error(`${item.id} is outside its crawl tunnel.`);
if (!containsPoint(zone.traversalRect, zone.entryPoint)) throw new Error(`${zone.id} does not contain its entry point.`);
if (!zone.entryNormal || Math.abs(Math.hypot(zone.entryNormal.x, zone.entryNormal.y) - 1) > 0.001) {
  throw new Error(`${zone.id} needs a unit entry normal for backwards exit.`);
}
const inwardVector = {
  x: item.position.x - zone.entryPoint.x,
  y: item.position.y - zone.entryPoint.y,
};
if (inwardVector.x * zone.entryNormal.x + inwardVector.y * zone.entryNormal.y >= 0) {
  throw new Error(`${item.id} is not inward from the crawl entry.`);
}
const depthRange = furnitureDepthRange(sofa.rect, zone.entryPoint, zone.entryNormal);
const farExitPoint = {
  x: zone.entryPoint.x - zone.entryNormal.x * (depthRange.far + layers.collisionGeometry.playerRadius + 2),
  y: zone.entryPoint.y - zone.entryNormal.y * (depthRange.far + layers.collisionGeometry.playerRadius + 2),
};
if (!containsPoint(zone.traversalRect, farExitPoint)) {
  throw new Error(`${zone.id} does not extend far enough for Broichan to exit beyond the sofa.`);
}
if (zone.traversalRect.width < layers.collisionGeometry.playerRadius * 2) {
  throw new Error(`${zone.id} is narrower than Broichan.`);
}
if (zone.sniffRadius <= zone.entryRadius) throw new Error(`${zone.id} has no useful sniff approach range.`);

// The runtime ignores only this furniture collider, and only inside the
// authored tunnel/entry strip. A point inside a rectangle alone is not proof
// that a crawl opening or its release position is physically usable.
function canCrawlAt(point, crawlZone) {
  if (crawlZone.partialBedCrawl) return bedCrawlFits(crawlZone, point, playerRadius) && canStandAt(point, crawlZone.ignoredSolidIds);
  const insideAccess = containsPoint(crawlZone.traversalRect, point) ||
    (crawlZone.entryRegion && containsPoint(crawlZone.entryRegion, point));
  return insideAccess && canStandAt(point, crawlZone.furnitureId);
}
function assertCrawlSegment(crawlZone, from, to) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
  for (let step = 0; step <= steps; step += 1) {
    const point = { x: from.x + (to.x - from.x) * step / steps, y: from.y + (to.y - from.y) * step / steps };
    if (!canCrawlAt(point, crawlZone)) throw new Error(`${crawlZone.id} crawl path is blocked at (${point.x}, ${point.y}).`);
  }
}
for (const crawlZone of layers.concealmentZones) {
  if (crawlZone.entries) {
    for (const entry of crawlZone.entries) {
      const inside = { x: entry.point.x - entry.normal.x * (playerRadius * 2 + 2),
        y: entry.point.y - entry.normal.y * (playerRadius * 2 + 2) };
      assertCrawlSegment(crawlZone, inside, entry.point);
      if (!canStandAt(entry.point)) throw new Error(`${crawlZone.id} has a blocked side entrance.`);
    }
    continue;
  }
  const exitPoint = {
    x: crawlZone.entryPoint.x + crawlZone.entryNormal.x * 10,
    y: crawlZone.entryPoint.y + crawlZone.entryNormal.y * 10,
  };
  assertCrawlSegment(crawlZone, crawlZone.entryPoint, exitPoint);
  if (!canStandAt(exitPoint)) throw new Error(`${crawlZone.id} releases Broichan while his body still overlaps furniture or a wall.`);
}
assertCrawlSegment(zone, zone.entryPoint, farExitPoint);
if (!canStandAt(farExitPoint)) throw new Error(`${zone.id} far exit is not standable after the furniture collider becomes solid again.`);
// A key tap is a finite movement, not an infinitesimal sample. Allow one
// complete tap past release so the movement endpoint stays in the access
// volume; otherwise a player just short of release can be stuck there.
const maximumTap = Math.max(3.5, crawlSpeedAtDepth(0) * 0.05);
const beyondFarExit = {
  x: farExitPoint.x - zone.entryNormal.x * maximumTap,
  y: farExitPoint.y - zone.entryNormal.y * maximumTap,
};
assertCrawlSegment(zone, farExitPoint, beyondFarExit);
if (!canStandAt(beyondFarExit)) throw new Error('A full crawl tap beyond the sofa exit is blocked.');

const crawlStep = 2;
let cursor = { ...zone.entryPoint };
let steps = 0;
while (Math.hypot(cursor.x - item.position.x, cursor.y - item.position.y) > item.radius + layers.collisionGeometry.playerRadius) {
  const dx = item.position.x - cursor.x;
  const dy = item.position.y - cursor.y;
  const distance = Math.hypot(dx, dy);
  cursor = { x: cursor.x + dx / distance * crawlStep, y: cursor.y + dy / distance * crawlStep };
  if (!canCrawlAt(cursor, zone)) throw new Error(`${item.id} cannot be crawled to within ${zone.id}.`);
  steps += 1;
  if (steps > 500) throw new Error(`${item.id} crawl verification did not converge.`);
}

const destination = layers.storageDestinations.find((candidate) => candidate.id === item.correctStorageId);
if (!destination?.accepts.includes(item.type)) throw new Error(`${item.id} cannot be stored after retrieval.`);

console.log(
  `Hidden item PASS: ${item.label} starts beneath ${sofa.label}, counts as required mess, ` +
  `is sniffable from ${zone.sniffRadius} units, and has two physically clear crawl exits; all hiding spaces have a clear return exit.`,
);
