import { isSightBlocked } from './visibility.js?v=1';

export const CAT_PROTOTYPE = Object.freeze({
  radius: 13,
  nervousRadius: 76,
  nervousFullRadius: 38,
  nervousPace: 0.42,
  lucyCallRange: 66,
  lucyCallHold: 0.6,
  pickupDuration: 0.75,
  routeReplanDelay: 0.24,
  blockedYieldDelay: 0.55,
  blockedRetargetDelay: 1.8,
  returnRouteAttemptLimit: 4,
  reactionRange: 82,
  reactionCooldown: 3.2,
  fleeSpeed: 360,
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

function cloneFurnitureSpots(spots) {
  return spots?.map(spot => ({
    ...spot,
    perch: { ...spot.perch },
    accessPoints: cloneRoute(spot.accessPoints),
    facing: { ...(spot.facing ?? { x: 1, y: 0 }) },
  })) ?? [];
}

export function activeCatFurnitureSpot(cat) {
  if (!cat || cat.surface !== 'furniture') return null;
  if (cat.mode === 'cuddling-in-room') return cat.cuddleFurnitureSpot ?? null;
  return cat.furnitureRestSpots?.[cat.activeFurnitureSpotIndex] ?? null;
}

export function catRenderPoint(cat) {
  return activeCatFurnitureSpot(cat)?.perch ?? (cat ? { x: cat.x, y: cat.y } : null);
}

export function catInteractionPoint(cat) {
  return cat ? { x: cat.x, y: cat.y } : null;
}

function catProximityPoints(cat) {
  if (!cat) return [];
  const spot = activeCatFurnitureSpot(cat);
  if (!spot) return [{ x: cat.x, y: cat.y }];
  return [spot.perch, ...spot.accessPoints];
}

function catProximityDistance(cat, actor) {
  return Math.min(...catProximityPoints(cat).map(point => distance(point, actor)));
}

function createCat(config, index) {
  const facing = normalise(config.facing ?? { x: 1, y: 0 });
  const furnitureRestSpots = cloneFurnitureSpots(config.furnitureRestSpots);
  const configuredFurnitureSpotIndex = config.initialFurnitureSpotId
    ? furnitureRestSpots.findIndex(spot => spot.id === config.initialFurnitureSpotId)
    : config.initialFurnitureSpotIndex;
  const activeFurnitureSpotIndex = Math.max(0, Math.min(
    furnitureRestSpots.length - 1,
    configuredFurnitureSpotIndex >= 0 ? configuredFurnitureSpotIndex : 0,
  ));
  const initialSurface = config.initialSurface ?? (furnitureRestSpots.length ? 'furniture' : 'floor');
  const initialFurnitureSpot = furnitureRestSpots[activeFurnitureSpotIndex];
  if (initialSurface === 'furniture' && !initialFurnitureSpot?.accessPoints.length) {
    throw new Error(`${config.label ?? config.id} needs a collision-safe furniture access point.`);
  }
  const initialPoint = initialSurface === 'furniture'
    ? initialFurnitureSpot.accessPoints[0] : config.spawn;
  return {
    ...config,
    spawn: { ...config.spawn },
    preferredLocations: cloneRoute(config.preferredLocations),
    furnitureRestSpots,
    spawnFallbacks: cloneRoute(config.spawnFallbacks),
    cuddleSpot: { ...config.cuddleSpot },
    cuddleFurnitureSpot: config.cuddleFurnitureSpot
      ? cloneFurnitureSpots([config.cuddleFurnitureSpot])[0] : null,
    lucyApproachRoute: cloneRoute(config.lucyApproachRoute),
    lucyPlayApproachRoute: cloneRoute(config.lucyPlayApproachRoute),
    lucyReturnRoute: cloneRoute(config.lucyReturnRoute),
    x: initialPoint.x,
    y: initialPoint.y,
    radius: CAT_PROTOTYPE.radius,
    facing,
    surface: initialSurface,
    activeFurnitureSpotIndex,
    activeAccessIndex: 0,
    furnitureContext: initialSurface === 'furniture' ? 'rest' : null,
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
    lastClearPoint: { x: initialPoint.x, y: initialPoint.y },
    carriedBy: null,
    cuddledByLucy: false,
    reservedByLucy: false,
    callAttention: false,
    resumeAfterLucy: null,
    warningRemaining: 0,
    reactionRemaining: 0,
    reactionCooldownRemaining: index * 0.4,
    fleeingFromPlayer: false,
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
    handledCatIds: [],
    random,
    catIntrusions: 0,
    nervousCatId: null,
  };
}

export function catById(system, id) {
  return system?.cats.find(cat => cat.id === id) ?? null;
}

export function isCatGrounded(cat) {
  return Boolean(cat && cat.mode !== 'carried'
    && (cat.surface === 'floor' || activeCatFurnitureSpot(cat)?.groundLevel));
}

export function isCatFloorObstacle(cat) {
  return isCatGrounded(cat) && cat.mode !== 'cuddling-in-room';
}

export function floorCats(system) {
  return system?.cats.filter(isCatFloorObstacle) ?? [];
}

// Raised cats make Broichan wary; grounded cats remain live obstacles for
// autonomous routes as they flee.
export function isCatBlocking(cat) {
  return Boolean(cat && cat.surface === 'furniture'
    && !activeCatFurnitureSpot(cat)?.groundLevel
    && !['being-collected', 'carried', 'cuddling-in-room'].includes(cat.mode));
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
      && catProximityDistance(cat, player) <= CAT_PROTOTYPE.lucyCallRange)
    .sort((left, right) => catProximityDistance(left, player) - catProximityDistance(right, player)
      || left.id.localeCompare(right.id))[0] ?? null;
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
      surface: cat.surface,
      furnitureContext: cat.furnitureContext,
      activeFurnitureSpotIndex: cat.activeFurnitureSpotIndex,
      activeAccessIndex: cat.activeAccessIndex,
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
  cat.surface = resume?.surface ?? cat.surface;
  cat.furnitureContext = resume?.furnitureContext ?? cat.furnitureContext;
  cat.activeFurnitureSpotIndex = resume?.activeFurnitureSpotIndex ?? cat.activeFurnitureSpotIndex;
  cat.activeAccessIndex = resume?.activeAccessIndex ?? cat.activeAccessIndex;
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
  cat.surface = 'carried';
  cat.fleeingFromPlayer = false;
  cat.furnitureContext = null;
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
  const furnitureSpot = !position ? cat.cuddleFurnitureSpot : null;
  const preferred = position ?? furnitureSpot?.accessPoints?.[0] ?? cat.cuddleSpot;
  const candidates = furnitureSpot ? cloneRoute(furnitureSpot.accessPoints) : [{ ...preferred }];
  if (!furnitureSpot) {
    for (let radius = 32; radius <= 128; radius += 16) {
      for (let index = 0; index < 16; index += 1) {
        const angle = index * Math.PI * 2 / 16;
        candidates.push({
          x: preferred.x + Math.cos(angle) * radius,
          y: preferred.y + Math.sin(angle) * radius,
        });
      }
    }
  }
  const destination = candidates.find(candidate => !isClear || isClear(cat, candidate));
  if (!destination) return false;
  cat.x = destination.x;
  cat.y = destination.y;
  cat.mode = 'cuddling-in-room';
  cat.surface = furnitureSpot ? 'furniture' : 'floor';
  cat.furnitureContext = furnitureSpot ? 'cuddle' : null;
  if (furnitureSpot) cat.facing = normalise(furnitureSpot.facing);
  cat.carriedBy = null;
  cat.cuddledByLucy = true;
  cat.reservedByLucy = false;
  cat.resumeAfterLucy = null;
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.activityTimer = Infinity;
  cat.speech = 'Purr…';
  cat.speechRemaining = 1.8;
  if (!system.handledCatIds.includes(id)) system.handledCatIds.push(id);
  return true;
}

export function catWithLucy(system) {
  return system?.cats.find(cat => cat.carriedBy === 'lucy' || cat.cuddledByLucy) ?? null;
}

export function pickUpCuddledCatWithLucy(system, id, lucy) {
  const cat = catById(system, id);
  if (!cat || !lucy || cat.mode !== 'cuddling-in-room' || cat.surface !== 'floor'
    || !cat.cuddledByLucy) return false;
  cat.mode = 'carried';
  cat.surface = 'carried';
  cat.furnitureContext = null;
  cat.carriedBy = lucy.id;
  cat.cuddledByLucy = false;
  cat.fleeingFromPlayer = false;
  syncCarriedCat(system, id, lucy);
  return true;
}

export function releaseCatFromLucy(system, id, { isClear } = {}) {
  const cat = catById(system, id);
  if (!cat || (cat.carriedBy !== 'lucy' && !cat.cuddledByLucy)) return false;
  const origin = { x: cat.x, y: cat.y };
  const candidates = [origin];
  for (const radius of [30, 44, 60]) {
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI * 2 / 16;
      candidates.push({ x: origin.x + Math.cos(angle) * radius,
        y: origin.y + Math.sin(angle) * radius });
    }
  }
  const clear = candidates.find(point => !isClear || isClear(cat, point));
  if (!clear) return false;
  Object.assign(cat, clear);
  cat.mode = 'returning-to-furniture';
  cat.surface = 'floor';
  cat.fleeingFromPlayer = false;
  cat.furnitureContext = null;
  cat.carriedBy = null;
  cat.cuddledByLucy = false;
  cat.reservedByLucy = false;
  cat.callAttention = false;
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.activityTimer = 0;
  cat.speech = 'Mrrp!';
  cat.speechRemaining = 1.2;
  return true;
}

export function requiredCatsHandled(system, ids = system?.requiredCatIds ?? []) {
  return ids.every(id => system?.handledCatIds.includes(id));
}

export function requiredCatsSettled(system, ids = system?.requiredCatIds ?? []) {
  return ids.every(id => catById(system, id)?.mode === 'cuddling-in-room');
}

export function ensureCollisionSafeCatSpawns(system, { isClear } = {}) {
  if (!system || !isClear) return system;
  const placed = [];
  for (const cat of system.cats) {
    const furnitureCandidates = cat.furnitureRestSpots.flatMap((spot, spotIndex) =>
      spot.accessPoints.map((point, accessIndex) => ({
        point, surface: 'furniture', spotIndex, accessIndex, furnitureId: spot.furnitureId,
      })))
      .sort((left, right) => Number(right.spotIndex === cat.activeFurnitureSpotIndex)
        - Number(left.spotIndex === cat.activeFurnitureSpotIndex)
        || Number(right.accessIndex === cat.activeAccessIndex) - Number(left.accessIndex === cat.activeAccessIndex)
        || left.spotIndex - right.spotIndex || left.accessIndex - right.accessIndex);
    const floorCandidates = [cat.spawn, ...cat.spawnFallbacks, ...cat.preferredLocations]
      .map(point => ({ point, surface: 'floor' }));
    const candidates = cat.surface === 'furniture'
      ? [...furnitureCandidates, ...floorCandidates] : [...floorCandidates, ...furnitureCandidates];
    const desired = { x: cat.x, y: cat.y };
    let selection = candidates.find(candidate => (
      candidate.surface !== 'furniture'
        || !placed.some(other => activeCatFurnitureSpot(other)?.furnitureId === candidate.furnitureId)
    ) && isClear(cat, candidate.point, placed));
    if (!selection) {
      outer: for (let radius = 8; radius <= 240; radius += 8) {
        for (let index = 0; index < 32; index += 1) {
          const angle = index * Math.PI * 2 / 32;
          const candidate = { x: cat.spawn.x + Math.cos(angle) * radius, y: cat.spawn.y + Math.sin(angle) * radius };
          if (isClear(cat, candidate, placed)) {
            selection = { point: candidate, surface: 'floor' };
            break outer;
          }
        }
      }
    }
    if (!selection) throw new Error(`No collision-safe spawn is available for ${cat.label}.`);
    const destination = selection.point;
    cat.x = destination.x;
    cat.y = destination.y;
    cat.surface = selection.surface;
    cat.furnitureContext = selection.surface === 'furniture' ? 'rest' : null;
    if (selection.surface === 'furniture') {
      cat.activeFurnitureSpotIndex = selection.spotIndex;
      cat.activeAccessIndex = selection.accessIndex;
      cat.facing = normalise(cat.furnitureRestSpots[selection.spotIndex].facing);
    }
    cat.lastClearPoint = { x: destination.x, y: destination.y };
    cat.spawnAdjusted = distance(destination, desired) > 0.001;
    placed.push(cat);
  }
  return system;
}

export function nervousCatNearPlayer(system, player) {
  if (!system || !player) return null;
  const candidate = blockingCats(system)
    .map(cat => ({ cat, distance: catProximityDistance(cat, player) }))
    .filter(entry => entry.distance < CAT_PROTOTYPE.nervousRadius)
    .sort((left, right) => left.distance - right.distance
      || left.cat.id.localeCompare(right.cat.id))[0];
  if (!candidate) return null;
  const strength = Math.min(1, Math.max(0,
    (CAT_PROTOTYPE.nervousRadius - candidate.distance)
      / (CAT_PROTOTYPE.nervousRadius - CAT_PROTOTYPE.nervousFullRadius)));
  return {
    ...candidate,
    strength,
    pace: 1 - (1 - CAT_PROTOTYPE.nervousPace) * strength,
    lookAt: catRenderPoint(candidate.cat),
  };
}

export function reactPlayerToCats(system, player, { lucyCallStatus, onMessage } = {}) {
  const encounter = nervousCatNearPlayer(system, player);
  if (player) player.catGlance = encounter
    ? { ...encounter.lookAt, strength: encounter.strength } : null;
  if (!system) return encounter;
  const previousId = system.nervousCatId;
  system.nervousCatId = encounter?.cat.id ?? null;
  if (!encounter || encounter.cat.id === previousId) return encounter;
  const cat = encounter.cat;
  cat.warningRemaining = 1;
  cat.reactionRemaining = Math.max(cat.reactionRemaining, 0.8);
  cat.facing = normalise({ x: player.x - encounter.lookAt.x, y: player.y - encounter.lookAt.y });
  cat.speech = cat.reactionText;
  cat.speechRemaining = 1.2;
  system.catIntrusions += 1;
  const furnitureLabel = activeCatFurnitureSpot(cat)?.label ?? 'furniture';
  const callStatus = lucyCallStatus?.(cat) ?? 'available';
  const instruction = callStatus === 'available' ? 'Hold Space nearby to call Lucy.'
    : callStatus === 'lego-first' ? 'Lucy is still busy with the Lego.'
    : callStatus === 'lego-pending' ? 'Lucy will help with cats after the library task.'
      : callStatus === 'busy' ? 'Lucy is already helping with a cat.' : '';
  onMessage?.(`${cat.label} watches from the ${furnitureLabel}. Broichan slows and keeps a nervous eye on the cat as he passes.${instruction ? ` ${instruction}` : ''}`);
  return encounter;
}

function restDuration(system, cat) {
  const [minimum = 2, maximum = minimum] = cat.restSeconds ?? [];
  return minimum + randomUnit(system) * Math.max(0, maximum - minimum);
}

function floorDuration(system, cat) {
  const [minimum = 1, maximum = minimum] = cat.floorSeconds ?? [];
  return minimum + randomUnit(system) * Math.max(0, maximum - minimum);
}

function locationPool(cat) {
  return cat.preferredLocations.map(point => ({ ...point, kind: point.kind ?? 'outing' }));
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
  cat.mode = target.kind === 'furniture-return'
    ? 'returning-to-furniture' : target.kind === 'social' ? 'socialising' : 'wandering';
  return true;
}

function furnitureClaimedByAnotherCat(cat, system, furnitureId) {
  return system?.cats.some(other => {
    if (other === cat || other.id === cat.id) return false;
    const occupied = activeCatFurnitureSpot(other)?.furnitureId;
    const reserved = other.routeTarget?.kind === 'furniture-return'
      ? other.routeTarget.furnitureId : null;
    return occupied === furnitureId || reserved === furnitureId;
  }) ?? false;
}

function furnitureReturnCandidates(cat, system, { perchesOnly = false } = {}) {
  return cat.furnitureRestSpots
    .map((spot, furnitureSpotIndex) => ({
      spot,
      targets: spot.accessPoints.map((point, accessIndex) => ({
        ...point,
        kind: 'furniture-return',
        furnitureSpotIndex,
        furnitureSpotId: spot.id,
        furnitureId: spot.furnitureId,
        accessIndex,
      })).sort((left, right) => distance(cat, left) - distance(cat, right)
        || left.accessIndex - right.accessIndex),
    }))
    .filter(group => (!perchesOnly || !group.spot.groundLevel) && group.targets.length
      && !furnitureClaimedByAnotherCat(cat, system, group.spot.furnitureId))
    .sort((left, right) => distance(cat, left.targets[0]) - distance(cat, right.targets[0])
      || left.spot.id.localeCompare(right.spot.id))
    .flatMap(group => group.targets);
}

function returnCandidateKey(target) {
  return target ? `${target.furnitureSpotId}:${target.accessIndex}` : '';
}

function beginFurnitureReturn(cat, system, context, { cycleCandidate = false } = {}) {
  let candidates = furnitureReturnCandidates(cat, system, { perchesOnly: cat.fleeingFromPlayer });
  const previousKey = returnCandidateKey(cat.routeTarget);
  if (cycleCandidate && previousKey && candidates.length > 1) {
    const previousIndex = candidates.findIndex(candidate => returnCandidateKey(candidate) === previousKey);
    if (previousIndex >= 0) candidates = [
      ...candidates.slice(previousIndex + 1),
      ...candidates.slice(0, previousIndex + 1),
    ];
  }
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.waitingForRoute = false;
  cat.replanRemaining = 0;
  cat.blockedFor = 0;
  cat.blockedById = null;
  cat.mode = 'returning-to-furniture';
  cat.surface = 'floor';
  cat.furnitureContext = null;
  for (const target of candidates.slice(0, CAT_PROTOTYPE.returnRouteAttemptLimit)) {
    const planned = context.planRoute?.(cat, target);
    if (planned === null) continue;
    cat.routeTarget = { ...target };
    cat.route = planned?.length ? cloneRoute(planned) : [{ ...target }];
    cat.waitingForRoute = false;
    return true;
  }
  const pending = candidates[0] ?? null;
  cat.routeTarget = pending ? { ...pending } : null;
  cat.waitingForRoute = true;
  cat.replanRemaining = CAT_PROTOTYPE.routeReplanDelay;
  return false;
}

function chooseActivity(system, cat, context, { abandonCurrent = false } = {}) {
  if (cat.reservedByLucy || cat.callAttention) return false;
  if (cat.surface === 'floor') return beginFurnitureReturn(cat, system, context);
  if (cat.roamEnabled === false || randomUnit(system) >= (cat.outingChance ?? 0)) {
    cat.activityTimer = restDuration(system, cat);
    cat.activityCount += 1;
    return false;
  }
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
  if (!requestRoute(cat, target, context)) {
    cat.route = [];
    cat.routeIndex = 0;
    cat.routeTarget = null;
    cat.waitingForRoute = false;
    cat.replanRemaining = 0;
    cat.mode = 'resting';
    cat.activityTimer = CAT_PROTOTYPE.blockedRetargetDelay;
    return false;
  }
  cat.activityCount += 1;
  cat.surface = 'floor';
  cat.fleeingFromPlayer = false;
  cat.furnitureContext = null;
  return true;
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
  const speed = cat.fleeingFromPlayer ? Math.max(cat.speed ?? 60, CAT_PROTOTYPE.fleeSpeed) : cat.speed ?? 60;
  const step = Math.min(speed * 0.45 * dt, 5);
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
  const target = cat.routeTarget;
  const targetKind = target?.kind;
  if (targetKind === 'furniture-return') {
    cat.activeFurnitureSpotIndex = target.furnitureSpotIndex;
    cat.activeAccessIndex = target.accessIndex;
    cat.surface = 'furniture';
    cat.furnitureContext = 'rest';
    cat.mode = 'resting';
    cat.activityTimer = restDuration(system, cat);
    const spot = cat.furnitureRestSpots[cat.activeFurnitureSpotIndex];
    cat.facing = normalise(spot?.facing ?? cat.facing);
  } else {
    cat.surface = 'floor';
    cat.furnitureContext = null;
    cat.mode = targetKind === 'social' ? 'socialising' : 'resting';
    cat.activityTimer = floorDuration(system, cat);
  }
  cat.route = [];
  cat.routeIndex = 0;
  cat.routeTarget = null;
  cat.waitingForRoute = false;
  cat.blockedFor = 0;
  cat.blockedById = null;
  cat.fleeingFromPlayer = false;
}

function advanceCat(cat, system, dt, context) {
  let target = cat.routeTarget;
  if (target?.kind === 'furniture-return'
    && furnitureClaimedByAnotherCat(cat, system, target.furnitureId)) {
    beginFurnitureReturn(cat, system, context);
    return;
  }
  if (!target) {
    if (cat.surface === 'floor') beginFurnitureReturn(cat, system, context);
    else chooseActivity(system, cat, context);
    return;
  }
  if (!cat.route.length) {
    cat.waitingForRoute = true;
    cat.blockedFor += dt;
    if (cat.blockedFor >= CAT_PROTOTYPE.blockedRetargetDelay) {
      if (target.kind === 'furniture-return') beginFurnitureReturn(cat, system, context, { cycleCandidate: true });
      else beginFurnitureReturn(cat, system, context);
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
  const step = Math.min(remaining,
    (cat.fleeingFromPlayer ? Math.max(cat.speed ?? 60, CAT_PROTOTYPE.fleeSpeed) : cat.speed ?? 60) * dt);
  const next = { x: cat.x + direction.x * step, y: cat.y + direction.y * step };
  // A fleeing cat can cover several units in one frame. Check the swept
  // route so a fast dart cannot skip a thin wall or another actor.
  let blocker = null;
  let pathClear = true;
  const samples = Math.max(1, Math.ceil(step / 3));
  for (let sample = 1; sample <= samples; sample += 1) {
    const point = { x: cat.x + direction.x * step * sample / samples,
      y: cat.y + direction.y * step * sample / samples };
    blocker = context.blockerAt?.(cat, point) ?? null;
    if (blocker || (context.canStand && !context.canStand(cat, point))) {
      pathClear = false;
      break;
    }
  }
  if (!pathClear) {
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
      if (target.kind === 'furniture-return') beginFurnitureReturn(cat, system, context, { cycleCandidate: true });
      else beginFurnitureReturn(cat, system, context);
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

function reactToPlayer(cat, system, context, dt) {
  const player = context.player;
  // A normal walk back to furniture can still be interrupted by Broichan.
  // Skip only an existing flight, so proximity cannot restart its route.
  if (!player || !isCatGrounded(cat) || (cat.mode === 'returning-to-furniture' && cat.fleeingFromPlayer)
    || cat.reservedByLucy || distance(cat, player) > CAT_PROTOTYPE.reactionRange) return false;
  cat.reactionRemaining = 0.85;
  cat.reactionCooldownRemaining = CAT_PROTOTYPE.reactionCooldown;
  cat.speech = cat.reactionText;
  cat.speechRemaining = 1.25;
  cat.fleeingFromPlayer = true;
  const started = beginFurnitureReturn(cat, system, context);
  if (started || cat.waitingForRoute) {
    const spot = cat.furnitureRestSpots[cat.routeTarget?.furnitureSpotIndex];
    context.onFurnitureRetreat?.(cat, spot);
    if (started) advanceCat(cat, system, dt, context);
    return true;
  }
  return false;
}

// Raised cats already keep a checked floor access point separately from their
// drawn perch. Shooing uses those authored get-down points, never an inland
// teleport or a Lucy collection credit, then resumes shared furniture seeking.
export function shooCatsFromFurniture(system, furnitureId, context = {}) {
  const cats = system?.cats.filter(cat => cat.surface === 'furniture'
    && activeCatFurnitureSpot(cat)?.furnitureId === furnitureId) ?? [];
  for (const cat of cats) {
    if (cat.reservedByLucy || cat.callAttention || cat.mode === 'being-collected') return false;
    const spot = activeCatFurnitureSpot(cat);
    const landing = [{ x: cat.x, y: cat.y }, ...spot.accessPoints].find(point =>
      context.canStand?.(cat, point) && !isSightBlocked(cat, point,
        (context.solids ?? []).filter(solid => solid.id !== furnitureId)));
    if (!landing) return false;
    cat.x = landing.x; cat.y = landing.y;
    cat.surface = 'floor'; cat.furnitureContext = null;
    cat.mode = 'resting'; cat.activityTimer = 0;
    cat.route = []; cat.routeIndex = 0; cat.routeTarget = null;
    cat.waitingForRoute = false; cat.replanRemaining = 0; cat.blockedFor = 0; cat.blockedById = null;
    cat.fleeingFromPlayer = false;
    cat.speech = 'Mrrp!'; cat.speechRemaining = 1.2;
    cat.shooCount = (cat.shooCount ?? 0) + 1;
    context.onShoo?.(cat);
  }
  return true;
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
    if (reactToPlayer(cat, system, context, dt)) continue;
    if (cat.mode === 'resting' || (cat.mode === 'socialising' && !cat.routeTarget)) {
      cat.activityTimer = Math.max(0, cat.activityTimer - dt);
      if (cat.activityTimer === 0) {
        if (cat.surface === 'floor') beginFurnitureReturn(cat, system, context);
        else chooseActivity(system, cat, context);
      }
      continue;
    }
    advanceCat(cat, system, dt, context);
  }
}
