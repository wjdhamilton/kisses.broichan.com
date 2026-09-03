function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function toleranceForState({
  remainingItems,
  originalItems,
  timeLeft,
  originalTime,
  failureThreshold,
}) {
  if (originalItems <= 0) throw new RangeError("originalItems must be positive.");
  if (originalTime <= 0) throw new RangeError("originalTime must be positive.");

  const timeProportion = clamp(timeLeft / originalTime, 0, 1);
  const pressure = remainingItems === 0
    ? 0
    : timeProportion > 0
      ? remainingItems / timeProportion
      : Number.POSITIVE_INFINITY;

  if (!Number.isFinite(failureThreshold) || failureThreshold <= originalItems) {
    throw new RangeError("failureThreshold must exceed the original item count.");
  }

  const tolerance = clamp(
    100 * (failureThreshold - pressure) / (failureThreshold - originalItems),
    0,
    100,
  );
  return { timeProportion, pressure, tolerance, failed: pressure > failureThreshold };
}
