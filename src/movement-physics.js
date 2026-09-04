export const PLAYER_MASS_KG = 25;
export const WALK_SPEED = 215;
export const SNIFF_SPEED = 100;
export const SPRINT_SPEED = 355;

const WALK_DRIVE_FORCE = 40000;
const SPRINT_DRIVE_FORCE = 18000;

export const SURFACE_PHYSICS = {
  carpet: { walkLongitudinalGrip: 2000, walkLateralGrip: 1700, sprintLongitudinalGrip: 1700, sprintLateralGrip: 820, skidDeceleration: 1100 },
  oak: { walkLongitudinalGrip: 1800, walkLateralGrip: 1100, sprintLongitudinalGrip: 1500, sprintLateralGrip: 320, skidDeceleration: 240 },
  "herringbone-oak": { walkLongitudinalGrip: 1800, walkLateralGrip: 1100, sprintLongitudinalGrip: 1500, sprintLateralGrip: 320, skidDeceleration: 240 },
  brick: { walkLongitudinalGrip: 1900, walkLateralGrip: 1500, sprintLongitudinalGrip: 1700, sprintLateralGrip: 540, skidDeceleration: 700 },
  "dark-brick": { walkLongitudinalGrip: 1850, walkLateralGrip: 1450, sprintLongitudinalGrip: 1650, sprintLateralGrip: 510, skidDeceleration: 650 },
  slate: { walkLongitudinalGrip: 1700, walkLateralGrip: 1250, sprintLongitudinalGrip: 1550, sprintLateralGrip: 430, skidDeceleration: 480 },
  "bathroom-tile": { walkLongitudinalGrip: 1650, walkLateralGrip: 1200, sprintLongitudinalGrip: 1500, sprintLateralGrip: 380, skidDeceleration: 420 },
};

function moveTowards(current, target, maximumDelta) {
  const deltaX = target.x - current.x;
  const deltaY = target.y - current.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance === 0 || distance <= maximumDelta) return { ...target };
  const scale = maximumDelta / distance;
  return { x: current.x + deltaX * scale, y: current.y + deltaY * scale };
}

function moveScalarTowards(current, target, maximumDelta) {
  if (Math.abs(target - current) <= maximumDelta) return target;
  return current + Math.sign(target - current) * maximumDelta;
}

function limitMagnitude(vector, maximum) {
  const magnitude = Math.hypot(vector.x, vector.y);
  if (magnitude <= maximum || magnitude === 0) return vector;
  const scale = maximum / magnitude;
  return { x: vector.x * scale, y: vector.y * scale };
}

// Velocity already brakes through a reversal. The body must also turn over
// time, rather than instantly pointing backwards while it still travels on.
// Walking and starting from rest retain their immediate response.
export function nextMovementFacing({ facing, input, hasMomentum, dt }) {
  const length = Math.hypot(input.x, input.y);
  if (length === 0) return { ...facing };
  const target = { x: input.x / length, y: input.y / length };
  if (!hasMomentum) return target;
  const from = Math.atan2(facing.y, facing.x);
  const to = Math.atan2(target.y, target.x);
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const maximumTurn = 14 * Math.max(0, dt);
  if (Math.abs(difference) <= maximumTurn) return target;
  const angle = from + Math.sign(difference) * maximumTurn;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

export function nextVelocity({ velocity, input, sprinting, sniffing = false, skidding = false, slowingFromSprint = false, material, dt, massKg = PLAYER_MASS_KG, woodFriction = 1 }) {
  const profile = SURFACE_PHYSICS[material] || SURFACE_PHYSICS.brick;
  // Relative to the original wood profile: tune braking and skid together,
  // without changing powered acceleration, top speed or other floor finishes.
  const friction = (material === "oak" || material === "herringbone-oak") && Number.isFinite(woodFriction)
    ? Math.max(0.25, Math.min(6, woodFriction)) : 1;
  const inputLength = Math.hypot(input.x, input.y);

  if (inputLength === 0) {
    return skidding
      ? moveTowards(velocity, { x: 0, y: 0 }, profile.skidDeceleration * friction * dt)
      : { x: 0, y: 0 };
  }

  const direction = { x: input.x / inputLength, y: input.y / inputLength };
  const targetSpeed = sprinting ? SPRINT_SPEED : sniffing ? SNIFF_SPEED : WALK_SPEED;
  // Starting ordinary walking remains immediate. Coming down from a sprint
  // retains velocity and brakes towards walking speed using the floor grip.
  if (!sprinting) {
    const target = { x: direction.x * targetSpeed, y: direction.y * targetSpeed };
    if (slowingFromSprint || Math.hypot(velocity.x, velocity.y) > targetSpeed + 0.001) {
      const reversing = velocity.x * direction.x + velocity.y * direction.y < 0;
      const deceleration = reversing ? profile.walkLongitudinalGrip : profile.skidDeceleration;
      return moveTowards(velocity, target, deceleration * friction * dt);
    }
    return target;
  }
  const driveAcceleration = (sprinting ? SPRINT_DRIVE_FORCE : WALK_DRIVE_FORCE) / massKg;
  const longitudinalGrip = sprinting ? profile.sprintLongitudinalGrip : profile.walkLongitudinalGrip;
  const lateralGrip = sprinting ? profile.sprintLateralGrip : profile.walkLateralGrip;

  const longitudinalSpeed = velocity.x * direction.x + velocity.y * direction.y;
  const longitudinalVelocity = {
    x: direction.x * longitudinalSpeed,
    y: direction.y * longitudinalSpeed,
  };
  const lateralVelocity = {
    x: velocity.x - longitudinalVelocity.x,
    y: velocity.y - longitudinalVelocity.y,
  };

  // Reversing or slowing in the direction of travel uses Broichan's stronger
  // fore-aft grip. Ordinary acceleration remains limited by his drive force.
  const isLongitudinalBraking = longitudinalSpeed < 0 || longitudinalSpeed > targetSpeed;
  const longitudinalAcceleration = isLongitudinalBraking
    ? longitudinalGrip * friction
    : Math.min(driveAcceleration, longitudinalGrip);
  const nextLongitudinalSpeed = moveScalarTowards(
    longitudinalSpeed,
    targetSpeed,
    longitudinalAcceleration * dt,
  );
  const nextLateralVelocity = moveTowards(lateralVelocity, { x: 0, y: 0 }, lateralGrip * friction * dt);

  return limitMagnitude({
    x: direction.x * nextLongitudinalSpeed + nextLateralVelocity.x,
    y: direction.y * nextLongitudinalSpeed + nextLateralVelocity.y,
  }, targetSpeed);
}
