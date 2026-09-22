function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function toleranceForState({
  remainingItems,
  originalItems,
  originalTime,
  failureThreshold,
  fullLoadSeconds,
  currentTolerance = 100,
  elapsedSeconds = 0,
  reprieveSeconds = 0,
}) {
  if (originalItems <= 0) throw new RangeError("originalItems must be positive.");
  if (originalTime <= 0) throw new RangeError("originalTime must be positive.");
  if (!Number.isFinite(failureThreshold) || failureThreshold <= originalItems) {
    throw new RangeError("failureThreshold must exceed the original item count.");
  }
  if (!Number.isFinite(currentTolerance)) throw new RangeError("currentTolerance must be finite.");
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) throw new RangeError("elapsedSeconds cannot be negative.");

  if (!Number.isFinite(reprieveSeconds) || reprieveSeconds < 0) throw new RangeError("reprieveSeconds cannot be negative.");
  // A conversation suppresses this frame's drain; it never refunds old pressure.
  const chargedSeconds = Math.max(0, elapsedSeconds - reprieveSeconds);
  const remainingProportion = clamp(remainingItems / originalItems, 0, 1);
  const effectiveFullLoadSeconds = fullLoadSeconds ?? originalTime * (1 - originalItems / failureThreshold);
  if (!Number.isFinite(effectiveFullLoadSeconds) || effectiveFullLoadSeconds <= 0) {
    throw new RangeError("fullLoadSeconds must be positive.");
  }
  const drainRate = remainingProportion * 100 / effectiveFullLoadSeconds;
  const tolerance = clamp(currentTolerance - drainRate * chargedSeconds, 0, 100);
  return {
    remainingProportion,
    fullLoadSeconds: effectiveFullLoadSeconds,
    drainRate: elapsedSeconds > 0 ? drainRate * chargedSeconds / elapsedSeconds : drainRate,
    chargedSeconds,
    tolerance,
    failed: remainingItems > 0 && tolerance <= 0,
  };
}
