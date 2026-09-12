import { entityCollider, circleTouchesSolid } from "../src/collision-geometry.js";
import { LEVEL_DATA } from "../src/level-data.js";

const { layers, startingLocation } = LEVEL_DATA;
const radius = layers.collisionGeometry.playerRadius;
const entitiesById = new Map(
  [...layers.fixedFixtures, ...layers.furniture].map((entity) => [entity.id, entity]),
);


function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

const solids = [
  ...layers.collisionGeometry.structuralSolids.map((rect) => ({ type: "rect", ...rect })),
  ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
    .map((id) => entitiesById.get(id))
    .filter(Boolean)
    .map(entityCollider),
];
const floors = [
  ...layers.collisionGeometry.walkableRegions,
  ...layers.collisionGeometry.doorwayBridges.map((bridge) => bridge.rect),
];


function canStandAt(x, y) {
  return floors.some((floor) => (
    x >= floor.x + radius && x <= floor.x + floor.width - radius &&
    y >= floor.y + radius && y <= floor.y + floor.height - radius
  )) && !solids.some((solid) => circleTouchesSolid(x, y, radius, solid));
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

const doorwayRoutes = layers.architecture.doors.filter(d=>!d.exterior).map(d=>{
 const a=d.portal, c={x:a.x+a.width/2,y:a.y+a.height/2};
 return [d.id, a.width>a.height ? [{x:c.x,y:a.y-20},{x:c.x,y:a.y+a.height+20}] : [{x:a.x-20,y:c.y},{x:a.x+a.width+20,y:c.y}]];
});
for(const [id,route] of doorwayRoutes)assertOpenRoute(id,route);
for(const passage of layers.architecture.passages){
 const a=passage.rect,c={x:a.x+a.width/2,y:a.y+a.height/2};
 const route=a.width<a.height?[{x:a.x-20,y:c.y},{x:a.x+a.width+20,y:c.y}]:[{x:c.x,y:a.y-20},{x:c.x,y:a.y+a.height+20}];
 const alongY=a.width<a.height;
 const low=(alongY?a.y:a.x)+radius,high=(alongY?a.y+a.height:a.x+a.width)-radius;
 let crossing=false;
 for(let v=low;v<=high;v+=2){
  const candidates=alongY?[{x:a.x-20,y:v},{x:a.x+a.width+20,y:v}]:[{x:v,y:a.y-20},{x:v,y:a.y+a.height+20}];
  if(sampleSegment(...candidates).every(p=>canStandAt(p.x,p.y))){crossing=true;break;}
 }
 if(!crossing)throw Error(passage.id+' has no usable crossing');
}
for(const id of ['master-cupboard-divider','library-bookcase','library-north-shelving','library-south-shelving']){
 const a=entitiesById.get(id).rect;if(canStandAt(a.x+a.width/2,a.y+a.height/2))throw Error(id+' must be solid');
}
const north=entitiesById.get('library-north-shelving').rect,south=entitiesById.get('library-south-shelving').rect;
if(Math.abs((south.y-north.y-north.height)/.75-142)>1e-8)throw Error('Lower library aisle must be 142 cm');
console.log(`Circulation PASS: ${layers.architecture.floorZones.length} room zones reached; ${doorwayRoutes.length} internal doors and all passages crossed; library 142 cm aisle.`);
