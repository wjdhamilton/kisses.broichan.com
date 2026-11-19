// Shared girls configuration and actor-motion contracts. Each caller supplies
// the live encounter/context; this module owns no mutable runtime state.
import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';
import { isRoutePending, routePoints, ROUTE_PENDING } from './navigation-result.js?v=1';
import { SPRINT_SPEED } from './movement-physics.js?v=92-running-turns';
export { isRoutePending, ROUTE_PENDING } from './navigation-result.js?v=1';

export const GIRLS_PROTOTYPE = Object.freeze({
  girlRadius: 14,
  girlSpeed: 88,
  legoGatherSpeed: SPRINT_SPEED,
  legoTipSeconds: 0.25,
  fartSupply: 9,
  fartRange: 145,
  fartNearRadius: 34,
  fartSpread: 0.38,
  fartDuration: 1.8,
  reactionDuration: 0.7,
  fartFleeSpeed: SPRINT_SPEED,
  cuddleRange: 31,
  cuddleSeconds: 3,
  cuddleReleaseGrace: 5,
  cuddleReleaseGraceByGirl: Object.freeze({ elizabeth: 7, julia: 5, lucy: 3 }),
  legoRadius: 6,
  sweepSpeed: 45,
  messDropMinDistance: 24,
  messDropMaxDistance: 48,
  roomTidySecondsPerItem: 2.4,
  playCirclePushPadding: 3,
  playCircleApproachSpeed: 105,
  playCirclePushSpeed: 68,
  playCircleContactOverlap: 0,
  playCircleBlockedAbortDelay: 1.25,
  playCircleApproachWaitLimit: 4,
  playCircleReleaseGrace: 0.8,
  roamPauseMin: 2.5,
  roamPauseMax: 6.5,
  couchFlipDuration: 1.15,
  couchSitDuration: 1.6,
  couchStandDuration: 0.65,
  couchBlockedAbortDelay: 1.8,
  routeReplanDelay: 0.2,
  roamStallSeconds: 6,
  roamRetryPause: 0.65,
  furnitureSitChance: 0.34,
  furnitureClimbSeconds: 0.42,
  furnitureSitMin: 2.4,
  furnitureSitMax: 4.8,
});

export const GIRL_FUTURE_TRAITS = Object.freeze({
  elizabeth: 'reads',
  julia: 'does acrobatics in the living room',
  lucy: 'affectionately carries cats to her bedroom',
});

export const normalise = vector => {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
};

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function girlById(encounter, id) {
  return encounter?.girls.find(girl => girl.id === id) ?? null;
}

export function canGirlStand(girl, point, encounter, context) {
  if (context.isWalkable && !context.isWalkable(point, girl.radius)) return false;
  if ((context.solids ?? []).some(solid => circleTouchesSolid(point.x, point.y, girl.radius, solid))) return false;
  const ignoredActorIds = [];
  if (context.ignorePlayerForGirlId === girl.id) ignoredActorIds.push('player');
  if (context.canActorStand && !context.canActorStand(girl, point, { ignoreActorIds: ignoredActorIds })) return false;
  if (context.player && context.ignorePlayerForGirlId !== girl.id
    && distance(point, context.player.jump?.end ?? context.player) < girl.radius + (context.player.radius ?? 14) - 0.001) return false;
  return true;
}

export function canGirlTraverse(girl, from, to, encounter, context) {
  const samples = Math.max(1, Math.ceil(distance(from, to) / 3));
  for (let index = 1; index <= samples; index += 1) {
    const t = index / samples;
    if (!canGirlStand(girl, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, encounter, context)) return false;
  }
  return true;
}

export function startRoute(girl, mode, route) {
  cancelGirlNavigation(girl);
  if (mode !== 'chasing-cuddle') girl.cuddleChase = null;
  girl.mode = mode;
  girl.route = route;
  girl.routeIndex = 0;
  girl.routeTarget = route?.length ? { ...route[route.length - 1] } : null;
  girl.routeReplanRemaining = 0;
  girl.blockedFor = 0;
  girl.blockedById = null;
  girl.waitingForRoute = false;
}

export function cancelGirlNavigation(girl) {
  girl.navigationGeneration = (girl.navigationGeneration ?? 0) + 1;
  girl.pendingNavigationPurpose = null;
  girl.pendingChaseRoute = null;
  girl.pendingRoamRoute = null;
  girl.pendingCatApproach = null;
  girl.pendingRouteReplan = false;
  girl.pendingLegoReturn = null;
  girl.waitingForRoute = false;
}

export function waitForGirlRoute(girl, purpose) {
  girl.pendingNavigationPurpose = purpose;
  girl.waitingForRoute = true;
}

export function clearGirlRouteWait(girl, purpose) {
  if (girl.pendingNavigationPurpose === purpose) girl.pendingNavigationPurpose = null;
}

export function plannedRoute(context, girl, target, options = {}) {
  const planned = context.planRoute?.(girl, target, options);
  if (isRoutePending(planned)) return ROUTE_PENDING;
  if (planned === undefined) return [{ ...target }];
  const route = routePoints(planned);
  return route ? Array.isArray(planned) && !route.length ? [{ ...target }] : route : null;
}
