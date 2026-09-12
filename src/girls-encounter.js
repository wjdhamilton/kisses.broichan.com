import { circleTouchesSolid } from './collision-geometry.js?v=1';
import { isSightBlocked } from './restricted-wing.js?v=4-layout-refresh-1';

export const GIRLS_PROTOTYPE = Object.freeze({
  girlRadius: 14,
  girlSpeed: 88,
  fartSupply: 3,
  fartRange: 145,
  fartNearRadius: 34,
  fartSpread: 0.38,
  fartDuration: 1.8,
  reactionDuration: 0.7,
  cuddleRange: 31,
  legoRadius: 6,
  sweepRearOffset: 23,
  sweepReach: 92,
  sweepSpeed: 58,
});

export const GIRL_FUTURE_TRAITS = Object.freeze({
  elizabeth: 'reads',
  julia: 'does acrobatics in the living room',
  lucy: 'affectionately carries cats to her bedroom',
});

const normalise = vector => {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function gasVisibleDistance(origin, direction, solids = []) {
  const facing = normalise(direction);
  const step = 4;
  for (let travel = step; travel <= GIRLS_PROTOTYPE.fartRange; travel += step) {
    const point = { x: origin.x + facing.x * travel, y: origin.y + facing.y * travel };
    if (solids.some(solid => circleTouchesSolid(point.x, point.y, 7, solid))) return Math.max(0, travel - step);
  }
  return GIRLS_PROTOTYPE.fartRange;
}

export function createGirlsEncounter(config) {
  return {
    config,
    girls: config.girls.map(girl => ({
      ...girl,
      x: girl.spawn.x,
      y: girl.spawn.y,
      radius: GIRLS_PROTOTYPE.girlRadius,
      mode: 'playing',
      facing: { x: 1, y: 0 },
      speech: 'Playing with Lego…',
      speechRemaining: 0,
      reactionRemaining: 0,
      routeIndex: 0,
      exitDelay: girl.exitDelay ?? 0,
      waitingForRoute: false,
      leftPlayArea: false,
      trait: GIRL_FUTURE_TRAITS[girl.id],
    })),
    lego: config.lego.map(piece => ({
      ...piece,
      x: piece.position.x,
      y: piece.position.y,
      radius: GIRLS_PROTOTYPE.legoRadius,
      tidy: false,
    })),
    tub: { ...config.legoTub, position: { ...config.legoTub.position } },
    fartSupply: config.fartSupply ?? GIRLS_PROTOTYPE.fartSupply,
    gasClouds: [],
    cuddledBy: null,
    cuddleReleasedCount: 0,
    complete: false,
  };
}

export function girlById(encounter, id) {
  return encounter?.girls.find(girl => girl.id === id) ?? null;
}

export function girlsInPlayArea(encounter) {
  return encounter?.girls.filter(girl => !girl.leftPlayArea).length ?? 0;
}

export function legoRemaining(encounter) {
  return encounter?.lego.filter(piece => !piece.tidy).length ?? 0;
}

export function gasTouchesGirl(origin, direction, girl, solids = []) {
  const facing = normalise(direction);
  const delta = { x: girl.x - origin.x, y: girl.y - origin.y };
  const forward = delta.x * facing.x + delta.y * facing.y;
  if (forward < -girl.radius || forward > GIRLS_PROTOTYPE.fartRange + girl.radius) return false;
  const lateral = Math.abs(delta.x * -facing.y + delta.y * facing.x);
  const cloudRadius = GIRLS_PROTOTYPE.fartNearRadius + Math.max(0, forward) * GIRLS_PROTOTYPE.fartSpread;
  if (lateral > cloudRadius + girl.radius) return false;
  return !isSightBlocked(origin, { x: girl.x, y: girl.y }, solids);
}

function beginReaction(encounter, girl, message) {
  girl.mode = 'reacting';
  girl.reactionRemaining = GIRLS_PROTOTYPE.reactionDuration + girl.exitDelay;
  girl.speech = message;
  girl.speechRemaining = 2.4;
  girl.routeIndex = 0;
  girl.waitingForRoute = false;
  if (encounter.cuddledBy === girl.id) {
    encounter.cuddledBy = null;
    encounter.cuddleReleasedCount += 1;
  }
}

export function emitFart(encounter, { origin, direction, solids = [], onMessage } = {}) {
  if (!encounter || encounter.fartSupply <= 0) {
    onMessage?.('Broichan has no farts left. Press R to retry the prototype.');
    return { emitted: false, affected: [] };
  }
  const facing = normalise(direction ?? { x: -1, y: 0 });
  encounter.fartSupply -= 1;
  encounter.gasClouds.push({
    origin: { ...origin },
    direction: facing,
    age: 0,
    duration: GIRLS_PROTOTYPE.fartDuration,
    maxDistance: gasVisibleDistance(origin, facing, solids),
  });
  const affected = encounter.girls.filter(girl =>
    !girl.leftPlayArea && !['reacting', 'leaving'].includes(girl.mode)
      && (girl.id === encounter.cuddledBy || gasTouchesGirl(origin, facing, girl, solids)));
  const reactions = { elizabeth: 'Gross!', julia: 'Ew!', lucy: 'Broichan!' };
  for (const girl of affected) beginReaction(encounter, girl, reactions[girl.id] ?? 'Disgusting!');
  onMessage?.(affected.length
    ? `${affected.map(girl => girl.label).join(', ')} ${affected.length === 1 ? 'is' : 'are'} leaving the Lego.`
    : 'A green cloud drifts out, but it does not reach any of the girls.');
  return { emitted: true, affected };
}

export function tryStartCuddle(encounter, player, girlId = encounter?.config.cuddleGirlId) {
  if (!encounter?.config.cuddleEnabled || encounter.cuddledBy || encounter.fartSupply <= 0) return false;
  const girl = girlById(encounter, girlId) ?? encounter.girls.find(candidate => candidate.mode === 'playing');
  if (!girl || girl.mode !== 'playing' || distance(girl, player) > GIRLS_PROTOTYPE.cuddleRange) return false;
  girl.mode = 'cuddling';
  girl.speech = 'Cuddle time!';
  girl.speechRemaining = Infinity;
  encounter.cuddledBy = girl.id;
  return true;
}

function canGirlStand(girl, point, encounter, context) {
  if (context.isWalkable && !context.isWalkable(point, girl.radius)) return false;
  if ((context.solids ?? []).some(solid => circleTouchesSolid(point.x, point.y, girl.radius, solid))) return false;
  if (context.player && distance(point, context.player) < girl.radius + (context.player.radius ?? 14) - 0.001) return false;
  // Their authored departure is a small, staggered crowd movement. They may
  // brush past one another rather than deadlocking in a single-width exit.
  return true;
}

function advanceGirlRoute(girl, encounter, dt, context) {
  const target = encounter.config.exitRoute[girl.routeIndex];
  if (!target) {
    girl.mode = 'left';
    girl.leftPlayArea = true;
    girl.waitingForRoute = false;
    return;
  }
  const delta = { x: target.x - girl.x, y: target.y - girl.y };
  const remaining = Math.hypot(delta.x, delta.y);
  const facing = normalise(delta);
  girl.facing = facing;
  const step = Math.min(remaining, GIRLS_PROTOTYPE.girlSpeed * dt);
  const next = { x: girl.x + facing.x * step, y: girl.y + facing.y * step };
  if (!canGirlStand(girl, next, encounter, context)) {
    girl.waitingForRoute = true;
    return;
  }
  girl.waitingForRoute = false;
  girl.x = next.x;
  girl.y = next.y;
  if (remaining <= step + 0.001) girl.routeIndex += 1;
}

export function updateGirls(encounter, dt, context = {}) {
  if (!encounter) return;
  for (const cloud of encounter.gasClouds) cloud.age += dt;
  encounter.gasClouds = encounter.gasClouds.filter(cloud => cloud.age < cloud.duration);
  for (const girl of encounter.girls) {
    girl.speechRemaining = Math.max(0, girl.speechRemaining - dt);
    if (girl.mode === 'reacting') {
      girl.reactionRemaining = Math.max(0, girl.reactionRemaining - dt);
      if (girl.reactionRemaining === 0) girl.mode = 'leaving';
    }
    if (girl.mode === 'leaving') advanceGirlRoute(girl, encounter, dt, context);
  }
  if (encounter.config.cuddleEnabled && !encounter.cuddledBy) {
    tryStartCuddle(encounter, context.player, encounter.config.cuddleGirlId);
  }
}

export function sweepLego(encounter, { player, pose, dt, solids = [] } = {}) {
  if (!encounter || girlsInPlayArea(encounter) > 0 || !player || pose?.kind !== 'sweep' || Math.abs(pose.sweep) < 0.22) return 0;
  const rearDirection = normalise({ x: -player.facing.x, y: -player.facing.y });
  const rear = {
    x: player.x + rearDirection.x * GIRLS_PROTOTYPE.sweepRearOffset,
    y: player.y + rearDirection.y * GIRLS_PROTOTYPE.sweepRearOffset,
  };
  let moved = 0;
  for (const piece of encounter.lego) {
    if (piece.tidy || distance(piece, rear) > GIRLS_PROTOTYPE.sweepReach) continue;
    const distanceToTub = distance(piece, encounter.tub.position);
    const towardTub = normalise({ x: encounter.tub.position.x - piece.x, y: encounter.tub.position.y - piece.y });
    const step = Math.min(distanceToTub, GIRLS_PROTOTYPE.sweepSpeed * Math.abs(pose.sweep) * dt);
    const next = { x: piece.x + towardTub.x * step, y: piece.y + towardTub.y * step };
    if (solids.some(solid => circleTouchesSolid(next.x, next.y, piece.radius, solid))) continue;
    piece.x = next.x;
    piece.y = next.y;
    moved += step;
    if (distance(piece, encounter.tub.position) <= encounter.tub.radius - piece.radius) {
      piece.tidy = true;
      piece.x = encounter.tub.position.x;
      piece.y = encounter.tub.position.y;
    }
  }
  encounter.complete = girlsInPlayArea(encounter) === 0 && legoRemaining(encounter) === 0;
  return moved;
}
