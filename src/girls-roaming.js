// Optional whole-house roaming, furniture seating, couch routines and the
// mess created during real travel. Mandatory route completion stays in the
// encounter coordinator so its state-transition order remains explicit.
import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';
import { activeCatFurnitureSpot, releaseCatReservation } from './cat-system.js?v=20-character-fart';
import { GIRLS_PROTOTYPE, distance, normalise, startRoute, plannedRoute, canGirlStand,
  isRoutePending, waitForGirlRoute, clearGirlRouteWait, cancelGirlNavigation }
  from './girls-behaviour-core.js?v=9-stilton-followups';

function randomUnit(encounter) {
  const value = Number(encounter.random());
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0.5;
}

export function resetRoamTimer(girl, encounter) {
  const spread = GIRLS_PROTOTYPE.roamPauseMax - GIRLS_PROTOTYPE.roamPauseMin;
  girl.roamActivityRemaining = GIRLS_PROTOTYPE.roamPauseMin + randomUnit(encounter) * spread;
}

function beginCouchAcrobatics(girl, encounter, context) {
  const couch = encounter.config.couchAcrobatics;
  if (!couch || !(couch.girlIds ?? ['julia']).includes(girl.id)) return false;
  if (context.seatAvailable?.(couch.furnitureId) === false) return false;
  if (randomUnit(encounter) >= (couch.chance ?? 0.24)) return false;
  girl.pendingRoamRoute = { kind: 'couch', goal: { ...couch.approach }, couch };
  return pollRoamRoute(girl, encounter, context);
}

function seatOccupied(girl, encounter, seat, context) {
  return encounter.girls.some(other => other.id !== girl.id
    && other.seat?.furnitureId === seat.furnitureId)
    || Boolean(context.cats?.cats.some(cat => cat.surface === 'furniture'
      && activeCatFurnitureSpot(cat)?.furnitureId === seat.furnitureId));
}

function seatPathClear(girl, seat, approach, context) {
  for (let step = 1; step <= 8; step += 1) {
    const fraction = step / 8;
    const point = {
      x: approach.x + (seat.point.x - approach.x) * fraction,
      y: approach.y + (seat.point.y - approach.y) * fraction,
    };
    if ((context.solids ?? []).some(solid => solid.id !== seat.furnitureId
      && circleTouchesSolid(point.x, point.y, girl.radius, solid))) return false;
  }
  return true;
}

function beginFurnitureSit(girl, encounter, context) {
  const seats = encounter.config.seats?.[girl.id] ?? [];
  if (!seats.length || randomUnit(encounter) >= (encounter.config.furnitureSitChance
    ?? GIRLS_PROTOTYPE.furnitureSitChance)) return false;
  const start = Math.floor(randomUnit(encounter) * seats.length);
  for (let offset = 0; offset < seats.length; offset += 1) {
    const candidate = seats[(start + offset) % seats.length];
    if (context.seatAvailable && !context.seatAvailable(candidate.furnitureId)) continue;
    if (seatOccupied(girl, encounter, candidate, context)) continue;
    for (const approach of candidate.approaches) {
      if (!canGirlStand(girl, approach, encounter, context)) continue;
      if (!seatPathClear(girl, candidate, approach, context)) continue;
      girl.pendingRoamRoute = { kind: 'seat', goal: { ...approach }, candidate };
      if (pollRoamRoute(girl, encounter, context)) return true;
    }
  }
  return false;
}

function pollRoamRoute(girl, encounter, context) {
  const request = girl.pendingRoamRoute;
  if (!request) return false;
  if ((request.kind === 'seat' && (seatOccupied(girl, encounter, request.candidate, context)
      || context.seatAvailable?.(request.candidate.furnitureId) === false))
    || (request.kind === 'couch' && context.seatAvailable?.(request.couch.furnitureId) === false)
    || (request.kind !== 'visit' && context.cuddleChaseAggressive)) {
    cancelGirlNavigation(girl);
    resetRoamTimer(girl, encounter);
    return false;
  }
  const route = plannedRoute(context, girl, request.goal);
  if (isRoutePending(route)) {
    waitForGirlRoute(girl, 'roam');
    return true;
  }
  girl.pendingRoamRoute = null;
  clearGirlRouteWait(girl, 'roam');
  if (!route) { resetRoamTimer(girl, encounter); return false; }
  if (request.kind === 'couch') {
    const couch = request.couch;
    girl.acrobatics = { approach: { ...couch.approach }, seated: { ...couch.seated },
      stand: { ...couch.stand }, direction: normalise(couch.direction ?? { x: 0, y: 1 }),
      elapsed: 0, progress: 0, blockedFor: 0 };
    girl.speech = 'I’m going over the sofa!'; girl.speechRemaining = 1.8;
    startRoute(girl, 'approaching-couch', route);
  } else if (request.kind === 'seat') {
    const candidate = request.candidate;
    girl.seat = { furnitureId: candidate.furnitureId, point: { ...candidate.point },
      facing: candidate.facing ?? normalise({ x: request.goal.x - candidate.point.x, y: request.goal.y - candidate.point.y }),
      approach: { ...request.goal }, approaches: candidate.approaches.map(point => ({ ...point })),
      elapsed: 0, remaining: GIRLS_PROTOTYPE.furnitureSitMin + randomUnit(encounter)
        * (GIRLS_PROTOTYPE.furnitureSitMax - GIRLS_PROTOTYPE.furnitureSitMin) };
    girl.speech = 'A little sit down.'; girl.speechRemaining = 1.4;
    startRoute(girl, 'approaching-seat', route);
  } else {
    girl.roamTargetLabel = request.target.label;
    girl.speech = `Off to ${request.target.label}.`; girl.speechRemaining = 1.5;
    startRoute(girl, 'roaming-to-destination', route);
  }
  return true;
}

export function beginSeatExit(girl) {
  if (!girl.seat) return false;
  if (girl.mode === 'climbing-off-seat') return true;
  girl.mode = 'climbing-off-seat';
  girl.seat.elapsed = 0;
  return true;
}

export function advanceFurnitureSit(girl, encounter, dt, context) {
  const seat = girl.seat;
  if (!seat) { girl.mode = 'mischief'; return; }
  if (girl.mode === 'seated-on-furniture') {
    seat.remaining = Math.max(0, seat.remaining - dt);
    if (seat.remaining === 0 || seatOccupied(girl, encounter, seat, context)) beginSeatExit(girl);
    return;
  }
  if (girl.mode === 'climbing-off-seat' && !canGirlStand(girl, seat.approach, encounter, context)) {
    const alternative = seat.elapsed === 0 && seat.approaches.find(point => canGirlStand(girl, point, encounter, context)
      && seatPathClear(girl, seat, point, context));
    if (alternative) seat.approach = { ...alternative };
    else {
      girl.waitingForRoute = true;
      girl.blockedById = context.blockerAt?.(girl, seat.approach)?.id ?? 'geometry';
      return;
    }
  }
  const climbingOn = girl.mode === 'climbing-onto-seat';
  const target = climbingOn ? seat.point : seat.approach;
  const from = climbingOn ? seat.approach : seat.point;
  if (climbingOn && (seatOccupied(girl, encounter, seat, context)
    || context.blockerAt?.(girl, target))) {
    girl.seat = null;
    girl.mode = 'mischief';
    resetRoamTimer(girl, encounter);
    return;
  }
  seat.elapsed = Math.min(GIRLS_PROTOTYPE.furnitureClimbSeconds, seat.elapsed + dt);
  const fraction = seat.elapsed / GIRLS_PROTOTYPE.furnitureClimbSeconds;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const next = { x: from.x + (target.x - from.x) * eased,
    y: from.y + (target.y - from.y) * eased };
  const blocker = context.blockerAt?.(girl, next);
  if (blocker) {
    seat.elapsed = Math.max(0, seat.elapsed - dt);
    girl.waitingForRoute = true;
    girl.blockedById = blocker.id;
    return;
  }
  girl.x = next.x;
  girl.y = next.y;
  const travel = Math.atan2(target.y - from.y, target.x - from.x);
  const outward = seat.facing ?? normalise({ x: seat.approach.x - seat.point.x, y: seat.approach.y - seat.point.y });
  const toSeat = Math.atan2(outward.y, outward.x) - travel;
  const turn = Math.atan2(Math.sin(toSeat), Math.cos(toSeat));
  const heading = travel + turn * (climbingOn ? eased : 1 - eased);
  girl.facing = { x: Math.cos(heading), y: Math.sin(heading) };
  girl.waitingForRoute = false;
  girl.blockedById = null;
  if (fraction < 1) return;
  if (climbingOn) {
    girl.mode = 'seated-on-furniture';
    girl.facing = { ...outward };
    girl.speech = 'Comfy.';
    girl.speechRemaining = 1.2;
  } else {
    const pendingRoute = seat.pendingRoute;
    const pendingOrigin = seat.pendingOrigin;
    if (pendingRoute) {
      const route = pendingOrigin && distance(girl, pendingOrigin) > 0.001
        ? plannedRoute(context, girl, pendingRoute[pendingRoute.length - 1]) : pendingRoute;
      if (isRoutePending(route)) {
        waitForGirlRoute(girl, 'cat-landing');
        return;
      }
      clearGirlRouteWait(girl, 'cat-landing');
      girl.seat = null;
      if (route) startRoute(girl, 'going-to-cat', route);
      else {
        releaseCatReservation(context.cats, girl.catTask?.targetCatId);
        girl.catTask = null;
        girl.mode = 'mischief';
        girl.speech = 'I can’t find a way through.';
        girl.speechRemaining = 1.8;
        resetRoamTimer(girl, encounter);
        context.onLucyRouteBlocked?.();
      }
    }
    else { girl.seat = null; girl.mode = 'mischief'; resetRoamTimer(girl, encounter); }
  }
}

export function beginRoamActivity(girl, encounter, context) {
  if (girl.pendingRoamRoute) return pollRoamRoute(girl, encounter, context);
  if (girl.pendingNavigationPurpose) return false;
  if (!context.cuddleChaseAggressive) {
    if (beginCouchAcrobatics(girl, encounter, context)) return true;
    if (beginFurnitureSit(girl, encounter, context)) return true;
  }
  const targets = (encounter.config.roamTargets ?? [])
    .filter(target => target.id !== girl.roamTargetId && distance(girl, target.position) > 80);
  if (!targets.length) {
    resetRoamTimer(girl, encounter);
    return false;
  }
  const target = targets[Math.floor(randomUnit(encounter) * targets.length)];
  // Even a destination rejected before departure should not be selected
  // repeatedly while another actor keeps occupying it.
  girl.roamTargetId = target.id;
  girl.pendingRoamRoute = { kind: 'visit', goal: { ...target.position }, target };
  return pollRoamRoute(girl, encounter, context);
}

function chooseWander(girl, encounter) {
  const angle = randomUnit(encounter) * Math.PI * 2;
  girl.wanderDirection = { x: Math.cos(angle), y: Math.sin(angle) };
  girl.wanderRemaining = 0.7 + randomUnit(encounter) * 1.8;
  girl.wanderPause = randomUnit(encounter) < 0.22 ? 0.25 + randomUnit(encounter) * 0.75 : 0;
}

export function recordGirlTravel(girl, encounter, step, context) {
  girl.wanderDistanceTravelled += step;
  if (girl.messDropRemaining <= 0) return;
  if (girl.messDropDistanceRemaining == null) {
    const spread = GIRLS_PROTOTYPE.messDropMaxDistance - GIRLS_PROTOTYPE.messDropMinDistance;
    girl.messDropDistanceRemaining = GIRLS_PROTOTYPE.messDropMinDistance + randomUnit(encounter) * spread;
  }
  girl.messDropDistanceRemaining -= step;
  if (girl.messDropDistanceRemaining <= 0) {
    girl.messDropRemaining -= 1;
    encounter.messCreatedCount += 1;
    context.onGirlDropsMess?.(girl, encounter.messCreatedCount);
    girl.messDropDistanceRemaining = null;
  }
}

export function advanceGirlWander(girl, encounter, dt, context) {
  const trafficTarget = girl.pendingChaseRoute?.target ?? girl.pendingRoamRoute?.goal
    ?? girl.pendingCatApproach?.candidates[girl.pendingCatApproach.index]
    ?? (girl.pendingNavigationPurpose === 'lego' ? girl.spawn : null)
    ?? (girl.wanderPause <= 0 && girl.wanderRemaining > 0
      ? { x: girl.x + girl.wanderDirection.x * GIRLS_PROTOTYPE.girlSpeed,
        y: girl.y + girl.wanderDirection.y * GIRLS_PROTOTYPE.girlSpeed } : null);
  if (context.trafficStep?.(girl, trafficTarget, dt, GIRLS_PROTOTYPE.girlSpeed * .62)) return;
  if (girl.pendingRoamRoute) { pollRoamRoute(girl, encounter, context); return; }
  if (girl.pendingNavigationPurpose) return;
  girl.roamActivityRemaining = Math.max(0, girl.roamActivityRemaining - dt);
  if (girl.roamActivityRemaining === 0 && beginRoamActivity(girl, encounter, context)) return;
  if (girl.wanderPause > 0) {
    girl.wanderPause = Math.max(0, girl.wanderPause - dt);
    return;
  }
  if (girl.wanderRemaining <= 0) chooseWander(girl, encounter);
  const step = GIRLS_PROTOTYPE.girlSpeed * 0.62 * dt;
  const next = {
    x: girl.x + girl.wanderDirection.x * step,
    y: girl.y + girl.wanderDirection.y * step,
  };
  if (!canGirlStand(girl, next, encounter, context)) {
    girl.wanderRemaining = 0;
    girl.wanderPause = 0.08;
    return;
  }
  girl.facing = { ...girl.wanderDirection };
  girl.x = next.x;
  girl.y = next.y;
  recordGirlTravel(girl, encounter, step, context);
  girl.wanderRemaining = Math.max(0, girl.wanderRemaining - dt);
}

function couchRecoveryPoint(girl, encounter, routine, context) {
  const clearance = GIRLS_PROTOTYPE.girlRadius * 2 + 4;
  const directions = [
    { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
    { x: Math.SQRT1_2, y: Math.SQRT1_2 }, { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
    { x: Math.SQRT1_2, y: -Math.SQRT1_2 }, { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
  ];
  const candidates = [{ ...routine.approach }, { ...routine.stand }];
  for (const anchor of [routine.approach, routine.stand]) {
    for (const multiplier of [1, 1.5, 2]) {
      for (const direction of directions) {
        candidates.push({
          x: anchor.x + direction.x * clearance * multiplier,
          y: anchor.y + direction.y * clearance * multiplier,
        });
      }
    }
  }
  return candidates.find(point => canGirlStand(girl, point, encounter, context)
    && !(context.blockerAt?.(girl, point) ?? null)) ?? null;
}

function waitForCouchRouteOrAbort(girl, encounter, routine, dt, context, blocker = null) {
  routine.blockedFor = (routine.blockedFor ?? 0) + dt;
  girl.waitingForRoute = true;
  girl.blockedById = blocker?.id ?? 'geometry';
  if (routine.blockedFor < GIRLS_PROTOTYPE.couchBlockedAbortDelay) return;
  const recovery = couchRecoveryPoint(girl, encounter, routine, context);
  if (!recovery) return;
  girl.x = recovery.x;
  girl.y = recovery.y;
  girl.mode = 'mischief';
  girl.acrobatics = null;
  girl.route = null;
  girl.routeIndex = 0;
  girl.routeTarget = null;
  girl.routeReplanRemaining = 0;
  girl.waitingForRoute = false;
  girl.blockedById = null;
  girl.blockedFor = 0;
  girl.speech = 'I’ll try that later.';
  girl.speechRemaining = 1.5;
  resetRoamTimer(girl, encounter);
}

export function advanceCouchAcrobatics(girl, encounter, dt, context) {
  const routine = girl.acrobatics;
  if (!routine) {
    girl.mode = 'mischief';
    resetRoamTimer(girl, encounter);
    return;
  }
  if (girl.mode === 'couch-flipping') {
    const nextElapsed = Math.min(GIRLS_PROTOTYPE.couchFlipDuration, routine.elapsed + dt);
    const nextProgress = nextElapsed / GIRLS_PROTOTYPE.couchFlipDuration;
    const eased = nextProgress * nextProgress * (3 - 2 * nextProgress);
    const next = {
      x: routine.approach.x + (routine.seated.x - routine.approach.x) * eased,
      y: routine.approach.y + (routine.seated.y - routine.approach.y) * eased,
    };
    const blocker = context.blockerAt?.(girl, next) ?? null;
    if (blocker) {
      waitForCouchRouteOrAbort(girl, encounter, routine, dt, context, blocker);
      return;
    }
    girl.waitingForRoute = false;
    girl.blockedById = null;
    routine.blockedFor = 0;
    routine.elapsed = nextElapsed;
    routine.progress = nextProgress;
    girl.x = next.x;
    girl.y = next.y;
    girl.facing = { ...routine.direction };
    if (routine.progress >= 1) {
      girl.mode = 'couch-sitting';
      routine.elapsed = 0;
      girl.speech = 'Ta-da!';
      girl.speechRemaining = 1.2;
    }
    return;
  }
  if (girl.mode === 'couch-sitting') {
    routine.elapsed += dt;
    if (routine.elapsed < GIRLS_PROTOTYPE.couchSitDuration) return;
    if (!canGirlStand(girl, routine.stand, encounter, context)) {
      const blocker = context.blockerAt?.(girl, routine.stand) ?? null;
      waitForCouchRouteOrAbort(girl, encounter, routine, dt, context, blocker);
      return;
    }
    girl.waitingForRoute = false;
    girl.blockedById = null;
    routine.blockedFor = 0;
    girl.mode = 'couch-standing-up';
    routine.elapsed = 0;
    return;
  }
  if (girl.mode === 'couch-standing-up') {
    const nextElapsed = Math.min(GIRLS_PROTOTYPE.couchStandDuration, routine.elapsed + dt);
    const nextProgress = nextElapsed / GIRLS_PROTOTYPE.couchStandDuration;
    const eased = nextProgress * nextProgress * (3 - 2 * nextProgress);
    const next = {
      x: routine.seated.x + (routine.stand.x - routine.seated.x) * eased,
      y: routine.seated.y + (routine.stand.y - routine.seated.y) * eased,
    };
    const blocker = context.blockerAt?.(girl, next) ?? null;
    if (blocker) {
      waitForCouchRouteOrAbort(girl, encounter, routine, dt, context, blocker);
      return;
    }
    girl.waitingForRoute = false;
    girl.blockedById = null;
    routine.blockedFor = 0;
    routine.elapsed = nextElapsed;
    routine.progress = nextProgress;
    girl.x = next.x;
    girl.y = next.y;
    if (routine.progress >= 1) {
      girl.mode = 'mischief';
      girl.acrobatics = null;
      resetRoamTimer(girl, encounter);
    }
  }
}
