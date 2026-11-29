import { circleTouchesSolid, sweptCircleTouchesSolid } from './collision-geometry.js?v=3-swept-circles';
import { isSightBlocked } from './visibility.js?v=1';
import {
  CAT_PROTOTYPE,
  reactCatsToFart,
  beginCatCollection,
  carryCat,
  catWithLucy,
  catById,
  holdCatForLucyCall,
  nearestCallableCat,
  pickUpCuddledCatWithLucy,
  releaseCatFromLucyCall,
  releaseCatReservation,
  releaseCatFromLucy,
  requiredCatsHandled,
  reserveCatForLucy,
  settleCatWithLucy,
  isCatBusyInBedroom,
  settleBusyCatInBedroom,
  syncCarriedCat,
} from './cat-system.js?v=20-character-fart';

import {
  GIRLS_PROTOTYPE, GIRL_FUTURE_TRAITS, normalise, distance, girlById,
  canGirlStand, canGirlTraverse, startRoute, plannedRoute, isRoutePending,
  waitForGirlRoute, clearGirlRouteWait, cancelGirlNavigation, ROUTE_PENDING,
} from './girls-behaviour-core.js?v=10-shared-cooldown';
import { beginPlayCirclePush, girlsRestrainingPlayer, updatePlayCirclePush } from './girls-play-circle.js?v=15-lego-side-push';
import {
  resetRoamTimer, beginSeatExit, advanceFurnitureSit, beginRoamActivity,
  recordGirlTravel, advanceGirlWander, advanceCouchAcrobatics,
} from './girls-roaming.js?v=16-seat-facing';
import { GIRLS_CUDDLE_CHASE, updateGirlCuddleChase, stopGirlCuddleChase } from './girls-cuddle-chase.js?v=13-chase-voices';

// Keep the established encounter API for the game, renderer and verification
// scripts. Behaviour modules share helpers without importing this facade.
export { GIRLS_PROTOTYPE, GIRL_FUTURE_TRAITS, girlById,
  beginPlayCirclePush, girlsRestrainingPlayer, updatePlayCirclePush };

// Provisional optional-job dialogue/retry pacing. Movement, pickup time and
// traffic still use the shared Lucy/cat behaviours.
export const OPTIONAL_CAT_COLLECTION = Object.freeze({
  retrySeconds: CAT_PROTOTYPE.routeReplanDelay,
  dialogue: Object.freeze({ collect: 'I’ll take the cats to my room.',
    blocked: 'I need a clear way to the cat.', delivered: 'You can play here, lovely.' }),
});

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
    bedroomHoldRemaining: 0,
    girls: config.girls.map(girl => ({
      ...girl,
      x: girl.spawn.x,
      y: girl.spawn.y,
      radius: GIRLS_PROTOTYPE.girlRadius,
      stride: ['elizabeth', 'lucy'].includes(girl.id) ? { x: girl.spawn.x, y: girl.spawn.y, phase: 0, strength: 0 } : null,
      mode: girl.initialMode ?? 'playing',
      facing: girl.facing ? normalise(girl.facing) : { x: 1, y: 0 },
      speech: 'Playing with Lego…',
      speechRemaining: 0,
      reactionRemaining: 0,
      fartFleeing: false,
      pendingFartReaction: null,
      routeIndex: 0,
      routeTarget: null,
      routeReplanRemaining: 0,
      blockedFor: 0,
      blockedById: null,
      exitDelay: girl.exitDelay ?? 0,
      waitingForRoute: false,
      leftPlayArea: girl.initialMode === 'tidying',
      roomItemsTarget: girl.roomItems ?? 3,
      roomItemsRemaining: girl.initialMode === 'tidying' ? 0 : (girl.roomItems ?? 3),
      roomTidyElapsed: 0,
      messDropRemaining: girl.messDropCount ?? 1,
      messDropDistanceRemaining: null,
      wanderDirection: { x: 1, y: 0 },
      wanderRemaining: 0,
      wanderPause: 0,
      wanderDistanceTravelled: 0,
      roamActivityRemaining: 0,
      roamTargetId: null,
      acrobatics: null,
      seat: null,
      cuddleChase: null, cuddleChaseRetryRemaining: 0,
      navigationGeneration: 0, pendingNavigationPurpose: null,
      carriedToRoomCatId: null,
      trait: GIRL_FUTURE_TRAITS[girl.id],
    })),
    lego: (config.lego ?? []).map(piece => ({
      ...piece,
      x: piece.position.x,
      y: piece.position.y,
      radius: GIRLS_PROTOTYPE.legoRadius,
      scoot: null,
      tidy: false,
    })),
    legoStage: config.legoInitiallyPacked ? 'packed' : 'out',
    legoTipElapsed: 0,
    tub: config.legoTub ? { ...config.legoTub, position: { ...config.legoTub.position } } : null,
    playCircle: config.playCircle ? {
      centre: { ...config.playCircle.centre },
      radius: config.playCircle.radius,
    } : null,
    playCircleIntrusions: 0,
    playCirclePushFinishedCount: 0,
    lastPlayCircleRelease: null,
    playCirclePush: null,
    playCircleReleaseRemaining: 0,
    playCircleMustExit: false,
    fartSupply: config.unlimitedFarts ? Infinity : (config.fartSupply ?? GIRLS_PROTOTYPE.fartSupply),
    // Ordinary chapters supply a gate; focused/later inspection setups retain
    // their existing Lego-based availability until they opt in.
    fartUnlocked: null,
    gasClouds: [],
    cuddledBy: null,
    cuddleRemaining: null,
    cuddleDuration: null,
    cuddleResumeMode: null,
    cuddleReleaseRemaining: 0,
    cuddleReleasedCount: 0,
    lucyCall: null,
    messCreatedCount: 0,
    messTarget: config.girls.reduce((total, girl) => total + (girl.messDropCount ?? 1), 0),
    random: config.random ?? Math.random,
    complete: false,
  };
}

export function girlsInPlayArea(encounter) {
  if (!encounter?.playCircle) return encounter?.girls.filter(girl => !girl.leftPlayArea).length ?? 0;
  return encounter.girls.filter(girl => distance(girl, encounter.playCircle.centre)
    <= encounter.playCircle.radius + girl.radius).length;
}

export function girlsBlockingLegoSweep(encounter) {
  return encounter?.girls.filter(girl => !girl.leftPlayArea
    && ['playing', 'reacting', 'restraining', 'returning-from-push'].includes(girl.mode)).length ?? 0;
}

export function legoRemaining(encounter) {
  // Packed blocks are future work, not credited as swept or removed.
  if (encounter && encounter.legoStage !== 'out') return encounter.lego.length;
  return encounter?.lego.filter(piece => !piece.tidy).length ?? 0;
}

export function requestGirlsLego(encounter) {
  if (!encounter || encounter.legoStage !== 'packed' || encounter.bedroomHoldRemaining > 0) return false;
  for (const girl of encounter.girls) {
    stopGirlCuddleChase(girl, encounter);
    girl.routeReplanRemaining = 0;
    if (girl.seat) girl.seat.remaining = 0;
    if (girl.mode === 'couch-sitting' && girl.acrobatics) girl.acrobatics.elapsed = GIRLS_PROTOTYPE.couchSitDuration;
    // A cat already in her hands, or being lifted, must reach a safe delivery
    // before Lucy joins the mandatory gathering. Preserve its pending route.
    if (!['collecting-cat', 'carrying-cat'].includes(girl.mode)) cancelGirlNavigation(girl);
  }
  encounter.legoStage = 'gathering';
  return true;
}

export function girlsFartAvailable(encounter) {
  return Boolean(encounter && encounter.config.fartEnabled !== false
    && encounter.fartUnlocked !== false
    && (!encounter.config.legoInitiallyPacked || encounter.legoStage === 'out'));
}

function gatherForLego(girl, encounter, context) {
  if (encounter.legoStage !== 'gathering'
    || ['going-to-lego', 'waiting-for-lego', 'reacting', 'cuddling'].includes(girl.mode)) return;
  if (girl.catTask?.targetCatId && ['collecting-cat', 'carrying-cat'].includes(girl.mode)) return;
  // Finish real furniture exits before planning from floor level.
  if (girl.seat && ['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode)) {
    girl.seat.remaining = 0;
    return;
  }
  if (['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode)) return;
  if (girl.routeReplanRemaining > 0) return;
  const route = plannedRoute(context, girl, girl.legoSeat ?? girl.spawn);
  if (isRoutePending(route)) { waitForGirlRoute(girl, 'lego'); return; }
  clearGirlRouteWait(girl, 'lego');
  if (!route) {
    girl.mode = 'waiting-to-go-to-lego';
    girl.routeReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
    girl.waitingForRoute = true;
    girl.speech = 'Give us room to get the Lego.';
    girl.speechRemaining = 1.5;
    return;
  }
  girl.seat = null;
  girl.acrobatics = null;
  girl.leftPlayArea = true;
  girl.speech = 'Let’s get the Lego out!';
  girl.speechRemaining = 2;
  startRoute(girl, 'going-to-lego', route);
}

export function advanceLegoTip(encounter, dt) {
  if (encounter?.legoStage !== 'tipping') return;
  encounter.legoTipElapsed = Math.min(GIRLS_PROTOTYPE.legoTipSeconds, encounter.legoTipElapsed + dt);
  const t = encounter.legoTipElapsed / GIRLS_PROTOTYPE.legoTipSeconds;
  const progress = t * t * (3 - 2 * t);
  for (const piece of encounter.lego) {
    piece.x = encounter.tub.position.x + (piece.position.x - encounter.tub.position.x) * progress;
    piece.y = encounter.tub.position.y + (piece.position.y - encounter.tub.position.y) * progress;
  }
  if (t === 1) encounter.legoStage = 'out';
}

export function roomItemsRemaining(encounter) {
  return encounter?.girls.reduce((total, girl) => total + girl.roomItemsRemaining, 0) ?? 0;
}

export function catNeedsLucy(cats, catId = null) {
  if (catId) {
    const cat = catById(cats, catId);
    return Boolean(cat && !isCatBusyInBedroom(cat) && !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode));
  }
  return Boolean(cats?.cats.some(cat => !isCatBusyInBedroom(cat)
    && !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)));
}

function refreshCompletion(encounter, cats) {
  encounter.complete = legoRemaining(encounter) === 0 && roomItemsRemaining(encounter) === 0
    && encounter.messCreatedCount >= encounter.messTarget
    && requiredCatsHandled(cats, encounter.config.requiredCatIds ?? []);
}

const LUCY_CAT_TASK_MODES = Object.freeze([
  'going-to-cat', 'collecting-cat', 'carrying-cat', 'waiting-for-cat-route', 'cuddling', 'restraining',
]);

export function lucyCallAvailability(encounter, cats, player,
  targetCatId = encounter?.lucyCall?.targetCatId ?? null) {
  const lucy = girlById(encounter, 'lucy');
  const allowedIds = encounter?.config.requiredCatIds ?? null;
  const heldCat = catWithLucy(cats);
  if (encounter?.catHelpUnlocked !== false && encounter?.catChallenge?.recruited) {
    const nearbyCat = nearestCallableCat(cats, player, { allowedIds, targetCatId });
    const heldNearby = heldCat && lucy && player
      && (!targetCatId || targetCatId === heldCat.id)
      && (distance(heldCat, player) <= CAT_PROTOTYPE.lucyCallRange
        || distance(lucy, player) <= CAT_PROTOTYPE.lucyCallRange);
    const cat = heldNearby ? heldCat : nearbyCat;
    // The optional job owns its cats, not every use of C in the house.
    // Away from a relevant cat, ordinary sniffing/crawling keeps its turn.
    if (!cat) return { status: 'unavailable', cat: null, lucy };
    return { status: encounter.catChallenge.complete ? 'complete' : 'busy',
      cat, lucy };
  }
  if (encounter?.catHelpUnlocked === false || legoRemaining(encounter) > 0) {
    const cat = heldCat ?? nearestCallableCat(cats, player, { allowedIds, targetCatId });
    const status = ['packed', 'gathering'].includes(encounter.legoStage) ? 'lego-pending' : 'lego-first';
    return { status: cat && lucy ? status : 'unavailable', cat, lucy };
  }
  if (heldCat && lucy && player) {
    const nearbyCat = nearestCallableCat(cats, player, { allowedIds });
    if ((!targetCatId || targetCatId === heldCat.id)
      && (distance(lucy, player) <= CAT_PROTOTYPE.lucyCallRange
        || distance(heldCat, player) <= CAT_PROTOTYPE.lucyCallRange || nearbyCat)) {
      return { status: 'release', cat: heldCat, lucy };
    }
  }
  let cat = nearestCallableCat(cats, player, {
    allowedIds,
    targetCatId,
  });
  if (!cat && !targetCatId && lucy?.catTask?.targetCatId
    && LUCY_CAT_TASK_MODES.includes(lucy.mode)) {
    const busyCat = catById(cats, lucy.catTask.targetCatId);
    const allowed = !allowedIds || allowedIds.includes(busyCat?.id);
    if (busyCat && allowed && player
      && distance(busyCat, player) <= CAT_PROTOTYPE.lucyCallRange) cat = busyCat;
  }
  if (!cat || (targetCatId && cat.id !== targetCatId) || !lucy || !player) {
    return { status: 'unavailable', cat, lucy };
  }
  const activeTargetId = encounter?.lucyCall?.targetCatId ?? null;
  if ((activeTargetId && activeTargetId !== cat.id)
    || LUCY_CAT_TASK_MODES.includes(lucy.mode)) {
    return { status: 'busy', cat, lucy };
  }
  return { status: 'available', cat, lucy };
}

export function canCallLucy(encounter, cats, player, targetCatId = encounter?.lucyCall?.targetCatId ?? null) {
  return ['available', 'release'].includes(lucyCallAvailability(encounter, cats, player, targetCatId).status);
}

export function beginLucyCall(encounter, cats, player) {
  if (!encounter || encounter.lucyCall) return false;
  const availability = lucyCallAvailability(encounter, cats, player);
  const cat = availability.cat;
  if (!cat || !['available', 'release'].includes(availability.status)) return false;
  cancelGirlNavigation(availability.lucy);
  encounter.lucyCall = { elapsed: 0, targetCatId: cat.id,
    kind: availability.status, routeRetryRemaining: 0 };
  if (availability.status === 'available') holdCatForLucyCall(cats, cat.id);
  return true;
}

// Input cancellation must release a half-finished call even while the world
// is paused. A call Lucy has already heard keeps its physical job and owner.
export function cancelPendingLucyCall(encounter, cats) {
  const call = encounter?.lucyCall;
  if (!call || call.committed) return false;
  const lucy = girlById(encounter, 'lucy');
  if (lucy) cancelGirlNavigation(lucy);
  if (call.kind !== 'release' && !releaseCatFromLucyCall(cats, call.targetCatId)) {
    releaseCatReservation(cats, call.targetCatId);
  }
  encounter.lucyCall = null;
  return true;
}

function lucyRouteToCat(lucy, cat) {
  const roomApproach = cat?.lucyApproachRoute ?? [];
  const playApproach = cat?.lucyPlayApproachRoute ?? roomApproach;
  if (lucy.mode === 'going-to-room') {
    return [...(lucy.route?.slice(lucy.routeIndex) ?? []), ...roomApproach];
  }
  if (lucy.mode === 'returning-to-play') {
    return [...(lucy.route?.slice(lucy.routeIndex) ?? []), ...playApproach];
  }
  if (['playing', 'reacting', 'mischief'].includes(lucy.mode)) return playApproach;
  return roomApproach;
}

function plannedLucyRouteToCat(lucy, cat, context, fallbackRoute) {
  if (!context.planRoute) return fallbackRoute;
  const fallbackMatchesCurrentLocation = fallbackRoute.length > 0
    && ['going-to-room', 'returning-to-play', 'playing', 'reacting', 'tidying']
    .includes(lucy.mode);
  if (!cat) return null;
  const preferred = fallbackRoute[fallbackRoute.length - 1];
  const clearance = lucy.radius + cat.radius + 4;
  const awayFromPlayer = context.player && distance(context.player, cat) > 0.001
    ? normalise({ x: cat.x - context.player.x, y: cat.y - context.player.y })
    : preferred
      ? normalise({ x: preferred.x - cat.x, y: preferred.y - cat.y })
      : { x: -1, y: 0 };
  const candidates = cat.surface === 'furniture' ? [{ x: cat.x, y: cat.y }] : [];
  if (preferred) candidates.push({ ...preferred });
  for (const offset of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2,
    3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI]) {
    const cosine = Math.cos(offset);
    const sine = Math.sin(offset);
    const direction = {
      x: awayFromPlayer.x * cosine - awayFromPlayer.y * sine,
      y: awayFromPlayer.x * sine + awayFromPlayer.y * cosine,
    };
    candidates.push({ x: cat.x + direction.x * clearance, y: cat.y + direction.y * clearance });
  }

  let request = lucy.pendingCatApproach;
  if (!request || request.catId !== cat.id || distance(request.catPosition, cat) > 1) {
    lucy.navigationGeneration = (lucy.navigationGeneration ?? 0) + 1;
    request = lucy.pendingCatApproach = { catId: cat.id, catPosition: { x: cat.x, y: cat.y },
      candidates, index: 0 };
  }
  const options = lucy.seat && ['seated-on-furniture', 'climbing-off-seat'].includes(lucy.mode)
    ? { start: { ...lucy.seat.approach } } : {};
  for (; request.index < request.candidates.length; request.index++) {
    const route = plannedRoute(context, lucy, request.candidates[request.index], options);
    if (isRoutePending(route)) { waitForGirlRoute(lucy, 'cat-call'); return ROUTE_PENDING; }
    if (route) { lucy.pendingCatApproach = null; clearGirlRouteWait(lucy, 'cat-call'); return route; }
  }
  lucy.pendingCatApproach = null;
  clearGirlRouteWait(lucy, 'cat-call');
  return fallbackMatchesCurrentLocation ? fallbackRoute : null;
}

const optionalLegoPriority = (encounter, lucy) => ['gathering', 'tipping'].includes(encounter.legoStage)
  || (encounter.legoStage === 'out' && !lucy.leftPlayArea
    && ['playing', 'reacting', 'restraining', 'returning-from-push', 'returning-to-lego'].includes(lucy.mode));

function cancelOptionalCatApproach(lucy, context) {
  if (!lucy.catTask?.optionalChallenge) return;
  releaseCatReservation(context.cats, lucy.catTask.targetCatId);
  lucy.catTask = null;
  cancelGirlNavigation(lucy);
  lucy.route = null; lucy.routeTarget = null; lucy.routeIndex = 0;
  lucy.mode = 'mischief';
  lucy.optionalCatRetryRemaining = 0;
}

// One recruitment queues the cats; the ordinary Lego encounter retains
// priority. This coordinator selects work only, using the existing physical
// approach, pickup, carry and collision-aware route machinery below.
function updateOptionalCatCollection(lucy, encounter, dt, context) {
  const challenge = context.catChallenge;
  if (lucy.id !== 'lucy' || encounter.catHelpUnlocked === false || !challenge?.recruited || challenge.complete) return false;
  stopGirlCuddleChase(lucy, encounter);
  lucy.optionalCatRetryRemaining = Math.max(0, (lucy.optionalCatRetryRemaining ?? 0) - dt);
  if (encounter.lucyCall) {
    const call = encounter.lucyCall;
    if (call.targetCatId !== lucy.catTask?.targetCatId) {
      if (!releaseCatFromLucyCall(context.cats, call.targetCatId)) releaseCatReservation(context.cats, call.targetCatId);
    }
    encounter.lucyCall = null;
    context.onLucyCallCancelled?.();
  }

  // A late recruitment adopts Lucy's existing owned cat. Never release it to
  // make room for the new objective, or claim a second cat while she holds it.
  const held = context.cats?.cats.find(cat => cat.carriedBy === lucy.id);
  if (held && !lucy.catTask) {
    cancelGirlNavigation(lucy);
    lucy.carriedToRoomCatId = null;
    lucy.catTask = { targetCatId: held.id, optionalChallenge: true,
      resumeMode: 'mischief', returnToLego: false };
    lucy.mode = 'collecting-cat'; lucy.actionRemaining = 0;
  } else if (lucy.catTask && challenge.catIds.includes(lucy.catTask.targetCatId)) {
    const adopting = !lucy.catTask.optionalChallenge;
    lucy.catTask.optionalChallenge = true;
    lucy.catTask.returnToLego = false;
    lucy.catTask.resumeMode = 'mischief';
    if (adopting && lucy.mode === 'carrying-cat') {
      // A legacy task may be taking this cat to the Lego. Replan from the
      // current physical position to the bedroom while retaining ownership.
      cancelGirlNavigation(lucy);
      lucy.mode = 'collecting-cat'; lucy.actionRemaining = 0;
      lucy.route = null; lucy.routeTarget = null;
    }
  }

  if (optionalLegoPriority(encounter, lucy)) {
    challenge.phase = 'waiting-for-lego';
    if (lucy.catTask?.optionalChallenge && !['collecting-cat', 'carrying-cat'].includes(lucy.mode)) {
      cancelOptionalCatApproach(lucy, context);
    }
    return true;
  }
  challenge.phase = 'collecting';
  if (['cuddling', 'restraining', 'reacting', 'returning-from-push', 'going-to-lego',
    'waiting-for-lego', 'returning-to-lego'].includes(lucy.mode)) return true;
  if (lucy.seat && ['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(lucy.mode)) {
    // Let an in-progress climb finish and use its checked exit before a cat
    // route begins. This also keeps the navigation origin on real floor.
    lucy.seat.remaining = 0;
    return true;
  }
  if (['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(lucy.mode)) return true;
  if (lucy.catTask && !lucy.catTask.optionalChallenge) return true;
  if (lucy.catTask && ['going-to-cat', 'collecting-cat', 'carrying-cat'].includes(lucy.mode)) return true;
  if (lucy.optionalCatRetryRemaining > 0) return true;

  let cat = catById(context.cats, lucy.catTask?.targetCatId);
  if (!cat || isCatBusyInBedroom(cat)) {
    if (lucy.catTask) cancelOptionalCatApproach(lucy, context);
    cat = (context.cats?.cats ?? []).filter(candidate => challenge.catIds.includes(candidate.id)
      && !isCatBusyInBedroom(candidate) && !candidate.carriedBy
      && !['being-collected', 'carried'].includes(candidate.mode)
      && (!candidate.reservedByLucy || candidate.cuddledByLucy))
      .sort((a, b) => Number(Boolean(b.cuddledByLucy)) - Number(Boolean(a.cuddledByLucy))
        || distance(lucy, a) - distance(lucy, b) || a.id.localeCompare(b.id))[0];
    if (!cat) return true;
    const cuddledPickup = cat.mode === 'cuddling-in-room' && cat.cuddledByLucy;
    if (!cuddledPickup && !reserveCatForLucy(context.cats, cat.id)) return true;
    cancelGirlNavigation(lucy);
    lucy.seat = null; lucy.acrobatics = null;
    lucy.catTask = { targetCatId: cat.id, optionalChallenge: true, cuddledPickup,
      returnToLego: false, resumeMode: 'mischief' };
    lucy.mode = 'waiting-for-cat-route';
    lucy.route = null; lucy.routeTarget = null;
    lucy.leftPlayArea = true;
  }
  const route = plannedLucyRouteToCat(lucy, cat, context, lucyRouteToCat(lucy, cat));
  if (isRoutePending(route)) return true;
  if (!route) {
    lucy.optionalCatRetryRemaining = OPTIONAL_CAT_COLLECTION.retrySeconds;
    lucy.waitingForRoute = true;
    lucy.speech = OPTIONAL_CAT_COLLECTION.dialogue.blocked;
    lucy.speechRemaining = 1.2;
    return true;
  }
  lucy.speech = OPTIONAL_CAT_COLLECTION.dialogue.collect;
  lucy.speechRemaining = 2;
  startRoute(lucy, 'going-to-cat', route);
  return true;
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
  cancelGirlNavigation(girl);
  if (encounter.playCirclePush?.girlId === girl.id) encounter.playCirclePush = null;
  if (girl.mode === 'approaching-seat') girl.seat = null;
  if (girl.acrobatics?.stand) {
    girl.x = girl.acrobatics.stand.x;
    girl.y = girl.acrobatics.stand.y;
    girl.acrobatics = null;
  }
  girl.mode = 'reacting';
  girl.reactionRemaining = GIRLS_PROTOTYPE.reactionDuration + girl.exitDelay;
  girl.speech = message;
  girl.speechRemaining = 2.4;
  girl.routeIndex = 0;
  girl.waitingForRoute = false;
  if (encounter.cuddledBy === girl.id) {
    encounter.cuddledBy = null;
    encounter.cuddleRemaining = null;
    encounter.cuddleDuration = null;
    encounter.cuddleResumeMode = null;
    encounter.cuddleReleasedCount += 1;
  }
}

function girlFartOccluders(girl, encounter, solids) {
  const host = girl.seat && ['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode)
    ? girl.seat.furnitureId : girl.acrobatics
      && ['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode)
      ? encounter.config.couchAcrobatics?.furnitureId : null;
  return host ? solids.filter(solid => solid.id !== host) : solids;
}

export function girlsInFartRange(encounter, { origin, radius = 240, solids = [] } = {}) {
  if (!origin) return [];
  return encounter?.girls.filter(girl => {
    if (distance(origin, girl) > radius + girl.radius) return false;
    // A perched girl can smell the cloud over her own seat. Other furniture
    // and walls still occlude it, just as they do for actors standing on floor.
    return !isSightBlocked(origin, girl, girlFartOccluders(girl, encounter, solids));
  }) ?? [];
}

function protectedFartActivity(girl, encounter) {
  return Boolean((girl.seat && ['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode))
    || (girl.acrobatics && ['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode))
    || girl.catTask || girl.carriedToRoomCatId
    || (girl.id === 'lucy' && encounter.lucyCall?.committed));
}

function reactToFart(encounter, girl, message, cats) {
  if (girl.id === 'lucy' && encounter.config.lucyLegoDestination) {
    const cat = catWithLucy(cats);
    if (cat && (cat.carriedBy === girl.id || pickUpCuddledCatWithLucy(cats, cat.id, girl))) {
      girl.carriedToRoomCatId = cat.id;
      // The optional collector can adopt this newly owned cat on the next
      // update. Keep the received smell until that physical delivery finishes
      // if it pre-empts this initial reaction.
      girl.pendingFartReaction = { message };
    }
  }
  // An actor still approaching a couch is already on checked floor. Cancelling
  // that optional approach must not move her to the routine's distant exit.
  if (girl.mode === 'approaching-couch') girl.acrobatics = null;
  beginReaction(encounter, girl, message);
}

function updatePendingFartReaction(girl, encounter, context) {
  const pending = girl.pendingFartReaction;
  if (!pending) return;
  if (protectedFartActivity(girl, encounter)) {
    if (girl.seat) {
      girl.seat.remaining = 0;
      if (girl.mode === 'seated-on-furniture') beginSeatExit(girl);
    }
    if (girl.mode === 'couch-sitting') girl.acrobatics.elapsed = GIRLS_PROTOTYPE.couchSitDuration;
    girl.speech = pending.message;
    girl.speechRemaining = Math.max(girl.speechRemaining, 0.5);
    return;
  }
  girl.pendingFartReaction = null;
  reactToFart(encounter, girl, pending.message, context.cats);
}

export function emitFart(encounter, {
  origin, direction, solids = [], cats = null, onMessage, onCatMeow,
  automatic = false, radial = automatic, radius = 240,
} = {}) {
  if (!encounter) return { emitted: false, affected: [] };
  if (!automatic && !girlsFartAvailable(encounter)) {
    onMessage?.(encounter.fartUnlocked === false
      ? 'Broichan needs the Stinky Stilton before his first automatic fart.'
      : 'Farting becomes available when the girls get the Lego out.');
    return { emitted: false, affected: [] };
  }
  if (!automatic && encounter.fartSupply <= 0) {
    onMessage?.('Broichan has no farts left. Press Shift+R to retry the prototype.');
    return { emitted: false, affected: [] };
  }
  const facing = normalise(direction ?? { x: -1, y: 0 });
  const affectedCats = reactCatsToFart(cats, { origin, touches: (cat, host) => {
    const occluders = host ? solids.filter(solid => solid.id !== host) : solids;
    return radial ? distance(origin, cat) <= radius + cat.radius && !isSightBlocked(origin, cat, occluders)
      : gasTouchesGirl(origin, facing, cat, occluders);
  } });
  if (affectedCats.length) onCatMeow?.(affectedCats);
  if (!automatic) encounter.fartSupply -= 1;
  encounter.gasClouds.push({
    origin: { ...origin },
    direction: facing,
    age: 0,
    duration: GIRLS_PROTOTYPE.fartDuration,
    maxDistance: gasVisibleDistance(origin, facing, solids),
    ...(radial ? { radial: true, radius } : {}),
  });
  const affected = radial ? girlsInFartRange(encounter, { origin, radius, solids }) : encounter.girls.filter(girl =>
    girl.id === encounter.cuddledBy
      || gasTouchesGirl(origin, facing, girl, girlFartOccluders(girl, encounter, solids)));
  const reactions = { elizabeth: 'That’s disgusting!', julia: 'Urgh!', lucy: 'Broichan!' };
  // A pre-emptive hit refreshes the same shared cooldown as escaping a cuddle.
  if (affected.length) encounter.cuddleReleaseRemaining = GIRLS_PROTOTYPE.cuddleReleaseGrace;
  for (const girl of affected) {
    const message = reactions[girl.id] ?? 'Disgusting!';
    if (protectedFartActivity(girl, encounter)) {
      girl.pendingFartReaction = { message };
      updatePendingFartReaction(girl, encounter, { cats });
    } else {
      reactToFart(encounter, girl, message, cats);
    }
  }
  onMessage?.(affected.length
    ? `${affected.map(girl => girl.label).join(', ')} ${affected.length === 1 ? 'is' : 'are'} going to tidy ${affected.length === 1 ? 'her room' : 'their rooms'}.`
    : affectedCats.length ? `${affectedCats.map(cat => cat.label).join(', ')} ${affectedCats.length === 1 ? 'meows and runs' : 'meow and run'} away from the smell!`
      : 'A green cloud drifts out, but it does not reach any of the girls.');
  return { emitted: true, affected, affectedCats };
}

export function tryStartCuddle(encounter, player, girlId = encounter?.config.cuddleGirlId, context = {}) {
  const timedCuddle = encounter?.legoStage === 'packed' && encounter.config.preLegoCuddleSeconds > 0;
  if (!encounter?.config.cuddleEnabled || encounter.cuddledBy || encounter.cuddleReleaseRemaining > 0
    || (!timedCuddle && (encounter.fartSupply <= 0 || !girlsFartAvailable(encounter)))
    || !player || player.jump || player.furnitureSurface || player.impactRecovery > 0) return false;
  const eligibleModes = timedCuddle ? ['mischief', 'roaming-to-destination', 'approaching-seat', 'approaching-couch', 'chasing-cuddle']
    : encounter.config.cuddleOnlyAfterRoomTidy ? ['mischief', 'chasing-cuddle'] : ['playing', 'mischief', 'chasing-cuddle'];
  const eligible = girl => eligibleModes.includes(girl.mode) && !girl.catTask && !girl.carriedToRoomCatId
    && !(girl.id === 'lucy' && (encounter.lucyCall
      || (encounter.catChallenge?.recruited && !encounter.catChallenge.complete)));
  const girl = girlById(encounter, girlId) ?? encounter.girls
    .filter(eligible)
    .sort((left, right) => distance(left, player) - distance(right, player))[0];
  if (!girl || !eligible(girl) || distance(girl, player) > GIRLS_PROTOTYPE.cuddleRange
    || isSightBlocked(player, girl, context.solids ?? [])) return false;
  cancelGirlNavigation(girl);
  encounter.cuddleResumeMode = girl.mode === 'chasing-cuddle' ? 'mischief' : girl.mode;
  encounter.cuddleRemaining = GIRLS_PROTOTYPE.cuddleSeconds;
  encounter.cuddleDuration = encounter.cuddleRemaining;
  girl.mode = 'cuddling';
  girl.speech = 'Cuddle time!';
  girl.speechRemaining = Infinity;
  encounter.cuddledBy = girl.id;
  for (const candidate of encounter.girls) stopGirlCuddleChase(candidate, encounter);
  context.onCuddleStarted?.(girl, encounter.cuddleRemaining);
  return true;
}

function finishGirlRoute(girl, encounter, context) {
  if (girl.mode === 'chasing-cuddle') {
    girl.route = null; girl.routeTarget = null;
    return; // The existing cuddle gate decides whether this is a catch.
  }
  if (girl.mode === 'going-to-lego') {
    girl.mode = 'waiting-for-lego';
    girl.leftPlayArea = true;
    girl.speech = 'Ready for Lego.';
    girl.speechRemaining = 1.5;
  } else if (girl.mode === 'going-to-room') {
    girl.fartFleeing = false;
    if (girl.carriedToRoomCatId) {
      const cat = catById(context.cats, girl.carriedToRoomCatId);
      if (cat?.mode === 'carried' && !settleCatWithLucy(context.cats, cat.id, null, {
        isClear: (candidate, point) => !context.canActorStand
          || context.canActorStand(candidate, point, { ignoreActorIds: [girl.id, candidate.id] }),
      })) {
        girl.waitingForRoute = true;
        girl.speech = 'Please give us room.';
        girl.speechRemaining = 1.2;
        return;
      }
      girl.carriedToRoomCatId = null;
    }
    girl.mode = 'tidying';
    girl.speech = 'Tidying my room.';
    girl.speechRemaining = 1.8;
    girl.leftPlayArea = true;
  } else if (girl.mode === 'going-to-cat') {
    const targetCatId = girl.catTask?.targetCatId;
    const pickedUp = girl.catTask?.optionalChallenge && girl.catTask.cuddledPickup
      ? pickUpCuddledCatWithLucy(context.cats, targetCatId, girl, { allowFurniture: true })
      : beginCatCollection(context.cats, targetCatId);
    if (!targetCatId || !pickedUp) {
      girl.mode = girl.catTask?.resumeMode ?? 'mischief';
      girl.catTask = null;
      return;
    }
    girl.mode = 'collecting-cat';
    girl.actionRemaining = CAT_PROTOTYPE.pickupDuration;
    girl.speech = 'Come here, lovely.';
    girl.speechRemaining = 2;
  } else if (girl.mode === 'carrying-cat') {
    const targetCatId = girl.catTask?.targetCatId;
    if (girl.catTask?.optionalChallenge) {
      const settled = settleBusyCatInBedroom(context.cats, targetCatId, {
        destination: encounter.config.lucyRoomDestination,
        room: context.catChallengeRoom,
        isClear: (cat, point) => !context.canActorStand
          || context.canActorStand(cat, point, { ignoreActorIds: [girl.id, cat.id] }),
      });
      if (!settled) {
        girl.waitingForRoute = true;
        girl.speech = 'Please give us room.';
        girl.speechRemaining = 1.2;
        return;
      }
      const cat = catById(context.cats, targetCatId);
      if (context.catChallenge && !context.catChallenge.deliveredIds.includes(targetCatId)) {
        context.catChallenge.deliveredIds.push(targetCatId);
      }
      girl.speech = OPTIONAL_CAT_COLLECTION.dialogue.delivered;
      girl.speechRemaining = 2;
      girl.mode = 'mischief';
      girl.catTask = null;
      girl.carriedToRoomCatId = null;
      context.onOptionalCatDelivered?.(cat);
    } else {
      const settled = settleCatWithLucy(context.cats, targetCatId,
        girl.catTask?.returnToLego ? encounter.config.lucyLegoDestination : null, {
        isClear: (cat, point) => !context.canActorStand
          || context.canActorStand(cat, point, { ignoreActorIds: [girl.id, cat.id] }),
      });
      if (!settled) {
        girl.waitingForRoute = true;
        girl.speech = 'Please give us room.';
        girl.speechRemaining = 1.2;
        return;
      }
      girl.speech = 'You can cuddle here.';
      girl.speechRemaining = 2;
      girl.mode = girl.catTask?.resumeMode ?? 'tidying';
      girl.leftPlayArea = girl.mode === 'playing' ? false : girl.mode === 'tidying' ? true : girl.leftPlayArea;
      girl.catTask = null;
    }
  } else if (girl.mode === 'returning-to-play') {
    girl.mode = 'mischief';
    girl.leftPlayArea = false;
    girl.speech = 'What shall we do now?';
    girl.speechRemaining = 2;
    girl.route = null;
    girl.routeIndex = 0;
    girl.routeTarget = null;
    girl.routeReplanRemaining = 0;
    girl.wanderRemaining = 0;
    girl.wanderDistanceTravelled = 0;
    girl.messDropDistanceRemaining = null;
    girl.roamActivityRemaining = 0;
    beginRoamActivity(girl, encounter, context);
    return;
  } else if (girl.mode === 'returning-to-lego') {
    girl.mode = 'playing';
    girl.leftPlayArea = false;
    girl.speech = 'Back to the Lego.';
    girl.speechRemaining = 1.5;
  } else if (girl.mode === 'roaming-to-destination') {
    girl.mode = 'mischief';
    girl.leftPlayArea = false;
    girl.speech = `Exploring ${girl.roamTargetLabel ?? 'the house'}.`;
    girl.speechRemaining = 1.5;
    resetRoamTimer(girl, encounter);
  } else if (girl.mode === 'approaching-seat') {
    if (girl.seat) {
      girl.x = girl.seat.approach.x;
      girl.y = girl.seat.approach.y;
      girl.mode = 'climbing-onto-seat';
      girl.seat.elapsed = 0;
    } else { girl.mode = 'mischief'; resetRoamTimer(girl, encounter); }
  } else if (girl.mode === 'approaching-couch') {
    const routine = girl.acrobatics;
    if (routine) {
      girl.mode = 'couch-flipping';
      girl.x = routine.approach.x;
      girl.y = routine.approach.y;
      girl.facing = { ...routine.direction };
      routine.elapsed = 0;
      girl.speech = 'Here goes!';
      girl.speechRemaining = 1.1;
    } else {
      girl.mode = 'mischief';
      resetRoamTimer(girl, encounter);
    }
  } else if (girl.mode === 'returning-from-push') {
    girl.mode = 'playing';
    girl.leftPlayArea = false;
    girl.facing = girl.playReturnFacing ?? girl.facing;
    girl.playReturnFacing = null;
    girl.speech = 'Back to the Lego.';
    girl.speechRemaining = 1.4;
  }
  girl.route = null;
  girl.routeTarget = null;
  girl.routeReplanRemaining = 0;
  girl.waitingForRoute = false;
}

function tryGirlYield(girl, direction, blocker, encounter, dt, context) {
  if (!blocker || blocker.id?.localeCompare(girl.id) > 0) return false;
  const bias = [...girl.id].reduce((total, value) => total + value.charCodeAt(0), 0) % 2 ? 1 : -1;
  const step = Math.min(GIRLS_PROTOTYPE.girlSpeed * 0.4 * dt, 5);
  for (const side of [bias, -bias, 0]) {
    const heading = side === 0
      ? { x: -direction.x, y: -direction.y }
      : { x: -direction.y * side, y: direction.x * side };
    const next = { x: girl.x + heading.x * step, y: girl.y + heading.y * step };
    if (!canGirlFollowSegment(girl, girl, next, encounter, context)) continue;
    girl.x = next.x;
    girl.y = next.y;
    girl.facing = heading;
    // Keep the collision-safe route that was already planned. Replacing it
    // with only the final destination makes a successful sidestep cut
    // straight through any walls between the actor and that destination.
    girl.routeReplanRemaining = 0;
    return true;
  }
  return false;
}

function canGirlFollowSegment(girl, from, to, encounter, context) {
  if ((context.solids ?? []).some(solid => sweptCircleTouchesSolid(from, to, girl.radius, solid))) return false;
  const ignorePlayer = context.ignorePlayerForGirlId === girl.id;
  if (!ignorePlayer && context.player && sweptCircleTouchesSolid(from, to, girl.radius,
    { type: 'circle', ...context.player, radius: context.player.radius ?? 14 })) return false;
  if (context.canActorTraverse && !context.canActorTraverse(girl, from, to,
    { ignoreActorIds: ignorePlayer ? ['player'] : [] })) return false;
  return canGirlTraverse(girl, from, to, encounter, context);
}

function advanceGirlRoute(girl, encounter, dt, context) {
  if (girl.mode === 'chasing-cuddle' && context.player?.jump) return 0;
  const speed = girl.mode === 'going-to-room' && girl.fartFleeing && !girl.carriedToRoomCatId
    ? GIRLS_PROTOTYPE.fartFleeSpeed
    : encounter.legoStage === 'gathering' ? GIRLS_PROTOTYPE.legoGatherSpeed
      : girl.mode === 'chasing-cuddle' ? girl.cuddleChase?.speed ?? GIRLS_CUDDLE_CHASE.speed : GIRLS_PROTOTYPE.girlSpeed;
  let trafficTarget = girl.routeTarget ?? girl.pendingLegoReturn;
  for (let index = girl.routeIndex; index < (girl.route?.length ?? 0); index++) {
    if (distance(girl, girl.route[index]) > 0.0000001) { trafficTarget = girl.route[index]; break; }
  }
  if (trafficTarget && context.trafficStep?.(girl, trafficTarget, dt, speed)) return 0;
  if (girl.pendingRouteReplan) {
    const route = plannedRoute(context, girl, girl.routeTarget);
    if (isRoutePending(route)) { waitForGirlRoute(girl, 'replan'); return 0; }
    girl.pendingRouteReplan = false;
    clearGirlRouteWait(girl, 'replan');
    girl.routeReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
    if (route) { girl.route = route; girl.routeIndex = 0; girl.waitingForRoute = false; }
    else { girl.waitingForRoute = true; return 0; }
  }
  if (girl.pendingNavigationPurpose) return 0;
  if (['roaming-to-destination', 'approaching-seat'].includes(girl.mode)) {
    if (!girl.roamProgressPoint || girl.roamProgressTargetId !== girl.roamTargetId
      || distance(girl, girl.roamProgressPoint) >= girl.radius * 2) {
      girl.roamProgressPoint = { x: girl.x, y: girl.y };
      girl.roamProgressTargetId = girl.roamTargetId;
      girl.roamStalledFor = 0;
    }
    girl.roamStalledFor += dt;
    if (girl.roamStalledFor >= GIRLS_PROTOTYPE.roamStallSeconds) {
      // A background visit is optional. Abandon its blocked goal without
      // discarding bedroom work, a carried cat or any other mandatory route.
      // Net movement, rather than blockedFor, prevents tiny yielding steps
      // from disguising a permanent crowd blockage.
      girl.mode = 'mischief';
      girl.seat = null;
      girl.route = null;
      girl.routeTarget = null;
      girl.waitingForRoute = false;
      girl.blockedFor = 0;
      girl.blockedById = null;
      girl.roamProgressPoint = null;
      girl.roamActivityRemaining = GIRLS_PROTOTYPE.roamRetryPause;
      girl.wanderPause = GIRLS_PROTOTYPE.roamRetryPause;
      girl.wanderRemaining = 0;
      girl.speech = 'I’ll go somewhere else.';
      girl.speechRemaining = 1.5;
      return 0;
    }
  } else {
    girl.roamProgressPoint = null;
    girl.roamStalledFor = 0;
  }
  let budget = speed * dt;
  while (girl.route?.[girl.routeIndex]) {
    const lastIndex = girl.route.length - 1;
    if (girl.routeIndex < lastIndex
      && canGirlFollowSegment(girl, girl, girl.route[lastIndex], encounter, context)) girl.routeIndex = lastIndex;
    else {
      // Keep local corner cutting bounded when the final destination is behind
      // a wall. Every shortcut still sweeps the full body over its segment.
      for (let skipped = 0; skipped < 4 && girl.routeIndex + 1 < lastIndex
        && canGirlFollowSegment(girl, girl, girl.route[girl.routeIndex + 1], encounter, context); skipped++) girl.routeIndex++;
    }
    const target = girl.route[girl.routeIndex];
    const remaining = distance(girl, target);
    if (remaining < 0.0000001) { girl.routeIndex++; continue; }
    if (budget <= 0) return 0;
    const facing = normalise({ x: target.x - girl.x, y: target.y - girl.y });
    girl.facing = facing;
    const step = Math.min(remaining, budget);
    const next = { x: girl.x + facing.x * step, y: girl.y + facing.y * step };
    if (!canGirlFollowSegment(girl, girl, next, encounter, context)) {
      const secondsLeft = budget / speed;
      const blocker = context.blockerAt?.(girl, next) ?? null;
      girl.blockedFor = (girl.blockedFor ?? 0) + secondsLeft;
      girl.blockedById = blocker?.id ?? 'geometry';
      if (!context.trafficStep && girl.blockedFor >= 0.55
        && tryGirlYield(girl, facing, blocker, encounter, secondsLeft, context)) return 0;
      if (context.planRoute && girl.routeTarget && girl.routeReplanRemaining <= 0) {
        const replanned = plannedRoute(context, girl, girl.routeTarget);
        if (isRoutePending(replanned)) {
          girl.pendingRouteReplan = true;
          waitForGirlRoute(girl, 'replan');
          return 0;
        }
        girl.routeReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
        if (replanned) {
          girl.route = replanned;
          girl.routeIndex = 0;
          girl.waitingForRoute = false;
          return 0;
        }
      }
      girl.waitingForRoute = true;
      return 0;
    }
    girl.waitingForRoute = false;
    girl.blockedFor = 0;
    girl.blockedById = null;
    girl.x = step === remaining ? target.x : next.x;
    girl.y = step === remaining ? target.y : next.y;
    budget = Math.max(0, budget - step);
    if (['roaming-to-destination', 'approaching-couch', 'approaching-seat', 'chasing-cuddle'].includes(girl.mode)) {
      recordGirlTravel(girl, encounter, step, context);
    }
    if (step >= remaining - 0.0000001) girl.routeIndex++;
  }
  finishGirlRoute(girl, encounter, context);
  return budget / speed;
}

function updateStride(girl, dt) {
  const stride = girl.stride;
  const distance = Math.hypot(girl.x - stride.x, girl.y - stride.y);
  stride.x = girl.x;
  stride.y = girl.y;
  if (dt <= 0) return;
  // A spawn or furniture correction can move her farther than a sprint.
  const speed = distance <= GIRLS_PROTOTYPE.fartFleeSpeed * dt + 0.001 ? distance / dt : 0;
  // Longer steps at a sprint keep individual footfalls visible.
  stride.phase = (stride.phase + Math.min(speed / 10, 12) * dt) % (2 * Math.PI);
  const strength = Math.min(1, speed / (2 * GIRLS_PROTOTYPE.girlSpeed));
  stride.strength += (strength - stride.strength) * (1 - Math.exp(-15 * dt));
  if (strength === 0 && stride.strength < 0.01) stride.strength = 0;
}

export function updateGirls(encounter, dt, context = {}) {
  if (!encounter) return;
  if (encounter.bedroomHoldRemaining > 0) {
    const remaining = encounter.bedroomHoldRemaining - dt;
    encounter.bedroomHoldRemaining = remaining > 1e-8 ? remaining : 0;
    if (encounter.bedroomHoldRemaining > 0) return;
    for (const girl of encounter.girls) {
      // Leave from the actual spawn, which may have shifted to clear furniture.
      startRoute(girl, 'returning-to-play', encounter.config.returnRoutes[girl.id].slice(1));
    }
    dt = Math.max(0, -remaining);
  }
  encounter.catChallenge = context.catChallenge ?? null;
  const cuddleCooldown = encounter.cuddleReleaseRemaining - dt;
  encounter.cuddleReleaseRemaining = cuddleCooldown < 1e-8 ? 0 : cuddleCooldown;
  if (encounter.cuddledBy && encounter.cuddleRemaining !== null) {
    encounter.cuddleRemaining = Math.max(0, encounter.cuddleRemaining - dt);
    if (encounter.cuddleRemaining < 1e-8) {
      const girl = girlById(encounter, encounter.cuddledBy);
      if (girl) {
        girl.mode = encounter.cuddleResumeMode ?? 'mischief';
        girl.speech = 'Off you go!';
        girl.speechRemaining = 1;
      }
      encounter.cuddledBy = null;
      encounter.cuddleRemaining = null;
      encounter.cuddleDuration = null;
      encounter.cuddleResumeMode = null;
      encounter.cuddleReleasedCount += 1;
      encounter.cuddleReleaseRemaining = GIRLS_PROTOTYPE.cuddleReleaseGrace;
      context.onCuddleReleased?.(girl);
    }
  }
  encounter.playCircleReleaseRemaining = Math.max(0, (encounter.playCircleReleaseRemaining ?? 0) - dt);
  for (const cloud of encounter.gasClouds) cloud.age += dt;
  encounter.gasClouds = encounter.gasClouds.filter(cloud => cloud.age < cloud.duration);
  for (const girl of encounter.girls) {
    let activityDt = dt;
    girl.speechRemaining = Math.max(0, girl.speechRemaining - dt);
    girl.routeReplanRemaining = Math.max(0, (girl.routeReplanRemaining ?? 0) - dt);
    updatePendingFartReaction(girl, encounter, context);
    const optionalCatBusy = updateOptionalCatCollection(girl, encounter, dt, context);
    if (!optionalCatBusy) updateGirlCuddleChase(girl, encounter, dt, context);
    gatherForLego(girl, encounter, context);
    if (girl.pendingLegoReturn) {
      const goal = girl.pendingLegoReturn;
      const route = plannedRoute(context, girl, goal);
      if (isRoutePending(route)) waitForGirlRoute(girl, 'cat-release');
      else startRoute(girl, route ? 'returning-to-lego' : 'playing', route ?? []);
    }
    if (girl.mode === 'reacting') {
      const reactionDt = Math.min(activityDt, girl.reactionRemaining);
      girl.reactionRemaining = Math.max(0, girl.reactionRemaining - reactionDt);
      activityDt -= reactionDt;
      if (girl.reactionRemaining === 0) {
        // A reaction that reaches its normal departure has been delivered.
        // A cat-job pre-emption instead preserves the pending reaction until
        // Lucy has safely completed that job.
        girl.pendingFartReaction = null;
        girl.leftPlayArea = true;
        girl.fartFleeing = true;
        startRoute(girl, 'going-to-room', girl.roomRoute ?? encounter.config.roomRoutes?.[girl.id] ?? []);
      }
    }
    if (['going-to-room', 'returning-to-play', 'returning-from-push', 'going-to-cat', 'carrying-cat',
      'roaming-to-destination', 'approaching-couch', 'approaching-seat', 'going-to-lego', 'returning-to-lego', 'chasing-cuddle'].includes(girl.mode)) {
      activityDt = advanceGirlRoute(girl, encounter, activityDt, context);
    }
    if (girl.mode === 'mischief' && activityDt > 0 && !optionalCatBusy) advanceGirlWander(girl, encounter, activityDt, context);
    if (['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode)) {
      advanceFurnitureSit(girl, encounter, activityDt, context);
    }
    if (['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode)) {
      advanceCouchAcrobatics(girl, encounter, activityDt, context);
    }
    if (girl.mode === 'tidying') {
      if (girl.roomItemsRemaining > 0) {
        girl.roomTidyElapsed += activityDt;
        while (girl.roomTidyElapsed >= GIRLS_PROTOTYPE.roomTidySecondsPerItem && girl.roomItemsRemaining > 0) {
          girl.roomTidyElapsed -= GIRLS_PROTOTYPE.roomTidySecondsPerItem;
          girl.roomItemsRemaining -= 1;
          girl.speech = `${girl.roomItemsRemaining} things left.`;
          girl.speechRemaining = 1.2;
          context.onRoomItemTidied?.(girl);
        }
      }
      if (girl.roomItemsRemaining === 0) {
        startRoute(girl, 'returning-to-play', encounter.config.returnRoutes?.[girl.id] ?? []);
      }
    }
    if (girl.mode === 'collecting-cat') {
      girl.actionRemaining = Math.max(0, girl.actionRemaining - activityDt);
      if (girl.actionRemaining === 0) {
        const targetCat = catById(context.cats, girl.catTask?.targetCatId);
        const fallbackRoute = targetCat?.lucyReturnRoute ?? [];
        const destination = (girl.catTask?.optionalChallenge ? encounter.config.lucyRoomDestination : girl.catTask?.returnToLego
          ? encounter.config.lucyLegoDestination : encounter.config.lucyRoomDestination)
          ?? fallbackRoute[fallbackRoute.length - 1]
          ?? targetCat?.cuddleSpot;
        const route = context.planRoute && destination
          ? plannedRoute(context, girl, destination)
          : fallbackRoute;
        if (isRoutePending(route)) {
          waitForGirlRoute(girl, 'cat-return');
        } else if (!targetCat || !route) {
          clearGirlRouteWait(girl, 'cat-return');
          girl.actionRemaining = CAT_PROTOTYPE.routeReplanDelay;
          girl.waitingForRoute = true;
          girl.speech = 'I need a clear way back.';
          girl.speechRemaining = 1.2;
        } else if ((targetCat.mode === 'carried' && targetCat.carriedBy === girl.id)
          || carryCat(context.cats, targetCat.id, girl.id)) {
          startRoute(girl, 'carrying-cat', route.length ? route : [{ ...destination }]);
        }
      }
    }
    if (girl.catTask?.targetCatId) syncCarriedCat(context.cats, girl.catTask.targetCatId, girl);
    if (girl.carriedToRoomCatId) syncCarriedCat(context.cats, girl.carriedToRoomCatId, girl);
    if (girl.stride) updateStride(girl, dt);
  }
  if (encounter.lucyCall) {
    const call = encounter.lucyCall;
    const assignedLucy = girlById(encounter, 'lucy');
    const queuedCat = catById(context.cats, call.targetCatId);
    const committedTargetValid = assignedLucy && queuedCat && queuedCat.reservedByLucy
      && !['being-collected', 'carried', 'cuddling-in-room'].includes(queuedCat.mode)
      && (!LUCY_CAT_TASK_MODES.includes(assignedLucy.mode)
        || assignedLucy.catTask?.targetCatId === call.targetCatId);
    if (call.committed ? !committedTargetValid
      : !context.callHeld || !canCallLucy(encounter, context.cats, context.player, call.targetCatId)) {
      const lucy = girlById(encounter, 'lucy');
      if (lucy) cancelGirlNavigation(lucy);
      if (call.kind !== 'release' && !releaseCatFromLucyCall(context.cats, call.targetCatId)) {
        releaseCatReservation(context.cats, call.targetCatId);
      }
      encounter.lucyCall = null;
      context.onLucyCallCancelled?.();
    } else {
      call.elapsed += dt;
      if (!call.committed && call.elapsed >= CAT_PROTOTYPE.lucyCallHold && call.kind !== 'release') {
        call.committed = true;
        context.onMessage?.('Lucy heard you and is finding a clear route to the cat.');
      }
      call.routeRetryRemaining = Math.max(0, call.routeRetryRemaining - dt);
      if (call.elapsed >= CAT_PROTOTYPE.lucyCallHold && call.routeRetryRemaining === 0) {
        const lucy = girlById(encounter, 'lucy');
        const targetCat = catById(context.cats, call.targetCatId);
        if (call.kind === 'release') {
          if (releaseCatFromLucy(context.cats, call.targetCatId, {
            isClear: (cat, point) => !context.canActorStand
              || context.canActorStand(cat, point, { ignoreActorIds: [cat.id] }),
          })) {
            encounter.lucyCall = null;
            if (lucy.carriedToRoomCatId === call.targetCatId) lucy.carriedToRoomCatId = null;
            if (lucy.catTask?.targetCatId === call.targetCatId) {
              const resumeMode = lucy.catTask.resumeMode;
              lucy.catTask = null;
              const lego = encounter.config.lucyLegoDestination;
              if (resumeMode === 'playing' && lego) {
                startRoute(lucy, 'returning-to-lego', []);
                lucy.pendingLegoReturn = { ...lego };
                waitForGirlRoute(lucy, 'cat-release');
              } else startRoute(lucy, resumeMode, []);
            }
            lucy.speech = 'Off you go, lovely.';
            lucy.speechRemaining = 2;
            context.onLucyReleased?.(targetCat);
          } else {
            call.routeRetryRemaining = CAT_PROTOTYPE.routeReplanDelay;
            context.onLucyRouteBlocked?.();
          }
        } else {
          reserveCatForLucy(context.cats, call.targetCatId);
          const fallbackRoute = lucyRouteToCat(lucy, targetCat);
          const route = plannedLucyRouteToCat(lucy, targetCat, context, fallbackRoute);
          if (isRoutePending(route)) {
            // The cat stays reserved while the same candidate is polled.
          } else if (!route) {
            lucy.speech = 'I can’t get through!';
            lucy.speechRemaining = 2;
            call.routeRetryRemaining = CAT_PROTOTYPE.routeReplanDelay;
            if (!call.routeBlockedNotified) {
              call.routeBlockedNotified = true;
              context.onLucyRouteBlocked?.();
            }
          } else {
            encounter.lucyCall = null;
            lucy.catTask = {
              targetCatId: targetCat.id,
              resumeMode: lucy.mode === 'playing' ? 'playing'
                : encounter.config.catTaskResumeMode ?? 'tidying',
              returnToLego: lucy.mode === 'playing' && Boolean(encounter.config.lucyLegoDestination),
            };
            lucy.speech = 'I heard you!';
            lucy.speechRemaining = 2;
            lucy.leftPlayArea = true;
            if (lucy.seat && ['seated-on-furniture', 'climbing-off-seat'].includes(lucy.mode)) {
              lucy.seat.pendingRoute = route;
              lucy.seat.pendingOrigin = { ...lucy.seat.approach };
              beginSeatExit(lucy);
            } else {
              lucy.seat = null;
              startRoute(lucy, 'going-to-cat', route);
            }
            context.onLucySummoned?.(targetCat);
          }
        }
      }
    }
  }
  if (encounter.legoStage === 'gathering' && encounter.girls.every(girl => girl.mode === 'waiting-for-lego')) {
    encounter.legoStage = 'tipping';
    encounter.legoTipElapsed = 0;
    for (const girl of encounter.girls) {
      girl.mode = 'playing';
      girl.leftPlayArea = false;
      girl.facing = normalise({ x: encounter.playCircle.centre.x - girl.x,
        y: encounter.playCircle.centre.y - girl.y });
      girl.speech = 'Look at all this Lego!';
      girl.speechRemaining = 2;
    }
    for (const piece of encounter.lego) {
      piece.x = encounter.tub.position.x; piece.y = encounter.tub.position.y;
      piece.tidy = false;
    }
  }
  advanceLegoTip(encounter, dt);
  if (encounter.config.cuddleEnabled && encounter.legoStage !== 'gathering' && !encounter.cuddledBy && !context.playerBusy) {
    tryStartCuddle(encounter, context.player, encounter.config.cuddleGirlId, context);
  }
  refreshCompletion(encounter, context.cats);
}

// Shared by scatter placement and sweeping. Sample the whole swept circle,
// including the starting point, rather than trusting a clear endpoint beyond
// a chair corner or a thin wall. The optional floor check also serves setup.
export function legoPathClear(from, to, radius, solids, isWalkable = () => true) {
  const steps = Math.max(1, Math.ceil(distance(from, to) / Math.max(1, Math.min(3, radius / 2))));
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    if (!isWalkable(point, radius) || solids.some(solid => circleTouchesSolid(point.x, point.y, radius, solid))) return false;
  }
  return true;
}

export function sweepLego(encounter, { player, pose, tail, dt, solids = [], cats = null } = {}) {
  if (!encounter || encounter.legoStage !== 'out' || girlsBlockingLegoSweep(encounter) > 0 || !player) return 0;
  const activeSweep = pose?.kind === 'sweep' && tail?.active;
  let moved = 0;
  for (const piece of encounter.lego) {
    if (piece.tidy) continue;
    let touchingTail = false;
    if (activeSweep) {
      const arc = tail.arc?.length > 1 ? tail.arc : [tail.root, tail.tip];
      let contactDistance = Infinity;
      for (let index = 1; index < arc.length; index += 1) {
        const start = arc[index - 1];
        const end = arc[index];
        const segment = { x: end.x - start.x, y: end.y - start.y };
        const lengthSquared = segment.x ** 2 + segment.y ** 2;
        const projection = lengthSquared > 0
          ? Math.max(0, Math.min(1, ((piece.x - start.x) * segment.x + (piece.y - start.y) * segment.y) / lengthSquared))
          : 0;
        const nearest = { x: start.x + segment.x * projection, y: start.y + segment.y * projection };
        contactDistance = Math.min(contactDistance, distance(piece, nearest));
      }
      touchingTail = contactDistance <= piece.radius + (tail.halfWidth ?? 4);
      if (touchingTail && !piece.scoot) {
        piece.scoot = { homing: true };
      }
    }
    // The target supplies direction only. The block moves exclusively while
    // the visible tail is physically touching it during an active wag.
    if (!piece.scoot || !touchingTail) continue;
    const toTub = {
      x: encounter.tub.position.x - piece.x,
      y: encounter.tub.position.y - piece.y,
    };
    const tubDistance = Math.hypot(toTub.x, toTub.y);
    const direction = normalise(toTub);
    // A moving tail must not leave a contacted block behind. Diagonal
    // tail-first movement is faster than axial movement in the greybox, so
    // use Broichan's actual speed rather than a fixed nominal walk speed.
    const sweepSpeed = Math.max(GIRLS_PROTOTYPE.sweepSpeed,
      Math.hypot(player.velocity?.x ?? 0, player.velocity?.y ?? 0));
    // Only the clear floor up to the tub's receiving edge is travelled. Its
    // centre can sit against shelving, like the other storage destinations.
    const toReceivingEdge = Math.max(0, tubDistance - encounter.tub.radius - piece.radius);
    const step = Math.min(toReceivingEdge, sweepSpeed * dt);
    const next = {
      x: piece.x + direction.x * step,
      y: piece.y + direction.y * step,
    };
    if (!legoPathClear(piece, next, piece.radius, solids)) {
      piece.scoot = null;
      continue;
    }
    if (step >= toReceivingEdge - 1e-8) {
      piece.tidy = true;
      piece.scoot = null;
      piece.x = encounter.tub.position.x;
      piece.y = encounter.tub.position.y;
      moved += step;
      continue;
    }
    piece.x = next.x;
    piece.y = next.y;
    moved += step;
  }
  refreshCompletion(encounter, cats);
  return moved;
}
