import assert from 'node:assert/strict';
import { LEVEL_DATA } from '../src/level-data.js';
import { applyFurniturePlacements, furnitureLocalPoint } from '../src/furniture-placements.js';
import { BEDROOM_DESK, insideCrawlRect } from '../src/bedroom-desks.js';
import { gameHarness } from './lib/game-harness.mjs';
import { createJames, requestJamesBedroomWatch, updateJames } from '../src/james-recruitment.js';

const zones = LEVEL_DATA.layers.concealmentZones.filter(zone => zone.partialBedCrawl);
assert.deepEqual(BEDROOM_DESK, { widthCm: 76, straightCm: 54, depthCm: 70 });
assert.equal(zones.length, 2);
for (const zone of zones) {
  const bed = LEVEL_DATA.layers.furniture.find(item => item.id === zone.furnitureId);
  const desk = LEVEL_DATA.layers.furniture.find(item => item.id === `${bed.id}-desk`);
  assert.equal(desk.rect.width, 76 * .75); assert.equal(desk.rect.height, 70 * .75);
  assert.equal(desk.bedDesk.straight, 54 * .75);
  assert.equal(desk.rect.x + desk.rect.width, bed.rect.x + bed.rect.width, 'Both desks must attach at the window end.');
  assert.equal(zone.traversalRect.height, bed.rect.height + 54 * .75);
  assert.equal(zone.traversalRect.width, 76 * .75, 'Only the shaded bed end is crawlable.');
  assert.equal(zone.entries.length, 2);
  assert.equal(desk.collisionParts.length, 17);
  const transformed = applyFurniturePlacements(LEVEL_DATA, { [bed.id]: {
    x: bed.rect.x + 65, y: bed.rect.y + 150, width: bed.rect.width + 20, height: bed.rect.height + 10, rotationDegrees: 37,
  } });
  const movedBed = transformed.layers.furniture.find(item => item.id === bed.id);
  const movedDesk = transformed.layers.furniture.find(item => item.id === desk.id);
  const movedZone = transformed.layers.concealmentZones.find(item => item.id === zone.id);
  const windowEdge = furnitureLocalPoint(movedBed, {u:1,v:desk.bedDesk.direction>0?1:0});
  const attachedEdge = furnitureLocalPoint(movedDesk, {u:1,v:desk.bedDesk.direction>0?0:1});
  assert.ok(Math.hypot(windowEdge.x-attachedEdge.x,windowEdge.y-attachedEdge.y)<1e-7);
  assert.equal(movedDesk.rect.width, 76*.75, 'Resizing the bed must not resize the measured desk.');
  assert.equal(movedDesk.rect.height, 70*.75); assert.equal(movedZone.entries[0].region.rotationDegrees, 37);
  assert.deepEqual(applyFurniturePlacements(LEVEL_DATA, {}), LEVEL_DATA, 'Applying a layout cannot mutate the authored dimensions.');
}

// A live person occupying the authored anchor must not remove a patrol leg.
// James reaches a nearby clear watch position through ordinary movement.
for (const fps of [30, 60, 120]) {
  const james = createJames({ spawn: { x: 200, y: 270 } });
  const blocker = { id: 'julia', x: 200, y: 200, radius: 14 };
  requestJamesBedroomWatch(james, { postClearance: 36, speed: 125,
    waypoints: [{ position: { x: 200, y: 200 }, facing: { x: 0, y: -1 }, dwellSeconds: 2 }] });
  const context = { solids: [], bounds: { x: 0, y: 0, width: 400, height: 400 }, dynamicActors: [blocker] };
  for (let frame = 0; frame < fps * 5 && james.mode !== 'watching-bedroom-wing'; frame++) {
    const before = { x: james.x, y: james.y };
    updateJames(james, 1 / fps, context);
    assert.ok(Math.hypot(james.x - before.x, james.y - before.y) <= 125 / fps + 1e-7);
    assert.ok(Math.hypot(james.x - blocker.x, james.y - blocker.y) >= james.radius + blocker.radius);
  }
  assert.equal(james.mode, 'watching-bedroom-wing');
  assert.equal(james.bedroomWatch.waypointIndex, 0);
  assert.ok(Math.hypot(james.x - blocker.x, james.y - blocker.y) <= 38);
  assert.deepEqual(james.facing, { x: 0, y: -1 });
}

// The window-side strip is narrower than one navigation cell. Every physical
// return segment still needs to fit when the nearest usable node is farther away.
for (const zone of zones) {
  const h = await gameHarness('?scenario=stealth');
  h.run(`Object.assign(state.player,concealmentById.get('${zone.id}').entries[1].point,{velocity:{x:0,y:0}})`);
  assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  h.run(`globalThis.deskReturnRoute=findForcedReturnRoute({start:state.player,returnData:restrictedRegions[0].forcedReturn,
    isWalkable:p=>canStandAt(p.x,p.y,state.player.radius),canTraverse:canTraverseReturnRoute})`);
  assert.ok(h.run('deskReturnRoute?.length>0'), 'The narrow window-side passage must have a real return route.');
  assert.equal(h.run(`deskReturnRoute.every((point,index)=>canTraverseReturnRoute(index?deskReturnRoute[index-1]:state.player,point))`), true);
}

for (const fps of [30, 60, 120]) for (const zoneData of zones) for (const side of [0, 1]) {
  const h = await gameHarness('?scenario=stealth');
  // Keep the cast present. This test starts a physical hide before Pa has
  // recruited James, then places the real watcher on a clear sightline below.
  h.run(`{
    const zone=concealmentById.get('${zoneData.id}');
    Object.assign(state.player,zone.entries[${side}].point,{action:null,velocity:{x:0,y:0}});
    const item=state.looseItems.find(item=>item.id===state.bedroomStealth.config.item.id);
    item.state='loose';claimItem(state.player,item,'player');
  }`);
  assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  const before = h.json('({x:state.player.x,y:state.player.y})');
  h.key('c'); h.advance(.2, fps); h.keyUp('c');
  assert.equal(h.run('state.player.crawlSpaceId'), zoneData.id);
  assert.deepEqual(h.json('({x:state.player.x,y:state.player.y})'), before, 'C must never teleport into the new crawlspace.');
  assert.equal(h.run(`insideCrawlRect(state.player,concealmentById.get('${zoneData.id}').traversalRect,state.player.radius)`), false,
    'Crouching outside the entrance is not hiding.');
  const enterKey = side ? 'a' : 'd';
  h.key(enterKey); h.advance(.65, fps); h.keyUp(enterKey);
  assert.equal(h.run(`insideCrawlRect(state.player,concealmentById.get('${zoneData.id}').traversalRect,state.player.radius)`), true);
  assert.equal(h.run('state.player.crawlSpaceId'), zoneData.id);
  assert.equal(h.run('state.player.carryingId'), h.run('state.bedroomStealth.config.item.id'));
  // Enter the connected shaded strip beneath the bed, then try to cross the
  // unshaded divider. The collision centre must stop a full radius short.
  const direction = h.run(`furnitureById.get('${zoneData.furnitureId}-desk').bedDesk.direction`);
  h.key(direction > 0 ? 'w' : 's'); h.advance(1, fps); h.keyUp(direction > 0 ? 'w' : 's');
  const bed = h.json(`furnitureById.get('${zoneData.furnitureId}').rect`);
  assert.ok(h.run('state.player.y') >= bed.y && h.run('state.player.y') <= bed.y+bed.height);
  h.key('a'); h.advance(1, fps); h.keyUp('a');
  assert.ok(h.run('state.player.x') >= zoneData.traversalRect.x + h.run('state.player.radius') - 1e-7,
    'Broichan cannot cross into the closed bed section.');
  assert.equal(h.run('state.player.crawlSpaceId'), zoneData.id);
  assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  // Return to the desk's straight section, press toward the rounded front:
  // the entire dog must stop before the 54 cm line.
  const y = before.y;
  h.run(`state.player.y=${y};state.player.velocity={x:0,y:0}`);
  h.key(direction > 0 ? 's' : 'w'); h.advance(1, fps); h.keyUp(direction > 0 ? 's' : 'w');
  assert.equal(h.run(`insideCrawlRect(state.player,concealmentById.get('${zoneData.id}').traversalRect,state.player.radius)`), true,
    'The rounded cap stays blocked while crawling.');
  h.run(`state.player.y=${y};state.player.velocity={x:0,y:0}`);
  h.key(enterKey); h.advance(2, fps); h.keyUp(enterKey);
  assert.equal(h.run('state.player.crawlSpaceId'), null, 'Both entrances must also work as physical exits.');
  assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  assert.equal(h.run('state.player.carryingId'), h.run('state.bedroomStealth.config.item.id'));
}

// The applied editor transform must work through real C/WASD as well.
for (const fps of [30,60,120]) {
  const h=await gameHarness('?scenario=stealth');
  h.run("applyFurnitureLayout({...placementStore.applied,'elizabeth-bunk':{x:220,y:750,rotationDegrees:37}})");
  h.run("Object.assign(state.player,concealmentById.get('elizabeth-bunk-under').entries[0].point,{velocity:{x:0,y:0}})");
  const p=h.json('({x:state.player.x,y:state.player.y})');
  h.key('c');h.advance(.2,fps);h.keyUp('c');
  assert.deepEqual(h.json('({x:state.player.x,y:state.player.y})'),p);
  h.key('d');h.key('s');h.advance(.75,fps);h.keyUp('d');h.keyUp('s');
  assert.equal(h.run("insideCrawlRect(state.player,concealmentById.get('elizabeth-bunk-under').traversalRect,state.player.radius)"),true);
  h.key('a');h.key('w');h.advance(1.25,fps);h.keyUp('a');h.keyUp('w');
  assert.equal(h.run('state.player.crawlSpaceId'),null);
  h.run("Object.assign(state.player,concealmentById.get('elizabeth-bunk-under').entries[0].point,{velocity:{x:0,y:0}})");
  h.key('c');h.advance(.2,fps);h.keyUp('c');h.key('r', { shiftKey: true });h.keyUp('r');
  assert.equal(h.run('state.player.crawlSpaceId'),null,'Restart clears the active crawlspace.');
  assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true);
}

// Exact live sightline: furniture occlusion is deliberately removed only from
// the test ray, so removing the hide predicate would expose the dog to James.
{
  const h = await gameHarness('?stage=hoover');
  h.run(`{
    const zone=concealmentById.get('elizabeth-bunk-under');
    Object.assign(state.player,{x:zone.traversalRect.x+28,y:800,crawlSpaceId:zone.id,velocity:{x:0,y:0}});
    Object.assign(state.james,{x:state.player.x-80,y:state.player.y,mode:'watching-bedroom-wing',facing:{x:1,y:0},onSofaPhone:false,lyingAmount:0});
    Object.assign(state.james.bedroomWatch,{started:true,lastSeen:null});
    solids=solids.filter(solid=>!zone.ignoredSolidIds.includes(solid.id));
  }`);
  assert.equal(h.run("insideCrawlRect(state.player,concealmentById.get('elizabeth-bunk-under').traversalRect,state.player.radius)"), true);
  h.run('checkRestrictedDetection()'); assert.equal(h.run('state.player.forcedReturn'), null);
  h.run('state.player.crawlSpaceId=null;checkRestrictedDetection()');
  assert.ok(h.run('state.player.forcedReturn'), 'The same position must be detected without concealment.');
}
console.log('Bedroom desks PASS: measured 76/70/54 cm geometry, window-end attachment, both entrances/exits without teleport, connected partial-bed hiding, closed front/divider collision, carried ownership, applied transforms and James sight at 30/60/120 fps.');
