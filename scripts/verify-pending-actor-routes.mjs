import assert from 'node:assert/strict';
import { createCatSystem, reserveCatForLucy, updateCats } from '../src/cat-system.js';
import { createFamily, updateFamily } from '../src/family-system.js';
import {
  callJamesFromGirl, createJames, requestJamesBedroomWatch, updateJames, updateJamesOpening,
} from '../src/james-recruitment.js';
import { circleTouchesSolid, sweptCircleTouchesSolid } from '../src/collision-geometry.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

const point = (x, y) => ({ x, y });
const position = actor => point(actor.x, actor.y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const found = route => ({ status: 'found', route });

for (const fps of [30, 60, 120]) {
  // A pending furniture return must keep its selected perch for longer than
  // the normal blocked-route timeout, and then walk a checked route to it.
  const cats = createCatSystem({ cats: [{
    id: 'pending-cat', label: 'Pending cat', spawn: point(80, 100),
    initialSurface: 'floor', initialTimer: 0, speed: 60,
    preferredLocations: [], cuddleSpot: point(0, 0),
    furnitureRestSpots: [{ id: 'perch', furnitureId: 'chair', perch: point(300, 90),
      accessPoints: [point(300, 100), point(300, 160)], facing: point(1, 0) }],
    floorSeconds: [10, 10], restSeconds: [10, 10],
  }] }, { random: () => 0.5 });
  const cat = cats.cats[0];
  const wall = { type: 'rect', x: 175, y: 65, width: 30, height: 70 };
  let ready = false;
  const requested = [];
  const context = {
    solids: [wall],
    canStand: (actor, p) => !circleTouchesSolid(p.x, p.y, actor.radius, wall),
    canTraverse: (actor, from, to) => !sweptCircleTouchesSolid(from, to, actor.radius, wall),
    planRoute: (_actor, target) => {
      requested.push(position(target));
      return ready ? found([point(80, 160), point(300, 160), { ...target }]) : ROUTE_PENDING;
    },
  };
  for (let frame = 0; frame < 5 * fps; frame += 1) updateCats(cats, 1 / fps, context);
  assert.deepEqual(position(cat), point(80, 100), `${fps} fps: a pending cat must not take a direct fallback.`);
  assert.equal(cat.mode, 'returning-to-furniture');
  assert.equal(cat.blockedFor, 0, 'Search time must not count as a blocked physical route.');
  assert.ok(requested.every(p => p.x === 300 && p.y === 100), 'A pending perch request must not cycle access points.');
  ready = true;
  for (let frame = 0; cat.surface !== 'furniture' && frame < 10 * fps; frame += 1) {
    const before = position(cat);
    updateCats(cats, 1 / fps, context);
    assert.ok(distance(before, cat) <= 60 / fps + 0.001, 'A completed queued route must not teleport a cat.');
    assert.equal(sweptCircleTouchesSolid(before, cat, cat.radius, wall), false,
      'The cat must recheck the queued route against the live wall.');
  }
  assert.equal(cat.surface, 'furniture', `${fps} fps: the completed route must reach the selected perch.`);

  // Reserving a cat supersedes its pending independent activity. A late
  // completion cannot move the reserved cat while Lucy is coming for it.
  cat.surface = 'floor'; cat.mode = 'resting'; cat.activityTimer = 0;
  ready = false;
  updateCats(cats, 1 / fps, context);
  assert.equal(cat.routePending, true);
  assert.equal(reserveCatForLucy(cats, cat.id), true);
  const reservedAt = position(cat);
  const callsBeforeReservation = requested.length;
  ready = true;
  for (let frame = 0; frame < fps; frame += 1) updateCats(cats, 1 / fps, context);
  assert.deepEqual(position(cat), reservedAt);
  assert.equal(requested.length, callsBeforeReservation, 'Reserved cats must stop polling their previous route.');
  assert.equal(cat.routePending, false);

  const perched = createCatSystem({ cats: [{
    id: 'perched-cat', label: 'Perched cat', spawn: point(80, 100), speed: 60,
    initialTimer: 0, outingChance: 1, preferredLocations: [point(200, 100)], cuddleSpot: point(0, 0),
    furnitureRestSpots: [{ id: 'sofa', furnitureId: 'sofa', perch: point(90, 100),
      accessPoints: [point(80, 100), point(100, 130)], facing: point(1, 0) }],
    floorSeconds: [10, 10], restSeconds: [10, 10],
  }] }, { random: () => 0.5 });
  const raisedCat = perched.cats[0];
  const paAtLanding = { id: 'pa', x: 80, y: 100, radius: 17 };
  let perchedResult = ROUTE_PENDING;
  const perchedContext = {
    canStand: (actor, p) => distance(p, paAtLanding) >= actor.radius + paAtLanding.radius,
    blockerAt: (actor, p) => distance(p, paAtLanding) < actor.radius + paAtLanding.radius ? paAtLanding : null,
    planRoute: () => perchedResult,
  };
  for (let frame = 0; frame < fps; frame += 1) updateCats(perched, 1 / fps, perchedContext);
  assert.equal(raisedCat.surface, 'furniture', 'A pending outing must not put a cat onto an occupied landing.');
  perchedResult = { status: 'unreachable' };
  for (let frame = 0; frame < 3 * fps; frame += 1) updateCats(perched, 1 / fps, perchedContext);
  assert.equal(raisedCat.surface, 'furniture', 'Abandoning an unreachable outing must also preserve an occupied landing.');
  assert.deepEqual(position(raisedCat), point(80, 100));

  // Pa must neither yield sideways nor abandon an item because its search
  // has not yet received shared frame time. His approach remains stable.
  const family = createFamily({
    rug: { x: 280, y: 60, width: 80, height: 80 },
    pa: { spawn: point(80, 100) },
    grandma: { arrivalSeconds: Infinity }, granny: { arrivalSeconds: Infinity }, grandpa: { arrivalSeconds: Infinity },
  });
  Object.assign(family.pa, { arrived: true, recruited: true, mode: 'seeking' });
  const item = { id: 'rug-book', type: 'book', radius: 7, state: 'loose', ownerId: null,
    position: point(320, 100), correctStorageId: 'shelf' };
  let familyReady = false;
  const familyTargets = [];
  const familyContext = {
    items: [item], destinations: [{ id: 'shelf', accepts: ['book'], radius: 20, position: point(480, 100) }],
    planRoute: (_actor, target) => {
      familyTargets.push(position(target));
      return familyReady ? found([{ ...target }]) : ROUTE_PENDING;
    },
  };
  for (let frame = 0; frame < 5 * fps; frame += 1) updateFamily(family, 1 / fps, familyContext);
  assert.deepEqual(position(family.pa), point(80, 100), 'Pending Pa must remain still even in an open direct corridor.');
  assert.equal(family.pa.targetItemId, item.id);
  assert.equal(family.pa.blockedFor, 0);
  assert.equal(family.pa.approachIndex, 0, 'A pending approach must not rotate every frame.');
  assert.ok(familyTargets.every(p => distance(p, familyTargets[0]) < 0.001));
  familyReady = true;
  for (let frame = 0; item.state === 'loose' && frame < 5 * fps; frame += 1) {
    const before = position(family.pa);
    updateFamily(family, 1 / fps, familyContext);
    assert.ok(distance(before, family.pa) <= 140 / fps + 0.001, 'Pa must physically approach a queued goal.');
  }
  assert.equal(item.ownerId, 'pa', `${fps} fps: Pa must claim his original target after the route finishes.`);

  // A household search can wait longer than both retry and report expiry
  // timers. A new girl's report replaces the previous requested destination.
  const james = createJames({ spawn: point(80, 100) });
  requestJamesBedroomWatch(james, {
    kind: 'household', waypoints: [{ position: point(400, 100), facing: point(1, 0), dwellSeconds: 20 }],
    girlCall: { warningSeconds: 0, searchSeconds: 2, quietSeconds: 1, blockedSeconds: 2.5, answer: 'Coming!' },
  });
  let reportReady = false;
  let oldGoalReady = false;
  const jamesTargets = [];
  const jamesContext = {
    items: [], destinations: [], solids: [], bounds: { x: 0, y: 0, width: 600, height: 500 },
    planRoute: (_actor, target, options) => {
      jamesTargets.push(position(target));
      assert.equal(options.cellSize, 12);
      assert.equal(options.connector, 'direct');
      assert.equal(options.canReachTarget(target), true);
      return (target.x === 400 ? oldGoalReady : reportReady) ? found([{ ...target }]) : ROUTE_PENDING;
    },
  };
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJames(james, 1 / fps, jamesContext);
  assert.deepEqual(position(james), point(80, 100));
  assert.equal(james.bedroomWatch.blockedSeconds, 0);
  assert.ok(jamesTargets.every(p => p.x === 400 && p.y === 100));
  assert.equal(callJamesFromGirl(james, { id: 'lucy', label: 'Lucy' }, point(80, 300)), true);
  assert.equal(james.routePending, false, 'A new task must clear the previous pending status.');
  oldGoalReady = true;
  const callsBeforeReport = jamesTargets.length;
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJames(james, 1 / fps, jamesContext);
  assert.deepEqual(position(james), point(80, 100), 'Finishing the old goal must not move James away from the new report.');
  assert.equal(james.bedroomWatch.report?.blockedFor, 0, 'Queue time must not expire a current report.');
  assert.ok(jamesTargets.slice(callsBeforeReport).every(p => p.x === 80 && p.y === 300));
  reportReady = true;
  for (let frame = 0; james.mode !== 'checking-girl-report' && frame < 5 * fps; frame += 1) {
    const before = position(james);
    updateJames(james, 1 / fps, jamesContext);
    assert.ok(distance(before, james) <= 105 / fps + 0.001, 'James must walk to a completed queued goal.');
  }
  assert.equal(james.mode, 'checking-girl-report');
  assert.ok(distance(james, point(80, 300)) <= 2.001);

  const opening = createJames({ spawn: point(80, 100), opening: {
    entryPoint: point(400, 100), messFocus: point(400, 120),
  } });
  for (let frame = 0; frame < 5 * fps; frame += 1) {
    updateJamesOpening(opening, 1 / fps, { ...jamesContext, planRoute: () => ROUTE_PENDING });
  }
  assert.equal(opening.opening.phase, 'entering');
  assert.deepEqual(position(opening), point(80, 100), 'The ordinary opening must also use the shared queue.');

  opening.opening.phase = 'approaching-sofa';
  const sofaJob = { id: 'sofa', position: point(300, 100), focusPoint: point(330, 100),
    alternatePositions: [point(300, 100), point(300, 150)] };
  for (let frame = 0; frame < 5 * fps; frame += 1) {
    updateJamesOpening(opening, 1 / fps, { ...jamesContext,
      openingSofaJob: sofaJob, planRoute: () => ROUTE_PENDING });
  }
  assert.deepEqual(sofaJob.position, point(300, 100), 'A pending opening route must not cycle sofa approaches.');
  assert.equal(opening.opening.blockedSeconds, 0);

  const helper = createJames({ spawn: point(80, 100) });
  Object.assign(helper, { recruited: true, mode: 'seeking' });
  const furniture = { id: 'chair', label: 'Chair', position: point(350, 100),
    focusPoint: point(380, 100), workSeconds: 0.1, progress: 0, restored: false };
  for (let frame = 0; frame < 5 * fps; frame += 1) {
    updateJames(helper, 1 / fps, { ...jamesContext, furnitureJobs: [furniture], planRoute: () => ROUTE_PENDING });
  }
  assert.equal(helper.targetFurnitureId, furniture.id, 'Pending furniture work must not be deferred as unreachable.');
  assert.equal(helper.furnitureRetryRemaining.size, 0);
  assert.equal(helper.furnitureBlockedRemaining, 0);
}

console.log('Pending actor routes PASS: cats, Pa and James safely retain pending goals at 30/60/120 fps, walk completed routes and discard superseded tasks.');
