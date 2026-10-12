import { circleTouchesSolid } from './collision-geometry.js?v=1';
import { isSightBlocked } from './restricted-wing.js?v=4-layout-refresh-1';
import {
  CAT_PROTOTYPE,
  activeCatFurnitureSpot,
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
  syncCarriedCat,
} from './cat-system.js?v=11-sofa-shoo';

export const GIRLS_PROTOTYPE = Object.freeze({
  girlRadius: 14,
  girlSpeed: 88,
  fartSupply: 9,
  fartRange: 145,
  fartNearRadius: 34,
  fartSpread: 0.38,
  fartDuration: 1.8,
  reactionDuration: 0.7,
  cuddleRange: 31,
  cuddleReleaseGrace: 1,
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
      mode: girl.initialMode ?? 'playing',
      facing: girl.facing ? normalise(girl.facing) : { x: 1, y: 0 },
      speech: 'Playing with Lego…',
      speechRemaining: 0,
      reactionRemaining: 0,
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
    playCirclePush: null,
    playCircleReleaseRemaining: 0,
    playCircleMustExit: false,
    fartSupply: config.unlimitedFarts ? Infinity : (config.fartSupply ?? GIRLS_PROTOTYPE.fartSupply),
    gasClouds: [],
    cuddledBy: null,
    cuddleRemaining: null,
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

export function girlById(encounter, id) {
  return encounter?.girls.find(girl => girl.id === id) ?? null;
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
  if (!encounter || encounter.legoStage !== 'packed') return false;
  encounter.legoStage = 'gathering';
  return true;
}

export function girlsFartAvailable(encounter) {
  return Boolean(encounter && encounter.config.fartEnabled !== false
    && (!encounter.config.legoInitiallyPacked || encounter.legoStage === 'out'));
}

function gatherForLego(girl, encounter, context) {
  if (encounter.legoStage !== 'gathering'
    || ['going-to-lego', 'waiting-for-lego', 'reacting', 'cuddling'].includes(girl.mode)) return;
  // Finish real furniture exits before planning from floor level.
  if (girl.seat && ['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode)) {
    girl.seat.remaining = 0;
    return;
  }
  if (['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode)) return;
  if (girl.routeReplanRemaining > 0) return;
  const route = plannedRoute(context, girl, girl.spawn);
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
  encounter.legoTipElapsed = Math.min(1, encounter.legoTipElapsed + dt);
  const t = encounter.legoTipElapsed;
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
    return Boolean(cat && !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode));
  }
  return Boolean(cats?.cats.some(cat => !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)));
}

const PLAY_CIRCLE_PROTESTS = Object.freeze({
  elizabeth: 'Go away, Broichan!',
  julia: 'Out of our game!',
  lucy: 'Not in the Lego!',
});

function clearPushTarget(centre, radius, player, canStand) {
  const delta = { x: player.x - centre.x, y: player.y - centre.y };
  const playerDistance = Math.hypot(delta.x, delta.y);
  if (playerDistance >= radius) return null;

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
    if (!canStand || canStand(candidate, player.radius ?? 14)) return candidate;
  }
  return null;
}

/**
 * Before the opening fart, the nearest girl claims an intruding Broichan and
 * approaches him. Actual paired motion is advanced by updatePlayCirclePush().
 */
export function beginPlayCirclePush(encounter, player, { canStand, onMessage } = {}) {
  const circle = encounter?.playCircle;
  if (circle && player && encounter.playCircleMustExit) {
    if (distance(player, circle.centre) >= circle.radius + (player.radius ?? 14)) encounter.playCircleMustExit = false;
    return { started: false };
  }
  const playingGirls = encounter?.girls.filter(girl => !girl.leftPlayArea && girl.mode === 'playing') ?? [];
  if (!circle || !player || encounter.playCirclePush || encounter.playCircleReleaseRemaining > 0
    || playingGirls.length === 0) return { started: false };

  const girl = [...playingGirls].sort((left, right) => distance(left, player) - distance(right, player))[0];
  const target = clearPushTarget(circle.centre, circle.radius, player,
    (point, radius) => !canStand || canStand(point, radius, girl.id));
  if (!target) return { started: false };

  const direction = normalise({ x: target.x - player.x, y: target.y - player.y });
  const speech = PLAY_CIRCLE_PROTESTS[girl.id] ?? 'Go away, Broichan!';
  encounter.playCirclePush = {
    girlId: girl.id,
    phase: 'approaching',
    target,
    direction,
    returnPosition: { x: girl.x, y: girl.y },
    returnFacing: { ...girl.facing },
    blockedFor: 0,
    approachRoute: null,
    approachIndex: 0,
    approachReplanRemaining: 0,
  };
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

function finishPlayCirclePush(encounter, player, girl, push, onMessage) {
  encounter.playCirclePush = null;
  player.velocity = { x: 0, y: 0 };
  girl.playReturnFacing = push.returnFacing;
  girl.speech = 'Stay out of our game!';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'returning-from-push', [push.returnPosition]);
  onMessage?.(`${girl.label} releases Broichan outside the play circle.`);
}

function abortBlockedPlayCirclePush(encounter, player, girl, push, onMessage) {
  encounter.playCirclePush = null;
  encounter.playCircleReleaseRemaining = GIRLS_PROTOTYPE.playCircleReleaseGrace;
  encounter.playCircleMustExit = true;
  player.velocity = { x: 0, y: 0 };
  girl.playReturnFacing = push.returnFacing;
  girl.speech = 'The way is blocked — go!';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'returning-from-push', [push.returnPosition]);
  onMessage?.(`${girl.label} lets go because the way out is blocked.`);
}

function waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, onMessage) {
  push.blockedFor = (push.blockedFor ?? 0) + dt;
  if (push.blockedFor < GIRLS_PROTOTYPE.playCircleBlockedAbortDelay) {
    return { active: true, moved: 0, waiting: true };
  }
  abortBlockedPlayCirclePush(encounter, player, girl, push, onMessage);
  return { active: false, moved: 0, waiting: false, aborted: true };
}

/** Move the restraining girl into contact, then move both actors together. */
export function updatePlayCirclePush(encounter, dt, context = {}) {
  const push = encounter?.playCirclePush;
  const player = context.player;
  const girl = push ? girlById(encounter, push.girlId) : null;
  if (!push || !player || !girl || girl.mode !== 'restraining') return { active: false, moved: 0 };

  const contactDistance = girl.radius + (player.radius ?? 14) - GIRLS_PROTOTYPE.playCircleContactOverlap;
  player.velocity = { x: 0, y: 0 };

  if (push.phase === 'approaching') {
    const contactPoint = {
      x: player.x - push.direction.x * contactDistance,
      y: player.y - push.direction.y * contactDistance,
    };
    push.approachReplanRemaining = Math.max(0, push.approachReplanRemaining - dt);
    if (!push.approachRoute && push.approachReplanRemaining === 0) {
      // Walk around Broichan to the pushing side. Ignoring his body here
      // allowed a failed approach to leave the two collision circles overlapped.
      push.approachRoute = plannedRoute(context, girl, contactPoint);
      push.approachIndex = 0;
      push.approachReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
    }
    const waypoint = push.approachRoute?.[push.approachIndex];
    if (!waypoint) return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context.onMessage);
    const delta = { x: waypoint.x - girl.x, y: waypoint.y - girl.y };
    const remaining = Math.hypot(delta.x, delta.y);
    const direction = normalise(delta);
    const step = Math.min(remaining, GIRLS_PROTOTYPE.playCircleApproachSpeed * dt);
    const next = { x: girl.x + direction.x * step, y: girl.y + direction.y * step };
    girl.facing = direction;
    if (canGirlTraverse(girl, girl, next, encounter, context)) {
      push.blockedFor = 0;
      girl.x = next.x;
      girl.y = next.y;
      if (remaining <= step + 0.001) push.approachIndex += 1;
      if (distance(girl, contactPoint) <= 0.001) {
        push.phase = 'pushing';
        girl.facing = { ...push.direction };
        context.onMessage?.(`${girl.label} has hold of Broichan and is pushing him out.`);
      }
      return { active: true, moved: 0 };
    }
    push.approachRoute = null;
    return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context.onMessage);
  }

  const delta = { x: push.target.x - player.x, y: push.target.y - player.y };
  const remaining = Math.hypot(delta.x, delta.y);
  if (remaining <= 0.001) {
    finishPlayCirclePush(encounter, player, girl, push, context.onMessage);
    return { active: false, moved: 0, finished: true };
  }
  const direction = normalise(delta);
  const step = Math.min(remaining, GIRLS_PROTOTYPE.playCirclePushSpeed * dt);
  const nextPlayer = { x: player.x + direction.x * step, y: player.y + direction.y * step };
  const nextGirl = {
    x: nextPlayer.x - direction.x * contactDistance,
    y: nextPlayer.y - direction.y * contactDistance,
  };
  const samples = Math.max(1, Math.ceil(step / 3));
  const playerClear = Array.from({ length: samples }, (_, index) => {
    const t = (index + 1) / samples;
    const point = { x: player.x + (nextPlayer.x - player.x) * t, y: player.y + (nextPlayer.y - player.y) * t };
    return !context.canPlayerStand || context.canPlayerStand(point, player.radius ?? 14, girl.id);
  }).every(Boolean);
  const girlClear = canGirlTraverse(girl, girl, nextGirl, encounter, { ...context, ignorePlayerForGirlId: girl.id });
  if (!playerClear || !girlClear) {
    return waitForBlockedPlayCirclePush(encounter, player, girl, push, dt, context.onMessage);
  }

  push.blockedFor = 0;
  player.x = nextPlayer.x;
  player.y = nextPlayer.y;
  player.facing = { ...direction };
  player.velocity = { x: direction.x * GIRLS_PROTOTYPE.playCirclePushSpeed,
    y: direction.y * GIRLS_PROTOTYPE.playCirclePushSpeed };
  girl.x = nextGirl.x;
  girl.y = nextGirl.y;
  girl.facing = { ...direction };
  if (remaining <= step + 0.001) {
    finishPlayCirclePush(encounter, player, girl, push, context.onMessage);
    return { active: false, moved: step, finished: true };
  }
  return { active: true, moved: step };
}

function refreshCompletion(encounter, cats) {
  encounter.complete = legoRemaining(encounter) === 0 && roomItemsRemaining(encounter) === 0
    && encounter.messCreatedCount >= encounter.messTarget
    && requiredCatsHandled(cats, encounter.config.requiredCatIds ?? []);
}

const LUCY_CAT_TASK_MODES = Object.freeze([
  'going-to-cat', 'collecting-cat', 'carrying-cat', 'cuddling', 'restraining',
]);

export function lucyCallAvailability(encounter, cats, player,
  targetCatId = encounter?.lucyCall?.targetCatId ?? null) {
  const lucy = girlById(encounter, 'lucy');
  const allowedIds = encounter?.config.requiredCatIds ?? null;
  const heldCat = catWithLucy(cats);
  if (legoRemaining(encounter) > 0) {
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
  encounter.lucyCall = { elapsed: 0, targetCatId: cat.id,
    kind: availability.status, routeRetryRemaining: 0 };
  if (availability.status === 'available') holdCatForLucyCall(cats, cat.id);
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

  const previousMode = lucy.mode;
  const previousPosition = { x: lucy.x, y: lucy.y };
  if (lucy.seat && ['seated-on-furniture', 'climbing-off-seat'].includes(lucy.mode)) {
    lucy.x = lucy.seat.approach.x;
    lucy.y = lucy.seat.approach.y;
  }
  lucy.mode = 'going-to-cat';
  try {
    for (const target of candidates) {
      const route = context.planRoute(lucy, target);
      if (route === null) continue;
      return route?.length ? route : [{ ...target }];
    }
  } finally {
    lucy.mode = previousMode;
    lucy.x = previousPosition.x;
    lucy.y = previousPosition.y;
  }
  return fallbackMatchesCurrentLocation ? fallbackRoute : null;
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
    encounter.cuddleResumeMode = null;
    encounter.cuddleReleasedCount += 1;
  }
}

export function emitFart(encounter, { origin, direction, solids = [], cats = null, onMessage } = {}) {
  if (!girlsFartAvailable(encounter)) {
    onMessage?.('Farting becomes available when the girls get the Lego out.');
    return { emitted: false, affected: [] };
  }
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
    !girl.leftPlayArea && !['reacting', 'going-to-room'].includes(girl.mode)
      && (girl.id === encounter.cuddledBy || gasTouchesGirl(origin, facing, girl, solids)));
  const reactions = { elizabeth: 'That’s disgusting!', julia: 'Urgh!', lucy: 'Broichan!' };
  for (const girl of affected) {
    if (girl.id === 'lucy' && encounter.config.lucyLegoDestination) {
      const cat = catWithLucy(cats);
      if (cat && pickUpCuddledCatWithLucy(cats, cat.id, girl)) girl.carriedToRoomCatId = cat.id;
    }
    beginReaction(encounter, girl, reactions[girl.id] ?? 'Disgusting!');
  }
  onMessage?.(affected.length
    ? `${affected.map(girl => girl.label).join(', ')} ${affected.length === 1 ? 'is' : 'are'} going to tidy ${affected.length === 1 ? 'her room' : 'their rooms'}.`
    : 'A green cloud drifts out, but it does not reach any of the girls.');
  return { emitted: true, affected };
}

export function tryStartCuddle(encounter, player, girlId = encounter?.config.cuddleGirlId, context = {}) {
  const timedCuddle = encounter?.legoStage === 'packed' && encounter.config.preLegoCuddleSeconds > 0;
  if (!encounter?.config.cuddleEnabled || encounter.cuddledBy || encounter.cuddleReleaseRemaining > 0
    || (!timedCuddle && (encounter.fartSupply <= 0 || !girlsFartAvailable(encounter)))
    || !player || player.impactRecovery > 0) return false;
  const eligibleModes = timedCuddle ? ['mischief', 'roaming-to-destination', 'approaching-seat', 'approaching-couch']
    : encounter.config.cuddleOnlyAfterRoomTidy ? ['mischief'] : ['playing', 'mischief'];
  const girl = girlById(encounter, girlId) ?? encounter.girls
    .filter(candidate => eligibleModes.includes(candidate.mode))
    .sort((left, right) => distance(left, player) - distance(right, player))[0];
  if (!girl || !eligibleModes.includes(girl.mode) || distance(girl, player) > GIRLS_PROTOTYPE.cuddleRange
    || isSightBlocked(player, girl, context.solids ?? [])) return false;
  encounter.cuddleResumeMode = girl.mode;
  encounter.cuddleRemaining = timedCuddle ? encounter.config.preLegoCuddleSeconds : null;
  girl.mode = 'cuddling';
  girl.speech = 'Cuddle time!';
  girl.speechRemaining = Infinity;
  encounter.cuddledBy = girl.id;
  context.onCuddleStarted?.(girl, encounter.cuddleRemaining);
  return true;
}

function canGirlStand(girl, point, encounter, context) {
  if (context.isWalkable && !context.isWalkable(point, girl.radius)) return false;
  if ((context.solids ?? []).some(solid => circleTouchesSolid(point.x, point.y, girl.radius, solid))) return false;
  const ignoredActorIds = [];
  if (context.ignorePlayerForGirlId === girl.id) ignoredActorIds.push('player');
  if (context.canActorStand && !context.canActorStand(girl, point, { ignoreActorIds: ignoredActorIds })) return false;
  if (context.player && context.ignorePlayerForGirlId !== girl.id
    && distance(point, context.player) < girl.radius + (context.player.radius ?? 14) - 0.001) return false;
  return true;
}

function canGirlTraverse(girl, from, to, encounter, context) {
  const samples = Math.max(1, Math.ceil(distance(from, to) / 3));
  for (let index = 1; index <= samples; index += 1) {
    const t = index / samples;
    if (!canGirlStand(girl, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, encounter, context)) return false;
  }
  return true;
}

function startRoute(girl, mode, route) {
  girl.mode = mode;
  girl.route = route;
  girl.routeIndex = 0;
  girl.routeTarget = route?.length ? { ...route[route.length - 1] } : null;
  girl.routeReplanRemaining = 0;
  girl.blockedFor = 0;
  girl.blockedById = null;
  girl.waitingForRoute = false;
}

function finishGirlRoute(girl, encounter, context) {
  if (girl.mode === 'going-to-lego') {
    girl.mode = 'waiting-for-lego';
    girl.leftPlayArea = true;
    girl.speech = 'Ready for Lego.';
    girl.speechRemaining = 1.5;
  } else if (girl.mode === 'going-to-room') {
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
    if (!targetCatId || !beginCatCollection(context.cats, targetCatId)) {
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

function randomUnit(encounter) {
  const value = Number(encounter.random());
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0.5;
}

function resetRoamTimer(girl, encounter) {
  const spread = GIRLS_PROTOTYPE.roamPauseMax - GIRLS_PROTOTYPE.roamPauseMin;
  girl.roamActivityRemaining = GIRLS_PROTOTYPE.roamPauseMin + randomUnit(encounter) * spread;
}

function plannedRoute(context, girl, target, options = {}) {
  const planned = context.planRoute?.(girl, target, options);
  if (planned === null) return null;
  return planned?.length ? planned : [{ ...target }];
}

function beginCouchAcrobatics(girl, encounter, context) {
  const couch = encounter.config.couchAcrobatics;
  if (!couch || !(couch.girlIds ?? ['julia']).includes(girl.id)) return false;
  if (context.seatAvailable?.(couch.furnitureId) === false) return false;
  if (randomUnit(encounter) >= (couch.chance ?? 0.24)) return false;
  const route = plannedRoute(context, girl, couch.approach);
  if (!route) return false;
  girl.acrobatics = {
    approach: { ...couch.approach },
    seated: { ...couch.seated },
    stand: { ...couch.stand },
    direction: normalise(couch.direction ?? { x: 0, y: 1 }),
    elapsed: 0,
    progress: 0,
    blockedFor: 0,
  };
  girl.speech = 'I’m going over the sofa!';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'approaching-couch', route);
  return true;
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
      const route = plannedRoute(context, girl, approach);
      if (!route) continue;
      girl.seat = {
        furnitureId: candidate.furnitureId,
        point: { ...candidate.point }, approach: { ...approach },
        approaches: candidate.approaches.map(point => ({ ...point })),
        elapsed: 0,
        remaining: GIRLS_PROTOTYPE.furnitureSitMin + randomUnit(encounter)
          * (GIRLS_PROTOTYPE.furnitureSitMax - GIRLS_PROTOTYPE.furnitureSitMin),
      };
      girl.speech = 'A little sit down.';
      girl.speechRemaining = 1.4;
      startRoute(girl, 'approaching-seat', route);
      return true;
    }
  }
  return false;
}

function beginSeatExit(girl) {
  if (!girl.seat) return false;
  if (girl.mode === 'climbing-off-seat') return true;
  girl.mode = 'climbing-off-seat';
  girl.seat.elapsed = 0;
  return true;
}

function advanceFurnitureSit(girl, encounter, dt, context) {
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
  girl.facing = normalise({ x: target.x - from.x, y: target.y - from.y });
  girl.waitingForRoute = false;
  girl.blockedById = null;
  if (fraction < 1) return;
  if (climbingOn) {
    girl.mode = 'seated-on-furniture';
    girl.speech = 'Comfy.';
    girl.speechRemaining = 1.2;
  } else {
    const pendingRoute = seat.pendingRoute;
    const pendingOrigin = seat.pendingOrigin;
    girl.seat = null;
    if (pendingRoute) {
      const route = pendingOrigin && distance(girl, pendingOrigin) > 0.001
        ? plannedRoute(context, girl, pendingRoute[pendingRoute.length - 1]) : pendingRoute;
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
    else { girl.mode = 'mischief'; resetRoamTimer(girl, encounter); }
  }
}

function beginRoamActivity(girl, encounter, context) {
  if (beginCouchAcrobatics(girl, encounter, context)) return true;
  if (beginFurnitureSit(girl, encounter, context)) return true;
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
  const route = plannedRoute(context, girl, target.position);
  if (!route) {
    resetRoamTimer(girl, encounter);
    return false;
  }
  girl.roamTargetLabel = target.label;
  girl.speech = `Off to ${target.label}.`;
  girl.speechRemaining = 1.5;
  startRoute(girl, 'roaming-to-destination', route);
  return true;
}

function chooseWander(girl, encounter) {
  const angle = randomUnit(encounter) * Math.PI * 2;
  girl.wanderDirection = { x: Math.cos(angle), y: Math.sin(angle) };
  girl.wanderRemaining = 0.7 + randomUnit(encounter) * 1.8;
  girl.wanderPause = randomUnit(encounter) < 0.22 ? 0.25 + randomUnit(encounter) * 0.75 : 0;
}

function recordGirlTravel(girl, encounter, step, context) {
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

function advanceGirlWander(girl, encounter, dt, context) {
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

function advanceCouchAcrobatics(girl, encounter, dt, context) {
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

function tryGirlYield(girl, direction, blocker, encounter, dt, context) {
  if (!blocker || blocker.id?.localeCompare(girl.id) > 0) return false;
  const bias = [...girl.id].reduce((total, value) => total + value.charCodeAt(0), 0) % 2 ? 1 : -1;
  const step = Math.min(GIRLS_PROTOTYPE.girlSpeed * 0.4 * dt, 5);
  for (const side of [bias, -bias, 0]) {
    const heading = side === 0
      ? { x: -direction.x, y: -direction.y }
      : { x: -direction.y * side, y: direction.x * side };
    const next = { x: girl.x + heading.x * step, y: girl.y + heading.y * step };
    if (!canGirlStand(girl, next, encounter, context)) continue;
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

function advanceGirlRoute(girl, encounter, dt, context) {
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
      return;
    }
  } else {
    girl.roamProgressPoint = null;
    girl.roamStalledFor = 0;
  }
  const target = girl.route?.[girl.routeIndex];
  if (!target) {
    finishGirlRoute(girl, encounter, context);
    return;
  }
  const delta = { x: target.x - girl.x, y: target.y - girl.y };
  const remaining = Math.hypot(delta.x, delta.y);
  const facing = normalise(delta);
  girl.facing = facing;
  const step = Math.min(remaining, GIRLS_PROTOTYPE.girlSpeed * dt);
  const next = { x: girl.x + facing.x * step, y: girl.y + facing.y * step };
  if (!canGirlStand(girl, next, encounter, context)) {
    const blocker = context.blockerAt?.(girl, next) ?? null;
    girl.blockedFor = (girl.blockedFor ?? 0) + dt;
    girl.blockedById = blocker?.id ?? 'geometry';
    if (girl.blockedFor >= 0.55 && tryGirlYield(girl, facing, blocker, encounter, dt, context)) return;
    if (context.planRoute && girl.routeTarget && girl.routeReplanRemaining <= 0) {
      const replanned = plannedRoute(context, girl, girl.routeTarget);
      girl.routeReplanRemaining = GIRLS_PROTOTYPE.routeReplanDelay;
      if (replanned) {
        girl.route = replanned;
        girl.routeIndex = 0;
        girl.waitingForRoute = false;
        return;
      }
    }
    girl.waitingForRoute = true;
    return;
  }
  girl.waitingForRoute = false;
  girl.blockedFor = 0;
  girl.blockedById = null;
  girl.x = next.x;
  girl.y = next.y;
  if (['roaming-to-destination', 'approaching-couch', 'approaching-seat'].includes(girl.mode)) {
    recordGirlTravel(girl, encounter, step, context);
  }
  if (remaining <= step + 0.001) girl.routeIndex += 1;
}

export function updateGirls(encounter, dt, context = {}) {
  if (!encounter) return;
  encounter.cuddleReleaseRemaining = Math.max(0, encounter.cuddleReleaseRemaining - dt);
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
    girl.speechRemaining = Math.max(0, girl.speechRemaining - dt);
    girl.routeReplanRemaining = Math.max(0, (girl.routeReplanRemaining ?? 0) - dt);
    gatherForLego(girl, encounter, context);
    if (girl.mode === 'reacting') {
      girl.reactionRemaining = Math.max(0, girl.reactionRemaining - dt);
      if (girl.reactionRemaining === 0) {
        girl.leftPlayArea = true;
        startRoute(girl, 'going-to-room', girl.roomRoute ?? encounter.config.roomRoutes?.[girl.id] ?? []);
      }
    }
    if (['going-to-room', 'returning-to-play', 'returning-from-push', 'going-to-cat', 'carrying-cat',
      'roaming-to-destination', 'approaching-couch', 'approaching-seat', 'going-to-lego'].includes(girl.mode)) {
      advanceGirlRoute(girl, encounter, dt, context);
    }
    if (girl.mode === 'mischief') advanceGirlWander(girl, encounter, dt, context);
    if (['climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat'].includes(girl.mode)) {
      advanceFurnitureSit(girl, encounter, dt, context);
    }
    if (['couch-flipping', 'couch-sitting', 'couch-standing-up'].includes(girl.mode)) {
      advanceCouchAcrobatics(girl, encounter, dt, context);
    }
    if (girl.mode === 'tidying') {
      if (girl.roomItemsRemaining > 0) {
        girl.roomTidyElapsed += dt;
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
      girl.actionRemaining = Math.max(0, girl.actionRemaining - dt);
      if (girl.actionRemaining === 0) {
        const targetCat = catById(context.cats, girl.catTask?.targetCatId);
        const fallbackRoute = targetCat?.lucyReturnRoute ?? [];
        const destination = (girl.catTask?.returnToLego
          ? encounter.config.lucyLegoDestination : encounter.config.lucyRoomDestination)
          ?? fallbackRoute[fallbackRoute.length - 1]
          ?? targetCat?.cuddleSpot;
        const route = context.planRoute && destination
          ? plannedRoute(context, girl, destination)
          : fallbackRoute;
        if (!targetCat || !route) {
          girl.actionRemaining = CAT_PROTOTYPE.routeReplanDelay;
          girl.waitingForRoute = true;
          girl.speech = 'I need a clear way back.';
          girl.speechRemaining = 1.2;
        } else if (carryCat(context.cats, targetCat.id, girl.id)) {
          startRoute(girl, 'carrying-cat', route.length ? route : [{ ...destination }]);
        }
      }
    }
    if (girl.catTask?.targetCatId) syncCarriedCat(context.cats, girl.catTask.targetCatId, girl);
    if (girl.carriedToRoomCatId) syncCarriedCat(context.cats, girl.carriedToRoomCatId, girl);
  }
  if (encounter.lucyCall) {
    const call = encounter.lucyCall;
    if (!context.callHeld || !canCallLucy(encounter, context.cats, context.player, call.targetCatId)) {
      if (call.kind !== 'release' && !releaseCatFromLucyCall(context.cats, call.targetCatId)) {
        releaseCatReservation(context.cats, call.targetCatId);
      }
      encounter.lucyCall = null;
      context.onLucyCallCancelled?.();
    } else {
      call.elapsed += dt;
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
              const route = resumeMode === 'playing' && lego
                ? plannedRoute(context, lucy, lego) : [];
              startRoute(lucy, resumeMode === 'playing' && route ? 'returning-to-lego' : resumeMode,
                route ?? []);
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
          if (!route) {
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
    const step = Math.min(tubDistance, sweepSpeed * dt);
    const next = {
      x: piece.x + direction.x * step,
      y: piece.y + direction.y * step,
    };
    if (distance(next, encounter.tub.position) <= encounter.tub.radius + piece.radius) {
      piece.tidy = true;
      piece.scoot = null;
      piece.x = encounter.tub.position.x;
      piece.y = encounter.tub.position.y;
      moved += step;
      continue;
    }
    if (solids.some(solid => circleTouchesSolid(next.x, next.y, piece.radius, solid))) {
      piece.scoot = null;
      continue;
    }
    piece.x = next.x;
    piece.y = next.y;
    moved += step;
  }
  refreshCompletion(encounter, cats);
  return moved;
}
