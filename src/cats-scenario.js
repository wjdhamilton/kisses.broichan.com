import { planPoint } from './house-plan.js?v=109-library-walls';
import { furnitureLocalPoint, furnitureLocalVector } from './furniture-placements.js?v=112-cat-anchors';

const p = planPoint;
const point = (x, y, kind = 'preferred') => Object.freeze({ ...p(x, y), kind });
const clonePoints = points => points.map(value => ({ ...value }));
const localPoint = (u, v, offsetX = 0, offsetY = 0) => Object.freeze({ u, v, offsetX, offsetY });
const furnitureRestSpot = (id, furnitureId, label, perch, accesses, facing = { x: 1, y: 0 }) => Object.freeze({
  id, furnitureId, label, perch, accesses: Object.freeze(accesses), facing: Object.freeze(facing),
});

// Working greybox identities. The names, coats and broad markings make the
// actors readable at game scale without treating this as final character art.
export const CAT_CHARACTERS = Object.freeze({
  dusky: Object.freeze({
    id: 'reading-room-cat',
    label: 'Dusky',
    temperament: 'watchful',
    reactionStyle: 'glare',
    reactionText: 'Hiss!',
    coat: '#727985',
    secondaryCoat: '#aeb3bc',
    marking: '#3f4652',
    markingStyle: 'tabby',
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
    coat: '#c97835',
    secondaryCoat: '#f0bd72',
    marking: '#8e4825',
    markingStyle: 'ginger-rings',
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
    furnitureRestSpots: [
      furnitureRestSpot('dusky-floral-chair', 'living-floral-chair-b', 'floral armchair',
        localPoint(0.5, 0.7), [localPoint(0.5, 1, 0, 18), localPoint(0.5, 0, 0, -18)], { x: 1, y: 0 }),
      furnitureRestSpot('dusky-reading-chair', 'reading-chair', 'red reading chair',
        localPoint(0.5, 0.2), [localPoint(0.5, 0, 0, -18)], { x: 0, y: 1 }),
    ],
    spawnFallbacks: [p(340, 1135), p(430, 970)],
    cuddleSpot: p(270, 870),
    cuddleFurnitureSpot: furnitureRestSpot('dusky-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.2, 0.55), [localPoint(0.2, 0, 0, -18)], { x: 1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotIndex: 0,
    initialMode: 'resting',
    initialTimer: 16,
  }),
  configure(CAT_CHARACTERS.columbo, {
    spawn: p(430, 1030),
    preferredLocations: [point(430, 1090), point(470, 1090)],
    furnitureRestSpots: [
      furnitureRestSpot('columbo-grey-sofa', 'living-grey-sofa', 'grey sofa',
        localPoint(0.1, 0.78), [localPoint(0, 0.78, -14, 0), localPoint(0.1, 1, 0, 18)], { x: 0, y: 1 }),
      furnitureRestSpot('columbo-floral-chair', 'living-floral-chair-a', 'floral armchair',
        localPoint(0.5, 0.2), [localPoint(0.5, 0, 0, -18)], { x: 0, y: 1 }),
    ],
    spawnFallbacks: [p(400, 1000), p(470, 1090)],
    cuddleSpot: p(310, 870),
    cuddleFurnitureSpot: furnitureRestSpot('columbo-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.5, 0.55), [localPoint(0.5, 0, 0, -18)], { x: 1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotIndex: 0,
    initialMode: 'resting',
    initialTimer: 8,
  }),
  configure(CAT_CHARACTERS.momo, {
    spawn: p(650, 1090),
    preferredLocations: [point(750, 1090), point(650, 1120)],
    furnitureRestSpots: [
      furnitureRestSpot('momo-dining-chair', 'dining-chair-west-south', 'dining chair',
        localPoint(0.5, 0.3), [localPoint(0.5, 0, 0, -18), localPoint(0.5, 1, 0, 13)], { x: 1, y: 0 }),
      furnitureRestSpot('momo-red-recliner', 'living-red-recliner', 'red recliner',
        localPoint(0.2, 0.5), [localPoint(0, 0.5, -18, 0)], { x: 1, y: 0 }),
    ],
    spawnFallbacks: [p(750, 1090), p(630, 970)],
    cuddleSpot: p(330, 870),
    cuddleFurnitureSpot: furnitureRestSpot('momo-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
      localPoint(0.8, 0.55), [localPoint(0, 0.2, -18, 0)], { x: -1, y: 0 }),
    initialSurface: 'furniture',
    initialFurnitureSpotIndex: 0,
    initialMode: 'resting',
    initialTimer: 5,
  }),
]);

const girlsCat = configure(CAT_CHARACTERS.dusky, {
  spawn: p(388, 1120),
  preferredLocations: [point(388, 1120)],
  furnitureRestSpots: [furnitureRestSpot('dusky-floral-chair', 'living-floral-chair-b', 'floral armchair',
    localPoint(0.5, 0.7), [localPoint(0.5, 1, 0, 18), localPoint(0.5, 0, 0, -18)], { x: 1, y: 0 })],
  spawnFallbacks: [p(390, 1090), p(410, 1090)],
  cuddleSpot: p(270, 890),
  cuddleFurnitureSpot: furnitureRestSpot('dusky-lucy-daybed', 'lucy-daybed', 'Lucy’s daybed',
    localPoint(0.2, 0.55), [localPoint(0.2, 0, 0, -18)], { x: 1, y: 0 }),
  initialSurface: 'furniture',
  initialFurnitureSpotIndex: 0,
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
    instruction: 'Meet Dusky, Columbo and Momo on their preferred furniture. Approach Columbo on the floor to see her return home; Broichan backs away from perched cats. Hold Space nearby to call Lucy.',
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

function resolveFurnitureSpot(spot, furnitureById) {
  const furniture = furnitureById.get(spot.furnitureId);
  if (!furniture) throw new Error(`Missing cat furniture: ${spot.furnitureId}.`);
  return {
    ...spot,
    furnitureLabel: furniture.label,
    perch: furnitureLocalPoint(furniture, spot.perch),
    accessPoints: spot.accesses.map(access => furnitureLocalPoint(furniture, access)),
    facing: furnitureLocalVector(furniture, spot.facing),
  };
}

export function placeCatsScenario(config, furnitureItems) {
  if (!config) return null;
  const furnitureById = typeof furnitureItems?.get === 'function'
    ? furnitureItems : new Map((furnitureItems ?? []).map(item => [item.id, item]));
  return {
    ...config,
    cats: config.cats.map(cat => ({
      ...cat,
      furnitureRestSpots: cat.furnitureRestSpots.map(spot => resolveFurnitureSpot(spot, furnitureById)),
      cuddleFurnitureSpot: cat.cuddleFurnitureSpot
        ? resolveFurnitureSpot(cat.cuddleFurnitureSpot, furnitureById) : null,
    })),
  };
}
