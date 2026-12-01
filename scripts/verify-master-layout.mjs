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
const bathBay=room('master-bath-bay');
assert.deepEqual(bathBay,planRect(310,359,78,50),'Keep the footprint of the marked bath bay.');
const masterBath=d.layers.fixedFixtures.find(f=>f.id==='master-ensuite-bath');
assert.equal(masterBath.kind,'bath');
assert.equal(masterBath.collides,true);
assert.deepEqual(masterBath.rect,planRect(310,376,78,33),'Keep the built-in bath across the south end of the bay.');
assert.ok(masterBath.rect.y-bathBay.y>2*d.layers.collisionGeometry.playerRadius,'The tiled approach stays clear in front of the bath.');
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
// Check the source's labelled openings and jamb relationships, not just that
// every frame fits inside a wall. The old south pair passed that weaker check.
const livingWindows=Object.fromEntries(a.windows.filter(w=>w.id.includes('-living-')).map(w=>[w.id,w.rect]));
const close=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<1e-8,message);
const nw=livingWindows['W.G.023-living-north'],ne=livingWindows['W.G.024-living-north'];
const sw=livingWindows['W.G.007-living-south'],se=livingWindows['W.G.006-living-south'];
for(const [west,east,side] of [[nw,ne,'north'],[sw,se,'south']]) {
 close(east.width/UNITS_PER_CM,217,`${side} east opening: 2170 mm on the source plan.`);
 close((east.x-west.x-west.width)/UNITS_PER_CM,67.7,`${side} separating pier: 677 mm on the source plan.`);
 const door=a.doors.find(d=>d.id===`living-${side}-exterior-door`).portal;
 close(west.x,door.x+door.width,`${side} west window meets the retained door jamb.`);
}
close(ne.x,se.x,'North and south east-window jambs align.');
close(ne.x,planPoint(518,0).x,'Retain the east window jamb traced at source x=518.');
close(nw.x+nw.width,sw.x+sw.width,'North and south west windows end at the same pier line.');
assert.ok(sw.width/UNITS_PER_CM>170&&sw.width/UNITS_PER_CM<174,'South-west window is about 172 cm, not the old 238 cm.');
assert.ok(nw.width/UNITS_PER_CM>57&&nw.width/UNITS_PER_CM<61,'North fixed pane is about 59 cm.');
// The three girls' cupboard fronts open into bedrooms. Test both the visible
// floor and structural collision so a removed drawing cannot leave a ghost wall.
const contains=(rect,p)=>p.x>rect.x&&p.x<rect.x+rect.width&&p.y>rect.y&&p.y<rect.y+rect.height;
for(const [girl,x,frontY,backId] of [
 ['elizabeth',349,440,'master-bath-south'],
 ['julia',349,706,'lucy-cupboard-south'],
 ['lucy',264,810,'julia-ensuite-south'],
]) {
 const front=planPoint(x,frontY);
 assert.ok(!a.wallSegments.some(w=>contains(w.rect,front)),`${girl}: no wall across the cupboard front.`);
 assert.ok(!d.layers.collisionGeometry.structuralSolids.some(r=>contains(r,front)),`${girl}: no invisible front collision.`);
 assert.ok(a.floorTransitions.some(f=>f.material==='carpet'&&contains(f.rect,front)),`${girl}: bedroom floor reaches the cupboard.`);
 assert.ok(a.wallSegments.some(w=>w.id===backId),`${girl}: retain the bathroom partition behind the cupboard.`);
}
assert.deepEqual(a.wallSegments.find(w=>w.id==='julia-ensuite-north').rect,planRect(267,703,42.3,7),'The bathroom wall still meets the interlocking divider.');
const wallById=id=>a.wallSegments.find(w=>w.id===id).rect;
const f03EastFlank=wallById('library-f03-east-flank');
const f03WestFlank=wallById('library-f03-west-flank');
const f03EastInfill=a.floorTransitions.find(({id})=>id==='library-f03-east-floor-infill');
assert.deepEqual(f03EastFlank,planRect(357.635,1154.4,7,18.6),
  'F03 east return keeps one wall thickness and aligns with the middle divider.');
assert.deepEqual(f03EastInfill,{id:'library-f03-east-floor-infill',material:'brick',rect:planRect(364.635,1154.4,6.365,18.6)},
  'The released space east of F03 is living-room floor rather than a projecting wall.');
const librarySouthWindow=a.windows.find(({id})=>id==='W.G.008-library-south').rect;
close(librarySouthWindow.x+librarySouthWindow.width,f03WestFlank.x,
  'The south library window must end at the F03 bookcase wall.');
for(const id of ['lucy-corridor-south','wing-east']) {
 const side=wallById(id),south=wallById('wing-south');
 close(side.y+side.height,south.y,`${id}: close the corner gap at Lucy's south wall.`);
 assert.ok(side.x>=south.x-1e-8&&side.x+side.width<=south.x+south.width+1e-8,'Both corners join the south wall.');
}
for(const id of ['library-bookcase','library-north-shelving','library-south-shelving']) {
 const shelf=d.layers.fixedFixtures.find(f=>f.id===id).rect;
 for(const edge of ['west','east']) {
  const flank=a.wallSegments.find(({rect:w})=>w.width===WALL_THICKNESS&&
   Math.abs((edge==='west'?w.x+w.width:w.x)-(edge==='west'?shelf.x:shelf.x+shelf.width))<1e-8&&
   w.y<=shelf.y+1e-8&&w.y+w.height>=shelf.y+shelf.height-1e-8);
  assert.ok(flank,`${id}: ${edge} end must be flanked by a full-depth wall.`);
  const point={x:flank.rect.x+flank.rect.width/2,y:shelf.y+shelf.height/2};
  assert.ok(d.layers.collisionGeometry.structuralSolids.some(r=>contains(r,point)),`${id}: flank must block gameplay too.`);
 }
 const frontY=id==='library-bookcase'?shelf.y-1:id==='library-north-shelving'?shelf.y+shelf.height+1:shelf.y-1;
 assert.ok(!a.wallSegments.some(w=>contains(w.rect,{x:shelf.x+shelf.width/2,y:frontY})),`${id}: leave the shelf front open.`);
}
for(const who of ['master','elizabeth','julia','lucy'])for(const kind of ['basin','toilet','shower'])assert.ok(d.layers.fixedFixtures.some(f=>f.id===`${who}-ensuite-${kind}`));
assert.ok(d.layers.fixedFixtures.some(f=>f.id==='bathroom-shower'),'James restored the old greybox main bathroom.');
assert.ok(!d.layers.fixedFixtures.some(f=>f.id==='bathroom-bath'),'The bath on the architectural plan is outdated.');
const kitchenService=a.wallSegments.find(w=>w.id==='kitchen-service-divider').rect;
const kitchenNorthGap=a.passages.find(p=>p.id==='kitchen-service-north-gap').rect;
assert.deepEqual(kitchenService,planRect(979,1001,7,143),'The bathroom west wall continues north beyond its doorway to the plan corridor edge.');
assert.ok(Math.abs(kitchenService.y-kitchenNorthGap.y-kitchenNorthGap.height)<1e-8,'The wall starts at the end of the 120 cm north passage.');
assert.deepEqual(d.layers.collisionGeometry.structuralSolids,a.wallSegments.map(w=>w.rect));
assert.equal(new Set(a.wallSegments.map(w=>w.id)).size,a.wallSegments.length);
const wallDepths = { 'dining-kitchen-divider': 16 * UNITS_PER_CM, 'dining-kitchen-north-return': 12 * UNITS_PER_CM };
for(const wall of a.wallSegments)assert.ok(Math.abs(wall.rect[wall.axis==='x'?'height':'width']-(wallDepths[wall.id]??WALL_THICKNESS))<1e-8,`${wall.id}: wall thickness must match the layout.`);
for(const door of a.doors)assert.ok(Math.abs(Math.min(door.portal.width,door.portal.height)-WALL_THICKNESS)<1e-8,`${door.id}: door frame matches wall depth.`);
for(const window of a.windows){
 const r=window.rect;
 assert.ok(a.wallSegments.some(w=>r.x>=w.rect.x-1e-8&&r.y>=w.rect.y-1e-8&&r.x+r.width<=w.rect.x+w.rect.width+1e-8&&r.y+r.height<=w.rect.y+w.rect.height+1e-8),`${window.id}: frame lies within its wall.`);
}

console.log('Architectural source PASS: original PDF hash, one scale, labelled dimensions, master bath bay, offset en-suites, doors, windows and shared wall collision.');
