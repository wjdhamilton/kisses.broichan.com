import { HOOVER_CHALLENGE, createHooverChallenge, updateHooverChallenge } from './hoover-attack.js?v=2-bark-dodge';
import { createRugDirt, cleanRugAtNozzle } from './hoover-rug.js?v=1';
import { claimItem, ownsItem, storeItem } from './item-ownership.js?v=4-target-contact';
import { canJamesSeeReveal } from './james-recruitment.js?v=39-target-body';
import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';
import { isSightBlocked } from './visibility.js?v=1';
import { isRoutePending, routePoints } from './navigation-result.js?v=1';

export const FAMILY_PROTOTYPE = Object.freeze({
  radius: 17, paSpeed: 140, visitorSpeed: 70, reprieveSeconds: 15,
  entryWarningSeconds: 4,
  recruitmentReaction: 0.8, postStoreSeconds: 0.45, routeRetrySeconds: 0.45,
  blockedRetargetSeconds: 3, hooverWarningSeconds: 3, hooverSpeed: 43, furniturePushSpeed: 62,
});
export const GRANDPA_ENTRY_LINE = 'Right then, shall we go in?';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const normalise = vector => {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
};
const point = actor => ({ x: actor.x, y: actor.y });
const trafficActive = actor => Boolean(actor.trafficWaiting || actor.trafficYielding);
const ids = ['pa', 'grandma', 'granny', 'grandpa'];

function createActor(id, config = {}) {
  const spawn = config.spawn ?? { x: 100, y: 100 };
  return {
    ...config, id, label: config.label ?? id, x: spawn.x, y: spawn.y,
    radius: config.radius ?? FAMILY_PROTOTYPE.radius,
    facing: normalise(config.facing ?? { x: 1, y: 0 }),
    arrived: false, mode: 'absent', moving: false, route: [], routeTarget: null,
    waitingForRoute: false, routePending: false, replanRemaining: 0, blockedFor: 0,
    routeAttempts: 0, approachIndex: 0, travelledDistance: 0,
    speech: '', speechRemaining: 0,
  };
}

export function createFamily(config = {}) {
  const family = {
    config: { ...config, hooverChallenge: { ...HOOVER_CHALLENGE, ...config.hooverChallenge } },
    elapsed: 0, visitorElapsed: 0,
    ...Object.fromEntries(ids.map(id => [id, createActor(id, config[id])])),
    hoover: { mode: 'off', warningRemaining: 0, pathIndex: 0, progress: 0,
      position: null, completedCount: 0, dirt: createRugDirt(config.rug), challenge: createHooverChallenge() },
    reprieveRemaining: Math.min(15, Math.max(0, config.reprieveSeconds ?? FAMILY_PROTOTYPE.reprieveSeconds)),
    reprieveUsed: 0, reprieveStarted: false, conversationComplete: false, chatElapsed: 0,
    guestPhase: 'travelling', entryRemaining: config.entrySeconds ?? 30,
    milestones: { paArrived: false, grandmaArrived: false, guestsArrived: false,
      recruited: false, grandmaCalled: false, pickedUp: false, stored: false, rugCleared: false,
      warned: false, hooverStarted: false, hooverFinished: false,
      grandmaChat: false, reprieveSpent: false, entryWarning: false },
  };
  Object.assign(family.pa, {
    recruited: false, recruitmentCount: 0, carryingId: null, targetItemId: null,
    completedCount: 0, reactionRemaining: 0, workPauseRemaining: 0,
    deferredItems: {}, furnitureJob: null, furnitureRetryAt: 0, deferredFurnitureApproaches: [],
  });
  Object.assign(family.grandma, { calledForGuests: false });
  return family;
}

export function familyActors(family) {
  return family ? ids.map(id => family[id]).filter(actor => actor?.arrived) : [];
}

function standClear(family, actor, target, context) {
  if (context.canStand && !context.canStand(actor, target)) return false;
  if (!context.canStand && (context.solids ?? []).some(solid => circleTouchesSolid(target.x, target.y, actor.radius, solid))) return false;
  const others = [...familyActors(family), ...(context.dynamicActors ?? []), context.player].filter(Boolean);
  return !others.some(other => other.id !== actor.id && other !== actor
    && !(other === context.player && other.crawlSpaceId)
    && distance(other, target) < actor.radius + (other.radius ?? 12) - 0.001);
}

function traverseClear(family, actor, from, to, context) {
  if (context.canTraverse && !context.canTraverse(actor, from, to)) return false;
  const count = Math.max(1, Math.ceil(distance(from, to) / 2));
  for (let index = 1; index <= count; index += 1) {
    const t = index / count;
    if (!standClear(family, actor, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, context)) return false;
  }
  return true;
}

function say(actor, message, context, seconds = 4) {
  actor.speech = message;
  actor.speechRemaining = seconds;
  context.onMessage?.(message, { speaker: actor.id });
}

function changeMode(actor, mode) {
  actor.navigationGeneration = (actor.navigationGeneration ?? 0) + 1;
  actor.mode = mode;
  actor.route = [];
  actor.routeTarget = null;
  actor.routePending = false;
  actor.replanRemaining = 0;
  actor.approachIndex = 0;
  actor.blockedFor = 0;
  actor.waitingForRoute = false;
}

function arrive(family, actor, context) {
  const config = family.config[actor.id] ?? {};
  if (config.arrivalTrigger && !context.arrivalTriggers?.[config.arrivalTrigger]) return;
  const guest = actor.id === 'granny' || actor.id === 'grandpa';
  if (guest && !context.taxiAtDoor && context.pressureRunning === false) return;
  const clock = guest ? family.visitorElapsed : family.elapsed;
  if (!(guest && context.taxiAtDoor) && clock < (config.arrivalSeconds ?? 0)) return;
  const desired = config.spawn ?? point(actor);
  // Only author-approved entry points are considered. An occupied doorway
  // delays arrival; it never creates an overlapping actor or a teleport inland.
  const spawn = [desired, ...(config.spawnFallbacks ?? [])]
    .find(candidate => standClear(family, actor, candidate, context));
  if (!spawn) { actor.waitingForRoute = true; return; }
  actor.x = spawn.x;
  actor.y = spawn.y;
  actor.arrived = true;
  actor.spawnAdjusted = distance(spawn, desired) > 0.001;
  changeMode(actor, guest ? 'waiting' : 'arriving');
  if (actor.id === 'pa') {
    family.milestones.paArrived = true;
    say(actor, 'Hello! We came to see Granny and Grandpa.', context);
  } else if (actor.id === 'grandma') {
    family.milestones.grandmaArrived = true;
    say(actor, 'I’ll meet the airport taxi.', context);
  } else say(actor, 'Here we are! Let’s get our bags out of the taxi.', context);
}

function tryYield(family, actor, context, dt, speed) {
  const heading = actor.facing;
  for (const sign of [1, -1]) {
    const step = Math.min(12, speed * dt);
    const next = { x: actor.x - heading.y * sign * step, y: actor.y + heading.x * sign * step };
    if (!traverseClear(family, actor, actor, next, context)) continue;
    actor.x = next.x;
    actor.y = next.y;
    actor.moving = true;
    actor.travelledDistance += step;
    return true;
  }
  return false;
}

function moveTo(family, actor, target, dt, context, speed, reach = 2) {
  if (context.trafficStep?.(actor, target, dt, speed, reach)) {
    actor.waitingForRoute = !actor.moving;
    return false;
  }
  if (distance(actor, target) <= reach) {
    actor.blockedFor = 0; actor.waitingForRoute = false; actor.routePending = false; return true;
  }
  if (!actor.routeTarget || distance(actor.routeTarget, target) > 1) {
    actor.route = [];
    actor.routeTarget = { ...target };
    actor.routePending = false;
    actor.replanRemaining = 0;
  }
  if (!actor.route.length && (actor.routePending || actor.replanRemaining <= 0)) {
    actor.routeAttempts += 1;
    const planned = context.planRoute ? context.planRoute(actor, target)
      : standClear(family, actor, target, context) && traverseClear(family, actor, actor, target, context)
        ? [{ ...target }] : null;
    actor.routePending = isRoutePending(planned);
    if (actor.routePending) {
      actor.waitingForRoute = true;
      actor.replanRemaining = 0;
      return false;
    }
    const points = planned === undefined && standClear(family, actor, target, context)
      && traverseClear(family, actor, actor, target, context) ? [{ ...target }] : routePoints(planned);
    actor.route = points?.map(position => ({ ...position })) ?? [];
    actor.replanRemaining = FAMILY_PROTOTYPE.routeRetrySeconds;
  }
  let budget = dt * speed;
  while (actor.route.length && budget > 0) {
    // Real segment tests let the shared grid route shed unnecessary corners.
    while (actor.route.length > 1 && traverseClear(family, actor, actor, actor.route[1], context)) actor.route.shift();
    const waypoint = actor.route[0];
    const gap = distance(actor, waypoint);
    if (gap < 0.001) { actor.route.shift(); continue; }
    const step = Math.min(gap, budget);
    const heading = normalise({ x: waypoint.x - actor.x, y: waypoint.y - actor.y });
    const next = { x: actor.x + heading.x * step, y: actor.y + heading.y * step };
    if (!traverseClear(family, actor, actor, next, context)) { actor.route = []; break; }
    actor.x = next.x;
    actor.y = next.y;
    actor.facing = heading;
    actor.moving = true;
    actor.travelledDistance += step;
    budget -= step;
    if (step >= gap - 0.001) actor.route.shift();
  }
  actor.waitingForRoute = !actor.moving;
  actor.blockedFor = actor.moving ? 0 : trafficActive(actor) ? actor.blockedFor : actor.blockedFor + dt;
  if (!context.trafficStep && actor.blockedFor > 0.8) tryYield(family, actor, context, dt, speed * 0.5);
  return distance(actor, target) <= reach;
}

function approachCandidates(actor, target, reach) {
  const start = Math.atan2(actor.y - target.y, actor.x - target.x);
  const points = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].map(index => {
    const angle = start + index * Math.PI / 6;
    return { x: target.x + Math.cos(angle) * reach, y: target.y + Math.sin(angle) * reach };
  });
  points.push({ ...target });
  return points;
}

function approach(family, actor, target, reach, dt, context, speed) {
  if (distance(actor, target) <= reach + 2 && !isSightBlocked(actor, target, context.solids ?? [])) {
    return !context.trafficStep?.(actor, target, dt, speed, reach + 2);
  }
  if (!actor.approachTarget || distance(actor.approachTarget, target) > 1 || actor.approachReach !== reach) {
    actor.approachTarget = { ...target };
    actor.approachReach = reach;
    actor.approaches = approachCandidates(actor, target, reach);
    actor.approachIndex = 0;
  }
  let candidate = actor.approaches[actor.approachIndex % actor.approaches.length];
  if (!trafficActive(actor) && (!standClear(family, actor, candidate, context)
    || (actor.waitingForRoute && !actor.routePending && actor.replanRemaining <= 0))) {
    actor.approachIndex += 1;
    candidate = actor.approaches[actor.approachIndex % actor.approaches.length];
  }
  moveTo(family, actor, candidate, dt, context, speed);
  return distance(actor, target) <= reach + 2 && !isSightBlocked(actor, target, context.solids ?? []);
}

export function canPaSeeReveal(family, context) {
  return Boolean(family?.pa.arrived && canJamesSeeReveal(family.pa, context));
}

export function reactPaToReveal(family, context) {
  if (!family || family.pa.recruited || !canPaSeeReveal(family, context)) return null;
  const pa = family.pa;
  pa.recruited = true;
  pa.recruitmentCount += 1;
  pa.reactionRemaining = FAMILY_PROTOTYPE.recruitmentReaction;
  changeMode(pa, 'reaction');
  pa.facing = normalise({ x: context.origin.x - pa.x, y: context.origin.y - pa.y });
  family.milestones.recruited = true;
  if (family.grandma.arrived && !family.grandma.calledForGuests
      && ['arriving', 'waiting'].includes(family.grandma.mode)) {
    changeMode(family.grandma, 'to-kitchen');
    say(family.grandma, 'I’ll help Lorna while you get on with that.', context);
  }
  const message = family.config.retrieval?.dialogue?.request
    ?? 'Right, I’ll clear that rug and give it a hoover.';
  say(pa, message, context);
  return message;
}

export function reactGrandmaToReveal(family, context) {
  const grandma = family?.grandma;
  if (!family?.pa.recruited || !grandma?.arrived || !['helping-lorna', 'to-kitchen'].includes(grandma.mode)
      || grandma.calledForGuests || !canJamesSeeReveal(grandma, context)) return null;
  if (family.guestPhase !== 'entrance') {
    if (family.guestPhase === 'travelling') say(grandma, 'Call me when their taxi gets here!', context);
    return null;
  }
  grandma.calledForGuests = true;
  family.milestones.grandmaCalled = true;
  changeMode(grandma, 'to-guests');
  grandma.facing = normalise({ x: context.origin.x - grandma.x, y: context.origin.y - grandma.y });
  const message = 'Granny! Grandpa! Wait there, I want to hear all about your flight!';
  say(grandma, message, context);
  return message;
}

export function rugItemsRemaining(family, items = []) {
  const rug = family?.config.rug;
  if (!rug) return [];
  const solid = { ...rug, type: rug.rotationDegrees ? 'rotated-rect' : 'rect' };
  return items.filter(item => ['loose', 'revealed'].includes(item.state) && item.ownerId == null
    && circleTouchesSolid(item.position.x, item.position.y, item.radius ?? 1, solid));
}

// Delivery uses the ordinary shared item storage transition. A missing or
// merely carried object cannot release Grandmaster Pa's hoover, and legacy setups without
// a retrieval retain their existing rug-only prerequisite.
export function paRetrievalReady(family, items = []) {
  const itemId = family?.config.retrieval?.itemId;
  return !itemId || items.some(item => item.id === itemId && item.state === 'stored');
}

function destinationFor(item, context) {
  return (context.destinations ?? []).find(destination => destination.id === item.correctStorageId
    && destination.accepts.includes(item.type));
}

function syncCarriedItem(pa, context) {
  const item = (context.items ?? []).find(candidate => candidate.id === pa.carryingId);
  if (ownsItem(pa, item, 'pa')) {
    item.position = { x: pa.x + pa.facing.x * 18, y: pa.y + pa.facing.y * 18 };
  } else if (pa.carryingId) { pa.carryingId = null; changeMode(pa, 'seeking'); }
}

function resetHoover(family) {
  Object.assign(family.hoover, { mode: 'off', warningRemaining: 0, pathIndex: 0, progress: 0 });
  family.milestones.rugCleared = false;
  changeMode(family.pa, 'seeking');
}

export function hooverPosition(family) {
  return family?.hoover.position ? { ...family.hoover.position }
    : family?.pa ? { x: family.pa.x + family.pa.facing.x * 24, y: family.pa.y + family.pa.facing.y * 24 } : null;
}

function updateHooverPosition(family, context) {
  const pa = family.pa;
  const nozzle = { ...pa, radius: 8 };
  // The tool is kept close when a wall or another actor prevents extending
  // the head. Its artwork never silently reaches through a wall.
  for (const offset of [24, 18, 10, 0]) {
    const target = { x: pa.x + pa.facing.x * offset, y: pa.y + pa.facing.y * offset };
    if (traverseClear(family, nozzle, pa, target, context)) { family.hoover.position = target; return; }
  }
  family.hoover.position = point(pa);
}

function moveRugFurniture(family, dt, context, speed) {
  const pa = family.pa, job = pa.furnitureJob;
  if (!job.started) {
    job.started = moveTo(family, pa, job.start, dt, context, speed, 0.6);
    if (!pa.moving && pa.trafficWaiting) pa.blockedFor += dt;
  }
  if (job.started) {
    pa.facing = job.direction;
    const step = Math.min(job.length - job.travelled, FAMILY_PROTOTYPE.furniturePushSpeed * dt);
    const next = { x: pa.x + job.direction.x * step, y: pa.y + job.direction.y * step };
    if (traverseClear(family, pa, pa, next, context) && context.pushRugFurniture(job, step)) {
      job.travelled += step;
      Object.assign(pa, next, { moving: true, waitingForRoute: false, blockedFor: 0,
        travelledDistance: pa.travelledDistance + step });
      if (job.travelled >= job.length - 0.0001) {
        pa.furnitureJob = null;
        pa.deferredFurnitureApproaches = [];
        changeMode(pa, 'seeking');
      }
      return;
    }
    pa.waitingForRoute = true;
    pa.blockedFor += dt;
  }
  if (pa.blockedFor > FAMILY_PROTOTYPE.blockedRetargetSeconds) {
    pa.deferredFurnitureApproaches.push({ id: job.id, point: job.start, until: family.elapsed + 5 });
    pa.furnitureJob = null;
    changeMode(pa, 'seeking');
  }
}

function updatePa(family, dt, context) {
  const pa = family.pa;
  if (!pa.arrived) return;
  const speed = family.config.paSpeed ?? FAMILY_PROTOTYPE.paSpeed;
  const player = context.player;
  if (!pa.recruited) {
    const destination = family.config.pa?.waitPoint ?? family.config.pa?.spawn ?? point(pa);
    if (pa.mode === 'arriving' && moveTo(family, pa, destination, dt, context, speed)) changeMode(pa, 'waiting');
    if (player && distance(player, pa) < 200 && !isSightBlocked(pa, player, context.solids ?? [])) {
      pa.facing = normalise({ x: player.x - pa.x, y: player.y - pa.y });
    }
    return;
  }
  if (pa.mode === 'reaction') {
    pa.reactionRemaining = Math.max(0, pa.reactionRemaining - dt);
    if (pa.reactionRemaining === 0) changeMode(pa, 'seeking');
    return;
  }
  const rugItems = rugItemsRemaining(family, context.items);
  const workItems = rugItems.filter(item => !item.playerOnly);
  const retrievalReady = paRetrievalReady(family, context.items);
  if (family.config.retrieval && retrievalReady && !family.milestones.retrievalDelivered) {
    family.milestones.retrievalDelivered = true;
    const message = family.config.retrieval.dialogue?.delivered;
    if (message) say(pa, message, context);
  }
  if (pa.mode === 'waiting-for-object') {
    if (retrievalReady || workItems.length) changeMode(pa, 'seeking');
    else {
      // Grandmaster Pa stays a physical, reachable recipient while Broichan is away. A
      // newly dropped rug prop interrupts this wait through the same work loop.
      const destination = family.config.pa?.waitPoint ?? family.config.pa?.spawn ?? point(pa);
      moveTo(family, pa, destination, dt, context, speed);
      updateHooverPosition(family, context);
      return;
    }
  }
  if (rugItems.length && ['warning', 'hoovering', 'finished'].includes(pa.mode)) {
    resetHoover(family);
    say(pa, 'Something’s back on the rug. I’ll clear it first.', context);
  }
  if (pa.mode === 'seeking') {
    let target = workItems.find(item => item.id === pa.targetItemId);
    if (!target) {
      target = workItems.filter(item => destinationFor(item, context) && (pa.deferredItems[item.id] ?? 0) <= family.elapsed)
        .sort((a, b) => distance(pa, a.position) - distance(pa, b.position) || a.id.localeCompare(b.id))[0];
      pa.targetItemId = target?.id ?? null;
    }
    if (!target && !workItems.length && !pa.carryingId && !retrievalReady) {
      changeMode(pa, 'waiting-for-object');
      const message = family.config.retrieval?.dialogue?.waiting;
      if (message) say(pa, message, context);
    } else if (!target && !rugItems.length && !pa.carryingId && retrievalReady) {
      const rugFurniture = context.rugFurniture ?? [];
      if (rugFurniture.length) {
        if (family.elapsed >= pa.furnitureRetryAt) {
          pa.furnitureRetryAt = family.elapsed + FAMILY_PROTOTYPE.routeRetrySeconds;
          pa.deferredFurnitureApproaches = pa.deferredFurnitureApproaches.filter(approach => approach.until > family.elapsed);
          const job = context.planRugFurniture(pa, rugFurniture);
          if (job) {
            pa.furnitureJob = job;
            changeMode(pa, 'moving-furniture');
          }
        }
        return;
      }
      family.milestones.rugCleared = true;
      changeMode(pa, 'warning');
      family.hoover.mode = 'warning';
      family.hoover.warningRemaining = family.config.hooverWarningSeconds ?? FAMILY_PROTOTYPE.hooverWarningSeconds;
      family.milestones.warned = true;
      say(pa, 'Hoover coming on! Mind your paws, Broichan.', context, family.hoover.warningRemaining + 2);
    } else if (target) {
      const reach = pa.radius + target.radius;
      if (approach(family, pa, target.position, reach, dt, context, speed) && claimItem(pa, target, 'pa')) {
        pa.targetItemId = null;
        family.milestones.pickedUp = true;
        changeMode(pa, 'storing');
      } else if (!trafficActive(pa) && pa.blockedFor > FAMILY_PROTOTYPE.blockedRetargetSeconds) {
        pa.deferredItems[target.id] = family.elapsed + 4;
        pa.targetItemId = null;
        changeMode(pa, 'seeking');
        say(pa, 'I’ll try another way round.', context);
      }
    }
  } else if (pa.mode === 'moving-furniture') {
    moveRugFurniture(family, dt, context, speed);
  } else if (pa.mode === 'storing') {
    const item = (context.items ?? []).find(candidate => candidate.id === pa.carryingId);
    if (!ownsItem(pa, item, 'pa')) { pa.carryingId = null; changeMode(pa, 'seeking'); return; }
    const destination = destinationFor(item, context);
    if (destination) {
      const reach = Math.max(0, destination.radius + 18 - item.radius - 3);
      if (approach(family, pa, destination.position, reach, dt, context, speed)) {
        pa.facing = normalise({ x: destination.position.x - pa.x, y: destination.position.y - pa.y });
        syncCarriedItem(pa, context);
        if (storeItem(pa, item, 'pa', destination, item.position)) {
          pa.completedCount += 1;
          family.milestones.stored = true;
          pa.workPauseRemaining = FAMILY_PROTOTYPE.postStoreSeconds;
          changeMode(pa, 'after-store');
          say(pa, `${item.label} put away.`, context);
        }
      }
    }
  } else if (pa.mode === 'after-store') {
    pa.workPauseRemaining = Math.max(0, pa.workPauseRemaining - dt);
    if (pa.workPauseRemaining === 0) changeMode(pa, 'seeking');
  } else if (pa.mode === 'warning') {
    family.hoover.warningRemaining = Math.max(0, family.hoover.warningRemaining - dt);
    const start = family.config.hooverPath?.[0];
    const atRug = !start || approach(family, pa, start, 12, dt, context, speed);
    if (family.hoover.warningRemaining === 0 && atRug) {
      changeMode(pa, 'hoovering');
      family.hoover.mode = 'operating';
      family.milestones.hooverStarted = true;
      pa.speechRemaining = 0;
    }
  } else if (pa.mode === 'hoovering') {
    const path = family.config.hooverPath ?? [];
    const target = path[family.hoover.pathIndex];
    const pace = family.hoover.challenge.phase === 'boost' ? family.config.hooverChallenge.speedMultiplier : 1;
    const passSpeed = (family.config.hooverSpeed ?? FAMILY_PROTOTYPE.hooverSpeed) * pace;
    if (target && approach(family, pa, target, 10, dt, context, passSpeed)) {
      family.hoover.pathIndex += 1;
      pa.approachTarget = null;
      pa.route = [];
    }
    family.hoover.progress = path.length ? family.hoover.pathIndex / path.length : 1;
    if (!target || family.hoover.pathIndex >= path.length) {
      changeMode(pa, 'finished');
      family.hoover.mode = 'finished';
      family.hoover.completedCount += 1;
      family.milestones.hooverFinished = true;
      say(pa, 'There. That rug’s done.', context);
    }
  }
  syncCarriedItem(pa, context);
  updateHooverPosition(family, context);
}

function updateVisitors(family, dt, context) {
  const { grandma, granny, grandpa } = family;
  if (family.pa.recruited && grandma.arrived && !grandma.calledForGuests
      && ['arriving', 'waiting'].includes(grandma.mode)) changeMode(grandma, 'to-kitchen');
  if (grandma.arrived && grandma.mode === 'to-kitchen'
      && moveTo(family, grandma, family.config.grandma.kitchenPoint ?? family.config.grandma.waitPoint, dt, context,
        family.config.visitorSpeed ?? FAMILY_PROTOTYPE.visitorSpeed, 8)) {
    changeMode(grandma, 'helping-lorna');
    say(grandma, 'Lorna, what can I do to help?', context);
  }
  if (family.guestPhase === 'travelling' && granny.arrived && grandpa.arrived) {
    family.guestPhase = 'entrance';
    family.milestones.guestsArrived = true;
  }
  if (family.guestPhase !== 'entrance') return 0;

  const guests = [granny, grandpa];
  const inEarshot = () => guests.every(actor => distance(actor, grandma) <= (family.config.chatRange ?? 95)
    && !isSightBlocked(actor, grandma, context.solids ?? []));
  if (grandma.calledForGuests && !family.reprieveStarted) {
    if (!inEarshot()) {
      const middle = { x: (granny.x + grandpa.x) / 2, y: (granny.y + grandpa.y) / 2 };
      approach(family, grandma, middle, 50, dt, context, family.config.grandmaRunSpeed ?? 235);
    }
    if (inEarshot()) {
      family.reprieveStarted = true;
      family.milestones.grandmaChat = true;
      for (const actor of [grandma, ...guests]) {
        changeMode(actor, 'chatting');
        const partner = actor === grandma ? granny : grandma;
        actor.facing = normalise({ x: partner.x - actor.x, y: partner.y - actor.y });
      }
      say(grandma, 'How was your flight? Come and tell me everything!', context, 3);
    }
  }
  let reprieveSeconds = 0;
  if (grandma.mode === 'chatting') {
    const together = inEarshot();
    if (together) {
      const before = family.chatElapsed;
      family.chatElapsed += dt;
      // Let the guests answer at the door while the kitchen keeps its own cues.
      if (before < 3 && family.chatElapsed >= 3) say(granny, 'You should have seen the hills from the plane!', {}, 4);
      if (before < 7 && family.chatElapsed >= 7) say(grandpa, 'And then we had to find our suitcase…', {}, 5);
    }
    if (together && context.pressureRunning !== false) {
      reprieveSeconds = Math.min(dt, family.reprieveRemaining);
      family.reprieveRemaining = Math.max(0, family.reprieveRemaining - reprieveSeconds);
      family.reprieveUsed += reprieveSeconds;
    }
    if (!together || family.reprieveRemaining <= 1e-8) {
      family.conversationComplete = true;
      family.milestones.reprieveSpent = true;
      changeMode(grandma, 'finished');
      for (const actor of guests) changeMode(actor, 'waiting');
      say(grandma, 'Lovely to see you both. I’ll let you get your coats off.', context);
    }
  }
  if (context.pressureRunning !== false) {
    const before = family.entryRemaining;
    family.entryRemaining = Math.max(0, before - (dt - reprieveSeconds));
    if (!family.milestones.entryWarning && family.entryRemaining < before
        && family.entryRemaining > 0 && family.entryRemaining <= FAMILY_PROTOTYPE.entryWarningSeconds + 1e-8) {
      family.milestones.entryWarning = true;
      say(grandpa, GRANDPA_ENTRY_LINE, {}, family.entryRemaining);
      context.onEntryWarning?.(GRANDPA_ENTRY_LINE);
    }
    // The guests wait at their taxi spawn. On the last step through the door
    // they walk to the existing lobby marks, using the same collision checks.
    const stepTime = Math.min(before, family.config.entryWalkSeconds ?? 1.2) - family.entryRemaining;
    if (stepTime > 0) for (const actor of guests) {
      if (actor.mode !== 'entering') changeMode(actor, 'entering');
      moveTo(family, actor, family.config[actor.id]?.waitPoint ?? point(actor), stepTime,
        context, family.config.visitorSpeed ?? FAMILY_PROTOTYPE.visitorSpeed);
    }
    if (family.entryRemaining <= 1e-8) {
      family.entryRemaining = 0;
      family.guestPhase = 'inside';
      for (const actor of guests) changeMode(actor, 'visiting');
    }
  }
  return reprieveSeconds;
}

function updateFamilyStep(family, dt, context) {
  const result = { reprieveSeconds: 0, hooverActive: false,
    hooverCompleted: false, guestsArrivedNow: false, guestsEnteredNow: false };
  if (!family || !Number.isFinite(dt) || dt <= 0) return result;
  family.elapsed += dt;
  if (context.pressureRunning !== false) family.visitorElapsed += dt;
  const previousCompletions = family.hoover.completedCount;
  const previousGuestPhase = family.guestPhase;
  for (const id of ids) {
    const actor = family[id];
    actor.moving = false;
    actor.speechRemaining = Math.max(0, actor.speechRemaining - dt);
    actor.replanRemaining = Math.max(0, actor.replanRemaining - dt);
    if (!actor.arrived) arrive(family, actor, context);
  }
  updatePa(family, dt, context);
  result.reprieveSeconds = updateVisitors(family, dt, context);
  result.guestsArrivedNow = previousGuestPhase === 'travelling' && family.guestPhase !== 'travelling';
  result.guestsEnteredNow = previousGuestPhase !== 'inside' && family.guestPhase === 'inside';
  result.hooverActive = family.hoover.mode === 'operating';
  result.hooverCompleted = family.hoover.completedCount > previousCompletions;
  cleanRugAtNozzle(family.hoover);
  updateHooverChallenge(family, dt, context);
  return result;
}

// Substep physical work and arrival checks even on recovered large frames.
// The taxi and its bounded reprieve use active pressure time; household work
// continues in practice and while the pressure timer is explicitly frozen.
export function updateFamily(family, dt, context = {}) {
  const result = { reprieveSeconds: 0, hooverActive: false,
    hooverCompleted: false, guestsArrivedNow: false, guestsEnteredNow: false };
  if (!family || !Number.isFinite(dt) || dt <= 0) return result;
  let remaining = dt;
  while (remaining > 0.0000001) {
    const step = Math.min(remaining, 1 / 60);
    const tick = updateFamilyStep(family, step, context);
    result.reprieveSeconds += tick.reprieveSeconds;
    result.hooverActive = tick.hooverActive;
    result.hooverCompleted ||= tick.hooverCompleted;
    result.guestsArrivedNow ||= tick.guestsArrivedNow;
    result.guestsEnteredNow ||= tick.guestsEnteredNow;
    remaining -= step;
  }
  return result;
}
