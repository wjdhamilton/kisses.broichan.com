import { planPoint } from './house-plan.js?v=109-library-walls';

const p = planPoint;

// These props and placements belong only to the focused character encounter.
// They are deliberately not part of the accepted house or furniture data.
export const GIRLS_SCENARIOS = Object.freeze({
  reading: Object.freeze({
    id: 'reading',
    label: 'Reading-room Lego prototype',
    instruction: 'The girls are playing with Lego. Face away from them and press F, then use T to sweep the blocks into the provisional tub.',
    playerSpawn: p(340, 1140),
    playerFacing: { x: 1, y: 0 },
    fartSupply: 3,
    cuddleEnabled: false,
    girls: Object.freeze([
      Object.freeze({ id: 'elizabeth', label: 'Elizabeth', colour: '#6f8fd8', spawn: p(260, 1115), exitDelay: 0 }),
      Object.freeze({ id: 'julia', label: 'Julia', colour: '#d86f9b', spawn: p(285, 1125), exitDelay: 0.18 }),
      Object.freeze({ id: 'lucy', label: 'Lucy', colour: '#78b67f', spawn: p(315, 1115), exitDelay: 0.36 }),
    ]),
    exitRoute: Object.freeze([p(350, 1120), p(375, 1120)]),
    legoTub: Object.freeze({ id: 'girls-lego-tub', label: 'PROVISIONAL LEGO TUB', position: p(220, 1115), radius: 31 }),
    lego: Object.freeze([
      Object.freeze({ id: 'lego-red', colour: '#e45454', position: p(250, 1138) }),
      Object.freeze({ id: 'lego-blue', colour: '#4f86dc', position: p(270, 1142) }),
      Object.freeze({ id: 'lego-yellow', colour: '#e8c84d', position: p(292, 1138) }),
      Object.freeze({ id: 'lego-green', colour: '#55a66c', position: p(312, 1142) }),
      Object.freeze({ id: 'lego-white', colour: '#e7e8e1', position: p(330, 1135) }),
    ]),
  }),
  cuddle: Object.freeze({
    id: 'cuddle',
    label: 'Cuddle escape prototype',
    instruction: 'Approach Lucy for a cuddle, then press F to make her release Broichan.',
    playerSpawn: p(330, 1125),
    playerFacing: { x: 1, y: 0 },
    fartSupply: 3,
    cuddleEnabled: true,
    cuddleGirlId: 'lucy',
    girls: Object.freeze([
      Object.freeze({ id: 'elizabeth', label: 'Elizabeth', colour: '#6f8fd8', spawn: p(250, 1105), exitDelay: 0 }),
      Object.freeze({ id: 'julia', label: 'Julia', colour: '#d86f9b', spawn: p(275, 1140), exitDelay: 0.18 }),
      Object.freeze({ id: 'lucy', label: 'Lucy', colour: '#78b67f', spawn: p(305, 1125), exitDelay: 0.36 }),
    ]),
    exitRoute: Object.freeze([p(350, 1120), p(375, 1120)]),
    legoTub: Object.freeze({ id: 'girls-lego-tub', label: 'PROVISIONAL LEGO TUB', position: p(220, 1115), radius: 31 }),
    lego: Object.freeze([
      Object.freeze({ id: 'lego-red', colour: '#e45454', position: p(255, 1135) }),
      Object.freeze({ id: 'lego-blue', colour: '#4f86dc', position: p(280, 1142) }),
      Object.freeze({ id: 'lego-yellow', colour: '#e8c84d', position: p(305, 1138) }),
    ]),
  }),
});

export function girlsScenario(position = 'reading') {
  return GIRLS_SCENARIOS[position] ?? GIRLS_SCENARIOS.reading;
}
