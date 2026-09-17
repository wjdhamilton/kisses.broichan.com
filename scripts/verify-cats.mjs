import assert from 'node:assert/strict';
import {
  CAT_PROTOTYPE,
  blockingCats,
  catById,
  createCatSystem,
  ensureCollisionSafeCatSpawns,
  isCatBlocking,
  repelPlayerFromCats,
  requiredCatsSettled,
  seededCatRandom,
  updateCats,
} from '../src/cat-system.js';
import { CAT_CHARACTERS, CAT_SCENARIOS, catsScenario } from '../src/cats-scenario.js';
import { catVisualSignature, drawCat, drawCats } from '../src/cat-renderer.js';
import {
  beginLucyCall,
  canCallLucy,
  catNeedsLucy,
  createGirlsEncounter,
  updateGirls,
} from '../src/girls-encounter.js';
import { GIRLS_SCENARIOS } from '../src/girls-scenario.js';
import { circleTouchesSolid, entityCollider } from '../src/collision-geometry.js';
import { DEFAULT_LEVEL_DATA } from '../src/furniture-defaults.js';
import { findForcedReturnRoute } from '../src/restricted-wing.js';

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const rounded = value => Math.round(value * 1000) / 1000;

const catsConfig = catsScenario('cats');
const identities = Object.values(CAT_CHARACTERS);
const expectedIds = identities.map(cat => cat.id);

assert.equal(identities.length, 3, 'The character catalogue must contain exactly three cats.');
assert.equal(catsConfig.cats.length, 3, 'The focused cats scenario must create all three cats.');
assert.equal(new Set(expectedIds).size, 3, 'Every cat needs a stable unique ID.');
assert.equal(new Set(identities.map(cat => cat.label)).size, 3, 'Every cat needs a unique readable name.');
assert.deepEqual(catsConfig.cats.map(cat => cat.id), expectedIds,
  'The focused scenario must use the three catalogue characters exactly once.');
assert.deepEqual(new Set(catsConfig.requiredCatIds), new Set(expectedIds),
  'Lucy must be able to resolve each of the three cats in the focused scenario.');

const visualSignatures = identities.map(catVisualSignature);
assert.equal(new Set(visualSignatures).size, 3,
  'Coats and large-scale marking signatures must distinguish all three cats.');
const behaviourSignatures = catsConfig.cats.map(cat => JSON.stringify({
  temperament: cat.temperament,
  reactionStyle: cat.reactionStyle,
  speed: cat.speed,
  restSeconds: cat.restSeconds,
  locationPattern: cat.locationPattern,
  sociality: cat.sociality,
}));
assert.equal(new Set(behaviourSignatures).size, 3,
  'Wandering, rest, social and reaction profiles must be individual rather than copied.');
assert.ok(catsConfig.cats.every(cat => cat.preferredLocations.length >= 2 && cat.restSpots.length >= 2),
  'Every cat needs multiple authored preferred locations and resting spots.');

function drawingContext() {
  const operations = [];
  const target = {
    fillStyle: '', strokeStyle: '', font: '', textAlign: '', textBaseline: '', lineWidth: 1, lineCap: '',
    operations,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, ellipse() {}, arc() {}, roundRect() {},
    fillRect() { operations.push({ type: 'fill', style: this.fillStyle }); },
    fill() { operations.push({ type: 'fill', style: this.fillStyle }); },
    stroke() { operations.push({ type: 'stroke', style: this.strokeStyle }); },
    fillText(text) { operations.push({ type: 'text', text, style: this.fillStyle }); },
    measureText(text) { return { width: text.length * 6 }; },
  };
  return new Proxy(target, {
    get(object, key) { return key in object ? object[key] : () => {}; },
  });
}

for (const cat of createCatSystem(catsConfig).cats) {
  const context = drawingContext();
  drawCat(context, { cat, time: 0.5 });
  const styles = context.operations.map(operation => operation.style);
  assert.ok(styles.includes(cat.coat), `${cat.label}'s main coat must be rendered.`);
  assert.ok(styles.includes(cat.secondaryCoat), `${cat.label}'s contrasting coat must be rendered.`);
  assert.ok(context.operations.some(operation => operation.type === 'text' && operation.text === cat.label.toUpperCase()),
    `${cat.label}'s greybox identity label must be rendered.`);
}
const groupContext = drawingContext();
drawCats(groupContext, { system: createCatSystem(catsConfig), time: 0 });
const expectedLabels = catsConfig.cats.map(cat => cat.label.toUpperCase());
assert.deepEqual(
  groupContext.operations.filter(operation => operation.type === 'text' && expectedLabels.includes(operation.text))
    .map(operation => operation.text),
  expectedLabels,
  'The shared renderer must draw every configured cat once.',
);

assert.equal(CAT_CHARACTERS.ash.id, 'reading-room-cat',
  'Ash must retain the existing reading-room cat identity.');
assert.ok(CAT_SCENARIOS.girls.cats.some(cat => cat.id === CAT_CHARACTERS.ash.id),
  'The girls scenario must retain Ash rather than replacing the original cat.');
assert.ok(GIRLS_SCENARIOS.reading.requiredCatIds.includes(CAT_CHARACTERS.ash.id),
  'The reading-room Lucy interaction must still require Ash.');
assert.equal(createCatSystem(catsScenario('girls')).cats[0].label, 'Ash');

const { layers, world } = DEFAULT_LEVEL_DATA;
const entityById = new Map(
  [...layers.fixedFixtures, ...layers.furniture].map(entity => [entity.id, entity]),
);
const solidIds = [...new Set([
  ...layers.collisionGeometry.closedFixtureIds,
  ...layers.collisionGeometry.furnitureSolidIds,
])];
const solids = [
  ...layers.collisionGeometry.structuralSolids.map((shape, index) => ({ id: `wall-${index}`, type: 'rect', ...shape })),
  ...solidIds.map(id => {
    const shape = entityCollider(entityById.get(id));
    return shape ? { id, ...shape } : null;
  }).filter(Boolean),
];
const floors = [
  ...layers.collisionGeometry.walkableRegions,
  ...layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect),
];

function hasFloorAt(point, radius) {
  return floors.some(region => point.x >= region.x + radius && point.x <= region.x + region.width - radius
    && point.y >= region.y + radius && point.y <= region.y + region.height - radius);
}

function staticallyClear(actor, point) {
  const radius = actor.radius ?? layers.collisionGeometry.playerRadius;
  return hasFloorAt(point, Math.min(radius, layers.collisionGeometry.playerRadius))
    && !solids.some(solid => circleTouchesSolid(point.x, point.y, radius, solid));
}

function assertStaticClear(actor, point, label) {
  const collisions = solids.filter(solid => circleTouchesSolid(point.x, point.y, actor.radius, solid))
    .map(solid => solid.id);
  assert.ok(staticallyClear(actor, point),
    `${label} must be on accepted-layout floor and clear of solids; collisions: ${collisions.join(', ') || 'none'}`);
}

const authoredSystem = createCatSystem(catsConfig);
for (const cat of authoredSystem.cats) {
  assertStaticClear(cat, cat.spawn, `${cat.label} spawn`);
  for (const [index, point] of cat.preferredLocations.entries()) {
    assertStaticClear(cat, point, `${cat.label} preferred location ${index + 1}`);
  }
  for (const [index, point] of cat.restSpots.entries()) {
    assertStaticClear(cat, point, `${cat.label} rest spot ${index + 1}`);
  }
  for (const [index, point] of cat.spawnFallbacks.entries()) {
    assertStaticClear(cat, point, `${cat.label} spawn fallback ${index + 1}`);
  }
  assertStaticClear(cat, cat.cuddleSpot, `${cat.label} cuddle spot`);
}
assertStaticClear({ radius: layers.collisionGeometry.playerRadius }, catsConfig.playerSpawn, 'Cats-scenario player spawn');
assertStaticClear({ radius: 14 }, GIRLS_SCENARIOS.cats.girls[0].spawn, 'Cats-scenario Lucy spawn');
assertStaticClear({ radius: 14 }, catsConfig.lucyRoomDestination, 'Lucy room destination');

function makeFixedActors() {
  return [
    { id: 'player', ...catsConfig.playerSpawn, radius: layers.collisionGeometry.playerRadius },
    { id: 'lucy', ...GIRLS_SCENARIOS.cats.girls[0].spawn, radius: 14 },
  ];
}

function placeCats(system, fixedActors = makeFixedActors()) {
  ensureCollisionSafeCatSpawns(system, {
    isClear: (cat, point, placed) => staticallyClear(cat, point)
      && [...fixedActors, ...placed].every(actor => distance(point, actor) >= cat.radius + actor.radius),
  });
  for (const cat of system.cats) {
    assert.equal(cat.spawnAdjusted, false, `${cat.label}'s authored spawn should not need runtime repair.`);
  }
  return system;
}

const placedSystem = placeCats(createCatSystem(catsConfig));
for (let first = 0; first < placedSystem.cats.length; first += 1) {
  const cat = placedSystem.cats[first];
  assertStaticClear(cat, cat, `${cat.label} live spawn`);
  for (const actor of makeFixedActors()) {
    assert.ok(distance(cat, actor) >= cat.radius + actor.radius, `${cat.label} must not spawn inside ${actor.id}.`);
  }
  for (let second = first + 1; second < placedSystem.cats.length; second += 1) {
    assert.ok(distance(cat, placedSystem.cats[second]) >= cat.radius + placedSystem.cats[second].radius,
      `${cat.label} must not spawn inside ${placedSystem.cats[second].label}.`);
  }
}

function actorEnvironment(system, fixedActors = makeFixedActors()) {
  const actorId = actor => actor?.id ?? null;
  const allActors = () => [...fixedActors, ...blockingCats(system)];
  const blockerAt = (actor, point, { ignoreActorIds = [] } = {}) => {
    const ignored = new Set([actorId(actor), ...ignoreActorIds].filter(Boolean));
    return allActors().find(candidate => !ignored.has(candidate.id)
      && distance(point, candidate) < (actor.radius ?? 14) + (candidate.radius ?? 14) - 0.001) ?? null;
  };
  const canStand = (actor, point, options = {}) => staticallyClear(actor, point)
    && !blockerAt(actor, point, options);
  const canTraverse = (actor, from, to, options = {}) => {
    const travel = distance(from, to);
    const steps = Math.max(1, Math.ceil(travel / 3));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      if (!canStand(actor, {
        x: from.x + (to.x - from.x) * fraction,
        y: from.y + (to.y - from.y) * fraction,
      }, options)) return false;
    }
    return true;
  };
  const planRoute = (actor, target, options = {}) => {
    if (!target || !canStand(actor, target, options)) return null;
    if (canTraverse(actor, actor, target, options)) return [{ ...target }];
    return findForcedReturnRoute({
      start: actor,
      returnData: {
        safeReturnPoint: target,
        navigation: { bounds: { x: 0, y: 0, width: world.width, height: world.height }, cellSize: 12 },
      },
      isWalkable: point => canStand(actor, point, options),
      canTraverse: (from, to) => canTraverse(actor, from, to, options),
    });
  };
  return { allActors, blockerAt, canStand, canTraverse, planRoute };
}

function runAcceptedMovement(seconds = 30) {
  const system = placeCats(createCatSystem(catsConfig));
  const fixedActors = makeFixedActors();
  const environment = actorEnvironment(system, fixedActors);
  const positions = new Map(system.cats.map(cat => [cat.id, new Set()]));
  const waitingFrames = new Map(system.cats.map(cat => [cat.id, 0]));
  const longestWait = new Map(system.cats.map(cat => [cat.id, 0]));
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    updateCats(system, 1 / 60, {
      player: fixedActors[0],
      socialTargets: [fixedActors[1]],
      canStand: environment.canStand,
      blockerAt: environment.blockerAt,
      planRoute: environment.planRoute,
    });
    for (const cat of system.cats) {
      assert.ok(Number.isFinite(cat.x) && Number.isFinite(cat.y), `${cat.label} must retain finite coordinates.`);
      assertStaticClear(cat, cat, `${cat.label} movement frame ${frame}`);
      positions.get(cat.id).add(`${Math.round(cat.x / 4)},${Math.round(cat.y / 4)}`);
      const nextWait = cat.waitingForRoute ? waitingFrames.get(cat.id) + 1 : 0;
      waitingFrames.set(cat.id, nextWait);
      longestWait.set(cat.id, Math.max(longestWait.get(cat.id), nextWait));
      for (const actor of fixedActors) {
        assert.ok(distance(cat, actor) >= cat.radius + actor.radius - 0.001,
          `${cat.label} must navigate around ${actor.id}.`);
      }
    }
    for (let first = 0; first < system.cats.length; first += 1) {
      for (let second = first + 1; second < system.cats.length; second += 1) {
        assert.ok(distance(system.cats[first], system.cats[second])
          >= system.cats[first].radius + system.cats[second].radius - 0.001,
        `${system.cats[first].label} and ${system.cats[second].label} must not overlap while moving.`);
      }
    }
  }
  for (const cat of system.cats) {
    assert.ok(cat.activityCount >= 2, `${cat.label} must choose repeated activities in a ${seconds}-second run.`);
    assert.ok(positions.get(cat.id).size >= 4, `${cat.label} must visibly move between individual locations.`);
    assert.ok(longestWait.get(cat.id) < CAT_PROTOTYPE.blockedRetargetDelay * 60 + 30,
      `${cat.label} must not remain permanently trapped on a blocked route.`);
  }
  return system;
}

runAcceptedMovement();

function deterministicTrace() {
  const system = createCatSystem(catsConfig);
  const trace = [];
  for (let frame = 0; frame < 18 * 60; frame += 1) {
    updateCats(system, 1 / 60, {
      socialTargets: [],
      canStand: () => true,
      blockerAt: () => null,
      planRoute: (_cat, target) => [{ ...target }],
    });
    if (frame % 30 === 0) trace.push(system.cats.map(cat => ({
      id: cat.id, mode: cat.mode, x: rounded(cat.x), y: rounded(cat.y), activities: cat.activityCount,
    })));
  }
  return trace;
}

assert.deepEqual(deterministicTrace(), deterministicTrace(),
  'Recreating the deterministic cats scenario must reproduce the same movement trace.');
const randomA = seededCatRandom(catsConfig.seed);
const randomB = seededCatRandom(catsConfig.seed);
assert.deepEqual(Array.from({ length: 12 }, randomA), Array.from({ length: 12 }, randomB),
  'The scenario seed must reproduce its behavioural choices after reset.');

const dominoConfig = catsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.domino.id);
const retreatSystem = createCatSystem({
  id: 'domino-retreat-test', deterministic: true, seed: 4, cats: [dominoConfig],
});
const retreatingDomino = retreatSystem.cats[0];
const nearbyPlayer = {
  id: 'player', x: retreatingDomino.x - 30, y: retreatingDomino.y, radius: 14,
};
const retreatStart = { x: retreatingDomino.x, y: retreatingDomino.y };
const retreatContext = {
  player: nearbyPlayer,
  canStand: () => true,
  blockerAt: () => null,
  planRoute: (_cat, target) => [{ ...target }],
};
updateCats(retreatSystem, 1 / 60, retreatContext);
assert.equal(retreatingDomino.routeTarget?.kind, 'retreat',
  'Domino’s retreat reaction must create a real reaction route, not merely reset ordinary wandering.');
const awayFromPlayer = { x: retreatStart.x - nearbyPlayer.x, y: retreatStart.y - nearbyPlayer.y };
const retreatTargetDelta = {
  x: retreatingDomino.routeTarget.x - retreatStart.x,
  y: retreatingDomino.routeTarget.y - retreatStart.y,
};
assert.ok(retreatTargetDelta.x * awayFromPlayer.x + retreatTargetDelta.y * awayFromPlayer.y > 0,
  'Domino’s reaction destination must be away from the nearby player.');
for (let frame = 0; frame < 30; frame += 1) updateCats(retreatSystem, 1 / 60, retreatContext);
const retreatDisplacement = {
  x: retreatingDomino.x - retreatStart.x,
  y: retreatingDomino.y - retreatStart.y,
};
assert.ok(retreatDisplacement.x * awayFromPlayer.x + retreatDisplacement.y * awayFromPlayer.y > 0,
  'Domino must physically begin retreating away from Broichan.');

assert.equal(blockingCats(placedSystem).length, 3, 'All three grounded cats must physically block Broichan.');
assert.ok(placedSystem.cats.every(isCatBlocking), 'Every grounded cat must share obstruction behaviour.');
assert.equal(isCatBlocking({ mode: 'carried' }), false, 'A cat in Lucy’s arms is not a floor obstacle.');
assert.equal(isCatBlocking({ mode: 'cuddling-in-room' }), true,
  'A settled cat remains a physical character at its new location.');

const pushDistances = [];
const pushSpeeds = [];
for (const targetId of expectedIds) {
  const system = placeCats(createCatSystem(catsConfig), []);
  for (const cat of system.cats) if (cat.id !== targetId) cat.mode = 'carried';
  const target = catById(system, targetId);
  let player = null;
  for (let index = 0; index < 64 && !player; index += 1) {
    const angle = index * Math.PI * 2 / 64;
    const candidate = {
      id: 'player',
      x: target.x + Math.cos(angle) * (CAT_PROTOTYPE.guardRadius - 2),
      y: target.y + Math.sin(angle) * (CAT_PROTOTYPE.guardRadius - 2),
      radius: layers.collisionGeometry.playerRadius,
      velocity: { x: 0, y: 0 },
    };
    if (staticallyClear(candidate, candidate)) player = candidate;
  }
  assert.ok(player, `${target.label} needs a clear guard-intrusion probe.`);
  let traversals = 0;
  let message = '';
  const canPlayerStand = (point, radius, ignoredCatId) => {
    const probe = { id: 'player', ...point, radius };
    return staticallyClear(probe, point) && blockingCats(system).every(cat => cat.id === ignoredCatId
      || distance(point, cat) >= radius + cat.radius);
  };
  const canPlayerTraverse = (from, to, radius, ignoredCatId) => {
    traversals += 1;
    const steps = Math.max(1, Math.ceil(distance(from, to) / 2));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      if (!canPlayerStand({
        x: from.x + (to.x - from.x) * fraction,
        y: from.y + (to.y - from.y) * fraction,
      }, radius, ignoredCatId)) return false;
    }
    return true;
  };
  const result = repelPlayerFromCats(system, player, {
    canStand: canPlayerStand,
    canTraverse: canPlayerTraverse,
    canSummonLucy: cat => cat.id === targetId,
    onMessage: value => { message = value; },
  });
  assert.equal(result.pushed, true, `${target.label} must repel Broichan through the shared helper.`);
  assert.equal(result.cat.id, targetId);
  assert.ok(traversals > 0, `${target.label}'s repulsion must validate the swept route, not only its endpoint.`);
  assertStaticClear(player, player, `${target.label} repulsion target`);
  assert.match(message, new RegExp(`${target.label}.*Hold Space.*Lucy`, 'i'));
  assert.equal(system.catIntrusions, 1);
  pushDistances.push(rounded(distance(player, target)));
  pushSpeeds.push(rounded(Math.hypot(player.velocity.x, player.velocity.y)));
}
assert.equal(new Set(pushDistances).size, 1, 'Every cat must enforce the same guard distance.');
assert.equal(new Set(pushSpeeds).size, 1, 'Every cat must use the same physical repulsion speed.');

const blockedConfig = {
  id: 'blocked-route-test', deterministic: true, seed: 9,
  cats: [{
    ...CAT_CHARACTERS.ash,
    id: 'yield-cat', label: 'Yield Cat', spawn: { x: 0, y: 0 }, facing: { x: 1, y: 0 },
    preferredLocations: [{ x: 30, y: 0, kind: 'preferred' }], restSpots: [], spawnFallbacks: [],
    cuddleSpot: { x: 0, y: 30 }, initialMode: 'wandering', initialTimer: 0,
    initialTargetIndex: 0, locationPattern: 'cycle', speed: 60, restSeconds: [10, 10], sociality: 0,
  }],
};
const yieldSystem = createCatSystem(blockedConfig);
const yieldCat = yieldSystem.cats[0];
yieldCat.route = [{ x: 30, y: 0 }];
yieldCat.routeTarget = { x: 30, y: 0, kind: 'preferred' };
const blocker = { id: 'player', x: 28, y: 0, radius: 4 };
const blockerClearance = yieldCat.radius + blocker.radius;
const blockedByActor = point => distance(point, blocker) < blockerClearance;
let firstWaitFrame = null;
let firstLateralFrame = null;
let passedBlockerFrame = null;
for (let frame = 0; frame < 300 && passedBlockerFrame === null; frame += 1) {
  updateCats(yieldSystem, 1 / 60, {
    canStand: (_cat, point) => !blockedByActor(point),
    blockerAt: (_cat, point) => blockedByActor(point) ? blocker : null,
    planRoute: (cat, target) => Math.abs(cat.y) < 0.1
      ? [{ ...target }]
      : [
        { x: cat.x, y: -(blockerClearance + 2) },
        { x: blocker.x + blockerClearance + 2, y: -(blockerClearance + 2) },
        { ...target },
      ],
  });
  assert.equal(blockedByActor(yieldCat), false, 'Local avoidance must never enter the dynamic blocker.');
  if (yieldCat.waitingForRoute && firstWaitFrame === null) firstWaitFrame = frame;
  if (Math.abs(yieldCat.y) > 0.1 && firstLateralFrame === null) firstLateralFrame = frame;
  if (yieldCat.x > blocker.x + blocker.radius && !yieldCat.waitingForRoute) passedBlockerFrame = frame;
}
assert.notEqual(firstWaitFrame, null, 'The cat must recognise a dynamic route blocker.');
assert.notEqual(firstLateralFrame, null, 'The cat must yield laterally instead of remaining deadlocked.');
assert.ok((firstLateralFrame - firstWaitFrame) / 60 <= CAT_PROTOTYPE.blockedYieldDelay + 0.12,
  'Dynamic yielding must begin within the bounded delay.');
assert.notEqual(passedBlockerFrame, null, 'The cat must make progress around a persistent dynamic blocker.');
assert.ok(passedBlockerFrame / 60 < CAT_PROTOTYPE.blockedRetargetDelay + 1,
  'Dynamic blockage recovery must be bounded.');

const retrySystem = createCatSystem(blockedConfig);
const retryCat = retrySystem.cats[0];
retryCat.route = [];
retryCat.routeTarget = { x: 30, y: 0, kind: 'preferred' };
let routeBlocked = true;
let retryFrame = 0;
const routeRequestFrames = [];
for (; retryFrame < 240 && retryCat.x < 20; retryFrame += 1) {
  if (retryFrame === 70) routeBlocked = false;
  updateCats(retrySystem, 1 / 60, {
    canStand: () => true,
    blockerAt: () => null,
    planRoute: (_cat, target) => {
      routeRequestFrames.push(retryFrame);
      return routeBlocked ? null : [{ ...target }];
    },
  });
}
assert.ok(routeRequestFrames.length >= 2, 'A blocked route must be retried.');
for (let index = 1; index < routeRequestFrames.length && routeRequestFrames[index] <= 70; index += 1) {
  assert.ok(routeRequestFrames[index] - routeRequestFrames[index - 1]
    >= Math.floor(CAT_PROTOTYPE.routeReplanDelay * 60) - 1,
  'Failed route planning must preserve its cooldown instead of searching every frame.');
}
const firstClearRouteRequest = routeRequestFrames.find(frame => frame >= 70);
assert.ok(firstClearRouteRequest <= 70 + Math.ceil(CAT_PROTOTYPE.routeReplanDelay * 60) + 1,
  'A route that becomes clear must be replanned on the next bounded retry.');
assert.ok(retryCat.x >= 20 && retryFrame < 180,
  'The cat must resume within one retry interval once a dynamic route becomes clear.');

const lucyCats = createCatSystem(catsConfig);
const lucyEncounter = createGirlsEncounter(GIRLS_SCENARIOS.cats);
const lucy = lucyEncounter.girls.find(girl => girl.id === 'lucy');
assert.ok(lucy, 'The focused cats scenario must include Lucy.');

for (const targetId of catsConfig.requiredCatIds) {
  const target = catById(lucyCats, targetId);
  const occupiedCuddleSpot = targetId === catsConfig.requiredCatIds[0]
    ? { id: 'bedroom-blocker', ...target.cuddleSpot, radius: 14 }
    : null;
  const caller = { id: 'player', x: target.x, y: target.y, radius: 14 };
  assert.equal(canCallLucy(lucyEncounter, lucyCats, caller), true,
    `${target.label} must be callable before collection.`);
  assert.equal(beginLucyCall(lucyEncounter, lucyCats, caller), true);
  assert.equal(lucyEncounter.lucyCall.targetCatId, targetId,
    'The held call must lock the cat selected at key-down.');

  const decoy = lucyCats.cats.find(cat => cat.id !== targetId && cat.mode !== 'cuddling-in-room');
  const decoyPosition = decoy ? { x: decoy.x, y: decoy.y } : null;
  if (decoy) { decoy.x = caller.x; decoy.y = caller.y; }
  const approachStart = { x: lucy.x, y: lucy.y };
  const approachRouteCalls = [];
  const approachEnvironment = actorEnvironment(lucyCats, [caller]);
  updateGirls(lucyEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
    cats: lucyCats,
    player: caller,
    callHeld: true,
    solids: [],
    isWalkable: () => true,
    canActorStand: approachEnvironment.canStand,
    blockerAt: approachEnvironment.blockerAt,
    planRoute: (_actor, destination, options = {}) => {
      approachRouteCalls.push({ destination: { ...destination }, options });
      return approachEnvironment.planRoute(_actor, destination, options);
    },
  });
  if (decoy) Object.assign(decoy, decoyPosition);
  assert.equal(lucy.catTask?.targetCatId, targetId,
    'A nearer decoy during the hold must not retarget Lucy.');
  assert.equal(target.reservedByLucy, true);
  assert.ok(approachRouteCalls.length > 0);
  assert.ok(approachRouteCalls.every(call => !call.options.ignoreActorIds?.includes(targetId)),
    'Lucy’s approach planner must treat the selected cat as a physical blocker until pickup.');
  let segmentStart = approachStart;
  for (const waypoint of lucy.route) {
    const steps = Math.max(1, Math.ceil(distance(segmentStart, waypoint) / 2));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      const point = {
        x: segmentStart.x + (waypoint.x - segmentStart.x) * fraction,
        y: segmentStart.y + (waypoint.y - segmentStart.y) * fraction,
      };
      assert.ok(distance(point, target) >= lucy.radius + target.radius - 0.001,
        `Lucy’s planned approach to ${target.label} must not pass through the cat.`);
    }
    segmentStart = waypoint;
  }

  const seenModes = new Set([target.mode]);
  let carriedInLucyArms = false;
  const distantPlayer = { id: 'player', x: -1000, y: -1000, radius: 14 };
  for (let frame = 0; frame < 3600 && target.mode !== 'cuddling-in-room'; frame += 1) {
    const settlementBlockerActive = target.mode === 'carried' && lucy.routeTarget
      && distance(lucy, lucy.routeTarget) < 2;
    const fixedActors = [distantPlayer, settlementBlockerActive ? occupiedCuddleSpot : null].filter(Boolean);
    const environment = actorEnvironment(lucyCats, fixedActors);
    updateGirls(lucyEncounter, 1 / 60, {
      cats: lucyCats,
      player: distantPlayer,
      callHeld: false,
      solids: [],
      isWalkable: () => true,
      canActorStand: environment.canStand,
      blockerAt: environment.blockerAt,
      planRoute: environment.planRoute,
    });
    seenModes.add(target.mode);
    if (target.mode === 'carried') {
      carriedInLucyArms ||= target.carriedBy === lucy.id && distance(target, lucy) <= 1.001;
      assert.ok(distance(target, lucy) + target.radius <= lucy.radius + 0.001,
        `${target.label} must stay inside Lucy's collision envelope while carried.`);
    }
  }
  const postEnvironment = actorEnvironment(lucyCats, [distantPlayer, occupiedCuddleSpot].filter(Boolean));
  const postRoute = lucy.routeTarget ? postEnvironment.planRoute(lucy, lucy.routeTarget) : null;
  for (const mode of ['waiting-lucy', 'being-collected', 'carried', 'cuddling-in-room']) {
    assert.ok(seenModes.has(mode), `${target.label} must pass through ${mode}; `
      + `Lucy=${lucy.mode} waiting=${lucy.waitingForRoute} blocker=${lucy.blockedById ?? 'none'} `
      + `at (${rounded(lucy.x)},${rounded(lucy.y)}), waypoint=${JSON.stringify(lucy.route?.[lucy.routeIndex])}, `
      + `target=${JSON.stringify(lucy.routeTarget)}, postRoute=${JSON.stringify(postRoute)}, cat=${target.mode}.`);
  }
  assert.equal(carriedInLucyArms, true, `${target.label} must remain attached to Lucy while carried.`);
  assert.equal(lucy.mode, 'mischief', 'Lucy must resume the cats-scenario activity after settling a cat.');
  assert.equal(lucy.catTask, null);
  assert.equal(catNeedsLucy(lucyCats, targetId), false);
  assert.equal(canCallLucy(lucyEncounter, lucyCats, caller, targetId), false,
    'A settled cat must not be selected again.');
  if (occupiedCuddleSpot) {
    assert.ok(distance(target, occupiedCuddleSpot) >= target.radius + occupiedCuddleSpot.radius,
      'Lucy must choose a deterministic clear bedroom fallback rather than settle a cat inside Broichan.');
  }
}

assert.equal(requiredCatsSettled(lucyCats), true, 'Lucy must settle all three required cats independently.');
assert.equal(lucyEncounter.complete, true, 'The deterministic cats encounter must complete after all three cats settle.');
assert.equal(new Set(lucyCats.cats.map(cat => `${rounded(cat.x)},${rounded(cat.y)}`)).size, 3,
  'The three settled cats need separate cuddle positions rather than one overlapping destination.');

console.log(
  'Cats PASS: three distinct reusable characters, accepted-layout spawn/movement safety, shared obstruction, ' +
  'bounded dynamic-route recovery, deterministic traces, and target-locked Lucy collection for every cat.',
);
