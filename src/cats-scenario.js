import { planPoint } from './house-plan.js?v=125-character-fart';
import { furnitureLocalPoint, furnitureLocalVector } from './furniture-placements.js?v=115-character-fart';

const p = planPoint;
const point = (x, y, kind = 'preferred') => Object.freeze({ ...p(x, y), kind });
const clonePoints = points => points.map(value => ({ ...value }));
const localPoint = (u, v, offsetX = 0, offsetY = 0) => Object.freeze({ u, v, offsetX, offsetY });
const furnitureRestSpot = (id, furnitureId, label, perch, accesses, facing = { x: 1, y: 0 }) => Object.freeze({
  id, furnitureId, label, perch, accesses: Object.freeze(accesses), facing: Object.freeze(facing),
});

const northAccess = localPoint(0.5, 0, 0, -18);
const eastAccess = localPoint(1, 0.5, 18, 0);
const southAccess = localPoint(0.5, 1, 0, 18);
const westAccess = localPoint(0, 0.5, -18, 0);
const allSideAccesses = Object.freeze([northAccess, eastAccess, southAccess, westAccess]);

// All three cats share this literal preference pool. Keeping stable furniture
// IDs here avoids silently changing their tastes when room bounds or furniture
// kinds are adjusted later.
export const SHARED_CAT_FURNITURE_IDS = Object.freeze([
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
]);

// The sideboard is intentionally available for editing but is not part of the
// cats' repository-default tastes. Other fixtures are not plausible perches.
export const CAT_FURNITURE_ELIGIBLE_IDS = Object.freeze([
  ...SHARED_CAT_FURNITURE_IDS,
  'living-media-sideboard',
]);

const CAT_FURNITURE_ANCHORS = Object.freeze({
  'living-rug': Object.freeze({
    perch: localPoint(0.5, 0.5),
    // The rug is walkable, so its approach belongs beside the resting cat,
    // not at the far edge of the whole rug.
    accesses: Object.freeze([localPoint(0.5, 0.5)]),
  }),
  'living-grey-sofa': Object.freeze({
    perch: localPoint(0.1, 0.78),
    accesses: Object.freeze([localPoint(0, 0.78, -14, 0), localPoint(0.1, 1, 0, 18)]),
    facing: Object.freeze({ x: 0, y: 1 }),
  }),
  'living-red-recliner': Object.freeze({
    perch: localPoint(0.2, 0.5),
    accesses: Object.freeze([westAccess, northAccess, southAccess, eastAccess]),
  }),
  'living-green-loveseat': Object.freeze({
    perch: localPoint(0.5, 0.5),
    accesses: Object.freeze([northAccess, eastAccess]),
  }),
  'living-black-recliner': Object.freeze({
    perch: localPoint(0.5, 0.5),
    accesses: Object.freeze([
      localPoint(0.25, 0, 0, -18), eastAccess, southAccess, westAccess,
      localPoint(0, 0, -10, -18),
    ]),
  }),
  'living-floral-chair-a': Object.freeze({
    perch: localPoint(0.5, 0.2),
    accesses: Object.freeze([northAccess, eastAccess, southAccess, westAccess]),
    facing: Object.freeze({ x: 0, y: 1 }),
  }),
  'living-floral-chair-b': Object.freeze({
    perch: localPoint(0.5, 0.7),
    accesses: Object.freeze([southAccess, northAccess, eastAccess, westAccess]),
  }),
  'reading-chair': Object.freeze({
    perch: localPoint(0.5, 0.2),
    accesses: Object.freeze([northAccess, eastAccess, southAccess, westAccess]),
    facing: Object.freeze({ x: 0, y: 1 }),
  }),
  'dining-chair-west-south': Object.freeze({
    perch: localPoint(0.5, 0.3),
    accesses: Object.freeze([northAccess, localPoint(0.5, 1, 0, 18), westAccess, eastAccess]),
  }),
  'dining-chair-south': Object.freeze({
    perch: localPoint(0.5, 0.5),
    accesses: Object.freeze([eastAccess, westAccess, southAccess, northAccess]),
  }),
  'kitchen-stool-east-south': Object.freeze({
    perch: localPoint(0.5, 0.5),
    accesses: Object.freeze([eastAccess, northAccess, southAccess, westAccess]),
  }),
  'master-bed': Object.freeze({
    perch: localPoint(0.5, 0.2),
    accesses: Object.freeze([northAccess]),
  }),
  'elizabeth-bunk': Object.freeze({
    perch: localPoint(0.5, 0.25),
    accesses: Object.freeze([northAccess]),
  }),
  'julia-bunk': Object.freeze({
    perch: localPoint(0.5, 0.75),
    accesses: Object.freeze([southAccess]),
  }),
  'lucy-daybed': Object.freeze({
    perch: localPoint(0.5, 0.25),
    accesses: Object.freeze([northAccess]),
  }),
});

export function catFurnitureRestSpots(furnitureIds = SHARED_CAT_FURNITURE_IDS) {
  const eligible = new Set(CAT_FURNITURE_ELIGIBLE_IDS);
  if (!Array.isArray(furnitureIds) || !furnitureIds.length
      || new Set(furnitureIds).size !== furnitureIds.length
      || furnitureIds.some(id => !eligible.has(id))) {
    throw new Error('Cat furniture preferences contain an ineligible item.');
  }
  return Object.freeze(furnitureIds.map(furnitureId => {
  const anchor = CAT_FURNITURE_ANCHORS[furnitureId] ?? {};
  return furnitureRestSpot(
    `cat-rest-${furnitureId}`,
    furnitureId,
    null,
    anchor.perch ?? localPoint(0.5, 0.5),
    anchor.accesses ?? allSideAccesses,
    anchor.facing ?? { x: 1, y: 0 },
  );
  }));
}

export const SHARED_CAT_FURNITURE_SPOTS = catFurnitureRestSpots();

// Working identities retain the real cats' coats. Stable names/IDs and
// behaviour distinguish Dusky and Columbo, who are both entirely black.
export const CAT_CHARACTERS = Object.freeze({
  dusky: Object.freeze({
    id: 'reading-room-cat',
    label: 'Dusky',
    temperament: 'watchful',
    reactionStyle: 'glare',
    reactionText: 'Hiss!',
    coat: '#171b20',
    secondaryCoat: '#171b20',
    marking: '#171b20',
    markingStyle: 'solid',
    speed: 54,
    restSeconds: Object.freeze([18, 28]),
    floorSeconds: Object.freeze([1.4, 2.2]),
    outingChance: 0.24,
    locationPattern: 'cycle',
    sociality: 0.2,
  }),
  columbo: Object.freeze({
    id: 'ginger-cat',
    label: 'Columbo',
    temperament: 'sociable',
    reactionStyle: 'greet',
    reactionText: 'Mrrp?',
    coat: '#171b20',
    secondaryCoat: '#171b20',
    marking: '#171b20',
    markingStyle: 'solid',
    speed: 66,
    restSeconds: Object.freeze([10, 16]),
    floorSeconds: Object.freeze([2.8, 4.6]),
    outingChance: 0.56,
    locationPattern: 'random',
    sociality: 0.85,
  }),
  momo: Object.freeze({
    id: 'tuxedo-cat',
    label: 'Momo',
    temperament: 'restless',
    reactionStyle: 'startle',
    reactionText: 'Mrow!',
    coat: '#252a31',
    secondaryCoat: '#f1eee7',
    marking: '#ffffff',
    markingStyle: 'tuxedo',
    speed: 76,
    restSeconds: Object.freeze([7, 12]),
    floorSeconds: Object.freeze([1.2, 2.4]),
    outingChance: 0.68,
    locationPattern: 'ping-pong',
    sociality: 0.4,
  }),
});

const duskyReadingRoute = Object.freeze([
  p(242, 847), p(202, 847), p(202, 920), p(202, 960), p(190, 1010), p(190, 1100), p(345, 1120), p(368, 1120),
]);
const duskyPlayRoute = Object.freeze([p(345, 1120), p(368, 1120)]);
const duskyRoomRoute = Object.freeze([
  p(345, 1120), p(190, 1100), p(190, 1010), p(202, 960), p(202, 920), p(202, 847), p(242, 847), p(250, 890),
]);

function configure(identity, overrides) {
  return Object.freeze({
    ...identity,
    ...overrides,
    spawn: Object.freeze({ ...overrides.spawn }),
    preferredLocations: Object.freeze((overrides.preferredLocations ?? []).map(value => Object.freeze({ ...value }))),
    furnitureRestSpots: Object.freeze((overrides.furnitureRestSpots ?? []).map(value => Object.freeze({
      ...value,
      perch: Object.freeze({ ...value.perch }),
      accesses: Object.freeze(value.accesses.map(access => Object.freeze({ ...access }))),
      facing: Object.freeze({ ...value.facing }),
    }))),
    spawnFallbacks: Object.freeze((overrides.spawnFallbacks ?? []).map(value => Object.freeze({ ...value }))),
    cuddleSpot: Object.freeze({ ...overrides.cuddleSpot }),
    cuddleFurnitureSpot: overrides.cuddleFurnitureSpot ? Object.freeze({
      ...overrides.cuddleFurnitureSpot,
      perch: Object.freeze({ ...overrides.cuddleFurnitureSpot.perch }),
      accesses: Object.freeze(overrides.cuddleFurnitureSpot.accesses.map(access => Object.freeze({ ...access }))),
      facing: Object.freeze({ ...overrides.cuddleFurnitureSpot.facing }),
    }) : undefined,
    lucyApproachRoute: overrides.lucyApproachRoute
      ? Object.freeze(clonePoints(overrides.lucyApproachRoute)) : undefined,
    lucyPlayApproachRoute: overrides.lucyPlayApproachRoute
      ? Object.freeze(clonePoints(overrides.lucyPlayApproachRoute)) : undefined,
    lucyReturnRoute: overrides.lucyReturnRoute
      ? Object.freeze(clonePoints(overrides.lucyReturnRoute)) : undefined,
  });
}

const normalCats = Object.freeze([
  configure(CAT_CHARACTERS.dusky, {
    spawn: p(390, 1120),
    preferredLocations: [point(330, 1100), point(390, 1090)],
    furnitureRestSpots: SHARED_CAT_FURNITURE_SPOTS,
    spawnFallbacks: [p(340, 1135), p(430, 970)],
    cuddleSpot: p(270, 870),
    cuddleFurnitureSpot: furnitureRestSpot('dusky-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.2, 0.55), [
        localPoint(0.2, 0, 0, -18), localPoint(0, 0.55, -18, 0),
        localPoint(0.2, 1, 0, 18), localPoint(1, 0.55, 18, 0),
      ], { x: 1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotId: 'cat-rest-living-floral-chair-b',
    initialMode: 'resting',
    initialTimer: 16,
  }),
  configure(CAT_CHARACTERS.columbo, {
    spawn: p(430, 1030),
    preferredLocations: [point(430, 1090), point(470, 1090)],
    furnitureRestSpots: SHARED_CAT_FURNITURE_SPOTS,
    spawnFallbacks: [p(400, 1000), p(470, 1090)],
    cuddleSpot: p(310, 870),
    cuddleFurnitureSpot: furnitureRestSpot('columbo-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.5, 0.55), [
        localPoint(0.5, 0, 0, -18), localPoint(0.5, 1, 0, 18),
        localPoint(0, 0.55, -18, 0), localPoint(1, 0.55, 18, 0),
      ], { x: 1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotId: 'cat-rest-living-grey-sofa',
    initialMode: 'resting',
    initialTimer: 8,
  }),
  configure(CAT_CHARACTERS.momo, {
    spawn: p(654, 1090),
    preferredLocations: [point(750, 1090), point(650, 1120)],
    furnitureRestSpots: SHARED_CAT_FURNITURE_SPOTS,
    spawnFallbacks: [p(750, 1090), p(630, 970)],
    cuddleSpot: p(330, 870),
    cuddleFurnitureSpot: furnitureRestSpot('momo-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.8, 0.55), [
        localPoint(0, 0.2, -18, 0), localPoint(0.8, 0, 0, -18),
        localPoint(1, 0.55, 18, 0), localPoint(0.8, 1, 0, 18),
      ], { x: -1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotId: 'cat-rest-dining-chair-west-south',
    initialMode: 'resting',
    initialTimer: 5,
  }),
]);

const girlsCat = configure(CAT_CHARACTERS.dusky, {
  spawn: p(388, 1120),
  preferredLocations: [point(388, 1120)],
  furnitureRestSpots: SHARED_CAT_FURNITURE_SPOTS,
  spawnFallbacks: [p(390, 1090), p(410, 1090)],
  cuddleSpot: p(270, 890),
  cuddleFurnitureSpot: furnitureRestSpot('dusky-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
    localPoint(0.2, 0.55), [
      localPoint(0.2, 0, 0, -18), localPoint(0, 0.55, -18, 0),
      localPoint(0.2, 1, 0, 18), localPoint(1, 0.55, 18, 0),
    ], { x: 1, y: 0 }),
  initialSurface: 'furniture',
  initialFurnitureSpotId: 'cat-rest-living-floral-chair-b',
  initialMode: 'resting',
  initialTimer: Infinity,
  roamEnabled: false,
  lucyApproachRoute: duskyReadingRoute,
  lucyPlayApproachRoute: duskyPlayRoute,
  lucyReturnRoute: duskyRoomRoute,
});

const requiredCatIds = Object.freeze(Object.values(CAT_CHARACTERS).map(cat => cat.id));
const lucyRoomDestination = p(320, 850);
const catsShowcase = Object.freeze(normalCats.map(cat => cat.id === CAT_CHARACTERS.columbo.id
  ? Object.freeze({ ...cat, spawn: Object.freeze(p(400, 1000)), initialSurface: 'floor', initialMode: 'resting', initialTimer: 3 })
  : cat));

export const CAT_SCENARIOS = Object.freeze({
  normal: Object.freeze({
    id: 'normal',
    deterministic: false,
    cats: normalCats,
    requiredCatIds,
    lucyRoomDestination,
  }),
  girls: Object.freeze({
    id: 'girls',
    deterministic: true,
    seed: 0x3ca75,
    cats: Object.freeze([girlsCat]),
    requiredCatIds: Object.freeze([CAT_CHARACTERS.dusky.id]),
  }),
  cats: Object.freeze({
    id: 'cats',
    label: 'Three-cat character prototype',
    instruction: 'Meet Dusky, Columbo and Momo on their preferred furniture. Approach Columbo on the floor to see her find another perch; Broichan slows and watches perched cats as he passes. Hold C nearby to call Lucy in this Lego-free inspection.',
    deterministic: true,
    seed: 0xc47c47,
    playerSpawn: p(420, 985),
    playerFacing: Object.freeze({ x: 0, y: 1 }),
    lucyRoomDestination,
    cats: catsShowcase,
    requiredCatIds,
  }),
});

export function catsScenario(id = 'normal') {
  return CAT_SCENARIOS[id] ?? CAT_SCENARIOS.normal;
}

function resolveFurnitureSpot(spot, furnitureById, isAccessClear = null) {
  const furniture = furnitureById.get(spot.furnitureId);
  if (!furniture) throw new Error(`Missing cat furniture: ${spot.furnitureId}.`);
  const accessPoints = spot.accesses
    .map(access => furnitureLocalPoint(furniture, access))
    .filter(point => !isAccessClear || isAccessClear(point, spot, furniture));
  return {
    ...spot,
    label: spot.label ?? furniture.label,
    furnitureLabel: furniture.label,
    groundLevel: furniture.kind === 'rug',
    perch: furnitureLocalPoint(furniture, spot.perch),
    accessPoints,
    facing: furnitureLocalVector(furniture, spot.facing),
  };
}

export function placeCatsScenario(config, furnitureItems, {
  isAccessClear = null, preferredFurnitureIds = null, unavailableFurnitureIds = [],
} = {}) {
  if (!config) return null;
  const furnitureById = typeof furnitureItems?.get === 'function'
    ? furnitureItems : new Map((furnitureItems ?? []).map(item => [item.id, item]));
  const unavailable = new Set(unavailableFurnitureIds);
  const preferredFurnitureSpots = preferredFurnitureIds == null
    ? null : catFurnitureRestSpots(preferredFurnitureIds);
  return {
    ...config,
    cats: config.cats.map(cat => {
      const allowedSpots = (preferredFurnitureSpots ?? cat.furnitureRestSpots)
        .filter(spot => !unavailable.has(spot.furnitureId));
      const furnitureRestSpots = allowedSpots
        .map(spot => resolveFurnitureSpot(spot, furnitureById, isAccessClear))
        .filter(spot => spot.accessPoints.length);
      if (!furnitureRestSpots.length && allowedSpots.length) throw new Error(`No collision-safe furniture is available for ${cat.label}.`);
      const cuddleFurnitureSpot = cat.cuddleFurnitureSpot
        ? resolveFurnitureSpot(cat.cuddleFurnitureSpot, furnitureById, isAccessClear) : null;
      if (cuddleFurnitureSpot && !cuddleFurnitureSpot.accessPoints.length) {
        throw new Error(`No collision-safe Lucy access is available for ${cat.label}.`);
      }
      return { ...cat, furnitureRestSpots, cuddleFurnitureSpot,
        ...(furnitureRestSpots.length ? {} : { initialSurface: 'floor' }) };
    }),
  };
}
