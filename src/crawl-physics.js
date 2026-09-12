export const CRAWL_NEAR_SPEED = 72;
export const CRAWL_DEEP_SPEED = 24;
const CRAWL_ACCELERATION = 190;
const CRAWL_BRAKING = 260;

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function moveTowards(value, target, maximumDelta) {
  if (Math.abs(target - value) <= maximumDelta) return target;
  return value + Math.sign(target - value) * maximumDelta;
}

export function inwardDistanceFromEntry(position, entryPoint, entryNormal) {
  return -(
    (position.x - entryPoint.x) * entryNormal.x +
    (position.y - entryPoint.y) * entryNormal.y
  );
}

export function furnitureDepthRange(furnitureRect, entryPoint, entryNormal) {
  const corners = [
    { x: furnitureRect.x, y: furnitureRect.y },
    { x: furnitureRect.x + furnitureRect.width, y: furnitureRect.y },
    { x: furnitureRect.x, y: furnitureRect.y + furnitureRect.height },
    { x: furnitureRect.x + furnitureRect.width, y: furnitureRect.y + furnitureRect.height },
  ];
  const angle = (furnitureRect.rotationDegrees ?? 0) * Math.PI / 180;
  const cx = furnitureRect.x + furnitureRect.width / 2, cy = furnitureRect.y + furnitureRect.height / 2;
  const projections = corners.map(corner => angle ? {
    x: cx + Math.cos(angle) * (corner.x - cx) - Math.sin(angle) * (corner.y - cy),
    y: cy + Math.sin(angle) * (corner.x - cx) + Math.cos(angle) * (corner.y - cy),
  } : corner).map((corner) => inwardDistanceFromEntry(corner, entryPoint, entryNormal));
  return { near: Math.min(...projections), far: Math.max(...projections) };
}

export function crawlDepth(position, entryPoint, entryNormal, furnitureRect) {
  const range = furnitureDepthRange(furnitureRect, entryPoint, entryNormal);
  const distance = inwardDistanceFromEntry(position, entryPoint, entryNormal);
  return clamp((distance - range.near) / Math.max(0.001, range.far - range.near), 0, 1);
}

export function crawlSpeedAtDepth(depth) {
  const shapedDepth = clamp(depth, 0, 1) ** 1.35;
  return CRAWL_NEAR_SPEED + (CRAWL_DEEP_SPEED - CRAWL_NEAR_SPEED) * shapedDepth;
}

// Hiding changes speed and available space, never the familiar WASD mapping.
export function nextCrawlMotion({ facing, velocity, input, depth, dt }) {
  const inputLength = Math.hypot(input.x, input.y);
  const direction = inputLength > 0.001
    ? { x: input.x / inputLength, y: input.y / inputLength }
    : { x: 0, y: 0 };
  const targetSpeed = crawlSpeedAtDepth(depth);
  const targetVelocity = {
    x: direction.x * targetSpeed,
    y: direction.y * targetSpeed,
  };
  const acceleration = inputLength === 0 ? CRAWL_BRAKING : CRAWL_ACCELERATION;
  return {
    facing: inputLength > 0.001 ? direction : { ...facing },
    velocity: {
      x: moveTowards(velocity.x, targetVelocity.x, acceleration * dt),
      y: moveTowards(velocity.y, targetVelocity.y, acceleration * dt),
    },
    maximumSpeed: Math.abs(targetSpeed),
  };
}
