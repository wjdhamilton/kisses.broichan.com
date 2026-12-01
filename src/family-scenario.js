import { LEVEL_DATA } from './level-data.js?v=127-f05-collision';
import { planPoint as p } from './house-plan.js?v=125-character-fart';
import { furnitureLocalPoint } from './furniture-placements.js?v=115-character-fart';

// Arrival and work placements are provisional configuration, never changes to
// the accepted architecture. The inspection route runs the ordinary actors.
export function familyScenario(kind = 'ordinary', appliedLevel = LEVEL_DATA) {
  const qa = kind === 'grandma-pa' || kind === 'qa';
  const ordinary = kind === 'ordinary' || kind === 'normal';
  const missionArrival = ordinary || kind === 'stealth';
  const taxiArrivalSeconds = qa ? 85 : ordinary ? 10 * 60 : 180;
  const rug = appliedLevel.layers.furniture.find(item => item.id === 'living-rug');
  if (!rug) throw new Error('Grandma and Grandmaster Pa need the applied living-room rug.');
  const onRug = (u, v) => furnitureLocalPoint(rug, { u, v });
  return {
    id: qa ? 'grandma-pa' : 'ordinary',
    endsOnGuestEntry: true,
    label: qa ? 'Grandma and Grandmaster Pa inspection' : 'Family visiting',
    instruction: 'Call Grandmaster Pa with B in the east lobby. He clears the rug and hoovers. When the airport taxi arrives, Granny and Grandpa wait at the door. Face Grandma and press B to send her to chat while you tidy.',
    rug: { ...rug.rect, rotationDegrees: rug.rotationDegrees ?? 0 },
    pa: {
      id: 'pa', label: 'Grandmaster Pa', relation: "Mistress’s father", arrivalSeconds: qa || missionArrival ? 0 : 40,
      arrivalTrigger: missionArrival ? 'library-cleared' : null,
      spawn: p(1171, 971),
      spawnFallbacks: [p(1150, 972), p(1130, 989)],
      // He holds at the east entrance until a real bum-tache reveal calls him.
      waitPoint: p(1171, 971), facing: { x: -1, y: 0 },
    },
    grandma: {
      id: 'grandma', label: 'Grandma', relation: "Mistress’s mother", arrivalSeconds: qa || missionArrival ? 0 : 40,
      arrivalTrigger: missionArrival ? 'library-cleared' : null,
      spawn: p(1152, 992), spawnFallbacks: [p(1127, 990), p(1147, 966)],
      // The west side of the lobby stays reachable after the taxi guests
      // occupy the east entrance; she can chat without blocking their doorway.
      waitPoint: p(1120, 975), facing: { x: -1, y: 1 },
      kitchenPoint: p(850, 1100),
    },
    granny: {
      id: 'granny', label: 'Granny', relation: "Master’s mother", arrivalSeconds: taxiArrivalSeconds,
      spawn: p(1174, 969), spawnFallbacks: [p(1155, 967), p(1138, 967)],
      waitPoint: p(1142, 970.8), facing: { x: 1, y: 0 },
    },
    grandpa: {
      id: 'grandpa', label: 'Grandpa', relation: "Master’s father", arrivalSeconds: taxiArrivalSeconds + 0.8,
      spawn: p(1174, 996), spawnFallbacks: [p(1156, 995), p(1141, 995)],
      waitPoint: p(1157, 990), facing: { x: 0, y: -1 },
    },
    paSpeed: 140,
    visitorSpeed: 70,
    grandmaRunSpeed: 235,
    entrySeconds: 30,
    entryWalkSeconds: 1.2,
    reprieveSeconds: 15,
    chatRange: 95,
    hooverWarningSeconds: 3,
    hooverSpeed: 43,
    hooverPlayerStart: onRug(0.396, 0.38),
    // Four physical passes through the exposed rug; all points follow an
    // applied translation, resize or rotation. Pa clears the loose furniture
    // before the warning, then steers around other actors during the passes.
    hooverPath: [onRug(0.20, 0.40), onRug(0.67, 0.40), onRug(0.67, 0.61),
      onRug(0.20, 0.61), onRug(0.20, 0.80), onRug(0.67, 0.80)],
    itemPlacements: [onRug(0.29, 0.53), onRug(0.57, 0.73)],
    // Extra loose household mess is scenario configuration, not furniture.
    clutterPlacements: [onRug(0.18, 0.72), p(450, 1100), p(650, 1050),
      missionArrival ? onRug(0.46, 0.86) : p(750, 1130)],
    playerSpawn: qa ? p(1170, 1010) : onRug(0.28, 1.10),
    playerFacing: { x: 0, y: -1 },
  };
}

export function prepareFamilyItems(items, config) {
  const ids = ['loose-paperback', 'loose-mug'];
  for (let index = 0; index < ids.length; index += 1) {
    const item = items.find(candidate => candidate.id === ids[index]);
    if (item && config.itemPlacements[index]) item.position = { ...config.itemPlacements[index] };
  }
  return items;
}

export function createFamilyScenarioItems(config = familyScenario('grandma-pa')) {
  return [
    { id: 'family-paperback', label: 'Paperback', type: 'book', color: '#60b7d7' },
    { id: 'family-atlas', label: 'Atlas', type: 'book', appearance: { cover: 'atlas' }, color: '#e7ad68' },
  ].map((item, index) => ({
    ...item, radius: 11, required: true, state: 'loose', ownerId: null,
    correctStorageId: 'library-bookcase-storage', position: { ...config.itemPlacements[index] },
  }));
}

export function createHouseholdClutter(config = familyScenario()) {
  return [
    { id: 'house-atlas', label: 'Dog-eared atlas', type: 'book', appearance: { cover: 'atlas' }, color: '#d99051', correctStorageId: 'library-bookcase-storage' },
    { id: 'house-storybook', label: 'Storybook', type: 'book', appearance: { shape: 'storybook' }, color: '#84b5d7', correctStorageId: 'library-bookcase-storage' },
    { id: 'house-teacup', label: 'Teacup', type: 'mug', appearance: { shape: 'teacup' }, color: '#eed382', correctStorageId: 'kitchen-island-storage' },
    { id: 'house-slipper', label: 'Oxford brogue', type: 'shoe', appearance: { shape: 'oxford' }, color: '#944846', correctStorageId: 'boot-lobby-shoe-shelf-storage' },
  ].map((item, index) => ({
    ...item, radius: 11, required: true, state: 'loose', ownerId: null,
    position: { ...config.clutterPlacements[index] },
  }));
}
