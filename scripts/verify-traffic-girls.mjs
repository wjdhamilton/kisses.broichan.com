import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls, beginPlayCirclePush, updatePlayCirclePush } from '../src/girls-encounter.js';
import { startRoute, canGirlTraverse } from '../src/girls-behaviour-core.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

const position = actor => ({ x: actor.x, y: actor.y });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copy = value => JSON.parse(JSON.stringify(value));
function fixture(mode = 'going-to-room') {
  const encounter = createGirlsEncounter({ id: 'girl-traffic', cuddleEnabled: false,
    legoInitiallyPacked: true, preLegoCuddleSeconds: 3, random: () => .5,
    girls: [{ id: 'lucy', label: 'Lucy', spawn: { x: 0, y: 0 }, initialMode: mode,
      roomItems: 99, messDropCount: 0 }], lego: [], roamTargets: [], furnitureSitChance: 0 });
  const girl = encounter.girls[0];
  girl.wanderPause = Infinity; girl.roamActivityRemaining = Infinity;
  startRoute(girl, mode, [{ x: 200, y: 0 }]);
  const player = { id: 'player', x: -1000, y: 0, radius: 12 };
  const context = { player, solids: [], isWalkable: () => true, cuddleChaseEnabled: false,
    canActorStand(actor, point, { ignoreActorIds = [] } = {}) {
      return actor.id === 'player' || ignoreActorIds.includes('player')
        || distance(point, player) >= actor.radius + player.radius - 1e-6;
    },
    planRoute: (_actor, target) => [{ ...target }] };
  return { encounter, girl, player, context,
    step(dt) { updateGirls(encounter, dt, context); },
    advance(seconds, fps) { for (let frame = 0; frame < Math.round(seconds * fps); frame++) updateGirls(encounter, 1 / fps, context); } };
}

function retreatStub(f, { wait = false, mode = f.girl.mode } = {}) {
  const state = { active: true, calls: 0, stoppedForNewTask: false };
  f.context.trafficStep = (actor, target, dt, speed) => {
    state.calls++;
    if (!state.active || actor.mode !== mode) {
      actor.trafficWaiting = false; actor.trafficYielding = false;
      state.stoppedForNewTask ||= actor.mode !== mode;
      return false;
    }
    if (target) assert.ok(Number.isFinite(target.x) && Number.isFinite(target.y));
    actor.trafficWaiting = wait; actor.trafficYielding = !wait;
    if (!wait) {
      const next = { x: actor.x - Math.min(speed * dt, 4), y: actor.y };
      assert.equal(canGirlTraverse(actor, actor, next, f.encounter, f.context), true);
      const moved = distance(actor, next);
      actor.x = next.x; actor.y = next.y; actor.facing = { x: -1, y: 0 };
      actor.moving = moved > 0;
      actor.travelledDistance = (actor.travelledDistance ?? 0) + moved;
    }
    return true;
  };
  return state;
}

for (const fps of [30, 60, 120]) {
  const room = fixture();
  room.girl.pendingRouteReplan = true; room.girl.pendingNavigationPurpose = 'replan';
  let polls = 0; room.context.planRoute = () => { polls++; return ROUTE_PENDING; };
  const oldRoute = copy(room.girl.route), oldGoal = copy(room.girl.routeTarget);
  const generation = room.girl.navigationGeneration;
  const traffic = retreatStub(room);
  for (let frame = 0; frame < fps; frame++) {
    const before = position(room.girl); room.step(1 / fps);
    assert.ok(distance(before, room.girl) <= 88 / fps + 1e-6);
  }
  assert.ok(room.girl.x < -50, 'Pending navigation must not prevent the shared physical retreat.');
  assert.equal(polls, 0, 'Traffic movement owns the frame before a pending route is polled.');
  assert.equal(room.girl.mode, 'going-to-room');
  assert.equal(room.girl.pendingRouteReplan, true);
  assert.equal(room.girl.navigationGeneration, generation);
  assert.deepEqual(room.girl.route, oldRoute); assert.deepEqual(room.girl.routeTarget, oldGoal);
  traffic.active = false;
  room.context.planRoute = (_actor, target) => [{ ...target }];
  for (let frame = 0; frame < fps * 5 && room.girl.mode === 'going-to-room'; frame++) room.step(1 / fps);
  assert.equal(room.girl.mode, 'tidying'); assert.deepEqual(position(room.girl), oldGoal);

  const optional = fixture('roaming-to-destination');
  optional.girl.roamTargetId = 'original-room';
  const optionalGeneration = optional.girl.navigationGeneration;
  const waiting = retreatStub(optional, { wait: true });
  optional.advance(10, fps);
  assert.equal(optional.girl.mode, 'roaming-to-destination', 'A deliberate traffic wait must not abandon optional work as an unreachable route.');
  assert.equal(optional.girl.roamStalledFor ?? 0, 0);
  assert.equal(optional.girl.blockedFor, 0);
  assert.equal(optional.girl.navigationGeneration, optionalGeneration);
  assert.deepEqual(optional.girl.routeTarget, { x: 200, y: 0 });
  waiting.active = false; optional.step(1 / fps);
  assert.ok(optional.girl.x > 0, 'Released right of way must resume the original destination.');

  const carrier = fixture('carrying-cat');
  const cat = { id: 'carried-cat', x: 0, y: 0, radius: 13, mode: 'carried', surface: 'carried',
    carriedBy: 'lucy', cuddleSpot: { x: 200, y: 0 } };
  carrier.context.cats = { cats: [cat], handledCatIds: [] };
  const task = { targetCatId: cat.id, resumeMode: 'tidying', returnToLego: false };
  carrier.girl.catTask = task;
  const carryingTraffic = retreatStub(carrier);
  carrier.advance(1, fps);
  assert.ok(carrier.girl.x < -50); assert.equal(carrier.girl.catTask, task);
  assert.equal(carrier.girl.mode, 'carrying-cat'); assert.equal(cat.mode, 'carried'); assert.equal(cat.carriedBy, 'lucy');
  assert.ok(distance(cat, carrier.girl) <= 1 + 1e-6, 'The payload must follow the actual retreat rather than remain behind.');
  assert.deepEqual(carrier.girl.routeTarget, { x: 200, y: 0 });
  carryingTraffic.active = false;
  for (let frame = 0; frame < fps * 5 && carrier.girl.mode === 'carrying-cat'; frame++) carrier.step(1 / fps);
  assert.deepEqual(position(carrier.girl), { x: 200, y: 0 });
  assert.equal(carrier.girl.catTask, null); assert.equal(cat.mode, 'cuddling-in-room');
  assert.deepEqual(carrier.context.cats.handledCatIds, [cat.id]);

  const chase = fixture('mischief'); chase.encounter.config.cuddleEnabled = true;
  chase.context.cuddleChaseEnabled = true; Object.assign(chase.player, { x: 170, y: 0 });
  let chasePolls = 0;
  chase.context.planRoute = (_actor, target) => { chasePolls++; return [{ ...target }]; };
  chase.step(1 / fps); assert.equal(chase.girl.mode, 'chasing-cuddle');
  const chaseGeneration = chase.girl.navigationGeneration, accepted = chasePolls;
  const chaseGoal = copy(chase.girl.routeTarget);
  chase.girl.trafficYielding = true;
  const chaseTraffic = retreatStub(chase);
  chase.advance(.6, fps);
  assert.equal(chasePolls, accepted); assert.equal(chase.girl.navigationGeneration, chaseGeneration);
  assert.deepEqual(chase.girl.routeTarget, chaseGoal);
  chase.player.crawlSpaceId = 'under-furniture'; chase.step(1 / fps);
  assert.equal(chase.girl.cuddleChase, null, 'Traffic may not preserve a pursuit after hiding has invalidated it.');
  assert.equal(chase.girl.mode, 'mischief'); assert.equal(chaseTraffic.stoppedForNewTask, true);

  const wander = fixture('mischief');
  wander.girl.pendingNavigationPurpose = 'roam';
  wander.girl.pendingRoamRoute = { kind: 'visit', goal: { x: 200, y: 0 }, target: { label: 'the room' } };
  const wanderTraffic = retreatStub(wander);
  wander.advance(.5, fps);
  assert.ok(wanderTraffic.calls > 0 && wander.girl.x < 0, 'A free girl must consume a retreat before pending optional wandering.');
  assert.ok(wander.girl.pendingRoamRoute);

  const idle = fixture('mischief');
  const idleTargets = [];
  idle.context.trafficStep = (_actor, target) => { idleTargets.push(target); return false; };
  idle.advance(.5, fps);
  assert.ok(idleTargets.length > 0 && idleTargets.every(target => target === null),
    'An actual idle pause must not advertise a made-up walking intent or request new right of way.');
  const idleTraffic = retreatStub(idle);
  idle.advance(.2, fps);
  assert.ok(idleTraffic.calls > 0 && idle.girl.x < 0,
    'A pause must still consume an already assigned retreat even without a new movement intent.');

  for (const mode of ['seated-on-furniture', 'climbing-onto-seat', 'climbing-off-seat', 'cuddling', 'restraining']) {
    const protectedActor = fixture(mode);
    if (mode.includes('seat') || mode === 'seated-on-furniture') protectedActor.girl.seat = {
      furnitureId: 'chair', point: { x: 0, y: 0 }, approach: { x: -40, y: 0 },
      approaches: [{ x: -40, y: 0 }], elapsed: 0, remaining: 10 };
    if (mode === 'cuddling') {
      protectedActor.encounter.cuddledBy = 'lucy'; protectedActor.encounter.cuddleRemaining = Infinity;
    }
    let independentMoves = 0;
    protectedActor.context.trafficStep = () => { independentMoves++; return true; };
    protectedActor.step(1 / fps);
    assert.equal(independentMoves, 0, 'Protected seating, cuddles and paired play-circle control may not take an independent traffic step.');
  }

  const push = fixture('playing');
  push.encounter.playCircle = { centre: { x: 0, y: 0 }, radius: 60 };
  Object.assign(push.player, { x: 10, y: 0 }); Object.assign(push.girl, { x: -70, y: 0 });
  beginPlayCirclePush(push.encounter, push.player);
  let independentPushMoves = 0;
  push.context.trafficStep = () => { independentPushMoves++; return true; };
  updatePlayCirclePush(push.encounter, 1 / fps, push.context);
  assert.equal(independentPushMoves, 0, 'The play-circle pair must retain its own synchronized movement owner.');
}

console.log('Girls traffic hooks PASS: bounded retreat before pending work, preserved task/route/generation/cat payload, deliberate waits without abandonment, chase cancellation, optional wandering and protected joint actions at 30/60/120 fps.');
