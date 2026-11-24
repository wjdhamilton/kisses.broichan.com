import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { GIRLS_PROTOTYPE } from '../src/girls-encounter.js';

async function libraryGame(point) {
  const game = await gameHarness('?stage=lego');
  game.run(`state.catChallenge.available=true;state.catChallenge.recruited=true;
    state.cats.cats.forEach((cat,index)=>Object.assign(cat,{
      mode:'busy-in-room',busy:true,busyActivity:'lucy-bedroom',surface:'floor',
      carriedBy:null,cuddledByLucy:false,reservedByLucy:false,
      x:340+index*30,y:1357,route:[],routeTarget:null}));
    updateCatChallenge(state.catChallenge,{cats:state.cats});
    Object.assign(state.player,${JSON.stringify(point)},{velocity:{x:0,y:0}});
    globalThis.pushProp=state.looseItems.find(item=>item.id==='house-teacup');
    Object.assign(pushProp,{state:'loose',ownerId:null,position:{x:state.player.x,y:state.player.y}});
    if(!claimItem(state.player,pushProp,'player'))throw new Error('Real carried-item fixture failed');
    if(!canStandAt(state.player.x,state.player.y,state.player.radius))throw new Error('Push fixture is not clear floor');`);
  return game;
}

function checkBodies(game, previous, fps) {
  assert.equal(game.run('state.girls.girls.every(girl=>Number.isFinite(girl.x)&&Number.isFinite(girl.y))'),true);
  assert.equal(game.run(`state.girls.girls.some(girl=>Math.hypot(
    girl.x-state.player.x,girl.y-state.player.y)<girl.radius+state.player.radius-.001)`), false,
  'Approach and paired motion preserve full physical bodies.');
  const player = game.json('({x:state.player.x,y:state.player.y})');
  assert.ok(Math.hypot(player.x-previous.x,player.y-previous.y)
    <= GIRLS_PROTOTYPE.playCirclePushSpeed/fps+.001, 'A push moves continuously without teleporting.');
  assert.equal(game.run('pushProp.ownerId'), 'player');
  assert.equal(game.run('state.player.carryingId'), 'house-teacup');
  assert.equal(game.run('state.catChallenge.deliveredIds.length'), 3);
  assert.equal(game.run('state.cats.cats.every(cat=>cat.mode==="busy-in-room"&&!cat.carriedBy)'), true);
  return player;
}

for (const fps of [30,60,120]) {
  // Julia's old seat overlapped this approach from the passage. Her marked
  // seat above the reading chair leaves room to enter and be pushed back out.
  const eastEntry = { x: 222, y: 1820 };
  const east = await libraryGame(eastEntry);
  const seat = east.json(`(() => {
    const julia = state.girls.girls.find(girl => girl.id==='julia');
    return { x: julia.x, y: julia.y, clear: canAutonomousStand(julia, julia) };
  })()`);
  assert.equal(seat.x, 110);
  assert.ok(Math.abs(seat.y - 1788.3333333333335) < .001 && seat.clear,
    'Julia plays at the marked, clear seat west of the Lego and north of the reading chair.');
  let eastPosition = eastEntry;
  for (let frame = 0; frame < fps * 3 && east.run("state.legoChapter.phase==='try'"); frame++) {
    east.advance(1/fps, fps);
    eastPosition = checkBodies(east, eastPosition, fps);
  }
  assert.equal(east.run('state.legoChapter.phase'), 'find');
  assert.equal(east.run('state.girls.lastPlayCircleRelease?.finished'), true);
  assert.equal(east.run('state.girls.playCircleIntrusions'), 1);
  assert.ok(eastPosition.x > eastEntry.x + 8, 'The shove sends Broichan toward the open east passage.');

  // Both edges reproduced the alternating blocked-push loop in the applied
  // layout. The south point is just inside the wall's clearance (the HUD
  // rounds it to y1853). Nearby angular openings must result in a real shove.
  for (const position of [{ x: 213, y: 1770 }, { x: 213, y: 1852.5 }]) {
    const edge = await libraryGame(position);
    let previous = position;
    for (let frame = 0; frame < fps * 5 && edge.run("state.legoChapter.phase==='try'"); frame++) {
      edge.advance(1/fps, fps);
      previous = checkBodies(edge, previous, fps);
      assert.equal(edge.run('solids.some(solid=>circleTouchesSolid(state.player.x,state.player.y,state.player.radius,solid))'),
        false, 'The shove clears the accepted wall and furniture footprints.');
    }
    assert.equal(edge.run('state.girls.lastPlayCircleRelease?.finished'), true,
      'A clear narrow exit needs a completed physical push even with no player input.');
    assert.equal(edge.run('state.legoChapter.phase'), 'find');
    edge.run('skipStory()');
    edge.until('state.legoChapter.scentTrail.length>1', 4, fps);
    edge.key('c');
    edge.advance(.4, fps);
    const scent = edge.json('visibleStiltonScent()');
    assert.deepEqual(edge.json('({x:state.player.x,y:state.player.y})'), previous,
      'Holding C by itself leaves Broichan at the actual narrow release point.');
    assert.deepEqual(scent[0], previous, 'The scent should start at the actual narrow release point.');
    assert.deepEqual(scent.at(-1), edge.json('state.legoChapter.hamper'));
    edge.keyUp('c');
    assert.deepEqual(edge.json('visibleStiltonScent()'), []);
  }

  for (const position of [{ x: 132, y: 1810 }, { x: 151, y: 1883 }, { x: 208, y: 1856 }]) {
    const corner = await libraryGame(position);
    const seats = corner.json('state.girls.girls.map(({id,x,y})=>({id,x,y}))');
    let approached = false, shovedFromSide = false, previous = position;
    for (let frame = 0; frame < fps * 5 && corner.run("state.legoChapter.phase==='try'"); frame++) {
      corner.advance(1/fps, fps);
      previous = checkBodies(corner, previous, fps);
      const push = corner.json(`state.girls.playCirclePush && (() => {
        const {girlId,phase,grip,direction}=state.girls.playCirclePush;
        const girl=state.girls.girls.find(girl=>girl.id===girlId);
        return {girlId,phase,grip,direction,x:girl.x,y:girl.y};
      })()`);
      if (push?.phase === 'approaching') {
        const seat = seats.find(seat => seat.id === push.girlId);
        approached ||= Math.hypot(push.x-seat.x, push.y-seat.y) > 1;
        assert.deepEqual(previous, position, 'The girl walks to her grip while Broichan stays still.');
      }
      if (push?.phase === 'pushing') {
        shovedFromSide ||= Math.abs(push.grip.direction.x*push.direction.y - push.grip.direction.y*push.direction.x) > 0.05;
      }
      assert.ok(corner.run(`canStandAt(state.player.x,state.player.y,state.player.radius,
        {ignoredGirlId:state.girls.playCirclePush?.girlId ?? state.girls.lastPlayCircleRelease?.girlId})`),
        'Every corner shove step fits the accepted layout.');
    }
    const release = corner.json('state.girls.lastPlayCircleRelease');
    assert.equal(corner.run('state.legoChapter.phase'), 'find', `No-input recovery at ${position.x},${position.y}`);
    assert.ok(approached && release?.contacted && release.moved > 0 && release.finished);
    if (position.x !== 208) assert.ok(shovedFromSide, 'The girl uses a grip beside the dog’s line of travel.');
    assert.equal(corner.run('state.girls.playCircleIntrusions'), 1, 'The corner does not cause an abort-and-reclaim loop.');
  }

  const centre = await libraryGame({x:163.33333333333334,y:1818.3333333333335});
  centre.advance(1/fps,fps);
  assert.ok(centre.run('state.girls.playCirclePush'), 'Standing in the centre of the Lego is an intrusion.');
  centre.until("state.legoChapter.phase==='find'", 4, fps);
  assert.equal(centre.run('state.girls.lastPlayCircleRelease.finished'), true,
    'A central intrusion needs a real completed shove before the search opens.');
  const searchEvents = centre.json('state.legoChapter.events');
  centre.run('skipStory();Object.assign(state.player,{x:200,y:1810,velocity:{x:0,y:0}})');
  centre.key('Shift'); centre.key('d'); centre.advance(1/fps,fps);
  assert.ok(centre.run('state.girls.playCirclePush'),
    'Running back into the middle during hamper search must still provoke a push.');
  centre.keyUp('d'); centre.keyUp('Shift');
  centre.until('!state.girls.playCirclePush', 8, fps);
  assert.equal(centre.run('state.girls.lastPlayCircleRelease.finished'), true);
  assert.equal(centre.run('state.girls.playCirclePushFinishedCount'), 2);
  assert.equal(centre.run('state.legoChapter.phase'), 'find');
  assert.deepEqual(centre.json('state.legoChapter.events'), searchEvents,
    'A repeated refusal cannot replay panels, rediscover the hamper or alter objective progress.');

  const cheeseRetry = await libraryGame({x:188,y:1798});
  cheeseRetry.run("state.legoChapter.phase='retry';state.legoChapter.lastResult='eating-wall-hits'");
  cheeseRetry.advance(1/fps,fps);
  assert.ok(cheeseRetry.run('state.girls.playCirclePush'),
    'The girls also keep guarding the Lego during a local cheese retry.');
  assert.equal(cheeseRetry.run('girlsFartAvailable(state.girls)'), false);

  const retry = await libraryGame({x:162,y:1794});
  retry.run('globalThis.actualRouteRequest=navigationQueue.request;navigationQueue.request=()=>({status:"pending"})');
  retry.advance(1/fps,fps);
  retry.until('!state.girls.playCirclePush', GIRLS_PROTOTYPE.playCircleApproachWaitLimit+.1, fps);
  assert.equal(retry.run('state.girls.lastPlayCircleRelease.finished'), false);
  const failedGirl = retry.run('state.girls.lastPlayCircleRelease.girlId');
  retry.run('navigationQueue.request=actualRouteRequest');
  const releaseGrace = retry.run('state.girls.playCircleReleaseRemaining');
  retry.advance(Math.max(0,releaseGrace-1/fps), fps);
  assert.equal(retry.run('state.girls.playCircleIntrusions'), 1,
    'A blocked approach must release control throughout the configured grace.');
  assert.equal(retry.run('playerControlLocked()'),false);
  assert.ok(retry.run(`Math.hypot(state.player.x-state.girls.playCircle.centre.x,
    state.player.y-state.girls.playCircle.centre.y)<state.girls.playCircle.radius`),
    'The failed approach leaves the stationary test dog inside the Lego.');
  retry.until("state.legoChapter.phase==='find'", 8, fps);
  assert.equal(retry.run('state.girls.playCircleIntrusions'), 2,
    'An idle dog inside is retried automatically without moving or crossing an edge.');
  assert.equal(retry.run('state.girls.lastPlayCircleRelease.finished'), true);
  assert.notEqual(retry.run('state.girls.lastPlayCircleRelease.girlId'),failedGirl,
    'Another available girl gets the next checked approach after a failed handhold.');

  const returning = await libraryGame({x:188,y:1798});
  returning.run("state.legoChapter.phase='return';state.legoChapter.returnRemaining=.1");
  returning.advance(1/fps,fps);
  assert.ok(returning.run('state.girls.playCirclePush'), 'The girls keep guarding during the countdown.');
  assert.equal(returning.run('state.legoChapter.waiting'),false, 'Trespassing cannot become a safe waiting pose.');
  returning.until('state.legoChapter.automaticFarts===1',.2,fps);
  assert.equal(returning.run('state.girls.playCirclePush'),null,
    'The mega-fart interrupts a real active push when it sends that girl away.');
  assert.equal(returning.run('girlsFartAvailable(state.girls)'),true);
  assert.equal(returning.run('state.girls.girls.every(girl=>girl.mode==="reacting")'),true);

  // The old axis-only goal join searched roughly 180,000 work units and left
  // Elizabeth waiting for over twelve seconds before aborting this real spot.
  const game = await libraryGame({x:150,y:1800});
  game.advance(1/fps,fps);
  assert.equal(game.run('state.girls.playCirclePush.girlId'), 'julia', 'Julia can take this shove from her new seat.');
  let point = game.json('({x:state.player.x,y:state.player.y})');
  let sawPush = false, frames = 0;
  while (game.run('Boolean(state.girls.playCirclePush)') && frames < fps*3) {
    game.advance(1/fps,fps); frames++;
    sawPush ||= game.run('state.girls.playCirclePush?.phase==="pushing"');
    point = checkBodies(game,point,fps);
    if (game.run('state.girls.playCirclePush?.phase==="pushing"')) {
      assert.equal(game.run('state.girls.girls.find(girl=>girl.id==="julia").waitingForRoute'),false,
        'A moving pusher no longer keeps a stale WAITING label.');
    }
  }
  assert.equal(game.run('Boolean(state.girls.playCirclePush)'), false, 'The nearby approach completes promptly.');
  assert.equal(sawPush, true, 'Julia physically reaches and pushes Broichan.');
  assert.equal(game.run('state.girls.playCircleMustExit'), false);
  assert.ok(game.run(`Math.hypot(state.player.x-state.girls.playCircle.centre.x,
    state.player.y-state.girls.playCircle.centre.y)>=state.girls.playCircle.radius+state.player.radius`));
  assert.ok(game.run('navigationQueue.stats().totalSteps')<2000,
    'The oblique handhold does not expand into a whole-house refinement search.');
  assert.equal(game.run('state.girls.lego.filter(piece=>!piece.tidy).length'),12);
  assert.equal(game.run('state.householdSequence.phase'),'library');

  // This narrow handhold can finish at a higher navigation work rate or be
  // released by the no-progress bound. Neither route may freeze or teleport.
  const narrow = await libraryGame({x:162,y:1794});
  narrow.advance(1/fps,fps);
  let narrowPoint = narrow.json('({x:state.player.x,y:state.player.y})');
  for (let frame=0;frame<fps*8 && narrow.run('Boolean(state.girls.playCirclePush)');frame++) {
    narrow.advance(1/fps,fps);
    narrowPoint=checkBodies(narrow,narrowPoint,fps);
  }
  assert.equal(narrow.run('Boolean(state.girls.playCirclePush)'),false,
    'The real narrow approach must finish or release within a bounded time.');
  assert.equal(narrow.run('playerControlLocked()'),false);
  assert.ok(narrow.run(`state.girls.playCircleMustExit || Math.hypot(
    state.player.x-state.girls.playCircle.centre.x,state.player.y-state.girls.playCircle.centre.y)
    >=state.girls.playCircle.radius+state.player.radius`),
  'A completed push exits the circle; an unavailable approach grants protected release.');
  for(let frame=0;frame<fps*10&&!narrow.run('state.girls.playCirclePushFinishedCount');frame++){
    narrow.advance(1/fps,fps); narrowPoint=checkBodies(narrow,narrowPoint,fps);
  }
  assert.ok(narrow.run('state.girls.playCirclePushFinishedCount')>0,
    'A real narrow approach must recover automatically and eject a stationary dog, not abandon him inside.');
  assert.equal(narrow.run('state.legoChapter.phase'),'find');

  // A duplicate/current-position waypoint is not physical progress. Replans
  // that keep returning it before a blocked leg must not renew the lock.
  const duplicates = await libraryGame({x:162,y:1794});
  duplicates.run(`globalThis.regressionReplans=0;
    navigationQueue.request=(actor)=>{
      // A stale route still ends inside the dog's occupied floor space.
      // The new handhold selector may legitimately make the old goal usable.
      regressionReplans++;return {status:'found',route:[{x:actor.x,y:actor.y},{x:state.player.x,y:state.player.y}]};
    }`);
  duplicates.advance(1/fps,fps);
  const duplicateStart=duplicates.json('({x:state.player.x,y:state.player.y})');
  for(let frame=0;duplicates.run('Boolean(state.girls.playCirclePush)')
    && frame<Math.ceil((GIRLS_PROTOTYPE.playCircleApproachWaitLimit+2)*fps);frame++) {
    duplicates.advance(1/fps,fps);
    assert.deepEqual(checkBodies(duplicates,duplicateStart,fps),duplicateStart);
  }
  assert.ok(duplicates.run('regressionReplans')>=3,'The fixture must exercise repeated zero-waypoint replans.');
  assert.equal(duplicates.run('Boolean(state.girls.playCirclePush)'),false,
    'Zero-distance waypoints cannot reset the no-progress deadline.');
  assert.equal(duplicates.run('state.girls.playCircleMustExit'),true);
  assert.equal(duplicates.run('playerControlLocked()'),false);

  // A genuinely unfinished shared query may wait, but must never hold the
  // player forever. Pause freezes the separate no-progress clock too.
  const pending = await libraryGame({x:162,y:1794});
  pending.run('navigationQueue.request=()=>({status:"pending"})');
  pending.advance(1/fps,fps);
  const start = pending.json('({x:state.player.x,y:state.player.y})');
  pending.run('setControlsOpen(true)');
  const idle = pending.run('state.girls.playCirclePush.approachIdleFor');
  pending.advance(6,fps);
  assert.equal(pending.run('state.girls.playCirclePush.approachIdleFor'),idle);
  pending.run('setControlsOpen(false)');
  const escape = pending.run(`[['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]].find(([,x,y])=>
    canPlayerTraverse(state.player,{x:state.player.x+x*40,y:state.player.y+y*40},state.player.radius))?.[0]`);
  assert.ok(escape);
  pending.key(escape);
  for (let frame=0;pending.run('Boolean(state.girls.playCirclePush)')
    && frame<Math.ceil((GIRLS_PROTOTYPE.playCircleApproachWaitLimit+.1)*fps);frame++) {
    pending.advance(1/fps,fps);
    assert.deepEqual(checkBodies(pending,start,fps),start,'Pending approach cannot move its restrained player.');
  }
  assert.equal(pending.run('Boolean(state.girls.playCirclePush)'),false);
  assert.equal(pending.run('state.girls.playCircleMustExit'),true);
  assert.equal(pending.run('playerControlLocked()'),false);
  pending.advance(.25,fps); pending.keyUp(escape);
  assert.ok(pending.run(`Math.hypot(state.player.x-${start.x},state.player.y-${start.y})`)>10,
    'Held movement resumes when an unavailable approach releases Broichan.');
  assert.equal(pending.run('state.girls.playCircleIntrusions'),1,
    'A failed handhold cannot immediately reclaim him inside the circle.');
}

console.log('Lego push approach PASS: stationary wall and chair recovery, oblique contact, bounded pending release, pause, held-input recovery, no overlap/teleport, carried-item and busy-cat ownership at 30/60/120 fps.');
