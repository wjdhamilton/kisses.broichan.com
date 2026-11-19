import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls, requestGirlsLego, emitFart,
  lucyCallAvailability, beginLucyCall, GIRLS_PROTOTYPE } from '../src/girls-encounter.js';
import { isCatBusyInBedroom, reserveCatForLucy, beginCatCollection, carryCat,
  settleCatWithLucy } from '../src/cat-system.js';
import { ROUTE_PENDING } from '../src/navigation-result.js';

// Shared actor/cat behaviour on an unobstructed floor. The complete ordinary
// house, native incremental navigation and real B gate have separate coverage.
function fixture(fps, { recruited = true, initiallyPacked = true } = {}) {
  const destination = { x: 450, y: 450 };
  const room = { x: 380, y: 380, width: 180, height: 180 };
  const encounter = createGirlsEncounter({
    girls: [
      { id: 'lucy', label: 'Lucy', spawn: { x: 500, y: 100 }, initialMode: 'mischief', roomItems: 0, messDropCount: 0 },
      { id: 'elizabeth', label: 'Elizabeth', spawn: { x: 540, y: 100 }, initialMode: 'mischief', roomItems: 0, messDropCount: 0 },
      { id: 'julia', label: 'Julia', spawn: { x: 560, y: 120 }, initialMode: 'mischief', roomItems: 0, messDropCount: 0 },
    ],
    legoInitiallyPacked: initiallyPacked, cuddleEnabled: true, preLegoCuddleSeconds: 3,
    fartSupply: 5, playCircle: { centre: { x: 530, y: 110 }, radius: 70 },
    legoTub: { position: { x: 550, y: 80 }, radius: 20 },
    lego: [{ id: 'block', position: { x: 530, y: 110 } }],
    lucyRoomDestination: destination, lucyLegoDestination: { x: 500, y: 100 },
    roomRoutes: { lucy: [{ x: 450, y: 350 }], elizabeth: [{ x: 400, y: 250 }], julia: [{ x: 500, y: 250 }] },
    returnRoutes: {}, requiredCatIds: [], random: () => 0.9,
  });
  const lucy = encounter.girls[0]; Object.assign(lucy, { x: 100, y: 100 });
  const cats = { cats: [1, 2, 3].map(index => ({
    id: `cat-${index}`, label: `Cat ${index}`, x: 150 + index * 50, y: 200, radius: 10,
    mode: 'resting', surface: 'floor', facing: { x: 1, y: 0 }, route: [],
    lucyApproachRoute: [], cuddleSpot: destination, carriedBy: null, cuddledByLucy: false,
  })), handledCatIds: [] };
  const challenge = { available: true, recruited, complete: false,
    catIds: cats.cats.map(cat => cat.id), deliveredIds: [], phase: 'available' };
  const context = {
    cats, catChallenge: challenge, catChallengeRoom: room,
    player: { id: 'player', x: 700, y: 700, radius: 12 },
    solids: [], isWalkable: point => point.x >= 0 && point.y >= 0 && point.x <= 650 && point.y <= 650,
    planRoute: (_actor, point) => [{ ...point }], canActorStand: () => true,
    canActorTraverse: () => true, cuddleChaseEnabled: true,
  };
  const step = () => {
    for (const girl of encounter.girls) {
      girl.wanderPause = Infinity; girl.roamActivityRemaining = Infinity;
    }
    const before = { x: lucy.x, y: lucy.y, seat: Boolean(lucy.seat), gathering: encounter.legoStage==='gathering',
      fleeing: lucy.fartFleeing && !lucy.carriedToRoomCatId };
    const priorCats = new Map(cats.cats.map(cat => [cat.id, { mode: cat.mode, x: cat.x, y: cat.y }]));
    updateGirls(encounter, 1 / fps, context);
    const speed = before.gathering ? GIRLS_PROTOTYPE.legoGatherSpeed
      : before.fleeing || (lucy.fartFleeing && !lucy.carriedToRoomCatId) ? GIRLS_PROTOTYPE.fartFleeSpeed
        : GIRLS_PROTOTYPE.girlSpeed;
    assert.ok(before.seat || Math.hypot(lucy.x - before.x, lucy.y - before.y) <= speed / fps + 0.00001,
      'Lucy keeps the checked walk or sprint budget for the activity moving her that frame.');
    assert.ok(cats.cats.filter(cat => cat.carriedBy === 'lucy').length <= 1, 'Lucy holds only one cat.');
    for (const cat of cats.cats) {
      const prior = priorCats.get(cat.id);
      if (!['being-collected', 'carried'].includes(prior.mode)
        && ['being-collected', 'carried'].includes(cat.mode)) {
        assert.ok(Math.hypot(lucy.x - prior.x, lucy.y - prior.y) <= lucy.radius + cat.radius + 4.00001,
          'A pickup begins only after Lucy physically reaches that cat.');
      }
      if (cat.mode === 'carried') {
        assert.equal(cat.carriedBy, 'lucy');
        assert.equal(lucy.catTask?.targetCatId, cat.id, 'Each held cat has one matching live task.');
        assert.ok(Math.hypot(lucy.x - cat.x, lucy.y - cat.y) <= 1.00001);
      }
      if (isCatBusyInBedroom(cat)) {
        if (prior.mode !== 'busy-in-room') assert.ok(Math.hypot(lucy.x - destination.x, lucy.y - destination.y) < 0.00001,
          'A delivery requires Lucy to reach the bedroom destination first.');
        assert.equal(cat.carriedBy, null); assert.equal(cat.reservedByLucy, false);
        assert.equal(cat.cuddledByLucy, false);
        assert.ok(cat.x >= room.x + cat.radius && cat.x <= room.x + room.width - cat.radius);
        assert.ok(cat.y >= room.y + cat.radius && cat.y <= room.y + room.height - cat.radius);
      }
    }
  };
  const advance = seconds => { for (let frame = 0; frame < Math.ceil(seconds * fps); frame++) step(); };
  const until = (predicate, seconds = 90) => {
    for (let frame = 0; frame < seconds * fps && !predicate(); frame++) step();
    assert.ok(predicate(), JSON.stringify({ lucy, cats, challenge, legoStage: encounter.legoStage }));
  };
  const count = () => cats.cats.filter(isCatBusyInBedroom).length;
  const startLegacyCarry = ({ toLego = false } = {}) => {
    const cat = cats.cats[0];
    assert.equal(reserveCatForLucy(cats, cat.id), true);
    assert.equal(beginCatCollection(cats, cat.id), true);
    assert.equal(carryCat(cats, cat.id, 'lucy'), true);
    lucy.catTask = { targetCatId: cat.id, resumeMode: 'playing', returnToLego: toLego };
    lucy.mode = 'carrying-cat';
    lucy.route = [{ ...(toLego ? encounter.config.lucyLegoDestination : destination) }];
    lucy.routeIndex = 0; lucy.routeTarget = { ...lucy.route[0] };
    return cat;
  };
  return { encounter, lucy, cats, challenge, context, step, advance, until, count, startLegacyCarry };
}

for (const fps of [30, 60, 120]) {
  const f = fixture(fps);
  f.until(() => f.count() === 3);
  assert.equal(new Set(f.challenge.deliveredIds).size, 3);
  assert.equal(f.cats.handledCatIds.length, 3);
  assert.equal(f.lucy.catTask, null);
  assert.equal(f.encounter.complete, false, 'Completing this optional job cannot sweep the packed Lego.');
  assert.equal(beginLucyCall(f.encounter, f.cats, f.context.player), false,
    'A later C call cannot release or steal an optional delivery.');
  assert.equal(lucyCallAvailability(f.encounter, f.cats, f.context.player).status, 'unavailable',
    'A remote optional job does not take C away from ordinary sniffing.');

  const pending = fixture(fps);
  let returnPending = true;
  const goals = [];
  pending.context.planRoute = (_actor, point) => {
    if (point.x === 450 && point.y === 450 && returnPending) { goals.push({ ...point }); return ROUTE_PENDING; }
    return [{ ...point }];
  };
  pending.until(() => pending.lucy.mode === 'collecting-cat');
  pending.advance(2);
  const target = pending.cats.cats.find(cat => cat.id === pending.lucy.catTask.targetCatId);
  assert.equal(target.mode, 'being-collected');
  assert.ok(goals.length > 1); assert.equal(pending.count(), 0);
  assert.equal(requestGirlsLego(pending.encounter), true);
  const generation = pending.lucy.navigationGeneration;
  pending.advance(1);
  assert.equal(pending.lucy.navigationGeneration, generation,
    'Mandatory gathering must preserve the active pickup/return query.');
  assert.equal(pending.lucy.mode, 'collecting-cat');
  returnPending = false;
  pending.until(() => pending.encounter.legoStage === 'out');
  assert.equal(pending.count(), 1, 'An already-lifted cat is delivered before Lucy joins the girls.');
  assert.equal(target.carriedBy, null);
  assert.equal(pending.encounter.girls.every(girl => girl.mode === 'playing'), true);
  pending.advance(2); assert.equal(pending.count(), 1);
  assert.equal(pending.cats.cats.filter(cat => cat.reservedByLucy).length, 0);
  assert.equal(pending.challenge.phase, 'waiting-for-lego');
  const fart = emitFart(pending.encounter, { origin: { x: 475, y: 110 }, direction: { x: 1, y: 0 }, cats: pending.cats });
  assert.equal(fart.affected.length, 3);
  pending.until(() => pending.lucy.leftPlayArea);
  pending.until(() => pending.count() === 3);
  assert.equal(pending.encounter.lego[0].tidy, false,
    'Collection resumes after the girls depart without crediting unswept blocks.');

  const carrying = fixture(fps);
  carrying.until(() => carrying.lucy.mode === 'carrying-cat');
  const carriedId = carrying.lucy.catTask.targetCatId;
  assert.equal(lucyCallAvailability(carrying.encounter, carrying.cats, carrying.context.player).status, 'unavailable');
  const nearbyPlayer = { id: 'player', x: carrying.lucy.x + 40, y: carrying.lucy.y, radius: 12 };
  assert.equal(lucyCallAvailability(carrying.encounter, carrying.cats, nearbyPlayer).status, 'busy');
  assert.equal(beginLucyCall(carrying.encounter, carrying.cats, nearbyPlayer), false,
    'A nearby legacy C call cannot release the optional job’s held cat.');
  assert.equal(carrying.cats.cats.find(cat => cat.id === carriedId).carriedBy, 'lucy');
  requestGirlsLego(carrying.encounter);
  carrying.until(() => carrying.encounter.legoStage === 'out');
  assert.equal(carrying.count(), 1);
  assert.equal(isCatBusyInBedroom(carrying.cats.cats.find(cat => cat.id === carriedId)), true);
  assert.equal(carrying.encounter.girls.every(girl => girl.mode === 'playing'), true);

  const approach = fixture(fps);
  approach.context.planRoute = () => ROUTE_PENDING;
  approach.step();
  const reserved = approach.cats.cats.find(cat => cat.reservedByLucy);
  assert.ok(reserved); assert.equal(approach.lucy.mode, 'waiting-for-cat-route');
  const approachGeneration = approach.lucy.navigationGeneration;
  approach.advance(1);
  assert.equal(approach.lucy.navigationGeneration, approachGeneration, 'Polling a pending approach keeps its query stable.');
  requestGirlsLego(approach.encounter);
  approach.step();
  assert.equal(reserved.reservedByLucy, false);
  assert.equal(reserved.mode, 'resting');
  assert.equal(approach.lucy.catTask, null, 'An unstarted approach is requeued for after Lego.');

  const blocked = fixture(fps);
  blocked.context.canActorStand = actor => actor.id === 'lucy';
  blocked.until(() => blocked.lucy.mode === 'carrying-cat');
  blocked.until(() => blocked.lucy.waitingForRoute);
  const heldId = blocked.lucy.catTask.targetCatId;
  blocked.advance(2);
  assert.equal(blocked.count(), 0);
  assert.equal(blocked.cats.cats.find(cat => cat.id === heldId).carriedBy, 'lucy');
  assert.equal(blocked.lucy.catTask.targetCatId, heldId);
  blocked.context.canActorStand = () => true;
  blocked.until(() => blocked.count() === 3);

  const blockedApproach = fixture(fps);
  let clearApproach = false;
  blockedApproach.context.planRoute = (_actor, point) => clearApproach ? [{ ...point }] : null;
  blockedApproach.advance(2);
  assert.equal(blockedApproach.count(), 0);
  assert.equal(blockedApproach.cats.cats.some(cat => cat.carriedBy), false);
  assert.equal(blockedApproach.cats.cats.filter(cat => cat.reservedByLucy).length, 1);
  clearApproach = true;
  blockedApproach.until(() => blockedApproach.count() === 3);

  for (const toLego of [false, true]) {
    const legacy = fixture(fps);
    const held = legacy.startLegacyCarry({ toLego });
    legacy.until(() => isCatBusyInBedroom(held));
    assert.ok(legacy.lucy.y > 350, 'Adopting a Lego-bound carry physically redirects Lucy to her bedroom.');
    assert.equal(held.carriedBy, null);
    legacy.until(() => legacy.count() === 3);
  }
  for (const furniture of [false, true]) {
    const legacy = fixture(fps);
    const held = legacy.startLegacyCarry();
    Object.assign(legacy.lucy, { x: 450, y: 450 });
    assert.equal(settleCatWithLucy(legacy.cats, held.id, { x: 450, y: 450 }, { isClear: () => true }), true);
    if (furniture) held.surface = 'furniture';
    legacy.lucy.catTask = null; legacy.lucy.mode = 'mischief';
    Object.assign(legacy.lucy, { x: 300, y: 300 });
    legacy.until(() => isCatBusyInBedroom(held));
    legacy.until(() => legacy.count() === 3);
  }

  const main = fixture(fps, { recruited: false, initiallyPacked: false });
  main.encounter.lego[0].tidy = true;
  main.step();
  assert.equal(main.encounter.complete, true, 'An unstarted optional activity cannot block the existing main objective.');

  const seated = fixture(fps);
  seated.lucy.mode = 'climbing-onto-seat';
  seated.lucy.seat = { furnitureId: 'test-seat', approach: { x: 100, y: 100 }, point: { x: 100, y: 130 },
    approaches: [{ x: 100, y: 100 }], elapsed: 0, remaining: 30 };
  seated.until(() => seated.lucy.mode === 'climbing-off-seat');
  assert.equal(seated.cats.cats.some(cat => cat.reservedByLucy), false,
    'A delayed recruitment cannot reserve cats or begin floor routes during a furniture climb.');
  seated.until(() => seated.lucy.seat === null);
  assert.ok(Math.hypot(seated.lucy.x - 100, seated.lucy.y - 100) < 0.00001,
    'Lucy finishes the shared checked exit onto its actual approach.');
  seated.until(() => seated.count() === 3);

  const late = fixture(fps, { initiallyPacked: false });
  late.encounter.lego[0].tidy = true;
  late.lucy.leftPlayArea = false; late.lucy.mode = 'mischief';
  late.until(() => late.count() === 3);
}
console.log('Optional Lucy collection PASS: physical all-three deliveries and one-owner invariants; pending/blocked pickup and landing recovery; reserved-approach cancellation; carried/pickup handoff into mandatory Lego and resume after departure; late legacy carry/cuddle adoption; independent main completion at 30/60/120 fps.');
