// Physical play-circle restraint: approach, paired movement and release.
import { GIRLS_PROTOTYPE, distance, normalise, girlById, startRoute, plannedRoute, canGirlTraverse,
  isRoutePending, waitForGirlRoute, clearGirlRouteWait, cancelGirlNavigation }
  from './girls-behaviour-core.js?v=9-stilton-followups';
import { sweptCircleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';

const PLAY_CIRCLE_PROTESTS = Object.freeze({
  elizabeth: 'Go away, Broichan!',
  julia: 'Out of our game!',
  lucy: 'Not in the Lego!',
});

function* clearPushTargets(centre, radius, player, canStand) {
  const delta = { x: player.x - centre.x, y: player.y - centre.y };
  const playerDistance = Math.hypot(delta.x, delta.y);
  if (playerDistance + 1e-8 >= radius + (player.radius ?? 14)) return;

  const directAngle = playerDistance > 0.001 ? Math.atan2(delta.y, delta.x) : 0;
  const angularOffsets = [0, Math.PI / 8, -Math.PI / 8, Math.PI / 4, -Math.PI / 4,
    3 * Math.PI / 8, -3 * Math.PI / 8, Math.PI / 2, -Math.PI / 2,
    5 * Math.PI / 8, -5 * Math.PI / 8, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI];
  const targetDistance = radius + (player.radius ?? 14) + GIRLS_PROTOTYPE.playCirclePushPadding;
  for (const offset of angularOffsets) {
    const angle = directAngle + offset;
    const candidate = {
      x: centre.x + Math.cos(angle) * targetDistance,
      y: centre.y + Math.sin(angle) * targetDistance,
    };
    if (!canStand || canStand(candidate, player.radius ?? 14)) yield candidate;
  }
}

function contactPointFor(player, direction, contactDistance) {
  return { x: player.x - direction.x * contactDistance,
    y: player.y - direction.y * contactDistance };
}

function* alternateAngles(steps) {
  yield 0;
  for (let step = 1; step <= steps; step++) {
    yield step * Math.PI / 36;
    yield -step * Math.PI / 36;
  }
}

// Near a wall, a clear exit may be only a few degrees wide. Trace rays from
// the dog to the first point where his entire body clears the play circle.
function* narrowPushTargets(circle, player, alignToWalls = false) {
  const x = player.x - circle.centre.x, y = player.y - circle.centre.y;
  const radius = circle.radius + (player.radius ?? 14) + 0.02;
  const outward = Math.atan2(y, x);
  const start = alignToWalls ? Math.round(outward * 36 / Math.PI) * Math.PI / 36 : outward;
  for (const offset of alternateAngles(36)) {
    const dx = Math.cos(start + offset), dy = Math.sin(start + offset);
    const projection = x * dx + y * dy;
    const travel = Math.sqrt(projection ** 2 + radius ** 2 - x ** 2 - y ** 2) - projection;
    yield { x: player.x + dx * travel, y: player.y + dy * travel };
  }
}

function solidPathClear(from, to, radius, solids = []) {
  return !solids.some(solid => sweptCircleTouchesSolid(from, to, radius, solid));
}

function playerPathClear(player, target, girl, { canPlayerStand, solids }) {
  if (!canPlayerStand) return true;
  if (!solidPathClear(player, target, player.radius ?? 14, solids)) return false;
  const samples = Math.max(1, Math.ceil(distance(player, target) / 3));
  for (let i = 1; i <= samples; i++) {
    const amount = i / samples;
    if (!canPlayerStand({ x: player.x + (target.x - player.x) * amount,
      y: player.y + (target.y - player.y) * amount }, player.radius ?? 14, girl.id)) return false;
  }
  return true;
}

function* pushGrips(direction, distance, sideways) {
  if (!sideways) {
    yield { direction, distance };
    return;
  }
  const heading = Math.atan2(direction.y, direction.x);
  // At the wall a girl can lean in from the dog's flank and sidestep with
  // him. His movement can follow the wall even when her body cannot fit behind him.
  for (const reach of [0, 6, 12, 18]) {
    for (const angle of alternateAngles(24)) {
      yield { direction: { x: Math.cos(heading + angle), y: Math.sin(heading + angle) },
        distance: distance + reach };
    }
  }
}

// Prefer a pushing side the girl can actually reach, rather than choosing
// only Broichan's exit and then searching the whole house for a boxed-in handhold.
// The original outward direction wins whenever both actors have a clear path.
function choosePushApproach(encounter, player, girl, context, { sideways = false, avoided = [] } = {}) {
  const circle = encounter.playCircle;
  const radius = player.radius ?? 14;
  const contactDistance = girl.radius + radius - GIRLS_PROTOTYPE.playCircleContactOverlap;
  const canStand = point => !context.canPlayerStand || context.canPlayerStand(point, radius, girl.id);
  const pairContext = { ...context, ignorePlayerForGirlId: girl.id };
  let routed = null;
  function* targets() {
    if (!sideways) yield* clearPushTargets(circle.centre, circle.radius, player, canStand);
    yield* narrowPushTargets(circle, player, sideways);
  }
  for (const target of targets()) {
    if (!canStand(target) || avoided.some(failed => failed.target && distance(target, failed.target) < 4)) continue;
    const direction = normalise({ x: target.x - player.x, y: target.y - player.y });
    if (!playerPathClear(player, target, girl, context)) continue;
    for (const grip of pushGrips(direction, contactDistance, sideways)) {
      const contact = contactPointFor(player, grip.direction, grip.distance);
      if (avoided.some(failed => distance(contact, failed.contact) < 4)
        || !canGirlTraverse(girl, contact, contact, encounter, context)) continue;
      const direct = canGirlTraverse(girl, girl, contact, encounter, context);
      if (!direct && routed) continue;
      const girlTarget = contactPointFor(target, grip.direction, grip.distance);
      if (!solidPathClear(contact, girlTarget, girl.radius, context.solids)
        || !canGirlTraverse(girl, contact, girlTarget, encounter, pairContext)
        || (context.gripClear && (!context.gripClear(contact, player)
          || !context.gripClear(girlTarget, target)))) continue;
      const plan = { target, direction, grip };
      if (direct) return plan;
      routed = plan;
    }
  }
  return routed;
}

/**
 * Before the opening fart, an available girl claims an intruding Broichan and
 * approaches him. Actual paired motion is advanced by updatePlayCirclePush().
 */
export function beginPlayCirclePush(encounter, player, context = {}) {
  const { canStand, onMessage, movementHeld = false } = context;
  if (player?.jump || player?.furnitureSurface) return { started: false };
  const circle = encounter?.playCircle;
  if (circle && player && encounter.playCircleMustExit) {
    const outside = distance(player, circle.centre) + 1e-8 >= circle.radius + (player.radius ?? 14);
    // Release briefly so a blocked approach never locks the controls forever.
    // Keep allowing an outward escape, then retry anyone still inside without
    // requiring movement, stopping, or another boundary crossing.
    const outward = (player.x - circle.centre.x) * (player.velocity?.x ?? 0)
      + (player.y - circle.centre.y) * (player.velocity?.y ?? 0);
    if (!outside && (encounter.playCircleReleaseRemaining > 0 || (movementHeld && outward > 0))) return { started: false };
    encounter.playCircleMustExit = false;
    if (outside) return { started: false };
  }
  const playingGirls = encounter?.girls.filter(girl => !girl.leftPlayArea && girl.mode === 'playing') ?? [];
  if (!circle || !player || distance(player, circle.centre) + 1e-8 >= circle.radius + (player.radius ?? 14)
    || encounter.playCirclePush || encounter.playCircleReleaseRemaining > 0
    || playingGirls.length === 0) return { started: false };

  const failures = encounter.playCircleFailures;
  const samePosition = failures && distance(player, failures.position) < 2;
  const tried = samePosition ? failures.girlIds : [];
  const ordered = [...playingGirls].sort((left, right) =>
    Number(tried.includes(left.id)) - Number(tried.includes(right.id)) || distance(left, player) - distance(right, player));
  let girl = ordered[0], plan = null;
  if (context.canPlayerStand) {
    for (const sideways of [false, true]) {
      for (const candidate of ordered) {
        const avoided = samePosition ? failures.grips?.[candidate.id] : [];
        const approach = choosePushApproach(encounter, player, candidate, context, { sideways, avoided });
        if (!approach) continue;
        girl = candidate;
        plan = approach;
        break;
      }
      if (plan) break;
    }
    if (!plan) {
      // A live blocker may clear and old grips are then worth trying again.
      // The girls retry independently of Broichan's input.
      encounter.playCircleFailures = null;
      encounter.playCircleReleaseRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
      return { started: false };
    }
  }
  const target = plan?.target ?? clearPushTargets(circle.centre, circle.radius, player,
    (point, radius) => !canStand || canStand(point, radius, girl.id)).next().value;
  if (!target) return { started: false };

  const direction = plan?.direction ?? normalise({ x: target.x - player.x, y: target.y - player.y });
  const speech = PLAY_CIRCLE_PROTESTS[girl.id] ?? 'Go away, Broichan!';
  encounter.playCirclePush = {
    girlId: girl.id,
    phase: 'approaching',
    target,
    direction,
    grip: plan?.grip,
    returnPosition: { x: girl.x, y: girl.y },
    returnFacing: { ...girl.facing },
    blockedFor: 0,
    approachRoute: null,
    approachIndex: 0,
    approachReplanRemaining: 0,
    approachSelected: Boolean(plan),
    approachIdleFor: 0,
    contacted: false,
    moved: 0,
  };
  cancelGirlNavigation(girl);
  girl.mode = 'restraining';
  girl.speech = speech;
  girl.speechRemaining = 2.4;
  encounter.playCircleIntrusions += 1;
  onMessage?.(`${girl.label} is coming to push Broichan out of the Lego game.`);
  return { started: true, girl, target, direction };
}

export function girlsRestrainingPlayer(encounter) {
  return Boolean(encounter?.playCirclePush);
}

function recordPlayCircleRelease(encounter, player, girl, push, finished, context) {
  const released = {
    girlId: girl.id,
    finished,
    aborted: !finished,
    contacted: push.contacted,
    moved: push.moved,
    position: { x: player.x, y: player.y },
  };
  encounter.lastPlayCircleRelease = released;
  if (finished) encounter.playCirclePushFinishedCount = (encounter.playCirclePushFinishedCount ?? 0) + 1;
  context.onPlayCircleReleased?.(released, girl);
  return released;
}

function finishPlayCirclePush(encounter, player, girl, push, context) {
  encounter.playCirclePush = null;
  encounter.playCircleFailures = null;
  player.velocity = { x: 0, y: 0 };
  girl.playReturnFacing = push.returnFacing;
  girl.speech = 'Stay out of our game!';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'returning-from-push', [push.returnPosition]);
  context.onMessage?.(`${girl.label} releases Broichan outside the play circle.`);
  return recordPlayCircleRelease(encounter, player, girl, push, true, context);
}

function abortBlockedPlayCirclePush(encounter, player, girl, push, context) {
  encounter.playCirclePush = null;
  encounter.playCircleReleaseRemaining = GIRLS_PROTOTYPE.playCircleReleaseGrace;
  encounter.playCircleMustExit = true;
  const previous = encounter.playCircleFailures;
  const samePosition = previous && distance(player, previous.position) < 2;
  const girlIds = samePosition ? previous.girlIds : [];
  const grips = samePosition ? previous.grips ?? {} : {};
  const exhausted = encounter.girls.filter(candidate => !candidate.leftPlayArea)
    .every(candidate => girlIds.includes(candidate.id) || candidate.id === girl.id);
  const failedGrip = { contact: contactPointFor(player, push.grip.direction, push.grip.distance),
    target: push.phase === 'pushing' ? push.target : null };
  encounter.playCircleFailures = { position: { x: player.x, y: player.y },
    girlIds: exhausted ? [girl.id] : [...new Set([...girlIds, girl.id])],
    grips: { ...grips, [girl.id]: [...(grips[girl.id] ?? []), failedGrip].slice(-6) } };
  player.velocity = { x: 0, y: 0 };
  girl.playReturnFacing = push.returnFacing;
  girl.speech = 'I’ll try the other side.';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'returning-from-push', [push.returnPosition]);
  context.onMessage?.(`${girl.label} lets go because the way out is blocked. The girls will try another angle.`);
  return recordPlayCircleRelease(encounter, player, girl, push, false, context);
}

function waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context) {
  push.blockedFor = (push.blockedFor ?? 0) + dt;
  if (push.blockedFor < GIRLS_PROTOTYPE.playCircleBlockedAbortDelay) {
    return { active: true, moved: 0, waiting: true };
  }
  const released = abortBlockedPlayCirclePush(encounter, player, girl, push, context);
  return { active: false, moved: 0, waiting: false, aborted: true, released };
}

function pushedClearOfPlayCircle(encounter, player, push) {
  const circle = encounter.playCircle;
  // The padded route target only chooses a safe exit direction. Actual
  // contact and displacement completely beyond the circle finish the shove,
  // even if another body would block the last few units of that target.
  return Boolean(circle && push.contacted && push.moved > 0
    && distance(player, circle.centre) + 1e-8 >= circle.radius + (player.radius ?? 14));
}

/** Move the restraining girl into contact, then move both actors together. */
export function updatePlayCirclePush(encounter, dt, context = {}) {
  const push = encounter?.playCirclePush;
  const player = context.player;
  const girl = push ? girlById(encounter, push.girlId) : null;
  if (!push || !player || !girl || girl.mode !== 'restraining') return { active: false, moved: 0 };

  const contactDistance = girl.radius + (player.radius ?? 14) - GIRLS_PROTOTYPE.playCircleContactOverlap;
  push.grip ??= { direction: push.direction, distance: contactDistance };
  player.velocity = { x: 0, y: 0 };

  if (push.phase === 'approaching') {
    if (!push.approachSelected) {
      const plan = choosePushApproach(encounter, player, girl, context);
      if (plan) {
        push.target = plan.target;
        push.direction = plan.direction;
        push.grip = plan.grip;
      }
      push.approachSelected = true;
    }
    push.approachIdleFor = (push.approachIdleFor ?? 0) + dt;
    if (push.approachIdleFor + 1e-9 >= GIRLS_PROTOTYPE.playCircleApproachWaitLimit) {
      const released = abortBlockedPlayCirclePush(encounter, player, girl, push, context);
      return { active: false, moved: 0, waiting: false, aborted: true, released };
    }
    let contactPoint = contactPointFor(player, push.grip.direction, push.grip.distance);
    if (push.approachPendingPoint) {
      if (distance(push.approachPendingPoint, contactPoint) > 1) {
        girl.navigationGeneration = (girl.navigationGeneration ?? 0) + 1;
        push.approachPendingPoint = null;
      } else contactPoint = push.approachPendingPoint;
    }
    push.approachReplanRemaining = Math.max(0, push.approachReplanRemaining - dt);
    if (!push.approachRoute && push.approachReplanRemaining === 0) {
      // Walk around Broichan to the pushing side. Ignoring his body here
      // allowed a failed approach to leave the two collision circles overlapped.
      const route = plannedRoute(context, girl, contactPoint, { connector: 'direct' });
      if (isRoutePending(route)) {
        push.approachPendingPoint = { ...contactPoint };
        waitForGirlRoute(girl, 'play-circle');
        return { active: true, moved: 0, waiting: true, planning: true };
      }
      push.approachPendingPoint = null;
      clearGirlRouteWait(girl, 'play-circle');
      push.approachRoute = route;
      push.approachIndex = 0;
      push.approachReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
      girl.waitingForRoute = !route;
    }
    if (push.approachRoute?.length === 0 && distance(girl, contactPoint) <= 0.001) {
      push.phase = 'pushing';
      push.contacted = true;
      girl.facing = { ...push.grip.direction };
      return { active: true, moved: 0 };
    }
    const waypoint = push.approachRoute?.[push.approachIndex];
    if (!waypoint) return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context);
    const delta = { x: waypoint.x - girl.x, y: waypoint.y - girl.y };
    const remaining = Math.hypot(delta.x, delta.y);
    const direction = normalise(delta);
    const step = Math.min(remaining, GIRLS_PROTOTYPE.playCircleApproachSpeed * dt);
    const next = { x: girl.x + direction.x * step, y: girl.y + direction.y * step };
    girl.facing = direction;
    if (canGirlTraverse(girl, girl, next, encounter, context)) {
      push.blockedFor = 0;
      if (distance(girl, next) > 0.0001) push.approachIdleFor = 0;
      girl.waitingForRoute = false;
      girl.x = next.x;
      girl.y = next.y;
      if (remaining <= step + 0.001) push.approachIndex += 1;
      if (distance(girl, contactPoint) <= 0.001) {
        push.phase = 'pushing';
        push.contacted = true;
        girl.facing = { ...push.grip.direction };
        context.onMessage?.(`${girl.label} has hold of Broichan and is pushing him out.`);
      }
      return { active: true, moved: 0 };
    }
    push.approachRoute = null;
    return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context);
  }

  const delta = { x: push.target.x - player.x, y: push.target.y - player.y };
  const remaining = Math.hypot(delta.x, delta.y);
  if (pushedClearOfPlayCircle(encounter, player, push) || remaining <= 0.001) {
    const released = finishPlayCirclePush(encounter, player, girl, push, context);
    return { active: false, moved: 0, finished: true, released };
  }
  const direction = normalise(delta);
  const step = Math.min(remaining, GIRLS_PROTOTYPE.playCirclePushSpeed * dt);
  const nextPlayer = { x: player.x + direction.x * step, y: player.y + direction.y * step };
  const nextGirl = contactPointFor(nextPlayer, push.grip.direction, push.grip.distance);
  const playerClear = playerPathClear(player, nextPlayer, girl, context);
  const girlClear = canGirlTraverse(girl, girl, nextGirl, encounter, { ...context, ignorePlayerForGirlId: girl.id });
  if (!playerClear || !girlClear || (context.gripClear && !context.gripClear(nextGirl, nextPlayer))) {
    return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context);
  }

  push.blockedFor = 0;
  push.contacted = true;
  push.moved = (push.moved ?? 0) + step;
  player.x = nextPlayer.x;
  player.y = nextPlayer.y;
  player.facing = { ...direction };
  player.velocity = { x: direction.x * GIRLS_PROTOTYPE.playCirclePushSpeed,
    y: direction.y * GIRLS_PROTOTYPE.playCirclePushSpeed };
  girl.x = nextGirl.x;
  girl.y = nextGirl.y;
  girl.facing = { ...push.grip.direction };
  if (pushedClearOfPlayCircle(encounter, player, push) || remaining <= step + 0.001) {
    const released = finishPlayCirclePush(encounter, player, girl, push, context);
    return { active: false, moved: step, finished: true, released };
  }
  return { active: true, moved: step };
}
