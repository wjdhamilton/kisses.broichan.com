// Optional pursuit uses the shared girl routes and the existing cuddle gate.
// These first-pass distances and pace can be tuned without changing cooldowns.
import { isSightBlocked } from './visibility.js?v=1';
import { GIRLS_PROTOTYPE, distance, normalise, canGirlStand, plannedRoute, startRoute,
  isRoutePending, waitForGirlRoute, clearGirlRouteWait, cancelGirlNavigation }
  from './girls-behaviour-core.js?v=9-stilton-followups';

export const GIRLS_CUDDLE_CHASE = Object.freeze({
  noticeRange: 240, loseRange: 330, speed: 140,
  replanSeconds: 0.3, targetMoveThreshold: 18,
  retrySeconds: 0.65, blockedSeconds: 2.5,
  lastSeenSeconds: 0,
  dialogue: "I'm going to catch you!",
});

export const GIRLS_CUDDLE_CHASE_AGGRESSIVE = Object.freeze({
  ...GIRLS_CUDDLE_CHASE,
  noticeRange: 420, loseRange: 560, speed: 190,
  replanSeconds: 0.2, targetMoveThreshold: 12, lastSeenSeconds: 2.5,
});

export function stopGirlCuddleChase(girl, encounter) {
  if (!girl.cuddleChase && !girl.pendingChaseRoute && girl.mode !== 'chasing-cuddle') return;
  const waitingForChase = girl.pendingNavigationPurpose === 'chase';
  girl.navigationGeneration = (girl.navigationGeneration ?? 0) + 1;
  girl.pendingChaseRoute = null;
  clearGirlRouteWait(girl, 'chase');
  girl.cuddleChase = null;
  // A new chore can already own the route when pursuit is cancelled.
  if (girl.mode !== 'chasing-cuddle') {
    if (waitingForChase) girl.waitingForRoute = false;
    return;
  }
  cancelGirlNavigation(girl);
  girl.route = null; girl.routeTarget = null; girl.routeIndex = 0;
  girl.routeReplanRemaining = 0; girl.waitingForRoute = false;
  girl.blockedFor = 0; girl.blockedById = null;
  girl.mode = 'mischief';
  girl.wanderRemaining = 0;
  girl.wanderPause = GIRLS_CUDDLE_CHASE.retrySeconds;
  girl.roamActivityRemaining = GIRLS_CUDDLE_CHASE.retrySeconds;
  girl.cuddleChaseRetryRemaining = GIRLS_CUDDLE_CHASE.retrySeconds;
  if (girl.speech === GIRLS_CUDDLE_CHASE.dialogue) girl.speechRemaining = 0;
}

export function updateGirlCuddleChase(girl, encounter, dt, context) {
  const tuning = context.cuddleChaseAggressive ? GIRLS_CUDDLE_CHASE_AGGRESSIVE : GIRLS_CUDDLE_CHASE;
  girl.cuddleChaseRetryRemaining = Math.max(0, (girl.cuddleChaseRetryRemaining ?? 0) - dt);
  const player = context.player;
  const timedCuddle = encounter.legoStage === 'packed' && encounter.config.preLegoCuddleSeconds > 0;
  const canFartFree = encounter.fartSupply > 0 && encounter.config.fartEnabled !== false
    && (!encounter.config.legoInitiallyPacked || encounter.legoStage === 'out');
  const enabled = context.cuddleChaseEnabled && encounter.config.cuddleEnabled
    && ['packed', 'out'].includes(encounter.legoStage) && (timedCuddle || canFartFree)
    && !encounter.cuddledBy && encounter.cuddleReleaseRemaining === 0
    && !context.playerBusy && player && !player.crawlSpaceId && !player.forcedReturn
    && !(player.impactRecovery > 0);
  const available = ['mischief', 'roaming-to-destination', 'chasing-cuddle'].includes(girl.mode)
    && !girl.seat && !girl.acrobatics && !girl.catTask && !girl.carriedToRoomCatId
    && !(girl.id === 'lucy' && encounter.lucyCall);
  if (!enabled || !available) {
    stopGirlCuddleChase(girl, encounter);
    return;
  }
  if (player.jump) {
    // Keep the pursuit and its announcement while Broichan is in the air.
    // A pending search targeted his old position, so recheck from the landing.
    if (girl.pendingChaseRoute || (girl.mode === 'chasing-cuddle' && girl.pendingRouteReplan)) {
      cancelGirlNavigation(girl);
    }
    if (girl.cuddleChase) girl.routeReplanRemaining = 0;
    return;
  }
  const visible = distance(girl, player) <= (girl.cuddleChase ? tuning.loseRange : tuning.noticeRange)
    && !isSightBlocked(girl, player, context.solids ?? []);
  const chase = girl.cuddleChase;
  if (!visible) {
    if (!chase || tuning.lastSeenSeconds === 0) {
      stopGirlCuddleChase(girl, encounter);
      return;
    }
    chase.lastSeenRemaining = Math.max(0, chase.lastSeenRemaining - dt);
    if (chase.lastSeenRemaining === 0) {
      stopGirlCuddleChase(girl, encounter);
      return;
    }
  } else if (chase) {
    chase.lastSeen = { x: player.x, y: player.y };
    chase.lastSeenRemaining = tuning.lastSeenSeconds;
  }
  if (chase) chase.speed = tuning.speed;
  // Giving way is a temporary physical detour. Keep the original pursuit
  // query stable while still honouring lost sight, hiding and task changes.
  if (girl.trafficWaiting || girl.trafficYielding) return;
  if (girl.cuddleChaseRetryRemaining > 0) return;
  if ((girl.blockedFor ?? 0) >= tuning.blockedSeconds) {
    stopGirlCuddleChase(girl, encounter);
    return;
  }
  const target = visible ? player : chase.lastSeen;
  if (!girl.pendingChaseRoute && chase && girl.routeReplanRemaining > 0) return;
  if (!girl.pendingChaseRoute && chase && girl.route?.[girl.routeIndex]
    && distance(chase.target, target) < tuning.targetMoveThreshold
    && chase.searching === !visible) return;
  if (!visible && distance(girl, target) < 2) {
    girl.route = null; girl.routeTarget = null;
    return; // Wait briefly at the last seen spot without tracking a hidden dog.
  }

  // The player remains a physical obstacle. Aim for the narrow clear shell
  // inside cuddle reach, rather than routing through his collision centre.
  const gap = Math.min(GIRLS_PROTOTYPE.cuddleRange - 1,
    girl.radius + (player.radius ?? 12) + 2);
  let request = girl.pendingChaseRoute;
  if (!request || request.visible !== visible) {
    cancelGirlNavigation(girl);
    const towardsGirl = normalise({ x: girl.x - target.x, y: girl.y - target.y });
    const angle = Math.atan2(towardsGirl.y, towardsGirl.x);
    const shell = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2].map(offset => ({
      x: target.x + Math.cos(angle + offset) * gap,
      y: target.y + Math.sin(angle + offset) * gap,
    }));
    request = girl.pendingChaseRoute = { target: { x: target.x, y: target.y }, visible,
      approaches: visible ? shell : [{ ...target }, ...shell], index: 0 };
  }
  if (!girl.cuddleChase) girl.cuddleChase = { target: { ...request.target },
    lastSeen: { ...request.target }, lastSeenRemaining: tuning.lastSeenSeconds,
    speed: tuning.speed, searching: !visible };
  let route = null;
  for (; request.index < request.approaches.length; request.index++) {
    const point = request.approaches[request.index];
    if (request.queriedIndex !== request.index && (!canGirlStand(girl, point, encounter, context)
      || isSightBlocked(point, request.target, context.solids ?? []))) continue;
    request.queriedIndex = request.index;
    route = plannedRoute(context, girl, point);
    if (isRoutePending(route)) {
      waitForGirlRoute(girl, 'chase');
      return;
    }
    if (route) break;
  }
  girl.pendingChaseRoute = null;
  clearGirlRouteWait(girl, 'chase');
  if (!route) {
    if (!visible && chase) {
      // A dog just around a corner may still occupy the remembered point.
      // Keep the bounded search memory while waiting for a safe approach.
      girl.route = null; girl.routeTarget = null;
      girl.waitingForRoute = true;
      girl.routeReplanRemaining = tuning.retrySeconds;
      return;
    }
    stopGirlCuddleChase(girl, encounter);
    girl.cuddleChaseRetryRemaining = tuning.retrySeconds;
    return;
  }
  const firstPursuitRoute = !girl.cuddleChase.announced;
  girl.cuddleChase = { target: { ...request.target }, announced: true,
    lastSeen: visible ? { x: player.x, y: player.y } : girl.cuddleChase.lastSeen,
    lastSeenRemaining: visible ? tuning.lastSeenSeconds : girl.cuddleChase.lastSeenRemaining,
    speed: tuning.speed, searching: !visible };
  startRoute(girl, 'chasing-cuddle', route);
  girl.routeReplanRemaining = tuning.replanSeconds;
  if (!firstPursuitRoute) return;
  if (context.onGirlChaseStarted) {
    girl.speech = '';
    girl.speechRemaining = 0;
    context.onGirlChaseStarted(girl.id);
  } else {
    girl.speech = tuning.dialogue;
    girl.speechRemaining = 1.5;
  }
}
