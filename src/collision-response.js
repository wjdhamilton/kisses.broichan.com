import { SPRINT_SPEED } from './movement-physics.js?v=92-running-turns';

export const IMPACT_RESPONSE_MIN_SPEED = 236;
// tan(45°) = 1: only impacts within ±45° of the obstacle normal can stun.
export const DIRECT_IMPACT_MAX_TANGENT_RATIO = 1;
export const DIRECT_IMPACT_RECOVERY_SECONDS = 0.72;
export const DIRECT_IMPACT_BOUNCE_SECONDS = 0.16;

const TANGENT_RETENTION = {
  carpet: 0.58,
  oak: 0.9,
  "herringbone-oak": 0.9,
  brick: 0.74,
  "dark-brick": 0.72,
  slate: 0.8,
  "bathroom-tile": 0.84,
};

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function collisionResponse({ velocity, normal, material = "brick", massKg = 25 }) {
  const normalLength = Math.hypot(normal.x, normal.y);
  if (normalLength === 0) throw new RangeError("Collision normal must have a direction.");

  const unitNormal = { x: normal.x / normalLength, y: normal.y / normalLength };
  const normalDot = velocity.x * unitNormal.x + velocity.y * unitNormal.y;
  const normalSpeed = Math.max(0, -normalDot);
  const normalVelocity = { x: unitNormal.x * normalDot, y: unitNormal.y * normalDot };
  const tangentVelocity = {
    x: velocity.x - normalVelocity.x,
    y: velocity.y - normalVelocity.y,
  };
  const tangentSpeed = Math.hypot(tangentVelocity.x, tangentVelocity.y);
  const tangentRatio = tangentSpeed / Math.max(normalSpeed, 0.001);
  const impactMomentum = normalSpeed * massKg;
  // Allow floating-point rounding when the sprint cap is reached diagonally.
  const atFullSpeed = Math.hypot(velocity.x, velocity.y) >= SPRINT_SPEED - 1e-6;
  const direct = atFullSpeed && normalSpeed > 0 && tangentRatio <= DIRECT_IMPACT_MAX_TANGENT_RATIO;

  const tangentRetention = TANGENT_RETENTION[material] ?? TANGENT_RETENTION.brick;
  const reboundRatio = direct ? 0.24 : clamp(0.08 + normalSpeed / 2400, 0.08, 0.2);
  return {
    velocity: {
      x: tangentVelocity.x * tangentRetention + unitNormal.x * normalSpeed * reboundRatio,
      y: tangentVelocity.y * tangentRetention + unitNormal.y * normalSpeed * reboundRatio,
    },
    direct,
    normalSpeed,
    tangentSpeed,
    tangentRatio,
    impactMomentum,
    tangentRetention,
    reboundRatio,
  };
}

// A walking glance keeps the component along the furniture face. Impacts
// within roughly 27 degrees of the surface normal stop at the point of contact.
export function walkingSlide(displacement, normal) {
  const inward = -(displacement.x * normal.x + displacement.y * normal.y);
  if (inward <= 0) return null;
  const tangent = {
    x: displacement.x + normal.x * inward,
    y: displacement.y + normal.y * inward,
  };
  return Math.hypot(tangent.x, tangent.y) > inward * 0.5 ? tangent : null;
}
