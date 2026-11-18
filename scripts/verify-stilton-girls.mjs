import assert from 'node:assert/strict';
import { beginPlayCirclePush, createGirlsEncounter, emitFart, girlsFartAvailable,
  girlsInFartRange, updateGirls, updatePlayCirclePush } from '../src/girls-encounter.js';
import { isCatBusyInBedroom, settleBusyCatInBedroom } from '../src/cat-system.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';
import { createLegoChapter, updateLegoChapter } from '../src/lego-stilton.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const oneGirl = [{ id: 'lucy', label: 'Lucy', spawn: { x: -40, y: 0 }, roomItems: 0, messDropCount: 0 }];
function encounterFor(girls = oneGirl) {
  return createGirlsEncounter({ girls, playCircle: { centre: { x: 0, y: 0 }, radius: 40 },
    roomRoutes: {}, returnRoutes: {}, lego: [], fartSupply: 3, cuddleEnabled: false,
    lucyLegoDestination: { x: -40, y: 0 }, random: () => .5 });
}
function pushContext(encounter, player, extra = {}) {
  return {
    player, solids: [], isWalkable: () => true,
    canActorStand: (actor, point, { ignoreActorIds = [] } = {}) =>
      (ignoreActorIds.includes('player') || distance(point, player) >= actor.radius + player.radius - .001),
    canPlayerStand: () => true,
    ...extra,
  };
}

for (const fps of [30, 60, 120]) {
  const encounter = encounterFor();
  const player = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
  const callbacks = [];
  const context = pushContext(encounter, player, { onPlayCircleReleased: value => callbacks.push(value) });
  assert.equal(beginPlayCirclePush(encounter, player).started, true);
  assert.equal(encounter.playCirclePushFinishedCount, 0, 'Claiming an intrusion gives no refusal completion.');
  let result;
  for (let frame = 0; frame < fps * 5 && encounter.playCirclePush; frame++) {
    const before = { x: player.x, y: player.y };
    result = updatePlayCirclePush(encounter, 1 / fps, context);
    assert.ok(distance(before, player) <= 68 / fps + .001, 'A refusal uses paired motion, never a jump.');
    assert.ok(distance(player, encounter.girls[0]) >= 28 - .001);
  }
  assert.equal(result.finished, true);
  assert.equal(result.released, encounter.lastPlayCircleRelease);
  assert.equal(result.released.contacted, true);
  assert.equal(result.released.aborted, false);
  assert.ok(result.released.moved > 40, 'The release records genuine player displacement.');
  assert.ok(distance(player, encounter.playCircle.centre) >= 54);
  assert.equal(encounter.playCirclePushFinishedCount, 1);
  assert.deepEqual(callbacks, [result.released], 'A real release notifies its gameplay observer once.');
  assert.deepEqual(result.released.position, { x: player.x, y: player.y });
  updatePlayCirclePush(encounter, 1 / fps, context);
  assert.equal(callbacks.length, 1);

  const pending = encounterFor();
  const waitingPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
  beginPlayCirclePush(pending, waitingPlayer);
  let pendingResult;
  for (let frame = 0; frame < fps * 5 && pending.playCirclePush; frame++) {
    pendingResult = updatePlayCirclePush(pending, 1 / fps, pushContext(pending, waitingPlayer, {
      canActorStand: () => false, planRoute: () => ROUTE_PENDING,
    }));
  }
  assert.equal(pendingResult.aborted, true);
  assert.equal(pending.lastPlayCircleRelease.contacted, false);
  assert.equal(pending.lastPlayCircleRelease.moved, 0);
  assert.equal(pending.playCirclePushFinishedCount, 0, 'An unreachable approach never invents a refusal.');

  const blocked = encounterFor();
  const blockedPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
  beginPlayCirclePush(blocked, blockedPlayer);
  let block = false;
  const blockedContext = pushContext(blocked, blockedPlayer, { canPlayerStand: () => !block });
  let blockedResult;
  for (let frame = 0; frame < fps * 5 && blocked.playCirclePush; frame++) {
    if (blocked.playCirclePush.moved > 4) block = true;
    blockedResult = updatePlayCirclePush(blocked, 1 / fps, blockedContext);
  }
  assert.equal(blockedResult.aborted, true);
  assert.equal(blocked.lastPlayCircleRelease.contacted, true);
  assert.ok(blocked.lastPlayCircleRelease.moved > 0);
  assert.equal(blocked.playCirclePushFinishedCount, 0, 'A stalled partial shove is released without completion.');
  assert.equal(blocked.playCircleMustExit, true);
  assert.equal(beginPlayCirclePush(blocked, blockedPlayer).started, false);
  blockedPlayer.x = 200;
  blockedPlayer.y = 200;
  beginPlayCirclePush(blocked, blockedPlayer);
  assert.equal(blocked.playCircleMustExit, false);
  block = false;
  for (let frame = 0; frame < fps * 5 && blocked.girls[0].mode !== 'playing'; frame++) {
    updateGirls(blocked, 1 / fps, blockedContext);
  }
  assert.equal(blocked.girls[0].mode, 'playing');
  for (let frame = 0; frame < fps; frame++) updateGirls(blocked, 1 / fps, blockedContext);
  assert.equal(blocked.playCircleReleaseRemaining, 0);
  blockedPlayer.x = 10;
  blockedPlayer.y = 0;
  assert.equal(beginPlayCirclePush(blocked, blockedPlayer).started, true);
  for (let frame = 0; frame < fps * 5 && blocked.playCirclePush; frame++) {
    updatePlayCirclePush(blocked, 1 / fps, blockedContext);
  }
  assert.equal(blocked.playCirclePushFinishedCount, 1, 'Walking clear and retrying recovers a blocked real push.');

  // A live blocker can occupy the padded route endpoint after the girl has
  // committed to her approach. Whole-body exit, rather than that exact extra
  // padding, is the actual gameplay refusal that releases the kitchen search.
  const exiting = encounterFor();
  const exitingPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
  const chapter = createLegoChapter();
  updateLegoChapter(chapter, 0, { girls: exiting, player: exitingPlayer, ready: true });
  assert.equal(chapter.phase, 'try');
  const exitCallbacks = [];
  let endpointBlocked = false;
  const exitingContext = pushContext(exiting, exitingPlayer, {
    canPlayerStand: point => !endpointBlocked || point.x <= 55.5,
    onPlayCircleReleased: value => exitCallbacks.push(value),
  });
  const exitClaim = beginPlayCirclePush(exiting, exitingPlayer);
  const paddedTarget = { ...exitClaim.target };
  let exitResult, beforeExit;
  for (let frame = 0; frame < fps * 5 && exiting.playCirclePush; frame++) {
    if (exiting.playCirclePush.phase === 'pushing' && exitingPlayer.x >= 50) endpointBlocked = true;
    beforeExit = { x: exitingPlayer.x, y: exitingPlayer.y };
    exitResult = updatePlayCirclePush(exiting, 1 / fps, exitingContext);
    updateLegoChapter(chapter, 1 / fps, { girls: exiting, player: exitingPlayer, ready: true });
  }
  assert.equal(endpointBlocked, true, 'The route blocker must appear after the checked approach.');
  assert.equal(exitingContext.canPlayerStand(paddedTarget), false, 'The padded endpoint is now genuinely blocked.');
  assert.equal(exitResult.finished, true);
  assert.equal(exitResult.released.aborted, false);
  assert.equal(exitResult.released.contacted, true);
  assert.ok(exitResult.released.moved > 0);
  assert.ok(distance(beforeExit, exiting.playCircle.centre) < 54,
    'Release happens on the first actual whole-body exit frame.');
  assert.ok(distance(exitingPlayer, exiting.playCircle.centre) >= 54);
  assert.ok(exitingPlayer.x < paddedTarget.x, 'No padded endpoint or teleport is needed after the dog is clear.');
  assert.equal(exiting.playCirclePushFinishedCount, 1);
  assert.deepEqual(exitCallbacks, [exitResult.released]);
  assert.equal(chapter.phase, 'find', 'The actual outside-circle release immediately opens the kitchen subtask.');
  assert.ok(chapter.events.some(event => event.taskId === 'lego-find' && event.type === 'start'));
  updatePlayCirclePush(exiting, 1 / fps, exitingContext);
  assert.equal(exitCallbacks.length, 1, 'The completed shove cannot release the kitchen twice.');
}

const radialGirls = [
  { id: 'elizabeth', label: 'Elizabeth', spawn: { x: -80, y: 0 } },
  { id: 'julia', label: 'Julia', spawn: { x: 80, y: 0 } },
  { id: 'lucy', label: 'Lucy', spawn: { x: 0, y: 80 } },
];
const origin = { x: 0, y: 0 };
const blockedSight = [{ type: 'rect', x: 40, y: -20, width: 5, height: 40 }];
const radial = encounterFor(radialGirls);
radial.fartUnlocked = false;
assert.equal(girlsFartAvailable(radial), false);
const snapshot = JSON.stringify(radial);
assert.equal(emitFart(radial, { origin, direction: { x: 1, y: 0 } }).emitted, false);
assert.equal(JSON.stringify(radial), snapshot, 'Locked manual F cannot consume, emit or react.');
assert.deepEqual(girlsInFartRange(radial, { origin, radius: 100 }).map(girl => girl.id),
  ['elizabeth', 'julia', 'lucy'], 'The automatic cloud covers every direction.');
assert.deepEqual(girlsInFartRange(radial, { origin, radius: 100, solids: blockedSight }).map(girl => girl.id),
  ['elizabeth', 'lucy'], 'Circular range still respects walls.');
radial.fartSupply = 0;
const automatic = emitFart(radial, { origin, automatic: true, radius: 100, solids: blockedSight });
assert.equal(automatic.emitted, true);
assert.deepEqual(automatic.affected.map(girl => girl.id), ['elizabeth', 'lucy']);
assert.equal(radial.fartSupply, 0, 'A timed chapter fart uses no manual supply, including retries.');
assert.equal(radial.fartUnlocked, false, 'Emission alone never opens the chapter gate.');
assert.equal(radial.gasClouds[0].radial, true);
assert.equal(radial.gasClouds[0].radius, 100);
assert.deepEqual(radial.gasClouds[0].origin, origin);
assert.equal(radial.girls[1].mode, 'playing');
radial.fartUnlocked = true;
assert.equal(girlsFartAvailable(radial), true);
const qa = encounterFor();
assert.equal(qa.fartUnlocked, null);
assert.equal(girlsFartAvailable(qa), true, 'Focused QA defaults keep their existing F contract.');

// Player F uses the same circular footprint as its visible fog. The manual
// unlock and finite supply still apply, while facing and former play-area
// membership cannot protect an in-range girl or the current cuddler.
for (const position of [{ x: -80, y: 0 }, { x: 80, y: 0 }, { x: 0, y: -80 }, { x: 0, y: 80 }]) {
  const manual = encounterFor([{ ...oneGirl[0], spawn: position }]);
  const girl = manual.girls[0];
  girl.leftPlayArea = true;
  girl.mode = 'cuddling';
  girl.facing = { x: 1, y: 0 };
  manual.cuddledBy = girl.id;
  manual.fartUnlocked = false;
  const lockedManual = JSON.stringify(manual);
  assert.equal(emitFart(manual, { origin, direction: { x: 1, y: 0 }, radial: true, radius: 100 }).emitted, false);
  assert.equal(JSON.stringify(manual), lockedManual);
  manual.fartUnlocked = true;
  manual.fartSupply = 1;
  const result = emitFart(manual, { origin, direction: { x: 1, y: 0 }, radial: true, radius: 100 });
  assert.deepEqual(result.affected, [girl], 'Manual radial F reaches front, back and both sides, including former play-area girls.');
  assert.equal(manual.cuddledBy, null, 'A reached former play-area cuddler releases Broichan.');
  assert.equal(girl.mode, 'reacting');
  assert.equal(manual.fartSupply, 0);
  assert.equal(manual.gasClouds[0].radial, true);
  assert.equal(manual.gasClouds[0].radius, 100);
  const emptyManual = JSON.stringify(manual);
  assert.equal(emitFart(manual, { origin, radial: true, radius: 100 }).emitted, false);
  assert.equal(JSON.stringify(manual), emptyManual, 'An exhausted manual supply emits no extra circular effect.');
}

for (const fps of [30, 60, 120]) for (const radial of [false, true]) {
  const seated = encounterFor([{ id: 'elizabeth', label: 'Elizabeth', spawn: { x: 80, y: 0 }, roomItems: 0, messDropCount: 0 }]);
  const girl = seated.girls[0];
  Object.assign(girl, { mode: 'seated-on-furniture', leftPlayArea: true,
    seat: { furnitureId: 'seat', point: { x: 80, y: 0 }, approach: { x: 40, y: 0 },
      approaches: [{ x: 40, y: 0 }], elapsed: 0, remaining: 10 } });
  const seatSolid = { id: 'seat', type: 'rect', x: 65, y: -20, width: 30, height: 40 };
  const result = emitFart(seated, { origin, radial, direction: { x: 1, y: 0 }, radius: 100, solids: [seatSolid] });
  assert.deepEqual(result.affected, [girl], 'A seated girl can smell the cloud over her own furniture.');
  assert.deepEqual({ x: girl.x, y: girl.y }, { x: 80, y: 0 }, 'The response never teleports a seated girl onto floor.');
  assert.ok(girl.pendingFartReaction);
  assert.equal(girl.mode, 'climbing-off-seat');
  assert.match(girl.speech, /disgusting/);
  let exitBlocked = true;
  const context = { player: { x: -200, y: -200, radius: 14 }, solids: [seatSolid],
    isWalkable: () => true, canActorStand: () => !exitBlocked };
  for (let frame = 0; frame < fps; frame++) updateGirls(seated, 1 / fps, context);
  assert.deepEqual({ x: girl.x, y: girl.y }, { x: 80, y: 0 }, 'A blocked checked exit waits on the furniture.');
  assert.ok(girl.pendingFartReaction);
  assert.equal(girl.mode, 'climbing-off-seat');
  exitBlocked = false;
  for (let frame = 0; frame < fps * 2 && girl.mode !== 'reacting'; frame++) {
    const before = { x: girl.x, y: girl.y };
    updateGirls(seated, 1 / fps, context);
    assert.ok(distance(before, girl) <= 150 / fps + .001, 'The checked furniture exit moves continuously.');
  }
  assert.equal(girl.mode, 'reacting');
  assert.equal(girl.pendingFartReaction, null);
  assert.equal(girl.seat, null);
  assert.deepEqual({ x: girl.x, y: girl.y }, { x: 40, y: 0 });

  const couch = encounterFor([{ id: 'julia', label: 'Julia', spawn: { x: 80, y: 0 }, roomItems: 0, messDropCount: 0 }]);
  couch.config.couchAcrobatics = { furnitureId: 'seat' };
  const julia = couch.girls[0];
  Object.assign(julia, { mode: 'couch-sitting', leftPlayArea: true,
    acrobatics: { approach: { x: 40, y: 0 }, seated: { x: 80, y: 0 }, stand: { x: 40, y: 0 },
      direction: { x: 1, y: 0 }, elapsed: 0, progress: 1, blockedFor: 0 } });
  assert.deepEqual(emitFart(couch, { origin, radial, direction: { x: 1, y: 0 }, radius: 100, solids: [seatSolid] }).affected, [julia]);
  assert.deepEqual({ x: julia.x, y: julia.y }, { x: 80, y: 0 }, 'A couch response uses the existing physical exit, never the old instant stand-point move.');
  for (let frame = 0; frame < fps * 2 && julia.mode !== 'reacting'; frame++) {
    const before = { x: julia.x, y: julia.y };
    updateGirls(couch, 1 / fps, { ...context, canActorStand: () => true });
    assert.ok(distance(before, julia) <= 100 / fps + .001);
  }
  assert.equal(julia.mode, 'reacting');
  assert.equal(julia.acrobatics, null);
  assert.deepEqual({ x: julia.x, y: julia.y }, { x: 40, y: 0 });

  const approaching = encounterFor([{ id: 'julia', label: 'Julia', spawn: { x: 30, y: 60 }, roomItems: 0, messDropCount: 0 }]);
  const walker = approaching.girls[0];
  Object.assign(walker, { mode: 'approaching-couch', leftPlayArea: true,
    acrobatics: { approach: { x: 40, y: 0 }, seated: { x: 80, y: 0 }, stand: { x: 40, y: 0 },
      direction: { x: 1, y: 0 }, elapsed: 0, progress: 0, blockedFor: 0 } });
  assert.deepEqual(emitFart(approaching, { origin, radial, direction: { x: 1, y: 1 }, radius: 100 }).affected, [walker]);
  assert.equal(walker.mode, 'reacting');
  assert.deepEqual({ x: walker.x, y: walker.y }, { x: 30, y: 60 }, 'A floor-level couch approach reacts in place without jumping to a future exit.');
  assert.equal(walker.acrobatics, null);
}

// The radial API uses the same Lucy payload transition as ordinary farts and
// leaves cats already delivered by the optional job untouched.
const catEncounter = encounterFor(radialGirls);
const lucy = catEncounter.girls[2];
const busy = { id: 'busy-cat', x: 500, y: 500, radius: 10, mode: 'carried', carriedBy: 'lucy', surface: 'carried' };
const held = { id: 'held-cat', x: lucy.x, y: lucy.y, radius: 10,
  mode: 'cuddling-in-room', carriedBy: null, cuddledByLucy: true, surface: 'floor' };
const cats = { cats: [busy, held], handledCatIds: [] };
assert.equal(settleBusyCatInBedroom(cats, busy.id, { destination: { x: 500, y: 500 },
  room: { x: 450, y: 450, width: 100, height: 100 }, isClear: () => true }), true);
const savedBusy = JSON.stringify(busy);
emitFart(catEncounter, { origin, automatic: true, radius: 100, cats });
assert.equal(JSON.stringify(busy), savedBusy, 'A delivered busy cat keeps its ownership and bedroom activity.');
assert.equal(held.carriedBy, 'lucy');
assert.equal(held.mode, 'carried');
assert.equal(lucy.carriedToRoomCatId, held.id);

for (const fps of [30, 60, 120]) {
  const carrying = encounterFor();
  carrying.config.lucyRoomDestination = { x: -140, y: 0 };
  const lucy = carrying.girls[0];
  const owned = { id: 'owned-cat', x: lucy.x, y: lucy.y, radius: 10, mode: 'carried',
    carriedBy: 'lucy', surface: 'carried', reservedByLucy: true };
  const busy = { id: 'delivered-cat', x: 500, y: 500, radius: 10, mode: 'carried',
    carriedBy: 'lucy', surface: 'carried' };
  const system = { cats: [owned, busy], handledCatIds: [] };
  assert.equal(settleBusyCatInBedroom(system, busy.id, { destination: { x: 500, y: 500 },
    room: { x: 450, y: 450, width: 100, height: 100 }, isClear: () => true }), true);
  const deliveredBefore = JSON.stringify(busy);
  Object.assign(lucy, { mode: 'carrying-cat', leftPlayArea: true,
    catTask: { targetCatId: owned.id, optionalChallenge: true, returnToLego: false, resumeMode: 'mischief' },
    route: [{ x: -140, y: 0 }], routeTarget: { x: -140, y: 0 }, routeIndex: 0 });
  assert.deepEqual(emitFart(carrying, { origin, radial: true, radius: 100, cats: system }).affected, [lucy]);
  assert.equal(lucy.mode, 'carrying-cat', 'A carrying Lucy visibly reacts while preserving the actual cat-delivery activity.');
  assert.ok(lucy.pendingFartReaction);
  assert.equal(owned.carriedBy, 'lucy');
  const context = { cats: system, player: { x: 200, y: 200, radius: 14 }, solids: [], isWalkable: () => true,
    canActorStand: () => true, catChallengeRoom: { x: -180, y: -40, width: 80, height: 80 },
    catChallenge: { recruited: true, complete: false, catIds: [owned.id, busy.id], deliveredIds: [busy.id] } };
  for (let frame = 0; frame < fps * 4 && lucy.mode !== 'reacting'; frame++) {
    updateGirls(carrying, 1 / fps, context);
    if (owned.mode === 'carried') {
      assert.equal(owned.carriedBy, 'lucy');
      assert.ok(distance(lucy, owned) <= 2, 'The cat travels physically with Lucy while her fart reaction is pending.');
    } else assert.equal(isCatBusyInBedroom(owned), true, 'Only the real safe bedroom delivery may release ownership.');
  }
  assert.equal(lucy.mode, 'reacting');
  assert.equal(lucy.pendingFartReaction, null);
  assert.equal(isCatBusyInBedroom(owned), true);
  assert.equal(owned.carriedBy, null);
  assert.equal(JSON.stringify(busy), deliveredBefore, 'The pre-existing delivered busy cat is unchanged.');
}

// A fart can itself pick up Lucy's legacy cuddled Lego cat, just before the
// optional collector adopts it. That adoption must retain the received smell
// through the safe physical delivery instead of silently replacing the reaction.
for (const fps of [30, 60, 120]) for (const optional of [false, true]) {
  const adopting = encounterFor();
  adopting.config.lucyRoomDestination = { x: -140, y: 0 };
  adopting.config.roomRoutes = { lucy: [{ x: -140, y: 0 }] };
  const lucy = adopting.girls[0];
  const cat = { id: 'adopted-cat', x: lucy.x, y: lucy.y, radius: 10,
    mode: 'cuddling-in-room', surface: 'floor', carriedBy: null, cuddledByLucy: true,
    cuddleSpot: { x: -140, y: 0 }, lucyReturnRoute: [{ x: -140, y: 0 }] };
  const system = { cats: [cat], handledCatIds: [] };
  const challenge = { recruited: true, complete: false, catIds: [cat.id], deliveredIds: [] };
  const context = { cats: system, player: { x: 200, y: 200, radius: 14 }, solids: [], isWalkable: () => true,
    canActorStand: () => true, catChallengeRoom: { x: -180, y: -40, width: 80, height: 80 },
    ...(optional ? { catChallenge: challenge } : {}) };
  assert.deepEqual(emitFart(adopting, { origin, radial: true, radius: 100, cats: system }).affected, [lucy]);
  assert.equal(lucy.mode, 'reacting');
  assert.ok(lucy.pendingFartReaction);
  assert.equal(cat.carriedBy, 'lucy');
  let sawAdoption = false, reactedAfterDelivery = false;
  for (let frame = 0; frame < fps * 5; frame++) {
    updateGirls(adopting, 1 / fps, context);
    sawAdoption ||= Boolean(lucy.catTask?.optionalChallenge);
    if (cat.mode === 'carried') {
      assert.equal(cat.carriedBy, 'lucy');
      assert.ok(distance(lucy, cat) <= 2);
    }
    if (optional && isCatBusyInBedroom(cat) && lucy.mode === 'reacting') reactedAfterDelivery = true;
  }
  assert.equal(sawAdoption, optional);
  if (optional) {
    assert.equal(isCatBusyInBedroom(cat), true);
    assert.equal(reactedAfterDelivery, true, 'Safe optional delivery must be followed by the preserved fart reaction.');
  } else {
    assert.equal(cat.mode, 'cuddling-in-room', 'Without the optional collector, the normal fart route safely delivers the cat once.');
    assert.equal(cat.carriedBy, null);
  }
  assert.equal(lucy.pendingFartReaction, null, 'A completed response must not pick up the same cat and react forever.');
}

console.log('Stilton girls PASS: real release evidence, blocked/pending recovery at 30/60/120 fps, manual/automatic circular range/LOS and supply gates, checked seated/couch exits, and preserved carrying/busy-cat ownership.');
