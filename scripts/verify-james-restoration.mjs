import assert from 'node:assert/strict';
import { createJames, reactJamesToReveal, updateJames } from '../src/james-recruitment.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { claimItem } from '../src/item-ownership.js';
import { drawJames } from '../src/james-renderer.js';

const point = (x, y) => ({ x, y });
const job = (id, x, y) => ({ id, label: id, position: point(x, y), focusPoint: point(x + 30, y),
  restored: false, workSeconds: 0.3, progress: 0 });

function fixture(jobs, config = {}) {
  const bounds = { x: 0, y: 0, width: 600, height: 500 };
  const james = createJames({ spawn: point(80, 100), facing: point(-1, 0),
    ponderChance: 0, distractionChance: 0, random: () => 0.9, ...config });
  const items = [{ id: 'cushion', type: 'cushion', label: 'Cushion', radius: 7,
    position: point(110, 160), state: 'loose', ownerId: null, correctStorageId: 'basket' }];
  const calls = [];
  const context = {
    items, destinations: [{ id: 'basket', accepts: ['cushion'], position: point(460, 340), radius: 30 }],
    player: { id: 'broichan', x: 50, y: 450, radius: 14, carryingId: null },
    dynamicActors: [], solids: [], bounds, furnitureJobs: jobs,
    restoreFurniture(piece, actor) {
      assert.ok(Math.hypot(actor.x - piece.position.x, actor.y - piece.position.y) <= 3.0001,
        'Restoration must occur only at the physical work point.');
      assert.equal(piece.progress, 1, 'Master must spend the requested work time first.');
      calls.push(piece.id);
      piece.restored = true;
      return true;
    },
  };
  const step = () => {
    const before = point(james.x, james.y);
    updateJames(james, 1 / 60, context);
    assert.ok(Math.hypot(james.x - before.x, james.y - before.y) <= 105 / 60 + 0.001,
      'Working Master must never teleport.');
    for (const solid of context.solids) {
      if (james.onSofaPhone && solid.id === james.sofaRest?.sofaId) continue;
      assert.equal(circleTouchesSolid(james.x, james.y, james.radius - 0.001, solid), false,
        'Working Master must not pass through furniture or walls.');
    }
    for (const actor of [context.player, ...context.dynamicActors]) {
      assert.ok(Math.hypot(james.x - actor.x, james.y - actor.y) >= james.radius + actor.radius - 0.001,
        'Working Master must not pass through living actors.');
    }
  };
  const until = (predicate, seconds = 30) => {
    for (let frame = 0; frame < seconds * 60 && !predicate(); frame += 1) step();
    assert.ok(predicate(), `Expected state was not reached: ${JSON.stringify(james)}`);
  };
  const flash = () => {
    james.facing = point(-1, 0);
    return reactJamesToReveal(james, { ...context, origin: point(james.x - 60, james.y), direction: point(1, 0) });
  };
  return { james, items, calls, context, step, until, flash };
}

// Furniture is distinct useful work: nearest jobs precede loose objects, the
// first completed piece can introduce the phone beat, and only B resumes it.
{
  const near = job('Side table', 145, 100);
  const far = job('Chair', 280, 100);
  const f = fixture([far, near], { furniturePhoneAfter: 1, postStoreDelay: 0.15 });
  assert.equal(f.james.restoredFurnitureCount, 0);
  assert.match(f.flash(), /furniture/);
  f.until(() => f.james.mode === 'restoring');
  assert.equal(f.james.targetFurnitureId, near.id);
  assert.equal(near.restored, false);
  assert.equal(f.items[0].state, 'loose');
  f.until(() => f.james.mode === 'distracted');
  assert.deepEqual(f.calls, [near.id]);
  assert.equal(f.james.restoredFurnitureCount, 1);
  assert.equal(f.james.completedCount, 0);
  for (let frame = 0; frame < 120; frame += 1) f.step();
  assert.equal(f.james.mode, 'distracted');
  assert.equal(far.restored, false);
  assert.match(f.flash(), /phone away/);
  f.until(() => far.restored);
  assert.equal(f.james.restoredFurnitureCount, 2);
  assert.equal(f.james.milestones.resumedUsefulHelp, true);
  f.until(() => f.items[0].state === 'stored');
  assert.equal(f.james.completedCount, 1);
  assert.equal(f.james.distractionCount, 1);
}
console.log('Master furniture sequence PASS: physical timed work, nearest-first priority, one configured phone interruption and item work afterwards.');

// A worst-case phone roll must still let Broichan leave: three uninterrupted
// repairs, at most one interruption, then independent completion after B.
for (const roll of [0, 0.119, 0.12, 0.999]) {
  const jobs = Array.from({ length: 6 }, (_, index) => job(`Piece ${index + 1}`, 145 + index * 50, 100));
  const f = fixture(jobs, { random: () => roll, distractionChance: 0.12,
    distractionAfterFurniture: 3, distractionLimit: 1, postStoreDelay: 0.15 });
  f.james.distractionCount = 1; // His earlier sofa phone pose is not a work pause.
  f.flash();
  if (roll < 0.12) {
    f.until(() => f.james.mode === 'distracted');
    assert.equal(f.james.restoredFurnitureCount, 3, 'The first three repairs need no supervision.');
    assert.equal(f.james.workDistractionCount, 1);
    for (let frame = 0; frame < 120; frame += 1) f.step();
    assert.equal(f.james.restoredFurnitureCount, 3, 'An actual phone pause still needs a visible B.');
    f.flash();
  }
  // The player remains far away throughout every route and useful delivery.
  f.until(() => f.items[0].state === 'stored');
  assert.equal(f.james.restoredFurnitureCount, 6);
  assert.equal(f.james.workDistractionCount, roll < 0.12 ? 1 : 0,
    'Even a continually bad roll cannot cause a second work interruption.');
  assert.equal(f.james.distractionCount, 1 + f.james.workDistractionCount);
}
console.log('Master focus PASS: three uninterrupted repairs, 12% roll boundary, one work pause maximum, B recovery and independent completion away from Broichan.');

// A moving actor and wall both participate in the existing navigation, and
// another helper can claim a loose object while Master is occupied elsewhere.
{
  const piece = job('Chair', 360, 100);
  const f = fixture([piece]);
  f.context.solids = [{ type: 'rect', x: 185, y: 30, width: 28, height: 180 }];
  f.context.dynamicActors = [{ id: 'pa', x: 145, y: 100, radius: 17 }];
  f.flash();
  f.until(() => f.james.mode === 'seeking');
  const pa = { id: 'pa', carryingId: null };
  assert.equal(claimItem(pa, f.items[0], 'pa'), true);
  f.until(() => piece.restored);
  assert.equal(f.items[0].ownerId, 'pa');
  assert.equal(f.james.carryingId, null);
  assert.ok(f.james.travelledDistance > 300, 'Furniture work must route around the wall.');
}
console.log('Master furniture collision/ownership PASS: detours clear walls and actors while another helper retains its claimed item.');

// No completion credit is given until the world accepts the placement. A
// blocked final pose gets a bounded retry, then another job, then a later retry.
{
  const blocked = job('Table', 145, 100);
  const next = job('Chair', 260, 100);
  const f = fixture([blocked, next], { furnitureBlockedTimeout: 0.8, furnitureRetryDelay: 1.5 });
  const restore = f.context.restoreFurniture;
  let clear = false;
  let denied = 0;
  f.context.restoreFurniture = (piece, actor) => {
    if (piece === blocked && !clear) { denied += 1; return false; }
    return restore(piece, actor);
  };
  f.flash();
  f.until(() => denied > 0);
  assert.equal(blocked.restored, false);
  assert.equal(f.james.restoredFurnitureCount, 0);
  assert.match(f.james.speech, /room/);
  f.until(() => next.restored);
  assert.deepEqual(f.calls, [next.id]);
  clear = true;
  f.until(() => blocked.restored);
  assert.equal(f.james.restoredFurnitureCount, 2);
  assert.deepEqual(f.calls, [next.id, blocked.id]);
}
console.log('Master furniture placement PASS: rejected geometry receives no credit, asks for space, works elsewhere and retries.');

// Two rejected furniture moves must lead Master to clear a real loose object.
// Otherwise their cooldowns can alternate indefinitely while the blocker
// remains where it fell, even though Master is meant to be useful help.
{
  const first = job('Ottoman', 145, 100);
  const second = job('Small table', 260, 100);
  const f = fixture([first, second], { furnitureBlockedTimeout: 0.5, furnitureRetryDelay: 1 });
  let refusals = 0;
  f.context.restoreFurniture = () => { refusals += 1; return false; };
  f.flash();
  f.until(() => f.items[0].state === 'stored', 35);
  assert.ok(refusals >= 2, 'Both blocked pieces must be attempted before the loose-item fallback.');
  assert.equal(f.james.completedCount, 1);
  assert.equal(f.james.restoredFurnitureCount, 0);
  assert.equal(first.restored || second.restored, false);
}
console.log('Master blocked-cycle PASS: multiple rejected moves lead to a useful loose-item delivery.');

// A furniture-focused mission keeps an unrelated distant item from turning
// a temporary blocked chair into a whole-house detour.
{
  const chair = job('Chair', 145, 100);
  const f = fixture([chair], { furnitureBlockedTimeout: 0.5, furnitureRetryDelay: 1,
    furnitureFallbackRadius: 80 });
  f.items[0].position = point(460, 340);
  let blocked = true;
  const restore = f.context.restoreFurniture;
  f.context.restoreFurniture = (piece, actor) => blocked ? false : restore(piece, actor);
  f.flash();
  f.until(() => f.james.furnitureDeferredSinceItem.has(chair.id));
  for (let frame = 0; frame < 180; frame += 1) f.step();
  assert.equal(f.items[0].state, 'loose', 'Master must stay with the chair instead of chasing a distant item.');
  blocked = false;
  f.until(() => chair.restored);
}
console.log('Master local retry PASS: furniture work waits for a temporary block instead of sending him across the house.');

// A genuinely unreachable work point is skipped. Changing the house geometry
// lets the same job recover without recreating Master or discarding the mission.
{
  const sealed = job('Table', 165, 100);
  const reachable = job('Chair', 100, 280);
  const f = fixture([sealed, reachable], { furnitureBlockedTimeout: 1.5, furnitureRetryDelay: 3 });
  f.context.solids = [{ type: 'rect', x: 144, y: 77, width: 42, height: 46 }];
  f.flash();
  f.until(() => reachable.restored);
  assert.equal(sealed.restored, false);
  f.context.solids = [];
  f.context.geometryRevision = 1;
  f.until(() => sealed.restored);
}
console.log('Master furniture recovery PASS: unreachable jobs are deferred and recover after geometry changes.');

// A custom house layout may leave no approach at all. That is pending work,
// not a NaN route or a reason to stop collecting reachable loose objects.
{
  const missing = { ...job('Table', 165, 100), position: undefined, needsApproach: true };
  const invalid = { ...job('Chair', 260, 100), position: point(NaN, Infinity), needsApproach: true };
  const f = fixture([missing, invalid]);
  f.flash();
  f.until(() => f.items[0].state === 'stored');
  assert.equal(f.james.completedCount, 1);
  assert.equal(f.james.restoredFurnitureCount, 0);
  assert.equal(missing.restored, false);
  assert.equal(invalid.restored, false);
  assert.equal(missing.progress, 0);
  assert.deepEqual(f.calls, []);
  assert.ok(Number.isFinite(f.james.x) && Number.isFinite(f.james.y));
  Object.assign(missing, { position: point(165, 100), needsApproach: false });
  f.until(() => missing.restored);
  assert.equal(invalid.restored, false);
}
console.log('Master missing-approach PASS: inaccessible custom jobs stay pending while loose items are stored, then recover when a work point exists.');

// Even an externally recovered seeking mode cannot take a furniture job with
// an owned item in his hands; it must finish the delivery first.
{
  const piece = job('Table', 145, 100);
  const f = fixture([piece]);
  assert.equal(claimItem(f.james, f.items[0], 'james'), true);
  f.james.recruited = true;
  f.james.mode = 'seeking';
  f.step();
  assert.equal(f.james.mode, 'storing');
  assert.equal(f.james.carryingId, f.items[0].id);
  f.until(() => f.items[0].state === 'stored');
  assert.equal(piece.restored, false);
  assert.deepEqual(f.calls, []);
  f.until(() => piece.restored);
  assert.equal(f.james.carryingId, null);
  assert.equal(f.james.completedCount, 1);
}
console.log('Master occupied-hands PASS: recovery preserves item ownership and delivery before restoration.');

// The renderer must visibly distinguish working hands/stance from item pickup.
{
  const texts = [];
  const hands = [];
  const ctx = new Proxy({
    measureText: value => ({ width: value.length * 6 }),
    fillText: value => texts.push(value),
    ellipse: (x, y, rx, ry) => { if (rx === 3 && ry === 3) hands.push(point(x, y)); },
  }, { get: (target, name) => name in target ? target[name] : () => {} });
  const james = createJames();
  james.mode = 'restoring';
  james.speechRemaining = 0;
  drawJames(ctx, { james, time: 0 });
  assert.deepEqual(texts, [], 'Master’s working pose appears without a status label.');
  assert.ok(hands.some(hand => hand.x === 31 && hand.y === -11), 'Left hand braces against the furniture.');
  assert.ok(hands.some(hand => hand.x === 31 && hand.y === 11), 'Right hand braces at the same reach.');
}
console.log('Master furniture drawing PASS: braced hands without a status label.');

{
  const done = { ...job('Done', 145, 100), restored: true };
  const sofa = { sofaId: 'sofa', seatPoint: point(350, 230), seatFacing: point(0, 1),
    exitCandidates: [point(350, 280), point(280, 230)] };
  const f = fixture([done], { sofaRest: sofa });
  f.context.solids = [{ id:'sofa',type:'rect',x:300,y:200,width:100,height:60 }];
  f.james.recruited = true;
  assert.equal(claimItem(f.james, f.items[0], 'james'), true);
  f.james.mode = 'pondering';
  f.until(() => f.items[0].state === 'stored');
  assert.equal(f.james.completedCount, 1, 'A final furniture change cannot abandon an already-owned delivery.');
  f.context.dynamicActors = sofa.exitCandidates.map((point,index)=>({ ...point,id:`block-${index}`,radius:17 }));
  for(let frame=0;frame<120;frame++) f.step();
  assert.equal(f.james.sofaRest.complete, false, 'Blocked sofa approaches must not teleport Master into his seat.');
  assert.equal(f.james.waitingForPath, true);
  f.context.dynamicActors = [];
  f.until(() => f.james.sofaRest.complete);
  assert.equal(f.james.mode, 'distracted');
  assert.equal(f.james.onSofaPhone, true);
  assert.deepEqual(point(f.james.x,f.james.y), sofa.seatPoint);
  f.items.push({ ...f.items[0],id:'later',state:'loose',ownerId:null,position:point(420,300) });
  for(let frame=0;frame<180;frame++) f.step();
  assert.equal(f.items[1].state, 'loose', 'Later clutter must not restart Master’s item fallback.');
  assert.equal(f.james.completedCount, 1);
}
console.log('Master sofa return PASS: finish owned delivery, wait at blocked approaches, recover physically, climb onto the sofa and leave later clutter for Broichan.');
