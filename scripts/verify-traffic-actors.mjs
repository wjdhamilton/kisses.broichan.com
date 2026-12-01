import assert from 'node:assert/strict';
import { createCatSystem, updateCats } from '../src/cat-system.js';
import { createFamily, updateFamily } from '../src/family-system.js';
import {
  callJamesFromGirl, createJames, requestJamesBedroomWatch, updateJames, updateJamesOpening,
} from '../src/james-recruitment.js';
import { jamesGripPosition } from '../src/james-pose.js';
import { claimItem } from '../src/item-ownership.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

const point = (x, y) => ({ x, y });
const position = actor => point(actor.x, actor.y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const task = actor => JSON.stringify({ mode: actor.mode, route: actor.route,
  routeTarget: actor.routeTarget, routePending: actor.routePending, carryingId: actor.carryingId,
  targetItemId: actor.targetItemId, targetFurnitureId: actor.targetFurnitureId,
  navigationGeneration: actor.navigationGeneration });

function trafficFixture() {
  const traffic = { active: false, retreat: false, calls: 0 };
  traffic.step = (actor, target, dt, speed) => {
    traffic.calls += 1;
    assert.ok(Number.isFinite(target.x) && Number.isFinite(target.y));
    if (!traffic.active) return false;
    const before = position(actor);
    actor.moving = false;
    if (traffic.retreat) {
      const step = Math.min(speed * dt, Math.max(0, actor.x - 40));
      actor.x -= step;
      actor.facing = point(-1, 0);
      actor.moving = step > 0;
      actor.travelledDistance = (actor.travelledDistance ?? 0) + step;
    }
    assert.ok(distance(before, actor) <= speed * dt + 0.000001);
    return true;
  };
  return traffic;
}

for (const fps of [30, 60, 120]) {
  const cats = createCatSystem({ cats: [{ id: 'traffic-cat', label: 'Traffic cat',
    spawn: point(80, 100), initialSurface: 'floor', initialTimer: 0, speed: 60,
    preferredLocations: [], cuddleSpot: point(0, 0),
    furnitureRestSpots: [{ id: 'perch', furnitureId: 'chair', perch: point(300, 90),
      accessPoints: [point(300, 100)], facing: point(1, 0) }], restSeconds: [10, 10],
  }] }, { random: () => 0.5 });
  const cat = cats.cats[0], catTraffic = trafficFixture();
  let catPlans = 0;
  const catContext = { trafficStep: catTraffic.step, planRoute: () => { catPlans += 1; return ROUTE_PENDING; } };
  updateCats(cats, 1 / fps, catContext);
  const catTask = task(cat), catPlansBefore = catPlans;
  catTraffic.active = true; catTraffic.retreat = true; cat.trafficYielding = true;
  for (let frame = 0; frame < 5 * fps; frame += 1) updateCats(cats, 1 / fps, catContext);
  assert.equal(cat.x, 40, 'A cat must be able to retreat while its ordinary route search is pending.');
  assert.equal(task(cat), catTask, 'Traffic must preserve the cat’s pending destination and furniture reservation.');
  assert.equal(cat.blockedFor, 0);
  assert.equal(catPlans, catPlansBefore, 'A handled traffic frame must not restart or poll the actor route.');

  // The manual player retains the existing immediate floor-cat evasion.
  Object.assign(cat, { x: 80, y: 100, fleeingFromPlayer: true });
  const player = { id: 'player', x: 120, y: 100, radius: 12 };
  const callsBeforeEvasion = catTraffic.calls;
  updateCats(cats, 1 / fps, { ...catContext, player,
    blockerAt: (actor, p) => distance(player, p) < actor.radius + player.radius ? player : null,
    canStand: (actor, p) => distance(player, p) >= actor.radius + player.radius,
  });
  assert.ok(cat.x < 80, 'Physical player evasion must take priority over a traffic wait.');
  assert.equal(catTraffic.calls, callsBeforeEvasion);

  const family = createFamily({ pa: { spawn: point(80, 100) },
    grandma: { arrivalSeconds: Infinity }, granny: { arrivalSeconds: Infinity }, grandpa: { arrivalSeconds: Infinity } });
  const pa = family.pa;
  Object.assign(pa, { arrived: true, recruited: true, mode: 'storing' });
  const paItem = { id: 'pa-book', type: 'book', radius: 7, label: 'Book', state: 'loose', ownerId: null,
    position: point(80, 100), correctStorageId: 'shelf' };
  assert.equal(claimItem(pa, paItem, 'pa'), true);
  const paTraffic = trafficFixture();
  let paPlans = 0;
  const paContext = { items: [paItem], destinations: [{ id: 'shelf', accepts: ['book'], radius: 25, position: point(400, 100) }],
    planRoute: () => { paPlans += 1; return ROUTE_PENDING; }, trafficStep: paTraffic.step };
  updateFamily(family, 1 / fps, paContext);
  const paTask = task(pa), paApproach = pa.approachIndex, paPlansBefore = paPlans;
  paTraffic.active = true; paTraffic.retreat = true; pa.trafficYielding = true;
  for (let frame = 0; frame < 5 * fps; frame += 1) updateFamily(family, 1 / fps, paContext);
  assert.equal(pa.x, 40);
  assert.equal(task(pa), paTask, 'Pa’s temporary retreat must retain his pending delivery and ownership.');
  assert.equal(paItem.ownerId, 'pa');
  assert.equal(pa.approachIndex, paApproach, 'An intentional traffic wait must not rotate Pa’s delivery approaches.');
  assert.equal(pa.blockedFor, 0);
  assert.equal(paPlans, paPlansBefore);
  assert.ok(distance(paItem.position, pa) <= 18.001, 'A retreat must keep the carried prop attached to Pa.');

  const james = createJames({ spawn: point(80, 100), ponderChance: 0, distractionChance: 0 });
  Object.assign(james, { recruited: true, mode: 'storing' });
  const jamesItem = { ...paItem, id: 'james-book', state: 'loose', ownerId: null, position: point(80, 100) };
  assert.equal(claimItem(james, jamesItem, 'james'), true);
  const jamesTraffic = trafficFixture();
  let jamesPlans = 0;
  const jamesContext = { items: [jamesItem], destinations: paContext.destinations, solids: [],
    bounds: { x: 0, y: 0, width: 600, height: 500 },
    planRoute: () => { jamesPlans += 1; return ROUTE_PENDING; }, trafficStep: jamesTraffic.step };
  updateJames(james, 1 / fps, jamesContext);
  const jamesTask = task(james), jamesPlansBefore = jamesPlans;
  james.pendingPonder = true; james.ponderAtTravelledDistance = 1;
  jamesTraffic.active = true; jamesTraffic.retreat = true; james.trafficYielding = true;
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJames(james, 1 / fps, jamesContext);
  assert.equal(james.x, 40);
  assert.equal(task(james), jamesTask, 'James must retain his delivery rather than starting a work interruption during a traffic retreat.');
  assert.equal(jamesItem.ownerId, 'james');
  assert.equal(jamesPlans, jamesPlansBefore);
  assert.deepEqual(jamesItem.position, jamesGripPosition(james), 'The same owned item must stay in his hands during a retreat.');

  const watcher = createJames({ spawn: point(80, 100) }), watchTraffic = trafficFixture();
  requestJamesBedroomWatch(watcher, { kind: 'household',
    waypoints: [{ position: point(80, 100), facing: point(1, 0), dwellSeconds: 20 }],
    girlCall: { warningSeconds: 0, searchSeconds: 2, blockedSeconds: 1, quietSeconds: 1 } });
  const watchContext = { ...jamesContext, items: [], trafficStep: watchTraffic.step, planRoute: () => ({ status: 'unreachable' }) };
  updateJames(watcher, 1 / fps, watchContext);
  assert.equal(callJamesFromGirl(watcher, { id: 'lucy', label: 'Lucy' }, point(350, 100)), true);
  watchTraffic.active = true; watcher.trafficWaiting = true;
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJames(watcher, 1 / fps, watchContext);
  assert.equal(watcher.mode, 'answering-girl-call');
  assert.equal(watcher.bedroomWatch.report?.blockedFor, 0, 'An intentional traffic wait cannot expire a girl’s report.');
  assert.equal(watcher.bedroomWatch.blockedSeconds, 0);

  const worker = createJames({ spawn: point(80, 100) });
  Object.assign(worker, { recruited: true, mode: 'seeking', trafficWaiting: true });
  const workTraffic = trafficFixture(); workTraffic.active = true;
  const job = { id: 'chair', label: 'Chair', position: point(350, 100), focusPoint: point(380, 100), progress: 0, restored: false };
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJames(worker, 1 / fps,
    { ...jamesContext, items: [], furnitureJobs: [job], trafficStep: workTraffic.step });
  assert.equal(worker.targetFurnitureId, job.id);
  assert.equal(worker.furnitureRetryRemaining.size, 0);
  assert.equal(worker.furnitureBlockedRemaining, 0, 'A traffic wait cannot defer furniture as unreachable.');

  const opening = createJames({ spawn: point(80, 100), opening: { entryPoint: point(80, 100), messFocus: point(350, 100) } });
  opening.opening.phase = 'approaching-sofa'; opening.trafficWaiting = true;
  const sofa = { id: 'sofa', position: point(300, 100), focusPoint: point(330, 100), alternatePositions: [point(300, 100), point(300, 150)] };
  for (let frame = 0; frame < 5 * fps; frame += 1) updateJamesOpening(opening, 1 / fps,
    { ...jamesContext, items: [], openingSofaJob: sofa, trafficStep: workTraffic.step });
  assert.deepEqual(sofa.position, point(300, 100));
  assert.equal(opening.opening.blockedSeconds, 0);
}

console.log('Traffic actor hooks PASS: bounded pending-route retreats, retained tasks/ownership, player evasion priority and no false traffic-wait timeouts at 30/60/120 fps.');
