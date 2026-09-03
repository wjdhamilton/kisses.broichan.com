import { LEVEL_DATA } from "../src/level-data.js";
import { furnitureDepthRange } from "../src/crawl-physics.js";

const { layers } = LEVEL_DATA;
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

const crawlStep = 2;
let cursor = { ...zone.entryPoint };
let steps = 0;
while (Math.hypot(cursor.x - item.position.x, cursor.y - item.position.y) > item.radius + layers.collisionGeometry.playerRadius) {
  const dx = item.position.x - cursor.x;
  const dy = item.position.y - cursor.y;
  const distance = Math.hypot(dx, dy);
  cursor = { x: cursor.x + dx / distance * crawlStep, y: cursor.y + dy / distance * crawlStep };
  if (!containsPoint(zone.traversalRect, cursor)) throw new Error(`${item.id} cannot be crawled to within ${zone.id}.`);
  steps += 1;
  if (steps > 500) throw new Error(`${item.id} crawl verification did not converge.`);
}

const destination = layers.storageDestinations.find((candidate) => candidate.id === item.correctStorageId);
if (!destination?.accepts.includes(item.type)) throw new Error(`${item.id} cannot be stored after retrieval.`);

console.log(
  `Hidden item PASS: ${item.label} starts beneath ${sofa.label}, counts as required mess, ` +
  `is sniffable from ${zone.sniffRadius} units, and is reachable through a crawl tunnel with two exits.`,
);
