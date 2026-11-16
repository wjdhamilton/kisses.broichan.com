// Jump planning is independent of input, rendering and the live collision world.
// Callers decide which obstacles may be vaulted and what makes a safe landing.
export const JUMP_CONFIG = Object.freeze({
  maxDistance: 112.5, // 150 cm at the house's 0.75-world-unit centimetre scale.
  duration: 0.55,
  visualHeight: 30,
  minDistance: 18,
  landingMargin: 2,
});

const LANDING_STEP = 0.75;

export function planJump({ position, direction, canLand, canTraverse, furnitureAt,
  maxDistance = JUMP_CONFIG.maxDistance } = {}) {
  if (![position?.x, position?.y, direction?.x, direction?.y, maxDistance].every(Number.isFinite)) return null;
  const startHeight = position.elevation ?? 0;
  if (!Number.isFinite(startHeight) || startHeight < 0) return null;
  const length = Math.hypot(direction.x, direction.y);
  const limit = Math.min(maxDistance, JUMP_CONFIG.maxDistance);
  if (length < 0.000001 || limit < JUMP_CONFIG.minDistance) return null;

  const start = { x: position.x, y: position.y };
  const heading = { x: direction.x / length, y: direction.y / length };
  const steps = Math.ceil((limit - JUMP_CONFIG.minDistance) / LANDING_STEP);
  for (let step = 0; step <= steps; step++) {
    const distance = Math.max(JUMP_CONFIG.minDistance, limit - step * LANDING_STEP);
    const end = { x: start.x + heading.x * distance, y: start.y + heading.y * distance };
    if (!canTraverse(start, end)) continue;
    const floorLanding = canLand(end, JUMP_CONFIG.landingMargin);
    const surface = floorLanding ? null : furnitureAt?.(end, JUMP_CONFIG.landingMargin);
    if (!floorLanding && (!surface?.id || !Number.isFinite(surface.height) || surface.height < 0)) continue;
    return { start, end, elapsed: 0, duration: JUMP_CONFIG.duration, distance,
      startHeight, landingHeight: surface?.height ?? 0, height: startHeight,
      ...(surface ? { landingFurnitureId: surface.id } : {}) };
  }
  return null;
}

export function advanceJump(jump, dt) {
  const elapsed = Math.min(jump.duration, jump.elapsed + Math.max(0, Number.isFinite(dt) ? dt : 0));
  const t = elapsed / jump.duration;
  const complete = t >= 1;
  const position = complete ? { ...jump.end } : {
    x: jump.start.x + (jump.end.x - jump.start.x) * t,
    y: jump.start.y + (jump.end.y - jump.start.y) * t,
  };
  const landingHeight = jump.landingHeight ?? 0;
  const startHeight = jump.startHeight ?? 0;
  const height = complete ? landingHeight
    : startHeight + (landingHeight - startHeight) * t + JUMP_CONFIG.visualHeight * 4 * t * (1 - t);
  return { jump: complete ? null : { ...jump, elapsed, height }, position, height, complete };
}
