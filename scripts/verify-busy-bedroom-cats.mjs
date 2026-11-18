import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import {
  activeCatFurnitureSpot, beginCatCollection, blockingCats, carryCat, catWithLucy,
  catsNeedingLucy, ensureCollisionSafeCatSpawns, floorCats, holdCatForLucyCall,
  isCatBusyInBedroom, nearestCallableCat, nervousCatNearPlayer,
  pickUpCuddledCatWithLucy, releaseCatFromLucy, releaseCatFromLucyCall,
  releaseCatReservation, requiredCatsHandled, reserveCatForLucy, reactPlayerToCats,
  settleBusyCatInBedroom, settleCatWithLucy, shooCatsFromFurniture,
  syncCarriedCat, updateCats,
} from '../src/cat-system.js';
import { drawCat } from '../src/cat-renderer.js';

const snapshot = value => JSON.stringify(value);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Use the real accepted house, Lucy's current physical destination and live
// actor collision callbacks. The primitive does not own her arrival route.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=furniture');
  const system = game.run('state.cats');
  const room = game.run('layers.architecture.floorZones.find(zone=>zone.id==="lucy-bedroom").rect');
  const destination = game.run('state.girls.config.lucyRoomDestination');
  const lucy = game.run('state.girls.girls.find(girl=>girl.id==="lucy")');
  const isClear = game.run('(cat,point)=>canAutonomousStand(cat,point)');
  Object.assign(lucy, destination, { facing: { x: 1, y: 0 } });
  const settled = [];
  for (const cat of system.cats) {
    const untouched = snapshot(cat);
    assert.equal(settleBusyCatInBedroom(system, cat.id, { destination, room, isClear }), false,
      'An uncarried cat cannot receive delivery credit.');
    assert.equal(snapshot(cat), untouched);
    assert.equal(reserveCatForLucy(system, cat.id), true);
    assert.equal(beginCatCollection(system, cat.id), true);
    assert.equal(carryCat(system, cat.id, lucy.id), true);
    assert.equal(syncCarriedCat(system, cat.id, lucy), true);
    assert.equal(catWithLucy(system), cat);

    const before = snapshot({ cat, handled: system.handledCatIds });
    for (const options of [
      { destination, room, isClear: () => false },
      { destination, room: { ...room, width: 0 }, isClear },
      { destination: { x: NaN, y: 0 }, room, isClear },
      { destination, room },
      { destination: { x: room.x - 1000, y: room.y - 1000 }, room, isClear },
    ]) {
      assert.equal(settleBusyCatInBedroom(system, cat.id, options), false);
      assert.equal(snapshot({ cat, handled: system.handledCatIds }), before,
        'A blocked or invalid delivery must preserve ownership and progress atomically.');
    }
    assert.equal(settleBusyCatInBedroom(system, cat.id, { destination, room, isClear }), true);
    assert.equal(isCatBusyInBedroom(cat), true);
    assert.equal(cat.busy, true);
    assert.equal(cat.busyActivity, 'lucy-bedroom');
    assert.equal(cat.surface, 'floor');
    assert.equal(cat.carriedBy, null);
    assert.equal(cat.cuddledByLucy, false);
    assert.equal(cat.reservedByLucy, false);
    assert.equal(cat.callAttention, false);
    assert.equal(cat.resumeAfterLucy, null);
    assert.equal(cat.routePending, false);
    assert.equal(cat.routeTarget, null);
    assert.equal(cat.waitingForRoute, false);
    assert.equal(catWithLucy(system), null, 'A delivered cat cannot keep phantom ownership of Lucy.');
    assert.ok(isClear(cat, cat), 'The actual landing must clear furniture and actors.');
    assert.ok(cat.x >= room.x + cat.radius && cat.x <= room.x + room.width - cat.radius);
    assert.ok(cat.y >= room.y + cat.radius && cat.y <= room.y + room.height - cat.radius);
    for (const prior of settled) assert.ok(distance(cat, prior) >= cat.radius + prior.radius + 2,
      'Nonblocking delivered cats still require separate physical landing spots.');
    settled.push(cat);
  }
  assert.equal(system.handledCatIds.length, 3);
  assert.equal(requiredCatsHandled(system, system.cats.map(cat => cat.id)), true);
  assert.equal(floorCats(system).length, 0);
  assert.equal(blockingCats(system).length, 0);
  assert.equal(catsNeedingLucy(system).length, 0);
  const before = snapshot(system.cats);
  for (const cat of system.cats) {
    assert.equal(activeCatFurnitureSpot(cat), null);
    assert.equal(nearestCallableCat(system, cat, { targetCatId: cat.id }), null);
    assert.equal(nervousCatNearPlayer(system, cat), null);
    for (const transition of [holdCatForLucyCall, releaseCatFromLucyCall, reserveCatForLucy,
      releaseCatReservation, beginCatCollection, releaseCatFromLucy, settleCatWithLucy]) {
      assert.equal(transition(system, cat.id), false,
        'A delivered cat cannot be released, reclaimed or given legacy cuddle ownership.');
    }
    assert.equal(carryCat(system, cat.id, lucy.id), false);
    assert.equal(syncCarriedCat(system, cat.id, lucy), false);
    assert.equal(pickUpCuddledCatWithLucy(system, cat.id, lucy), false);
    assert.equal(settleBusyCatInBedroom(system, cat.id, { destination, room, isClear }), false);
    for (let frame = 0; frame < fps * 5; frame++) updateCats(system, 1 / fps, {
      player: { x: cat.x, y: cat.y },
      isWalkable: () => true, canActorStand: () => true,
      planRoute() { assert.fail('A busy cat must never request another route.'); },
    });
  }
  ensureCollisionSafeCatSpawns(system, { isClear() {
    assert.fail('Spawn recovery must not move an already delivered busy cat.');
  } });
  shooCatsFromFurniture(system, 'lucy-daybed', { canStand: () => true });
  assert.equal(snapshot(system.cats), before, 'All three remain occupied until restart.');
  const labels = [];
  const context = new Proxy({}, { get: (_, key) => key === 'measureText'
    ? text => ({ width: text.length * 6 }) : key === 'fillText'
      ? text => labels.push(text) : () => {} });
  drawCat(context, { cat: system.cats[0], time: 10 });
  assert.ok(labels.includes('BUSY IN LUCY’S ROOM'), 'The placeholder identifies the completed activity.');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.ok(game.run('state.cats.cats.every(cat=>cat.mode!=="busy-in-room"&&!cat.busy)'),
    'Restart creates the original shared cats again.');
}

// Collection must not silently give Lucy a second cat while one is carried.
const ownership = await gameHarness('?stage=furniture');
const cats = ownership.run('state.cats');
for (const cat of cats.cats.slice(0, 2)) {
  assert.equal(reserveCatForLucy(cats, cat.id), true);
  assert.equal(beginCatCollection(cats, cat.id), true);
}
assert.equal(carryCat(cats, cats.cats[0].id, 'lucy'), true);
const second = snapshot(cats.cats[1]);
assert.equal(carryCat(cats, cats.cats[1].id, 'lucy'), false);
assert.equal(snapshot(cats.cats[1]), second);
assert.equal(settleBusyCatInBedroom(cats, cats.cats[0].id, {
  destination: { x: 0, y: 0 }, room: { x: -100, y: -100, width: 200, height: 200 },
  isClear: () => true,
}), true);
assert.equal(carryCat(cats, cats.cats[1].id, 'lucy'), true,
  'Delivery releases Lucy to physically carry the next cat.');
// The legacy QA cuddle/release path remains distinct and renewable.
assert.equal(settleCatWithLucy(cats, cats.cats[1].id, { x: 500, y: 500 }), true);
assert.equal(catWithLucy(cats), cats.cats[1]);
assert.equal(isCatBusyInBedroom(cats.cats[1]), false);
assert.equal(releaseCatFromLucy(cats, cats.cats[1].id), true);

const legacy = cats.cats[1];
const lucy = { id: 'lucy', x: 500, y: 500, facing: { x: 1, y: 0 } };
assert.equal(reserveCatForLucy(cats, legacy.id), true);
assert.equal(beginCatCollection(cats, legacy.id), true);
assert.equal(carryCat(cats, legacy.id, lucy.id), true);
legacy.cuddleFurnitureSpot = { id: 'legacy-cuddle', furnitureId: 'lucy-daybed',
  accessPoints: [{ x: lucy.x, y: lucy.y }], perch: { x: lucy.x, y: lucy.y - 30 },
  facing: { x: 1, y: 0 } };
assert.equal(settleCatWithLucy(cats, legacy.id), true);
assert.equal(legacy.surface, 'furniture');
const furnitureCuddle = snapshot(legacy);
assert.equal(pickUpCuddledCatWithLucy(cats, legacy.id, lucy), false,
  'Default legacy pickup must remain floor-only.');
assert.equal(snapshot(legacy), furnitureCuddle);
assert.equal(pickUpCuddledCatWithLucy(cats, legacy.id, lucy, { allowFurniture: true }), true,
  'The physical optional coordinator can explicitly adopt a legacy furniture cuddle.');

const raised = cats.cats[2];
const spot = activeCatFurnitureSpot(raised);
assert.ok(spot && !spot.groundLevel);
let message = '';
cats.nervousCatId = null;
reactPlayerToCats(cats, { ...spot.perch }, {
  lucyCallStatus: () => 'optional-available', onMessage: text => { message = text; },
});
assert.match(message, /Face Lucy in clear view and press B to ask her to take the cats to her room\./,
  'An available optional task must explain its actual Lucy recruitment action.');

console.log('Busy-bedroom cats PASS: real Lucy room landings, three separate permanent cats, atomic blocked delivery, exclusive carrying, no phantom ownership/retargeting/slowdown, legacy cuddle path and restart at 30/60/120 fps.');
