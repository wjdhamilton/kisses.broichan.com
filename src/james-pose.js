import { UNITS_PER_CM } from './house-plan.js?v=125-character-fart';
import { personHeadings } from './head-turn.js?v=1';

const height = 76 * 2.54 * UNITS_PER_CM;

// Widths come from the seated figure. Only the lengths seen in projection
// change as Master stands up or stretches out on the sofa.
export const JAMES_BODY = Object.freeze({
  height, shoulderHalfWidth: 14.6, kiltHalfWidth: 13.6, shoeHalfLength: 7.2, shoeHalfWidth: 3.65,
  stride: height * 0.8, stepSwing: height * 0.14, carryReach: 20, potReach: 32, tripShift: 7, tripTurn: -0.22,
});

const upright = { head: height * 0.073, neck: 9.3, waist: -7.6, hem: -21, foot: -24.5 };
const seated = { head: -14, neck: -19, waist: -4, hem: 20.8 };
const crownToFaceCentre = 11.3;
const reclined = {
  head: -height / 2 + crownToFaceCentre, neck: -height * 0.346, waist: -height * 0.091,
  hem: height * 0.235, foot: height / 2 - JAMES_BODY.shoeHalfLength,
};

export function jamesBodyPose(james) {
  const headings = personHeadings(james);
  const amount = james.lyingAmount ?? Number(james.mode === 'lounging');
  if (amount <= 0.45) return { ...headings, ...upright, posture: 'standing' };
  if (james.onSofaPhone) return { ...headings, ...seated, posture: 'seated' };

  // The reclining body axis runs from head to feet, opposite the standing
  // axis. Fold each section towards its standing position as he gets up.
  const extension = Math.min(1, (amount - 0.45) / 0.55);
  const joint = key => reclined[key] * extension - upright[key] * (1 - extension);
  return { ...headings, posture: 'reclining', extension,
    head: joint('head'), neck: joint('neck'), waist: joint('waist'), hem: joint('hem'), foot: joint('foot') };
}

// The item token and dinner pot share the forward grip, including the lean
// of the upper body when Master trips.
export function jamesGripPosition(james, trip = 0, reach = JAMES_BODY.carryReach) {
  const angle = Math.atan2(james.facing.y, james.facing.x);
  const lean = angle + JAMES_BODY.tripTurn * trip;
  const shift = JAMES_BODY.tripShift * trip;
  return {
    x: james.x + Math.cos(angle) * shift + Math.cos(lean) * reach,
    y: james.y + Math.sin(angle) * shift + Math.sin(lean) * reach,
  };
}
