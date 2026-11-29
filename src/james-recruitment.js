import { pushNode, popNode } from './navigation-heap.js?v=1';
import { circleTouchesSolid, localPoint } from "./collision-geometry.js?v=2-prepared-colliders";
import { BUMTACHE_LIGHT, bumtacheLightReachesActor } from "./bumtache-light.js?v=4-target-body";
import { isSightBlocked } from "./visibility.js?v=1";
import { claimItem, ownsItem, releaseItem, storeItem } from "./item-ownership.js?v=4-target-contact";
import { isRoutePending, routePoints } from "./navigation-result.js?v=1";
import { advanceKitchenDelivery, KITCHEN_DELIVERY } from './kitchen-delivery.js?v=6-automatic-fetch';
import { personHeadings } from './head-turn.js?v=1';

export const JAMES_RECRUITMENT = Object.freeze({
  radius: 17,
  speed: 105,
  revealRange: BUMTACHE_LIGHT.length,
  revealHalfAngle: 30 * Math.PI / 180,
  attentionRange: 180,
  ponderChance: 0.18,
  ponderTravelMin: 18,
  ponderTravelMax: 38,
  ponderDestinationClearance: 70,
  distractionChance: 0.4,
  postStoreDelay: 1.2,
  getUpDuration: 0.9,
  recruitmentReaction: 1.05,
  interruptReaction: 0.6,
  recoveryReaction: 0.9,
  replanDelay: 0.65,
  furnitureBlockedTimeout: 4,
  furnitureRetryDelay: 5,
  navigationCellSize: 12,
  navigationNodesPerFrame: 24,
  navigationMillisecondsPerFrame: 3,
  householdYieldDelay: 0.8,
  householdYieldTimeout: 8,
});

export const JAMES_PHONE_REMARKS = Object.freeze([
  "Ooh!",
  "That's a lovely seven-letter word.",
  "Is that really allowed in Scrabble?",
  "A triple-word score…",
  "I could do with a vowel.",
  "That can't be in the dictionary.",
]);

export const JAMES_BLOCKED_REMARKS = Object.freeze([
  "Excuse me.",
  "Get out of the way.",
]);

const navigationStates = new WeakMap();
const EMPTY_SOLIDS = Object.freeze([]);
const clockNow = () => globalThis.performance?.now() ?? Date.now();

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const trafficActive = actor => Boolean(actor.trafficWaiting || actor.trafficYielding);
const normalise = (vector) => {
  const length = Math.hypot(vector.x, vector.y);
  return length > 0.0001 ? { x: vector.x / length, y: vector.y / length } : { x: 0, y: 1 };
};

export function createJames(config = {}) {
  const spawn = config.spawn ?? { x: 180, y: 1642 };
  const startsLying = Boolean(config.startLying);
  const opening = config.opening ? {
    ...config.opening, phase: 'entering', pauseRemaining: 0, blockedSeconds: 0,
    approachIndex: 0, complete: false,
  } : null;
  return {
    id: 'james',
    x: spawn.x, y: spawn.y, radius: JAMES_RECRUITMENT.radius,
    facing: normalise(config.facing ?? { x: 1, y: 0 }),
    mode: opening ? "opening" : startsLying ? "lounging" : "obstruct", recruited: false, carryingId: null, targetItemId: null,
    speech: opening ? "" : startsLying ? "Just lying here…" : "Just standing here…", speechRemaining: opening ? 0 : 4,
    opening, onSofaPhone: false, bedroomWatch: null,
    sofaRest: config.sofaRest ? { ...config.sofaRest, returnStarted: false, complete: false,
      approachIndex: 0, blockedSeconds: 0, climbRemaining: 0 } : null,
    reactionRemaining: 0, reactionKind: null, resumeMode: null,
    ponderRemaining: 0, pendingPonder: false, ponderAtTravelledDistance: Infinity,
    postStoreRemaining: 0, completedCount: 0, recruitmentCount: 0, recruitmentRefusals: 0,
    targetFurnitureId: null, restoredFurnitureCount: 0, furnitureBlockedRemaining: 0,
    furnitureItemPriority: false,
    furnitureRetryRemaining: new Map(), furnitureDeferredSinceItem: new Set(),
    furnitureRestoreRetryRemaining: 0, lastCompletedWork: null,
    stuporInterruptions: 0, recoveryCount: 0, distractionCount: 0, workDistractionCount: 0, pendingDistraction: false,
    lyingAmount: startsLying ? 1 : 0, getUpRemaining: 0, getUpStart: null,
    getUpDestination: null, getUpBlockedFor: 0, waitingToStand: false,
    moving: false, waitingForPath: false, routePending: false, travelledDistance: 0, route: [], routeTarget: null,
    replanRemaining: 0, obstructionRemaining: 0, obstructionRemarkCount: 0,
    milestones: {
      obstructed: false, recruited: false, pickedUp: false, pondering: false,
      stuporInterrupted: false, firstItemStored: false, distracted: false,
      recruitedAgain: false, resumedUsefulHelp: false,
    },
    config: { ...config, spawn: { ...spawn } },
  };
}

function sofaPose(james) { return james.sofaRest ?? james.opening; }

// Duty is requested by the household mission, not by an invisible second
// actor. A pending request lets Master finish his physical sofa return first.
export function requestJamesBedroomWatch(james, config) {
  if (!james || james.bedroomWatch || !config?.waypoints?.length) return false;
  james.bedroomWatch = {
    config, started: false, waypointIndex: 0, dwellRemaining: 0,
    blockedSeconds: 0, interventions: 0, lastSeen: null, clearingDoorway: false,
    report: null, callQuietRemaining: 0, routineBag: [], randomState: config.seed ?? 17,
  };
  return true;
}

export function isJamesWatchingBedrooms(james) {
  return Boolean(james?.bedroomWatch?.started
    && ['to-bedroom-wing', 'watching-bedroom-wing', 'household-roaming', 'household-task',
      'hearing-girl-call', 'answering-girl-call', 'checking-girl-report'].includes(james.mode)
    && !james.onSofaPhone);
}

export function reactJamesToBedroomSighting(james, position) {
  if (!isJamesWatchingBedrooms(james)) return false;
  const duty = james.bedroomWatch;
  // This is the sighting's position, never Broichan's live position through
  // the walls. The normal navigation/collision tests govern the intervention.
  duty.lastSeen = { x: position.x, y: position.y };
  duty.clearingDoorway = false;
  duty.report = null;
  duty.interventions += 1;
  duty.blockedSeconds = 0;
  changeMode(james, 'intervening-bedroom-wing');
  say(james, duty.config.dialogue?.boundary ?? "Back back back! Get back you naughty snorter!", null, 0);
  return true;
}

export function finishJamesBedroomReturn(james) {
  if (!james?.bedroomWatch?.lastSeen) return false;
  james.bedroomWatch.lastSeen = null;
  james.bedroomWatch.clearingDoorway = false;
  james.bedroomWatch.blockedSeconds = 0;
  james.bedroomWatch.callQuietRemaining = james.bedroomWatch.config.girlCall?.quietSeconds ?? 0;
  changeMode(james, dutyTravelMode(james.bedroomWatch));
  say(james, james.bedroomWatch.config.dialogue?.returned ?? "that's a good dog", null, 0);
  return true;
}

const dutyTravelMode = duty => duty.config.kind === 'household' ? 'household-roaming' : 'to-bedroom-wing';
const dutyTaskMode = duty => duty.config.kind === 'household' ? 'household-task' : 'watching-bedroom-wing';

export function callJamesFromGirl(james, girl, position) {
  const duty = james?.bedroomWatch;
  if (!duty?.config.girlCall || !duty.started || duty.report || duty.lastSeen
    || duty.callQuietRemaining > 0 || !isJamesWatchingBedrooms(james)) return false;
  duty.report = { girlId: girl.id, girlLabel: girl.label, position: { x: position.x, y: position.y },
    warningRemaining: duty.config.girlCall.warningSeconds, searchRemaining: duty.config.girlCall.searchSeconds,
    arrived: false };
  duty.blockedSeconds = 0;
  duty.approach = null;
  james.route = []; james.routeTarget = null;
  changeMode(james, 'hearing-girl-call');
  say(james, duty.config.girlCall.answer, null, duty.config.girlCall.warningSeconds);
  return true;
}

function nextHouseholdTask(duty) {
  if (duty.config.waypoints.length === 1) { duty.waypointIndex = 0; return; }
  // A small per-routine stream makes inspection/restart repeatable without
  // changing the girls' or cats' random choices. No input is the dog's position.
  const random = () => {
    duty.randomState = (Math.imul(duty.randomState, 1664525) + 1013904223) >>> 0;
    return duty.randomState / 4294967296;
  };
  if (!duty.routineBag.length) {
    duty.routineBag = duty.config.waypoints.map((_, index) => index).filter(index => index !== duty.waypointIndex);
    for (let index = duty.routineBag.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [duty.routineBag[index], duty.routineBag[other]] = [duty.routineBag[other], duty.routineBag[index]];
    }
  }
  duty.waypointIndex = duty.routineBag.pop();
}

function householdYieldPoint(james, blocker, duty, context) {
  const next = blocker.route?.[blocker.routeIndex] ?? blocker.routeTarget;
  const away = normalise({ x: james.x - blocker.x, y: james.y - blocker.y });
  const travel = next ? normalise({ x: next.x - blocker.x, y: next.y - blocker.y }) : away;
  const direction = travel.x * away.x + travel.y * away.y > 0 ? travel : away;
  const side = { x: -direction.y, y: direction.x };
  const areas = duty.config.waypoints.map(waypoint => waypoint.area).filter(Boolean);
  const inRoutineArea = point => !areas.length || areas.some(area => point.x >= area.x
    && point.y >= area.y && point.x <= area.x + area.width && point.y <= area.y + area.height);
  const passingGap = james.radius + (blocker.radius ?? 14) + 8;
  for (const back of [48, 72, 96]) {
    for (const offset of [-32, 32, -24, 24, -16, 16]) {
      const point = { x: james.x + direction.x * back + side.x * offset,
        y: james.y + direction.y * back + side.y * offset };
      if (!walkable(james, context, point) || !traversable(james, context, james, point)) continue;
      const steps = Math.ceil(distance(james, point) / 6);
      if (!Array.from({ length: steps + 1 }, (_, step) => ({
        x: james.x + (point.x - james.x) * step / steps,
        y: james.y + (point.y - james.y) * step / steps,
      })).every(inRoutineArea)) continue;
      // Backing up in the middle of a narrow passage still blocks the girl.
      // The bay must also have a clear parallel lane beside Master.
      if (![1, -1].some(sign => {
        const lane = { x: point.x + side.x * passingGap * sign,
          y: point.y + side.y * passingGap * sign };
        return inRoutineArea(lane) && walkable(james, context, lane, []);
      })) continue;
      return point;
    }
  }
  return null;
}

function updateHouseholdYield(james, duty, dt, context, speedScale) {
  if (context.trafficStep) return false;
  if (duty.config.kind !== 'household' || duty.report || duty.lastSeen) return false;
  let yielding = duty.yield;
  if (!yielding) {
    const moved = !duty.trafficPosition || distance(james, duty.trafficPosition) > 0.1;
    duty.trafficPosition = { x: james.x, y: james.y };
    const blocker = (context.dynamicActors ?? []).find(actor => actor.waitingForRoute
      && actor.blockedById === james.id
      && distance(james, actor) < james.radius + (actor.radius ?? 14) + 28);
    duty.trafficBlockedSeconds = blocker && !moved ? (duty.trafficBlockedSeconds ?? 0) + dt : 0;
    if (duty.trafficBlockedSeconds < JAMES_RECRUITMENT.householdYieldDelay) return false;
    duty.trafficBlockedSeconds = 0;
    const point = householdYieldPoint(james, blocker, duty, context);
    if (!point) return false;
    changeMode(james, james.mode);
    yielding = duty.yield = { point, blockerId: blocker.id, elapsed: 0, settledFor: 0 };
  }
  if (!james.routePending) yielding.elapsed += dt;
  const blocker = (context.dynamicActors ?? []).find(actor => actor.id === yielding.blockerId);
  const laneClear = !blocker || (distance(james, blocker) > james.radius + (blocker.radius ?? 14) + 8
    && !isSightBlocked(james, duty.approach, [{ type: 'circle', x: blocker.x, y: blocker.y,
      radius: james.radius + (blocker.radius ?? 14) + 4 }]));
  if (yielding.elapsed >= JAMES_RECRUITMENT.householdYieldTimeout
    || (yielding.settledFor >= 0.5 && laneClear)) {
    changeMode(james, james.mode);
    return false;
  }
  if (moveTo(james, yielding.point, 1, dt * speedScale, context)) yielding.settledFor += dt;
  return true;
}

function repositionBedroomWatch(james, duty, target, dt, context, speedScale) {
  const threshold = duty.config.repositionAfterSeconds;
  if (!threshold || !context.canReposition) return false;
  const moved = !duty.previousPosition || distance(james, duty.previousPosition) > 0.000001;
  duty.previousPosition = { x: james.x, y: james.y };
  duty.stillSeconds = moved ? 0 : (duty.stillSeconds ?? 0) + dt;
  const canStep = point => context.canReposition(james, james, point);
  if (duty.reposition && !canStep(duty.reposition)) duty.reposition = null;
  if (!duty.reposition && duty.stillSeconds >= threshold) {
    const octant = Math.round(Math.atan2(target.y - james.y, target.x - james.x) / (Math.PI / 4));
    for (const length of [56, 28, 14]) {
      const point = [0, 1, -1, 2, -2, 3, -3, 4].map(offset => {
        const angle = (octant + offset) * Math.PI / 4;
        return { x: james.x + Math.cos(angle) * length, y: james.y + Math.sin(angle) * length };
      }).find(canStep);
      if (!point) continue;
      // Clear the blocked travel intent, keeping the actual task or report.
      changeMode(james, james.mode);
      duty.reposition = point;
      break;
    }
  }
  if (!duty.reposition) return false;
  if (moveTo(james, duty.reposition, 1, dt * speedScale, context, [duty.reposition])) {
    changeMode(james, james.mode);
  }
  return true;
}

function updateBedroomWatch(james, dt, context) {
  const duty = james.bedroomWatch;
  if (!duty) return false;
  duty.callQuietRemaining = Math.max(0, duty.callQuietRemaining - dt);
  if (james.sofaRest && !james.sofaRest.complete) return false;
  if (!duty.started) {
    duty.started = true;
    james.targetItemId = null;
    james.targetFurnitureId = null;
    james.pendingDistraction = false;
    clearPendingPonder(james);
    say(james, duty.config.dialogue?.start ?? "I'll keep an eye on the bedroom wing.", context);
    if (james.onSofaPhone || james.lyingAmount > 0) beginGettingUp(james, context);
    else changeMode(james, dutyTravelMode(duty));
  }
  // Reuse the existing checked climb down, including occupied-landing waits.
  if (james.mode === 'getting-up') return false;
  const report = duty.report;
  const waypoint = report ? { position: report.position, facing: james.facing } : duty.config.waypoints[duty.waypointIndex];
  const speedScale = (duty.config.speed ?? JAMES_RECRUITMENT.speed)
    / (james.config.speed ?? JAMES_RECRUITMENT.speed);
  const warning = report?.warningRemaining > 0;
  if (warning) report.warningRemaining = Math.max(0, report.warningRemaining - dt);
  const repositionTarget = duty.clearingDoorway ? duty.config.interventionExit : duty.lastSeen ?? waypoint.position;
  if (repositionBedroomWatch(james, duty, repositionTarget, dt, context, speedScale)) return true;
  if (warning) return true;
  if (duty.clearingDoorway) {
    moveTo(james, duty.config.interventionExit, 8, dt * speedScale, context);
    return true;
  }
  if (duty.lastSeen) {
    const reach = duty.config.interventionReach ?? 56;
    if (moveTo(james, duty.lastSeen, reach, dt * speedScale, context)) {
      james.facing = normalise({ x: duty.lastSeen.x - james.x, y: duty.lastSeen.y - james.y });
      // Make room for the dog to reach the permitted side of the doorway.
      duty.clearingDoorway = Boolean(duty.config.interventionExit);
    }
    return true;
  }
  if (report?.arrived) {
    // Look around the reported patch of floor, never swivel towards an unseen
    // dog. The actual cone can catch him only if he is still in view.
    const angle = (duty.config.girlCall.searchSeconds - report.searchRemaining) * Math.PI;
    james.facing = { x: Math.cos(angle), y: Math.sin(angle) };
    report.searchRemaining = Math.max(0, report.searchRemaining - dt);
    if (report.searchRemaining === 0) {
      duty.report = null; duty.approach = null;
      duty.callQuietRemaining = duty.config.girlCall.quietSeconds;
      changeMode(james, dutyTravelMode(duty));
    }
    return true;
  }
  if (!report && ['watching-bedroom-wing', 'household-task'].includes(james.mode)) {
    // Watch an authored direction. Looking at a dog elsewhere in the house
    // would both reveal hidden information and make the visible gaze untrue.
    james.facing = normalise(waypoint.facing);
    duty.dwellRemaining = Math.max(0, duty.dwellRemaining - dt);
    if (duty.dwellRemaining === 0) {
      if (duty.config.kind === 'household') nextHouseholdTask(duty);
      else duty.waypointIndex = (duty.waypointIndex + 1) % duty.config.waypoints.length;
      changeMode(james, dutyTravelMode(duty));
    }
    return true;
  }
  const travelMode = report ? 'answering-girl-call' : dutyTravelMode(duty);
  if (james.mode !== travelMode) changeMode(james, travelMode);
  // Use a nearby clear approach if someone occupies the exact task anchor.
  // Routine jobs stay in their reading-room/corridor area; only an actual
  // sighting or a girl's report can take Master into a bedroom.
  const clearance = duty.config.postClearance ?? 36;
  const approachKey = report ? 'girl-report' : duty.waypointIndex;
  if (duty.approachIndex !== approachKey || !duty.approach || !walkable(james, context, duty.approach)) {
    const candidates = [waypoint.position, ...Array.from({ length: 8 }, (_, index) => {
      const angle = index * Math.PI / 4;
      return { x: waypoint.position.x + Math.cos(angle) * clearance,
        y: waypoint.position.y + Math.sin(angle) * clearance };
    })].filter(point => (!waypoint.area || (point.x >= waypoint.area.x && point.y >= waypoint.area.y
      && point.x <= waypoint.area.x + waypoint.area.width && point.y <= waypoint.area.y + waypoint.area.height))
      && walkable(james, context, point)
      && !isSightBlocked(point, waypoint.position, context.solids ?? []));
    duty.approach = candidates.find(point => distance(point, waypoint.position) < 0.001)
      ?? candidates.sort((a, b) => distance(james, a) - distance(james, b))[0];
    duty.approachIndex = approachKey;
  }
  // Only a nearby walker waiting specifically for Master can interrupt a
  // routine search. Slow searches elsewhere keep their incremental progress.
  if (duty.approach && updateHouseholdYield(james, duty, dt, context, speedScale)) return true;
  const hadSearch = james.routePending || Boolean(navigationStates.get(james)?.search);
  if (duty.approach && moveTo(james, duty.approach, 2, dt * speedScale, context)) {
    duty.blockedSeconds = 0;
    duty.dwellRemaining = waypoint.dwellSeconds ?? duty.config.dwellSeconds ?? 3;
    james.facing = normalise(waypoint.facing);
    if (report) { report.arrived = true; changeMode(james, 'checking-girl-report'); }
    else changeMode(james, dutyTaskMode(duty));
  } else {
    // A browser may spend several frames on the bounded route search. That
    // search is progress, not a blocked route: changing watch points here
    // would repeatedly discard it before it could finish on a slower frame.
    const searching = trafficActive(james) || james.routePending || Boolean(navigationStates.get(james)?.search);
    const searchFailed = hadSearch && !searching && !james.route.length && !james.moving;
    duty.blockedSeconds = james.moving ? 0 : searching ? duty.blockedSeconds
      : searchFailed ? (duty.config.blockedRetrySeconds ?? 2.5) : duty.blockedSeconds + dt;
    if (!trafficActive(james) && duty.blockedSeconds >= (duty.config.blockedRetrySeconds ?? 2.5)) {
      // Keep the rounds going when a household job is inaccessible. The bag
      // returns to the skipped job on a later round.
      if (!report && duty.config.kind === 'household') nextHouseholdTask(duty);
      duty.approach = null;
      duty.blockedSeconds = 0;
      changeMode(james, travelMode);
    }
    if (report) {
      // A reported sighting goes stale if Master cannot make physical progress,
      // including repeated failed searches. Ordinary household jobs still keep
      // their unbounded incremental-search/retry contract below the same wall.
      report.blockedFor = james.moving ? 0 : (james.routePending || trafficActive(james))
        ? (report.blockedFor ?? 0) : (report.blockedFor ?? 0) + dt;
      if (!trafficActive(james) && report.blockedFor >= duty.config.girlCall.blockedSeconds) {
        duty.report = null; duty.approach = null;
        duty.callQuietRemaining = duty.config.girlCall.quietSeconds;
        changeMode(james, dutyTravelMode(duty));
      }
    }
  }
  return true;
}

function furnitureFinished(context) {
  return context.furnitureJobs?.length > 0 && context.furnitureJobs.every(job => job.restored);
}

function randomUnit(james) {
  const value = Number((james.config.random ?? Math.random)());
  return Number.isFinite(value) ? Math.min(0.999999, Math.max(0, value)) : 0.5;
}

function randomEvent(james, configuredChance, defaultChance) {
  const chance = Math.min(1, Math.max(0, james.config[configuredChance] ?? defaultChance));
  return randomUnit(james) < chance;
}

function phoneAfterWork(james, context, forced = false) {
  // Opening/finished-work sofa phone use does not spend this work budget.
  // Recovering him with B keeps the budget, so he cannot repeatedly stop.
  if (!hasUsefulWork(context) || james.workDistractionCount >= (james.config.distractionLimit ?? Infinity)) return false;
  if (forced) return true;
  // An authored milestone schedule replaces random work failures. Item jobs
  // and unscheduled furniture repairs cannot consume its reminder budget.
  if (Array.isArray(james.config.furniturePhoneMilestones)) return false;
  if (james.restoredFurnitureCount < (james.config.distractionAfterFurniture ?? 0)) return false;
  return randomEvent(james, "distractionChance", JAMES_RECRUITMENT.distractionChance);
}

function randomPonderOffset(james) {
  const value = Number((james.config.positionRandom ?? Math.random)());
  return Number.isFinite(value) ? Math.min(0.999999, Math.max(0, value)) : 0.5;
}

function clearPendingPonder(james) {
  james.pendingPonder = false;
  james.ponderAtTravelledDistance = Infinity;
}

function beginPondering(james, context) {
  clearPendingPonder(james);
  changeMode(james, "pondering");
  james.ponderRemaining = Infinity;
  james.milestones.pondering = true;
  say(james, "Now… where does this go?", context, Infinity);
  lookAtBroichan(james, context);
  syncCarriedItem(james, context);
}

function phoneRemark(james) {
  return JAMES_PHONE_REMARKS[(james.distractionCount - 1) % JAMES_PHONE_REMARKS.length];
}

export function canJamesSeeReveal(james, { origin, direction, player, solids = [] }) {
  if (!james || !origin || !direction || player?.crawlSpaceId) return false;
  const seatId = james.onSofaPhone ? sofaPose(james)?.sofaId
    : james.mode === "lounging" ? james.config.lyingOnSolidId : null;
  return bumtacheLightReachesActor(james, jamesHeadPosition(james), { origin, direction, solids, seatId });
}

export function jamesHeadOffset(james) {
  return james.lyingAmount > 0.45 ? -14 : 7;
}

export function jamesHeadPosition(james) {
  const { body } = personHeadings(james);
  const offset = jamesHeadOffset(james);
  return { x: james.x + Math.cos(body) * offset, y: james.y + Math.sin(body) * offset };
}

function changeMode(james, mode) {
  james.navigationGeneration = (james.navigationGeneration ?? 0) + 1;
  james.mode = mode;
  james.route = [];
  james.routeTarget = null;
  james.routePending = false;
  james.replanRemaining = 0;
  james.moving = false;
  james.waitingForPath = false;
  if (james.bedroomWatch) {
    james.bedroomWatch.yield = null;
    james.bedroomWatch.reposition = null;
    james.bedroomWatch.trafficPosition = null;
    james.bedroomWatch.trafficBlockedSeconds = 0;
  }
  const navigation = navigationStates.get(james);
  if (navigation) navigation.search = null;
}

function say(james, text, context, duration = 4) {
  james.speech = text;
  james.speechRemaining = duration;
  context?.onMessage?.(text);
}

function react(james, kind, duration, resumeMode, speech) {
  changeMode(james, "reaction");
  james.reactionKind = kind;
  james.reactionRemaining = duration;
  james.resumeMode = resumeMode;
  say(james, speech, null, duration + 2.8);
  return speech;
}

function beginGettingUp(james, context) {
  changeMode(james, "getting-up");
  james.getUpRemaining = james.config.getUpDuration ?? JAMES_RECRUITMENT.getUpDuration;
  james.getUpStart = { x: james.x, y: james.y };
  const sofa = sofaPose(james);
  const finitePoint = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
  const fallback = sofa?.offSofaPoint ?? sofa?.exitCandidates?.find(finitePoint);
  james.getUpDestination = james.onSofaPhone && finitePoint(fallback) ? { ...fallback } : null;
  if (james.onSofaPhone && sofa.exitCandidates) {
    const jobs = (context.furnitureJobs ?? []).filter(job => !job.restored && hasFurnitureWorkPoint(job));
    const cost = point => distance(james, point) + (jobs.length
      ? Math.min(...jobs.map(job => distance(point, job.position))) : 0);
    const landing = [...sofa.exitCandidates].filter(finitePoint).sort((a, b) => cost(a) - cost(b))
      .find(point => walkable(james, context, point) && getUpClimbClear(james, james, point, context));
    if (landing) james.getUpDestination = { ...landing };
  }
  james.getUpBlockedFor = 0;
  james.waitingToStand = false;
}

function getUpClimbClear(james, from, to, context) {
  const sofaId = james.onSofaPhone ? sofaPose(james)?.sofaId : james.config.lyingOnSolidId;
  return sofaClimbClear(james, { sofaId }, from, to, context);
}

function playerOccupies(james, point, context) {
  return dynamicObstacles(james, context).some(actor => (
    !(actor === context.player && actor.crawlSpaceId)
    && distance(point, actor) < james.radius + (actor.radius ?? 14)
  ));
}

// Called once at the existing bum-tache reveal moment, not on B key-down or
// continuously during the light. Other useful activity is left uninterrupted.
export function reactJamesToReveal(james, context) {
  if (james.bedroomWatch?.started) {
    if (!canJamesSeeReveal(james, context)) return null;
    say(james, james.bedroomWatch.config.dialogue?.reveal ?? "The bedrooms are still out of bounds, Broichan.", context);
    return james.speech;
  }
  if (!["lounging", "obstruct", "pondering", "distracted"].includes(james.mode) || !canJamesSeeReveal(james, context)) return null;
  if (james.sofaRest?.complete && furnitureFinished(context)) {
    say(james, "Furniture's sorted. I'm having a sit down.", context);
    return james.speech;
  }
  if (!james.recruited && context.recruitmentBlocked) {
    james.recruitmentRefusals += 1;
    say(james, context.recruitmentBlocked, context, 4);
    return context.recruitmentBlocked;
  }
  // The lounging pose keeps a fixed head-east/feet-west body orientation.
  // Turning the whole body towards the source here would visibly swap his
  // head and feet on the sofa.
  if (james.mode !== "lounging") {
    james.facing = normalise({ x: context.origin.x - james.x, y: context.origin.y - james.y });
  }
  if (james.mode === "lounging" || james.mode === "obstruct") {
    james.recruited = true;
    james.recruitmentCount += 1;
    james.milestones.recruited = true;
    const resumeMode = james.mode === "lounging" ? "getting-up" : "seeking";
    const furnitureWaiting = context.furnitureJobs?.some(job => !job.restored);
    return react(james, "recruit", JAMES_RECRUITMENT.recruitmentReaction, resumeMode,
      furnitureWaiting ? "Oh! Right. I'll get the furniture straight." :
        james.lyingAmount > 0 ? "Oh! Right. I'm up — I'll put something away." : "Oh! Right. I'll put something away.");
  }
  if (james.mode === "pondering") {
    james.stuporInterruptions += 1;
    james.milestones.stuporInterrupted = true;
    james.ponderRemaining = 0;
    return react(james, "interrupt", JAMES_RECRUITMENT.interruptReaction, "storing", "Oh! Right. I'll put it away!");
  }
  james.recruitmentCount += 1;
  james.recoveryCount += 1;
  if (!james.recruited) {
    james.recruited = true;
    james.milestones.recruited = true;
  } else james.milestones.recruitedAgain = true;
  return react(james, "recover", JAMES_RECRUITMENT.recoveryReaction,
    james.onSofaPhone ? "getting-up" : "seeking", "Oh! Right — phone away. Back to tidying!");
}

function boundsFor(james, context) {
  return james.config.navigation?.bounds ?? context.bounds ?? { x: 0, y: 0, width: 1800, height: 2100 };
}

function navigationFor(james, context) {
  let navigation = navigationStates.get(james);
  const solids = context.solids ?? EMPTY_SOLIDS;
  if (!navigation || navigation.solids !== solids || navigation.solidCount !== solids.length ||
      navigation.geometryRevision !== context.geometryRevision) {
    navigation = { solids, solidCount: solids.length, geometryRevision: context.geometryRevision,
      staticWalkability: new Map(), search: null };
    navigationStates.set(james, navigation);
  }
  return navigation;
}

function dynamicObstacles(james, context) {
  const playerBody = context.player?.jump
    ? { ...context.player, ...context.player.jump.end, id: context.player.id ?? 'player' }
    : context.player;
  const actors = [playerBody, ...(context.dynamicActors ?? [])].filter(Boolean);
  const seen = new Set();
  return actors.filter(actor => {
    const id = actor.id ?? (actor === playerBody ? 'player' : null);
    if (!id || id === james.id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function walkable(james, context, point, obstacles) {
  const bounds = boundsFor(james, context);
  const radius = james.radius;
  if (point.x < bounds.x + radius || point.x > bounds.x + bounds.width - radius ||
      point.y < bounds.y + radius || point.y > bounds.y + bounds.height - radius) return false;
  const navigation = navigationFor(james, context);
  const key = `${point.x},${point.y}`;
  let clear = navigation.staticWalkability.get(key);
  if (clear === undefined) {
    const hitsSolid = context.collision
      ? context.collision.hitsSolid(point.x, point.y, radius)
      : (context.solids ?? []).some(solid => circleTouchesSolid(point.x, point.y, radius, solid));
    clear = !hitsSolid &&
      (!context.isWalkable || context.isWalkable(point, radius));
    navigation.staticWalkability.set(key, clear);
    if (navigation.staticWalkability.size > 50000) navigation.staticWalkability.clear();
  }
  if (!clear) return false;
  return !(obstacles ?? dynamicObstacles(james, context)).some(actor =>
    distance(point, actor) < radius + (actor.radius ?? 14) - 0.0001);
}

function traversable(james, context, from, to) {
  // The swept circle must clear the whole segment, including a tiny tangent
  // crossing between samples. A rectangle expanded by a circle consists of
  // two strips and four rounded corners; rotate the segment into local space
  // for rotated furniture. Sparse point checks alone can repeatedly select
  // an invalid corner shortcut and strand the helper at that corner.
  const radius = james.radius - 0.0001;
  const candidates = context.collision?.candidatesForSweep(from, to, james.radius) ?? context.solids ?? [];
  for (const solid of candidates) {
    if (solid.type === "circle") {
      if (isSightBlocked(from, to, [{ ...solid, radius: solid.radius + radius }])) return false;
      continue;
    }
    const start = localPoint(from, solid);
    const end = localPoint(to, solid);
    const { x, y, width, height } = solid;
    if (Math.max(start.x, end.x) < x - radius || Math.min(start.x, end.x) > x + width + radius ||
        Math.max(start.y, end.y) < y - radius || Math.min(start.y, end.y) > y + height + radius) continue;
    const expanded = [
      { type: "rect", x: x - radius, y, width: width + 2 * radius, height },
      { type: "rect", x, y: y - radius, width, height: height + 2 * radius },
      ...[[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
        .map(([cornerX, cornerY]) => ({ type: "circle", x: cornerX, y: cornerY, radius })),
    ];
    if (isSightBlocked(start, end, expanded)) return false;
  }
  const obstacles = dynamicObstacles(james, context);
  if (obstacles.some(actor => isSightBlocked(from, to, [{
    type: "circle", x: actor.x, y: actor.y, radius: radius + (actor.radius ?? 14),
  }]))) return false;
  const steps = Math.max(1, Math.ceil(distance(from, to) / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!walkable(james, context, {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    }, obstacles)) return false;
  }
  return true;
}

function startRouteSearch(james, target, reach, context) {
  const navigation = navigationFor(james, context);
  const candidates = [{ ...target }];
  if (reach > 3) {
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI / 8;
      candidates.push({ x: target.x + Math.cos(angle) * (reach - 2), y: target.y + Math.sin(angle) * (reach - 2) });
    }
  }
  const goals = candidates.filter((candidate) => walkable(james, context, candidate) &&
    !isSightBlocked(candidate, target, context.solids ?? []))
    .sort((left, right) => distance(james, left) - distance(james, right));
  for (const goal of goals.slice(0, 3)) {
    if (traversable(james, context, james, goal)) {
      james.route = [goal];
      return;
    }
  }
  if (!goals.length) { james.replanRemaining = JAMES_RECRUITMENT.replanDelay; return; }
  const bounds = boundsFor(james, context);
  const cell = james.config.navigation?.cellSize ?? JAMES_RECRUITMENT.navigationCellSize;
  const columns = Math.floor(bounds.width / cell);
  const rows = Math.floor(bounds.height / cell);
  const pointFor = (column, row) => ({ x: bounds.x + (column + 0.5) * cell, y: bounds.y + (row + 0.5) * cell });
  const column = Math.round((james.x - bounds.x) / cell - 0.5);
  const row = Math.round((james.y - bounds.y) / cell - 0.5);
  const starts = [];
  for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
    const x = column + dx;
    const y = row + dy;
    if (x >= 0 && y >= 0 && x < columns && y < rows) starts.push({ column: x, row: y, point: pointFor(x, y) });
  }
  starts.sort((left, right) => distance(james, left.point) - distance(james, right.point));
  const start = starts.find((entry) => walkable(james, context, entry.point) && traversable(james, context, james, entry.point));
  if (!start) { james.replanRemaining = JAMES_RECRUITMENT.replanDelay; return; }
  const key = start.row * columns + start.column;
  const heuristic = (point) => Math.max(0, distance(point, target) - reach);
  navigation.search = {
    bounds, cell, columns, rows, pointFor, target: { ...target }, reach, goals,
    startKey: key, open: [{ key, column: start.column, row: start.row, cost: 0, priority: heuristic(start.point) }],
    costs: new Map([[key, 0]]), previous: new Map(), heuristic, examined: 0,
  };
  if (context.player && distance(james, context.player) < 160 &&
      isSightBlocked(james, target, [{ type: "circle", x: context.player.x, y: context.player.y,
        radius: james.radius + (context.player.radius ?? 14) }]) &&
      (!JAMES_BLOCKED_REMARKS.includes(james.speech) || james.speechRemaining <= 0)) {
    const remark = JAMES_BLOCKED_REMARKS[james.obstructionRemarkCount % JAMES_BLOCKED_REMARKS.length];
    james.obstructionRemarkCount += 1;
    say(james, remark, context);
  }
}

// An unreachable route must never monopolise a browser frame. Search state
// persists between updates, with both a node cap and a small elapsed-time cap.
// Static floor/collision queries are memoised; the live dog is always tested.
function advanceRouteSearch(james, context) {
  const navigation = navigationFor(james, context);
  const search = navigation.search;
  if (!search) return;
  const started = clockNow();
  for (let expanded = 0; expanded < JAMES_RECRUITMENT.navigationNodesPerFrame && search.open.length; expanded += 1) {
    if (expanded > 0 && clockNow() - started >= JAMES_RECRUITMENT.navigationMillisecondsPerFrame) break;
    const current = popNode(search.open);
    if (current.cost !== search.costs.get(current.key)) continue;
    search.examined += 1;
    const point = search.pointFor(current.column, current.row);
    let goal = null;
    if (distance(point, search.target) <= search.reach + search.cell * 2) {
      goal = search.goals.find((candidate) => traversable(james, context, point, candidate));
    }
    if (goal) {
      const route = [{ ...goal }];
      let key = current.key;
      while (key !== undefined) {
        route.push(search.pointFor(key % search.columns, Math.floor(key / search.columns)));
        key = search.previous.get(key);
      }
      james.route = route.reverse();
      navigation.search = null;
      return;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const column = current.column + dx;
      const row = current.row + dy;
      if (column < 0 || row < 0 || column >= search.columns || row >= search.rows) continue;
      const key = row * search.columns + column;
      const cost = current.cost + search.cell;
      if (cost >= (search.costs.get(key) ?? Infinity)) continue;
      const next = search.pointFor(column, row);
      if (!walkable(james, context, next) || !traversable(james, context, point, next)) continue;
      search.costs.set(key, cost);
      search.previous.set(key, current.key);
      pushNode(search.open, { key, column, row, cost, priority: cost + search.heuristic(next) });
    }
    if (search.examined >= 12000) { search.open = []; break; }
  }
  if (!search.open.length) {
    navigation.search = null;
    james.replanRemaining = JAMES_RECRUITMENT.replanDelay;
  }
}

function reached(james, target, reach, context) {
  return distance(james, target) <= reach && !isSightBlocked(james, target, context.solids ?? []);
}

function moveTo(james, target, reach, dt, context, initialRoute = null) {
  if (context.trafficStep?.(james, target, dt, james.config.speed ?? JAMES_RECRUITMENT.speed, reach)) {
    james.waitingForPath = !james.moving;
    return false;
  }
  if (reached(james, target, reach, context)) {
    james.routePending = false;
    return true;
  }
  const targetChanged = !james.routeTarget || distance(james.routeTarget, target) > 4;
  if (targetChanged) {
    james.route = initialRoute ?? [];
    james.routeTarget = { ...target };
    james.routePending = false;
    james.replanRemaining = 0;
  }
  const navigation = navigationFor(james, context);
  if (targetChanged) navigation.search = null;
  if (context.planRoute) {
    navigation.search = null;
    if (!james.route.length && (james.routePending || james.replanRemaining <= 0)) {
      const planned = context.planRoute(james, target, {
        reach,
        cellSize: james.config.navigation?.cellSize ?? JAMES_RECRUITMENT.navigationCellSize,
        connector: 'direct',
        canReachTarget: point => !isSightBlocked(point, target, context.solids ?? []),
      });
      james.routePending = isRoutePending(planned);
      if (james.routePending) {
        james.waitingForPath = true;
        james.replanRemaining = 0;
        return false;
      }
      james.route = routePoints(planned)?.map(point => ({ ...point })) ?? [];
      james.replanRemaining = james.route.length ? 0 : JAMES_RECRUITMENT.replanDelay;
    }
  } else {
    james.routePending = false;
    if (!james.route.length && !navigation.search && james.replanRemaining <= 0) startRouteSearch(james, target, reach, context);
    if (!james.route.length) advanceRouteSearch(james, context);
  }
  james.waitingForPath = !james.route.length;
  let budget = (james.config.speed ?? JAMES_RECRUITMENT.speed) * dt;
  while (james.route.length && budget > 0) {
    // Cut clear grid corners without skipping collision checks.
    for (let skipped = 0; skipped < 4 && james.route.length > 1 && traversable(james, context, james, james.route[1]); skipped += 1) james.route.shift();
    const waypoint = james.route[0];
    const gap = distance(james, waypoint);
    if (gap < 0.001) { james.route.shift(); continue; }
    const step = Math.min(gap, budget);
    const heading = normalise({ x: waypoint.x - james.x, y: waypoint.y - james.y });
    const next = { x: james.x + heading.x * step, y: james.y + heading.y * step };
    if (!traversable(james, context, james, next)) {
      james.route = [];
      break;
    }
    james.x = next.x;
    james.y = next.y;
    james.facing = heading;
    james.moving = true;
    james.travelledDistance += step;
    budget -= step;
    if (step >= gap - 0.001) james.route.shift();
    if (reached(james, target, reach, context)) return true;
  }
  return reached(james, target, reach, context);
}

function lookAtBroichan(james, context) {
  const player = context.player;
  const visibleSolids = james.onSofaPhone
    ? (context.solids ?? []).filter(solid => solid.id !== sofaPose(james)?.sofaId)
    : context.solids ?? [];
  if (player && !player.crawlSpaceId && distance(james, player) <= JAMES_RECRUITMENT.attentionRange &&
      !isSightBlocked(james, player, visibleSolids)) {
    james.facing = normalise({ x: player.x - james.x, y: player.y - james.y });
  }
}

function destinationFor(item, context) {
  return context.destinations.find((destination) => destination.id === item.correctStorageId && destination.accepts.includes(item.type));
}

function jamesCarriedItemPosition(james) {
  return { x: james.x + james.facing.x * 20, y: james.y + james.facing.y * 20 };
}

function syncCarriedItem(james, context) {
  if (!james.carryingId) return;
  const item = context.items.find((candidate) => candidate.id === james.carryingId);
  if (!ownsItem(james, item, "james")) {
    james.carryingId = null;
    clearPendingPonder(james);
    changeMode(james, "seeking");
    return;
  }
  item.position = { x: james.x + james.facing.x * 11, y: james.y + james.facing.y * 11 };
}

function hasUsefulWork(context) {
  return context.furnitureJobs?.some(job => !job.restored) || context.items.some(item =>
    !item.playerOnly && item.state === "loose" && item.ownerId == null && destinationFor(item, context));
}

function eligibleLooseItem(james, item, context) {
  if (item.playerOnly || item.state !== "loose" || item.ownerId != null || !destinationFor(item, context)) return false;
  if (james.sofaRest && furnitureFinished(context)) return false;
  const radius = james.config.furnitureFallbackRadius;
  if (!Number.isFinite(radius) || !context.furnitureJobs?.some(job => !job.restored)) return true;
  // During a furniture-focused mission, clear nearby blockers but do not
  // leave the room for unrelated items while a temporary block can recover.
  return context.furnitureJobs.some(job => !job.restored && hasFurnitureWorkPoint(job)
    && distance(item.position, job.position) <= radius);
}

function deferFurniture(james, job, context) {
  james.furnitureRetryRemaining.set(job.id,
    james.config.furnitureRetryDelay ?? JAMES_RECRUITMENT.furnitureRetryDelay);
  james.furnitureDeferredSinceItem.add(job.id);
  james.targetFurnitureId = null;
  james.furnitureBlockedRemaining = 0;
  james.furnitureRestoreRetryRemaining = 0;
  // Try another reachable furniture job before leaving the room. If every
  // available job has been deferred, complete a real loose-item delivery so
  // blocked jobs cannot alternate through their retry windows forever.
  james.furnitureItemPriority = (context.furnitureJobs ?? []).filter(candidate => !candidate.restored
    && hasFurnitureWorkPoint(candidate)).every(candidate => james.furnitureDeferredSinceItem.has(candidate.id));
  changeMode(james, "seeking");
  say(james, "I need room to move that. I'll try again in a moment.", context);
}

function hasFurnitureWorkPoint(job) {
  return Number.isFinite(job.position?.x) && Number.isFinite(job.position?.y)
    && Number.isFinite(job.focusPoint?.x) && Number.isFinite(job.focusPoint?.y);
}

// Furniture stays under the world's ownership: Master reaches a real work
// point, spends time bracing the piece, then asks the world to perform its
// collision-checked restoration. A blocked job never strands all his work.
function updateFurnitureWork(james, dt, context) {
  // Keep both hands free for furniture. Normal item pickup already changes to
  // storing, but a recovered/externally changed mode must preserve ownership
  // and deliver its actual item before taking on a furniture job.
  if (james.carryingId) {
    syncCarriedItem(james, context);
    if (james.carryingId) {
      changeMode(james, "storing");
      return true;
    }
  }
  if (james.furnitureItemPriority) {
    if (context.items.some(item => eligibleLooseItem(james, item, context))) return false;
    james.furnitureItemPriority = false;
  }
  const jobs = context.furnitureJobs ?? [];
  let job = jobs.find(candidate => candidate.id === james.targetFurnitureId && !candidate.restored
    && hasFurnitureWorkPoint(candidate));
  if (!job) {
    james.targetFurnitureId = null;
    james.furnitureBlockedRemaining = 0;
    james.furnitureRestoreRetryRemaining = 0;
    if (james.mode === "restoring") changeMode(james, "seeking");
    job = jobs.filter(candidate => !candidate.restored && hasFurnitureWorkPoint(candidate)
      && !james.furnitureRetryRemaining.has(candidate.id))
      .sort((left, right) => distance(james, left.position) - distance(james, right.position))[0];
    if (!job) return false;
    james.targetFurnitureId = job.id;
    james.targetItemId = null;
    changeMode(james, "seeking");
  }
  if (!reached(james, job.position, 3, context)) {
    if (james.mode !== "seeking") changeMode(james, "seeking");
    if (!moveTo(james, job.position, 3, dt, context)) {
      james.furnitureBlockedRemaining = james.moving ? 0 : (james.routePending || trafficActive(james))
        ? james.furnitureBlockedRemaining : james.furnitureBlockedRemaining + dt;
      if (!trafficActive(james) && james.furnitureBlockedRemaining >=
          (james.config.furnitureBlockedTimeout ?? JAMES_RECRUITMENT.furnitureBlockedTimeout)) {
        deferFurniture(james, job, context);
      }
      return true;
    }
  }
  if (james.mode !== "restoring") {
    changeMode(james, "restoring");
    james.furnitureBlockedRemaining = 0;
    say(james, "Let's get this the right way round.", context);
  }
  james.facing = normalise({ x: job.focusPoint.x - james.x, y: job.focusPoint.y - james.y });
  job.progress = Math.min(1, (job.progress ?? 0) + dt / Math.max(0.01, job.workSeconds ?? 2.4));
  if (job.progress < 1) return true;
  james.furnitureBlockedRemaining += dt;
  james.furnitureRestoreRetryRemaining = Math.max(0, james.furnitureRestoreRetryRemaining - dt);
  if (james.furnitureRestoreRetryRemaining > 0) return true;
  if (context.restoreFurniture?.(job, james)) {
    james.restoredFurnitureCount += 1;
    james.lastCompletedWork = "furniture";
    james.targetFurnitureId = null;
    james.furnitureBlockedRemaining = 0;
    if (james.recoveryCount > 0) james.milestones.resumedUsefulHelp = true;
    say(james, `${job.label} back in place.`, context);
    const forcedPhone = james.config.furniturePhoneAfter === james.restoredFurnitureCount
      || james.config.furniturePhoneMilestones?.includes(james.restoredFurnitureCount);
    james.pendingDistraction = phoneAfterWork(james, context, forcedPhone);
    james.postStoreRemaining = james.config.postStoreDelay ?? JAMES_RECRUITMENT.postStoreDelay;
    changeMode(james, "after-store");
  } else {
    james.furnitureRestoreRetryRemaining = JAMES_RECRUITMENT.replanDelay;
    if (james.speech !== "Give me some room to put this back." || james.speechRemaining <= 0) {
      say(james, "Give me some room to put this back.", context);
    }
    if (james.furnitureBlockedRemaining >=
        (james.config.furnitureBlockedTimeout ?? JAMES_RECRUITMENT.furnitureBlockedTimeout)) {
      deferFurniture(james, job, context);
    }
  }
  return true;
}

function sofaClimbClear(james, sofa, from, to, context) {
  // The climb ignores its host sofa, but must not replace the floor planner's
  // incremental search/cache with that temporary geometry on every frame.
  const navigation = navigationStates.get(james);
  try {
    return traversable(james, { ...context,
      solids: (context.solids ?? []).filter(solid => solid.id !== sofa.sofaId),
      collision: null,
      player: context.player?.crawlSpaceId ? null : context.player,
    }, from, to);
  } finally {
    if (navigation) navigationStates.set(james, navigation);
    else navigationStates.delete(james);
  }
}

function beginSofaClimb(james, sofa) {
  sofa.climbRemaining = 0.75;
  sofa.offSofaPoint = { x: james.x, y: james.y };
  james.onSofaPhone = true;
  if (james.sofaRest) james.sofaRest.offSofaPoint = { ...sofa.offSofaPoint };
}

function advanceSofaClimb(james, sofa, dt, context) {
  const remaining = Math.max(0, sofa.climbRemaining - dt);
  const progress = 1 - remaining / 0.75;
  const next = { x: sofa.offSofaPoint.x + (sofa.seatPoint.x - sofa.offSofaPoint.x) * progress,
    y: sofa.offSofaPoint.y + (sofa.seatPoint.y - sofa.offSofaPoint.y) * progress };
  if (context.sofaAvailable?.(sofa.sofaId) === false || !sofaClimbClear(james, sofa, james, next, context)) {
    james.waitingForPath = true;
    return false;
  }
  james.waitingForPath = false;
  sofa.climbRemaining = remaining;
  james.x = next.x; james.y = next.y;
  james.lyingAmount = progress;
  james.moving = remaining > 0;
  if (remaining > 0) return false;
  james.facing = { ...(sofa.seatFacing ?? { x: 0, y: 1 }) };
  james.distractionCount += 1;
  james.milestones.distracted = true;
  changeMode(james, 'distracted');
  say(james, phoneRemark(james), context, Infinity);
  return true;
}

function updateSofaReturn(james, dt, context) {
  const sofa = james.sofaRest;
  if (!sofa.returnStarted) {
    sofa.returnStarted = true;
    james.targetFurnitureId = null;
    james.targetItemId = null;
    james.pendingDistraction = false;
    clearPendingPonder(james);
    changeMode(james, 'returning-to-sofa');
    say(james, "Furniture's sorted. Back to my phone!", context);
  }
  if (james.mode === 'climbing-onto-sofa') {
    if (advanceSofaClimb(james, sofa, dt, context)) sofa.complete = true;
    return;
  }
  const candidates = sofa.exitCandidates.filter(point => walkable(james, context, point)
    && sofaClimbClear(james, sofa, point, sofa.seatPoint, context));
  if (!sofa.approach || !candidates.some(point => distance(point, sofa.approach) < 0.001)) {
    sofa.approach = candidates.sort((a, b) => distance(james, a) - distance(james, b))[0];
  }
  if (!sofa.approach) { james.waitingForPath = true; return; }
  const reachedSofa = moveTo(james, sofa.approach, 1, dt, context);
  if (reachedSofa && context.clearSofa?.(sofa.sofaId) !== false
    && context.sofaAvailable?.(sofa.sofaId) !== false
    && sofaClimbClear(james, sofa, james, sofa.seatPoint, context)) {
    changeMode(james, 'climbing-onto-sofa');
    beginSofaClimb(james, sofa);
    return;
  }
  james.waitingForPath = !james.moving;
  sofa.blockedSeconds = james.moving ? 0 : (james.routePending || trafficActive(james))
    ? sofa.blockedSeconds : sofa.blockedSeconds + dt;
  if (!trafficActive(james) && sofa.blockedSeconds >= 2.5) {
    const index = candidates.findIndex(point => distance(point, sofa.approach) < 0.001);
    sofa.approach = candidates[(index + 1) % candidates.length];
    james.route = []; james.routeTarget = null; james.replanRemaining = 0;
    sofa.blockedSeconds = 0;
  }
}

// A short, pressure-free ordinary-play prologue. Master uses the same physical
// route planner and the world's collision-checked furniture restoration as
// his later autonomous work; this does not recruit him or claim an item.
export function updateJamesOpening(james, dt, context) {
  const opening = james?.opening;
  if (!opening || opening.complete || !Number.isFinite(dt) || dt <= 0) return;
  james.moving = false;
  james.speechRemaining = Math.max(0, james.speechRemaining - dt);
  james.replanRemaining = Math.max(0, james.replanRemaining - dt);
  if (opening.phase === 'entering') {
    if (moveTo(james, opening.entryPoint, 3, dt, context)) {
      opening.phase = 'looking';
      opening.pauseRemaining = 0.65;
      james.facing = normalise({ x: opening.messFocus.x - james.x, y: opening.messFocus.y - james.y });
    }
  } else if (opening.phase === 'looking') {
    opening.pauseRemaining = Math.max(0, opening.pauseRemaining - dt);
    if (opening.pauseRemaining === 0) {
      opening.phase = 'remark';
      opening.pauseRemaining = 1.35;
      say(james, 'What a mess!', context, 1.75);
    }
  } else if (opening.phase === 'remark') {
    opening.pauseRemaining = Math.max(0, opening.pauseRemaining - dt);
    if (opening.pauseRemaining === 0) opening.phase = 'approaching-sofa';
  } else if (opening.phase === 'approaching-sofa') {
    const job = context.openingSofaJob;
    if (!job?.position) return;
    const safeApproaches = (job.alternatePositions ?? [job.position]).filter(point =>
      sofaClimbClear(james, { sofaId: job.id }, point, job.focusPoint, context));
    if (!safeApproaches.length) {
      james.waitingForPath = true;
      if (james.speech !== 'The sofa approach is blocked. Give me some room.' || james.speechRemaining <= 0)
        say(james, 'The sofa approach is blocked. Give me some room.', context);
      return;
    }
    if (!safeApproaches.some(point => distance(point, job.position) < 0.001)) {
      job.position = safeApproaches.sort((a,b)=>distance(james,a)-distance(james,b))[0];
      opening.approachIndex = job.alternatePositions?.indexOf(job.position) ?? 0;
      james.route = []; james.routeTarget = null;
    }
    const reachedSofa = moveTo(james, job.position, 0.5, dt, context);
    opening.blockedSeconds = james.moving || reachedSofa ? 0 : (james.routePending || trafficActive(james))
      ? opening.blockedSeconds : opening.blockedSeconds + dt;
    if (!trafficActive(james) && opening.blockedSeconds >= 2.5 && safeApproaches.length > 1) {
      const index = safeApproaches.findIndex(point => distance(point, job.position) < 0.001);
      job.position = safeApproaches[(index + 1) % safeApproaches.length];
      opening.approachIndex = job.alternatePositions?.indexOf(job.position) ?? 0;
      opening.blockedSeconds = 0;
      james.route = [];
      james.routeTarget = null;
    }
    if (reachedSofa) {
      opening.phase = 'righting-sofa';
      james.facing = normalise({ x: job.focusPoint.x - james.x, y: job.focusPoint.y - james.y });
      say(james, "I'll put the sofa back.", context, 1.8);
    }
  } else if (opening.phase === 'righting-sofa') {
    const job = context.openingSofaJob;
    job.progress = Math.min(1, job.progress + dt / Math.max(0.01, job.workSeconds));
    if (job.progress < 1 || !context.restoreFurniture?.(job, james)) return;
    opening.phase = 'climbing-on-sofa';
    opening.seatPoint = { ...job.focusPoint };
    opening.sofaId = job.id;
    beginSofaClimb(james, opening);
  } else if (opening.phase === 'climbing-on-sofa') {
    if (!advanceSofaClimb(james, opening, dt, context)) return;
    opening.phase = 'phone';
    opening.pauseRemaining = 0.8;
  } else if (opening.phase === 'phone') {
    opening.pauseRemaining = Math.max(0, opening.pauseRemaining - dt);
    if (opening.pauseRemaining === 0) opening.complete = true;
  }
}

export function updateJames(james, dt, context) {
  if (!james || !Number.isFinite(dt) || dt <= 0) return;
  james.moving = false;
  james.speechRemaining = Math.max(0, james.speechRemaining - dt);
  james.replanRemaining = Math.max(0, james.replanRemaining - dt);
  for (const [id, remaining] of james.furnitureRetryRemaining) {
    if (remaining <= dt) james.furnitureRetryRemaining.delete(id);
    else james.furnitureRetryRemaining.set(id, remaining - dt);
  }
  const dinner = context.dinner;
  const duty = james.bedroomWatch;
  if (dinner?.phase === 'fetch' && james.carryingId && !duty?.lastSeen) {
    const item = context.items.find(candidate => candidate.id === james.carryingId);
    releaseItem(james, item, james.id, james);
  }
  if (dinner && dinner.phase !== 'done' && !james.carryingId && !duty?.lastSeen
    && !['climbing-onto-sofa', 'getting-up'].includes(james.mode)) {
    if (duty?.report) duty.report = null;
    if (james.onSofaPhone || james.lyingAmount > 0) {
      beginGettingUp(james, context);
    } else {
      if (james.mode !== 'kitchen-delivery') {
        changeMode(james, 'kitchen-delivery');
        james.speechRemaining = 0;
      }
      // A body blocking the only aisle should never hold up the spill. Use
      // the same checked house geometry while the carry passes the obstruction.
      if (!dinner.passActors && dinner.blockedSeconds >= KITCHEN_DELIVERY.blockedRetrySeconds) {
        dinner.passActors = true;
        changeMode(james, 'kitchen-delivery');
      }
      const deliveryContext = dinner.passActors ? {
        ...context, player: null, dynamicActors: [], trafficStep: null,
        planRoute: context.planRoute && ((actor, target, options) => context.planRoute(actor, target, {
          ...options, ignoreActorIds: ['player', ...(context.dynamicActors ?? []).map(body => body.id)],
        })),
      } : context;
      const speed = james.config.speed ?? JAMES_RECRUITMENT.speed;
      const distanceAtStart = james.travelledDistance;
      advanceKitchenDelivery(dinner, james, dt, {
        walk: (target, initialRoute) => {
          // The approach and the turn can share a frame. Spend its stride once.
          const remaining = Math.max(0, dt * KITCHEN_DELIVERY.speed - (james.travelledDistance - distanceAtStart));
          return moveTo(james, target, 2, remaining / speed, deliveryContext, initialRoute);
        },
        canStand: (point, pot, fixtureId) => walkable(james, deliveryContext, point)
          && (!pot || !isSightBlocked(point, pot, (context.solids ?? []).filter(solid => solid.id !== fixtureId))),
        onEvent: context.onDinnerEvent,
      });
      if (dinner.phase === 'done') {
        if (duty) { duty.dwellRemaining = 0; duty.blockedSeconds = 0; duty.approach = null; }
        changeMode(james, duty?.started ? dutyTravelMode(duty) : 'seeking');
      }
      return;
    }
  }
  if (james.sofaRest && james.recruited && furnitureFinished(context)) {
    // Finish an already-owned delivery before sitting, without claiming any
    // new loose items after the repairs or abandoning an ownership lease.
    if (!james.carryingId) {
      if (!james.sofaRest.complete) { updateSofaReturn(james, dt, context); return; }
      if (!james.bedroomWatch) return;
    }
    if (james.mode === 'pondering') { clearPendingPonder(james); changeMode(james, 'storing'); }
  }
  if (james.bedroomWatch && !james.carryingId && updateBedroomWatch(james, dt, context)) return;
  if (james.mode === "lounging") {
    // He stays put until a visible bum-tache recruits him.
  } else if (james.mode === "getting-up") {
    const duration = james.config.getUpDuration ?? JAMES_RECRUITMENT.getUpDuration;
    const normalDestination = james.onSofaPhone ? sofaPose(james).offSofaPoint
      : james.config.standPoint ?? james.config.spawn;
    let destination = james.getUpDestination ?? normalDestination;
    if (!Number.isFinite(destination?.x) || !Number.isFinite(destination?.y)) {
      // An inspection start may have no previously recorded climb-down point.
      // Keep the seated body finite and retry when an authored exit clears.
      const candidate = sofaPose(james)?.exitCandidates?.find(point =>
        Number.isFinite(point?.x) && Number.isFinite(point?.y)
          && walkable(james, context, point) && getUpClimbClear(james, james, point, context));
      if (candidate) destination = james.getUpDestination = { ...candidate };
      else { james.waitingToStand = true; return; }
    }
    const nextRemaining = Math.max(0, james.getUpRemaining - dt);
    const progress = duration > 0 ? 1 - nextRemaining / duration : 1;
    const nextPosition = {
      x: james.getUpStart.x + (destination.x - james.getUpStart.x) * progress,
      y: james.getUpStart.y + (destination.y - james.getUpStart.y) * progress,
    };
    const landingOccupied = james.lyingAmount >= 0.999 && playerOccupies(james, destination, context);
    if (landingOccupied || !getUpClimbClear(james, james, nextPosition, context)) {
      james.getUpBlockedFor += dt;
      // A cat or other autonomous actor can settle on the sofa landing for
      // longer than a useful wait. Keep Broichan's deliberate block, but
      // after a short pause try another real, collision-clear landing.
      const playerBlocks = context.player && (
        distance(destination, context.player) < james.radius + (context.player.radius ?? 14)
        || distance(nextPosition, context.player) < james.radius + (context.player.radius ?? 14));
      if (!playerBlocks && james.lyingAmount >= 0.999 && james.getUpBlockedFor >= 3) {
        const base = normalDestination ?? destination;
        const alternate = [36, -36, 54, -54, 72, -72].map(offset => ({
          x: base.x + offset, y: base.y,
        })).find(point => walkable(james, context, point)
          && getUpClimbClear(james, james.getUpStart, point, context));
        if (alternate) {
          james.getUpDestination = alternate;
          james.getUpBlockedFor = 0;
          destination = alternate;
        }
      }
      james.waitingToStand = true;
      if (james.speech !== "Get out of the way! You are a snorter!" || james.speechRemaining <= 0) {
        say(james, "Get out of the way! You are a snorter!", context);
      }
      return;
    }
    james.waitingToStand = false;
    james.getUpBlockedFor = 0;
    james.getUpRemaining = nextRemaining;
    james.x = nextPosition.x;
    james.y = nextPosition.y;
    james.lyingAmount = 1 - progress;
    james.moving = progress > 0 && progress < 1;
    if (james.getUpRemaining === 0) {
      james.lyingAmount = 0;
      james.onSofaPhone = false;
      james.waitingToStand = false;
      changeMode(james, james.bedroomWatch?.started ? dutyTravelMode(james.bedroomWatch) : james.recruited ? "seeking" : "obstruct");
    }
  } else if (james.mode === "obstruct") {
    lookAtBroichan(james, context);
    const player = context.player;
    if (player && distance(james, player) <= james.radius + player.radius + 8) james.milestones.obstructed = true;
    james.obstructionRemaining = Math.max(0, james.obstructionRemaining - dt);
    if (player && distance(james, player) < 125 && player.action?.kind !== "bumtache" &&
        !isSightBlocked(james, player, context.solids ?? [])) {
      // He independently drifts into Broichan's intended path. The same solid
      // and player collision checks apply; recruitment is never a teleport.
      const playerMoving = player.moving || Math.hypot(player.velocity?.x ?? 0, player.velocity?.y ?? 0) > 1;
      if (playerMoving && (!james.obstructionTarget || james.obstructionRemaining <= 0)) {
        const heading = normalise(player.facing);
        const target = { x: player.x + heading.x * 43, y: player.y + heading.y * 43 };
        james.obstructionTarget = walkable(james, context, target) ? target : { ...james.config.spawn };
        james.obstructionRemaining = 0.8;
      }
      if (playerMoving && james.obstructionTarget) moveTo(james, james.obstructionTarget, 4, dt * 0.48, context);
      lookAtBroichan(james, context);
    }
  } else if (james.mode === "reaction") {
    james.reactionRemaining = Math.max(0, james.reactionRemaining - dt);
    if (james.reactionRemaining === 0) {
      if (james.resumeMode === "getting-up") beginGettingUp(james, context);
      else changeMode(james, james.resumeMode);
    }
  } else if (james.mode === "seeking" || james.mode === "idle" || james.mode === "restoring") {
    if (updateFurnitureWork(james, dt, context)) return;
    let target = context.items.find((item) => item.id === james.targetItemId && eligibleLooseItem(james, item, context));
    if (!target) {
      const preference = (item) => {
        const index = james.config.preferredItemIds?.indexOf(item.id) ?? -1;
        return index < 0 ? Infinity : index;
      };
      target = context.items.filter((item) => eligibleLooseItem(james, item, context))
        .sort((left, right) => (preference(left) - preference(right)) || distance(james, left.position) - distance(james, right.position))[0];
      james.targetItemId = target?.id ?? null;
      james.route = [];
      james.routeTarget = null;
    }
    if (!target) {
      if (james.mode !== "idle") {
        changeMode(james, "idle");
        say(james, context.furnitureJobs?.some(job => !job.restored)
          ? "I'll try that furniture again in a moment." : "Nothing else loose here. I'll wait.", context);
      }
      lookAtBroichan(james, context);
    } else {
      if (james.mode !== "seeking") changeMode(james, "seeking");
      if (moveTo(james, target.position, james.radius + target.radius + 2, dt, context) && claimItem(james, target, "james")) {
        james.targetItemId = null;
        james.milestones.pickedUp = true;
        if (james.recoveryCount > 0) james.milestones.resumedUsefulHelp = true;
        changeMode(james, "storing");
        james.speechRemaining = 0;
        james.pendingPonder = randomEvent(james, "ponderChance", JAMES_RECRUITMENT.ponderChance);
        if (james.pendingPonder) {
          const destination = destinationFor(target, context);
          const minimumRemaining = james.config.ponderDestinationClearance
            ?? JAMES_RECRUITMENT.ponderDestinationClearance;
          const availableTravel = Math.max(0,
            distance(james, destination.position) - james.radius - destination.radius - minimumRemaining);
          const travelMin = james.config.ponderTravelMin ?? JAMES_RECRUITMENT.ponderTravelMin;
          const travelMax = james.config.ponderTravelMax ?? JAMES_RECRUITMENT.ponderTravelMax;
          const offset = travelMin + randomPonderOffset(james) * (travelMax - travelMin);
          james.pendingPonder = availableTravel >= travelMin;
          james.ponderAtTravelledDistance = james.pendingPonder
            ? james.travelledDistance + Math.min(offset, availableTravel)
            : Infinity;
        } else {
          james.ponderAtTravelledDistance = Infinity;
        }
      }
    }
  } else if (james.mode === "pondering") {
    lookAtBroichan(james, context);
  } else if (james.mode === "storing") {
    const item = context.items.find((candidate) => candidate.id === james.carryingId);
    const destination = item && destinationFor(item, context);
    const enoughJourneyRemains = destination && distance(james, destination.position) >=
      james.radius + destination.radius +
      (james.config.ponderDestinationClearance ?? JAMES_RECRUITMENT.ponderDestinationClearance);
    if (!trafficActive(james) && james.pendingPonder && james.travelledDistance >= james.ponderAtTravelledDistance) {
      if (enoughJourneyRemains) beginPondering(james, context);
      else clearPendingPonder(james);
      if (james.mode === "pondering") return;
    }
    const reachedDestination = destination && moveTo(james, destination.position, destination.radius - 1, dt, context);
    if (!trafficActive(james) && james.pendingPonder && james.travelledDistance >= james.ponderAtTravelledDistance) {
      const stillEnoughJourney = distance(james, destination.position) >=
        james.radius + destination.radius +
        (james.config.ponderDestinationClearance ?? JAMES_RECRUITMENT.ponderDestinationClearance);
      if (stillEnoughJourney) beginPondering(james, context);
      else clearPendingPonder(james);
      if (james.mode === "pondering") return;
    }
    if (reachedDestination) {
      const offset = { x: destination.position.x - james.x, y: destination.position.y - james.y };
      const distance = Math.hypot(offset.x, offset.y);
      if (distance > 0.001) james.facing = { x: offset.x / distance, y: offset.y / distance };
    }
    if (reachedDestination && storeItem(james, item, "james", destination, jamesCarriedItemPosition(james))) {
      james.completedCount += 1;
      james.furnitureItemPriority = false;
      james.furnitureDeferredSinceItem.clear();
      james.lastCompletedWork = "item";
      clearPendingPonder(james);
      james.milestones.firstItemStored = true;
      say(james, `${item.label} put away.`, context);
      james.pendingDistraction = phoneAfterWork(james, context);
      james.postStoreRemaining = james.config.postStoreDelay ?? JAMES_RECRUITMENT.postStoreDelay;
      changeMode(james, "after-store");
    }
  } else if (james.mode === "after-store") {
    lookAtBroichan(james, context);
    james.postStoreRemaining = Math.max(0, james.postStoreRemaining - dt);
    if (james.postStoreRemaining === 0) {
      if (james.pendingDistraction) {
        james.pendingDistraction = false;
        james.distractionCount += 1;
        james.workDistractionCount += 1;
        changeMode(james, "distracted");
        james.milestones.distracted = true;
        say(james, phoneRemark(james), context, Infinity);
      } else changeMode(james, "seeking");
    }
  } else if (james.mode === "distracted") {
    // His phone holds both his attention and pose. Only a visible reveal
    // makes him look up; ordinary player movement must not swivel his body.
  }
  syncCarriedItem(james, context);
}
