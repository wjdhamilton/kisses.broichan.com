import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

async function gapFixture(radius) {
  const game = await gameHarness('?stage=hoover');
  game.run(`{
    navigationQueue.clear(); traffic.clear(); trafficPaths.clear(); navigationStaticCache.clear();
    const originalFloor = hasFloorAt, originalActors = floorActors;
    globalThis.adaptiveBounds = { x: 0, y: 0, width: 204, height: 120 };
    globalThis.adaptiveTarget = { x: 174, y: 90 };
    const bottom = 20+2*${radius}+3;
    globalThis.adaptiveWalls = [
      { id: 'gap-top', type: 'rect', x: 60, y: 0, width: 84, height: 20 },
      { id: 'gap-bottom', type: 'rect', x: 60, y: bottom, width: 84, height: 120-bottom },
    ];
    solids = adaptiveWalls;
    hasFloorAt = (x, y, padding) => x >= padding && x <= 204-padding && y >= padding && y <= 120-padding;
    globalThis.adaptiveActor = { id: 'adaptive-${radius}', mode: 'adaptive-probe', radius: ${radius}, x: 30, y: 90 };
    globalThis.adaptiveBlocker = null;
    floorActors = () => [adaptiveActor, ...(adaptiveBlocker ? [adaptiveBlocker] : [])];
    globalThis.adaptivePlan = (actor, goal, options = {}) => requestActorRoute(actor, goal,
      { ...options, bounds: adaptiveBounds, cellSize: 12 });
    globalThis.restoreAdaptiveWorld = () => { hasFloorAt = originalFloor; floorActors = originalActors; };
    globalThis.pollAdaptive = options => {
      let result = requestActorRoute(adaptiveActor, adaptiveTarget, { bounds: adaptiveBounds, cellSize: 12, ...options });
      let frames = 0, peak = 0;
      while (result.status === 'pending' && frames < 2000) {
        navigationQueue.advance(); frames++;
        peak = Math.max(peak, navigationQueue.stats().lastAdvanceSteps);
        result = requestActorRoute(adaptiveActor, adaptiveTarget, { bounds: adaptiveBounds, cellSize: 12, ...options });
      }
      return { ...result, frames, peak };
    };
  }`);
  return game;
}

for (const radius of [12, 13, 14, 17]) {
  const game = await gapFixture(radius);
  const witness = game.run(`(() => {
    const line = 20+${radius}+1.5;
    const route = [{ x: 30, y: line }, { x: 174, y: line }, adaptiveTarget];
    let previous = adaptiveActor;
    return route.every(point => {
      const clear = canAutonomousTraverse(adaptiveActor, previous, point);
      previous = point; return clear;
    });
  })()`);
  assert.equal(witness, true, 'The synthetic strip must have an independently valid full-body physical route.');
  const coarse = game.json('pollAdaptive({ refine: false, portals: false })');
  assert.equal(coarse.status, 'unreachable', `${radius}: the configured 12-unit grid must miss this off-grid strip.`);
  const refined = game.json('pollAdaptive({})');
  assert.equal(refined.status, 'found', `${radius}: runtime refinement must recover the physically usable strip.`);
  assert.ok(refined.frames > 1, 'Refinement must continue cooperatively across shared-budget frames.');
  assert.ok(refined.peak <= 256);
  assert.equal(game.run(`(() => {
    let from = adaptiveActor;
    return ${JSON.stringify(refined.route)}.every(to => {
      const clear = canAutonomousTraverse(adaptiveActor, from, to);
      from = to; return clear;
    });
  })()`), true, 'Every returned adaptive segment must clear the unchanged geometry and complete body.');
}

async function movingGap(kind) {
  const radius = { forced: 12, cat: 13, carrier: 14, pa: 17 }[kind];
  const game = await gapFixture(radius);
  game.run(`{
    Object.assign(state.player, { x: 1000, y: 1000, action: null, velocity: { x: 0, y: 0 }, forcedReturn: null });
    globalThis.adaptiveKind = '${kind}';
    if (adaptiveKind === 'forced') {
      Object.assign(state.player, { x: 30, y: 90, crawlSpaceId: null });
      Object.assign(state.player, beginRestrictedReturn(state.player, { route: [], safeReturnPoint: adaptiveTarget,
        runSpeed: 355, navigation: { bounds: adaptiveBounds, cellSize: 12 }, watcherId: 'adaptive-qa' }));
      adaptiveActor = state.player;
    } else if (adaptiveKind === 'cat') {
      state.cats = createCatSystem({ cats: [{ id: 'adaptive-cat', label: 'Adaptive cat', spawn: { x: 30, y: 90 },
        initialSurface: 'floor', initialMode: 'wandering', speed: 60, preferredLocations: [], furnitureRestSpots: [],
        cuddleSpot: adaptiveTarget, floorSeconds: [20, 20] }] });
      adaptiveActor = state.cats.cats[0];
      adaptiveActor.routeTarget = { ...adaptiveTarget, kind: 'preferred' };
    } else if (adaptiveKind === 'carrier') {
      const lucy = state.girls.girls.find(girl => girl.id === 'lucy');
      state.girls.girls = [lucy];
      state.girls.config.lucyRoomDestination = adaptiveTarget;
      Object.assign(lucy, { x: 30, y: 90, mode: 'carrying-cat', route: [], routeIndex: 0,
        routeTarget: { ...adaptiveTarget }, pendingRouteReplan: true, roomItemsRemaining: 10000,
        catTask: { targetCatId: 'adaptive-payload', resumeMode: 'tidying' } });
      state.cats = createCatSystem({ cats: [{ id: 'adaptive-payload', label: 'Carried cat', spawn: { x: 30, y: 90 },
        initialSurface: 'floor', furnitureRestSpots: [], preferredLocations: [], cuddleSpot: adaptiveTarget,
        cuddleFurnitureSpot: { id: 'adaptive-perch', furnitureId: 'adaptive-perch', perch: adaptiveTarget,
          accessPoints: [{ ...adaptiveTarget }], facing: { x: 1, y: 0 } } }] });
      Object.assign(state.cats.cats[0], { mode: 'carried', surface: 'carried', carriedBy: 'lucy', reservedByLucy: true });
      adaptiveActor = lucy;
    } else {
      state.family = createFamily({ pa: { spawn: { x: 30, y: 90 } },
        grandma: { arrivalSeconds: Infinity }, granny: { arrivalSeconds: Infinity }, grandpa: { arrivalSeconds: Infinity } });
      Object.assign(state.family.pa, { arrived: true, recruited: true, mode: 'storing', carryingId: 'adaptive-book' });
      globalThis.adaptiveBook = { id: 'adaptive-book', type: 'book', label: 'Book', radius: 11, state: 'carried', ownerId: 'pa',
        correctStorageId: 'adaptive-shelf', position: { x: 30, y: 90 } };
      adaptiveActor = state.family.pa;
    }
    globalThis.tickAdaptive = dt => {
      advanceTraffic(dt); navigationQueue.advance();
      if (adaptiveKind === 'forced') updateForcedReturn(dt);
      else if (adaptiveKind === 'cat') updateCats(state.cats, dt, { solids, planRoute: adaptivePlan, trafficStep,
        canStand: canAutonomousStand, canTraverse: canAutonomousTraverse, blockerAt: dynamicBlockerAt });
      else if (adaptiveKind === 'carrier') updateGirls(state.girls, dt, { player: state.player, playerBusy: true,
        cuddleChaseEnabled: false, cats: state.cats, solids, planRoute: adaptivePlan, trafficStep,
        isWalkable: (p, r) => hasFloorAt(p.x, p.y, r), canActorStand: canAutonomousStand,
        canActorTraverse: canAutonomousTraverse, blockerAt: dynamicBlockerAt });
      else updateFamily(state.family, dt, { player: state.player, items: [adaptiveBook],
        destinations: [{ id: 'adaptive-shelf', accepts: ['book'], radius: 8, position: adaptiveTarget }],
        solids, pressureRunning: false, planRoute: adaptivePlan, trafficStep,
        canStand: canAutonomousStand, canTraverse: canAutonomousTraverse, blockerAt: dynamicBlockerAt });
    };
    globalThis.adaptiveComplete = () => adaptiveKind === 'forced' ? !state.player.forcedReturn
      : adaptiveKind === 'cat' ? adaptiveActor.routeTarget === null
      : adaptiveKind === 'carrier' ? state.cats.cats[0].cuddledByLucy : adaptiveBook.state === 'stored';
    globalThis.auditAdaptiveStep = dt => {
      const before = { x: adaptiveActor.x, y: adaptiveActor.y };
      tickAdaptive(dt);
      const speed = { forced: 355, cat: 60, carrier: 88, pa: 140 }[adaptiveKind];
      if (Math.hypot(adaptiveActor.x-before.x, adaptiveActor.y-before.y) > speed*dt+0.001) return 'speed';
      if (!canAutonomousStand(adaptiveActor, adaptiveActor)) return 'body clearance';
      if (navigationQueue.stats().lastAdvanceSteps > 256) return 'shared budget';
      if (adaptiveKind === 'carrier' && adaptiveActor.mode === 'carrying-cat') {
        const cat = state.cats.cats[0];
        if (cat.carriedBy !== 'lucy' || adaptiveActor.catTask?.targetCatId !== cat.id
          || Math.hypot(cat.x-adaptiveActor.x, cat.y-adaptiveActor.y) > 1.001) return 'cat ownership';
      }
      if (adaptiveKind === 'pa' && adaptiveBook.state === 'carried'
        && (adaptiveBook.ownerId !== 'pa' || adaptiveActor.carryingId !== adaptiveBook.id)) return 'item ownership';
      return null;
    };
  }`);
  return game;
}

for (const fps of [30, 60, 120]) for (const kind of ['forced', 'cat', 'carrier', 'pa']) {
  const game = await movingGap(kind);
  const result = game.json(`(() => {
    let peak = 0;
    for (let frame=0; frame<${30 * fps} && !adaptiveComplete(); frame++) {
      const failure = auditAdaptiveStep(${1 / fps});
      if (failure) return { failure, frame, x: adaptiveActor.x, y: adaptiveActor.y };
      peak = Math.max(peak, navigationQueue.stats().lastAdvanceSteps);
    }
    return { complete: adaptiveComplete(), peak, x: adaptiveActor.x, y: adaptiveActor.y };
  })()`);
  assert.equal(result.failure, undefined, `${fps} fps ${kind}: ${JSON.stringify(result)}`);
  assert.equal(result.complete, true, `${fps} fps ${kind} must physically complete its adaptive route: ${JSON.stringify(result)}`);
  assert.ok(result.peak <= 256);
}

// A live body added after planning must block the narrow passage. Clearing it
// allows the same mandatory carried-cat task to recover through refinement.
{
  const game = await movingGap('carrier');
  game.run('for (let frame=0; frame<1200 && adaptiveActor.pendingRouteReplan; frame++) tickAdaptive(1/60)');
  assert.equal(game.run('adaptiveActor.pendingRouteReplan'), false);
  game.run("adaptiveBlocker = { id: 'late-blocker', mode: 'playing', x: 102, y: 35.5, radius: 13 }");
  const blocked = game.json(`(() => {
    for (let frame=0; frame<120; frame++) {
      const failure = auditAdaptiveStep(1/60);
      if (failure) return { failure, frame };
      if (adaptiveActor.x > adaptiveBlocker.x) return { failure: 'crossed live blocker' };
    }
    return { owner: state.cats.cats[0].carriedBy, target: adaptiveActor.catTask?.targetCatId };
  })()`);
  assert.equal(blocked.failure, undefined);
  assert.equal(blocked.owner, 'lucy');
  assert.equal(blocked.target, 'adaptive-payload');
  game.run('adaptiveBlocker = null');
  const recovered = game.run(`(() => {
    for (let frame=0; frame<1800 && !adaptiveComplete(); frame++) if (auditAdaptiveStep(1/60)) return false;
    return adaptiveComplete();
  })()`);
  assert.equal(recovered, true, 'Removing a late body must recover the original owned cat delivery.');
}

// Shared search work remains bounded even when several actors refine. The
// deterministic clock charges actual collision queries, independent of CPU.
{
  const game = await gapFixture(17);
  const budget = game.json(`(() => {
    let clock = 0;
    performance.now = () => clock;
    const makeCollision = createCollisionWorld;
    createCollisionWorld = (...args) => {
      const world = makeCollision(...args), hits = world.hitsSolid;
      world.hitsSolid = (...query) => { clock += 0.02; return hits(...query); };
      return world;
    };
    const owners = [12,13,14,17].map(radius => ({ id: 'budget-'+radius, mode: 'adaptive-budget', radius, x: 30, y: 90 }));
    floorActors = () => [];
    const done = new Set();
    let peak = 0, milliseconds = 0;
    for (let frame=0; frame<2000 && done.size<owners.length; frame++) {
      for (const actor of owners) if (!done.has(actor.id)) {
        const result = requestActorRoute(actor, adaptiveTarget, { bounds: adaptiveBounds, cellSize: 12 });
        if (result.status !== 'pending') {
          if (result.status !== 'found') return { failure: 'failed search', id: actor.id };
          done.add(actor.id);
        }
      }
      navigationQueue.advance();
      peak = Math.max(peak, navigationQueue.stats().lastAdvanceSteps);
      milliseconds = Math.max(milliseconds, navigationQueue.stats().lastAdvanceMs);
    }
    return { done: done.size, peak, milliseconds };
  })()`);
  assert.equal(budget.failure, undefined);
  assert.equal(budget.done, 4);
  assert.ok(budget.peak > 0 && budget.peak <= 256);
  assert.ok(budget.milliseconds <= 2.021, `All adaptive phases must share the two-millisecond query budget: ${JSON.stringify(budget)}`);
}

{
  const game = await gapFixture(17);
  game.run('requestActorRoute(adaptiveActor, adaptiveTarget, { bounds: adaptiveBounds }); navigationQueue.advance()');
  game.run('setControlsOpen(true)');
  const paused = game.json('navigationQueue.stats()');
  game.advance(1);
  assert.deepEqual(game.json('navigationQueue.stats()'), paused);
  game.run('setControlsOpen(false)');
  const cancelled = game.json(`(() => {
    const before = navigationQueue.stats().cancelled;
    adaptiveActor.mode = 'new-task'; adaptiveActor.navigationGeneration = 1;
    navigationQueue.advance();
    return { before, after: navigationQueue.stats().cancelled, pending: navigationQueue.stats().pending,
      x: adaptiveActor.x, y: adaptiveActor.y };
  })()`);
  assert.equal(cancelled.after, cancelled.before + 1);
  assert.equal(cancelled.pending, 0);
  assert.deepEqual({ x: cancelled.x, y: cancelled.y }, { x: 30, y: 90 });
  game.run(`requestActorRoute(adaptiveActor, adaptiveTarget, { bounds: adaptiveBounds });
    for (let frame=0; frame<1200 && navigationGapRegions.size===0; frame++) navigationQueue.advance()`);
  assert.ok(game.run('navigationGapRegions.size') > 0, 'The lifecycle fixture must reach adaptive gap discovery.');
  assert.ok(game.run('navigationQueue.stats().pending') > 0, 'Geometry refresh must interrupt unfinished adaptive work.');
  game.run('restoreAdaptiveWorld(); refreshRuntimeWorld()');
  assert.equal(game.run('navigationQueue.stats().pending'), 0);
  assert.equal(game.run('navigationGapRegions.size'), 0);
  assert.equal(game.run('navigationPortalFactories.size'), 0);
  game.run('requestActorRoute(state.player, { x: 280, y: 1548 })');
  game.key('r', { shiftKey: true });
  assert.equal(game.run('navigationQueue.stats().pending'), 0);
  assert.equal(game.run('navigationGapRegions.size'), 0);
  assert.equal(game.run('navigationPortalFactories.size'), 0);
}

// Observe actual dynamic query rejections in the accepted narrow corridor.
// Changing a body before a search finishes must invalidate only a genuinely
// stale failed snapshot, while successful searches survive unrelated motion.
async function bodySnapshotFixture({ unrelated = false, alternating = false, phaseMoves = false } = {}) {
  const game = await gameHarness('?stage=hoover');
  game.run(`{
    navigationQueue.clear();
    globalThis.snapshotActor = { id: 'snapshot-query', mode: 'snapshot-query', x: 133, y: 1086, radius: 17 };
    globalThis.snapshotTarget = { x: 315, y: 1830 };
    globalThis.snapshotBodies = [
      { id: 'snapshot-a', mode: 'playing', radius: 14,
        x: ${unrelated ? 1758.3333333333335 : 133}, y: ${unrelated ? 1558.3333333333335 : 1120} },
      ...(${alternating} ? [{ id: 'snapshot-b', mode: 'playing', radius: 14, x: 500, y: 1700 }] : []),
    ];
    floorActors = () => [snapshotActor, ...snapshotBodies];
    globalThis.snapshotQueries = [];
    const search = createRouteSearch;
    createRouteSearch = options => {
      const entry = { touched: [], swapped: false, goal: options.target.x+','+options.target.y, aborts: 0 };
      const frozen = snapshotBodies.map(body => ({ ...body }));
      snapshotQueries.push(entry);
      return search({ ...options, canContinue: () => {
        if (${phaseMoves} && entry.touched.length) {
          const oldBody=snapshotBodies.find(body=>body.id===entry.touched[0]);
          const other=snapshotBodies.find(body=>body!==oldBody);
          Object.assign(oldBody,{x:500,y:1700});Object.assign(other,{x:133,y:1120});
        }
        const proceed=options.canContinue?.() ?? true;
        if (!proceed) entry.aborts++;
        return proceed;
      }, isWalkable: point => {
        const clear = options.isWalkable(point);
        if (!clear && staticActorStand(snapshotActor, point)) for (const body of frozen) {
          if (Math.hypot(point.x-body.x, point.y-body.y) < snapshotActor.radius+body.radius-0.001
            && !entry.touched.includes(body.id)) entry.touched.push(body.id);
        }
        return clear;
      } });
    };
    globalThis.requestSnapshotRoute = () => requestActorRoute(snapshotActor, snapshotTarget,
      { cellSize: 8, connector: 'direct', reach: 2 });
  }`);
  return game;
}

{
  const game = await bodySnapshotFixture();
  const result = game.json(`(() => {
    let route = requestSnapshotRoute(), peak = 0, touchedWhilePending = false;
    const cancelledBefore = navigationQueue.stats().cancelled;
    for (let frame=0; frame<2000 && route.status==='pending'; frame++) {
      navigationQueue.advance();
      peak = Math.max(peak, navigationQueue.stats().lastAdvanceSteps);
      if (!touchedWhilePending && snapshotQueries.some(query=>query.touched.length)) {
        touchedWhilePending = true;
        snapshotBodies[0].x = 500; snapshotBodies[0].y = 1700;
      }
      route = requestSnapshotRoute();
    }
    let from = snapshotActor;
    const clear = route.status==='found' && route.route.every(to=>{
      const valid=canAutonomousTraverse(snapshotActor,from,to);from=to;return valid;
    });
    return { status: route.status, clear, touchedWhilePending, peak,
      cancelled: navigationQueue.stats().cancelled-cancelledBefore,
      x: snapshotActor.x, y: snapshotActor.y };
  })()`);
  assert.equal(result.touchedWhilePending, true, 'The original unfinished search must actually touch the blocking body.');
  assert.equal(result.status, 'found', 'A cleared blocking body must permit a fresh queued query to complete.');
  assert.equal(result.clear, true);
  assert.ok(result.cancelled >= 1 && result.cancelled <= 2, 'Relevant stale-body work must be cancelled with a bounded retry count.');
  assert.ok(result.peak <= 256);
  assert.deepEqual({ x: result.x, y: result.y }, { x: 133, y: 1086 }, 'Query cancellation must not move its actor.');
}

{
  const game = await bodySnapshotFixture({ unrelated: true });
  const result = game.json(`(() => {
    let route=requestSnapshotRoute(), peak=0;
    const before=navigationQueue.stats().cancelled;
    for(let frame=0;frame<2000 && route.status==='pending';frame++) {
      Object.assign(snapshotBodies[0], frame%2 ? {x:1758.3333333333335,y:1558.3333333333335}
        : {x:1726.6666666666667,y:1593.3333333333335});
      navigationQueue.advance();peak=Math.max(peak,navigationQueue.stats().lastAdvanceSteps);
      route=requestSnapshotRoute();
    }
    return {status:route.status,cancelled:navigationQueue.stats().cancelled-before,
      touched:snapshotQueries.some(query=>query.touched.length),peak};
  })()`);
  assert.equal(result.status, 'found');
  assert.equal(result.touched, false, 'The moving body in the boot lobby must be unrelated to this query.');
  assert.equal(result.cancelled, 0, 'Unrelated body movement must not discard an in-flight search.');
  assert.ok(result.peak <= 256);
}

for (const alternating of [false, true]) {
  const game = await bodySnapshotFixture({ alternating });
  const result = game.json(`(() => {
    let route=requestSnapshotRoute(), swaps=0, peak=0;
    const before=navigationQueue.stats().cancelled;
    for(let frame=0;frame<2000 && route.status==='pending';frame++) {
      navigationQueue.advance();peak=Math.max(peak,navigationQueue.stats().lastAdvanceSteps);
      const query=snapshotQueries.at(-1);
      if (${alternating} && query?.touched.length && !query.swapped) {
        query.swapped=true;swaps++;
        const first=snapshotBodies[0],second=snapshotBodies[1];
        const p={x:first.x,y:first.y};Object.assign(first,{x:second.x,y:second.y});Object.assign(second,p);
      }
      route=requestSnapshotRoute();
    }
    return {status:route.status,swaps,peak,cancelled:navigationQueue.stats().cancelled-before,
      touched:snapshotQueries.some(query=>query.touched.length)};
  })()`);
  assert.equal(result.touched, true);
  assert.equal(result.status, 'unreachable', 'A continuously blocked corridor cannot publish a false route.');
  assert.equal(result.cancelled, alternating ? 2 : 0,
    'A stationary blocker needs no retry; alternating blockers must stop at the two-abort limit.');
  if (alternating) assert.ok(result.swaps >= 3, 'The retry cap must be tested after more than two meaningful body changes.');
  assert.ok(result.peak <= 256);
}

{
  const game = await bodySnapshotFixture({ alternating: true, phaseMoves: true });
  const result = game.json(`(() => {
    // Keep the Reading Room goal clear of the piano stool.
    const goals=[{x:315,y:1830},{x:132,y:1660}],terminal=new Map();
    if (!goals.every(goal=>staticActorStand(snapshotActor,goal))) return { invalidGoal: true };
    const before=navigationQueue.stats().cancelled;
    let peak=0;
    for(let frame=0;frame<2500 && terminal.size<goals.length;frame++) {
      // Alternating two concurrent logical queries must retain each query's
      // own retry history rather than replacing one shared last-goal counter.
      const order=frame%2 ? [...goals].reverse() : goals;
      for(const goal of order) if(!terminal.has(goal.x+','+goal.y)) {
        const value=requestActorRoute(snapshotActor,goal,{cellSize:8,connector:'direct',reach:2});
        if(value.status!=='pending')terminal.set(goal.x+','+goal.y,value.status);
      }
      navigationQueue.advance();peak=Math.max(peak,navigationQueue.stats().lastAdvanceSteps);
    }
    const aborts=goals.map(goal=>snapshotQueries.filter(query=>query.goal===goal.x+','+goal.y)
      .reduce((sum,query)=>sum+query.aborts,0));
    const attempts=goals.map(goal=>snapshotQueries.filter(query=>query.goal===goal.x+','+goal.y).length);
    return {terminal:[...terminal.values()],aborts,attempts,peak,
      cancelled:navigationQueue.stats().cancelled-before};
  })()`);
  assert.equal(result.invalidGoal, undefined);
  assert.deepEqual(result.terminal, ['unreachable', 'unreachable'], 'Both continuously blocked logical queries must terminate.');
  assert.deepEqual(result.aborts, [2, 2], 'Switching pending goals must preserve the independent two-abort limit for each.');
  assert.equal(result.cancelled, 4);
  assert.ok(result.attempts.every(count=>count>=3), 'Both goals must exercise the retry limit rather than avoiding the phase hook.');
  assert.ok(result.peak <= 256);
}

// Accepted-layout routes are nonregression witnesses, not claimed examples of
// a broken coarse default. Keep the actual doorway and desk geometry intact.
{
  const game = await gameHarness('?stage=hoover');
  const routes = game.json(`(() => {
    floorActors = () => [];
    const fixtures = [
      { start: { x: 125, y: 1480 }, target: { x: 125, y: 1555 }, radius: 17 },
      { start: { x: 133, y: 1086 }, target: { x: 133, y: 1009 }, radius: 14 },
      { start: { x: 125, y: 1350 }, target: { x: 125, y: 1548.3333333333335 }, radius: 12 },
      ...[...concealmentById.values()].filter(zone => zone.partialBedCrawl).map(zone => ({
        start: { ...zone.entries[1].point }, target: { ...restrictedRegions[0].forcedReturn.safeReturnPoint }, radius: 12,
      })),
    ];
    return fixtures.map((fixture, index) => {
      const actor = { id: 'accepted-'+index, mode: 'accepted-probe', radius: fixture.radius, ...fixture.start };
      let result, frames=0;
      do {
        result = requestActorRoute(actor, fixture.target);
        if (result.status === 'pending') { navigationQueue.advance(); frames++; }
      } while (result.status === 'pending' && frames<1200);
      let from=fixture.start;
      const clear=result.status==='found' && result.route.every(to=>{
        const valid=canAutonomousTraverse(actor,from,to);from=to;return valid;
      });
      return { status: result.status, clear };
    });
  })()`);
  for (const result of routes) assert.deepEqual(result, { status: 'found', clear: true });
}

console.log('Adaptive navigation runtime PASS: genuine coarse misses recover under one shared budget, physical actors/forced returns retain ownership at 30/60/120 fps, and live/lifecycle/accepted-geometry checks hold.');
