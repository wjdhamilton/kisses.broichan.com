import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls, requestGirlsLego, beginLucyCall,
  beginPlayCirclePush, updatePlayCirclePush } from '../src/girls-encounter.js';
import { plannedRoute, startRoute } from '../src/girls-behaviour-core.js';
import { beginRoamActivity } from '../src/girls-roaming.js';
import { ROUTE_PENDING, isRoutePending } from '../src/navigation-result.js';

const copy = value => JSON.parse(JSON.stringify(value));
function fixture() {
  const encounter = createGirlsEncounter({ id: 'pending-girl-routes', cuddleEnabled: false,
    legoInitiallyPacked: true, preLegoCuddleSeconds: 3, random: () => 0,
    girls: [{ id: 'lucy', label: 'Lucy', spawn: { x: 0, y: 0 }, initialMode: 'mischief',
      roomItems: 3, messDropCount: 0 }], furnitureSitChance: 0, roamTargets: [],
    lego: [{ id: 'block', position: { x: 500, y: 500 } }],
    legoTub: { position: { x: 500, y: 500 }, radius: 30 },
    playCircle: { centre: { x: 500, y: 500 }, radius: 60 },
    lucyRoomDestination: { x: 300, y: 0 }, lucyLegoDestination: { x: 500, y: 500 } });
  const girl = encounter.girls[0];
  girl.wanderPause = Infinity; girl.roamActivityRemaining = Infinity;
  const requests = [];
  let reply = () => ROUTE_PENDING;
  const player = { id: 'player', x: 170, y: 0, radius: 12 };
  const context = { player, solids: [], isWalkable: () => true, canActorStand: () => true,
    cuddleChaseEnabled: false, callHeld: true,
    planRoute(actor, target, options = {}) {
      requests.push({ target: { ...target }, mode: actor.mode,
        generation: actor.navigationGeneration, start: options.start ? { ...options.start } : null });
      return reply(actor, target, options);
    } };
  return { encounter, girl, player, context, requests,
    setReply(value) { reply = typeof value === 'function' ? value : () => value; },
    step(dt) { updateGirls(encounter, dt, context); },
    advance(seconds, fps) { for (let frame = 0; frame < Math.round(seconds * fps); frame++) updateGirls(encounter, 1 / fps, context); } };
}

const goal = { x: 50, y: 20 };
assert.equal(isRoutePending(plannedRoute({ planRoute: () => ROUTE_PENDING }, {}, goal)), true);
assert.equal(plannedRoute({ planRoute: () => ({ status: 'unreachable' }) }, {}, goal), null);
assert.deepEqual(plannedRoute({ planRoute: () => ({ status: 'found', route: [] }) }, {}, goal), []);
assert.deepEqual(plannedRoute({}, {}, goal), [goal], 'Only the legacy missing callback keeps direct authored fallback.');

for (const fps of [30, 60, 120]) {
  const chase = fixture();
  chase.encounter.config.cuddleEnabled = true;
  chase.context.cuddleChaseEnabled = true;
  chase.advance(1, fps);
  assert.deepEqual({ x: chase.girl.x, y: chase.girl.y }, { x: 0, y: 0 });
  assert.equal(chase.girl.mode, 'mischief', 'A pending chase may not install a pretend direct route.');
  const firstGoal = copy(chase.requests[0].target);
  assert.ok(chase.requests.every(request => request.target.x === firstGoal.x && request.target.y === firstGoal.y),
    'A pending approach candidate must be polled without rotating to a new goal.');
  chase.setReply({ status: 'unreachable' });
  chase.step(1 / fps);
  assert.equal(chase.girl.cuddleChase, null, 'Only a definitive failed candidate set may abandon visible pursuit.');
  chase.girl.cuddleChaseRetryRemaining = 0;
  chase.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] }));
  chase.step(1 / fps);
  assert.equal(chase.girl.mode, 'chasing-cuddle');
  assert.ok(chase.girl.x > 0 && chase.girl.x <= 140 / fps + 1e-6);
  chase.setReply(ROUTE_PENDING);
  chase.player.y = 100; chase.girl.routeReplanRemaining = 0;
  chase.step(1 / fps);
  const stale = copy(chase.requests.at(-1).target);
  const generation = chase.girl.navigationGeneration;
  for (let frame = 0; frame < fps; frame++) {
    chase.player.y = 100 + Math.sin(frame / fps * Math.PI * 2) * 70;
    chase.step(1 / fps);
  }
  assert.equal(chase.girl.navigationGeneration, generation);
  assert.deepEqual(chase.requests.at(-1).target, stale,
    'A visible moving dog must not repeatedly restart an unfinished route search.');
  chase.player.crawlSpaceId = 'hidden';
  chase.step(1 / fps);
  assert.equal(chase.girl.pendingChaseRoute, null);
  assert.equal(chase.girl.cuddleChase, null);
  assert.equal(chase.girl.waitingForRoute, false, 'A cancelled acquisition must not leave a false permanent waiting status.');
  const cancelledAt = chase.requests.length;
  chase.setReply({ status: 'found', route: [stale] }); chase.advance(.2, fps);
  assert.equal(chase.requests.length, cancelledAt, 'A cancelled hidden-dog query must never be consumed later.');

  const candidates = fixture();
  candidates.encounter.config.cuddleEnabled = true; candidates.context.cuddleChaseEnabled = true;
  candidates.step(1 / fps);
  const failed = copy(candidates.requests[0].target);
  candidates.setReply((_actor, target) => target.x === failed.x && target.y === failed.y
    ? { status: 'unreachable' } : ROUTE_PENDING);
  candidates.step(1 / fps);
  const second = copy(candidates.requests.at(-1).target);
  assert.notDeepEqual(second, failed);
  candidates.advance(.3, fps);
  assert.deepEqual(candidates.requests.at(-1).target, second,
    'After one definitive failure, polling must retain progress at the next pending candidate.');

  const roam = fixture(); roam.player.x = -1000;
  roam.encounter.config.roamTargets = [{ id: 'visit', label: 'the other room', position: { x: 200, y: 0 } }];
  assert.equal(beginRoamActivity(roam.girl, roam.encounter, roam.context), true);
  roam.advance(1, fps);
  assert.equal(roam.girl.x, 0); assert.equal(roam.girl.roamTargetId, 'visit');
  assert.equal(roam.girl.pendingRoamRoute.kind, 'visit');
  roam.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] }));
  roam.advance(2 / fps, fps);
  assert.equal(roam.girl.mode, 'roaming-to-destination'); assert.ok(roam.girl.x > 0);

  for (const activity of ['seat', 'couch']) {
    const leisure = fixture(); leisure.player.x = -1000;
    if (activity === 'seat') {
      leisure.encounter.config.furnitureSitChance = 1;
      leisure.encounter.config.seats = { lucy: [{ furnitureId: 'chair', point: { x: 80, y: 0 }, approaches: [{ x: 60, y: 0 }] }] };
    } else leisure.encounter.config.couchAcrobatics = { girlIds: ['lucy'], chance: 1,
      furnitureId: 'couch', approach: { x: 60, y: 0 }, seated: { x: 80, y: 0 }, stand: { x: 100, y: 0 } };
    beginRoamActivity(leisure.girl, leisure.encounter, leisure.context);
    leisure.advance(.5, fps);
    assert.equal(leisure.girl.seat, null); assert.equal(leisure.girl.acrobatics, null);
    assert.equal(leisure.girl.mode, 'mischief');
    leisure.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] }));
    leisure.advance(2 / fps, fps);
    assert.equal(leisure.girl.mode, activity === 'seat' ? 'approaching-seat' : 'approaching-couch');
  }

  const lego = fixture(); lego.player.x = -1000;
  lego.encounter.config.roamTargets = [{ id: 'visit', position: { x: 200, y: 0 } }];
  beginRoamActivity(lego.girl, lego.encounter, lego.context);
  lego.requests.length = 0;
  requestGirlsLego(lego.encounter); lego.advance(.5, fps);
  assert.equal(lego.girl.pendingRoamRoute, null);
  assert.ok(lego.requests.every(request => request.target.x === 0 && request.target.y === 0),
    'Mandatory Lego gathering must cancel the optional pending destination.');
  lego.setReply({ status: 'found', route: [] }); lego.step(1 / fps);
  assert.equal(lego.encounter.legoStage, 'tipping');

  const call = fixture(); call.encounter.legoStage = 'out'; call.encounter.lego.forEach(piece => piece.tidy = true);
  const cat = { id: 'cat', x: 100, y: 0, radius: 13, mode: 'resting', surface: 'floor',
    route: [], lucyApproachRoute: [{ x: 130, y: 0 }], cuddleSpot: { x: 300, y: 0 } };
  call.context.cats = { cats: [cat], handledCatIds: [] };
  call.player.x = 110;
  let blockedNotices = 0; call.context.onLucyRouteBlocked = () => blockedNotices++;
  assert.equal(beginLucyCall(call.encounter, call.context.cats, call.player), true);
  call.advance(1.5, fps);
  assert.ok(call.encounter.lucyCall); assert.equal(cat.reservedByLucy, true);
  assert.equal(call.encounter.lucyCall.committed, true);
  call.context.callHeld = false; call.player.x = 600; call.step(1 / fps);
  assert.ok(call.encounter.lucyCall, 'A completed hold must stay accepted when Broichan releases Space and walks away.');
  assert.equal(cat.reservedByLucy, true);
  assert.equal(call.girl.catTask, undefined); assert.equal(call.girl.x, 0);
  assert.equal(blockedNotices, 0, 'Pending cat access is not an unreachable route or a failed call.');
  const query = copy(call.requests[0].target);
  assert.ok(call.requests.every(request => request.target.x === query.x && request.target.y === query.y));
  call.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] })); call.step(1 / fps);
  assert.equal(call.encounter.lucyCall, null); assert.equal(call.girl.mode, 'going-to-cat');
  assert.equal(call.girl.catTask.targetCatId, cat.id);

  Object.assign(call.girl, { mode: 'collecting-cat', actionRemaining: 0, route: [] });
  cat.mode = 'being-collected'; call.setReply(ROUTE_PENDING); call.advance(1, fps);
  assert.equal(call.girl.mode, 'collecting-cat'); assert.equal(cat.mode, 'being-collected');
  assert.equal(call.girl.catTask.targetCatId, cat.id,
    'Waiting for the carrying route must keep the cat collection task and ownership.');
  call.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] })); call.step(1 / fps);
  assert.equal(call.girl.mode, 'carrying-cat'); assert.equal(cat.carriedBy, 'lucy');

  const cancelledCall = fixture();
  cancelledCall.encounter.legoStage = 'out'; cancelledCall.encounter.lego.forEach(piece => piece.tidy = true);
  const waitingCat = { id: 'waiting-cat', x: 100, y: 0, radius: 13, mode: 'resting', surface: 'floor',
    route: [], lucyApproachRoute: [{ x: 130, y: 0 }] };
  cancelledCall.context.cats = { cats: [waitingCat], handledCatIds: [] }; cancelledCall.player.x = 110;
  beginLucyCall(cancelledCall.encounter, cancelledCall.context.cats, cancelledCall.player);
  cancelledCall.advance(.3, fps);
  const callGeneration = cancelledCall.girl.navigationGeneration;
  cancelledCall.context.callHeld = false; cancelledCall.step(1 / fps);
  assert.equal(cancelledCall.encounter.lucyCall, null); assert.equal(Boolean(waitingCat.reservedByLucy), false);
  assert.ok(cancelledCall.girl.navigationGeneration > callGeneration);
  const cancelledRequests = cancelledCall.requests.length;
  cancelledCall.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] }));
  cancelledCall.advance(.2, fps);
  assert.equal(cancelledCall.requests.length, cancelledRequests, 'Releasing Space must cancel pending cat access permanently.');

  const mandatory = fixture(); mandatory.player.x = 26;
  startRoute(mandatory.girl, 'going-to-room', [{ x: 200, y: 0 }]);
  mandatory.advance(1, fps);
  assert.equal(mandatory.girl.pendingRouteReplan, true);
  assert.equal(mandatory.girl.mode, 'going-to-room'); assert.equal(mandatory.girl.x, 0);
  assert.ok(mandatory.requests.every(request => request.target.x === 200 && request.target.y === 0));
  mandatory.setReply({ status: 'found', route: [{ x: 0, y: -40 }, { x: 200, y: -40 }, { x: 200, y: 0 }] });
  mandatory.step(1 / fps);
  assert.equal(mandatory.girl.pendingRouteReplan, false);
  assert.equal(mandatory.girl.mode, 'going-to-room'); assert.ok(mandatory.girl.y < 0);
  assert.deepEqual(mandatory.girl.routeTarget, { x: 200, y: 0 });

  const seated = fixture(); seated.encounter.legoStage = 'out'; seated.encounter.lego.forEach(piece => piece.tidy = true);
  Object.assign(seated.girl, { x: 250, y: 900, mode: 'seated-on-furniture',
    seat: { furnitureId: 'chair', point: { x: 250, y: 900 }, approach: { x: 210, y: 900 },
      approaches: [{ x: 210, y: 900 }], elapsed: 0, remaining: 10 } });
  const seatedCat = { id: 'seat-cat', x: 100, y: 0, radius: 13, mode: 'resting', surface: 'floor',
    route: [], lucyApproachRoute: [{ x: 130, y: 0 }] };
  seated.context.cats = { cats: [seatedCat], handledCatIds: [] }; seated.player.x = 110;
  beginLucyCall(seated.encounter, seated.context.cats, seated.player); seated.advance(1, fps);
  assert.ok(seated.requests.every(request => request.mode === 'seated-on-furniture'
    && request.start.x === 210 && request.start.y === 900),
  'Seated Lucy must keep her real mode and submit the floor landing as a query origin.');
  seated.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] })); seated.step(1 / fps);
  assert.equal(seated.girl.mode, 'climbing-off-seat');
  seated.girl.seat.approach = { x: 190, y: 900 };
  seated.girl.seat.approaches = [{ x: 190, y: 900 }];
  seated.setReply(ROUTE_PENDING); seated.step(.42); seated.advance(.5, fps);
  assert.equal(seated.girl.mode, 'climbing-off-seat'); assert.ok(seated.girl.seat);
  assert.equal(seated.girl.catTask.targetCatId, seatedCat.id);
  seated.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] })); seated.step(1 / fps);
  assert.equal(seated.girl.mode, 'going-to-cat'); assert.equal(seated.girl.seat, null);

  const push = fixture();
  push.encounter.playCircle = { centre: { x: 0, y: 0 }, radius: 60 };
  Object.assign(push.player, { x: 10, y: 0 }); Object.assign(push.girl, { x: -70, mode: 'playing' });
  assert.equal(beginPlayCirclePush(push.encounter, push.player).started, true);
  for (let frame = 0; frame < fps * 2; frame++) updatePlayCirclePush(push.encounter, 1 / fps, push.context);
  assert.ok(push.encounter.playCirclePush, 'An incremental approach search must not expire the physical-blockage timer.');
  assert.equal(push.encounter.playCirclePush.blockedFor, 0);
  push.setReply((_actor, target) => ({ status: 'found', route: [{ ...target }] }));
  updatePlayCirclePush(push.encounter, 1 / fps, push.context);
  assert.ok(push.girl.x > -70);
}

console.log('Pending girl routes PASS: no direct fallback, stable candidates and modes, found movement, moving/cancelled chase goals, optional reservations, Lego priority, held cat calls and play-circle waiting at 30/60/120 fps.');
