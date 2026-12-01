import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls, requestGirlsLego, tryStartCuddle, emitFart, GIRLS_PROTOTYPE } from '../src/girls-encounter.js';
import { GIRLS_CUDDLE_CHASE, GIRLS_CUDDLE_CHASE_AGGRESSIVE, updateGirlCuddleChase } from '../src/girls-cuddle-chase.js';
import { beginRoamActivity } from '../src/girls-roaming.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { gameHarness } from './lib/game-harness.mjs';

const ids = ['elizabeth', 'julia', 'lucy'];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copy = value => JSON.parse(JSON.stringify(value));
function fixture(firstGirl = 'lucy', extras = {}) {
  const encounter = createGirlsEncounter({
    id: 'cuddle-pursuit-test', cuddleEnabled: true, preLegoCuddleSeconds: 3,
    legoInitiallyPacked: true, fartSupply: 0, random: () => .5,
    girls: ids.map((id, index) => ({ id, label: id, initialMode: 'mischief',
      spawn: id === firstGirl ? { x: 0, y: 0 } : { x: -600 - index * 80, y: 100 },
      messDropCount: 0, roomItems: 0 })),
    lego: [{ id: 'block', position: { x: 500, y: 500 } }],
    legoTub: { id: 'tub', position: { x: 500, y: 500 }, radius: 24 },
    playCircle: { centre: { x: 500, y: 500 }, radius: 60 },
    roamTargets: [], furnitureSitChance: 0,
  });
  for (const girl of encounter.girls) {
    girl.roamActivityRemaining = Infinity; girl.wanderPause = Infinity;
  }
  const player = { id: 'player', x: 170, y: 0, radius: 12,
    impactRecovery: 0, carryingId: 'owned-prop' };
  const item = { id: 'owned-prop', state: 'carried', ownerId: 'player' };
  const targets = [];
  const context = {
    player, items: [item], solids: [], cuddleChaseEnabled: true,
    isWalkable: () => true,
    canActorStand(actor, point) {
      return [player, ...encounter.girls].every(other => other.id === actor.id
        || distance(point, other) >= actor.radius + other.radius - .001);
    },
    planRoute(_girl, target) { targets.push({ ...target }); return [{ ...target }]; },
    ...extras,
  };
  const step = dt => updateGirls(encounter, dt, context);
  const advance = (seconds, fps) => {
    const frames = Math.round(seconds * fps);
    for (let frame = 0; frame < frames; frame++) step(1 / fps);
  };
  const until = (predicate, seconds, fps) => {
    for (let frame = 0; frame < Math.ceil(seconds * fps) && !predicate(); frame++) step(1 / fps);
    assert.ok(predicate(), `Cuddle pursuit failed at ${fps}fps: ${JSON.stringify(encounter.girls.map(girl => ({ id: girl.id, mode: girl.mode, x: girl.x, y: girl.y })))}`);
  };
  return { encounter, player, item, context, targets, step, advance, until,
    girl: encounter.girls.find(girl => girl.id === firstGirl) };
}

for (const fps of [30, 60, 120]) for (const id of ids) for (const aggressive of [false, true]) {
  const voiceStarts = [];
  const f = fixture(id, { cuddleChaseAggressive: aggressive, onGirlChaseStarted: girlId => voiceStarts.push(girlId) });
  f.step(1 / fps);
  assert.equal(f.girl.mode, 'chasing-cuddle');
  assert.equal(f.girl.speech, '');
  assert.equal(f.girl.speechRemaining, 0);
  assert.deepEqual(voiceStarts, [id], 'Each girl announces her own pursuit once.');
  assert.ok(f.girl.x > 0, 'A visible girl should physically pursue a distant dog.');
  f.until(() => f.encounter.cuddledBy !== null, 3, fps);
  assert.equal(f.encounter.cuddledBy, id);
  assert.equal(f.encounter.cuddleDuration, 3);
  assert.equal(f.encounter.girls.filter(girl => girl.mode === 'cuddling').length, 1);
  assert.ok(distance(f.girl, f.player) <= GIRLS_PROTOTYPE.cuddleRange);
  assert.ok(distance(f.girl, f.player) >= f.girl.radius + f.player.radius - .001,
    'A catch must not walk a girl through the dog.');
  assert.equal(f.encounter.girls.some(girl => girl.cuddleChase || girl.mode === 'chasing-cuddle'), false,
    'All other chases must stop when a girl catches Broichan.');
  f.advance(3, fps);
  assert.equal(f.encounter.cuddledBy, null);
  assert.equal(f.encounter.cuddleReleaseRemaining, GIRLS_PROTOTYPE.cuddleReleaseGrace);
  // Put all three at valid nearby contact points. The releasing girl's grace
  // period protects Broichan from the entire cast, including a different girl.
  for (const [index, girl] of f.encounter.girls.entries()) {
    const angle = index * Math.PI * 2 / 3;
    Object.assign(girl, { x: f.player.x + Math.cos(angle) * 29,
      y: f.player.y + Math.sin(angle) * 29, mode: 'mischief',
      wanderPause: Infinity, roamActivityRemaining: Infinity });
  }
  const grace = f.encounter.cuddleReleaseRemaining;
  for (let frame = 0; frame < grace * fps - 1; frame++) {
    f.step(1 / fps);
    assert.equal(f.encounter.cuddledBy, null, 'No girl may recapture during the shared grace period.');
    assert.equal(f.encounter.girls.some(girl => girl.mode === 'chasing-cuddle'), false,
      'Cooldown must suppress pursuit as well as the grab.');
  }
  assert.ok(f.encounter.cuddleReleaseRemaining > 0);
  f.step(1 / fps);
  assert.ok(f.encounter.cuddledBy, 'Cuddles become available when the existing cooldown actually expires.');
  assert.equal(f.player.carryingId, 'owned-prop');
  assert.deepEqual(f.item, { id: 'owned-prop', state: 'carried', ownerId: 'player' });
}

// Announce only when the first usable route starts. Incremental search waits
// and later approach replans must not repeat the voice or replace the bubble.
for (const id of ids) for (const aggressive of [false, true]) {
  let ready = false, routeRequests = 0;
  const voiceStarts = [];
  const f = fixture(id, { cuddleChaseAggressive: aggressive,
    onGirlChaseStarted: girlId => voiceStarts.push(girlId),
    planRoute(_girl, target) {
      routeRequests++;
      return ready ? [{ ...target }] : { status: 'pending' };
    },
  });
  f.girl.speech = 'An earlier remark.';
  f.girl.speechRemaining = .7;
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.ok(f.girl.pendingChaseRoute);
  assert.equal(f.girl.speech, 'An earlier remark.', 'A pending initial route is not yet a physical pursuit.');
  assert.equal(f.girl.speechRemaining, .7);
  assert.deepEqual(voiceStarts, []);
  ready = true;
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.equal(f.girl.mode, 'chasing-cuddle');
  assert.equal(f.girl.speech, '');
  assert.equal(f.girl.speechRemaining, 0);
  assert.deepEqual(voiceStarts, [id], 'The announcement starts with the first usable route.');
  const requestsBeforeReplan = routeRequests;
  f.girl.speechRemaining = .4;
  f.girl.routeReplanRemaining = 0;
  f.player.y = 40;
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.ok(routeRequests > requestsBeforeReplan, 'Moving Broichan must actually produce another approach route.');
  assert.equal(f.girl.speechRemaining, .4, 'Replanning must not extend the chase announcement.');
  f.girl.speech = 'A newer remark.';
  f.girl.speechRemaining = .2;
  f.girl.routeReplanRemaining = 0;
  f.player.y = 80;
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.equal(f.girl.speech, 'A newer remark.', 'Replanning must not overwrite a later line.');
  assert.equal(f.girl.speechRemaining, .2);
  assert.deepEqual(voiceStarts, [id], 'Replanning must not repeat the voice.');
  f.context.cuddleChaseEnabled = false;
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.equal(f.girl.cuddleChase, null);
  f.context.cuddleChaseEnabled = true;
  updateGirlCuddleChase(f.girl, f.encounter, 1, f.context);
  assert.equal(f.girl.speech, '');
  assert.equal(f.girl.speechRemaining, 0);
  assert.deepEqual(voiceStarts, [id, id], 'A genuinely new pursuit may play the voice again.');
}

for (const fps of [30, 60, 120]) {
  const moving = fixture(); moving.player.x = 220;
  moving.advance(.2, fps);
  moving.player.y = 110;
  moving.advance(.5, fps);
  assert.ok(moving.girl.y > 10, 'Pursuit must follow the moving dog rather than finish a stale route.');
  assert.ok(moving.targets.some(target => target.y > 50), 'The actual shared planner receives the changed approach.');
  assert.equal(moving.encounter.cuddledBy, null);

  const hidden = fixture('lucy', { solids: [{ type: 'rect', x: 75, y: -100, width: 8, height: 200 }] });
  hidden.advance(.5, fps);
  assert.equal(hidden.girl.mode, 'mischief');
  assert.equal(hidden.targets.length, 0, 'A solid wall must prevent chase acquisition.');
  assert.equal(hidden.encounter.cuddledBy, null);

  const lost = fixture(); lost.advance(.1, fps);
  lost.context.solids.push({ type: 'rect', x: 75, y: -100, width: 8, height: 200 });
  lost.step(1 / fps);
  assert.equal(lost.girl.mode, 'mischief', 'A new occluding wall ends pursuit.');
  assert.equal(lost.girl.cuddleChase, null);
  assert.ok(!circleTouchesSolid(lost.girl.x, lost.girl.y, lost.girl.radius, lost.context.solids[0]));

  const far = fixture(); far.advance(.1, fps); far.player.x = 600; far.step(1 / fps);
  assert.equal(far.girl.mode, 'mischief', 'A dog who gets well away is no longer pursued.');

  const blocked = fixture('lucy', { planRoute: () => null });
  blocked.advance(3, fps);
  assert.deepEqual({ x: blocked.girl.x, y: blocked.girl.y }, { x: 0, y: 0 });
  assert.equal(blocked.encounter.cuddledBy, null, 'A rejected route never creates a remote cuddle.');
  blocked.context.planRoute = (_girl, target) => [{ ...target }];
  blocked.until(() => blocked.encounter.cuddledBy !== null, 4, fps);

  const ended = fixture(); ended.advance(.1, fps); ended.context.cuddleChaseEnabled = false;
  ended.step(1 / fps);
  assert.equal(ended.girl.mode, 'mischief');
  assert.equal(ended.girl.cuddleChase, null, 'An explicit pursuit opt-out clears the chase immediately.');
  const lego = fixture(); lego.advance(.1, fps); requestGirlsLego(lego.encounter);
  assert.equal(lego.encounter.girls.some(girl => girl.cuddleChase), false);
  lego.step(1 / fps);
  assert.equal(lego.encounter.girls.some(girl => girl.mode === 'chasing-cuddle'), false,
    'Lego gathering must never restore a stale chase route.');

  for (const unavailable of ['empty-supply', 'disabled-fart']) {
    const noEscape = fixture();
    noEscape.encounter.legoStage = 'out';
    noEscape.encounter.fartSupply = unavailable === 'empty-supply' ? 0 : 1;
    noEscape.encounter.config.fartEnabled = unavailable !== 'disabled-fart';
    noEscape.advance(.5, fps);
    assert.equal(noEscape.girl.mode, 'mischief',
      'A girl must not pursue for a post-Lego hold Broichan cannot escape.');
    assert.equal(noEscape.targets.length, 0);
    assert.equal(noEscape.encounter.cuddledBy, null);
  }

  const reassigned = fixture();
  reassigned.step(1 / fps);
  assert.ok(reassigned.girl.cuddleChase);
  Object.assign(reassigned.girl, {
    mode: 'going-to-cat', catTask: { targetCatId: 'reserved-cat' },
    route: [{ x: 75, y: 60 }, { x: 100, y: 100 }], routeIndex: 1,
    routeTarget: { x: 100, y: 100 },
  });
  const assignedRoute = copy({ mode: reassigned.girl.mode, route: reassigned.girl.route,
    index: reassigned.girl.routeIndex, target: reassigned.girl.routeTarget,
    task: reassigned.girl.catTask });
  updateGirlCuddleChase(reassigned.girl, reassigned.encounter, 1 / fps, reassigned.context);
  assert.equal(reassigned.girl.cuddleChase, null);
  assert.deepEqual(copy({ mode: reassigned.girl.mode, route: reassigned.girl.route,
    index: reassigned.girl.routeIndex, target: reassigned.girl.routeTarget,
    task: reassigned.girl.catTask }), assignedRoute,
  'Stopping an old chase must preserve the newly assigned mandatory cat route.');

  const summoned = fixture();
  summoned.step(1 / fps);
  assert.ok(summoned.girl.cuddleChase);
  summoned.encounter.lucyCall = { targetCatId: 'reserved-cat' };
  updateGirlCuddleChase(summoned.girl, summoned.encounter, 1 / fps, summoned.context);
  assert.equal(summoned.girl.cuddleChase, null,
    'A pending cat call must stop Lucy pursuing Broichan before her route is assigned.');
  Object.assign(summoned.girl, { x: summoned.player.x - 29, y: summoned.player.y });
  assert.equal(tryStartCuddle(summoned.encounter, summoned.player, 'lucy', summoned.context), false,
    'Lucy must not interrupt the held cat call with a contact cuddle.');
  const sister = summoned.encounter.girls.find(girl => girl.id === 'elizabeth');
  Object.assign(sister, { x: summoned.player.x + 29, y: summoned.player.y });
  updateGirlCuddleChase(sister, summoned.encounter, 1 / fps, summoned.context);
  assert.equal(sister.mode, 'chasing-cuddle', 'A pending Lucy call must leave the other free girls eligible.');
  assert.equal(tryStartCuddle(summoned.encounter, summoned.player, undefined, summoned.context), true);
  assert.equal(summoned.encounter.cuddledBy, 'elizabeth',
    'Automatic contact selection must skip reserved Lucy and allow a different free girl.');
  assert.equal(summoned.encounter.lucyCall.targetCatId, 'reserved-cat');
}

// Once F unlocks, automatic release and the quicker fart escape coexist.
for (const fps of [30, 60, 120]) for (const id of ids) {
  const f = fixture(id);
  f.encounter.legoStage = 'out';
  f.encounter.fartSupply = 1;
  f.girl.leftPlayArea = true;
  f.step(1 / fps);
  assert.equal(f.girl.mode, 'chasing-cuddle', `${id} must pursue after Lego is out.`);
  f.until(() => f.encounter.cuddledBy !== null, 3, fps);
  assert.equal(f.encounter.cuddledBy, id);
  assert.equal(f.encounter.cuddleDuration, 3, 'Later catches still offer a finite three-second hold.');
  f.advance(3 - 1 / fps, fps);
  assert.equal(f.encounter.cuddledBy, id, 'Release cannot lose a frame at this simulation rate.');
  f.step(1 / fps);
  assert.equal(f.encounter.cuddledBy, null, 'Waiting three active seconds releases a post-Lego cuddle.');
  assert.equal(f.encounter.cuddleReleaseRemaining, GIRLS_PROTOTYPE.cuddleReleaseGrace);
  f.encounter.cuddleReleaseRemaining = 0;
  assert.equal(tryStartCuddle(f.encounter, f.player, id, f.context), true);
  const released = emitFart(f.encounter, {
    origin: f.player,
    direction: { x: f.girl.x - f.player.x, y: f.girl.y - f.player.y },
    solids: f.context.solids,
  });
  assert.ok(released.affected.some(girl => girl.id === id));
  assert.equal(f.encounter.cuddledBy, null);
  assert.equal(f.encounter.cuddleReleaseRemaining, GIRLS_PROTOTYPE.cuddleReleaseGrace);
  assert.equal(f.player.carryingId, 'owned-prop');
  assert.deepEqual(f.item, { id: 'owned-prop', state: 'carried', ownerId: 'player' });
}

for (const mode of ['going-to-room', 'going-to-cat', 'carrying-cat', 'tidying',
  'going-to-lego', 'playing', 'seated-on-furniture', 'climbing-onto-seat', 'couch-flipping']) for (const aggressive of [false, true]) {
  const f = fixture('lucy', { cuddleChaseAggressive: aggressive }); f.girl.mode = mode;
  f.girl.carriedToRoomCatId = mode === 'carrying-cat' ? 'reserved-cat' : null;
  const before = copy({ mode: f.girl.mode, carried: f.girl.carriedToRoomCatId });
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.deepEqual(copy({ mode: f.girl.mode, carried: f.girl.carriedToRoomCatId }), before,
    'Pursuit may not interrupt mandatory work, perched activities or carried cats.');
}

// Early pursuit is visibly broader and faster; the later profile retains
// the original pace. These checks measure actual movement and acquisition.
for (const fps of [30, 60, 120]) {
  for (const [aggressive, speed] of [[false, 140], [true, 190]]) {
    const f = fixture('lucy', { cuddleChaseAggressive: aggressive });
    f.player.x = 220;
    f.advance(.5, fps);
    assert.ok(Math.abs(f.girl.x - speed * .5) < 1e-6,
      `The ${aggressive ? 'early' : 'later'} pursuit must move at its actual ${speed} unit pace.`);
    assert.equal(f.encounter.cuddledBy, null);
  }
  const wide = fixture('lucy', { cuddleChaseAggressive: true });
  wide.player.x = 350; wide.step(1 / fps);
  assert.equal(wide.girl.mode, 'chasing-cuddle', 'An early free girl must notice Broichan beyond the gentle notice range.');
  const gentle = fixture(); gentle.player.x = 350; gentle.step(1 / fps);
  assert.equal(gentle.girl.mode, 'mischief', 'The later gentle profile keeps its original notice range.');

  const memory = fixture('lucy', { cuddleChaseAggressive: true });
  memory.player.x = 300; memory.advance(.1, fps);
  const seen = { x: memory.player.x, y: memory.player.y };
  const acquired = { x: memory.girl.x, y: memory.girl.y };
  const beforeHiddenPlans = memory.targets.length;
  const wall = { type: 'rect', x: 150, y: -200, width: 8, height: 400 };
  memory.context.solids.push(wall);
  memory.player.x = 1000; memory.player.y = 100;
  memory.advance(.3, fps);
  assert.equal(memory.girl.mode, 'chasing-cuddle', 'Losing sight must leave a short search toward the last visible position.');
  assert.ok(memory.girl.x > acquired.x, 'The girl must physically continue her recorded search.');
  assert.ok(memory.targets.slice(beforeHiddenPlans).every(point => distance(point, seen) <= GIRLS_PROTOTYPE.cuddleRange),
    'Routes after occlusion must remain anchored to what was seen, never follow the hidden dog.');
  assert.equal(memory.encounter.cuddledBy, null);
  assert.equal(circleTouchesSolid(memory.girl.x, memory.girl.y, memory.girl.radius, wall), false);
  memory.advance(GIRLS_CUDDLE_CHASE_AGGRESSIVE.lastSeenSeconds + .1, fps);
  assert.equal(memory.girl.cuddleChase, null, 'Last-seen searching must expire instead of tracking through walls forever.');
  assert.equal(memory.girl.mode, 'mischief');

  for (const routeBlocked of [false, true]) {
    const corner = fixture('lucy', { cuddleChaseAggressive: true });
    Object.assign(corner.girl, { x: 0, y: 30 });
    Object.assign(corner.player, { x: 130, y: -20 });
    const cornerWall = { type: 'rect', x: 100, y: 0, width: 10, height: 100 };
    corner.context.solids.push(cornerWall);
    corner.step(1 / fps);
    assert.equal(corner.girl.mode, 'chasing-cuddle');
    const lastVisible = { x: corner.player.x, y: corner.player.y };
    corner.player.y = 0;
    assert.equal(corner.context.canActorStand(corner.girl, lastVisible), false,
      'The dog just around the corner must still physically overlap the exact remembered point.');
    const attempts = [];
    corner.context.planRoute = (_girl, point) => {
      attempts.push({ ...point });
      return routeBlocked ? null : [{ ...point }];
    };
    for (let frame = 0; frame < Math.round(.3 * fps); frame++) {
      corner.step(1 / fps);
      assert.equal(corner.girl.mode, 'chasing-cuddle',
        'A remembered point occupied by the nearby hidden dog must not blink the search off.');
      assert.equal(circleTouchesSolid(corner.girl.x, corner.girl.y, corner.girl.radius, cornerWall), false);
    }
    assert.ok(attempts.length > 0, 'The expired replan must try a safe frozen approach shell.');
    assert.ok(attempts.every(point => distance(point, lastVisible) <= GIRLS_PROTOTYPE.cuddleRange));
    if (routeBlocked) {
      corner.player.y = 90;
      const beforeMovedPlans = attempts.length;
      corner.advance(.8, fps);
      assert.equal(corner.girl.mode, 'chasing-cuddle', 'A rejected hidden route must retain its remaining bounded search.');
      assert.ok(attempts.length > beforeMovedPlans, 'The blocked search must retry safe approaches.');
      assert.ok(attempts.slice(beforeMovedPlans).every(point => distance(point, lastVisible) <= GIRLS_PROTOTYPE.cuddleRange),
        'Retries must use the old visible point even after the hidden dog moves farther behind the wall.');
      corner.advance(GIRLS_CUDDLE_CHASE_AGGRESSIVE.lastSeenSeconds + .1, fps);
      assert.equal(corner.girl.cuddleChase, null, 'Failed approaches must never extend the last-seen timeout.');
      assert.equal(corner.girl.mode, 'mischief');
    }
  }

  const reacquired = fixture('lucy', { cuddleChaseAggressive: true });
  reacquired.player.x = 300; reacquired.advance(.1, fps);
  reacquired.context.solids.push({ ...wall });
  reacquired.player.y = 100; reacquired.advance(.2, fps);
  const beforeVisiblePlans = reacquired.targets.length;
  reacquired.context.solids = [];
  reacquired.advance(.3, fps);
  assert.equal(reacquired.girl.mode, 'chasing-cuddle');
  assert.ok(reacquired.targets.slice(beforeVisiblePlans).some(point => point.y > 50),
    'Seeing Broichan again must replace the old search with his newly visible position.');
  reacquired.player.crawlSpaceId = 'under-test-furniture';
  reacquired.step(1 / fps);
  assert.equal(reacquired.girl.cuddleChase, null, 'Hiding must cancel pursuit immediately, including last-seen memory.');
  assert.equal(reacquired.girl.mode, 'mischief');

  for (const activity of ['seat', 'couch']) {
    const f = fixture(activity === 'couch' ? 'julia' : 'lucy', { cuddleChaseAggressive: true });
    f.player.x = 1000;
    f.encounter.random = () => 0;
    f.encounter.config.furnitureSitChance = 1;
    if (activity === 'seat') f.encounter.config.seats = { [f.girl.id]: [{
      furnitureId: 'test-seat', point: { x: 80, y: 0 }, approaches: [{ x: 60, y: 0 }],
    }] };
    else f.encounter.config.couchAcrobatics = { furnitureId: 'test-couch',
      girlIds: [f.girl.id], chance: 1, approach: { x: 60, y: 0 },
      seated: { x: 100, y: 0 }, stand: { x: 140, y: 0 }, direction: { x: 1, y: 0 } };
    assert.equal(beginRoamActivity(f.girl, f.encounter, f.context), false,
      'Early free girls must not reserve a new leisure activity instead of remaining available to chase.');
    assert.equal(f.girl.seat, null); assert.equal(f.girl.acrobatics, null);
    f.context.cuddleChaseAggressive = false;
    assert.equal(beginRoamActivity(f.girl, f.encounter, f.context), true,
      'The normal profile must restore ordinary seating and sofa activities.');
    assert.equal(f.girl.mode, activity === 'seat' ? 'approaching-seat' : 'approaching-couch');
    const reserved = copy({ mode: f.girl.mode, route: f.girl.route,
      seat: f.girl.seat, acrobatics: f.girl.acrobatics });
    f.context.cuddleChaseAggressive = true;
    updateGirlCuddleChase(f.girl, f.encounter, 1 / fps, f.context);
    assert.deepEqual(copy({ mode: f.girl.mode, route: f.girl.route,
      seat: f.girl.seat, acrobatics: f.girl.acrobatics }), reserved,
    'A profile change must not interrupt an activity already in progress.');
  }
}

function placeRuntimeAudience(game, radii = [80, 100, 120, 150], direct = false, id = 'lucy') {
  game.run(`{
    const girl=state.girls.girls.find(girl=>girl.id===${JSON.stringify(id)});
    const player=state.player;
    const point=${JSON.stringify(radii)}.flatMap(radius=>Array.from({length:16},(_,index)=>({
      x:player.x+Math.cos(index*Math.PI/8)*radius,y:player.y+Math.sin(index*Math.PI/8)*radius})))
      .find(point=>canAutonomousStand(girl,point)&&!isSightBlocked(point,player,solids)
        && (!${direct} || canAutonomousTraverse(girl,point,{
          x:player.x+(point.x-player.x)*28/Math.hypot(point.x-player.x,point.y-player.y),
          y:player.y+(point.y-player.y)*28/Math.hypot(point.x-player.x,point.y-player.y)})));
    if(!point)throw new Error('A real collision-clear chase start is required.');
    Object.assign(girl,point,{mode:'mischief',seat:null,acrobatics:null,catTask:null,
      carriedToRoomCatId:null,route:null,routeTarget:null,cuddleChase:null,
      cuddleChaseRetryRemaining:0,roamActivityRemaining:100,wanderPause:100});
    state.player.action=null;state.player.velocity={x:0,y:0};
  }`);
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=furniture');
  game.advance(60, fps);
  game.run(`{
    globalThis.juliaVoiceStarts = 0;
    stiltonAudio.girlChase = id => { if (id === 'julia') juliaVoiceStarts++; };
    const girl = state.girls.girls.find(girl => girl.id === 'julia');
    const player = state.player;
    const starts = [1545, 1560, 1575].flatMap(y => [540, 555, 570, 585].map(x => ({ x, y })));
    const from = starts.find(point => {
      const end = { x: point.x + 150, y: point.y }, behind = { x: point.x - 95, y: point.y };
      return canStandAt(point.x, point.y, 14) && canStandAt(end.x, end.y, 14)
        && canAutonomousStand(girl, behind) && canJumpTraverse(point, end)
        && !isSightBlocked(behind, end, solids);
    });
    if (!from) throw new Error('A clear floor jump with Julia in sight is required.');
    Object.assign(player, from, { facing: { x: 1, y: 0 }, action: null, velocity: { x: 0, y: 0 } });
    Object.assign(girl, { x: from.x - 95, y: from.y, mode: 'mischief',
      roamActivityRemaining: Infinity, wanderPause: Infinity });
  }`);
  const julia = 'state.girls.girls.find(girl => girl.id === "julia")';
  game.until(`${julia}.mode === 'chasing-cuddle'`, 2, fps);
  assert.equal(game.run('juliaVoiceStarts'), 1);
  game.key(' '); game.keyUp(' ');
  assert.equal(game.run('Boolean(state.player.jump && !state.player.jump.landingFurnitureId)'), true);
  game.advance(1 / fps, fps);
  assert.equal(game.run(`${julia}.cuddleChase?.announced`), true, 'A jump retains the announced pursuit.');
  assert.equal(game.run('state.girls.cuddledBy'), null, 'A jump cannot start a cuddle in the air.');
  game.until('!state.player.jump', 1, fps);
  game.advance(.4, fps);
  assert.equal(game.run(`${julia}.mode`), 'chasing-cuddle', 'Julia resumes the same pursuit after landing.');
  assert.equal(game.run('juliaVoiceStarts'), 1, 'Landing cannot replay Julia’s announcement.');
}

for (const id of ['elizabeth', 'lucy']) {
  const game = await gameHarness('?stage=furniture');
  game.advance(60);
  game.run(`globalThis.voiceStarts = [];
    stiltonAudio.girlChase = girlId => voiceStarts.push(girlId);
    for (const girl of state.girls.girls) if (girl.id !== '${id}') girl.mode = 'playing';`);
  placeRuntimeAudience(game, undefined, false, id);
  game.until(`state.girls.girls.some(girl => girl.id === '${id}' && girl.mode === 'chasing-cuddle')`, 3);
  assert.deepEqual(game.json('voiceStarts'), [id], `${id} plays her own voice once in the game.`);
  assert.equal(game.run(`state.girls.girls.find(girl => girl.id === '${id}').speechRemaining`), 0);
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=furniture');
  game.advance(60, fps);
  game.run('globalThis.juliaVoiceStarts=0;stiltonAudio.girlChase=id=>{if(id==="julia")juliaVoiceStarts++}');
  placeRuntimeAudience(game, undefined, false, 'julia');
  game.until('state.girls.girls.some(girl=>girl.id==="julia"&&girl.mode==="chasing-cuddle")', 3, fps);
  assert.equal(game.run('state.livingRoomMission.furnitureWorkStarted'), false);
  assert.equal(game.run('juliaVoiceStarts'), 1, 'Ordinary gameplay plays Julia’s chase voice on the first pursuit route.');
  assert.equal(game.run('state.girls.girls.find(girl=>girl.id==="julia").speechRemaining'), 0);
  const paused = game.json('({girls:state.girls,items:state.looseItems,player:state.player})');
  game.run('controlsPanel.hidden=false'); game.advance(2, fps);
  assert.deepEqual(game.json('({girls:state.girls,items:state.looseItems,player:state.player})'), paused);
  game.run('controlsPanel.hidden=true;storyUI={paused:true,editing:false,render(){}}');
  game.advance(2, fps);
  assert.deepEqual(game.json('({girls:state.girls,items:state.looseItems,player:state.player})'), paused,
    'Story reading freezes pursuit and ownership together.');
  game.run('storyUI=null');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.livingRoomMission.furnitureWorkStarted'), false);
  assert.equal(game.run('state.girls.cuddleReleaseRemaining'), 0);
  assert.equal(game.run('state.girls.girls.every(girl=>!girl.cuddleChase&&girl.cuddleChaseRetryRemaining===0)'), true);
  const qa = await gameHarness('?scenario=living-room');
  placeRuntimeAudience(qa); qa.run('state.livingRoomMission.furnitureWorkStarted=true'); qa.advance(.1, fps);
  assert.equal(qa.run('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")'), false,
    'Existing focused living-room QA remains an opt-out from ordinary household pursuit.');
}

// Exercise each ordinary entry point without inventing furniture-work or
// chapter-completion flags. Only the audience's free position is arranged;
// all collision, household and cuddle gates remain the real stage setup.
for (const fps of [30, 60, 120]) for (const stage of ['rug', 'furniture', 'lego', 'stealth', 'hoover']) {
  const game = await gameHarness(`?stage=${stage}`);
  if (['rug', 'furniture'].includes(stage)) game.advance(60, fps);
  placeRuntimeAudience(game);
  const before = game.json('({started:state.livingRoomMission.furnitureWorkStarted,complete:state.livingRoomMission.complete,chapter:state.livingRoomMission.chapterFlow,lego:state.girls.legoStage})');
  if (['rug', 'furniture'].includes(stage)) assert.equal(before.started, false);
  else assert.deepEqual({ complete: before.complete, chapter: before.chapter, lego: before.lego },
    { complete: true, chapter: false, lego: 'out' });
  game.until('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")', 3, fps);
  if (stage === 'lego') {
    // This entry now begins before Stilton. A catch requiring locked F would
    // strand the player, so the real first-fart gate prevents that hold.
    game.advance(5, fps);
    assert.equal(game.run('state.girls.cuddledBy'), null);
    assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
    game.key('f'); game.advance(.4, fps); game.keyUp('f');
    assert.notEqual(game.run('state.player.action?.kind'), 'fart');
    continue;
  }
  game.until('Boolean(state.girls.cuddledBy)', 5, fps);
  assert.equal(game.run('state.girls.cuddledBy'), 'lucy', `${stage} at ${fps} fps must use the visible pursuing girl.`);
  assert.equal(game.run('canAutonomousStand(state.girls.girls.find(girl=>girl.id==="lucy"),state.girls.girls.find(girl=>girl.id==="lucy"))'), true,
    'A real-stage catch must leave the girl clear of Broichan, furniture and other actors.');
  assert.equal(game.run('state.girls.cuddleDuration'), 3);
  if (before.lego === 'out') {
    if (['stealth', 'hoover'].includes(stage)) {
      assert.equal(game.run('state.girls.girls.find(girl=>girl.id==="lucy").leftPlayArea'), true,
        'Later-stage free girls retain their completed play-area departure.');
    }
    const releasedBefore = game.run('state.girls.cuddleReleasedCount');
    game.key('f'); game.advance(.4, fps); game.keyUp('f');
    assert.equal(game.run('state.girls.cuddledBy'), null,
      `${stage} at ${fps} fps: F must release a chasing girl even after she has left the play area.`);
    assert.equal(game.run('state.girls.cuddleReleasedCount'), releasedBefore + 1);
    assert.ok(game.run('state.girls.cuddleReleaseRemaining') > 0);
    assert.equal(game.run('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")'), false,
      'The releasing girl’s grace protects Broichan from every other pursuer.');
  }
}

// The last real Lego block changes the ordinary runtime profile. The
// furniture chapter has already finished here, but early pursuit persists.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=lego');
  // Inspect the existing post-Stilton pursuit profile here. The actual visible
  // Lego start and its locked first fart are exercised by verify-lego-start.
  game.run("Object.assign(state.legoChapter,{phase:'sweep',currentSubtaskId:'lego-sweep',fartUnlocked:true});state.girls.fartUnlocked=true");
  placeRuntimeAudience(game, [300], true);
  game.run('state.girls.lego.forEach((piece,index)=>piece.tidy=index<state.girls.lego.length-1);updateMission(0)');
  assert.equal(game.run('state.livingRoomMission.complete'), true);
  assert.equal(game.run('legoRemaining(state.girls)'), 1);
  assert.equal(game.run('state.householdSequence.parentsReady'), false);
  game.until('state.girls.girls.find(girl=>girl.id==="lucy").mode==="chasing-cuddle"', 3, fps);
  const beforeEarly = game.json('({x:state.girls.girls.find(girl=>girl.id==="lucy").x,y:state.girls.girls.find(girl=>girl.id==="lucy").y})');
  game.advance(1 / fps, fps);
  const early = game.json('({x:state.girls.girls.find(girl=>girl.id==="lucy").x,y:state.girls.girls.find(girl=>girl.id==="lucy").y,mode:state.girls.girls.find(girl=>girl.id==="lucy").mode})');
  assert.equal(early.mode, 'chasing-cuddle', 'Early acquisition must continue until the final Lego block is put away.');
  assert.ok(Math.abs(distance(early, beforeEarly) - 190 / fps) < 1e-6);

  game.run('state.girls.lego.at(-1).tidy=true;updateLegoGameplay(0);updateMission(0)');
  assert.equal(game.run('legoRemaining(state.girls)'), 0);
  assert.equal(game.run('state.householdSequence.parentsReady'), true);
  game.advance(1 / fps, fps);
  const afterLego = game.json('({x:state.girls.girls.find(girl=>girl.id==="lucy").x,y:state.girls.girls.find(girl=>girl.id==="lucy").y,mode:state.girls.girls.find(girl=>girl.id==="lucy").mode})');
  assert.equal(afterLego.mode, 'chasing-cuddle', 'A visible active pursuit may continue at the gentler pace.');
  assert.ok(Math.abs(distance(afterLego, early) - GIRLS_CUDDLE_CHASE.speed / fps) < 1e-6,
    'Finishing Lego must immediately restore the ordinary pursuit speed.');
  placeRuntimeAudience(game, [300], true);
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.girls.girls.find(girl=>girl.id==="lucy").mode'), 'mischief',
    'After Lego, a fresh pursuit must use the original shorter notice range.');
}

console.log('Cuddle chase PASS: stronger early pursuit until the final Lego block, original later pace, bounded non-omniscient last-seen searches, leisure restored after Lego, physical pursuit/catches throughout ordinary play, original whole-cast7/5/3s grace and hold rules, protected work/cat calls/ownership, pause/restart and QA opt-out at30/60/120fps.');
