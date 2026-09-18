export const CAT_PROTOTYPE = Object.freeze({
  radius: 13,
  guardRadius: 34,
  guardPadding: 3,
  lucyCallRange: 66,
  lucyCallHold: 0.6,
  pickupDuration: 0.75,
  routeReplanDelay: 0.24,
  blockedYieldDelay: 0.55,
  blockedRetargetDelay: 1.8,
  reactionRange: 82,
  retreatDistance: 72,
  reactionCooldown: 3.2,
});

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const normalise = vector => {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
};

export function seededCatRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function randomUnit(system) {
  const value = Number(system.random());
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0.5;
}

function cloneRoute(route) {
  return route?.map(point => ({ ...point })) ?? [];
}

function createCat(config, index) {
  const facing = normalise(config.facing ?? { x: 1, y: 0 });
  return {
    ...config,
    spawn: { ...config.spawn },
    preferredLocations: cloneRoute(config.preferredLocations),
    restSpots: cloneRoute(config.restSpots),
    spawnFallbacks: cloneRoute(config.spawnFallbacks),
    cuddleSpot: { ...config.cuddleSpot },
    lucyApproachRoute: cloneRoute(config.lucyApproachRoute),
    lucyPlayApproachRoute: cloneRoute(config.lucyPlayApproachRoute),
    lucyReturnRoute: cloneRoute(config.lucyReturnRoute),
    x: config.spawn.x,
    y: config.spawn.y,
    radius: CAT_PROTOTYPE.radius,
    facing,
    mode: config.initialMode ?? 'resting',
    activityTimer: config.initialTimer ?? 0,
    activityCount: 0,
    locationIndex: config.initialTargetIndex ?? -1,
    locationDirection: 1,
    route: [],
    routeIndex: 0,
    routeTarget: null,
    waitingForRoute: false,
    replanRemaining: 0,
    blockedFor: 0,
    blockedById: null,
    lastClearPoint: { x: config.spawn.x, y: config.spawn.y },
    carriedBy: null,
    reservedByLucy: false,
    callAttention: false,
    resumeAfterLucy: null,
    warningRemaining: 0,
    reactionRemaining: 0,
    reactionCooldownRemaining: index * 0.4,
    speech: '',
    speechRemaining: 0,
    spawnAdjusted: false,
  };
}

export function createCatSystem(config = {}, options = {}) {
  const random = options.random ?? (config.deterministic ? seededCatRandom(config.seed ?? 1) : Math.random);
  return {
    id: config.id ?? 'cats',
    cats: (config.cats ?? []).map(createCat),
    requiredCatIds: [...(config.requiredCatIds ?? [])],
    random,
    catIntrusions: 0,
  };
}

export function catById(system, id) {
  return system?.cats.find(cat => cat.id === id) ?? null;
}

export function isCatGrounded(cat) {
  return Boolean(cat && cat.mode !== 'carried');
}

export function isCatBlocking(cat) {
  return isCatGrounded(cat);
}

export function blockingCats(system) {
  return system?.cats.filter(isCatBlocking) ?? [];
}

export function catsNeedingLucy(system) {
  return system?.cats.filter(cat => !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)
    && !cat.reservedByLucy) ?? [];
}

export function nearestCallableCat(system, player, { allowedIds = null, targetCatId = null } = {}) {
  if (!system || !player) return null;
  const allowed = allowedIds ? new Set(allowedIds) : null;
  return system.cats
    .filter(cat => (!targetCatId || cat.id === targetCatId)
      && (!allowed || allowed.has(cat.id))
      && !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)
      && (!cat.reservedByLucy || cat.id === targetCatId)
      && distance(cat, player) <= CAT_PROTOTYPE.lucyCallRange)
    .sort((left, right) => distance(left, player) - distance(right, player) || left.id.localeCompare(right.id))[0] ?? null;
}

export function holdCatForLucyCall(system, id) {
  const cat = catById(system, id);
  if (!cat || ['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)) return false;
  cat.callAttention = true;
  return true;
}

export function releaseCatFromLucyCall(system, id) {
  const cat = catById(system, id);
  if (!cat || cat.reservedByLucy) return false;
  cat.callAttention = false;
  return true;
}

export function reserveCatForLucy(system, id) {
  const cat = catById(system, id);
  if (!cat || ['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode)) return false;
  if (!cat.reservedByLucy) {
    cat.resumeAfterLucy = {
      mode: cat.mode,
      activityTimer: cat.activityTimer,
      route: cloneRoute(cat.route),
      routeIndex: cat.routeIndex,
      routeTarget: cat.routeTarget ? { ...cat.routeTarget } : null,
    };
  }
  cat.callAttention = false;
  cat.reservedByLucy = true;
  cat.mode = 'waiting-lucy';
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.waitingForRoute = false;
  return true;
}

export function releaseCatReservation(system, id) {
  const cat = catById(system, id);
  if (!cat || !cat.reservedByLucy) return false;
  const resume = cat.resumeAfterLucy;
  cat.reservedByLucy = false;
  cat.callAttention = false;
  cat.resumeAfterLucy = null;
  cat.mode = resume?.mode ?? 'resting';
  cat.activityTimer = resume?.activityTimer ?? 0;
  cat.route = cloneRoute(resume?.route);
  cat.routeIndex = resume?.routeIndex ?? 0;
  cat.routeTarget = resume?.routeTarget ? { ...resume.routeTarget } : null;
  return true;
}

export function beginCatCollection(system, id) {
  const cat = catById(system, id);
  if (!cat || !cat.reservedByLucy) return false;
  cat.mode = 'being-collected';
  cat.speech = cat.reactionStyle === 'greet' ? 'Purr…' : 'Mrrrow.';
  cat.speechRemaining = 1.4;
  return true;
}

export function carryCat(system, id, carrierId) {
  const cat = catById(system, id);
  if (!cat || cat.mode !== 'being-collected') return false;
  cat.mode = 'carried';
  cat.carriedBy = carrierId;
  return true;
}

export function syncCarriedCat(system, id, carrier, offset = 1) {
  const cat = catById(system, id);
  if (!cat || cat.mode !== 'carried' || !carrier) return false;
  const facing = normalise(carrier.facing ?? { x: 1, y: 0 });
  cat.x = carrier.x + facing.x * offset;
  cat.y = carrier.y + facing.y * offset;
  cat.facing = { ...facing };
  return true;
}

export function settleCatWithLucy(system, id, position = null, { isClear } = {}) {
  const cat = catById(system, id);
  if (!cat || cat.mode !== 'carried') return false;
  const preferred = position ?? cat.cuddleSpot;
  const candidates = [{ ...preferred }];
  for (let radius = 32; radius <= 128; radius += 16) {
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI * 2 / 16;
      candidates.push({
        x: preferred.x + Math.cos(angle) * radius,
        y: preferred.y + Math.sin(angle) * radius,
      });
    }
  }
  const destination = candidates.find(candidate => !isClear || isClear(cat, candidate));
  if (!destination) return false;
  cat.x = destination.x;
  cat.y = destination.y;
  cat.mode = 'cuddling-in-room';
  cat.carriedBy = null;
  cat.reservedByLucy = false;
  cat.resumeAfterLucy = null;
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.activityTimer = Infinity;
  cat.speech = 'Purr…';
  cat.speechRemaining = 1.8;
  return true;
}

export function requiredCatsSettled(system, ids = system?.requiredCatIds ?? []) {
  return ids.every(id => catById(system, id)?.mode === 'cuddling-in-room');
}

export function ensureCollisionSafeCatSpawns(system, { isClear } = {}) {
  if (!system || !isClear) return system;
  const placed = [];
  for (const cat of system.cats) {
    const candidates = [cat.spawn, ...cat.spawnFallbacks, ...cat.restSpots, ...cat.preferredLocations];
    let destination = candidates.find(candidate => isClear(cat, candidate, placed));
    if (!destination) {
      outer: for (let radius = 8; radius <= 240; radius += 8) {
        for (let index = 0; index < 32; index += 1) {
          const angle = index * Math.PI * 2 / 32;
          const candidate = { x: cat.spawn.x + Math.cos(angle) * radius, y: cat.spawn.y + Math.sin(angle) * radius };
          if (isClear(cat, candidate, placed)) { destination = candidate; break outer; }
        }
      }
    }
    if (!destination) throw new Error(`No collision-safe spawn is available for ${cat.label}.`);
    cat.x = destination.x;
    cat.y = destination.y;
    cat.lastClearPoint = { x: destination.x, y: destination.y };
    cat.spawnAdjusted = distance(destination, cat.spawn) > 0.001;
    placed.push(cat);
  }
  return system;
}

function clearPushTarget(cat, player, canStand, canTraverse) {
  const delta = { x: player.x - cat.x, y: player.y - cat.y };
  const directAngle = Math.hypot(delta.x, delta.y) > 0.001 ? Math.atan2(delta.y, delta.x) : 0;
  const targetDistance = CAT_PROTOTYPE.guardRadius + (player.radius ?? 14) + CAT_PROTOTYPE.guardPadding;
  const offsets = [0, Math.PI / 8, -Math.PI / 8, Math.PI / 4, -Math.PI / 4,
    Math.PI / 2, -Math.PI / 2, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI];
  for (const offset of offsets) {
    const angle = directAngle + offset;
    const candidate = { x: cat.x + Math.cos(angle) * targetDistance, y: cat.y + Math.sin(angle) * targetDistance };
    if (canStand && !canStand(candidate, player.radius ?? 14, cat.id)) continue;
    if (canTraverse && !canTraverse(player, candidate, player.radius ?? 14, cat.id)) continue;
    return candidate;
  }
  return null;
}

export function repelPlayerFromCats(system, player, {
  canStand, canTraverse, canSummonLucy, lucyCallStatus, onMessage,
} = {}) {
  if (!system || !player) return { pushed: false };
  const cat = system.cats
    .filter(candidate => !['being-collected', 'carried', 'cuddling-in-room'].includes(candidate.mode))
    .filter(candidate => distance(candidate, player) < CAT_PROTOTYPE.guardRadius)
    .sort((left, right) => distance(left, player) - distance(right, player) || left.id.localeCompare(right.id))[0];
  if (!cat) return { pushed: false };
  const target = clearPushTarget(cat, player, canStand, canTraverse);
  if (!target) return { pushed: false, cat };
  const direction = normalise({ x: target.x - cat.x, y: target.y - cat.y });
  player.x = target.x;
  player.y = target.y;
  player.velocity = { x: direction.x * 54, y: direction.y * 54 };
  cat.warningRemaining = 2;
  cat.reactionRemaining = Math.max(cat.reactionRemaining, 0.8);
  cat.speech = cat.reactionText;
  cat.speechRemaining = 1.4;
  system.catIntrusions += 1;
  const reaction = `${cat.label} ${cat.reactionStyle === 'greet' ? 'chirps but stands firm' : 'stands firm'} and drives Broichan back.`;
  const callStatus = lucyCallStatus
    ? lucyCallStatus(cat)
    : (canSummonLucy ? (canSummonLucy(cat) ? 'available' : 'unavailable') : 'available');
  const instruction = callStatus === 'available'
    ? 'Hold Space nearby to call Lucy.'
    : callStatus === 'busy'
      ? 'Lucy is already helping with a cat.'
      : 'Broichan must find another way around.';
  onMessage?.(`${reaction} ${instruction}`);
  return { pushed: true, cat, target, direction };
}

function restDuration(system, cat) {
  const [minimum = 2, maximum = minimum] = cat.restSeconds ?? [];
  return minimum + randomUnit(system) * Math.max(0, maximum - minimum);
}

function locationPool(cat) {
  const preferred = cat.preferredLocations.map(point => ({ ...point, kind: point.kind ?? 'preferred' }));
  const resting = cat.restSpots.map(point => ({ ...point, kind: 'rest' }));
  return [...preferred, ...resting];
}

function chooseIndex(system, cat, length) {
  if (length <= 1) return 0;
  if (cat.locationPattern === 'random') {
    let index = Math.floor(randomUnit(system) * length);
    if (index === cat.locationIndex) index = (index + 1) % length;
    return index;
  }
  if (cat.locationPattern === 'ping-pong') {
    if (cat.locationIndex < 0) return 0;
    let index = cat.locationIndex + cat.locationDirection;
    if (index >= length || index < 0) {
      cat.locationDirection *= -1;
      index = cat.locationIndex + cat.locationDirection;
    }
    return Math.max(0, Math.min(length - 1, index));
  }
  return (cat.locationIndex + 1 + length) % length;
}

function socialDestination(system, cat, context) {
  if (!(cat.sociality > 0) || !context.socialTargets?.length || randomUnit(system) >= cat.sociality) return null;
  const target = [...context.socialTargets]
    .filter(actor => actor && actor.id !== cat.id && distance(actor, cat) < 240)
    .sort((left, right) => distance(left, cat) - distance(right, cat))[0];
  if (!target) return null;
  const away = normalise({ x: cat.x - target.x, y: cat.y - target.y });
  const separation = cat.radius + (target.radius ?? 14) + 10;
  return { x: target.x + away.x * separation, y: target.y + away.y * separation, kind: 'social' };
}

function requestRoute(cat, target, context) {
  cat.routeTarget = { ...target };
  const planned = context.planRoute?.(cat, target);
  if (planned === null) {
    cat.waitingForRoute = true;
    cat.replanRemaining = CAT_PROTOTYPE.routeReplanDelay;
    return false;
  }
  cat.route = planned?.length ? cloneRoute(planned) : [{ ...target }];
  cat.routeIndex = 0;
  cat.waitingForRoute = false;
  cat.replanRemaining = 0;
  cat.mode = target.kind === 'social' ? 'socialising' : 'wandering';
  return true;
}

function chooseActivity(system, cat, context, { abandonCurrent = false } = {}) {
  if (cat.roamEnabled === false || cat.reservedByLucy || cat.callAttention) return false;
  const social = socialDestination(system, cat, context);
  const pool = locationPool(cat);
  if (!social && !pool.length) {
    cat.activityTimer = restDuration(system, cat);
    return false;
  }
  let target = social;
  if (!target) {
    let index = chooseIndex(system, cat, pool.length);
    if (abandonCurrent && pool.length > 1 && index === cat.locationIndex) index = (index + 1) % pool.length;
    cat.locationIndex = index;
    target = pool[index];
  }
  cat.activityCount += 1;
  return requestRoute(cat, target, context);
}

function tryYield(cat, desired, blocker, context, dt) {
  if (!context.canStand) return false;
  const blockerId = blocker?.id ?? 'player';
  if (blocker && blockerId.localeCompare(cat.id) > 0) return false;
  const bias = [...cat.id].reduce((total, value) => total + value.charCodeAt(0), 0) % 2 ? 1 : -1;
  const directions = [
    { x: -desired.y * bias, y: desired.x * bias },
    { x: desired.y * bias, y: -desired.x * bias },
    { x: -desired.x, y: -desired.y },
  ];
  const step = Math.min((cat.speed ?? 60) * 0.45 * dt, 5);
  for (const direction of directions) {
    const next = { x: cat.x + direction.x * step, y: cat.y + direction.y * step };
    if (!context.canStand(cat, next)) continue;
    cat.x = next.x;
    cat.y = next.y;
    cat.facing = { ...direction };
    cat.lastClearPoint = { ...next };
    cat.route = [];
    cat.routeIndex = 0;
    cat.replanRemaining = 0;
    return true;
  }
  return false;
}

function arrive(cat, system) {
  const targetKind = cat.routeTarget?.kind;
  cat.mode = targetKind === 'social' ? 'socialising' : 'resting';
  cat.activityTimer = targetKind === 'social' ? 1.25 : restDuration(system, cat);
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.waitingForRoute = false;
  cat.blockedFor = 0;
  cat.blockedById = null;
}

function advanceCat(cat, system, dt, context) {
  const target = cat.routeTarget;
  if (!target) {
    chooseActivity(system, cat, context);
    return;
  }
  if (!cat.route.length) {
    cat.waitingForRoute = true;
    cat.blockedFor += dt;
    if (cat.blockedFor >= CAT_PROTOTYPE.blockedRetargetDelay) {
      cat.routeTarget = null;
      cat.replanRemaining = 0;
      cat.blockedFor = 0;
      cat.blockedById = null;
      chooseActivity(system, cat, context, { abandonCurrent: true });
      return;
    }
    if (cat.replanRemaining > 0 || !requestRoute(cat, target, context)) return;
  }
  const waypoint = cat.route[cat.routeIndex];
  if (!waypoint) {
    arrive(cat, system);
    return;
  }
  const delta = { x: waypoint.x - cat.x, y: waypoint.y - cat.y };
  const remaining = Math.hypot(delta.x, delta.y);
  if (remaining <= 0.001) {
    cat.routeIndex += 1;
    if (cat.routeIndex >= cat.route.length) arrive(cat, system);
    return;
  }
  const direction = normalise(delta);
  const step = Math.min(remaining, (cat.speed ?? 60) * dt);
  const next = { x: cat.x + direction.x * step, y: cat.y + direction.y * step };
  const blocker = context.blockerAt?.(cat, next) ?? null;
  if ((context.canStand && !context.canStand(cat, next)) || blocker) {
    cat.waitingForRoute = true;
    cat.blockedFor += dt;
    cat.blockedById = blocker?.id ?? 'geometry';
    if (cat.blockedFor >= CAT_PROTOTYPE.blockedYieldDelay && blocker
      && tryYield(cat, direction, blocker, context, dt)) return;
    if (cat.replanRemaining <= 0) {
      cat.route = [];
      cat.routeIndex = 0;
      cat.replanRemaining = CAT_PROTOTYPE.routeReplanDelay;
    }
    if (cat.blockedFor >= CAT_PROTOTYPE.blockedRetargetDelay) {
      cat.route = [];
      cat.routeIndex = 0;
      cat.routeTarget = null;
      cat.replanRemaining = 0;
      cat.blockedFor = 0;
      chooseActivity(system, cat, context, { abandonCurrent: true });
    }
    return;
  }
  cat.waitingForRoute = false;
  cat.blockedFor = 0;
  cat.blockedById = null;
  cat.x = next.x;
  cat.y = next.y;
  cat.facing = direction;
  cat.lastClearPoint = { ...next };
  if (remaining <= step + 0.001) {
    cat.routeIndex += 1;
    if (cat.routeIndex >= cat.route.length) arrive(cat, system);
  }
}

function beginRetreat(cat, player, context) {
  const delta = { x: cat.x - player.x, y: cat.y - player.y };
  const away = Math.hypot(delta.x, delta.y) > 0.001
    ? normalise(delta)
    : normalise({ x: -(cat.facing?.x ?? 1), y: -(cat.facing?.y ?? 0) });
  for (const offset of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
    const cosine = Math.cos(offset);
    const sine = Math.sin(offset);
    const direction = {
      x: away.x * cosine - away.y * sine,
      y: away.x * sine + away.y * cosine,
    };
    const target = {
      x: cat.x + direction.x * CAT_PROTOTYPE.retreatDistance,
      y: cat.y + direction.y * CAT_PROTOTYPE.retreatDistance,
      kind: 'retreat',
    };
    if (requestRoute(cat, target, context)) return true;
  }
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.waitingForRoute = false;
  cat.replanRemaining = 0;
  cat.mode = 'resting';
  cat.activityTimer = 0.5;
  return false;
}

function reactToPlayer(cat, context) {
  const player = context.player;
  if (!player || cat.reactionCooldownRemaining > 0 || distance(cat, player) > CAT_PROTOTYPE.reactionRange) return false;
  cat.reactionRemaining = 0.85;
  cat.reactionCooldownRemaining = CAT_PROTOTYPE.reactionCooldown;
  cat.speech = cat.reactionText;
  cat.speechRemaining = 1.25;
  cat.facing = normalise({ x: player.x - cat.x, y: player.y - cat.y });
  if (cat.reactionStyle === 'retreat' && !cat.reservedByLucy) {
    cat.activityTimer = 0;
    cat.route = [];
    cat.routeIndex = 0;
    cat.routeTarget = null;
    beginRetreat(cat, player, context);
    return true;
  }
  return false;
}

export function updateCats(system, dt, context = {}) {
  if (!system) return;
  for (const cat of [...system.cats].sort((left, right) => left.id.localeCompare(right.id))) {
    cat.warningRemaining = Math.max(0, cat.warningRemaining - dt);
    cat.reactionRemaining = Math.max(0, cat.reactionRemaining - dt);
    cat.reactionCooldownRemaining = Math.max(0, cat.reactionCooldownRemaining - dt);
    cat.speechRemaining = Math.max(0, cat.speechRemaining - dt);
    cat.replanRemaining = Math.max(0, cat.replanRemaining - dt);
    if (['being-collected', 'carried', 'cuddling-in-room', 'waiting-lucy'].includes(cat.mode)
      || cat.callAttention) continue;
    if (reactToPlayer(cat, context)) continue;
    if (cat.mode === 'resting' || cat.mode === 'socialising') {
      cat.activityTimer = Math.max(0, cat.activityTimer - dt);
      if (cat.activityTimer === 0) chooseActivity(system, cat, context);
      continue;
    }
    advanceCat(cat, system, dt, context);
  }
}
