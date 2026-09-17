import { planPoint } from './house-plan.js?v=109-library-walls';

const p = planPoint;
const point = (x, y, kind = 'preferred') => Object.freeze({ ...p(x, y), kind });
const clonePoints = points => points.map(value => ({ ...value }));

// Working greybox identities. The names, coats and broad markings make the
// actors readable at game scale without treating this as final character art.
export const CAT_CHARACTERS = Object.freeze({
  ash: Object.freeze({
    id: 'reading-room-cat',
    label: 'Ash',
    temperament: 'watchful',
    reactionStyle: 'hold-ground',
    reactionText: 'Hiss!',
    coat: '#727985',
    secondaryCoat: '#aeb3bc',
    marking: '#3f4652',
    markingStyle: 'tabby',
    speed: 54,
    restSeconds: Object.freeze([5.8, 8.4]),
    locationPattern: 'cycle',
    sociality: 0.2,
  }),
  marmalade: Object.freeze({
    id: 'ginger-cat',
    label: 'Marmalade',
    temperament: 'sociable',
    reactionStyle: 'greet',
    reactionText: 'Mrrp?',
    coat: '#c97835',
    secondaryCoat: '#f0bd72',
    marking: '#8e4825',
    markingStyle: 'ginger-rings',
    speed: 66,
    restSeconds: Object.freeze([2.4, 4.2]),
    locationPattern: 'random',
    sociality: 0.85,
  }),
  domino: Object.freeze({
    id: 'tuxedo-cat',
    label: 'Domino',
    temperament: 'restless',
    reactionStyle: 'retreat',
    reactionText: 'Mrow!',
    coat: '#252a31',
    secondaryCoat: '#f1eee7',
    marking: '#ffffff',
    markingStyle: 'tuxedo',
    speed: 76,
    restSeconds: Object.freeze([1.4, 2.8]),
    locationPattern: 'ping-pong',
    sociality: 0.4,
  }),
});

const ashReadingRoute = Object.freeze([
  p(242, 847), p(202, 847), p(202, 920), p(202, 960), p(190, 1010), p(190, 1100), p(345, 1120), p(368, 1120),
]);
const ashPlayRoute = Object.freeze([p(345, 1120), p(368, 1120)]);
const ashRoomRoute = Object.freeze([
  p(345, 1120), p(190, 1100), p(190, 1010), p(202, 960), p(202, 920), p(202, 847), p(242, 847), p(250, 890),
]);

function configure(identity, overrides) {
  return Object.freeze({
    ...identity,
    ...overrides,
    spawn: Object.freeze({ ...overrides.spawn }),
    preferredLocations: Object.freeze((overrides.preferredLocations ?? []).map(value => Object.freeze({ ...value }))),
    restSpots: Object.freeze((overrides.restSpots ?? []).map(value => Object.freeze({ ...value }))),
    spawnFallbacks: Object.freeze((overrides.spawnFallbacks ?? []).map(value => Object.freeze({ ...value }))),
    cuddleSpot: Object.freeze({ ...overrides.cuddleSpot }),
    lucyApproachRoute: overrides.lucyApproachRoute
      ? Object.freeze(clonePoints(overrides.lucyApproachRoute)) : undefined,
    lucyPlayApproachRoute: overrides.lucyPlayApproachRoute
      ? Object.freeze(clonePoints(overrides.lucyPlayApproachRoute)) : undefined,
    lucyReturnRoute: overrides.lucyReturnRoute
      ? Object.freeze(clonePoints(overrides.lucyReturnRoute)) : undefined,
  });
}

const normalCats = Object.freeze([
  configure(CAT_CHARACTERS.ash, {
    spawn: p(390, 1120),
    preferredLocations: [point(330, 1100), point(430, 970), point(390, 1090)],
    restSpots: [point(340, 1135, 'rest'), point(390, 1120, 'rest')],
    spawnFallbacks: [p(340, 1135), p(430, 970)],
    cuddleSpot: p(240, 850),
    initialMode: 'resting',
    initialTimer: 5.2,
  }),
  configure(CAT_CHARACTERS.marmalade, {
    spawn: p(430, 1030),
    preferredLocations: [point(400, 1000), point(430, 1090), point(470, 1090)],
    restSpots: [point(410, 1030, 'rest'), point(440, 1090, 'rest')],
    spawnFallbacks: [p(400, 1000), p(470, 1090)],
    cuddleSpot: p(260, 850),
    initialMode: 'wandering',
    initialTargetIndex: 0,
    initialTimer: 0,
  }),
  configure(CAT_CHARACTERS.domino, {
    spawn: p(650, 1090),
    preferredLocations: [point(750, 1090), point(750, 970), point(650, 1120)],
    restSpots: [point(750, 1120, 'rest'), point(630, 970, 'rest')],
    spawnFallbacks: [p(750, 1090), p(630, 970)],
    cuddleSpot: p(280, 850),
    initialMode: 'resting',
    initialTimer: 1.1,
  }),
]);

const girlsCat = configure(CAT_CHARACTERS.ash, {
  spawn: p(388, 1120),
  preferredLocations: [point(388, 1120, 'rest')],
  restSpots: [point(388, 1120, 'rest')],
  spawnFallbacks: [p(390, 1090), p(410, 1090)],
  cuddleSpot: p(270, 890),
  initialMode: 'resting',
  initialTimer: Infinity,
  roamEnabled: false,
  lucyApproachRoute: ashReadingRoute,
  lucyPlayApproachRoute: ashPlayRoute,
  lucyReturnRoute: ashRoomRoute,
});

export const CAT_SCENARIOS = Object.freeze({
  normal: Object.freeze({
    id: 'normal',
    deterministic: false,
    cats: normalCats,
  }),
  girls: Object.freeze({
    id: 'girls',
    deterministic: true,
    seed: 0x3ca75,
    cats: Object.freeze([girlsCat]),
    requiredCatIds: Object.freeze([CAT_CHARACTERS.ash.id]),
  }),
  cats: Object.freeze({
    id: 'cats',
    label: 'Three-cat character prototype',
    instruction: 'Meet Ash, Marmalade and Domino. Each blocks Broichan; hold Space near any cat to ask Lucy to carry that cat to her room.',
    deterministic: true,
    seed: 0xc47c47,
    playerSpawn: p(470, 970),
    playerFacing: Object.freeze({ x: 0, y: 1 }),
    lucyRoomDestination: p(320, 850),
    cats: normalCats,
    requiredCatIds: Object.freeze(Object.values(CAT_CHARACTERS).map(cat => cat.id)),
  }),
});

export function catsScenario(id = 'normal') {
  return CAT_SCENARIOS[id] ?? CAT_SCENARIOS.normal;
}
