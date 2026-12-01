import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { uncoveredPlayerPoints, clipCrawlCover } from '../src/concealment-sight.js';
import { broichanCrawlSightPoints } from '../src/broichan-renderer.js';

// Coverage follows actual body direction, including the tail. Rotating both
// the furniture and dog must produce the same result at the same depth.
for (const degrees of [0, 37, 90, 180]) {
  const angle = degrees * Math.PI / 180;
  const rotate = p => ({ x: 100 + Math.cos(angle)*(p.x-100) - Math.sin(angle)*(p.y-100),
    y: 100 + Math.sin(angle)*(p.x-100) + Math.cos(angle)*(p.y-100) });
  const zone = { hidesFromWatchers: true, traversalRect: { x: 40, y: 60, width: 120, height: 80, rotationDegrees: degrees } };
  const player = { ...rotate({x:100,y:70}), radius:12, facing:{x:-Math.sin(angle),y:Math.cos(angle)},crawlSpaceId:'bed',velocity:{x:0,y:0} };
  assert.ok(uncoveredPlayerPoints(player,zone).length > 0, 'A rear at the entrance is exposed.');
  Object.assign(player,rotate({x:100,y:100}));
  assert.equal(uncoveredPlayerPoints(player,zone).length,0,'Advancing the whole dog under cover hides him.');
  Object.assign(player,rotate({x:100,y:130}));
  assert.ok(uncoveredPlayerPoints(player,zone).length > 0,'A muzzle protruding from the far edge is exposed too.');
}
assert.ok(broichanCrawlSightPoints({x:0,y:0,radius:12,facing:{x:1,y:0},crawlSpaceId:'bed'}).some(p=>p.x <= -25), 'The real long tail must participate.');
const clips=[];
const context=new Proxy({clip:rule=>clips.push(rule)},{get:(obj,key)=>obj[key]??(()=>{})});
clipCrawlCover(context,{x:0,y:0,width:10,height:20,rotationDegrees:37});
clipCrawlCover(context,{x:0,y:0,width:10,height:20,rotationDegrees:37},true);
assert.deepEqual(clips,['nonzero','evenodd'],'Covered and exposed drawings use complementary clips.');

for (const fps of [30,60,120]) {
  const game=await gameHarness('?scenario=stealth');
  game.advance(.1,fps);game.key('b');game.advance(1.4,fps);game.keyUp('b');
  game.until("state.status==='playing'", 13, fps);
  game.until("state.james.mode==='household-task'",60,fps);
  game.run(`{
    for(const girl of state.girls.girls) Object.assign(girl,{mode:'reacting',reactionRemaining:100,seat:null});
    const zone=concealmentById.get('lucy-daybed-under');
    Object.assign(state.player,{x:zone.entryPoint.x,y:zone.entryRegion.y+10,action:null,velocity:{x:0,y:0}});
    const item=state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id);item.position={x:state.player.x,y:state.player.y};maybePickUp();
  }`);
  game.key('c');game.advance(.2,fps);game.keyUp('c');
  assert.ok(game.run('bedroomSightPoints().length')>0);
  game.key('s');game.until("state.player.y>=furnitureById.get('lucy-daybed').rect.y+6",1,fps);game.keyUp('s');
  game.run(`{const lucy=state.girls.girls.find(g=>g.id==='lucy');Object.assign(lucy,{x:270,y:1390,facing:{x:1,y:0}});updateBedroomGirlCalls(0);Object.assign(lucy,{x:270,y:1316});}`);
  assert.equal(game.run('state.bedroomStealth.girlCalls'),1,'A girl can see and report the same exposed rear.');
  game.run(`Object.assign(state.james,{x:270,y:1390,facing:{x:1,y:0},mode:'household-task',route:[]});
    Object.assign(state.james.bedroomWatch,{waypointIndex:0,dwellRemaining:30,lastSeen:null,report:null});`);
  assert.equal(game.run(`Boolean(detectionAt(state.player,restrictedRegions[0],[{id:'james',regionId:restrictedRegions[0].id,sight:state.bedroomStealth.config.watch.sight}],
    {james:{position:state.james,facing:state.james.facing}},solids))`),false,'The bed blocks the old centre-only ray.');
  // Turning and a thin wall still defeat the exposed-rear sightline.
  game.run('state.james.facing={x:-1,y:0};checkRestrictedDetection()');
  assert.equal(game.run('state.player.forcedReturn'),null);
  game.run(`state.james.facing={x:1,y:0};solids.push({id:'qa-rear-screen',type:'rect',x:298,y:1380,width:2,height:45});checkRestrictedDetection()`);
  assert.equal(game.run('state.player.forcedReturn'),null);
  game.run(`solids.splice(solids.findIndex(s=>s.id==='qa-rear-screen'),1);
    solids.push({id:'qa-return-block',type:'rect',x:80,y:1480,width:90,height:14});checkRestrictedDetection()`);
  assert.ok(game.run('state.player.forcedReturn'),'The actual exposed rear must cause a catch even though the centre is occluded.');
  assert.equal(game.run('state.player.crawlSpaceId'),'lucy-daybed-under','The dog must retain his passage until physically out.');
  assert.equal(game.run('state.player.carryingId'),null);
  assert.equal(game.run('state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id).ownerId'),null);
  const dropped=game.json('state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id).position');
  let crawledOut=false;
  for(let frame=0;frame<fps*7;frame++) {
    const before=game.json('({x:state.player.x,y:state.player.y})');
    game.advance(1/fps,fps);
    assert.ok(game.run(`Math.hypot(state.player.x-${before.x},state.player.y-${before.y})`)<=355/fps+1e-5);
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true,'Caught crawling must remain valid against real geometry and actors.');
    crawledOut ||= game.run('state.player.crawlSpaceId===null');
    assert.deepEqual(game.json('state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id).position'),dropped);
  }
  assert.ok(game.run('state.player.forcedReturn'),'The corridor barrier must physically delay his return.');
  game.run("solids.splice(solids.findIndex(s=>s.id==='qa-return-block'),1)");
  for(let frame=0;frame<fps*30&&game.run('Boolean(state.player.forcedReturn)');frame++) {
    const before=game.json('({x:state.player.x,y:state.player.y})');game.advance(1/fps,fps);
    assert.ok(game.run(`Math.hypot(state.player.x-${before.x},state.player.y-${before.y})`)<=355/fps+1e-5);
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true);
    crawledOut ||= game.run('state.player.crawlSpaceId===null');
  }
  assert.equal(crawledOut,true,'He crawls out through a real opening before running.');
  assert.equal(game.run('state.player.forcedReturn'),null);
  assert.equal(game.run('state.player.crawlSpaceId'),null);
  assert.equal(game.run('state.bedroomStealth.returns'),1);
  assert.equal(game.run('state.james.speech'),"that's a good dog");
}
console.log('Exposed rear PASS: body/tail coverage, rotated beds, complementary rendering, centre-occluded rear sight, facing/walls, caught crawl exit, dropped ownership and blocked physical returns at 30/60/120 fps.');
