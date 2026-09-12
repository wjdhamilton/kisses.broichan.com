import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {LEVEL_DATA as d} from '../src/level-data.js';
import {UNITS_PER_CM,WALL_THICKNESS,planPoint,planRect} from '../src/house-plan.js';
const source=readFileSync(new URL('../floor_plan.pdf',import.meta.url));
assert.equal(createHash('sha256').update(source).digest('hex'),d.sourceSha256);
assert.match(d.sourceReference,/floor_plan.pdf.*L\(2-\)003/);
const a=d.layers.architecture,room=id=>a.floorZones.find(z=>z.id===id).rect;
assert.equal(UNITS_PER_CM,.75);
const metre=planRect(164,84,45,45);
assert.equal(metre.width,100*UNITS_PER_CM);assert.equal(metre.height,metre.width);
assert.ok(Math.abs(room('master-bedroom').width/UNITS_PER_CM-496.84)<2,'Master width must cross-check the original 4968.4 mm label.');
assert.ok(Math.abs(room('master-bedroom').height/UNITS_PER_CM-465.66)<2);
const bed=d.layers.furniture.find(f=>f.id==='master-bed').rect;
const divider=d.layers.fixedFixtures.find(f=>f.id==='master-cupboard-divider').rect;
assert.ok(Math.abs(bed.x+bed.width/2-divider.x-divider.width/2)<1e-8,'Master bed must be centred on the divider behind its head.');
assert.ok(bed.y+bed.height<=divider.y,'Master bed must sit in front of the divider without overlapping it.');
const bedsideWest=d.layers.furniture.find(f=>f.id==='master-bedside-west').rect;
const bedsideEast=d.layers.furniture.find(f=>f.id==='master-bedside-east').rect;
const westGap=bed.x-bedsideWest.x-bedsideWest.width,eastGap=bedsideEast.x-bed.x-bed.width;
assert.ok(westGap>0&&eastGap>0,'Both bedside tables must clear the bed.');
assert.ok(Math.abs(westGap-eastGap)<1e-8,'Bedside tables must flank the centred bed with equal gaps.');
assert.equal(room('bedroom-corridor').width/UNITS_PER_CM,120);
assert.ok(Math.abs(room('reading-room').width/UNITS_PER_CM-430.3)<1e-8);
assert.deepEqual(room('master-shower'),planRect(310,359,78,50),'The bay is the master shower, as clarified by James.');
assert.ok(a.passages.some(p=>p.id==='master-shower-access'));
assert.ok(room('julia-ensuite').x<room('lucy-ensuite').x&&room('julia-ensuite').y<room('lucy-ensuite').y);
// James confirmed the previous greybox bedroom-door positions, overriding the PDF.
for(const [who,northOffset] of [['elizabeth',26],['lucy',22]]) {
 const portal=a.doors.find(d=>d.id===`${who}-bedroom-door`).portal;
 assert.ok(Math.abs(portal.y-room(`${who}-bedroom`).y-northOffset)<1e-8,`${who}: preserve the previous greybox offset from the north wall.`);
 assert.ok(Math.abs(portal.height-65)<1e-8);
}
const juliaDoor=a.doors.find(d=>d.id==='julia-bedroom-door');
assert.ok(Math.abs(juliaDoor.portal.y+juliaDoor.portal.height/2-room('julia-bedroom').y-room('julia-bedroom').height/2)<1e-8,'Julia enters at the west-wall centre, as marked in browser comment 13.');
assert.equal(juliaDoor.hinge.y,juliaDoor.portal.y+juliaDoor.portal.height);
assert.equal(a.windows.length,26,'Include the two legs of the glazed library corner.');
for(const prefix of ['W.G.008-library-west','W.G.008-library-south','W.G.019','W.G.020','W.G.021','W.G.022'])assert.ok(a.windows.some(w=>w.id.startsWith(prefix)));
for(const who of ['master','elizabeth','julia','lucy'])for(const kind of ['basin','toilet','shower'])assert.ok(d.layers.fixedFixtures.some(f=>f.id===`${who}-ensuite-${kind}`));
assert.ok(d.layers.fixedFixtures.some(f=>f.id==='bathroom-shower'),'James restored the old greybox main bathroom.');
assert.ok(!d.layers.fixedFixtures.some(f=>f.id==='bathroom-bath'),'The bath on the architectural plan is outdated.');
const kitchenService=a.wallSegments.find(w=>w.id==='kitchen-service-divider').rect;
const kitchenNorthGap=a.passages.find(p=>p.id==='kitchen-service-north-gap').rect;
assert.deepEqual(kitchenService,planRect(979,1001,7,143),'The bathroom west wall continues north beyond its doorway to the plan corridor edge.');
assert.ok(Math.abs(kitchenService.y-kitchenNorthGap.y-kitchenNorthGap.height)<1e-8,'The wall starts at the end of the 120 cm north passage.');
assert.deepEqual(d.layers.collisionGeometry.structuralSolids,a.wallSegments.map(w=>w.rect));
assert.equal(new Set(a.wallSegments.map(w=>w.id)).size,a.wallSegments.length);
for(const wall of a.wallSegments)assert.ok(Math.abs(wall.rect[wall.axis==='x'?'height':'width']-WALL_THICKNESS)<1e-8,`${wall.id}: all walls use the same thickness.`);
for(const door of a.doors)assert.ok(Math.abs(Math.min(door.portal.width,door.portal.height)-WALL_THICKNESS)<1e-8,`${door.id}: door frame matches wall depth.`);
for(const window of a.windows){
 const r=window.rect;
 assert.ok(a.wallSegments.some(w=>r.x>=w.rect.x-1e-8&&r.y>=w.rect.y-1e-8&&r.x+r.width<=w.rect.x+w.rect.width+1e-8&&r.y+r.height<=w.rect.y+w.rect.height+1e-8),`${window.id}: frame lies within its wall.`);
}

console.log('Architectural source PASS: original PDF hash, one scale, labelled dimensions, master shower bay, offset en-suites, doors, windows and shared wall collision.');
