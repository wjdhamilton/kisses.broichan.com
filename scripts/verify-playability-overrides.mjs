import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEVEL_DATA as d} from '../src/level-data.js';
import {DEFAULT_LEVEL_DATA} from '../src/furniture-defaults.js';
import {UNITS_PER_CM as u,FURNITURE_MEASUREMENTS_CM} from '../src/furniture-measurements.js';
import {entityCollider,circleTouchesSolid} from '../src/collision-geometry.js';
import {furnitureWithPlayabilityOverrides,FURNITURE_PLAYABILITY_OVERRIDES} from '../src/playability-overrides.js';
const entities=[...d.layers.fixedFixtures,...d.layers.furniture],get=id=>entities.find(e=>e.id===id);
const before=JSON.parse(readFileSync(new URL('./fixtures/furniture-v66-dimensions.json',import.meta.url)));
const ids=JSON.parse(readFileSync(new URL('./fixtures/furniture-ids.json',import.meta.url)));
const returned=JSON.parse(readFileSync(new URL('./fixtures/returned-furniture-measurements.json',import.meta.url)));
assert.equal(entities.filter(e=>e.planId).length,73);
assert.equal(new Set(entities.filter(e=>e.planId).map(e=>e.planId)).size,73);
for(const row of ids)assert.equal(get(row.runtime_id).planId,row.plan_id);
assert.deepEqual(FURNITURE_PLAYABILITY_OVERRIDES,{});
assert.deepEqual(furnitureWithPlayabilityOverrides(entities),entities,'No second hidden geometry at runtime.');
const architecturalBays=new Set(['master-cupboard-band','elizabeth-cupboards','julia-cupboards','lucy-cupboards']);
// Explicit later corrections: F01 reaches the stair foot; F60 must clear F63;
// F66 is rotated into the south wall. These are not blanket blank-size exceptions.
const annotationRefits=new Set(['library-bookcase','utility-sink-run','bathroom-south-shelves']);
for(const [id,dimensions] of Object.entries(before)){
 if(FURNITURE_MEASUREMENTS_CM[id]||architecturalBays.has(id)||annotationRefits.has(id))continue;
 const shape=get(id).rect||get(id).circle||get(id).ellipse;
 for(const [k,v] of Object.entries(dimensions))assert.ok(Math.abs(shape[k]-v)<1e-8,`${id}: blank ${k} must keep its previous value`);
}
for(const [planId,[width,depth]] of Object.entries(returned.dimensions)) {
 const e=entities.find(e=>e.planId===planId),s=e.rect||e.ellipse||e.circle;
 const xy=e.rect?[s.width/u,s.height/u]:e.ellipse?[2*s.radiusX/u,2*s.radiusY/u]:[2*s.radius/u,2*s.radius/u];
 const wd=returned.widthAlongY.includes(planId)?[xy[1],xy[0]]:xy;
 if(width!==null)assert.ok(Math.abs(wd[0]-width)<1e-8,`${planId}: supplied width ${width} cm, actual ${wd[0]}`);
 if(depth!==null)assert.ok(Math.abs(wd[1]-depth)<1e-8,`${planId}: supplied depth ${depth} cm, actual ${wd[1]}`);
 assert.deepEqual(furnitureWithPlayabilityOverrides([e])[0],e);
}
for(const [planId,source] of Object.entries(returned.identicalTo))assert.equal(entities.find(e=>e.planId===planId).identicalTo,source);
assert.match(get('lucy-desk').label,/dresser/i);
assert.match(get('dining-display-cabinet').label,/sideboard/i);
assert.equal(get('living-nesting-table-small').outline,'triangle');
assert.equal(get('boot-lobby-milk-churn').neckDiameterCm,22);
const sideboard=get('dining-display-cabinet').rect,table=get('dining-table').rect;
const furnitureOrder=d.layers.furniture.map(item=>item.id);
const diningTableIndex=furnitureOrder.indexOf('dining-table');
for(const id of furnitureOrder.filter(id=>id.startsWith('dining-chair-'))) {
 assert.ok(furnitureOrder.indexOf(id)<diningTableIndex,`${id} must draw before the dining table.`);
}
for(const e of entities.filter(e=>/^dining-chair-(west|east)-/.test(e.id))) {
 const r=e.rect;
 assert.ok(r.x>=sideboard.x+sideboard.width,'Resized dining chairs must clear the sideboard.');
 assert.ok(r.x+r.width<=table.x||r.x>=table.x+table.width,'Dining chairs must sit beside the resized table.');
}
// The old greybox attached the island to the west partition and fitted the
// sink run across the south wall. James explicitly requested those placements.
const kitchenDivider=d.layers.architecture.wallSegments.find(w=>w.id==='dining-kitchen-divider').rect;
const kitchenNorthReturn=d.layers.architecture.wallSegments.find(w=>w.id==='dining-kitchen-north-return').rect;
const diningKitchenGap=d.layers.architecture.passages.find(p=>p.id==='dining-kitchen-north-gap').rect;
const kitchenReturn=d.layers.architecture.wallSegments.find(w=>w.id==='kitchen-south-return').rect;
const kitchenSouth=d.layers.architecture.wallSegments.find(w=>w.id==='main-south-west').rect;
const island=get('kitchen-island').rect,kitchenSink=get('kitchen-sink-run').rect;
const near=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<1e-8,message);
near(kitchenDivider.width/u,16,'The dining–kitchen divider is 16 cm thick.');
near(kitchenNorthReturn.width/u,60,'The north return projects 60 cm into the kitchen.');
near(kitchenNorthReturn.x,kitchenDivider.x+kitchenDivider.width,'The return starts at the kitchen face of the divider.');
near(kitchenNorthReturn.y,kitchenDivider.y,'The return aligns with the divider head.');
near(kitchenNorthReturn.y+kitchenNorthReturn.height,island.y,'The return meets the island edge.');
near(diningKitchenGap.width/u,76,'The passage spans the 76 cm east–west return.');
near(diningKitchenGap.y+diningKitchenGap.height,kitchenNorthReturn.y,'The return keeps the clear north opening.');
const appliedF52=DEFAULT_LEVEL_DATA.layers.furniture.find(item=>item.planId==='F52').ellipse;
const f52Clearance=appliedF52.x-appliedF52.radiusX-(kitchenNorthReturn.x+kitchenNorthReturn.width);
assert.ok(f52Clearance>=u,'F52 must clear the end of the kitchen return by at least 1 cm.');
near(island.x,kitchenDivider.x+kitchenDivider.width,'F50 joins the west partition.');
near(island.y,kitchenDivider.y+9,'F50 retains the old greybox offset from the partition head.');
near(kitchenSink.x,kitchenDivider.x+kitchenDivider.width,'F51 starts at the west partition.');
near(kitchenSink.x+kitchenSink.width,kitchenReturn.x,'F51 reaches the east return.');
near(kitchenSink.y+kitchenSink.height,kitchenSouth.y,'F51 is fitted against the south wall.');
near(kitchenSink.height/u,58,'F51 retains the supplied 58 cm depth.');
const mug=d.layers.storageDestinations.find(e=>e.id==='kitchen-island-storage').position;
near(mug.x,island.x+island.width/2,'Mug storage follows the island.');
assert.ok(mug.y<island.y,'Mug storage is approached from the north.');
const hobRun=get('kitchen-west-hob-run');
near(hobRun.rect.x,kitchenDivider.x+kitchenDivider.width,'F73 fits the kitchen face of the west partition.');
near(hobRun.rect.y,island.y+island.height,'F73 joins the island without overlapping it.');
near(hobRun.rect.y+hobRun.rect.height,kitchenSink.y,'F73 joins the south sink run without overlapping it.');
assert.equal(hobRun.worktopFeature,'hob');
assert.equal(hobRun.collides,true);
assert.deepEqual(entityCollider(hobRun),{type:'rect',...hobRun.rect});
const eastCupboards=get('kitchen-east-cupboards');
const eastWall=d.layers.architecture.wallSegments.find(w=>w.id==='kitchen-service-divider').rect;
near(eastCupboards.rect.x+eastCupboards.rect.width,eastWall.x,'F72 fits the kitchen face of the bathroom wall.');
near(eastCupboards.rect.y,eastWall.y,'F72 preserves the north passage.');
near(eastCupboards.rect.y+eastCupboards.rect.height,eastWall.y+eastWall.height,'F72 ends at the south wall.');
assert.equal(eastCupboards.collides,true);
assert.equal(eastCupboards.builtIn,true);
assert.deepEqual(entityCollider(eastCupboards),{type:'rect',...eastCupboards.rect});
for(const stool of entities.filter(e=>e.id.startsWith('kitchen-stool-'))){
 const s=stool.ellipse;
 assert.ok(eastCupboards.rect.x-s.x-s.radiusX>=24,'F72 leaves a dog-width path behind the stools.');
}
for(const [id,above,below] of [['back-corridor-chest-a','W.G.014-west','W.G.013-west'],['back-corridor-chest-b','W.G.012-west','W.G.011-west']]) {
 const c=get(id).rect,a=d.layers.architecture.windows.find(w=>w.id===above).rect,b=d.layers.architecture.windows.find(w=>w.id===below).rect;
 assert.ok(c.y>a.y+a.height&&c.y+c.height<b.y,`${id} must sit between the confirmed windows.`);
}
const bed=get('lucy-daybed').rect,desk=get('lucy-pull-out-desk').rect;
assert.ok(Math.abs(desk.y+desk.height-bed.y)<1e-8,'Lucy desk must extend from the bed northward.');
assert.ok(desk.x>=bed.x&&desk.x+desk.width<=bed.x+bed.width);
for(const id of ['library-north-shelving','library-south-shelving']){
 assert.equal(get(id).rect.width/u,232);assert.equal(get(id).rect.height,31);
 assert.equal(entityCollider(get(id)).width,232*u);
}
assert.equal(get('reading-keyboard').rect.height/u,133);assert.equal(get('reading-keyboard').rect.width/u,23);
assert.equal(get('reading-stool').circle.radius*2/u,28);
const chair=get('reading-chair');assert.equal(chair.rect.width/u,75);assert.equal(chair.rect.height/u,75);assert.equal(chair.rotationDegrees,45);
const north=get('library-north-shelving').rect,south=get('library-south-shelving').rect,library=d.layers.architecture.floorZones.find(z=>z.id==='reading-room').rect;
assert.ok(Math.abs((south.y-north.y-north.height)/u-142)<1e-8);
assert.ok(Math.abs((get('library-bookcase').rect.y-library.y)/u-114)<1e-8);
const living=d.layers.architecture.floorZones.find(z=>z.id==='living-room').rect;
assert.ok(Math.abs((get('living-grey-sofa').rect.y-living.y)/u-114)<1e-8,'Living-room north walking area must be 114 cm.');
near(get('living-grey-sofa').rect.y,get('library-bookcase').rect.y,'Living-room and north-library circulation lines must align.');
const extent=chair.rect.width/Math.SQRT2,cx=chair.rect.x+chair.rect.width/2,cy=chair.rect.y+chair.rect.height/2;
assert.ok(cx-extent>=library.x&&cy+extent<=library.y+library.height,'Rotated chair fits the real room.');
for(const wall of d.layers.collisionGeometry.structuralSolids)assert.ok(!circleTouchesSolid(cx,cy,extent,{type:'rect',...wall}),'Chair must clear walls.');
console.log(`Furniture PASS: all 73 IDs; ${Object.keys(returned.dimensions).length} measured/shared-size instances; identical groups; added pieces including F72 cupboards and F73 hob worktop; aligned 114 cm north circulation and 142 cm library aisle; blank dimensions preserved outside explicit architectural/annotation refits.`);

// Regression checks for the marked misplacements, not just furniture sizes.
const overlaps=(a,b)=>a.x<b.x+b.width-1e-8&&a.x+a.width>b.x+1e-8&&a.y<b.y+b.height-1e-8&&a.y+a.height>b.y+1e-8;
const contains=(a,b)=>b.x>=a.x-1e-8&&b.y>=a.y-1e-8&&b.x+b.width<=a.x+a.width+1e-8&&b.y+b.height<=a.y+a.height+1e-8;
const utility=get('utility-cupboard').rect,sink=get('utility-sink-run').rect;
assert.ok(utility.width>utility.height);
assert.ok(!overlaps(utility,sink),'F63 must not overlap the utility sink run.');
assert.ok(Math.abs(sink.y+sink.height-utility.y)<1e-8,'Utility runs meet at the cupboard front.');
assert.ok(contains(get('bathroom-shower').rect,get('bathroom-cupboard').rect),'F64 is inside the shower.');
const bathroom=d.layers.architecture.floorZones.find(r=>r.id==='bathroom').rect;
const shelves=get('bathroom-south-shelves').rect;
assert.ok(Math.abs(shelves.y-bathroom.y-bathroom.height)<1e-8,'F66 is recessed into the south wall.');
assert.equal(shelves.width,before['bathroom-south-shelves'].height);
assert.equal(shelves.height,before['bathroom-south-shelves'].width);
assert.ok(Math.abs(get('library-bookcase').rect.x-get('stairs').rect.x)<1e-8,'F01 reaches the west stair foot.');
assert.ok(Math.abs(get('stairs').rect.y+get('stairs').rect.height-north.y)<1e-8,'Built-in F02 meets the stair enclosure without a floor gap.');
for(const id of ['library-bookcase','library-north-shelving','library-south-shelving'])assert.equal(get(id).builtIn,true);
assert.equal(get('living-rug').rect.width/u,290);assert.equal(get('living-rug').rect.height/u,198);
const livingDivider=d.layers.architecture.wallSegments.find(w=>w.id==='reading-living-divider').rect;
const media=get('living-media-sideboard').rect;
near(media.x,livingDivider.x+livingDivider.width,'F31 now meets the library divider, as requested in the wall-fit review.');
near(media.y,1622.75,'Extending the library divider retains F31’s accepted furniture position.');
for(const id of ['living-red-recliner','living-corner-storage'])assert.ok(!overlaps(media,get(id).rect),`F31 overlaps ${id}.`);
for(const id of ['living-dining-north-gap','dining-kitchen-north-gap','kitchen-service-north-gap']){
 const gap=d.layers.architecture.passages.find(p=>p.id===id).rect;
 assert.ok(Math.abs(gap.height/u-120)<1e-8,'North passages follow the 120 cm plan dimension.');
}
const southPassage=d.layers.architecture.passages.find(p=>p.id==='living-dining-south-lane').rect;
assert.ok(Math.abs(southPassage.height/u-87)<1e-8);
const diningDivider=d.layers.architecture.wallSegments.find(w=>w.id==='living-dining-divider').rect;
const northPassage=d.layers.architecture.passages.find(p=>p.id==='living-dining-north-gap').rect;
for (const [end, opening] of [['north', northPassage], ['south', southPassage]]) {
 const jamb=d.layers.architecture.wallSegments.find(w=>w.id===`living-dining-${end}-return`).rect;
 near(jamb.x,diningDivider.x+diningDivider.width,`The ${end} return projects from the dining face.`);
 near(jamb.x+jamb.width,opening.x+opening.width,`The ${end} passage crosses the full return depth.`);
 near(end==='north'?jamb.y:jamb.y+jamb.height,end==='north'?opening.y+opening.height:opening.y,
  `The ${end} return stops at the clear opening.`);
 for (const {layers} of [d, DEFAULT_LEVEL_DATA]) {
  for (const item of layers.fixedFixtures.filter(item=>['F39','F70'].includes(item.planId))) {
   assert.ok(!overlaps(jamb,item.rect),`${item.planId} clears the ${end} return.`);
  }
 }
}
const wallReview=JSON.parse(readFileSync(new URL('./fixtures/furniture-wall-attachments.json',import.meta.url)));
for(const {id,targetId,side,fixture} of wallReview.anchors){
 const e=get(id),r=e.rect||e.circle,t=fixture?get(targetId).rect:d.layers.architecture.wallSegments.find(w=>w.id===targetId).rect;
 const actual=side==='west'?r.x:side==='east'?r.x+r.width:side==='north'?r.y-(e.circle?r.radius:0):r.y+r.height;
 const expected=side==='west'?t.x+t.width:side==='east'?t.x:side==='north'?t.y+t.height:t.y;
 near(actual,expected,`${id}: ${side} edge must meet ${targetId}.`);
}
for(const {id,...expected} of wallReview.protectedFurniture){
 const e=get(id);
 for(const [key,value] of Object.entries(expected))assert.deepEqual(e[key],value,`${id}: keep the approved kitchen and protected living furniture unchanged.`);
}
assert.equal(get('boot-lobby-coat-hooks').visible,false,'F58 is removed from view at James\'s request.');
assert.equal(get('boot-lobby-coat-hooks').collides,false);
console.log('Wall-fit PASS: attached edges meet their recorded walls; protected living-room furniture and the approved kitchen are unchanged; coat hooks are hidden.');
console.log('Placement geometry PASS: kitchen wall connections, F31 library-side position, rug orientation, F01 stair alignment, built-ins, 120/87 cm wall gaps, utility clearance and restored bathroom.');
