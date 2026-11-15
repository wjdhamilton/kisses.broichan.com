// Optional pursuit uses the shared girl routes and the existing cuddle gate.
// These first-pass distances and pace can be tuned without changing cooldowns.
import { isSightBlocked } from './visibility.js?v=1';
import { GIRLS_PROTOTYPE, distance, normalise, canGirlStand, plannedRoute, startRoute }
  from './girls-behaviour-core.js?v=3-personal-cooldowns';

export const GIRLS_CUDDLE_CHASE = Object.freeze({
  noticeRange: 240, loseRange: 330, speed: 140,
  replanSeconds: 0.3, targetMoveThreshold: 18,
  retrySeconds: 0.65, blockedSeconds: 2.5,
  dialogue: 'Come here, Broichan!',
});

export function stopGirlCuddleChase(girl, encounter) {
  if (!girl.cuddleChase && girl.mode !== 'chasing-cuddle') return;
  girl.cuddleChase = null;
  girl.route = null; girl.routeTarget = null; girl.routeIndex = 0;
  girl.routeReplanRemaining = 0; girl.waitingForRoute = false;
  girl.blockedFor = 0; girl.blockedById = null;
  if (girl.mode !== 'chasing-cuddle') return;
  girl.mode = 'mischief';
  girl.wanderRemaining = 0;
  girl.wanderPause = GIRLS_CUDDLE_CHASE.retrySeconds;
  girl.roamActivityRemaining = GIRLS_CUDDLE_CHASE.retrySeconds;
  girl.cuddleChaseRetryRemaining = GIRLS_CUDDLE_CHASE.retrySeconds;
  if (girl.speech === GIRLS_CUDDLE_CHASE.dialogue) girl.speechRemaining = 0;
}

export function updateGirlCuddleChase(girl, encounter, dt, context) {
  girl.cuddleChaseRetryRemaining = Math.max(0, (girl.cuddleChaseRetryRemaining ?? 0) - dt);
  const player = context.player;
  const enabled = context.cuddleChaseEnabled && encounter.config.cuddleEnabled
    && encounter.legoStage === 'packed' && encounter.config.preLegoCuddleSeconds > 0
    && !encounter.cuddledBy && encounter.cuddleReleaseRemaining === 0
    && !context.playerBusy && player && !player.crawlSpaceId && !player.forcedReturn
    && !(player.impactRecovery > 0);
  const available = ['mischief', 'roaming-to-destination', 'chasing-cuddle'].includes(girl.mode)
    && !girl.seat && !girl.acrobatics && !girl.catTask && !girl.carriedToRoomCatId;
  if (!enabled || !available || distance(girl, player) > (girl.cuddleChase
    ? GIRLS_CUDDLE_CHASE.loseRange : GIRLS_CUDDLE_CHASE.noticeRange)
    || isSightBlocked(girl, player, context.solids ?? [])) {
    stopGirlCuddleChase(girl, encounter);
    return;
  }
  if (girl.cuddleChaseRetryRemaining > 0) return;
  if ((girl.blockedFor ?? 0) >= GIRLS_CUDDLE_CHASE.blockedSeconds) {
    stopGirlCuddleChase(girl, encounter);
    return;
  }
  if (girl.cuddleChase && girl.routeReplanRemaining > 0) return;
  if (girl.cuddleChase && girl.route?.[girl.routeIndex]
    && distance(girl.cuddleChase.target, player) < GIRLS_CUDDLE_CHASE.targetMoveThreshold) return;

  // The player remains a physical obstacle. Aim for the narrow clear shell
  // inside cuddle reach, rather than routing through his collision centre.
  const gap = Math.min(GIRLS_PROTOTYPE.cuddleRange - 1,
    girl.radius + (player.radius ?? 12) + 2);
  const towardsGirl = normalise({ x: girl.x - player.x, y: girl.y - player.y });
  const angle = Math.atan2(towardsGirl.y, towardsGirl.x);
  const approaches = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2].map(offset => ({
    x: player.x + Math.cos(angle + offset) * gap,
    y: player.y + Math.sin(angle + offset) * gap,
  }));
  let route = null;
  for (const point of approaches) {
    if (!canGirlStand(girl, point, encounter, context)
      || isSightBlocked(point, player, context.solids ?? [])) continue;
    route = plannedRoute(context, girl, point);
    if (route) break;
  }
  if (!route) {
    stopGirlCuddleChase(girl, encounter);
    girl.cuddleChaseRetryRemaining = GIRLS_CUDDLE_CHASE.retrySeconds;
    return;
  }
  girl.cuddleChase = { target: { x: player.x, y: player.y } };
  startRoute(girl, 'chasing-cuddle', route);
  girl.routeReplanRemaining = GIRLS_CUDDLE_CHASE.replanSeconds;
  girl.speech = GIRLS_CUDDLE_CHASE.dialogue;
  girl.speechRemaining = 1.5;
}
