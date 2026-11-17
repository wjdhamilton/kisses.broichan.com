import assert from 'node:assert/strict';
import { beginPlayCirclePush, createGirlsEncounter, emitFart, girlsFartAvailable,
  girlsInFartRange, updateGirls, updatePlayCirclePush } from '../src/girls-encounter.js';
import { settleBusyCatInBedroom } from '../src/cat-system.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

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

console.log('Stilton girls PASS: real release evidence, blocked/pending recovery at 30/60/120 fps, manual gate, automatic radial range/LOS/supply and preserved Lucy/busy-cat ownership.');
