import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { CAT_CHALLENGE_STORY, createCatChallenge, updateCatChallenge,
  reactLucyToCatChallengeReveal, catChallengeGuidance } from '../src/cat-challenge.js';
import { REVEAL_TIME, FART_EMIT_TIME, actionPose, startAction } from '../src/broichan-actions.js';
import { broichanAnchors } from '../src/broichan-renderer.js';
import { createCatSystem, reserveCatForLucy, beginCatCollection, carryCat, settleCatWithLucy } from '../src/cat-system.js';
import { createGirlsEncounter, requestGirlsLego, updateGirls } from '../src/girls-encounter.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

const copy = value => JSON.parse(JSON.stringify(value));
const makeCats = () => ({ cats: ['dusky', 'momo', 'columbo'].map(id => ({ id, mode: 'resting' })) });
const nervous = id => ({ cat: { id }, pace: 0.42 });

for (const fps of [30, 60, 120]) {
  const cats = makeCats(), challenge = createCatChallenge(cats);
  for (let frame = 0; frame < fps * 3; frame++) updateCatChallenge(challenge, { cats, nervous: nervous('dusky') });
  assert.equal(challenge.slowdownCount, 0, 'Standing beside a cat does not count as being slowed.');
  updateCatChallenge(challenge, { cats, nervous: nervous('dusky'), moving: true });
  for (let frame = 0; frame < fps * 3; frame++) updateCatChallenge(challenge, {
    cats, nervous: nervous(frame % 2 ? 'dusky' : 'momo'), moving: true,
  });
  assert.equal(challenge.slowdownCount, 1, 'Frames and nearest-cat switches stay within one slowdown encounter.');
  assert.equal(challenge.available, false);
  updateCatChallenge(challenge, { cats });
  updateCatChallenge(challenge, { cats, nervous: nervous('dusky'), moving: true });
  assert.equal(challenge.slowdownCount, 1, 'Synchronizing deliveries without a proximity observation cannot rearm the counter.');
  for (const expected of [2, 3]) {
    updateCatChallenge(challenge, { cats, nervous: null });
    updateCatChallenge(challenge, { cats, nervous: { cat: { id: 'momo' }, pace: 1 }, moving: true });
    updateCatChallenge(challenge, { cats, nervous: nervous('dusky') });
    assert.equal(challenge.slowdownCount, expected - 1, 'A stationary re-entry waits for actual movement.');
    updateCatChallenge(challenge, { cats, nervous: nervous('dusky'), moving: true });
    assert.equal(challenge.slowdownCount, expected);
  }
  assert.equal(challenge.available, true);
  assert.equal(challenge.recruited, false);
  assert.equal(challenge.complete, false);
  assert.match(catChallengeGuidance(challenge, { hintLevels: { 'subtask-5': 2 } }).hint, /Bumtache Lucy.*press B/);
}

// Lucy must actually see the finite reveal; availability, text acknowledgement
// and proximity by themselves cannot recruit her or complete any delivery.
{
  const cats = makeCats(), challenge = createCatChallenge(cats);
  const lucy = { id: 'lucy', x: 80, y: 80, facing: { x: -1, y: 0 }, mode: 'mischief', leftPlayArea: true };
  const encounter = { girls: [lucy], legoStage: 'packed' };
  const context = { origin: { x: 20, y: 80 }, direction: { x: 1, y: 0 }, player: {} };
  assert.equal(reactLucyToCatChallengeReveal(challenge, encounter, context), null);
  challenge.available = true;
  const before = copy(challenge);
  for (const invalid of [
    { origin: { x: -200, y: 80 } },
    { direction: { x: -1, y: 0 } },
    { solids: [{ type: 'rect', x: 40, y: 60, width: 8, height: 40 }] },
    { player: { crawlSpaceId: 'under-sofa' } },
    { player: { jump: {} } },
    { player: { furnitureSurface: {} } },
  ]) assert.equal(reactLucyToCatChallengeReveal(challenge, encounter, { ...context, ...invalid }), null);
  assert.deepEqual(challenge, before, 'Rejected reveals preserve optional progress.');
  const rearChallenge = copy(challenge);
  assert.match(reactLucyToCatChallengeReveal(rearChallenge, encounter, {
    ...context, origin: { x: 120, y: 80 }, direction: { x: -1, y: 0 },
  }), /cats.*room/, 'Lucy can agree to an aimed reveal from behind without turning first.');
  assert.equal(rearChallenge.recruitmentCount, 1);
  assert.equal(rearChallenge.complete, false);
  assert.match(reactLucyToCatChallengeReveal(challenge, encounter, context), /cats.*room/);
  assert.equal(challenge.recruited, true);
  assert.equal(challenge.recruitmentCount, 1);
  assert.equal(challenge.complete, false);
  reactLucyToCatChallengeReveal(challenge, encounter, context);
  assert.equal(challenge.recruitmentCount, 1, 'Repeated B does not create a second collection job.');
  cats.cats[0].mode = 'carried';
  updateCatChallenge(challenge, { cats });
  assert.deepEqual(challenge.deliveredIds, [], 'Reservation or carrying is not a physical bedroom delivery.');
  for (const [index, cat] of cats.cats.entries()) {
    cat.mode = 'busy-in-room';
    updateCatChallenge(challenge, { cats });
    assert.equal(challenge.deliveredIds.length, index + 1);
    assert.equal(challenge.complete, index === cats.cats.length - 1);
  }
  assert.equal(challenge.phase, 'complete');
  assert.deepEqual(createCatChallenge(cats).deliveredIds, [], 'Restart constructs fresh optional progress.');
}
assert.equal(CAT_CHALLENGE_STORY.id, 'subtask-5');
assert.equal(CAT_CHALLENGE_STORY.label, 'Pesky kitties');
assert.equal(CAT_CHALLENGE_STORY.completion.length, 0);

for (const stage of ['gathering', 'tipping', 'out']) {
  const challenge = createCatChallenge(makeCats()); challenge.available = true;
  const lucy = { id: 'lucy', x: 80, y: 80, facing: { x: -1, y: 0 }, mode: 'playing', leftPlayArea: false };
  assert.match(reactLucyToCatChallengeReveal(challenge, { girls: [lucy], legoStage: stage }, {
    origin: { x: 20, y: 80 }, direction: { x: 1, y: 0 }, player: {},
  }), /after the Lego/);
  assert.equal(challenge.phase, 'waiting-for-lego', 'Late optional recruitment queues behind the mandatory play activity.');
}

function collectionFixture() {
  const destination = { x: 220, y: 220 };
  const cats = createCatSystem({ cats: [{ id: 'cat', label: 'Cat', spawn: { x: 60, y: 80 },
    initialSurface: 'floor', cuddleSpot: destination }] });
  const encounter = createGirlsEncounter({
    girls: [{ id: 'lucy', label: 'Lucy', spawn: { x: 50, y: 50 }, initialMode: 'mischief',
      roomItems: 0, messDropCount: 0 }],
    random: () => .9, cuddleEnabled: false, legoInitiallyPacked: true,
    lego: [{ id: 'lego', position: { x: 55, y: 55 } }],
    legoTub: { position: { x: 70, y: 70 } }, playCircle: { centre: { x: 50, y: 50 }, radius: 25 },
    lucyRoomDestination: destination,
  });
  const challenge = createCatChallenge(cats); challenge.available = true; challenge.recruited = true;
  const lucy = encounter.girls[0], cat = cats.cats[0];
  const context = { cats, catChallenge: challenge, catChallengeRoom: { x: 180, y: 180, width: 160, height: 160 },
    player: { x: 500, y: 500, radius: 14 }, solids: [], isWalkable: () => true,
    canActorStand: () => true, planRoute: (_actor, target) => [{ ...target }],
  };
  return { cats, encounter, challenge, lucy, cat, context, destination };
}

for (const fps of [30, 60, 120]) {
  const f = collectionFixture();
  assert.equal(reserveCatForLucy(f.cats, f.cat.id), true);
  assert.equal(beginCatCollection(f.cats, f.cat.id), true);
  Object.assign(f.lucy, { x: 60, y: 80, mode: 'collecting-cat', actionRemaining: 0,
    catTask: { targetCatId: f.cat.id, optionalChallenge: true, returnToLego: false, resumeMode: 'mischief' } });
  let pending = true;
  f.context.planRoute = (_actor, target) => pending && target.x === f.destination.x && target.y === f.destination.y
    ? ROUTE_PENDING : [{ ...target }];
  updateGirls(f.encounter, 1 / fps, f.context);
  assert.equal(f.lucy.pendingNavigationPurpose, 'cat-return');
  const generation = f.lucy.navigationGeneration;
  assert.equal(requestGirlsLego(f.encounter), true);
  assert.equal(f.lucy.navigationGeneration, generation, 'Lego preserves a pending return search while Lucy is lifting the cat.');
  for (let frame = 0; frame < fps; frame++) updateGirls(f.encounter, 1 / fps, f.context);
  assert.equal(f.lucy.mode, 'collecting-cat');
  assert.equal(f.cat.mode, 'being-collected');
  assert.equal(f.cat.reservedByLucy, true);
  assert.equal(f.encounter.legoStage, 'gathering');
  pending = false;
  for (let frame = 0; frame < fps * 15 && f.encounter.legoStage !== 'out'; frame++) {
    updateGirls(f.encounter, 1 / fps, f.context); updateCatChallenge(f.challenge, { cats: f.cats });
  }
  assert.equal(f.cat.mode, 'busy-in-room');
  assert.equal(f.cat.carriedBy, null);
  assert.equal(f.lucy.mode, 'playing');
  assert.equal(f.encounter.legoStage, 'out', 'Lucy finishes the safe physical delivery and reaches the mandatory Lego gathering.');
}

for (const fps of [30, 60, 120]) for (const previous of ['carried', 'cuddled']) {
  const f = collectionFixture();
  f.encounter.legoStage = 'out'; f.lucy.leftPlayArea = true;
  assert.equal(reserveCatForLucy(f.cats, f.cat.id), true);
  assert.equal(beginCatCollection(f.cats, f.cat.id), true);
  assert.equal(carryCat(f.cats, f.cat.id, 'lucy'), true);
  if (previous === 'cuddled') {
    assert.equal(settleCatWithLucy(f.cats, f.cat.id), true);
  } else {
    f.lucy.mode = 'carrying-cat';
    f.lucy.catTask = { targetCatId: f.cat.id, returnToLego: true, resumeMode: 'playing' };
    f.lucy.route = [{ x: 90, y: 50 }]; f.lucy.routeIndex = 0;
  }
  let seenPhysicalCarry = previous === 'carried';
  for (let frame = 0; frame < fps * 20 && f.cat.mode !== 'busy-in-room'; frame++) {
    const before = { x: f.lucy.x, y: f.lucy.y };
    updateGirls(f.encounter, 1 / fps, f.context); updateCatChallenge(f.challenge, { cats: f.cats });
    assert.ok(Math.hypot(f.lucy.x - before.x, f.lucy.y - before.y) <= 88 / fps + 1e-7,
      'Adopting a legacy task keeps Lucy’s physical movement budget.');
    assert.notEqual(f.cat.mode, 'returning-to-furniture', 'Optional recruitment must not release a legacy owned cat.');
    if (f.cat.mode === 'carried') { seenPhysicalCarry = true; assert.equal(f.cat.carriedBy, 'lucy'); }
  }
  assert.equal(seenPhysicalCarry, true);
  assert.equal(f.cat.mode, 'busy-in-room', `The existing ${previous} cat becomes a physical bedroom delivery.`);
  assert.equal(f.challenge.complete, true);
}

function installEncounterHelpers(game) {
  game.run(`function leaveCatEncounter() {
    clearMovementKeys(); state.player.action=null;state.player.velocity={x:0,y:0};
    const anchor=activeLevel.qaSpawns.kitchen;
    for(let radius=0;radius<=160;radius+=16)for(let index=0;index<24;index++) {
      const angle=index*Math.PI/12, point={x:anchor.x+Math.cos(angle)*radius,y:anchor.y+Math.sin(angle)*radius};
      if(canStandAt(point.x,point.y,state.player.radius)&&!nervousCatNearPlayer(state.cats,{...state.player,...point})) {
        Object.assign(state.player,point);update(0);return;
      }
    }throw new Error('No clear way out of the nervous interval');
  }
  function placeForNervousWalk() {
    clearMovementKeys();state.player.action=null;state.player.velocity={x:0,y:0};
    for(const cat of blockingCats(state.cats)) {
      const spot=activeCatFurnitureSpot(cat);
      for(const anchor of [spot.perch,...spot.accessPoints])for(const radius of [45,55,65])for(let index=0;index<32;index++) {
        const angle=index*Math.PI/16, point={x:anchor.x+Math.cos(angle)*radius,y:anchor.y+Math.sin(angle)*radius};
        if(!canStandAt(point.x,point.y,state.player.radius))continue;
        const near=nervousCatNearPlayer(state.cats,{...state.player,...point});
        if(!near||near.pace>.9)continue;
        for(const [key,x,y] of [['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]]) {
          const target={x:point.x+x*12,y:point.y+y*12};
          if(!canPlayerTraverse(point,target,state.player.radius)
            ||!nervousCatNearPlayer(state.cats,{...state.player,...target}))continue;
          Object.assign(state.player,point);return key;
        }
      }
    }throw new Error('No real collision-clear cat slowdown approach');
  }`);
}

function revealToLucy(game, fps) {
  const scene = game.json('({lucy:state.girls.girls.find(girl=>girl.id==="lucy"),player:state.player,solids,time:state.animationTime})');
  const points = game.json(`(() => {
    const lucy=state.girls.girls.find(girl=>girl.id==='lucy'), points=[];
    for(const distance of [96,88,80,72,64])for(let index=0;index<48;index++) {
      const angle=Math.atan2(lucy.facing.y,lucy.facing.x)+(index%2?1:-1)*Math.ceil(index/2)*Math.PI/48;
      const point={x:lucy.x+Math.cos(angle)*distance,y:lucy.y+Math.sin(angle)*distance,
        facing:{x:-Math.cos(angle),y:-Math.sin(angle)}};
      if(canStandAt(point.x,point.y,state.player.radius))points.push(point);
    }return points;
  })()`);
  const point = points.find(point => {
    const player = { ...scene.player, ...point, action: null };
    const action = startAction('bumtache', player); action.elapsed = REVEAL_TIME;
    const anchors = broichanAnchors(player, actionPose(action), scene.time);
    const probe = { available: true, recruited: false, complete: false, recruitmentCount: 0 };
    return reactLucyToCatChallengeReveal(probe, { girls: [copy(scene.lucy)], legoStage: 'packed' }, {
      origin: anchors.bum, direction: anchors.bumDirection, player, solids: scene.solids,
    });
  });
  assert.ok(point, 'Lucy needs a real visible B audience approach.');
  game.run(`Object.assign(state.player,${JSON.stringify(point)},{action:null,velocity:{x:0,y:0}})`);
  game.key('b'); game.advance(REVEAL_TIME - .04, fps);
  assert.equal(game.run('state.catChallenge.recruited'), false, 'Key-down alone cannot recruit Lucy.');
  game.advance(.1, fps); game.keyUp('b');
  assert.equal(game.run('state.catChallenge.recruited'), true, 'The real visible B reveal recruits Lucy.');
}

const world = `({player:state.player,cats:state.cats,girls:state.girls,family:state.family,
  mission:state.livingRoomMission,challenge:state.catChallenge,camera:state.camera,
  tolerance:state.tolerance,timeLeft:state.timeLeft,animationTime:state.animationTime})`;

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=rug');
  installEncounterHelpers(game);
  game.run('for(const cat of state.cats.cats)cat.activityTimer=Infinity');
  assert.equal(game.run(`(() => {
    placeForNervousWalk();const landing={x:state.player.x,y:state.player.y};
    for(let index=0;index<16;index++) {
      const angle=index*Math.PI/8,direction={x:Math.cos(angle),y:Math.sin(angle)};
      const start={x:landing.x-direction.x*150,y:landing.y-direction.y*150};
      if(!canStandAt(start.x,start.y,state.player.radius))continue;
      Object.assign(state.player,start,{facing:direction,jump:null,action:null});
      if(!beginPlayerJump())continue;
      if(!state.player.jump.landingFurnitureId
        &&nervousCatNearPlayer(state.cats,{...state.player,...state.player.jump.end}))return true;
      state.player.jump=null;
    }return false;
  })()`), true, 'A real permitted jump must have a collision-clear floor landing near a cat.');
  game.until('!state.player.jump', 1, fps);
  assert.equal(game.run('state.catChallenge.slowdownCount'), 0,
    'Airborne travel and its landing frame do not count as cat-slowed on-foot movement.');
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=rug');
  assert.equal(game.run(`(() => {
    const zone=layers.concealmentZones.find(zone=>zone.itemIds?.includes('loose-shoe'));
    const lucy=state.girls.girls.find(girl=>girl.id==='lucy');
    const candidates=[];
    for(const radius of [80,96,108])for(let index=0;index<48;index++) {
      const angle=index*Math.PI/24;
      candidates.push({x:zone.entryPoint.x+Math.cos(angle)*radius,y:zone.entryPoint.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(point=>canStandAt(point.x,point.y,state.player.radius)
      &&distanceToEntry(point,zone)<=zone.sniffRadius
      &&Math.hypot(point.x-lucy.x,point.y-lucy.y)>CAT_PROTOTYPE.lucyCallRange
      &&state.cats.cats.every(cat=>{
        const spot=activeCatFurnitureSpot(cat);
        return [{x:cat.x,y:cat.y},...(spot?[spot.perch,...spot.accessPoints]:[])]
          .every(anchor=>Math.hypot(point.x-anchor.x,point.y-anchor.y)>CAT_PROTOTYPE.lucyCallRange);
      }));
    if(!point)return false;
    Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
    state.catChallenge.available=true;state.catChallenge.recruited=true;
    state.girls.catChallenge=state.catChallenge;
    return true;
  })()`), true, 'The mandatory hidden-shoe sniff has a real clear approach.');
  assert.equal(game.run('lucyCallAvailability(state.girls,state.cats,state.player).status'), 'unavailable',
    'A remote optional collection must not claim unrelated C actions.');
  assert.equal(game.run('state.looseItems.find(item=>item.id==="loose-shoe").state'), 'hidden');
  game.key('c'); game.advance(.25, fps); game.keyUp('c');
  assert.equal(game.run('state.looseItems.find(item=>item.id==="loose-shoe").state'), 'revealed',
    'C still sniffs out the mandatory shoe while Lucy collects elsewhere.');
  assert.equal(game.run('state.looseItems.find(item=>item.id==="loose-shoe").ownerId'), null);
  assert.equal(game.run('state.player.jump'), null, 'Releasing C cannot start a jump.');
  assert.equal(game.run('state.catChallenge.complete'), false);
}

for (const fps of [30, 60, 120]) {
  const storage = new Map([['kisses-story-plan-v1', '{"independent":"saved writing"}']]);
  const game = await gameHarness('?stage=rug', { storyPanels: true, storage });
  installEncounterHelpers(game);
  game.run(`skipStory();
    for(const cat of state.cats.cats)cat.activityTimer=Infinity;
    for(const girl of state.girls.girls){girl.roamActivityRemaining=60;girl.wanderPause=60;}`);
  const mainTask = game.run('currentStoryTaskId()');
  const objectives = game.run('remainingObjectives()');
  game.run('placeForNervousWalk()'); game.advance(.2, fps);
  assert.equal(game.run('state.catChallenge.slowdownCount'), 0, 'Runtime proximity while stationary does not unlock the challenge.');
  for (const expected of [1, 2, 3]) {
    game.run('leaveCatEncounter()'); game.advance(1 / fps, fps);
    const key = game.run('placeForNervousWalk()');
    const before = game.json('({x:state.player.x,y:state.player.y})');
    game.key(key); game.advance(.05, fps); game.keyUp(key);
    assert.ok(game.run(`Math.hypot(state.player.x-${before.x},state.player.y-${before.y})`) > 0,
      'Each encounter includes real collision-checked movement at the cat-reduced pace.');
    assert.equal(game.run('state.catChallenge.slowdownCount'), expected);
    if (expected < 3) {
      assert.equal(game.run('state.catChallenge.available'), false);
      assert.equal(game.run('state.story.active'), null);
    }
  }
  assert.equal(game.run('state.story.active.taskId'), 'subtask-5');
  assert.equal(game.run('state.story.currentTaskId'), mainTask, 'The optional introduction does not replace the current main subtask.');
  assert.equal(game.run('currentStoryTaskId()'), mainTask);
  const reading = game.json(world); game.advance(3, fps);
  assert.deepEqual(game.json(world), reading, 'The optional introduction pauses the complete simulation.');
  game.run("skipStory();replayCurrentStory('subtask-5')");
  assert.deepEqual(game.json(world), reading, 'Skipping and replaying cannot recruit Lucy or deliver a cat.');
  game.run('advanceStory();syncStoryGuidance();updateHud()');
  assert.equal(game.run('state.story.active'), null);
  assert.equal(game.element('#cat-challenge-strip').hidden, false);
  assert.match(game.element('#cat-challenge-hint').textContent, /someone else/);
  game.element('#cat-challenge-hint-button').listeners.click();
  game.element('#cat-challenge-hint-button').listeners.click();
  assert.match(game.element('#cat-challenge-hint').textContent, /Bumtache Lucy.*press B/);
  assert.equal(game.run('state.catChallenge.recruited'), false);
  const paused = game.json(world); game.run('setControlsOpen(true)'); game.advance(2, fps);
  assert.deepEqual(game.json(world), paused, 'Controls pauses the optional challenge and existing world.');
  game.run('setControlsOpen(false);leaveCatEncounter()');
  revealToLucy(game, fps);
  assert.equal(game.run('state.catChallenge.recruitmentCount'), 1);
  assert.equal(game.run('currentStoryTaskId()'), mainTask);
  assert.equal(game.run('state.catChallenge.complete'), false);
  assert.equal(game.run('remainingObjectives()'), objectives, 'Optional recruitment adds no mandatory objective.');
  game.run('leaveCatEncounter()');
  if (fps === 60) {
    const carriedHistory = new Set(), deliveries = new Set();
    for (let frame = 0; frame < fps * 240 && !game.run('state.catChallenge.complete'); frame++) {
      game.advance(1 / fps, fps);
      const cats = game.json('state.cats.cats');
      const carried = cats.filter(cat => cat.mode === 'carried');
      assert.ok(carried.length <= 1, 'Lucy owns at most one carried cat.');
      for (const cat of carried) {
        assert.equal(cat.carriedBy, 'lucy'); carriedHistory.add(cat.id);
      }
      for (const cat of cats.filter(cat => cat.mode === 'busy-in-room')) {
        assert.ok(carriedHistory.has(cat.id), `${cat.id} must be physically carried before bedroom delivery.`);
        deliveries.add(cat.id);
        assert.equal(cat.carriedBy, null);
        assert.equal(cat.reservedByLucy, false);
        assert.equal(cat.cuddledByLucy, false);
      }
    }
    assert.equal(game.run('state.catChallenge.complete'), true,
      'The shared navigation and physical delivery loop must finish all three cats.');
    assert.equal(deliveries.size, 3);
    const delivered = game.json('state.cats.cats.map(cat=>({id:cat.id,x:cat.x,y:cat.y,mode:cat.mode}))');
    game.advance(5, fps);
    assert.deepEqual(game.json('state.cats.cats.map(cat=>({id:cat.id,x:cat.x,y:cat.y,mode:cat.mode}))'), delivered,
      'Delivered cats remain busy instead of roaming back or being released by the old one-cat loop.');
    assert.equal(game.run('currentStoryTaskId()'), mainTask);
    assert.equal(game.run('state.livingRoomMission.complete'), false, 'Optional completion cannot finish the living room.');
    assert.equal(game.run('state.status'), 'playing');
    assert.equal(game.run(`(() => {
      const challenge=state.catChallenge,before=remainingObjectives();state.catChallenge=null;
      const after=remainingObjectives();state.catChallenge=challenge;return before===after;
    })()`), true, 'Optional cat state is absent from mandatory objective accounting, including new roaming mess.');
    assert.equal(game.run('state.story.seen.includes("subtask-5:completion")'), true,
      'The authored empty completion sequence acknowledges real delivery without blocking play.');
  }
  game.run(`for(const item of state.looseItems){item.state='stored';item.ownerId=null;}
    state.player.carryingId=null;
    for(const job of state.furnitureRestoration.jobs)job.restored=true;
    state.girls.legoStage='out';for(const block of state.girls.lego)block.tidy=true;
    for(const girl of state.girls.girls)girl.roomItemsRemaining=0;
    state.family.hoover.mode='finished';checkCompletion();`);
  assert.equal(game.run('state.status'), 'success', 'Pressure-free victory does not require optional cat collection.');
  assert.equal(storage.get('kisses-story-plan-v1'), '{"independent":"saved writing"}');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.catChallenge.available'), false);
  assert.equal(game.run('state.catChallenge.recruited'), false);
  assert.equal(game.run('state.catChallenge.complete'), false);
  assert.deepEqual(game.json('state.catChallenge.deliveredIds'), []);
  assert.equal(game.run('state.cats.cats.some(cat=>cat.mode==="busy-in-room")'), false);
}

// Recruitment can predate the mandatory Lego transition. A cat already in
// Lucy's hands reaches the bedroom first, then she joins the real gathering;
// collection waits until her mandatory play activity has released her.
for (const fps of [30, 120]) {
  const game = await gameHarness('?stage=rug');
  installEncounterHelpers(game);
  game.run(`state.catChallenge.available=true;
    for(const cat of state.cats.cats)cat.activityTimer=Infinity;
    for(const girl of state.girls.girls){girl.roamActivityRemaining=60;girl.wanderPause=60;}`);
  revealToLucy(game, fps); game.run('leaveCatEncounter()');
  game.until('state.cats.cats.some(cat=>cat.carriedBy==="lucy")', 90, fps);
  const held = game.run('state.cats.cats.find(cat=>cat.carriedBy==="lucy").id');
  const carriedAtTransition = game.json(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(held)})`);
  game.run(`for(const item of state.looseItems)if(state.livingRoomMission.itemIds.includes(item.id)) {
      if(state.player.carryingId===item.id)state.player.carryingId=null;
      item.state='stored';item.ownerId=null;
    }
    for(const job of state.furnitureRestoration.jobs)job.restored=true;
    updateMission(0);`);
  assert.equal(game.run('state.girls.legoStage'), 'gathering');
  assert.equal(game.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(held)}).carriedBy`), 'lucy',
    'Mandatory transition preserves the cat already in Lucy’s hands.');
  assert.deepEqual(game.json(`({x:state.cats.cats.find(cat=>cat.id===${JSON.stringify(held)}).x,
    y:state.cats.cats.find(cat=>cat.id===${JSON.stringify(held)}).y})`),
  { x: carriedAtTransition.x, y: carriedAtTransition.y }, 'Requesting Lego cannot teleport or drop the cat.');
  game.until('state.status==="playing" && state.girls.legoStage==="out"', 120, fps);
  assert.equal(game.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(held)}).mode`), 'busy-in-room');
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="playing")'), true);
  assert.equal(game.run('state.catChallenge.phase'), 'waiting-for-lego');
  const delivered = game.json('state.catChallenge.deliveredIds');
  game.advance(3, fps);
  assert.deepEqual(game.json('state.catChallenge.deliveredIds'), delivered, 'Lucy does not abandon the mandatory Lego play to collect another cat.');
  assert.equal(game.run('state.cats.cats.some(cat=>cat.carriedBy==="lucy")'), false);
  game.run(`Object.assign(state.player,state.girls.config.playerSpawn,{
    facing:{...state.girls.config.playerFacing},action:null,velocity:{x:0,y:0}});
    // The optional-job fixture resumes after Stilton's automatic gate. Keep
    // its active girls to exercise subsequent real F and Lucy cat transport.
    Object.assign(state.legoChapter,{phase:'sweep',currentSubtaskId:'lego-sweep',fartUnlocked:true});
    state.girls.fartUnlocked=true`);
  game.key('f'); game.advance(FART_EMIT_TIME + .04, fps); game.keyUp('f');
  game.until('state.girls.girls.find(girl=>girl.id==="lucy").leftPlayArea', 20, fps);
  game.run('leaveCatEncounter()');
  game.until('state.catChallenge.complete', 240, fps);
  assert.equal(game.run('state.catChallenge.deliveredIds.length'), 3);
  assert.equal(game.run('state.cats.cats.every(cat=>cat.mode==="busy-in-room" && !cat.carriedBy)'), true);
  assert.equal(game.run('state.catChallenge.recruitmentCount'), 1, 'Mandatory work resumes the existing optional collection without a second B.');
}

console.log('Optional cat challenge PASS: three distinct real slowdown encounters, finite visible B, optional panel/hints and main-task isolation, physical collection and persistent busy ownership, mandatory Lego handoff/resume, pressure-free completion and restart at 30/60/120 fps.');
