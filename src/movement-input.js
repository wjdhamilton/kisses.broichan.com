export const GRID_SIZE = 32;
export const TAP_DISTANCE = 4;
export const TAP_STEP_SECONDS = 0.18;
export const TAP_RELEASE_WINDOW = 0.14;

export function beginTapStep(direction, duration = TAP_STEP_SECONDS, distance = TAP_DISTANCE) {
  const length = Math.hypot(direction.x, direction.y) || 1;
  return { direction: { x: direction.x / length, y: direction.y / length }, elapsed: 0, distance, duration: Math.max(TAP_STEP_SECONDS, duration) };
}

export function advanceTapStep(step, dt) {
  const ease = (t) => t * t * (3 - 2 * t);
  const elapsed = Math.min(step.duration, step.elapsed + Math.max(0, dt));
  const phase = elapsed / step.duration;
  const distance = step.distance * (ease(phase) - ease(step.elapsed / step.duration));
  return { distance, phase, step: elapsed >= step.duration ? null : { ...step, elapsed } };
}

// Held input is active from key-down, with no tap-detection gate.
export function heldMovement(heldKeys) {
  return {
    x: Number(heldKeys.has("d")) - Number(heldKeys.has("a")),
    y: Number(heldKeys.has("s")) - Number(heldKeys.has("w")),
  };
}

// Only release can identify a tap. Credit movement already made while pressed,
// so the finishing stride never adds a second step to normal walking.
export function releasedTapDistance(press, now) {
  if (!press?.eligible || now - press.startedAt > TAP_RELEASE_WINDOW) return 0;
  return Math.max(0, TAP_DISTANCE - press.travelled);
}
