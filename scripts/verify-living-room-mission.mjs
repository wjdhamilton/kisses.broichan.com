import assert from 'node:assert/strict';
import { REVEAL_TIME, FART_EMIT_TIME, actionPose, startAction } from '../src/broichan-actions.js';
import { broichanAnchors } from '../src/broichan-renderer.js';
import { canJamesSeeReveal } from '../src/james-recruitment.js';
import { entityCollider, circleTouchesSolid } from '../src/collision-geometry.js';
import { furnitureOrigin } from '../src/furniture-placements.js';
import { createLivingRoomFurniture, restoreLivingRoomFurniture, LIVING_ROOM_FURNITURE_IDS } from '../src/living-room-furniture.js';
import { createLivingRoomMission, requestLivingRoomHint, updateLivingRoomMission } from '../src/living-room-mission.js';
import { gameHarness } from './lib/game-harness.mjs';

const copy = value => JSON.parse(JSON.stringify(value));
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-7,
  `${message}: ${actual} != ${expected}`);
assert.deepEqual(LIVING_ROOM_FURNITURE_IDS, [
  'living-ottoman', 'living-nesting-table-large', 'living-nesting-table-small',
  'living-floral-chair-b', 'living-black-recliner', 'living-floral-chair-a',
], 'The opening aftermath includes F35, F29 and F34 as well as the original three pieces.');

// The mission tracks the visible opening aftermath. New wandering mess and
// the hidden shoe still belong to the whole-house objective, not this stage.
{
  const items = [
    { id: 'opening', required: true, state: 'loose', position: { x: 20, y: 20 } },
    { id: 'hidden', required: true, state: 'hidden', position: { x: 30, y: 30 } },
    { id: 'elsewhere', required: true, state: 'loose', position: { x: 200, y: 20 } },
  ];
  const mission = createLivingRoomMission({ items, room: { x: 0, y: 0, width: 100, height: 100 } });
  const jobs = [{ id: 'furniture', restored: false }];
  const james = { x: 30, y: 30, recruited: false, mode: 'lounging' };
  const context = { items, jobs, james, player: { x: 40, y: 40 } };
  assert.deepEqual(mission.itemIds, ['opening']);
  updateLivingRoomMission(mission, 0, context);
  assert.match(mission.hint, /cats.*fox-demon/);
  assert.doesNotMatch(mission.hint, /press B|bum-tache/i);
  updateLivingRoomMission(mission, 15, context);
  assert.equal(mission.phase, 'rug', 'Clearing the rug is the first task, even when James is nearby.');
  requestLivingRoomHint(mission); updateLivingRoomMission(mission, 0, context);
  assert.match(mission.hint, /pick it up/);
  items[0].state = 'stored';
  updateLivingRoomMission(mission, 15, context);
  assert.equal(mission.phase, 'notice');
  assert.match(mission.hint, /attention/);
  context.player = { x: 1000, y: 1000 };
  updateLivingRoomMission(mission, 90, context);
  assert.equal(mission.attentionSeconds, 15, 'Time far from James cannot consume the discovery period.');
  assert.doesNotMatch(mission.hint, /press B|bum-tache/i);
  context.player = { x: 40, y: 40 };
  updateLivingRoomMission(mission, 16, context);
  assert.match(mission.hint, /glorious/);
  assert.doesNotMatch(mission.hint, /press B|bum-tache/i, 'Elapsed time alone must not reveal the exact answer.');
  requestLivingRoomHint(mission); updateLivingRoomMission(mission, 0, context);
  assert.doesNotMatch(mission.hint, /press B/i, 'One requested hint is still a clue.');
  requestLivingRoomHint(mission); updateLivingRoomMission(mission, 0, context);
  assert.match(mission.hint, /press B.*Stay still/i, 'The second voluntary hint gives actionable controls.');
  Object.assign(james, { recruited: true, mode: 'distracted' });
  updateLivingRoomMission(mission, 0, context);
  assert.equal(mission.phase, 'phone');
  assert.equal(mission.hintLevel, 0, 'Discovering recruitment resets the next phase to its subtle clue.');
  assert.match(mission.hint, /phone.*attention/);
  assert.doesNotMatch(mission.hint, /press B/i);
  items.push({ id: 'later', required: true, state: 'loose', position: { x: 50, y: 50 } });
  jobs[0].restored = true; items[0].state = 'stored';
  updateLivingRoomMission(mission, 0, context);
  assert.equal(mission.complete, true, 'Earlier valid progress completes the mission even during a distraction.');
  requestLivingRoomHint(mission); updateLivingRoomMission(mission, 1, context);
  assert.equal(mission.hintLevel, 0);
  assert.match(mission.hint, /Furniture righted/);
}
console.log('Living-room guidance PASS: story before controls, nearby discovery time, optional graduated hints, phone reminder and completion from real opening work.');

// Module safety uses the actual accepted geometry, independent of live actors.
const source = await gameHarness('?scenario=living-room');
const accepted = source.json('activeLevel');
const homeFurniture = source.json('state.furnitureRestoration.runtimeFurniture.map(item=>state.furnitureRestoration.jobs.find(job=>job.id===item.id)?.homeEntity??item)');
const solidHomes = source.json('makeSolids()').filter(solid => !LIVING_ROOM_FURNITURE_IDS.includes(solid.id));
const floors = source.json('walkableFloorRegions');
const floorClear = (x, y, radius) => floors.some(r => x >= r.x + radius && x <= r.x + r.width - radius
  && y >= r.y + radius && y <= r.y + r.height - radius);
const baseline = copy(homeFurniture);
const makeSet = () => createLivingRoomFurniture({ furniture: homeFurniture, solids: solidHomes, isFloorClear: floorClear });
{
  const set = makeSet();
  assert.deepEqual(set.jobs.map(job => job.id), LIVING_ROOM_FURNITURE_IDS);
  assert.deepEqual(homeFurniture, baseline, 'Creating aftermath must not mutate the accepted homes.');
  for (const job of set.jobs) {
    assert.ok(job.position && !job.needsApproach, `${job.id} needs a collision-clear practical work point.`);
    if (job.id === 'living-black-recliner') {
      assert.deepEqual(entityCollider(job.messEntity), entityCollider(job.homeEntity),
        'F29 has a visible overturned underside but remains in place where neighbouring furniture leaves no safe displacement.');
    } else {
      assert.notDeepEqual(entityCollider(job.messEntity), entityCollider(job.homeEntity),
        `${job.id} must actually be displaced in the accepted layout.`);
    }
    assert.ok(floorClear(job.position.x, job.position.y, 17));
    assert.ok(!set.runtimeFurniture.filter(item => item.collides).some(item =>
      circleTouchesSolid(job.position.x, job.position.y, 17, entityCollider(item))));
  }
  for (const id of LIVING_ROOM_FURNITURE_IDS) {
    const isolated = makeSet(), job = isolated.jobs.find(candidate => candidate.id === id);
    const home = entityCollider(job.homeEntity);
    const centre = home.type === 'circle' ? { x: home.x, y: home.y }
      : { x: home.x + home.width / 2, y: home.y + home.height / 2 };
    const actor = { id: 'obstruction', ...centre, radius: 12 };
    const before = copy(isolated);
    assert.equal(restoreLivingRoomFurniture(isolated, job, { actors: [actor], solids: solidHomes, isFloorClear: floorClear }), false);
    assert.deepEqual(isolated, before, 'A blocked restoration must not partially change furniture or completion.');
    assert.deepEqual(actor, { id: 'obstruction', ...centre, radius: 12 }, 'Restoration cannot push or teleport an actor.');
    const item = { id: 'loose-prop', position: centre, radius: 8, state: 'loose' };
    assert.equal(restoreLivingRoomFurniture(isolated, job, { items: [item], solids: solidHomes, isFloorClear: floorClear }), false,
      'A loose prop in the moving footprint must be cleared first.');
    assert.deepEqual(isolated, before);
    assert.equal(restoreLivingRoomFurniture(isolated, job, { actors: [{ id: 'james', ...job.position, radius: 17 }],
      solids: solidHomes, isFloorClear: floorClear }), true, 'The planned work position leaves the entire move clear.');
    assert.deepEqual(isolated.runtimeFurniture.find(item => item.id === id), job.homeEntity,
      'A restored piece exactly matches its applied-layout home including rotation, size and collision.');
    assert.equal(restoreLivingRoomFurniture(isolated, job), false, 'A finished job cannot award progress twice.');
  }
  const changing = makeSet(), recliner = changing.jobs.find(job => job.id === 'living-black-recliner');
  const oldWorkPoint = copy(recliner.position);
  for (const job of changing.jobs.filter(job => job !== recliner)) {
    assert.equal(restoreLivingRoomFurniture(changing, job, { solids: solidHomes, isFloorClear: floorClear }), true);
  }
  assert.notDeepEqual(recliner.position, oldWorkPoint,
    'Righting neighbouring pieces must move F29 to a newly clear work point.');
  assert.equal(recliner.needsApproach, false);
}
console.log('Living-room furniture PASS: accepted homes untouched, visible physical displacement, reachable work points, atomic actor/item blocking and exact one-time restoration.');

function installPositionHelpers(game) {
  game.run(`function faceJamesForMission() {
    clearMovementKeys(); state.player.action=null; state.player.velocity={x:0,y:0};
    const gaze=state.james.mode==='lounging'
      ? {x:-state.james.facing.x,y:-state.james.facing.y} : state.james.facing;
    for(const distance of [96,88,80,72,64,56]) for(let i=0;i<48;i++) {
      const angle=Math.atan2(gaze.y,gaze.x)+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/48;
      const x=state.james.x+Math.cos(angle)*distance,y=state.james.y+Math.sin(angle)*distance;
      if(!canStandAt(x,y,state.player.radius))continue;
      Object.assign(state.player,{x,y,facing:{x:-Math.cos(angle),y:-Math.sin(angle)}});return;
    }
    throw new Error('No safe audience point near James');
  }
  function parkForMission(away=false) {
    clearMovementKeys(); state.player.action=null; state.player.velocity={x:0,y:0};
    const start=activeLevel.qaSpawns[away?'kitchen':'living'];
    for(let radius=0;radius<200;radius+=20)for(let i=0;i<16;i++){
      const point={x:start.x+Math.cos(i*Math.PI/8)*radius,y:start.y+Math.sin(i*Math.PI/8)*radius};
      if(!canStandAt(point.x,point.y,state.player.radius))continue;
      if(state.furnitureRestoration.jobs.some(job=>Math.hypot(point.x-job.position.x,point.y-job.position.y)<80))continue;
      Object.assign(state.player,point);return;
    }
    throw new Error('No clear parking point');
  }
  function storeMissionItem(id) {
    const item=state.looseItems.find(candidate=>candidate.id===id);
    if(item.state==='stored')return;
    if(item.ownerId==='james')releaseItem(state.james,item,'james',item.position);
    if(state.player.carryingId){const carried=state.looseItems.find(candidate=>candidate.id===state.player.carryingId);releaseItem(state.player,carried,'player',carried.position);}
    if(!claimItem(state.player,item,'player'))throw new Error('Mission item claim failed');
    const storage=layers.storageDestinations.find(candidate=>candidate.id===item.correctStorageId);
    for(const distance of [25,18,30,35,40])for(let i=0;i<32;i++){
      const angle=i*Math.PI/16;
      const point={x:storage.position.x+Math.cos(angle)*distance,y:storage.position.y+Math.sin(angle)*distance};
      if(!canStandAt(point.x,point.y,state.player.radius))continue;
      Object.assign(state.player,point,{facing:{x:-Math.cos(angle),y:-Math.sin(angle)},action:null,velocity:{x:0,y:0}});
      maybeStore();if(item.state==='stored')return;
    }
    throw new Error('No usable storage approach for '+id);
  }`);
}
function reveal(game, fps = 60) {
  game.run('faceJamesForMission()');
  game.key('b'); game.advance(REVEAL_TIME + 0.05, fps); game.keyUp('b');
}
function revealFromClearFloor(game) {
  // The girls remain active while Broichan waits away from James. Finish any
  // genuine timed cuddle before placing the audience fixture for the real B.
  if (game.run('Boolean(state.girls.cuddledBy)')) game.until('!state.girls.cuddledBy', 6);
  const scene = game.json('({james:state.james,player:state.player,solids,time:state.animationTime})');
  const candidates = game.json(`(() => {
    const points=[];
    for(const distance of [96,88,80,72,64,56])for(let i=0;i<48;i++) {
      const angle=Math.atan2(state.james.facing.y,state.james.facing.x)+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/48;
      const point={x:state.james.x+Math.cos(angle)*distance,y:state.james.y+Math.sin(angle)*distance,
        facing:{x:-Math.cos(angle),y:-Math.sin(angle)}};
      if(canStandAt(point.x,point.y,state.player.radius)
        && state.girls.girls.every(girl=>Math.hypot(point.x-girl.x,point.y-girl.y)>65))points.push(point);
    }return points;
  })()`);
  const audience = candidates.find(point => {
    const player = { ...scene.player, ...point, action: null };
    const action = startAction('bumtache', player); action.elapsed = REVEAL_TIME;
    const anchors = broichanAnchors(player, actionPose(action), scene.time);
    return canJamesSeeReveal(scene.james, { player, origin: anchors.bum,
      direction: anchors.bumDirection, solids: scene.solids });
  });
  assert.ok(audience, 'The actual repaired geometry must leave a clear, visible audience point.');
  game.run(`Object.assign(state.player,${JSON.stringify(audience)},{action:null,velocity:{x:0,y:0}})`);
  game.key('b'); game.advance(REVEAL_TIME + 0.05); game.keyUp('b');
}
function audit(game, seconds, fps = 60) {
  const result = game.json(`(() => {
    for(let frame=0;frame<${Math.ceil(seconds * fps)};frame++) {
      update(${seconds / Math.ceil(seconds * fps)});
      const james=state.james;
      if(james.lyingAmount===0&&
          (hitsSolid(james.x,james.y,james.radius)||!hasFloorAt(james.x,james.y,12)))
        return {error:'James intersected solid',mode:james.mode,x:james.x,y:james.y};
      if(state.status!=='playing')return {error:'Premature game ending',status:state.status};
      for(const item of state.looseItems.filter(item=>item.state==='carried')){
        const owners=[state.player,state.james,state.family.pa].filter(actor=>actor?.id===item.ownerId&&actor.carryingId===item.id);
        if(owners.length!==1)return {error:'Ambiguous ownership',item:item.id};
      }
    }
    return null;
  })()`);
  assert.equal(result, null, JSON.stringify(result));
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=living-room');
  installPositionHelpers(game);
  assert.deepEqual(game.json('activeLevel'), accepted, 'The QA setup preserves the complete applied geometry document.');
  assert.equal(game.run('state.cats.cats.length'), 3);
  assert.equal(game.run('state.girls.girls.length'), 3);
  assert.ok(game.run('Boolean(state.family&&state.lorna&&state.james)'));
  assert.equal(game.run('state.originalItemCount'), 18);
  assert.equal(game.run('remainingObjectives()'), 25);
  assert.equal(game.run('state.debugTimerFrozen'), true);
  assert.equal(game.element('#mission-strip').hidden, false);
  assert.equal(game.element('#controls-panel').hidden, true);
  game.advance(0.5, fps);
  assert.equal(game.run('state.james.recruited'), false, 'Standing nearby never silently recruits James.');
  const frozen = game.json('({mission:state.livingRoomMission,family:state.family,james:state.james})');
  game.run('controlsPanel.hidden=false'); game.advance(12, fps);
  assert.deepEqual(game.json('({mission:state.livingRoomMission,family:state.family,james:state.james})'), frozen,
    'Controls pause discovery hints and work together.');
  game.run('controlsPanel.hidden=true; faceJamesForMission()');
  game.key('b'); game.advance(REVEAL_TIME - 0.025, fps);
  assert.equal(game.run('state.james.recruited'), false, 'A key press without its reveal is insufficient.');
  game.advance(0.075, fps); game.keyUp('b');
  assert.equal(game.run('state.james.recruited'), false, 'A visible early reveal gets a refusal while the rug is messy.');
  assert.match(game.run('state.james.speech'), /rug.*mess/);
  game.run('for(const id of state.livingRoomMission.itemIds)storeMissionItem(id)');
  reveal(game, fps);
  assert.equal(game.run('state.james.recruited'), true);
  game.run('parkForMission(); state.james.config.random=()=>0');
  for(let seconds=0;seconds<45&&game.run('state.james.mode')!=='distracted';seconds++) audit(game,1,fps);
  assert.equal(game.run('state.james.mode'), 'distracted',
    'The first restoration reliably introduces the phone recovery: '
    + game.run('JSON.stringify({james:state.james,player:state.player,actors:floorActors().map(actor=>({id:actor.id,x:actor.x,y:actor.y,mode:actor.mode}))})'));
  assert.equal(game.run('state.james.restoredFurnitureCount'), 1);
  assert.equal(game.run('furnitureRemaining()'), 5);
  assert.equal(game.run('state.livingRoomMission.phase'), 'phone');
  assert.equal(game.run('state.player.carryingId'), null, 'Furniture work never borrows Broichan’s inventory.');
  const stayed = game.run('state.james.restoredFurnitureCount'); audit(game, 3, fps);
  assert.equal(game.run('state.james.restoredFurnitureCount'), stayed, 'Phone distraction does not recover by timeout.');
  // The opening props are already stored; a second reveal recovers his phone.
  reveal(game, fps);
  assert.equal(game.run('state.james.recoveryCount'), 1);
  game.run('parkForMission()');
  for(let seconds=0;seconds<145&&game.run('furnitureRemaining()')>0;seconds++) audit(game,1,fps);
  assert.equal(game.run('furnitureRemaining()'), 0, 'A real B recovery lets James finish the furniture through shared navigation: '
    + game.run(`JSON.stringify({james:state.james,jobs:state.furnitureRestoration.jobs,actors:floorActors().map(a=>({id:a.id,x:a.x,y:a.y,radius:a.radius,mode:a.mode})),items:state.looseItems,
      probe:['none','actors','items'].map(kind=>{const set=JSON.parse(JSON.stringify(state.furnitureRestoration));return [kind,restoreLivingRoomFurniture(set,set.jobs.find(job=>!job.restored),{solids,isFloorClear:hasFloorAt,actors:kind==='actors'?floorActors():[],items:kind==='items'?state.looseItems:[]})]})})`));
  assert.equal(game.run('state.james.restoredFurnitureCount'), 6);
  assert.ok(game.run('state.cats.cats.every(cat => cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-nesting-table-small"))'),
    'The repaired nesting table returns to the live cats’ shared preferred pool.');
  assert.ok(game.run('state.cats.cats.every(cat => cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-grey-sofa"))'),
    'James’s sofa returns to the shared preferred pool once the room is righted.');
  assert.equal(game.run('state.james.distractionCount'), 1, 'The first phone event is forced only once.');
  assert.equal(game.run('state.james.workDistractionCount'), 1,
    'A forced QA interruption spends the same budget, so even constant bad rolls cannot repeat it.');
  // Put Columbo on the restored sofa through its actual furniture spot.
  // James must clear it himself, without a Lucy call or item fallback.
  assert.equal(game.run(`(() => {
    const cat=state.cats.cats.find(cat=>cat.id==='ginger-cat');
    const index=cat.furnitureRestSpots.findIndex(spot=>spot.furnitureId==='living-grey-sofa');
    if(index<0)return false;
    cat.activeFurnitureSpotIndex=index;cat.activeAccessIndex=0;
    Object.assign(cat,cat.furnitureRestSpots[index].accessPoints[0],
      {surface:'furniture',furnitureContext:'rest',mode:'resting',activityTimer:1000,
        route:[],routeTarget:null,reservedByLucy:false,callAttention:false});
    return true;
  })()`), true);
  const completedItems = game.run('state.james.completedCount');
  for(let seconds=0;seconds<30&&!game.run('state.james.sofaRest.complete');seconds++) audit(game,1,fps);
  assert.equal(game.run('state.james.sofaRest.complete'), true, 'After real repairs James must physically climb back on the sofa.');
  assert.equal(game.run('state.james.onSofaPhone'), true);
  assert.equal(game.run('state.james.mode'), 'distracted');
  assert.equal(game.run('state.james.lyingAmount'), 1);
  assert.equal(game.run('state.cats.cats.find(cat=>cat.id==="ginger-cat").shooCount'), 1,
    'James must shoo the perched cat before taking his seat.');
  assert.equal(game.run('state.cats.cats.every(cat=>activeCatFurnitureSpot(cat)?.furnitureId!=="living-grey-sofa")'), true);
  assert.equal(game.run('state.james.completedCount'), completedItems, 'Furniture completion stops further loose-item work.');
  const phonePose = game.json('({x:state.james.x,y:state.james.y,facing:state.james.facing})');
  reveal(game,fps); game.run('parkForMission()'); audit(game,5,fps);
  assert.equal(game.run('state.james.sofaRest.complete'), true, 'A later B cannot restart item work after completed repairs.');
  assert.deepEqual(game.json('({x:state.james.x,y:state.james.y,facing:state.james.facing})'), phonePose,
    'Seated phone James keeps his pose instead of tracking Broichan.');
  assert.equal(game.run('state.james.completedCount'), completedItems);
  assert.equal(game.run('state.cats.cats.every(cat=>activeCatFurnitureSpot(cat)?.furnitureId!=="living-grey-sofa")'), true,
    'Cats cannot immediately reclaim James’s occupied sofa.');
  assert.equal(game.run('state.james.milestones.resumedUsefulHelp'), true);
  for(const job of game.json('state.furnitureRestoration.jobs')) {
    assert.deepEqual(game.json(`furnitureById.get(${JSON.stringify(job.id)})`), job.homeEntity);
  }
  assert.deepEqual(game.json('activeLevel'), accepted);
  // Broichan finishes the actual initial loose props through exclusive claims
  // and the normal storage operation while the other household actors remain.
  game.run(`for(const id of state.livingRoomMission.itemIds)storeMissionItem(id);
  updateMission(0); updateHud();`);
  assert.equal(game.run('state.livingRoomMission.complete'), true);
  assert.equal(game.run('state.status'), 'playing', 'Stage completion never skips the rest of the house.');
  assert.equal(game.run('houseIsTidy()'), false, 'Library, household items and hoovering still matter after this stage.');
  assert.equal(game.element('#mission-hint-button').hidden, true);
  game.key('r', { shiftKey: true });
  assert.equal(game.run('furnitureRemaining()'), 6);
  assert.equal(game.run('state.livingRoomMission.hintLevel'), 0);
  assert.equal(game.run('state.livingRoomMission.elapsed'), 0);
  assert.equal(game.run('state.james.recruited'), false);
  assert.deepEqual(game.json('activeLevel'), accepted, 'Restart resets damage without moving the accepted layout.');
}
console.log('Living-room runtime PASS: all-cast QA, real reveal timing, forced first phone and B recovery, collision-safe autonomous furniture work, inventory ownership, stage completion and reset at 30/60/120 fps.');

// Ordinary play starts with a brief physical James scene before Broichan has
// control. Its sofa is an opening beat, not a seventh player furniture job.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('');
  assert.equal(game.run('state.status'), 'opening');
  assert.equal(game.run('state.james.mode'), 'opening');
  assert.equal(game.run('state.james.recruited'), false);
  assert.equal(game.run('state.furnitureRestoration.openingSofaJob.restored'), false);
  assert.equal(game.run('furnitureRemaining()'), 6);
  assert.equal(game.run('remainingObjectives()'), 27);
  const initialTolerance = game.run('state.tolerance');
  const initialPlayer = game.json('({x:state.player.x,y:state.player.y})');
  game.key('b'); game.key('w');
  game.advance(0.3, fps);
  assert.equal(game.run('state.james.recruited'), false, 'A pre-play B key cannot skip James’s scene.');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), initialPlayer,
    'Broichan remains still while James enters.');
  game.until('state.james.speech === "What a mess!"', 7, fps);
  assert.equal(game.run('state.james.opening.phase'), 'remark');
  assert.equal(game.run('state.tolerance'), initialTolerance);
  game.until('state.status === "playing"', 18, fps);
  assert.equal(game.run('state.furnitureRestoration.openingSofaJob.restored'), true);
  assert.equal(game.run('state.james.mode'), 'distracted');
  assert.equal(game.run('state.james.recruited'), false);
  assert.equal(game.run('state.james.distractionCount'), 1);
  assert.equal(game.run('state.james.workDistractionCount'), 0,
    'The opening sofa phone scene is not an interruption of recruited work.');
  assert.equal(game.run('state.james.onSofaPhone'), true,
    'James gets onto the sofa before his first phone distraction.');
  assert.ok(game.run(`circleTouchesSolid(state.james.x,state.james.y,8,
    solids.find(solid=>solid.id==='living-grey-sofa'))`),
    'The seated James is visibly on the restored sofa.');
  assert.equal(game.run('floorActors().some(actor=>actor.id==="james")'), false,
    'A seated James cannot block Broichan’s floor route or sofa crawl entrance.');
  assert.equal(game.run('state.livingRoomMission.phase'), 'ask-master');
  assert.equal(game.run('state.tolerance'), initialTolerance,
    'The pre-play scene cannot use up the three-minute tolerance window.');
  assert.equal(game.run('remainingObjectives()'), 27,
    'Righting the sofa leaves six furniture jobs and the later retrieval in the shared objective.');
  installPositionHelpers(game);
  reveal(game, fps);
  assert.equal(game.run('state.james.recruited'), false);
  assert.equal(game.run('state.james.onSofaPhone'), true);
  assert.match(game.run('state.james.speech'), /rug.*mess/);
  game.run('for(const id of state.livingRoomMission.itemIds)storeMissionItem(id); updateMission(0)');
  assert.equal(game.run('state.livingRoomMission.phase'), 'notice');
  reveal(game, fps);
  assert.equal(game.run('state.james.recruited'), true,
    'A visible bum-tache must draw James away from the opening phone pause.');
  game.run('parkForMission()');
  game.until('state.james.mode === "seeking" || state.james.mode === "approaching-furniture"', 5, fps);
  assert.equal(game.run('state.james.onSofaPhone'), false,
    'After recruitment James climbs down to the floor to help.');
  assert.ok(game.run('!hitsSolid(state.james.x,state.james.y,state.james.radius)'),
    'The sofa landing remains collision clear.');
  const firstWork = game.run(`(() => {
    const start=state.james.travelledDistance;let wentBehindSofa=false;
    for(let frame=0;frame<20*${fps}&&state.james.mode!=='restoring';frame++){
      update(1/${fps});
      if(!state.james.onSofaPhone&&state.james.y<state.furnitureRestoration.openingSofaJob.homeEntity.rect.y)
        wentBehindSofa=true;
    }
    return {mode:state.james.mode,wentBehindSofa,travel:state.james.travelledDistance-start};
  })()`);
  assert.equal(firstWork.mode, 'restoring', 'James must begin useful furniture work after climbing off.');
  assert.equal(firstWork.wentBehindSofa, false, 'His first job must not require circling behind the sofa.');
  assert.ok(firstWork.travel < 200, `First repair took an unnecessary loop: ${JSON.stringify(firstWork)}`);
}
{
  const game = await gameHarness('');
  game.run('Object.assign(state.player,state.furnitureRestoration.openingSofaJob.position)');
  game.until('state.status === "playing"', 25);
  assert.equal(game.run('state.furnitureRestoration.openingSofaJob.restored'), true);
  assert.ok(game.run('state.james.opening.approachIndex') > 0,
    'James should try another safe sofa side if Broichan blocks his first work point.');
}
console.log('Living-room opening PASS: walk-in, spoken reaction, safe sofa repair, blocked-route recovery, phone trap, recruitment and pressure-free control handoff.');

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('');
  game.until('state.status==="playing"', 20, fps);
  const supply = game.run('state.girls.fartSupply');
  const facing = game.json('state.player.facing');
  game.key('f');
  assert.match(game.run('state.message'), /automatic Stilton fart/);
  game.advance(1, fps); game.keyUp('f');
  assert.equal(game.run('state.player.action'), null, 'Early F must not even start a fart pose.');
  assert.equal(game.run('state.girls.gasClouds.length'), 0);
  assert.equal(game.run('state.girls.fartSupply'), supply);
  assert.deepEqual(game.json('state.player.facing'), facing);
  assert.equal(game.run(`(() => {
    const candidates=[];
    for(const girl of state.girls.girls)for(let i=0;i<32;i++) {
      const angle=i*Math.PI/16, point={x:girl.x+Math.cos(angle)*29,y:girl.y+Math.sin(angle)*29};
      candidates.push({girl,point,girlPoint:{x:girl.x,y:girl.y}});
    }
    // Roaming can leave every girl beside a narrow shelf. In that case place
    // the same real actor/player encounter on spacious accepted living-room
    // floor; no actor is removed and the real update still starts the cuddle.
    const room=layers.architecture.floorZones.find(zone=>zone.id==='living-room').rect;
    for(let y=room.y+60;y<room.y+room.height-60;y+=32)
      for(let x=room.x+60;x<room.x+room.width-60;x+=32)
        candidates.push({girl:state.girls.girls[0],point:{x,y},girlPoint:{x:x-29/Math.SQRT2,y:y-29/Math.SQRT2}});
    for(const {girl,point,girlPoint} of candidates) {
      if(!canAutonomousStand(girl,girlPoint,{ignoreActorIds:['player']}))continue;
      const previous={x:girl.x,y:girl.y};
      Object.assign(girl,girlPoint);
      const restore=()=>Object.assign(girl,previous);
      if(!canStandAt(point.x,point.y,state.player.radius)){restore();continue;}
      // A valid cuddle point can still be a dead end beside furniture. This
      // fixture tests release and escape, so establish room for escape first.
      // Keep all actors live throughout the cuddle and the later movement.
      const directions=[[1,0],[-1,0],[0,-1],[0,1]];
      if(directions.filter(([x,y])=>{
        for(let distance=0;distance<=60;distance+=4){
          const probe={x:point.x+x*distance,y:point.y+y*distance};
          if(hitsSolid(probe.x,probe.y,state.player.radius)||!hasFloorAt(probe.x,probe.y,12))return false;
        }return true;
      }).length<2){restore();continue;}
      if(directions.filter(([x,y])=>canPlayerTraverse(point,
        {x:point.x+x*20,y:point.y+y*20},state.player.radius)).length<2){restore();continue;}
      Object.assign(state.player,point,{velocity:{x:0,y:0},action:null,impactRecovery:0});
      girl.mode='mischief';update(0);return Boolean(state.girls.cuddledBy);
    }return false;
  })()`), true, 'A real collision-clear encounter with a roaming girl must begin a cuddle.');
  const player = game.json('({x:state.player.x,y:state.player.y})');
  game.key('f'); game.keyUp('f'); game.key('b'); game.keyUp('b');
  assert.equal(game.run('state.player.action'), null, 'Neither F nor B escapes the early cuddle.');
  assert.doesNotMatch(game.run('state.message'), /Fart to wriggle free/);
  game.key('d'); game.advance(2.5, fps); game.keyUp('d');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), player,
    'The three-second cuddle actually costs movement time.');
  assert.ok(game.run('state.girls.cuddledBy'));
  game.run('setControlsOpen(true)'); game.advance(10, fps);
  assert.ok(game.run('state.girls.cuddledBy'), 'Opening Controls pauses the cuddle rather than charging real time.');
  game.run('setControlsOpen(false)'); game.advance(0.5, fps);
  assert.equal(game.run('state.girls.cuddledBy'), null);
  const escape = game.run(`(() => {
    for(const [key,x,y] of [['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]]) {
      const target={x:state.player.x+x*20,y:state.player.y+y*20};
      if(canPlayerTraverse(state.player,target,state.player.radius))return key;
    }return null;
  })()`);
  assert.ok(escape, 'The collision-valid cuddle fixture needs a clear escape direction.');
  game.key(escape); game.advance(0.25, fps); game.keyUp(escape);
  assert.ok(game.run(`Math.hypot(state.player.x-${player.x},state.player.y-${player.y})`) > 0,
    'Release must give Broichan a real opportunity to get away.');
}
console.log('Opening input PASS: F locked without pose/gas/supply/facing changes, real roaming cuddle, movement/action lock, Controls pause and three-second escape at 30/60/120 fps.');

// Ordinary play advances from rug clearance, storage and autonomous furniture work
// to the library, then inspect the shared post-Stilton F/T interaction and
// physical lobby arrivals. verify-lego-stilton covers the intervening chapter.
{
  const game = await gameHarness('');
  game.until('state.status === "playing"', 20);
  installPositionHelpers(game);
  assert.equal(game.run('state.livingRoomMission.itemIds.length'), 5);
  assert.ok(game.run('state.livingRoomMission.itemIds.includes("house-slipper")'));
  assert.equal(game.run('state.girls.legoStage'), 'packed');
  assert.equal(game.run('girlsBlockingLegoSweep(state.girls)'), 0);
  const girlsStart = game.json('state.girls.girls.map(girl=>({x:girl.x,y:girl.y}))');
  game.advance(6);
  assert.notDeepEqual(game.json('state.girls.girls.map(girl=>({x:girl.x,y:girl.y}))'), girlsStart,
    'The girls wander before the library task.');
  assert.ok(game.run('state.girls.messCreatedCount') > 0, 'Early roaming must make real required clutter.');
  assert.equal(game.run('state.girls.legoStage'), 'packed', 'Roaming cannot get Lego out before the living room is right.');
  assert.match(game.element('#mission-title').textContent, /Ask Master/);
  const movedId = game.run('state.livingRoomMission.itemIds[0]');
  game.run(`{
    const item=state.looseItems.find(item=>item.id===${JSON.stringify(movedId)});
    if(!claimItem(state.player,item,'player')||!releaseItem(state.player,item,'player',state.girls.config.playCircle.centre))
      throw new Error('Could not leave the opening book off the rug');
  }`);
  assert.match(game.run('jamesRecruitmentBlock(state.livingRoomMission,state.looseItems)'), /rug.*mess/,
    'The other opening items are still on the rug.');
  game.run(`for(const id of state.livingRoomMission.itemIds)if(id!==${JSON.stringify(movedId)})storeMissionItem(id); updateMission(0)`);
  assert.equal(game.run('state.livingRoomMission.itemsOnRug'), 0);
  assert.equal(game.run('state.livingRoomMission.remainingItems'), 1);
  reveal(game);
  assert.equal(game.run('state.james.recruited'), true, 'Master can start repairs with the loose book off the rug.');
  game.run('parkForMission(true); state.james.config.random=()=>0; tuning.lornaEnabled=true');
  assert.ok(game.run('state.player.x > 1200'), 'Broichan waits in the kitchen, outside James’s room.');
  for (const [index, milestone] of [2, 4].entries()) {
    game.until('state.james.mode === "distracted"', 120);
    assert.equal(game.run('state.james.restoredFurnitureCount'), milestone,
      'Ordinary James pauses at the configured completed-repair milestone.');
    assert.equal(game.run('state.james.workDistractionCount'), index + 1);
    const completed = game.run('state.james.restoredFurnitureCount');
    game.advance(2);
    assert.equal(game.run('state.james.restoredFurnitureCount'), completed,
      'Elapsed time cannot recover a phone interruption.');
    revealFromClearFloor(game);
    assert.equal(game.run('state.james.recoveryCount'), index + 2,
      'A real visible B must recover each mid-work phone pause.');
    game.run('parkForMission(true)');
  }
  game.until('furnitureRemaining() === 0', 120);
  assert.equal(game.run('state.james.workDistractionCount'), 2,
    'The two configured reminders are bounded; James then finishes independently.');
  assert.equal(game.run('state.livingRoomMission.complete'), false);
  assert.equal(game.run('houseIsTidy()'), false);
  assert.equal(game.run('state.girls.legoStage'), 'packed');
  game.run(`storeMissionItem(${JSON.stringify(movedId)}); updateMission(0)`);
  game.until('state.girls.legoStage === "tipping"', 140);
  assert.equal(game.run('state.householdSequence.phase'), 'library');
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="playing")'), true,
    'All girls must physically return to the library before the herald.');
  assert.equal(game.run(`(() => {
    const julia=state.girls.girls.find(girl=>girl.id==='julia');
    return Math.hypot(julia.x-julia.legoSeat.x,julia.y-julia.legoSeat.y)<.01;
  })()`), true, 'Julia physically reaches the marked Lego seat before tipping.');
  assert.ok(game.run('state.girls.legoStage === "tipping" || state.girls.legoStage === "out"'));
  assert.equal(game.run('state.family.pa.arrived||state.family.grandma.arrived'), false);
  game.run('updateHud()');
  assert.match(game.element('#mission-hint').textContent, /gather.*tip the Lego out/);
  assert.match(game.element('#mission-hint').textContent, /F is still locked/,
    'The quick library handoff must not advertise manual F before the automatic chapter fart.');
  assert.equal(game.run('state.status'),'playing','Lego handoff must not stop for a camera pan.');
  assert.equal(game.run('state.cameraCue'),null);
  const beforeTip=game.json('({tolerance:state.tolerance,time:state.animationTime})');
  game.advance(.1);
  assert.ok(game.run('state.animationTime')>beforeTip.time,'The household keeps moving while the Lego is tipped.');
  assert.ok(game.run('state.tolerance')<beforeTip.tolerance,'The ordinary pressure rules continue through the immediate handoff.');
  game.until('state.girls.legoStage === "out"',1);
  assert.equal(game.run('state.girls.lego.every(piece=>piece.x===piece.position.x&&piece.y===piece.position.y&&!piece.tidy)'), true,
    'The quick tip still finishes at the original loose Lego positions.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false,
    'The ordinary Lego tip now retains the first automatic Stilton gate.');
  // Preserve this test's original manual-F/tail/parent contract from an
  // explicit post-Stilton inspection state, without bypassing ordinary input.
  game.run("state.legoChapter.phase='sweep';state.legoChapter.currentSubtaskId='lego-sweep';state.legoChapter.fartUnlocked=true;state.girls.fartUnlocked=true;");
  game.run('Object.assign(state.player,{x:230,y:1790,facing:{x:-1,y:0},velocity:{x:0,y:0},action:null})');
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  game.key('f'); game.advance(FART_EMIT_TIME + 0.04); game.keyUp('f');
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="reacting")'), true);
  game.until('girlsBlockingLegoSweep(state.girls)===0', 18);
  // Position the test player at collision-clear tail contacts. Every Lego
  // piece keeps its original position and reaches the tub through real T.
  for (const id of game.json('state.girls.lego.map(piece=>piece.id)')) {
    if (game.run(`state.girls.lego.find(piece=>piece.id===${JSON.stringify(id)}).tidy`)) continue;
    let finished = false;
    for (let attempt=0;attempt<8 && !finished;attempt++) {
      game.run(`clearMovementKeys(); state.player.action=null;state.player.velocity={x:0,y:0};
        state.player.facing={x:Math.cos(${attempt}*Math.PI/4),y:Math.sin(${attempt}*Math.PI/4)};`);
      game.key('t'); game.advance(0.4);
      finished = game.run(`(() => {
        const piece=state.girls.lego.find(piece=>piece.id===${JSON.stringify(id)});
        let blocked=0;
        for(let frame=0;frame<12*60&&!piece.tidy;frame++){
          const tail=sweepTailGeometry(state.player,actionPose(state.player.action),state.animationTime);
          const point=tail.arc.slice(2).map(tip=>({x:piece.x-(tip.x-state.player.x),y:piece.y-(tip.y-state.player.y)}))
            .find(point=>canStandAt(point.x,point.y,state.player.radius));
          if(point){Object.assign(state.player,point);blocked=0;}else if(++blocked>30)break;
          update(1/60);
          if(state.status!=='playing')throw new Error('Sequence ended before Lego completion: '+state.status);
          if(state.player.action?.kind!=='sweep')break;
        }
        return piece.tidy;
      })()`);
      game.keyUp('t'); game.advance(0.2);
    }
    assert.equal(finished, true, `The real tail must be able to sweep ${id} into its tub.`);
  }
  assert.equal(game.run('legoRemaining(state.girls)'), 0);
  assert.equal(game.run('state.householdSequence.parentsReady'), true);
  game.until('state.family.pa.arrived&&state.family.grandma.arrived', 8);
  assert.equal(game.run('state.householdSequence.phase'), 'family');
  assert.ok(game.run('state.family.elapsed<180'), 'This scripted sequence must fit before the taxi deadline.');
  assert.equal(game.run('state.householdSequence.libraryCueShown'), true);
  game.run('updateMission(0)');
  assert.equal(game.run('state.cameraCue'), null, 'Completed work cannot replay the library pan.');
  game.key('r', { shiftKey: true });
  assert.equal(game.run('state.householdSequence.libraryCueShown'), false);
  assert.equal(game.run('state.householdSequence.parentsReady'), false);
  assert.equal(game.run('state.livingRoomMission.phase'), 'ask-master');
  assert.equal(game.run('state.girls.legoStage'), 'packed');
}
console.log('Household sequence PASS: clear rug for Master, storage for chapter completion, real B/furniture/F/T progression, sprinting library handoff, pressure and parent arrivals.');

{
  const early = await gameHarness('');
  early.until('state.status === "playing"', 20);
  early.run(`state.girls.lego.forEach(piece=>{piece.tidy=true});updateMission(0)`);
  assert.equal(early.run('state.householdSequence.parentsReady'), false,
    'Early Lego work cannot bypass the unfinished living-room task.');
  early.run(`for(const item of state.looseItems)if(state.livingRoomMission.itemIds.includes(item.id))item.state='stored';
    for(const job of state.furnitureRestoration.jobs)if(!restoreMissionFurniture(job,state.james))throw new Error('Blocked early-work fixture');updateMission(0)`);
  assert.equal(early.run('state.householdSequence.parentsReady'), false);
  assert.equal(early.run('state.girls.legoStage'), 'gathering');
  assert.equal(early.run('state.cameraCue'), null, 'The herald must wait for a physical return to the library.');
  early.until('state.girls.legoStage==="out"', 60);
  assert.equal(early.run('state.status'),'playing');
  assert.equal(early.run('state.cameraCue'),null,'The early-work handoff cannot add a camera pause.');
  assert.equal(early.run('legoRemaining(state.girls)'), 12,
    'Packed blocks cannot be pre-cleared before the girls tip them out.');
}

// Live pressure accounts for each restoration once and never refunds time.
{
  const game = await gameHarness('');
  const originalWork = game.run('remainingObjectives()');
  game.run('state.tolerance=70; state.debugTimerFrozen=false; tuning.lornaEnabled=true');
  game.until('state.status === "playing"', 18);
  near(game.run('state.tolerance'), 70, 'The opening does not drain tolerance.');
  game.advance(1 / 60);
  near(game.run('state.tolerance'), 70 - 100 / game.run('state.toleranceFullLoadSeconds') / 60,
    'Full aftermath pressure includes all original work');
  const before = game.run('state.tolerance');
  // The large nesting table has a clear sweep at the opening; the ottoman
  // and small table correctly wait for loose props to leave their footprints.
  assert.equal(game.run('restoreMissionFurniture(state.furnitureRestoration.jobs[1],state.james)'), true);
  assert.equal(game.run('remainingObjectives()'), originalWork - 1);
  near(game.run('state.tolerance'), before, 'Restoration must not refill tolerance');
  game.advance(1 / 60);
  near(game.run('state.tolerance'), before - (originalWork - 1) / originalWork * 100
    / game.run('state.toleranceFullLoadSeconds') / 60, 'One repair slows the single pressure model proportionately');
  const stable = game.run('remainingObjectives()');
  assert.equal(game.run('restoreMissionFurniture(state.furnitureRestoration.jobs[1],state.james)'), false);
  assert.equal(game.run('remainingObjectives()'), stable);
  game.run(`for(const item of requiredItems())item.state='stored';for(const block of state.girls.lego)block.tidy=true;state.family.hoover.mode='finished'`);
  assert.equal(game.run('houseIsTidy()'), false, 'The taxi ending cannot ignore displaced furniture.');
}

// A custom applied home is the restoration target, and restart rebuilds the
// same aftermath rather than treating the displaced state as a new baseline.
{
  const game = await gameHarness('?scenario=living-room');
  const sourceHome = game.json("state.furnitureRestoration.jobs.find(job=>job.id==='living-ottoman').homeEntity");
  const origin = furnitureOrigin(sourceHome);
  game.run(`applyFurnitureLayout({...placementStore.applied,'living-ottoman':${JSON.stringify({ ...origin, y: origin.y + 8 })}});`);
  const applied = game.json('activeLevel');
  const targets = game.json('state.furnitureRestoration.jobs.map(job=>job.homeEntity)');
  assert.notDeepEqual(applied, accepted, 'The fixture must really apply a changed home.');
  for(const target of targets) assert.deepEqual(target, applied.layers.furniture.find(item => item.id === target.id));
  game.key('r', { shiftKey: true });
  assert.deepEqual(game.json('activeLevel'), applied);
  assert.deepEqual(game.json('state.furnitureRestoration.jobs.map(job=>job.homeEntity)'), targets);
  assert.equal(game.run('furnitureRemaining()'), 6);
  assert.equal(game.run('state.livingRoomMission.elapsed'), 0);
}
for(const route of ['grandma-pa','girls','cats','james']) {
  const game=await gameHarness(`?scenario=${route}`);
  assert.equal(game.run('state.livingRoomMission'), null, `${route} remains a focused inspection route.`);
  assert.equal(game.run('state.furnitureRestoration'), null);
  assert.equal(game.element('#mission-strip').hidden, true);
}
console.log('Living-room integration PASS: live proportional pressure, one-time progress, furniture required for whole-house success, applied-home persistence and focused scenario isolation.');
