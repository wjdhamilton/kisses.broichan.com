import { planPoint } from './house-plan.js?v=125-character-fart';
import { CAT_CHARACTERS, catsScenario } from './cats-scenario.js?v=11-character-fart';

const p = planPoint;
const legoPlayCentre = p(214, 1127);
const facePoint = (from, target = legoPlayCentre) => {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return Object.freeze({ x: dx / length, y: dy / length });
};

const roomRoutes = Object.freeze({
  elizabeth: Object.freeze([p(190, 1100), p(190, 1010), p(202, 960), p(202, 920), p(202, 478), p(242, 478), p(250, 520)]),
  julia: Object.freeze([p(190, 1100), p(190, 1010), p(202, 960), p(202, 920), p(202, 642), p(242, 642), p(250, 680)]),
  lucy: Object.freeze([p(230, 1100), p(190, 1100), p(190, 1010), p(202, 960), p(202, 920), p(202, 847), p(242, 847), p(250, 890)]),
});

const returnTargets = Object.freeze({
  elizabeth: p(214, 1088),
  julia: p(260, 1120),
  lucy: p(222, 1144),
});

const returnRoutes = Object.freeze(Object.fromEntries(Object.entries(roomRoutes).map(([id, route]) => [
  id, Object.freeze([...route].reverse().concat(returnTargets[id])),
])));

const catsQa = catsScenario('cats');
const catHelperLucy = Object.freeze({
  id: 'lucy', label: 'Lucy', colour: '#78b67f', spawn: p(250, 890),
  facing: facePoint(p(250, 890), p(300, 900)), initialMode: 'mischief',
  roomItems: 0, messDropCount: 0,
});
const catHelperBase = {
  hudTitle: 'LUCY AND THE CATS',
  playerSpawn: catsQa.playerSpawn,
  playerFacing: catsQa.playerFacing,
  fartEnabled: false,
  fartSupply: 0,
  cuddleEnabled: false,
  catTaskResumeMode: 'mischief',
  requiredCatIds: catsQa.requiredCatIds,
  lucyRoomDestination: catsQa.lucyRoomDestination,
  girls: Object.freeze([catHelperLucy]),
  roomRoutes: Object.freeze({ lucy: Object.freeze([]) }),
  returnRoutes: Object.freeze({ lucy: Object.freeze([]) }),
  legoTub: null,
  lego: Object.freeze([]),
};

// These props and placements belong only to the focused character encounter.
// They are deliberately not part of the accepted house or furniture data.
export const GIRLS_SCENARIOS = Object.freeze({
  reading: Object.freeze({
    id: 'reading',
    label: 'Reading-room Lego prototype',
    instruction: 'Fart to send the girls to tidy 3–4 room items; they return with more mess and cuddles. Sweep up the Lego, then call Lucy near the cat.',
    playerSpawn: p(300, 1130),
    playerFacing: { x: -1, y: 0 },
    unlimitedFarts: true,
    fartEnabled: true,
    cuddleEnabled: true,
    cuddleOnlyAfterRoomTidy: true,
    playCircle: Object.freeze({ centre: legoPlayCentre, radius: 58 }),
    girls: Object.freeze([
      Object.freeze({ id: 'elizabeth', label: 'Elizabeth', colour: '#6f8fd8', spawn: returnTargets.elizabeth,
        facing: facePoint(returnTargets.elizabeth), exitDelay: 0, roomItems: 3 }),
      Object.freeze({ id: 'julia', label: 'Julia', colour: '#d86f9b', spawn: returnTargets.julia,
        facing: facePoint(returnTargets.julia), exitDelay: 0.18, roomItems: 4 }),
      Object.freeze({ id: 'lucy', label: 'Lucy', colour: '#78b67f', spawn: returnTargets.lucy,
        facing: facePoint(returnTargets.lucy), exitDelay: 0.36, roomItems: 3 }),
    ]),
    roomRoutes,
    returnRoutes,
    requiredCatIds: Object.freeze([CAT_CHARACTERS.dusky.id]),
    lucyLegoDestination: p(235, 1160),
    legoTub: Object.freeze({ id: 'girls-lego-tub', label: 'PROVISIONAL LEGO TUB', position: p(246, 1075), radius: 31 }),
    lego: Object.freeze([
      Object.freeze({ id: 'lego-red', colour: '#e45454', position: p(214, 1127) }),
      Object.freeze({ id: 'lego-blue', colour: '#4f86dc', position: p(225, 1115) }),
      Object.freeze({ id: 'lego-yellow', colour: '#e8c84d', position: p(232, 1130) }),
      Object.freeze({ id: 'lego-green', colour: '#55a66c', position: p(238, 1141) }),
      Object.freeze({ id: 'lego-white', colour: '#e7e8e1', position: p(206, 1112) }),
      Object.freeze({ id: 'lego-orange', colour: '#e99a45', position: p(198, 1104) }),
      Object.freeze({ id: 'lego-purple', colour: '#9567cf', position: p(238, 1098) }),
      Object.freeze({ id: 'lego-pink', colour: '#e580b6', position: p(246, 1110) }),
      Object.freeze({ id: 'lego-teal', colour: '#45b8ad', position: p(249, 1137) }),
      Object.freeze({ id: 'lego-lime', colour: '#94c84a', position: p(190, 1095) }),
      Object.freeze({ id: 'lego-cyan', colour: '#52bfe3', position: p(226, 1098) }),
      Object.freeze({ id: 'lego-navy', colour: '#5066a8', position: p(218, 1120) }),
    ]),
  }),
  cuddle: Object.freeze({
    id: 'cuddle',
    label: 'Cuddle escape prototype',
    instruction: 'Approach Lucy for a cuddle, then press F to make her release Broichan.',
    playerSpawn: p(330, 1125),
    playerFacing: { x: -1, y: 0 },
    unlimitedFarts: true,
    fartEnabled: true,
    cuddleEnabled: true,
    cuddleGirlId: 'lucy',
    girls: Object.freeze([
      Object.freeze({ id: 'elizabeth', label: 'Elizabeth', colour: '#6f8fd8', spawn: p(250, 1105), exitDelay: 0 }),
      Object.freeze({ id: 'julia', label: 'Julia', colour: '#d86f9b', spawn: p(275, 1140), exitDelay: 0.18 }),
      Object.freeze({ id: 'lucy', label: 'Lucy', colour: '#78b67f', spawn: p(305, 1125), exitDelay: 0.36 }),
    ]),
    roomRoutes,
    returnRoutes,
    legoTub: Object.freeze({ id: 'girls-lego-tub', label: 'PROVISIONAL LEGO TUB', position: p(220, 1115), radius: 31 }),
    lego: Object.freeze([
      Object.freeze({ id: 'lego-red', colour: '#e45454', position: p(255, 1135) }),
      Object.freeze({ id: 'lego-blue', colour: '#4f86dc', position: p(280, 1142) }),
      Object.freeze({ id: 'lego-yellow', colour: '#e8c84d', position: p(305, 1138) }),
    ]),
  }),
  cats: Object.freeze({
    ...catHelperBase,
    id: 'cats',
    label: 'Three-cat character prototype',
    random: () => 0.5,
    instruction: catsQa.instruction,
  }),
});

// The ordinary household shares the focused encounter's authored library
// positions and Lego, but its girls have no extra bedroom chore quota.
// Lucy remains first so the shared cat-call path keeps its stable actor order.
const houseGirls = Object.freeze({
  ...GIRLS_SCENARIOS.reading,
  id: 'house-cats',
  label: 'Ordinary household Lego',
  hudTitle: 'THE GIRLS',
  instruction: 'The girls are seated around library Lego. F clears their play circle; T and backwards movement sweep the blocks into the tub.',
  girls: Object.freeze(['lucy', 'elizabeth', 'julia'].map(id => Object.freeze({
    ...GIRLS_SCENARIOS.reading.girls.find(girl => girl.id === id),
    roomItems: 0, messDropCount: 0,
  }))),
  requiredCatIds: catsQa.requiredCatIds,
  lucyRoomDestination: catsQa.lucyRoomDestination,
});

// The marked spot above the reading chair leaves the east approach to Lego open.
const juliaLegoSeat = Object.freeze(p(182, 1109));
const houseLegoReturnRoutes = Object.freeze({ ...returnRoutes,
  julia: Object.freeze([...returnRoutes.julia.slice(0, -1), juliaLegoSeat]),
});

export function girlsScenario(position = 'reading') {
  if (position === 'cat-fart') return {
    ...GIRLS_SCENARIOS.reading, id: 'cat-fart', label: 'Fart at a perched cat',
    instruction: 'Press F to make the perched cat meow and flee to another piece of furniture. This inspection starts after the ordinary fart unlock.',
  };
  if (position === 'cuddle-timer') {
    const base = GIRLS_SCENARIOS.cuddle;
    const lucy = base.girls.find(girl => girl.id === 'lucy').spawn;
    return {
      ...base, id: 'cuddle-timer', label: 'Timed cuddle inspection',
      instruction: 'Lucy gives Broichan a three-second cuddle. Watch the release ring, then move away during the shared cooldown.',
      playerSpawn: { x: lucy.x + 29, y: lucy.y },
      legoInitiallyPacked: true, preLegoCuddleSeconds: 3, random: () => .5,
      girls: base.girls.map(girl => ({ ...girl, initialMode: 'mischief', roomItems: 0, messDropCount: 0 })),
    };
  }
  if (position === 'houseCats') return houseGirls;
  if (position === 'houseLego') return {
    ...houseGirls, returnRoutes: houseLegoReturnRoutes,
    girls: houseGirls.girls.map(girl => girl.id === 'julia'
      ? { ...girl, spawn: juliaLegoSeat, facing: facePoint(juliaLegoSeat) } : girl),
  };
  if (position === 'houseOpening') return {
    ...houseGirls, legoInitiallyPacked: true, preLegoCuddleSeconds: 3, returnRoutes: houseLegoReturnRoutes,
    instruction: 'The girls roam and drop household clutter. After the living room is put right, they fetch the Lego.',
    girls: houseGirls.girls.map(girl => ({ ...girl, initialMode: 'mischief', messDropCount: 1,
      ...(girl.id === 'julia' ? { legoSeat: juliaLegoSeat } : {}),
    })),
  };
  return GIRLS_SCENARIOS[position] ?? GIRLS_SCENARIOS.reading;
}
