import assert from 'node:assert/strict';
import {
  CAT_PROTOTYPE,
  activeCatFurnitureSpot,
  blockingCats,
  catById,
  catRenderPoint,
  createCatSystem,
  ensureCollisionSafeCatSpawns,
  isCatBlocking,
  nearestCallableCat,
  repelPlayerFromCats,
  requiredCatsSettled,
  seededCatRandom,
  updateCats,
} from '../src/cat-system.js';
import {
  CAT_CHARACTERS,
  CAT_SCENARIOS,
  catsScenario,
  placeCatsScenario,
} from '../src/cats-scenario.js';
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
import {
  applyFurniturePlacements,
  containsFurniturePoint,
  furnitureCatalogue,
  furnitureLocalPoint,
  furnitureLocalVector,
  furnitureOrigin,
} from '../src/furniture-placements.js';
import { findForcedReturnRoute } from '../src/restricted-wing.js';

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const rounded = value => Math.round(value * 1000) / 1000;
const pointKey = point => `${rounded(point.x)},${rounded(point.y)}`;

function assertPointClose(actual, expected, message, tolerance = 0.001) {
  assert.ok(distance(actual, expected) <= tolerance,
    `${message}; expected ${pointKey(expected)}, received ${pointKey(actual)}.`);
}

const rawCatsConfig = catsScenario('cats');
const defaultFurniture = furnitureCatalogue(DEFAULT_LEVEL_DATA);
const defaultFurnitureById = new Map(defaultFurniture.map(item => [item.id, item]));
const catsConfig = placeCatsScenario(rawCatsConfig, defaultFurniture);
const normalCatsConfig = placeCatsScenario(catsScenario('normal'), defaultFurniture);
const girlsCatsConfig = placeCatsScenario(catsScenario('girls'), defaultFurniture);
const identities = Object.values(CAT_CHARACTERS);
const expectedIds = identities.map(cat => cat.id);

assert.equal(identities.length, 3, 'The character catalogue must contain exactly three cats.');
assert.deepEqual(identities.map(cat => cat.label), ['Dusky', 'Columbo', 'Momo'],
  'The three cats must retain their real names.');
assert.equal(catsConfig.cats.length, 3, 'The focused cats scenario must create all three cats.');
assert.equal(new Set(expectedIds).size, 3, 'Every cat needs a stable unique ID.');
assert.equal(new Set(identities.map(cat => cat.label)).size, 3, 'Every cat needs a unique readable name.');
assert.deepEqual(catsConfig.cats.map(cat => cat.id), expectedIds,
  'The focused scenario must use the three catalogue characters exactly once.');
assert.deepEqual(new Set(catsConfig.requiredCatIds), new Set(expectedIds),
  'Lucy must be able to resolve each of the three cats in the focused scenario.');
assert.equal(catsConfig.cats.filter(cat => cat.initialSurface === 'furniture').length, 2,
  'The inspection scenario must start with a majority of cats on furniture.');
assert.equal(catsConfig.cats.filter(cat => cat.initialSurface === 'floor').length, 1,
  'The inspection scenario must expose exactly one floor-to-furniture return.');
assert.ok(normalCatsConfig.cats.every(cat => cat.initialSurface === 'furniture'),
  'The normal game must start all three cats at their furniture homes.');

const visualSignatures = identities.map(catVisualSignature);
assert.equal(new Set(visualSignatures).size, 3,
  'Coats and large-scale marking signatures must distinguish all three cats.');
const behaviourSignatures = catsConfig.cats.map(cat => JSON.stringify({
  temperament: cat.temperament,
  reactionStyle: cat.reactionStyle,
  speed: cat.speed,
  restSeconds: cat.restSeconds,
  floorSeconds: cat.floorSeconds,
  outingChance: cat.outingChance,
  locationPattern: cat.locationPattern,
  sociality: cat.sociality,
}));
assert.equal(new Set(behaviourSignatures).size, 3,
  'Rest, outing, social and reaction profiles must remain individual rather than copied.');
assert.ok(catsConfig.cats.every(cat => cat.preferredLocations.length >= 2
  && cat.furnitureRestSpots.length >= 2),
  'Every cat needs multiple authored outing locations and furniture homes.');
assert.ok(catsConfig.cats.every(cat => cat.restSeconds[0] > cat.floorSeconds[1]
  && cat.outingChance < 1),
  'Every profile must structurally favour furniture resting over floor outings.');
assert.equal(new Set(catsConfig.cats.map(cat =>
  cat.furnitureRestSpots[cat.initialFurnitureSpotIndex ?? 0].furnitureId)).size, 3,
  'Each cat needs an individual primary furniture home.');

function drawingContext() {
  const operations = [];
  const target = {
    fillStyle: '', strokeStyle: '', font: '', textAlign: '', textBaseline: '', lineWidth: 1, lineCap: '',
    operations,
    save() {}, restore() {}, rotate() {}, scale() {}, beginPath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, ellipse() {}, arc() {}, roundRect() {},
    translate(x, y) { operations.push({ type: 'translate', x, y }); },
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
  assert.ok(context.operations.some(operation => operation.type === 'text'
    && operation.text === cat.label.toUpperCase()),
  `${cat.label}'s greybox identity label must be rendered.`);
  const translation = context.operations.find(operation => operation.type === 'translate');
  assertPointClose(translation, catRenderPoint(cat),
    `${cat.label} must render at its configured floor or furniture position.`);
}
const groupContext = drawingContext();
drawCats(groupContext, { system: createCatSystem(catsConfig), time: 0 });
const expectedLabels = catsConfig.cats.map(cat => cat.label.toUpperCase());
assert.deepEqual(
  groupContext.operations.filter(operation => operation.type === 'text'
    && expectedLabels.includes(operation.text)).map(operation => operation.text),
  expectedLabels,
  'The shared renderer must draw every configured cat once.',
);

assert.equal(CAT_CHARACTERS.dusky.id, 'reading-room-cat',
  'Dusky must retain the existing reading-room cat identity.');
assert.ok(CAT_SCENARIOS.girls.cats.some(cat => cat.id === CAT_CHARACTERS.dusky.id),
  'The girls scenario must retain Dusky rather than replacing the original cat.');
assert.ok(GIRLS_SCENARIOS.reading.requiredCatIds.includes(CAT_CHARACTERS.dusky.id),
  'The reading-room Lucy interaction must still require Dusky.');
assert.equal(createCatSystem(girlsCatsConfig).cats[0].label, 'Dusky');
assert.equal(createCatSystem(girlsCatsConfig).cats[0].surface, 'furniture',
  'The existing girls encounter must now place Dusky on her chair without changing her identity.');

function levelGeometry(level) {
  const { layers, world } = level;
  const entityById = new Map(
    [...layers.fixedFixtures, ...layers.furniture].map(entity => [entity.id, entity]),
  );
  const solidIds = [...new Set([
    ...layers.collisionGeometry.closedFixtureIds,
    ...layers.collisionGeometry.furnitureSolidIds,
  ])];
  const solids = [
    ...layers.collisionGeometry.structuralSolids.map((shape, index) =>
      ({ id: `wall-${index}`, type: 'rect', ...shape })),
    ...solidIds.map(id => {
      const shape = entityCollider(entityById.get(id));
      return shape ? { id, ...shape } : null;
    }).filter(Boolean),
  ];
  const floors = [
    ...layers.collisionGeometry.walkableRegions,
    ...layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect),
  ];
  const hasFloorAt = (point, radius) => floors.some(region =>
    point.x >= region.x + radius && point.x <= region.x + region.width - radius
      && point.y >= region.y + radius && point.y <= region.y + region.height - radius);
  const staticallyClear = (actor, point) => {
    const radius = actor.radius ?? layers.collisionGeometry.playerRadius;
    return hasFloorAt(point, Math.min(radius, layers.collisionGeometry.playerRadius))
      && !solids.some(solid => circleTouchesSolid(point.x, point.y, radius, solid));
  };
  return { layers, world, solids, floors, staticallyClear };
}

const defaultGeometry = levelGeometry(DEFAULT_LEVEL_DATA);

function assertStaticClear(actor, point, label, geometry = defaultGeometry) {
  const radius = actor.radius ?? geometry.layers.collisionGeometry.playerRadius;
  const collisions = geometry.solids
    .filter(solid => circleTouchesSolid(point.x, point.y, radius, solid))
    .map(solid => solid.id);
  assert.ok(geometry.staticallyClear(actor, point),
    `${label} must be on accepted-layout floor and clear of solids; collisions: ${collisions.join(', ') || 'none'}`);
}

for (const cat of catsConfig.cats) {
  const catProbe = { radius: CAT_PROTOTYPE.radius };
  assertStaticClear(catProbe, cat.spawn, `${cat.label} floor spawn`);
  for (const [index, point] of cat.preferredLocations.entries()) {
    assertStaticClear(catProbe, point, `${cat.label} outing location ${index + 1}`);
  }
  for (const [index, point] of cat.spawnFallbacks.entries()) {
    assertStaticClear(catProbe, point, `${cat.label} spawn fallback ${index + 1}`);
  }
  assertStaticClear(catProbe, cat.cuddleSpot, `${cat.label} legacy cuddle fallback`);
  for (const spot of [...cat.furnitureRestSpots, cat.cuddleFurnitureSpot]) {
    const furniture = defaultFurnitureById.get(spot.furnitureId);
    assert.ok(furniture, `${cat.label}'s ${spot.id} must refer to accepted-layout furniture.`);
    assert.ok(containsFurniturePoint(furniture, spot.perch),
      `${cat.label}'s ${spot.id} perch must lie on its named furniture.`);
    assert.ok(spot.accessPoints.length > 0,
      `${cat.label}'s ${spot.id} must provide at least one floor access point.`);
    for (const [index, access] of spot.accessPoints.entries()) {
      assert.equal(containsFurniturePoint(furniture, access), false,
        `${cat.label}'s ${spot.id} access ${index + 1} must be beside, not inside, the furniture.`);
      assertStaticClear(catProbe, access, `${cat.label} ${spot.id} access ${index + 1}`);
    }
  }
}
assertStaticClear({ radius: defaultGeometry.layers.collisionGeometry.playerRadius },
  catsConfig.playerSpawn, 'Cats-scenario player spawn');
assertStaticClear({ radius: 14 }, GIRLS_SCENARIOS.cats.girls[0].spawn, 'Cats-scenario Lucy spawn');
assertStaticClear({ radius: 14 }, catsConfig.lucyRoomDestination, 'Lucy room destination');

// Cat anchors are authored in furniture-local coordinates, so accepted layout
// edits must move, resize and rotate both the visible perch and its clear access.
const rawColumbo = rawCatsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const rawSofaSpot = rawColumbo.furnitureRestSpots.find(spot => spot.furnitureId === 'living-grey-sofa');
const baseSofa = defaultFurnitureById.get(rawSofaSpot.furnitureId);
const baseOrigin = furnitureOrigin(baseSofa);
const transformedLevel = applyFurniturePlacements(DEFAULT_LEVEL_DATA, {
  [baseSofa.id]: {
    x: baseOrigin.x + 8,
    y: baseOrigin.y + 6,
    width: baseSofa.rect.width + 12,
    height: baseSofa.rect.height + 6,
    rotationDegrees: (baseSofa.rotationDegrees ?? 0) + 12,
  },
});
const transformedFurniture = furnitureCatalogue(transformedLevel);
const transformedFurnitureById = new Map(transformedFurniture.map(item => [item.id, item]));
const transformedConfig = placeCatsScenario(rawCatsConfig, transformedFurniture);
const transformedColumbo = transformedConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const transformedSofaSpot = transformedColumbo.furnitureRestSpots
  .find(spot => spot.id === rawSofaSpot.id);
const transformedSofa = transformedFurnitureById.get(rawSofaSpot.furnitureId);
assertPointClose(transformedSofaSpot.perch,
  furnitureLocalPoint(transformedSofa, rawSofaSpot.perch),
  'A transformed sofa must carry Columbo’s visible perch with it.');
assertPointClose(transformedSofaSpot.accessPoints[0],
  furnitureLocalPoint(transformedSofa, rawSofaSpot.accesses[0]),
  'A transformed sofa must carry Columbo’s floor access with it.');
assertPointClose(transformedSofaSpot.facing,
  furnitureLocalVector(transformedSofa, rawSofaSpot.facing),
  'A transformed sofa must rotate Columbo’s facing direction with it.');
const basePlacedColumbo = catsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const basePlacedSofaSpot = basePlacedColumbo.furnitureRestSpots.find(spot => spot.id === rawSofaSpot.id);
assert.notEqual(pointKey(transformedSofaSpot.perch), pointKey(basePlacedSofaSpot.perch),
  'The transform check must actually move the perch.');
assert.notEqual(pointKey(transformedSofaSpot.accessPoints[0]), pointKey(basePlacedSofaSpot.accessPoints[0]),
  'The transform check must actually move the access point.');
assert.ok(containsFurniturePoint(transformedSofa, transformedSofaSpot.perch),
  'The transformed perch must remain on the transformed sofa.');
assertStaticClear({ radius: CAT_PROTOTYPE.radius }, transformedSofaSpot.accessPoints[0],
  'Transformed Columbo sofa access', levelGeometry(transformedLevel));

function makeFixedActors() {
  return [
    { id: 'player', ...catsConfig.playerSpawn, radius: defaultGeometry.layers.collisionGeometry.playerRadius },
    { id: 'lucy', ...GIRLS_SCENARIOS.cats.girls[0].spawn, radius: 14 },
  ];
}

function placeCats(system, fixedActors = makeFixedActors()) {
  ensureCollisionSafeCatSpawns(system, {
    isClear: (cat, point, placed) => defaultGeometry.staticallyClear(cat, point)
      && [...fixedActors, ...placed].every(actor => distance(point, actor) >= cat.radius + actor.radius),
  });
  for (const cat of system.cats) {
    assert.equal(cat.spawnAdjusted, false, `${cat.label}'s authored start should not need runtime repair.`);
  }
  return system;
}

const placedSystem = placeCats(createCatSystem(catsConfig));
for (let first = 0; first < placedSystem.cats.length; first += 1) {
  const cat = placedSystem.cats[first];
  assertStaticClear(cat, cat, `${cat.label} live interaction point`);
  for (const actor of makeFixedActors()) {
    assert.ok(distance(cat, actor) >= cat.radius + actor.radius,
      `${cat.label} must not start inside ${actor.id}.`);
  }
  for (let second = first + 1; second < placedSystem.cats.length; second += 1) {
    assert.ok(distance(cat, placedSystem.cats[second]) >= cat.radius + placedSystem.cats[second].radius,
      `${cat.label} must not start inside ${placedSystem.cats[second].label}.`);
  }
  if (cat.surface === 'furniture') {
    assertPointClose(cat, activeCatFurnitureSpot(cat).accessPoints[cat.activeAccessIndex],
      `${cat.label}'s interaction point must use the clear access beside the furniture.`);
    assertPointClose(catRenderPoint(cat), activeCatFurnitureSpot(cat).perch,
      `${cat.label}'s visible body must use the furniture perch.`);
  }
}

function actorEnvironment(system, fixedActors = []) {
  const actorId = actor => actor?.id ?? null;
  const allActors = () => [...fixedActors, ...blockingCats(system)];
  const blockerAt = (actor, point, { ignoreActorIds = [] } = {}) => {
    const ignored = new Set([actorId(actor), ...ignoreActorIds].filter(Boolean));
    return allActors().find(candidate => !ignored.has(candidate.id)
      && distance(point, candidate) < (actor.radius ?? 14) + (candidate.radius ?? 14) - 0.001) ?? null;
  };
  const canStand = (actor, point, options = {}) => defaultGeometry.staticallyClear(actor, point)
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
        navigation: { bounds: { x: 0, y: 0,
          width: defaultGeometry.world.width, height: defaultGeometry.world.height }, cellSize: 12 },
      },
      isWalkable: point => canStand(actor, point, options),
      canTraverse: (from, to) => canTraverse(actor, from, to, options),
    });
  };
  return { allActors, blockerAt, canStand, canTraverse, planRoute };
}

// The focused scenario puts Columbo on the floor close enough for Broichan to
// trigger her return. She must go to the exact access for her configured home,
// then render on that furniture rather than merely fleeing to an arbitrary point.
const returnSystem = placeCats(createCatSystem(catsConfig), []);
const returningCat = returnSystem.cats.find(cat => cat.surface === 'floor');
assert.equal(returningCat.id, CAT_CHARACTERS.columbo.id,
  'The deterministic floor-return demonstration must use Columbo.');
assert.equal(isCatBlocking(returningCat), true, 'A cat encountered on the floor must physically block Broichan.');
assert.deepEqual(blockingCats(returnSystem).map(cat => cat.id), [returningCat.id],
  'Only the floor cat should participate in physical actor collision.');
const returnSpot = returningCat.furnitureRestSpots[returningCat.activeFurnitureSpotIndex];
const returnAccess = { ...returnSpot.accessPoints[returningCat.activeAccessIndex] };
const returnPerch = { ...returnSpot.perch };
const encounterPlayer = {
  id: 'player', ...catsConfig.playerSpawn,
  radius: defaultGeometry.layers.collisionGeometry.playerRadius,
};
const returnEnvironment = actorEnvironment(returnSystem, [encounterPlayer]);
let returnNotices = 0;
updateCats(returnSystem, 1 / 60, {
  player: encounterPlayer,
  socialTargets: [],
  canStand: returnEnvironment.canStand,
  blockerAt: returnEnvironment.blockerAt,
  planRoute: returnEnvironment.planRoute,
  onReturnHome: (cat, spot) => {
    assert.equal(cat.id, returningCat.id);
    assert.equal(spot.id, returnSpot.id);
    returnNotices += 1;
  },
});
assert.equal(returningCat.mode, 'returning-to-furniture',
  'Broichan approaching a floor cat must immediately start its furniture return.');
assert.equal(returningCat.routeTarget.kind, 'furniture-return');
assertPointClose(returningCat.routeTarget, returnAccess,
  'The return route must target the configured furniture access.');
for (let frame = 0; frame < 900 && returningCat.surface !== 'furniture'; frame += 1) {
  updateCats(returnSystem, 1 / 60, {
    player: encounterPlayer,
    socialTargets: [],
    canStand: returnEnvironment.canStand,
    blockerAt: returnEnvironment.blockerAt,
    planRoute: returnEnvironment.planRoute,
  });
  if (returningCat.surface === 'floor') {
    assertStaticClear(returningCat, returningCat, `Columbo return frame ${frame}`);
  }
}
assert.equal(returnNotices, 1, 'The floor encounter must announce one furniture return.');
assert.equal(returningCat.surface, 'furniture', 'The floor cat must finish back on furniture.');
assert.equal(returningCat.furnitureContext, 'home');
assert.equal(returningCat.mode, 'resting');
assertPointClose(returningCat, returnAccess, 'The returned cat must retain the exact clear furniture access.');
assertPointClose(catRenderPoint(returningCat), returnPerch,
  'The returned cat must render on the exact configured furniture perch.');
assert.equal(isCatBlocking(returningCat), false,
  'A returned furniture cat must leave the floor collision set.');

// A longer deterministic run checks that furniture is the normal state, while
// every floor step remains clear and autonomous cats avoid one another.
function runAcceptedActivity(seconds = 120) {
  const system = placeCats(createCatSystem(catsConfig), []);
  const environment = actorEnvironment(system);
  const surfaceFrames = new Map(system.cats.map(cat => [cat.id, { furniture: 0, floor: 0 }]));
  const longestWait = new Map(system.cats.map(cat => [cat.id, 0]));
  const waitingFrames = new Map(system.cats.map(cat => [cat.id, 0]));
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    updateCats(system, 1 / 60, {
      socialTargets: [],
      canStand: environment.canStand,
      blockerAt: environment.blockerAt,
      planRoute: environment.planRoute,
    });
    for (const cat of system.cats) {
      assert.ok(Number.isFinite(cat.x) && Number.isFinite(cat.y), `${cat.label} must retain finite coordinates.`);
      assertStaticClear(cat, cat, `${cat.label} interaction point at frame ${frame}`);
      surfaceFrames.get(cat.id)[cat.surface] += 1;
      if (cat.surface === 'furniture') {
        const spot = activeCatFurnitureSpot(cat);
        assert.ok(spot, `${cat.label} must resolve its active furniture while perched.`);
        assertPointClose(catRenderPoint(cat), spot.perch,
          `${cat.label} must remain on its active furniture perch at frame ${frame}.`);
      }
      const wait = cat.waitingForRoute ? waitingFrames.get(cat.id) + 1 : 0;
      waitingFrames.set(cat.id, wait);
      longestWait.set(cat.id, Math.max(longestWait.get(cat.id), wait));
    }
    const floorCats = blockingCats(system);
    for (let first = 0; first < floorCats.length; first += 1) {
      for (let second = first + 1; second < floorCats.length; second += 1) {
        assert.ok(distance(floorCats[first], floorCats[second])
          >= floorCats[first].radius + floorCats[second].radius - 0.001,
        `${floorCats[first].label} and ${floorCats[second].label} must not overlap on the floor.`);
      }
    }
  }
  for (const cat of system.cats) {
    const frames = surfaceFrames.get(cat.id);
    assert.ok(frames.furniture > frames.floor,
      `${cat.label} must spend a majority of the inspection run resting on furniture `
      + `(furniture=${frames.furniture}, floor=${frames.floor}).`);
    assert.ok(longestWait.get(cat.id) < CAT_PROTOTYPE.blockedRetargetDelay * 60 + 30,
      `${cat.label} must not remain permanently trapped on a route.`);
  }
  return system;
}

runAcceptedActivity();

function deterministicTrace() {
  const system = placeCats(createCatSystem(catsConfig), []);
  const environment = actorEnvironment(system);
  const trace = [];
  for (let frame = 0; frame < 30 * 60; frame += 1) {
    updateCats(system, 1 / 60, {
      socialTargets: [],
      canStand: environment.canStand,
      blockerAt: environment.blockerAt,
      planRoute: environment.planRoute,
    });
    if (frame % 30 === 0) trace.push(system.cats.map(cat => ({
      id: cat.id,
      mode: cat.mode,
      surface: cat.surface,
      x: rounded(cat.x),
      y: rounded(cat.y),
      furnitureSpot: cat.activeFurnitureSpotIndex,
      activities: cat.activityCount,
    })));
  }
  return trace;
}

assert.deepEqual(deterministicTrace(), deterministicTrace(),
  'Resetting the deterministic cats scenario must reproduce its furniture and floor trace.');
const randomA = seededCatRandom(catsConfig.seed);
const randomB = seededCatRandom(catsConfig.seed);
assert.deepEqual(Array.from({ length: 12 }, randomA), Array.from({ length: 12 }, randomB),
  'The scenario seed must reproduce its behavioural choices after reset.');

assert.equal(isCatBlocking({ surface: 'floor', mode: 'resting' }), true,
  'Any ordinary floor cat must use physical obstruction.');
assert.equal(isCatBlocking({ surface: 'floor', mode: 'returning-to-furniture' }), true,
  'A cat returning home must keep blocking while it is on the floor.');
assert.equal(isCatBlocking({ surface: 'furniture', mode: 'resting' }), false,
  'A furniture cat is handled by Broichan’s wary avoidance rather than floor collision.');
assert.equal(isCatBlocking({ surface: 'carried', mode: 'carried' }), false,
  'A cat in Lucy’s arms is not a floor obstacle.');
assert.equal(isCatBlocking({ surface: 'floor', mode: 'cuddling-in-room' }), false,
  'A settled fallback cat must not remain an encounter obstacle.');

// The same wary avoidance applies to every perched cat. Probe around each
// furniture access until a collision-safe outward path is found.
const pushDistances = [];
const pushSpeeds = [];
for (const targetId of expectedIds) {
  const system = placeCats(createCatSystem(normalCatsConfig), []);
  for (const cat of system.cats) {
    if (cat.id !== targetId) {
      cat.mode = 'carried';
      cat.surface = 'carried';
    }
  }
  const target = catById(system, targetId);
  assert.equal(target.surface, 'furniture');
  let successful = null;
  for (let index = 0; index < 64 && !successful; index += 1) {
    const angle = index * Math.PI * 2 / 64;
    const player = {
      id: 'player',
      x: target.x + Math.cos(angle) * (CAT_PROTOTYPE.guardRadius - 2),
      y: target.y + Math.sin(angle) * (CAT_PROTOTYPE.guardRadius - 2),
      radius: defaultGeometry.layers.collisionGeometry.playerRadius,
      velocity: { x: 0, y: 0 },
    };
    if (!defaultGeometry.staticallyClear(player, player)) continue;
    let traversals = 0;
    let message = '';
    const canPlayerStand = (point, radius) =>
      defaultGeometry.staticallyClear({ radius }, point);
    const canPlayerTraverse = (from, to, radius) => {
      traversals += 1;
      const steps = Math.max(1, Math.ceil(distance(from, to) / 2));
      for (let step = 1; step <= steps; step += 1) {
        const fraction = step / steps;
        if (!canPlayerStand({
          x: from.x + (to.x - from.x) * fraction,
          y: from.y + (to.y - from.y) * fraction,
        }, radius)) return false;
      }
      return true;
    };
    const result = repelPlayerFromCats(system, player, {
      canStand: canPlayerStand,
      canTraverse: canPlayerTraverse,
      lucyCallStatus: cat => cat.id === targetId ? 'available' : 'unavailable',
      onMessage: value => { message = value; },
    });
    if (result.pushed) successful = { player, result, traversals, message };
  }
  assert.ok(successful, `${target.label} needs a collision-safe wary-avoidance probe.`);
  assert.equal(successful.result.cat.id, targetId);
  assert.ok(successful.traversals > 0,
    `${target.label}'s avoidance must validate the swept route, not only its endpoint.`);
  assertStaticClear(successful.player, successful.player, `${target.label} avoidance target`);
  assert.match(successful.message, new RegExp(`${target.label}.*swiped nose.*Hold Space.*Lucy`, 'i'));
  assert.equal(system.catIntrusions, 1);
  assert.equal(target.surface, 'furniture', `${target.label} must stay safely on the furniture.`);
  pushDistances.push(rounded(Math.min(...activeCatFurnitureSpot(target).accessPoints
    .map(point => distance(successful.player, point)))));
  pushSpeeds.push(rounded(Math.hypot(successful.player.velocity.x, successful.player.velocity.y)));
}
assert.equal(new Set(pushDistances).size, 1, 'Every perched cat must enforce the same wary distance.');
assert.equal(new Set(pushSpeeds).size, 1, 'Every perched cat must use the same retreat speed for Broichan.');

// Proximity follows the visible furniture cat, not just the active floor-side
// access point. Exercise the visible perch and every alternate access from a
// clear approach that is deliberately outside the primary-access guard.
const sharedCallRuleTargets = new Set();
for (const targetId of expectedIds) {
  const referenceSystem = placeCats(createCatSystem(normalCatsConfig), []);
  const referenceCat = catById(referenceSystem, targetId);
  const referenceSpot = activeCatFurnitureSpot(referenceCat);
  const proximityAnchors = [
    { label: 'visible perch', point: referenceSpot.perch },
    ...referenceSpot.accessPoints.slice(1).map((point, index) =>
      ({ label: `alternate access ${index + 1}`, point })),
  ];
  assert.ok(proximityAnchors.length >= 1, `${referenceCat.label} needs a visible proximity anchor.`);

  for (const anchor of proximityAnchors) {
    const system = placeCats(createCatSystem(normalCatsConfig), []);
    for (const cat of system.cats) {
      if (cat.id !== targetId) {
        cat.mode = 'carried';
        cat.surface = 'carried';
      }
    }
    const target = catById(system, targetId);
    const spot = activeCatFurnitureSpot(target);
    const primaryAccess = { x: target.x, y: target.y };
    let successful = null;
    for (const radius of [CAT_PROTOTYPE.guardRadius - 2, CAT_PROTOTYPE.guardRadius * 0.75,
      CAT_PROTOTYPE.guardRadius * 0.5]) {
      for (let index = 0; index < 128 && !successful; index += 1) {
        const angle = index * Math.PI * 2 / 128;
        const player = {
          id: 'player',
          x: anchor.point.x + Math.cos(angle) * radius,
          y: anchor.point.y + Math.sin(angle) * radius,
          radius: defaultGeometry.layers.collisionGeometry.playerRadius,
          velocity: { x: 0, y: 0 },
        };
        if (!defaultGeometry.staticallyClear(player, player)
          || distance(player, primaryAccess) <= CAT_PROTOTYPE.guardRadius + 1) continue;
        const approach = { x: player.x, y: player.y };
        const canPlayerStand = (point, playerRadius) =>
          defaultGeometry.staticallyClear({ radius: playerRadius }, point);
        const canPlayerTraverse = (from, to, playerRadius) => {
          const steps = Math.max(1, Math.ceil(distance(from, to) / 2));
          for (let step = 1; step <= steps; step += 1) {
            const fraction = step / steps;
            if (!canPlayerStand({
              x: from.x + (to.x - from.x) * fraction,
              y: from.y + (to.y - from.y) * fraction,
            }, playerRadius)) return false;
          }
          return true;
        };
        const result = repelPlayerFromCats(system, player, {
          canStand: canPlayerStand,
          canTraverse: canPlayerTraverse,
        });
        if (result.pushed) successful = {
          approach, player, result, canPlayerStand, canPlayerTraverse,
        };
      }
      if (successful) break;
    }

    assert.ok(successful,
      `${target.label} must repel a collision-clear approach near its ${anchor.label}.`);
    assert.ok(distance(successful.approach, primaryAccess) > CAT_PROTOTYPE.guardRadius,
      `${target.label}'s ${anchor.label} probe must remain outside the primary-access guard.`);
    assert.ok(distance(successful.approach, anchor.point) < CAT_PROTOTYPE.guardRadius,
      `${target.label}'s ${anchor.label} probe must be close to that visible/proximity anchor.`);
    const finalProximity = Math.min(
      distance(successful.player, spot.perch),
      ...spot.accessPoints.map(point => distance(successful.player, point)),
    );
    assert.ok(finalProximity <= CAT_PROTOTYPE.lucyCallRange,
      `${target.label}'s wary backoff must leave Broichan within the shared Lucy-call range.`);
    if (distance(successful.player, primaryAccess) > CAT_PROTOTYPE.lucyCallRange) {
      sharedCallRuleTargets.add(targetId);
    }
    const repeatedResult = repelPlayerFromCats(system, successful.player, {
      canStand: successful.canPlayerStand,
      canTraverse: successful.canPlayerTraverse,
    });
    assert.equal(repeatedResult.pushed, false,
      `${target.label}'s ${anchor.label} backoff must clear every guard without immediate oscillation.`);
    assert.equal(system.catIntrusions, 1,
      'One approach and its immediate no-op recheck must count as one cat intrusion.');
    assert.equal(nearestCallableCat(system, successful.player, { targetCatId: targetId })?.id, targetId,
      `${target.label} must remain the callable cat after the non-oscillating backoff.`);
    assert.equal(canCallLucy(createGirlsEncounter(GIRLS_SCENARIOS.cats), system,
      successful.player, targetId), true,
    `Broichan must be able to call Lucy after backing away from ${target.label}'s ${anchor.label}.`);
  }
}
assert.deepEqual(sharedCallRuleTargets, new Set(expectedIds),
  'Each cat needs an accepted-layout backoff that remains callable only through the shared perch/access proximity rule.');

// A failed furniture-to-floor outing is not a floor route. The cat must remain
// visibly perched and non-blocking, clear the failed route state, wait, and
// then make a later bounded retry.
const outingSource = normalCatsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.dusky.id);
const blockedOutingSystem = createCatSystem({
  id: 'blocked-outing-test',
  deterministic: true,
  seed: 37,
  cats: [{
    ...outingSource,
    id: 'blocked-outing-cat',
    label: 'Blocked Outing Cat',
    initialSurface: 'furniture',
    initialMode: 'resting',
    initialTimer: 0,
    outingChance: 1,
    sociality: 0,
  }],
}, { random: () => 0 });
const blockedOutingCat = blockedOutingSystem.cats[0];
const originalOutingPosition = { x: blockedOutingCat.x, y: blockedOutingCat.y };
const originalOutingSpot = activeCatFurnitureSpot(blockedOutingCat);
const originalOutingPerch = { ...catRenderPoint(blockedOutingCat) };
let outingFrame = 0;
const outingRouteFrames = [];
const outingContext = {
  socialTargets: [],
  canStand: () => true,
  blockerAt: () => null,
  planRoute: (_cat, target) => {
    outingRouteFrames.push(outingFrame);
    return outingRouteFrames.length === 1 ? null : [{ ...target }];
  },
};
updateCats(blockedOutingSystem, 1 / 60, outingContext);
assert.deepEqual(outingRouteFrames, [0], 'The perched cat must attempt its due outing once.');
assert.equal(blockedOutingCat.surface, 'furniture',
  'A failed outing plan must not put a perched cat onto the floor.');
assert.equal(blockedOutingCat.furnitureContext, 'home');
assert.equal(blockedOutingCat.mode, 'resting');
assert.equal(activeCatFurnitureSpot(blockedOutingCat).id, originalOutingSpot.id,
  'A failed outing must keep the same active furniture home.');
assertPointClose(blockedOutingCat, originalOutingPosition,
  'A failed outing must keep the same clear furniture interaction point.');
assertPointClose(catRenderPoint(blockedOutingCat), originalOutingPerch,
  'A failed outing must keep the cat visibly on the same perch.');
assert.equal(isCatBlocking(blockedOutingCat), false,
  'A failed outing must not introduce a floor blocker.');
assert.equal(blockingCats(blockedOutingSystem).length, 0);
assert.deepEqual(blockedOutingCat.route, [], 'A failed outing must leave no pending route.');
assert.equal(blockedOutingCat.routeIndex, 0);
assert.equal(blockedOutingCat.routeTarget, null);
assert.equal(blockedOutingCat.waitingForRoute, false);
assert.equal(blockedOutingCat.replanRemaining, 0);

for (outingFrame = 1; outingFrame < 240 && outingRouteFrames.length === 1; outingFrame += 1) {
  updateCats(blockedOutingSystem, 1 / 60, outingContext);
  if (outingRouteFrames.length === 1) {
    assert.equal(blockedOutingCat.surface, 'furniture');
    assertPointClose(catRenderPoint(blockedOutingCat), originalOutingPerch,
      'The cat must stay visibly perched throughout the outing retry delay.');
    assert.equal(isCatBlocking(blockedOutingCat), false);
    assert.equal(blockedOutingCat.routeTarget, null);
  }
}
assert.equal(outingRouteFrames.length, 2, 'The perched cat must retry its outing after the bounded delay.');
assert.ok(outingRouteFrames[1] >= Math.floor(CAT_PROTOTYPE.blockedRetargetDelay * 60) - 1
  && outingRouteFrames[1] <= Math.ceil(CAT_PROTOTYPE.blockedRetargetDelay * 60) + 1,
'The failed outing retry must occur at the configured bounded delay, not every frame.');
assert.equal(blockedOutingCat.surface, 'floor',
  'Only a successfully planned retry may move the cat into its floor outing state.');
assert.equal(blockedOutingCat.mode, 'wandering');
assert.ok(blockedOutingCat.routeTarget, 'A successful retry must install the floor outing route.');

// Route planning may temporarily fail because another actor occupies the way.
// The cat must retry at the configured cadence and still recover to the exact
// furniture access after blockage lasts beyond one retarget interval.
const retrySource = catsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const retrySystem = createCatSystem({
  id: 'blocked-furniture-return',
  deterministic: true,
  seed: 91,
  cats: [{
    ...retrySource,
    id: 'return-retry-cat',
    label: 'Return Retry Cat',
    initialSurface: 'floor',
    initialMode: 'resting',
    initialTimer: 0,
  }],
});
const retryCat = retrySystem.cats[0];
const retryFurnitureSpotIndex = retryCat.activeFurnitureSpotIndex;
const retryAccessIndex = retryCat.activeAccessIndex;
let retryFrame = 0;
const routeRequestFrames = [];
for (; retryFrame < 480 && retryCat.surface !== 'furniture'; retryFrame += 1) {
  updateCats(retrySystem, 1 / 60, {
    canStand: () => true,
    blockerAt: () => null,
    planRoute: (_cat, target) => {
      routeRequestFrames.push(retryFrame);
      return retryFrame < 140 ? null : [{ ...target }];
    },
  });
}
assert.ok(routeRequestFrames.length >= 3, 'A blocked furniture return must be retried repeatedly.');
const retryCooldownFrames = Math.floor(CAT_PROTOTYPE.routeReplanDelay * 60) - 1;
const shortRetryGaps = [];
for (let index = 1; index < routeRequestFrames.length && routeRequestFrames[index] < 140; index += 1) {
  const gap = routeRequestFrames[index] - routeRequestFrames[index - 1];
  if (gap < retryCooldownFrames) shortRetryGaps.push({ frame: routeRequestFrames[index], gap });
}
assert.ok(shortRetryGaps.length <= 1
  && shortRetryGaps.every(({ frame, gap }) => frame >= CAT_PROTOTYPE.blockedRetargetDelay * 60 && gap > 1),
'Failed route planning must preserve its cooldown except for one explicit bounded retarget, never search every frame.');
assert.ok(routeRequestFrames.some(frame => frame > CAT_PROTOTYPE.blockedRetargetDelay * 60),
  'The blockage probe must exercise recovery beyond the retarget delay.');
const firstClearRouteRequest = routeRequestFrames.find(frame => frame >= 140);
assert.ok(firstClearRouteRequest <= 140 + Math.ceil(CAT_PROTOTYPE.routeReplanDelay * 60) + 1,
  'A route that becomes clear must be replanned on the next bounded retry.');
assert.equal(retryCat.surface, 'furniture', 'The cat must recover from a blocked furniture return.');
assert.equal(retryCat.mode, 'resting');
assert.equal(retryCat.activeFurnitureSpotIndex, retryFurnitureSpotIndex,
  'Blocked-route recovery may change access, but must not abandon the cat’s configured furniture home.');
assert.notEqual(retryCat.activeAccessIndex, retryAccessIndex,
  'A persistent blockage must cycle to the authored alternate access point.');
assertPointClose(retryCat,
  retryCat.furnitureRestSpots[retryCat.activeFurnitureSpotIndex].accessPoints[retryCat.activeAccessIndex],
  'Blocked-route recovery must finish at the selected authored furniture access.');
assertPointClose(catRenderPoint(retryCat),
  retryCat.furnitureRestSpots[retryCat.activeFurnitureSpotIndex].perch,
  'Blocked-route recovery must restore the original furniture perch.');

// Lucy must target-lock, reach, collect, carry and settle every configured cat,
// whether that cat begins on furniture or on the floor.
const lucyCats = placeCats(createCatSystem(catsConfig), []);
const lucyEncounter = createGirlsEncounter(GIRLS_SCENARIOS.cats);
const lucy = lucyEncounter.girls.find(girl => girl.id === 'lucy');
assert.ok(lucy, 'The focused cats scenario must include Lucy.');

for (const targetId of catsConfig.requiredCatIds) {
  const target = catById(lucyCats, targetId);
  const caller = { id: 'player', x: target.x, y: target.y, radius: 14 };
  assert.equal(canCallLucy(lucyEncounter, lucyCats, caller), true,
    `${target.label} must be callable before collection.`);
  assert.equal(beginLucyCall(lucyEncounter, lucyCats, caller), true);
  assert.equal(lucyEncounter.lucyCall.targetCatId, targetId,
    'The held call must lock the cat selected at key-down.');

  const decoy = lucyCats.cats.find(cat => cat.id !== targetId && cat.mode !== 'cuddling-in-room');
  const decoyPosition = decoy ? { x: decoy.x, y: decoy.y } : null;
  if (decoy) { decoy.x = caller.x; decoy.y = caller.y; }
  const approachRouteCalls = [];
  const approachEnvironment = actorEnvironment(lucyCats);
  updateGirls(lucyEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
    cats: lucyCats,
    player: caller,
    callHeld: true,
    solids: [],
    isWalkable: () => true,
    canActorStand: approachEnvironment.canStand,
    blockerAt: approachEnvironment.blockerAt,
    planRoute: (actor, destination, options = {}) => {
      approachRouteCalls.push({ destination: { ...destination }, options });
      return approachEnvironment.planRoute(actor, destination, options);
    },
  });
  if (decoy) Object.assign(decoy, decoyPosition);
  assert.equal(lucy.catTask?.targetCatId, targetId,
    'A nearer decoy during the hold must not retarget Lucy.');
  assert.equal(target.reservedByLucy, true);
  assert.ok(approachRouteCalls.length > 0, `Lucy must plan an approach to ${target.label}.`);

  const seenCatModes = new Set([target.mode]);
  const seenLucyModes = new Set([lucy.mode]);
  let carriedInLucyArms = false;
  const distantPlayer = { id: 'player', x: -1000, y: -1000, radius: 14 };
  for (let frame = 0; frame < 3600 && target.mode !== 'cuddling-in-room'; frame += 1) {
    const environment = actorEnvironment(lucyCats, [distantPlayer]);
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
    seenCatModes.add(target.mode);
    seenLucyModes.add(lucy.mode);
    if (target.mode === 'carried') {
      carriedInLucyArms ||= target.carriedBy === lucy.id && distance(target, lucy) <= 1.001;
      assert.ok(distance(target, lucy) + target.radius <= lucy.radius + 0.001,
        `${target.label} must stay inside Lucy's collision envelope while carried.`);
    }
  }
  for (const mode of ['waiting-lucy', 'being-collected', 'carried', 'cuddling-in-room']) {
    assert.ok(seenCatModes.has(mode), `${target.label} must pass through ${mode}; `
      + `Lucy=${lucy.mode} waiting=${lucy.waitingForRoute} blocker=${lucy.blockedById ?? 'none'} `
      + `at (${rounded(lucy.x)},${rounded(lucy.y)}), cat=${target.mode}.`);
  }
  for (const mode of ['going-to-cat', 'collecting-cat', 'carrying-cat']) {
    assert.ok(seenLucyModes.has(mode), `Lucy must pass through ${mode} while helping ${target.label}.`);
  }
  assert.equal(carriedInLucyArms, true, `${target.label} must remain attached to Lucy while carried.`);
  assert.equal(target.surface, 'furniture', `${target.label} must settle on Lucy's furniture.`);
  assert.equal(target.furnitureContext, 'cuddle');
  assertPointClose(target, target.cuddleFurnitureSpot.accessPoints[0],
    `${target.label} must settle at the configured clear daybed access.`);
  assertPointClose(catRenderPoint(target), target.cuddleFurnitureSpot.perch,
    `${target.label} must render at the configured daybed perch.`);
  assert.equal(lucy.mode, 'mischief', 'Lucy must resume the cats-scenario activity after settling a cat.');
  assert.equal(lucy.catTask, null);
  assert.equal(catNeedsLucy(lucyCats, targetId), false);
  assert.equal(canCallLucy(lucyEncounter, lucyCats, caller, targetId), false,
    'A settled cat must not be selected again.');
}

assert.equal(requiredCatsSettled(lucyCats), true, 'Lucy must settle all three required cats independently.');
assert.equal(lucyEncounter.complete, true, 'The deterministic cats encounter must complete after all three cats settle.');
assert.equal(new Set(lucyCats.cats.map(cat => pointKey(catRenderPoint(cat)))).size, 3,
  'The three settled cats need separate visible daybed perches rather than one overlapping destination.');

console.log(
  'Cats PASS: three distinct furniture-home characters, collision-safe anchors and access, majority furniture rest, ' +
  'exact return and bounded recovery, shared Broichan avoidance, deterministic reset, and Lucy collection for every cat.',
);
