import { circleTouchesSolid } from './collision-geometry.js?v=1';
import { isSightBlocked } from './restricted-wing.js?v=4-layout-refresh-1';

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
  legoRadius: 6,
  sweepSpeed: 45,
  messDropMinDistance: 24,
  messDropMaxDistance: 48,
  lucyCallRange: 66,
  lucyCallHold: 0.6,
  catRadius: 13,
  catGuardRadius: 34,
  catPickupDuration: 0.75,
  roomTidySecondsPerItem: 2.4,
  playCirclePushPadding: 3,
  playCircleApproachSpeed: 105,
  playCirclePushSpeed: 68,
  playCircleContactOverlap: 0,
  roamPauseMin: 2.5,
  roamPauseMax: 6.5,
  couchFlipDuration: 1.15,
  couchSitDuration: 1.6,
  couchStandDuration: 0.65,
  routeReplanDelay: 0.2,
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
      trait: GIRL_FUTURE_TRAITS[girl.id],
    })),
    lego: config.lego.map(piece => ({
      ...piece,
      x: piece.position.x,
      y: piece.position.y,
      radius: GIRLS_PROTOTYPE.legoRadius,
      scoot: null,
      tidy: false,
    })),
    tub: { ...config.legoTub, position: { ...config.legoTub.position } },
    playCircle: config.playCircle ? {
      centre: { ...config.playCircle.centre },
      radius: config.playCircle.radius,
    } : null,
    playCircleIntrusions: 0,
    playCirclePush: null,
    fartSupply: config.unlimitedFarts ? Infinity : (config.fartSupply ?? GIRLS_PROTOTYPE.fartSupply),
    gasClouds: [],
    cuddledBy: null,
    cuddleReleasedCount: 0,
    lucyCall: null,
    messCreatedCount: 0,
    messTarget: config.girls.reduce((total, girl) => total + (girl.messDropCount ?? 1), 0),
    random: config.random ?? Math.random,
    cat: config.cat ? {
      ...config.cat,
      x: config.cat.position.x,
      y: config.cat.position.y,
      radius: GIRLS_PROTOTYPE.catRadius,
      mode: 'obstructing',
      carriedBy: null,
      warningRemaining: 0,
    } : null,
    catIntrusions: 0,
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

export function legoRemaining(encounter) {
  return encounter?.lego.filter(piece => !piece.tidy).length ?? 0;
}

export function roomItemsRemaining(encounter) {
  return encounter?.girls.reduce((total, girl) => total + girl.roomItemsRemaining, 0) ?? 0;
}

export function catNeedsLucy(encounter) {
  return encounter?.cat?.mode === 'obstructing';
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

function pushPlayerFrom(centre, target, player) {
  const direction = normalise({ x: target.x - centre.x, y: target.y - centre.y });
  player.x = target.x;
  player.y = target.y;
  player.velocity = { x: direction.x * GIRLS_PROTOTYPE.girlSpeed, y: direction.y * GIRLS_PROTOTYPE.girlSpeed };
  return direction;
}

/**
 * Before the opening fart, the nearest girl claims an intruding Broichan and
 * approaches him. Actual paired motion is advanced by updatePlayCirclePush().
 */
export function beginPlayCirclePush(encounter, player, { canStand, onMessage } = {}) {
  const circle = encounter?.playCircle;
  const playingGirls = encounter?.girls.filter(girl => !girl.leftPlayArea && girl.mode === 'playing') ?? [];
  if (!circle || !player || encounter.playCirclePush || playingGirls.length === 0) return { started: false };

  const girl = [...playingGirls].sort((left, right) => distance(left, player) - distance(right, player))[0];
  const target = clearPushTarget(circle.centre, circle.radius, player,
    (point, radius) => !canStand || canStand(point, radius, girl.id));
  if (!target) return { started: false };

  const direction = normalise({ x: target.x - circle.centre.x, y: target.y - circle.centre.y });
  const speech = PLAY_CIRCLE_PROTESTS[girl.id] ?? 'Go away, Broichan!';
  encounter.playCirclePush = {
    girlId: girl.id,
    phase: 'approaching',
    target,
    direction,
    returnPosition: { x: girl.x, y: girl.y },
    returnFacing: { ...girl.facing },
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
    const delta = { x: contactPoint.x - girl.x, y: contactPoint.y - girl.y };
    const remaining = Math.hypot(delta.x, delta.y);
    const direction = normalise(delta);
    const step = Math.min(remaining, GIRLS_PROTOTYPE.playCircleApproachSpeed * dt);
    const next = { x: girl.x + direction.x * step, y: girl.y + direction.y * step };
    girl.facing = direction;
    if (canGirlStand(girl, next, encounter, { ...context, ignorePlayerForGirlId: girl.id })) {
      girl.x = next.x;
      girl.y = next.y;
      if (remaining <= step + 0.001) {
        push.phase = 'pushing';
        girl.facing = { ...push.direction };
        context.onMessage?.(`${girl.label} has hold of Broichan and is pushing him out.`);
      }
      return { active: true, moved: 0 };
    }
    return { active: true, moved: 0, waiting: true };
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
  const playerClear = !context.canPlayerStand
    || context.canPlayerStand(nextPlayer, player.radius ?? 14, girl.id);
  const girlClear = canGirlStand(girl, nextGirl, encounter, { ...context, ignorePlayerForGirlId: girl.id });
  if (!playerClear || !girlClear) return { active: true, moved: 0, waiting: true };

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

/** The blocking cat yields only when Lucy physically comes to collect it. */
export function repelPlayerFromCat(encounter, player, { canStand, onMessage } = {}) {
  const cat = encounter?.cat;
  if (!cat || cat.mode !== 'obstructing' || !player) return { pushed: false };
  const target = clearPushTarget(cat, GIRLS_PROTOTYPE.catGuardRadius, player, canStand);
  if (!target) return { pushed: false };

  const direction = pushPlayerFrom(cat, target, player);
  cat.warningRemaining = 2;
  encounter.catIntrusions += 1;
  onMessage?.('The cat hisses and drives Broichan back. Hold Space nearby to call Lucy.');
  return { pushed: true, target, direction };
}

function refreshCompletion(encounter) {
  encounter.complete = legoRemaining(encounter) === 0 && roomItemsRemaining(encounter) === 0
    && encounter.messCreatedCount >= encounter.messTarget
    && (!encounter.config.requireCatRemoval || encounter.cat?.mode === 'cuddling-in-room');
}

export function canCallLucy(encounter, player) {
  const lucy = girlById(encounter, 'lucy');
  const unavailable = ['going-to-cat', 'collecting-cat', 'carrying-cat', 'cuddling', 'restraining'];
  return Boolean(catNeedsLucy(encounter) && lucy && !unavailable.includes(lucy.mode) && player
    && distance(player, encounter.cat) <= GIRLS_PROTOTYPE.lucyCallRange);
}

export function beginLucyCall(encounter, player) {
  if (!canCallLucy(encounter, player)) return false;
  encounter.lucyCall = { elapsed: 0 };
  return true;
}

function lucyRouteToCat(encounter, lucy) {
  const cat = encounter.config.cat;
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

function plannedLucyRouteToCat(encounter, lucy, context, fallbackRoute) {
  if (!context.planRoute) return fallbackRoute;
  const fallbackMatchesCurrentLocation = ['going-to-room', 'returning-to-play', 'playing', 'reacting', 'tidying']
    .includes(lucy.mode);
  const cat = encounter.cat;
  if (!cat) return null;
  const preferred = fallbackRoute[fallbackRoute.length - 1];
  const clearance = lucy.radius + cat.radius + 4;
  const awayFromPlayer = context.player && distance(context.player, cat) > 0.001
    ? normalise({ x: cat.x - context.player.x, y: cat.y - context.player.y })
    : preferred
      ? normalise({ x: preferred.x - cat.x, y: preferred.y - cat.y })
      : { x: -1, y: 0 };
  const candidates = preferred ? [{ ...preferred }] : [];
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
  lucy.mode = 'going-to-cat';
  try {
    for (const target of candidates) {
      const route = context.planRoute(lucy, target);
      if (route === null) continue;
      return route?.length ? route : [{ ...target }];
    }
  } finally {
    lucy.mode = previousMode;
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
    !girl.leftPlayArea && !['reacting', 'going-to-room'].includes(girl.mode)
      && (girl.id === encounter.cuddledBy || gasTouchesGirl(origin, facing, girl, solids)));
  const reactions = { elizabeth: 'That’s disgusting!', julia: 'Urgh!', lucy: 'Broichan!' };
  for (const girl of affected) beginReaction(encounter, girl, reactions[girl.id] ?? 'Disgusting!');
  onMessage?.(affected.length
    ? `${affected.map(girl => girl.label).join(', ')} ${affected.length === 1 ? 'is' : 'are'} going to tidy ${affected.length === 1 ? 'her room' : 'their rooms'}.`
    : 'A green cloud drifts out, but it does not reach any of the girls.');
  return { emitted: true, affected };
}

export function tryStartCuddle(encounter, player, girlId = encounter?.config.cuddleGirlId) {
  if (!encounter?.config.cuddleEnabled || encounter.cuddledBy || encounter.fartSupply <= 0
    || !player || player.impactRecovery > 0) return false;
  const eligibleModes = encounter.config.cuddleOnlyAfterRoomTidy ? ['mischief'] : ['playing', 'mischief'];
  const girl = girlById(encounter, girlId) ?? encounter.girls
    .filter(candidate => eligibleModes.includes(candidate.mode))
    .sort((left, right) => distance(left, player) - distance(right, player))[0];
  if (!girl || !eligibleModes.includes(girl.mode) || distance(girl, player) > GIRLS_PROTOTYPE.cuddleRange) return false;
  girl.mode = 'cuddling';
  girl.speech = 'Cuddle time!';
  girl.speechRemaining = Infinity;
  encounter.cuddledBy = girl.id;
  return true;
}

function canGirlStand(girl, point, encounter, context) {
  if (context.isWalkable && !context.isWalkable(point, girl.radius)) return false;
  if ((context.solids ?? []).some(solid => circleTouchesSolid(point.x, point.y, girl.radius, solid))) return false;
  if (context.player && context.ignorePlayerForGirlId !== girl.id
    && distance(point, context.player) < girl.radius + (context.player.radius ?? 14) - 0.001) return false;
  if (encounter.cat?.mode === 'obstructing' && girl.mode !== 'going-to-cat'
    && distance(point, encounter.cat) < girl.radius + encounter.cat.radius - 0.001) return false;
  // Their authored room routes are a small, staggered crowd movement. They may
  // brush past one another rather than deadlocking in a single-width exit.
  return true;
}

function startRoute(girl, mode, route) {
  girl.mode = mode;
  girl.route = route;
  girl.routeIndex = 0;
  girl.routeTarget = route?.length ? { ...route[route.length - 1] } : null;
  girl.routeReplanRemaining = 0;
  girl.waitingForRoute = false;
}

function finishGirlRoute(girl, encounter, context) {
  if (girl.mode === 'going-to-room') {
    girl.mode = 'tidying';
    girl.speech = 'Tidying my room.';
    girl.speechRemaining = 1.8;
    girl.leftPlayArea = true;
  } else if (girl.mode === 'going-to-cat') {
    girl.mode = 'collecting-cat';
    girl.actionRemaining = GIRLS_PROTOTYPE.catPickupDuration;
    girl.speech = 'Come here, lovely.';
    girl.speechRemaining = 2;
    encounter.cat.mode = 'being-collected';
  } else if (girl.mode === 'carrying-cat') {
    girl.speech = 'You can cuddle here.';
    girl.speechRemaining = 2;
    encounter.cat.mode = 'cuddling-in-room';
    encounter.cat.carriedBy = null;
    encounter.cat.x = girl.x + 17;
    encounter.cat.y = girl.y + 4;
    girl.mode = 'tidying';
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
  } else if (girl.mode === 'roaming-to-destination') {
    girl.mode = 'mischief';
    girl.leftPlayArea = false;
    girl.speech = `Exploring ${girl.roamTargetLabel ?? 'the house'}.`;
    girl.speechRemaining = 1.5;
    resetRoamTimer(girl, encounter);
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

function plannedRoute(context, girl, target) {
  const planned = context.planRoute?.(girl, target);
  if (planned === null) return null;
  return planned?.length ? planned : [{ ...target }];
}

function beginCouchAcrobatics(girl, encounter, context) {
  const couch = encounter.config.couchAcrobatics;
  if (!couch || !(couch.girlIds ?? ['julia']).includes(girl.id)) return false;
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
  };
  girl.speech = 'I’m going over the sofa!';
  girl.speechRemaining = 1.8;
  startRoute(girl, 'approaching-couch', route);
  return true;
}

function beginRoamActivity(girl, encounter, context) {
  if (beginCouchAcrobatics(girl, encounter, context)) return true;
  const targets = (encounter.config.roamTargets ?? [])
    .filter(target => target.id !== girl.roamTargetId && distance(girl, target.position) > 80);
  if (!targets.length) {
    resetRoamTimer(girl, encounter);
    return false;
  }
  const target = targets[Math.floor(randomUnit(encounter) * targets.length)];
  const route = plannedRoute(context, girl, target.position);
  if (!route) {
    resetRoamTimer(girl, encounter);
    return false;
  }
  girl.roamTargetId = target.id;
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

function advanceCouchAcrobatics(girl, encounter, dt, context) {
  const routine = girl.acrobatics;
  if (!routine) {
    girl.mode = 'mischief';
    resetRoamTimer(girl, encounter);
    return;
  }
  if (girl.mode === 'couch-flipping') {
    routine.elapsed = Math.min(GIRLS_PROTOTYPE.couchFlipDuration, routine.elapsed + dt);
    routine.progress = routine.elapsed / GIRLS_PROTOTYPE.couchFlipDuration;
    const eased = routine.progress * routine.progress * (3 - 2 * routine.progress);
    girl.x = routine.approach.x + (routine.seated.x - routine.approach.x) * eased;
    girl.y = routine.approach.y + (routine.seated.y - routine.approach.y) * eased;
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
      girl.waitingForRoute = true;
      return;
    }
    girl.waitingForRoute = false;
    girl.mode = 'couch-standing-up';
    routine.elapsed = 0;
    return;
  }
  if (girl.mode === 'couch-standing-up') {
    routine.elapsed = Math.min(GIRLS_PROTOTYPE.couchStandDuration, routine.elapsed + dt);
    routine.progress = routine.elapsed / GIRLS_PROTOTYPE.couchStandDuration;
    const eased = routine.progress * routine.progress * (3 - 2 * routine.progress);
    girl.x = routine.seated.x + (routine.stand.x - routine.seated.x) * eased;
    girl.y = routine.seated.y + (routine.stand.y - routine.seated.y) * eased;
    if (routine.progress >= 1) {
      girl.mode = 'mischief';
      girl.acrobatics = null;
      resetRoamTimer(girl, encounter);
    }
  }
}

function advanceGirlRoute(girl, encounter, dt, context) {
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
    const playerBlocksNextStep = context.player && context.ignorePlayerForGirlId !== girl.id
      && distance(next, context.player) < girl.radius + (context.player.radius ?? 14) - 0.001;
    if (playerBlocksNextStep && context.planRoute && girl.routeTarget && girl.routeReplanRemaining <= 0) {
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
  girl.x = next.x;
  girl.y = next.y;
  if (['roaming-to-destination', 'approaching-couch'].includes(girl.mode)) {
    recordGirlTravel(girl, encounter, step, context);
  }
  if (remaining <= step + 0.001) girl.routeIndex += 1;
}

export function updateGirls(encounter, dt, context = {}) {
  if (!encounter) return;
  if (encounter.cat) encounter.cat.warningRemaining = Math.max(0, encounter.cat.warningRemaining - dt);
  for (const cloud of encounter.gasClouds) cloud.age += dt;
  encounter.gasClouds = encounter.gasClouds.filter(cloud => cloud.age < cloud.duration);
  for (const girl of encounter.girls) {
    girl.speechRemaining = Math.max(0, girl.speechRemaining - dt);
    girl.routeReplanRemaining = Math.max(0, (girl.routeReplanRemaining ?? 0) - dt);
    if (girl.mode === 'reacting') {
      girl.reactionRemaining = Math.max(0, girl.reactionRemaining - dt);
      if (girl.reactionRemaining === 0) {
        girl.leftPlayArea = true;
        startRoute(girl, 'going-to-room', girl.roomRoute ?? encounter.config.roomRoutes?.[girl.id] ?? []);
      }
    }
    if (['going-to-room', 'returning-to-play', 'returning-from-push', 'going-to-cat', 'carrying-cat',
      'roaming-to-destination', 'approaching-couch'].includes(girl.mode)) {
      advanceGirlRoute(girl, encounter, dt, context);
    }
    if (girl.mode === 'mischief') advanceGirlWander(girl, encounter, dt, context);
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
        encounter.cat.mode = 'carried';
        encounter.cat.carriedBy = girl.id;
        startRoute(girl, 'carrying-cat', encounter.config.cat?.lucyReturnRoute ?? []);
      }
    }
    if (encounter.cat?.carriedBy === girl.id) {
      encounter.cat.x = girl.x + girl.facing.x * 13;
      encounter.cat.y = girl.y + girl.facing.y * 13;
    }
  }
  if (encounter.lucyCall) {
    if (!context.callHeld || !canCallLucy(encounter, context.player)) {
      encounter.lucyCall = null;
      context.onLucyCallCancelled?.();
    } else {
      encounter.lucyCall.elapsed += dt;
      if (encounter.lucyCall.elapsed >= GIRLS_PROTOTYPE.lucyCallHold) {
        const lucy = girlById(encounter, 'lucy');
        encounter.lucyCall = null;
        const fallbackRoute = lucyRouteToCat(encounter, lucy);
        const route = plannedLucyRouteToCat(encounter, lucy, context, fallbackRoute);
        if (!route) {
          lucy.speech = 'I can’t get through!';
          lucy.speechRemaining = 2;
          context.onLucyRouteBlocked?.();
          return;
        }
        lucy.speech = 'I heard you!';
        lucy.speechRemaining = 2;
        lucy.leftPlayArea = true;
        startRoute(lucy, 'going-to-cat', route);
        context.onLucySummoned?.();
      }
    }
  }
  if (encounter.config.cuddleEnabled && !encounter.cuddledBy) {
    tryStartCuddle(encounter, context.player, encounter.config.cuddleGirlId);
  }
  refreshCompletion(encounter);
}

export function sweepLego(encounter, { player, pose, tail, dt, solids = [] } = {}) {
  const girlsStillPlaying = encounter?.girls.some(girl =>
    !girl.leftPlayArea && ['playing', 'reacting', 'restraining', 'returning-from-push'].includes(girl.mode));
  if (!encounter || girlsStillPlaying || !player) return 0;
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
    const step = Math.min(tubDistance, GIRLS_PROTOTYPE.sweepSpeed * dt);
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
  refreshCompletion(encounter);
  return moved;
}
