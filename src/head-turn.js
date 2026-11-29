// A comfortable animation limit on either side of the shoulders.
export const MAX_HEAD_TURN = 65 * Math.PI / 180;

export function headTurnFrom(shoulders, target) {
  const difference = target - shoulders;
  const shortest = Math.atan2(Math.sin(difference), Math.cos(difference));
  return Math.max(-MAX_HEAD_TURN, Math.min(MAX_HEAD_TURN, shortest));
}

// Freely standing people turn their whole body. On a seat the shoulders
// stay with the furniture, even if a reaction supplies a new look direction.
export function personHeadings(actor) {
  const look = Math.atan2(actor.facing?.y ?? 0, actor.facing?.x ?? 1);
  // The authored reclining direction points along the sofa towards its
  // headrest. A person propped against it looks towards their feet.
  const reclined = actor.lyingAmount == null ? actor.mode === 'lounging' : actor.lyingAmount > 0.45;
  if (reclined && !actor.onSofaPhone) return { body: look + Math.PI, turn: 0 };
  const seat = actor.mode === 'seated-on-furniture' ? actor.seat?.facing
    : actor.mode === 'couch-sitting' ? actor.acrobatics?.direction
    : actor.onSofaPhone && actor.lyingAmount > 0.45 ? (actor.sofaRest ?? actor.opening)?.seatFacing : null;
  const body = seat ? Math.atan2(seat.y, seat.x) : look;
  return { body, turn: seat ? headTurnFrom(body, look) : 0 };
}

export function personLookDirection(actor) {
  const { body, turn } = personHeadings(actor);
  return { x: Math.cos(body + turn), y: Math.sin(body + turn) };
}
