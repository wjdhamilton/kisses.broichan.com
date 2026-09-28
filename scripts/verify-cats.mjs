import assert from 'node:assert/strict';
import {
  CAT_PROTOTYPE,
  activeCatFurnitureSpot,
  blockingCats,
  catById,
  catRenderPoint,
  createCatSystem,
  ensureCollisionSafeCatSpawns,
  floorCats,
  isCatBlocking,
  nearestCallableCat,
  repelPlayerFromCats,
  requiredCatsSettled,
  requiredCatsHandled,
  seededCatRandom,
  updateCats,
} from '../src/cat-system.js';
import {
  CAT_CHARACTERS,
  CAT_FURNITURE_ELIGIBLE_IDS,
  CAT_SCENARIOS,
  SHARED_CAT_FURNITURE_IDS,
  SHARED_CAT_FURNITURE_SPOTS,
  catsScenario,
  placeCatsScenario,
} from '../src/cats-scenario.js';
import { catVisualSignature, drawCat, drawCats } from '../src/cat-renderer.js';
import { catOccludingFurniture, furnitureVisualLayer } from '../src/cat-occlusion.js';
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
import { gameHarness } from './lib/game-harness.mjs';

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
const defaultGeometry = levelGeometry(DEFAULT_LEVEL_DATA);
const isAcceptedCatAccess = point => defaultGeometry.staticallyClear(
  { radius: CAT_PROTOTYPE.radius }, point,
);
const placementOptions = { isAccessClear: isAcceptedCatAccess };
const catsConfig = placeCatsScenario(rawCatsConfig, defaultFurniture, placementOptions);
const normalCatsConfig = placeCatsScenario(catsScenario('normal'), defaultFurniture, placementOptions);
const girlsCatsConfig = placeCatsScenario(catsScenario('girls'), defaultFurniture, placementOptions);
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
  'The normal game must start all three cats at their distinct initial furniture spots.');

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
  && cat.furnitureRestSpots.length === SHARED_CAT_FURNITURE_IDS.length),
  'Every cat needs multiple authored outing locations and the complete shared furniture pool.');
assert.ok(catsConfig.cats.every(cat => cat.restSeconds[0] > cat.floorSeconds[1]
  && cat.outingChance < 1),
  'Every profile must structurally favour furniture resting over floor outings.');
assert.equal(new Set(catsConfig.cats.map(cat => cat.initialFurnitureSpotId)).size, 3,
  'Each cat needs an individual initial furniture spot.');

const expectedSharedFurnitureIds = [
  'living-rug',
  'living-grey-sofa',
  'living-red-recliner',
  'living-green-loveseat',
  'living-black-recliner',
  'living-ottoman',
  'living-stove',
  'living-corner-storage',
  'living-floral-chair-a',
  'living-floral-chair-b',
  'living-nesting-table-large',
  'living-nesting-table-small',
  'broichan-bed',
  'reading-chair',
  'dining-chair-west-north',
  'dining-chair-west-middle',
  'dining-chair-west-south',
  'dining-chair-east-north',
  'dining-chair-east-middle',
  'dining-chair-east-south',
  'dining-chair-north',
  'dining-chair-south',
  'kitchen-stool-north-west',
  'kitchen-stool-north-middle',
  'kitchen-stool-north-east',
  'kitchen-stool-east-north',
  'kitchen-stool-east-south',
  'master-bed',
  'elizabeth-bunk',
  'julia-bunk',
  'lucy-daybed',
];
assert.deepEqual(SHARED_CAT_FURNITURE_IDS, expectedSharedFurnitureIds,
  'The shared pool must explicitly cover the allowed living-room set (excluding the media sideboard), '
  + 'library chair, dining chairs, kitchen stools, Broichan bed and all human beds.');
assert.deepEqual(SHARED_CAT_FURNITURE_SPOTS.map(spot => spot.furnitureId), expectedSharedFurnitureIds,
  'Every shared furniture ID needs one authored perch/access configuration.');
assert.deepEqual(CAT_FURNITURE_ELIGIBLE_IDS, [...expectedSharedFurnitureIds, 'living-media-sideboard'],
  'The editor may add the living-room sideboard, but it must remain unchecked by default.');
for (const [scenarioLabel, config] of [
  ['normal', normalCatsConfig],
  ['cats', catsConfig],
  ['girls', girlsCatsConfig],
]) {
  for (const cat of config.cats) {
    assert.deepEqual(cat.furnitureRestSpots.map(spot => spot.furnitureId), expectedSharedFurnitureIds,
      `${cat.label} must receive the same complete shared pool in the ${scenarioLabel} scenario.`);
  }
}
const editedPreferenceIds = ['living-grey-sofa', 'living-media-sideboard'];
for (const scenarioLabel of ['normal', 'cats', 'girls']) {
  const editedConfig = placeCatsScenario(catsScenario(scenarioLabel), defaultFurniture, {
    ...placementOptions, preferredFurnitureIds: editedPreferenceIds,
  });
  for (const cat of editedConfig.cats) {
    assert.deepEqual(cat.furnitureRestSpots.map(spot => spot.furnitureId), editedPreferenceIds,
      `${cat.label} must use the editor-selected shared pool in the ${scenarioLabel} scenario.`);
  }
}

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
    clip(rule) { operations.push({ type: 'clip', rule }); },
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
const chairCat = createCatSystem(normalCatsConfig).cats.find(cat => cat.id === CAT_CHARACTERS.momo.id);
const chairOccluders = catOccludingFurniture(chairCat, defaultFurniture).map(item => item.id);
assert.ok(chairOccluders.includes('dining-table'),
  'The table must hide the part of Momo resting on the dining chair beneath it.');
assert.ok(!chairOccluders.includes('dining-chair-west-south'),
  'The chair supporting Momo must not hide its own cat.');
assert.ok(furnitureVisualLayer(defaultFurnitureById.get('dining-table'))
  > furnitureVisualLayer(defaultFurnitureById.get('dining-chair-west-south')));
const chairDraw = drawingContext();
drawCats(chairDraw, { system: { cats: [chairCat] }, furnitureItems: defaultFurniture });
assert.ok(chairDraw.operations.some(operation => operation.type === 'clip' && operation.rule === 'evenodd'),
  'The renderer must actually clip a dining-chair cat behind the higher tabletop.');
chairCat.surface = 'carried';
assert.deepEqual(catOccludingFurniture(chairCat, defaultFurniture), [],
  'Furniture must not mask a cat while Lucy carries it.');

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
      if (furniture.collides !== false) {
        assert.equal(containsFurniturePoint(furniture, access), false,
          `${cat.label}'s ${spot.id} access ${index + 1} must be beside solid furniture.`);
      } else if (spot.furnitureId === 'living-rug') {
        assert.equal(containsFurniturePoint(furniture, access), true,
          `${cat.label}'s rug access may sit on the walkable rug beside the visible cat.`);
      }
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
const transformedGeometry = levelGeometry(transformedLevel);
const transformedConfig = placeCatsScenario(rawCatsConfig, transformedFurniture, {
  isAccessClear: point => transformedGeometry.staticallyClear(
    { radius: CAT_PROTOTYPE.radius }, point,
  ),
});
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
  'Transformed Columbo sofa access', transformedGeometry);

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
  const allActors = () => [...fixedActors, ...floorCats(system)];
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

// A floor encounter must choose a nearer reachable member of the shared pool,
// even when the furniture used before the outing remains reachable. Returning
// to the exact furniture left behind would silently reintroduce the old rule.
const returnSource = normalCatsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const returnProbeSystem = createCatSystem({
  id: 'shared-pool-return-probe',
  deterministic: true,
  seed: 72,
  cats: [{ ...returnSource, initialSurface: 'floor', initialMode: 'resting', initialTimer: 0 }],
});
const returnProbe = returnProbeSystem.cats[0];
const returnProbeEnvironment = actorEnvironment(returnProbeSystem);
const reachableReturnCandidates = returnProbe.furnitureRestSpots
  .filter(spot => !spot.groundLevel)
  .flatMap(spot => spot.accessPoints.map((access, accessIndex) => ({
    spot, access, accessIndex,
    distance: distance(returnProbe, access),
    route: returnProbeEnvironment.planRoute(returnProbe, access),
  })))
  .filter(candidate => candidate.route !== null)
  .sort((left, right) => left.distance - right.distance
    || left.spot.id.localeCompare(right.spot.id)
    || left.accessIndex - right.accessIndex);
assert.ok(reachableReturnCandidates.length > 2,
  'The accepted layout must provide several reachable choices from Columbo’s floor start.');
const nearestReturnCandidate = reachableReturnCandidates[0];
const previousReturnCandidate = [...reachableReturnCandidates].reverse()
  .find(candidate => candidate.spot.id !== nearestReturnCandidate.spot.id);
assert.ok(previousReturnCandidate,
  'The return probe needs a distinct, still-reachable previous furniture spot.');
assert.ok(nearestReturnCandidate.distance < previousReturnCandidate.distance,
  'The replacement furniture must be genuinely nearer than the previous furniture.');

const returnSystem = createCatSystem({
  id: 'shared-pool-return',
  deterministic: true,
  seed: 72,
  cats: [{
    ...returnSource,
    initialSurface: 'floor',
    initialFurnitureSpotId: previousReturnCandidate.spot.id,
    initialMode: 'resting',
    initialTimer: 0,
  }],
});
const returningCat = returnSystem.cats[0];
assert.equal(isCatBlocking(returningCat), false, 'A cat encountered on the floor must flee rather than block Broichan.');
assert.deepEqual(floorCats(returnSystem).map(cat => cat.id), [returningCat.id],
  'The floor cat must still participate in other actors’ physical avoidance.');
assert.deepEqual(blockingCats(returnSystem), [],
  'Floor cats must not enter Broichan’s furniture-guard set.');
const previousReturnSpot = returningCat.furnitureRestSpots[returningCat.activeFurnitureSpotIndex];
assert.equal(previousReturnSpot.id, previousReturnCandidate.spot.id,
  'The probe must remember the deliberately distant previous furniture.');
const encounterPlayer = {
  id: 'player', x: returningCat.x, y: returningCat.y,
  radius: defaultGeometry.layers.collisionGeometry.playerRadius,
};
const returnEnvironment = actorEnvironment(returnSystem);
assert.notEqual(returnEnvironment.planRoute(returningCat, previousReturnCandidate.access), null,
  'The previous furniture must remain reachable; replacement must not be caused by route failure.');
let returnNotices = 0;
updateCats(returnSystem, 1 / 60, {
  player: encounterPlayer,
  socialTargets: [],
  canStand: returnEnvironment.canStand,
  blockerAt: returnEnvironment.blockerAt,
  planRoute: returnEnvironment.planRoute,
  onFurnitureRetreat: (cat, spot) => {
    assert.equal(cat.id, returningCat.id);
    assert.equal(spot.id, nearestReturnCandidate.spot.id);
    returnNotices += 1;
  },
});
assert.equal(returningCat.mode, 'returning-to-furniture',
  'Broichan approaching a floor cat must immediately start its furniture return.');
assert.equal(returningCat.routeTarget.kind, 'furniture-return');
assert.equal(returningCat.routeTarget.furnitureSpotId, nearestReturnCandidate.spot.id,
  'The floor cat must select the nearer reachable furniture rather than its previous furniture.');
assert.equal(returningCat.routeTarget.accessIndex, nearestReturnCandidate.accessIndex);
assertPointClose(returningCat.routeTarget, nearestReturnCandidate.access,
  'The return route must target the nearest reachable collision-safe access.');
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
assert.equal(returningCat.furnitureContext, 'rest');
assert.equal(returningCat.mode, 'resting');
assert.equal(activeCatFurnitureSpot(returningCat).id, nearestReturnCandidate.spot.id);
assertPointClose(returningCat, nearestReturnCandidate.access,
  'The returned cat must retain the selected clear furniture access.');
assertPointClose(catRenderPoint(returningCat), nearestReturnCandidate.spot.perch,
  'The returned cat must render on the selected furniture perch.');
assert.equal(isCatBlocking(returningCat), true,
  'Only once perched does the cat guard its furniture from Broichan.');
assert.deepEqual(blockingCats(returnSystem).map(cat => cat.id), [returningCat.id]);
assert.deepEqual(floorCats(returnSystem), [],
  'A returned furniture cat must leave the floor collision set.');

// The rug remains in the shared resting pool but has no raised perch. A cat
// resting there is a floor actor and must flee to real furniture on approach.
const rugSource = normalCatsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const rugSystem = placeCats(createCatSystem({
  id: 'rug-ground-level-probe', deterministic: true, seed: 72,
  cats: [{ ...rugSource, initialFurnitureSpotId: 'cat-rest-living-rug',
    initialSurface: 'furniture', initialMode: 'resting', initialTimer: 20 }],
}), []);
const rugCat = rugSystem.cats[0];
assert.equal(activeCatFurnitureSpot(rugCat).groundLevel, true,
  'The applied rug resting spot must be marked as ground level.');
assert.equal(isCatBlocking(rugCat), false, 'A cat on the rug must not block Broichan.');
assert.deepEqual(floorCats(rugSystem).map(cat => cat.id), [rugCat.id],
  'Other actors must avoid a cat resting on the rug as a floor actor.');
const rugPlayer = { id: 'player', x: rugCat.x, y: rugCat.y,
  radius: defaultGeometry.layers.collisionGeometry.playerRadius,
  velocity: { x: 0, y: 0 } };
assert.equal(repelPlayerFromCats(rugSystem, rugPlayer).pushed, false,
  'Approaching a rug cat must not trigger perched-cat wary avoidance.');
const rugEnvironment = actorEnvironment(rugSystem);
let rugRetreatNotices = 0;
const rugContext = {
  player: rugPlayer, socialTargets: [],
  canStand: rugEnvironment.canStand,
  blockerAt: rugEnvironment.blockerAt,
  planRoute: rugEnvironment.planRoute,
  onFurnitureRetreat: (_cat, spot) => {
    assert.equal(spot.groundLevel, false, 'A startled rug cat must target raised furniture.');
    rugRetreatNotices += 1;
  },
};
updateCats(rugSystem, 1 / 60, rugContext);
assert.equal(rugCat.mode, 'returning-to-furniture',
  'Broichan approaching a rug cat must start a furniture retreat.');
assert.notEqual(rugCat.routeTarget?.furnitureId, 'living-rug');
for (let frame = 0; frame < 900 && !isCatBlocking(rugCat); frame += 1) {
  updateCats(rugSystem, 1 / 60, rugContext);
  if (rugCat.surface === 'floor') assertStaticClear(rugCat, rugCat, `Rug retreat frame ${frame}`);
}
assert.equal(rugRetreatNotices, 1);
assert.equal(isCatBlocking(rugCat), true,
  'The rug cat must only guard Broichan after reaching raised furniture.');
assert.deepEqual(floorCats(rugSystem), [],
  'The rug cat must leave the floor actor set once perched.');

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
    const grounded = floorCats(system);
    for (let first = 0; first < grounded.length; first += 1) {
      for (let second = first + 1; second < grounded.length; second += 1) {
        assert.ok(distance(grounded[first], grounded[second])
          >= grounded[first].radius + grounded[second].radius - 0.001,
        `${grounded[first].label} and ${grounded[second].label} must not overlap on the floor.`);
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

assert.equal(isCatBlocking({ surface: 'floor', mode: 'resting' }), false,
  'An ordinary floor cat must not block Broichan.');
assert.equal(isCatBlocking({ surface: 'floor', mode: 'returning-to-furniture' }), false,
  'A cat heading to furniture must not block Broichan en route.');
assert.equal(isCatBlocking({ surface: 'furniture', mode: 'resting' }), true,
  'A furniture cat blocks Broichan through his wary avoidance.');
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
assert.ok(pushDistances.every(value => value >= CAT_PROTOTYPE.guardRadius + CAT_PROTOTYPE.guardPadding
  && value <= CAT_PROTOTYPE.lucyCallRange),
'Every perched cat must enforce the same safe guard band while remaining close enough to call Lucy.');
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
assert.deepEqual(sharedCallRuleTargets, new Set(expectedIds.filter(id => id !== CAT_CHARACTERS.momo.id)),
  'The merged dining chairs leave Momo only one safe outer access; the other cats still exercise alternate perch/access proximity.');
const momoStart = activeCatFurnitureSpot(placeCats(createCatSystem(normalCatsConfig), [])
  .cats.find(cat => cat.id === CAT_CHARACTERS.momo.id));
assert.equal(momoStart.accessPoints.length, 1,
  'The tabletop overlap must remove the three unsafe dining-chair approaches instead of routing Momo through it.');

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
assert.equal(blockedOutingCat.furnitureContext, 'rest');
assert.equal(blockedOutingCat.mode, 'resting');
assert.equal(activeCatFurnitureSpot(blockedOutingCat).id, originalOutingSpot.id,
  'A failed outing must keep the same active furniture resting spot.');
assertPointClose(blockedOutingCat, originalOutingPosition,
  'A failed outing must keep the same clear furniture interaction point.');
assertPointClose(catRenderPoint(blockedOutingCat), originalOutingPerch,
  'A failed outing must keep the cat visibly on the same perch.');
assert.equal(isCatBlocking(blockedOutingCat), true,
  'A failed outing must leave the cat guarding its furniture.');
assert.equal(floorCats(blockedOutingSystem).length, 0);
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
    assert.equal(isCatBlocking(blockedOutingCat), true);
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

// A cat already resting on furniture claims that furniture, and a cat already
// returning claims its target. A third cat must skip both complete pieces of
// furniture rather than merely trying another access on either one.
const claimsSystem = createCatSystem(normalCatsConfig);
const claimsCat = catById(claimsSystem, CAT_CHARACTERS.columbo.id);
claimsCat.x = returnSource.spawn.x;
claimsCat.y = returnSource.spawn.y;
claimsCat.surface = 'floor';
claimsCat.furnitureContext = null;
claimsCat.mode = 'resting';
claimsCat.activityTimer = 0;
const rankedClaimCandidates = claimsCat.furnitureRestSpots
  .flatMap((spot, furnitureSpotIndex) => spot.accessPoints.map((point, accessIndex) => ({
    ...point, spot, furnitureSpotIndex, accessIndex, distance: distance(claimsCat, point),
  })))
  .sort((left, right) => left.distance - right.distance
    || left.spot.id.localeCompare(right.spot.id)
    || left.accessIndex - right.accessIndex);
const rankedClaimFurniture = [];
for (const candidate of rankedClaimCandidates) {
  if (!rankedClaimFurniture.some(value => value.spot.furnitureId === candidate.spot.furnitureId)) {
    rankedClaimFurniture.push(candidate);
  }
}
assert.ok(rankedClaimFurniture.length >= 3, 'The claim probe needs three distinct nearby choices.');
const occupiedChoice = rankedClaimFurniture[0];
const reservedChoice = rankedClaimFurniture[1];
const expectedFreeChoice = rankedClaimCandidates.find(candidate =>
  candidate.spot.furnitureId !== occupiedChoice.spot.furnitureId
    && candidate.spot.furnitureId !== reservedChoice.spot.furnitureId);
const occupiedCat = catById(claimsSystem, CAT_CHARACTERS.dusky.id);
occupiedCat.activeFurnitureSpotIndex = occupiedChoice.furnitureSpotIndex;
occupiedCat.activeAccessIndex = occupiedChoice.accessIndex;
occupiedCat.x = occupiedChoice.x;
occupiedCat.y = occupiedChoice.y;
occupiedCat.surface = 'furniture';
occupiedCat.furnitureContext = 'rest';
occupiedCat.mode = 'resting';
occupiedCat.callAttention = true;
const reservedCat = catById(claimsSystem, CAT_CHARACTERS.momo.id);
reservedCat.surface = 'floor';
reservedCat.furnitureContext = null;
reservedCat.mode = 'returning-to-furniture';
reservedCat.routeTarget = {
  ...reservedChoice,
  kind: 'furniture-return',
  furnitureSpotId: reservedChoice.spot.id,
  furnitureId: reservedChoice.spot.furnitureId,
};
reservedCat.callAttention = true;
const claimRouteRequests = [];
const claimsStart = { x: claimsCat.x, y: claimsCat.y };
updateCats(claimsSystem, 1 / 60, {
  canStand: () => true,
  blockerAt: () => null,
  planRoute: (_cat, target) => {
    claimRouteRequests.push({ ...target });
    return [{ ...target }];
  },
});
assertPointClose(claimsCat, claimsStart,
  'Selecting free furniture must install a route without teleporting the cat.');
assert.equal(claimsCat.routeTarget.furnitureId, expectedFreeChoice.spot.furnitureId,
  'The nearest unclaimed furniture must be selected.');
assert.ok(claimRouteRequests.every(target => target.furnitureId !== occupiedChoice.spot.furnitureId),
  'Route planning must skip every access on furniture occupied by another cat.');
assert.ok(claimRouteRequests.every(target => target.furnitureId !== reservedChoice.spot.furnitureId),
  'Route planning must skip every access on furniture targeted by another returning cat.');

// If the selected route becomes blocked, the cat must make a bounded retry,
// consider other accesses and furniture, and complete without a positional
// teleport or a permanent wait.
const retrySource = catsConfig.cats.find(cat => cat.id === CAT_CHARACTERS.columbo.id);
const accessFallbackSystem = createCatSystem({
  id: 'blocked-furniture-access',
  deterministic: true,
  seed: 90,
  cats: [{
    ...retrySource,
    id: 'access-retry-cat',
    label: 'Access Retry Cat',
    initialSurface: 'floor',
    initialMode: 'resting',
    initialTimer: 0,
  }],
});
const accessFallbackCat = accessFallbackSystem.cats[0];
let rejectedAccess = null;
const accessFallbackRequests = [];
updateCats(accessFallbackSystem, 1 / 60, {
  canStand: () => true,
  blockerAt: () => null,
  planRoute: (_cat, target) => {
    accessFallbackRequests.push({ ...target });
    if (!rejectedAccess) {
      rejectedAccess = { ...target };
      return null;
    }
    return target.furnitureId === rejectedAccess.furnitureId
      && target.accessIndex !== rejectedAccess.accessIndex ? [{ ...target }] : null;
  },
});
assert.ok(rejectedAccess, 'The access fallback probe must reject an initial furniture access.');
assert.equal(accessFallbackCat.routeTarget?.furnitureId, rejectedAccess.furnitureId,
  'If another access on the same preferred furniture is reachable, the cat may retain that furniture.');
assert.notEqual(accessFallbackCat.routeTarget?.accessIndex, rejectedAccess.accessIndex,
  'A blocked access must not prevent trying another authored access on the same furniture.');
assert.ok(accessFallbackRequests.length >= 2,
  'The access fallback must perform a real second route-planning attempt.');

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
let retryFrame = 0;
let initiallySelectedFurnitureId = null;
const routeRequests = [];
const requestedFurniture = new Set();
let previousRetryPoint = { x: retryCat.x, y: retryCat.y };
for (; retryFrame < 900 && retryCat.surface !== 'furniture'; retryFrame += 1) {
  updateCats(retrySystem, 1 / 60, {
    canStand: () => retryCat.routeTarget?.furnitureId !== initiallySelectedFurnitureId,
    blockerAt: () => null,
    planRoute: (_cat, target) => {
      routeRequests.push({ frame: retryFrame, target: { ...target } });
      requestedFurniture.add(target.furnitureId);
      if (target.furnitureId === initiallySelectedFurnitureId) {
        return null;
      }
      return [{ ...target }];
    },
  });
  if (!initiallySelectedFurnitureId && retryCat.routeTarget) {
    initiallySelectedFurnitureId = retryCat.routeTarget.furnitureId;
  }
  const movement = distance(previousRetryPoint, retryCat);
  assert.ok(movement <= retryCat.speed / 60 + 0.001,
    `Blocked-route recovery must not teleport the cat at frame ${retryFrame}; moved ${movement}.`);
  previousRetryPoint = { x: retryCat.x, y: retryCat.y };
}
assert.ok(initiallySelectedFurnitureId, 'The blocked-return probe must first select furniture.');
assert.ok(retryFrame >= Math.floor(CAT_PROTOTYPE.blockedRetargetDelay * 60),
  'The probe must exercise a persistent blockage through the bounded retarget delay.');
const preRetargetRequestFrames = [...new Set(routeRequests
  .filter(request => request.frame < Math.floor(CAT_PROTOTYPE.blockedRetargetDelay * 60))
  .map(request => request.frame))];
for (let index = 1; index < preRetargetRequestFrames.length; index += 1) {
  assert.ok(preRetargetRequestFrames[index] - preRetargetRequestFrames[index - 1]
    >= Math.floor(CAT_PROTOTYPE.routeReplanDelay * 60) - 1,
    'A blocked route must respect the replan cooldown rather than retrying every frame.');
}
assert.ok(routeRequests.some(request => request.frame
  >= Math.floor(CAT_PROTOTYPE.blockedRetargetDelay * 60)
    && request.target.furnitureId !== initiallySelectedFurnitureId),
  'The bounded retarget must actually request another furniture choice.');
assert.ok(requestedFurniture.size >= 2,
  'Blocked recovery must consider another member of the shared furniture pool.');
assert.equal(retryCat.surface, 'furniture', 'The cat must recover from a blocked furniture return.');
assert.equal(retryCat.mode, 'resting');
assert.notEqual(activeCatFurnitureSpot(retryCat).furnitureId, initiallySelectedFurnitureId,
  'A fully blocked furniture choice must be abandoned for another reachable preference.');
assertStaticClear(retryCat, retryCat, 'Recovered furniture access');
assertPointClose(retryCat,
  activeCatFurnitureSpot(retryCat).accessPoints[retryCat.activeAccessIndex],
  'Blocked-route recovery must finish at the selected collision-safe furniture access.');
assertPointClose(catRenderPoint(retryCat), activeCatFurnitureSpot(retryCat).perch,
  'Blocked-route recovery must render at the newly selected furniture perch.');

// Lucy must target-lock, reach, collect, carry and settle every configured cat,
// whether that cat begins on furniture or on the floor.
const lucyCats = placeCats(createCatSystem(catsConfig), []);
const lucyEncounter = createGirlsEncounter(GIRLS_SCENARIOS.cats);
const lucy = lucyEncounter.girls.find(girl => girl.id === 'lucy');
assert.ok(lucy, 'The focused cats scenario must include Lucy.');

for (const [index, targetId] of catsConfig.requiredCatIds.entries()) {
  const target = catById(lucyCats, targetId);
  const caller = { id: 'player', x: target.x, y: target.y, radius: 14 };
  if (index > 0) {
    assert.equal(beginLucyCall(lucyEncounter, lucyCats, caller), true);
    assert.equal(lucyEncounter.lucyCall.kind, 'release',
      'Lucy must release her current cat before accepting another.');
    const heldId = catsConfig.requiredCatIds[index - 1];
    const releaseEnvironment = actorEnvironment(lucyCats);
    updateGirls(lucyEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
      cats: lucyCats, player: caller, callHeld: true, solids: [], isWalkable: () => true,
      canActorStand: releaseEnvironment.canStand, blockerAt: releaseEnvironment.blockerAt,
      planRoute: releaseEnvironment.planRoute,
    });
    assert.equal(catById(lucyCats, heldId).cuddledByLucy, false,
      'The previous cat must be collision-safely freed by the completed call.');
    assert.equal(lucyCats.cats.filter(cat => cat.cuddledByLucy || cat.carriedBy === 'lucy').length, 0);
  }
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

assert.equal(requiredCatsHandled(lucyCats), true, 'Lucy must help all three required cats, one at a time.');
assert.equal(requiredCatsSettled(lucyCats), false, 'She cannot cuddle three cats at once.');
assert.equal(lucyEncounter.complete, true, 'The deterministic cats encounter must complete after all three cats are helped.');
assert.equal(lucyCats.cats.filter(cat => cat.cuddledByLucy).length, 1,
  'Only the most recent cat may still be cuddling with Lucy.');

// Exercise the actual player path, not just the cat state machine. In the
// focused setup Columbo starts on the floor near Broichan; a diagonal approach
// should make him dart to furniture without halting or intersecting the dog.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=cats');
  const trace = game.json(`(() => {
    const cat=state.cats.cats.find(candidate=>candidate.surface==='floor');
    const start={x:state.player.x,y:state.player.y};
    const floorDoesNotBlock=canStandAt(cat.x,cat.y,state.player.radius)
      && !blockingCats(state.cats).includes(cat) && floorCats(state.cats).includes(cat);
    beginMovementPress('a');beginMovementPress('s');
    let nearest=Infinity,retreatSeen=false,unsafe=false,frames=0;
    for(;frames<${fps * 2}&&cat.surface==='floor';frames++){
      update(1/${fps});
      retreatSeen ||= cat.fleeingFromPlayer;
      nearest=Math.min(nearest,Math.hypot(state.player.x-cat.x,state.player.y-cat.y));
      unsafe ||= hitsSolid(cat.x,cat.y,cat.radius)
        || !hasFloorAt(cat.x,cat.y,Math.min(cat.radius,layers.collisionGeometry.playerRadius));
    }
    endMovementPress('a',false);endMovementPress('s',false);
    return {floorDoesNotBlock,retreatSeen,unsafe,nearest,contact:state.player.radius+cat.radius,
      playerTravel:Math.hypot(state.player.x-start.x,state.player.y-start.y),
      surface:cat.surface,perchedBlocks:blockingCats(state.cats).includes(cat),status:state.status};
  })()`);
  assert.equal(trace.floorDoesNotBlock, true, `${fps} fps: a floor cat must not stop Broichan's movement.`);
  assert.equal(trace.retreatSeen, true, `${fps} fps: approach must trigger a flight response.`);
  assert.equal(trace.unsafe, false, `${fps} fps: the dart must keep the full cat radius clear of geometry.`);
  assert.ok(trace.nearest >= trace.contact - 0.001,
    `${fps} fps: Broichan and the fleeing cat must remain separate: ${JSON.stringify(trace)}`);
  assert.ok(trace.playerTravel > 20, `${fps} fps: Broichan must keep moving instead of being blocked.`);
  assert.equal(trace.surface, 'furniture', `${fps} fps: the cat must reach a furniture perch.`);
  assert.equal(trace.perchedBlocks, true, `${fps} fps: the perched cat must then guard the furniture.`);
  assert.equal(trace.status, 'playing');
}

const rugGame = await gameHarness('?scenario=cats');
const rugGameTrace = rugGame.json(`(() => {
  const cat=state.cats.cats.find(candidate=>candidate.id==='ginger-cat');
  for(const other of state.cats.cats.filter(candidate=>candidate!==cat)){
    other.surface='carried';other.mode='carried';
  }
  const index=cat.furnitureRestSpots.findIndex(spot=>spot.furnitureId==='living-rug');
  const spot=cat.furnitureRestSpots[index];
  cat.surface='furniture';cat.mode='resting';cat.activeFurnitureSpotIndex=index;
  cat.x=spot.accessPoints[0].x;cat.y=spot.accessPoints[0].y;
  cat.activityTimer=20;cat.fleeingFromPlayer=false;
  state.player.x=cat.x;state.player.y=cat.y;
  state.player.velocity={x:0,y:0};
  const groundLevel=spot.groundLevel;
  const before={blocked:blockingCats(state.cats).includes(cat),
    grounded:floorCats(state.cats).includes(cat), intrusions:state.cats.catIntrusions};
  update(1/60);
  return {groundLevel,before,mode:cat.mode,fleeing:cat.fleeingFromPlayer,
    target:cat.routeTarget?.furnitureId,intrusions:state.cats.catIntrusions,
    blocked:blockingCats(state.cats).includes(cat),status:state.status};
})()`);
assert.equal(rugGameTrace.groundLevel, true);
assert.deepEqual(rugGameTrace.before, { blocked: false, grounded: true, intrusions: 0 });
assert.equal(rugGameTrace.mode, 'returning-to-furniture');
assert.equal(rugGameTrace.fleeing, true);
assert.notEqual(rugGameTrace.target, 'living-rug');
assert.equal(rugGameTrace.intrusions, 0,
  'Ordinary game update must not count a rug cat as a perched-cat intrusion.');
assert.equal(rugGameTrace.blocked, false);
assert.equal(rugGameTrace.status, 'playing');

console.log(
  'Cats PASS: three distinct shared-pool characters, collision-safe anchors and access, majority furniture rest, ' +
  'nearest suitable return, ground-level rug flight, claims and bounded recovery, shared Broichan avoidance, deterministic reset, and Lucy collection for every cat.',
);
