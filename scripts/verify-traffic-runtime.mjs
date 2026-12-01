import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

async function realCorridor() {
  const game = await gameHarness('?stage=hoover');
  game.until("state.family.hoover.mode === 'warning'", 15);
  game.run(`{
    // Keep Pa on his passes while we audit Master's ordinary patrol speed.
    state.family.config.hooverSpeed = 1;
    Object.assign(state.player, { x: 270, y: 1548, action: null, velocity: { x: 0, y: 0 }, crawlSpaceId: null, forcedReturn: null });
    Object.assign(state.james, { x: 133, y: 1086, mode: 'household-roaming', facing: { x: 0, y: 1 },
      onSofaPhone: false, lyingAmount: 0, route: [], routeTarget: null, replanRemaining: 0 });
    Object.assign(state.james.bedroomWatch, { started: true, waypointIndex: 2, dwellRemaining: 0, blockedSeconds: 0,
      lastSeen: null, report: null, approach: { x: 315, y: 1830 }, approachIndex: 2, routineBag: [4, 0] });
    state.girls.config.furnitureSitChance = 0;
    if (state.girls.config.couchAcrobatics) state.girls.config.couchAcrobatics.chance = 0;
    state.girls.girls = state.girls.girls.filter(girl => girl.id === 'julia');
    Object.assign(state.girls.girls[0], { x: 133, y: 1120, facing: { x: 0, y: -1 }, mode: 'going-to-room',
      route: [{ x: 133, y: 1009 }], routeIndex: 0, routeTarget: { x: 133, y: 1009 }, leftPlayArea: true });
  }`);
  return game;
}

{
  const game = await gameHarness('?stage=hoover');
  const doorway = game.json(`(() => {
    const portal = layers.architecture.doors.find(door => door.id === 'corridor-reading-door').portal;
    const x = portal.x + portal.width/2;
    const from = { x, y: portal.y-20 }, to = { x, y: portal.y+portal.height+20 };
    const middle = { x, y: portal.y+portal.height/2 };
    return { physical: canAutonomousTraverse(state.james, from, to),
      allowed: trafficAreaAllows(state.james, middle), courtesy: canTrafficTraverseStatic(state.james, from, to),
      bedroomAllowed: trafficAreaAllows(state.james, state.bedroomStealth.config.inspection.girls.elizabeth.position) };
  })()`);
  assert.equal(doorway.physical, true, 'The accepted library/corridor doorway must fit James’s actual body.');
  assert.equal(doorway.allowed, true, 'Routine courtesy areas must include their connecting doorway threshold.');
  assert.equal(doorway.courtesy, true, 'James must be able to retreat through the legitimate doorway into the library bay.');
  assert.equal(doorway.bedroomAllowed, false, 'A routine courtesy retreat must still exclude bedrooms.');
}

// On the journey from the sofa James can yield in the threshold he is
// actually standing on. Once inside his routine rooms he stays on duty.
{
  const game = await gameHarness('?stage=hoover');
  const result = game.json(`(() => {
    const james = state.james, rooms = layers.architecture;
    const threshold = rooms.passages.find(p => p.id === 'reading-living-north-passage').rect;
    const midpoint = { x: threshold.x + threshold.width / 2, y: threshold.y + threshold.height / 2 };
    const living = rooms.floorZones.find(room => room.id === 'living-room').rect;
    const sofaRoom = { x: living.x + living.width / 2, y: living.y + living.height / 2 };
    Object.assign(james, midpoint);
    const entering = trafficAreaAllows(james, midpoint) && trafficAreaAllows(james, sofaRoom);
    const bedroom = trafficAreaAllows(james, state.bedroomStealth.config.inspection.girls.julia.position);
    Object.assign(james, state.bedroomStealth.config.watch.waypoints[0].position);
    return { entering, bedroom, backToSofa: trafficAreaAllows(james, sofaRoom) };
  })()`);
  assert.deepEqual(result, { entering: true, bedroom: false, backToSofa: false });
}

// Keep the real accepted corridor and both actors' real tasks. Audit the
// swept bodies as well as frame endpoints while shared right-of-way runs.
for (const fps of [30, 60, 120]) {
  const game = await realCorridor();
  const result = game.json(`(() => {
    const james = state.james, julia = state.girls.girls[0];
    let passed = false, resumed = false, leases = false;
    for (let frame = 0; frame < ${45 * fps}; frame++) {
      const beforeJames = { x: james.x, y: james.y }, beforeJulia = { x: julia.x, y: julia.y };
      update(${1 / fps});
      leases ||= traffic.stats().active.some(lease => [lease.winnerId, lease.loserId].includes('james')
        && [lease.winnerId, lease.loserId].includes('julia'));
      for (const [actor, before, speed] of [[james, beforeJames, 125], [julia, beforeJulia, 88]]) {
        if (Math.hypot(actor.x-before.x, actor.y-before.y) > speed/${fps}+0.001) return { failure: 'speed', frame, id: actor.id };
        if (solids.some(solid => sweptCircleTouchesSolid(before, actor, actor.radius-0.001, solid))
          || !canAutonomousStand(actor, actor)) return { failure: 'body clearance', frame, id: actor.id };
      }
      if (sweptCircleTouchesSolid({ x: beforeJames.x-beforeJulia.x, y: beforeJames.y-beforeJulia.y },
        { x: james.x-julia.x, y: james.y-julia.y }, james.radius-0.001,
        { type: 'circle', x: 0, y: 0, radius: julia.radius-0.001 })) return { failure: 'actor sweep', frame };
      passed ||= julia.y < 1040;
      resumed ||= james.mode === 'household-task' && james.bedroomWatch.waypointIndex === 2;
      if (passed && resumed) return { passed, resumed, leases, elapsed: (frame+1)/${fps} };
    }
    return { passed, resumed, leases };
  })()`);
  assert.equal(result.failure, undefined, `${fps} fps real corridor: ${JSON.stringify(result)}`);
  assert.equal(result.passed, true, 'Julia must finish her original northbound passage.');
  assert.equal(result.resumed, true, 'James must resume his original books task.');
  assert.equal(result.leases, true, 'The real opposing corridor must use shared coordination.');
}

// A deliberately small hall has broad bays at both ends and a narrow neck.
// Only geometry and starting inputs are synthetic; the family/girl ownership,
// navigation queue, traffic runtime and movement controllers remain real.
async function loadedPair(reverse = false, flow = 'opposite') {
  const game = await gameHarness('?stage=hoover');
  game.run(`{
    traffic.clear(); trafficPaths.clear(); navigationQueue.clear(); navigationStaticCache.clear();
    globalThis.trafficWalls = [
      { type: 'rect', x: 20, y: 70, width: 10, height: 520 },
      { type: 'rect', x: 220, y: 70, width: 10, height: 520 },
      { type: 'rect', x: 20, y: 70, width: 210, height: 10 },
      { type: 'rect', x: 20, y: 580, width: 210, height: 10 },
      { type: 'rect', x: 30, y: 280, width: 70, height: 50 },
      { type: 'rect', x: 150, y: 280, width: 70, height: 50 },
    ];
    solids = trafficWalls;
    const originalFloor = hasFloorAt, originalActors = floorActors;
    hasFloorAt = (x, y, radius) => x >= 30+radius && x <= 220-radius && y >= 80+radius && y <= 580-radius;
    globalThis.trafficSweepCount = 0;
    const traverse = canAutonomousTraverse;
    canAutonomousTraverse = (actor, from, to, options) => {
      const clear = traverse(actor, from, to, options);
      if (clear) {
        trafficSweepCount++;
        if (trafficWalls.some(solid => sweptCircleTouchesSolid(from, to, actor.radius-0.001, solid))) {
          throw new Error('An accepted runtime movement segment clips the hall walls.');
        }
      }
      return clear;
    };
    globalThis.restoreTrafficRuntime = () => {
      hasFloorAt = originalFloor; floorActors = originalActors; canAutonomousTraverse = traverse;
    };
    Object.assign(state.player, { x: 1000, y: 1000, velocity: { x: 0, y: 0 }, action: null, forcedReturn: null });
    state.james = null; state.lorna = null;
    state.family = createFamily({ pa: { spawn: { x: 125, y: ${flow === 'same' ? 230 : flow === 'clear' ? 150 : reverse ? 320 : 285} } },
      grandma: { arrivalSeconds: Infinity }, granny: { arrivalSeconds: Infinity }, grandpa: { arrivalSeconds: Infinity } });
    Object.assign(state.family.pa, { arrived: true, recruited: true, mode: 'storing' });
    const pa = state.family.pa;
    const paGoal = { x: 125, y: ${flow === 'same' || reverse ? 120 : 520} };
    globalThis.trafficBook = { id: 'traffic-book', label: 'Book', type: 'book', radius: 7,
      state: 'carried', ownerId: 'pa', correctStorageId: 'traffic-shelf', position: { x: pa.x, y: pa.y } };
    pa.carryingId = trafficBook.id;
    globalThis.trafficDestinations = [{ id: 'traffic-shelf', accepts: ['book'], radius: 25, position: paGoal }];
    const lucy = state.girls.girls.find(girl => girl.id === 'lucy');
    state.girls.girls = [lucy];
    state.girls.config.furnitureSitChance = 0;
    state.girls.config.couchAcrobatics = null;
    const goal = { x: 125, y: ${flow === 'same' ? 120 : reverse ? 520 : 120} };
    state.girls.config.lucyRoomDestination = goal;
    Object.assign(lucy, { x: 125, y: ${flow === 'same' ? 285 : flow === 'clear' ? 480 : reverse ? 285 : 320},
      mode: 'carrying-cat', route: [{ ...goal }], routeIndex: 0, routeTarget: { ...goal },
      routeReplanRemaining: 0, roomItemsRemaining: 10000,
      catTask: { targetCatId: 'traffic-cat', resumeMode: 'tidying' } });
    state.cats = createCatSystem({ cats: [{ id: 'traffic-cat', label: 'Traffic cat', spawn: { x: lucy.x, y: lucy.y },
      initialSurface: 'floor', furnitureRestSpots: [], preferredLocations: [], cuddleSpot: goal,
      cuddleFurnitureSpot: { id: 'traffic-perch', furnitureId: 'traffic-perch', perch: goal,
        accessPoints: [{ ...goal }], facing: { x: 1, y: 0 } } }] });
    Object.assign(state.cats.cats[0], { mode: 'carried', surface: 'carried', carriedBy: 'lucy', reservedByLucy: true });
    floorActors = () => [state.player, state.family.pa, ...state.girls.girls];
    globalThis.trafficFamilyContext = { player: state.player, items: [trafficBook], destinations: trafficDestinations,
      solids, pressureRunning: false, canStand: canAutonomousStand, canTraverse: canAutonomousTraverse,
      planRoute: requestActorRoute, trafficStep, blockerAt: dynamicBlockerAt };
    globalThis.tickLoadedTraffic = dt => {
      advanceTraffic(dt); navigationQueue.advance();
      updateGirls(state.girls, dt, { player: state.player, playerBusy: true, cuddleChaseEnabled: false,
        cats: state.cats, solids, isWalkable: (p, r) => hasFloorAt(p.x, p.y, r),
        planRoute: requestGirlRoute, trafficStep, canActorStand: canAutonomousStand,
        canActorTraverse: canAutonomousTraverse, blockerAt: dynamicBlockerAt });
      updateFamily(state.family, dt, trafficFamilyContext);
    };
  }`);
  return game;
}

for (const fps of [30, 60, 120]) {
  for (const reverse of [false, true]) {
    const game = await loadedPair(reverse);
    const result = game.json(`(() => {
      const pa = state.family.pa, lucy = state.girls.girls[0], cat = state.cats.cats[0];
      let leases = false, aged = false, retreat = false;
      for (let frame = 0; frame < ${20 * fps}; frame++) {
        const beforePa = { x: pa.x, y: pa.y }, beforeLucy = { x: lucy.x, y: lucy.y };
        tickLoadedTraffic(${1 / fps});
        const stats = traffic.stats();
        leases ||= stats.active.length > 0;
        aged ||= Object.values(stats.waitingAges).some(age => age >= 0.45);
        retreat ||= trafficPaths.size > 0;
        for (const [actor, before, speed] of [[pa, beforePa, 140], [lucy, beforeLucy, 88]]) {
          if (Math.hypot(actor.x-before.x, actor.y-before.y) > speed/${fps}+0.001) return { failure: 'speed', frame, id: actor.id };
          // Family movement substeps recovered frames and may turn inside one
          // outer frame. The wrapped traversal hook audits its actual swept
          // segments; a chord between outer endpoints is not that path.
          if (!canAutonomousStand(actor, actor)) return { failure: 'body clearance', frame, id: actor.id,
              before, after: { x: actor.x, y: actor.y }, stand: canAutonomousStand(actor, actor),
              wall: trafficWalls.find(solid => sweptCircleTouchesSolid(before, actor, actor.radius-0.001, solid)),
              blocker: dynamicBlockerAt(actor, actor)?.id, traffic: stats };
        }
        if (sweptCircleTouchesSolid({ x: beforePa.x-beforeLucy.x, y: beforePa.y-beforeLucy.y },
          { x: pa.x-lucy.x, y: pa.y-lucy.y }, pa.radius-0.001,
          { type: 'circle', x: 0, y: 0, radius: lucy.radius-0.001 })) return { failure: 'actor sweep', frame };
        if (trafficBook.state === 'carried' && (pa.carryingId !== trafficBook.id || trafficBook.ownerId !== 'pa')) return { failure: 'item ownership', frame };
        if (lucy.mode === 'carrying-cat' && (cat.carriedBy !== 'lucy' || lucy.catTask?.targetCatId !== cat.id)) return { failure: 'cat ownership', frame };
        if (trafficBook.state === 'stored' && cat.cuddledByLucy) return { leases, aged, retreat, complete: true,
          sweeps: trafficSweepCount, elapsed: (frame+1)/${fps} };
      }
      return { complete: false, leases, aged, retreat, pa: { x: pa.x, y: pa.y, mode: pa.mode },
        lucy: { x: lucy.x, y: lucy.y, mode: lucy.mode }, traffic: traffic.stats() };
    })()`);
    assert.equal(result.failure, undefined, `${fps} fps loaded pair reverse=${reverse}: ${JSON.stringify(result)}`);
    assert.equal(result.leases, true);
    assert.equal(result.aged, true, 'Blocked walkers must accrue waiting age.');
    assert.equal(result.retreat, true, 'Passing must include a separate physical courtesy path.');
    assert.ok(result.sweeps > 0, 'Real collision-checked movement segments must be audited.');
    assert.equal(result.complete, true, `Both aged tasks must progress without starvation: ${JSON.stringify(result)}`);
  }

  for (const flow of ['same', 'clear']) {
    const game = await loadedPair(false, flow);
    game.run(`for (let frame=0; frame<${Math.ceil(fps * 0.25)}; frame++) tickLoadedTraffic(${1 / fps})`);
    assert.equal(game.run('traffic.stats().leases'), 0, `${flow} flow must not acquire unnecessary right-of-way.`);
  }
}

// Isolate execution pace from queue waiting. Pa receives one already-clear
// straight courtesy segment, while the other walker renews its stationary
// intent. Recovered family substeps must spend the full outer-frame allowance.
for (const fps of [30, 60, 120]) {
  const game = await loadedPair();
  const pace = game.json(`(() => {
    const pa = state.family.pa, lucy = state.girls.girls[0];
    for (let frame=0; frame<120 && traffic.decision(pa)?.kind !== 'retreat'; frame++) tickLoadedTraffic(1/60);
    const decision = traffic.decision(pa);
    if (!decision || decision.kind !== 'retreat' || !canAutonomousTraverse(pa, pa, decision.point)) return { unavailable: true };
    trafficPaths.set(pa, { leaseId: decision.leaseId, route: [{ ...decision.point }], index: 0,
      retry: 0, frame: -1, secondsLeft: 0 });
    const before = { x: pa.x, y: pa.y };
    const travelledBefore = pa.travelledDistance;
    for (let frame=0; frame<${fps / 5}; frame++) {
      advanceTraffic(${1 / fps}); navigationQueue.advance();
      trafficStep(lucy, lucy.routeTarget, ${1 / fps}, 88);
      updateFamily(state.family, ${1 / fps}, trafficFamilyContext);
    }
    const after = { x: pa.x, y: pa.y };
    for (let duplicate=0; duplicate<3; duplicate++) trafficStep(pa, pa.routeTarget, ${1 / fps}, 140, 2);
    return { distance: Math.hypot(after.x-before.x, after.y-before.y),
      travelled: pa.travelledDistance-travelledBefore,
      extra: Math.hypot(pa.x-after.x, pa.y-after.y), owner: trafficBook.ownerId, mode: pa.mode };
  })()`);
  assert.equal(pace.unavailable, undefined, 'The pace fixture needs a real clear courtesy lease.');
  assert.ok(Math.abs(pace.distance - 140 * 0.2) < 0.00001, `${fps} fps: courtesy movement must retain Pa’s full walking pace: ${JSON.stringify(pace)}`);
  assert.ok(Math.abs(pace.travelled - pace.distance) < 0.00001);
  assert.equal(pace.extra, 0, 'Duplicate movement callbacks must not spend the outer-frame time twice.');
  assert.equal(pace.owner, 'pa');
  assert.equal(pace.mode, 'storing');
}

// Pause, geometry refresh and Restart must cleanly bound temporary courtesy
// state. These use the real game's UI gate and lifecycle operations.
{
  const game = await loadedPair();
  game.run('for (let frame=0; frame<120 && !trafficPaths.size; frame++) tickLoadedTraffic(1/60)');
  assert.ok(game.run('trafficPaths.size') > 0);
  game.run('setControlsOpen(true)');
  const paused = game.json('({ traffic: traffic.stats(), queue: navigationQueue.stats(), paths: [...trafficPaths.values()] })');
  game.advance(1);
  assert.deepEqual(game.json('({ traffic: traffic.stats(), queue: navigationQueue.stats(), paths: [...trafficPaths.values()] })'), paused);
  game.run('setControlsOpen(false); refreshRuntimeWorld()');
  assert.equal(game.run('traffic.stats().leases'), 0);
  assert.equal(game.run('trafficPaths.size'), 0);
  assert.equal(game.run('navigationQueue.stats().pending'), 0);
  game.run('restoreTrafficRuntime()');
  game.key('r', { shiftKey: true });
  assert.equal(game.run('traffic.stats().leases'), 0);
  assert.equal(game.run('trafficPaths.size'), 0);
}

{
  const game = await realCorridor();
  game.until("traffic.stats().active.some(lease => [lease.winnerId, lease.loserId].includes('james')"
    + "&& [lease.winnerId, lease.loserId].includes('julia'))", 8);
  const oldIds = game.json("traffic.stats().active.filter(lease => [lease.winnerId, lease.loserId].includes('james')).map(lease => lease.leaseId)");
  assert.equal(game.run("callJamesFromGirl(state.james, state.girls.girls[0], { x: 145, y: 950 })"), true);
  game.advance(1 / 60);
  assert.equal(game.run('state.james.mode'), 'hearing-girl-call');
  assert.equal(game.run('trafficPaths.has(state.james)'), false, 'A new report must cancel James’s old courtesy path.');
  assert.equal(game.run(`traffic.stats().active.some(lease => ${JSON.stringify(oldIds)}.includes(lease.leaseId))`), false);
  const dog = game.json('({ x: state.player.x, y: state.player.y })');
  assert.equal(game.run('trafficStep(state.player, { x: 125, y: 950 }, 1/60, 355)'), false,
    'Manual Broichan must never be assigned autonomous courtesy motion.');
  game.advance(0.5);
  assert.deepEqual(game.json('({ x: state.player.x, y: state.player.y })'), dog);
  game.key('d'); game.advance(0.2); game.keyUp('d');
  assert.ok(game.run(`state.player.x > ${dog.x}`), 'Real movement input must continue to control Broichan.');
  const report = game.json(`(() => {
    for (let frame=0; frame<30*60 && state.james.mode !== 'checking-girl-report'; frame++) {
      update(1/60);
      if (traffic.stats().active.some(lease => ${JSON.stringify(oldIds)}.includes(lease.leaseId))) return { resurrected: true };
      if (!canAutonomousStand(state.james, state.james)) return { unsafe: true };
    }
    return { mode: state.james.mode, x: state.james.x, y: state.james.y,
      originalTask: state.james.bedroomWatch.waypointIndex };
  })()`);
  assert.equal(report.resurrected, undefined, 'Superseded courtesy work must stay cancelled while the new report is answered.');
  assert.equal(report.unsafe, undefined);
  assert.equal(report.mode, 'checking-girl-report');
  assert.ok(Math.hypot(report.x-145, report.y-950) < 3, 'James must reach the new observed spot.');
  assert.equal(report.originalTask, 2, 'The unfinished books task must remain available after the report.');
}

console.log('Traffic runtime PASS: real corridor and reversed loaded family/girl passages, swept-body safety, aged progress, lifecycle/task cleanup and manual player control at 30/60/120 fps.');
