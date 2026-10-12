import { createPlacementStore, applyFurniturePlacements, furnitureLocalPoint, placeJamesEncounter } from "./furniture-placements.js?v=113-cat-preferences";
import { DEFAULT_PLACEMENTS } from "./furniture-defaults.js?v=114-exact-accepted-export";
import { mountFurnitureEditor } from "./furniture-editor.js?v=113-cat-preferences";
import { entityCollider, circleTouchesSolid, contactNormal, localPoint } from "./collision-geometry.js?v=1";
import { advanceLocomotion } from "./broichan-locomotion.js?v=8-directional-actions";
import { GRID_SIZE, TAP_STEP_SECONDS, beginTapStep, advanceTapStep, heldMovement, releasedTapDistance } from "./movement-input.js?v=3-immediate-walk";
import { BUMTACHE_DISPLAY_DURATION, FART_EMIT_TIME, actionPose, advanceAction, canPerformAction, releaseAction, startAction } from "./broichan-actions.js?v=11-directional-return";
import { drawBroichanBody, drawBroichanGlory, broichanAnchors, sweepTailGeometry } from "./broichan-renderer.js?v=28-nervous-cats";
import { JAMES_RECRUITMENT, createJames, updateJames, updateJamesOpening, reactJamesToReveal } from "./james-recruitment.js?v=22-work-focus";
import { claimItem, releaseItem, storeItem } from "./item-ownership.js?v=2-item-bounds";
import { JAMES_ENCOUNTER, createJamesScenarioItems, jamesScenario } from "./james-scenario.js?v=5-source-plan";
import { drawJames } from "./james-renderer.js?v=11-sofa-return";
import { GIRLS_PROTOTYPE, beginLucyCall, beginPlayCirclePush, createGirlsEncounter, requestGirlsLego, advanceLegoTip, emitFart, girlsFartAvailable, girlsBlockingLegoSweep, girlsRestrainingPlayer, legoRemaining, lucyCallAvailability, roomItemsRemaining, sweepLego, updateGirls, updatePlayCirclePush } from "./girls-encounter.js?v=37-safe-push";
import { girlsScenario } from "./girls-scenario.js?v=22-three-second-cuddles";
import { drawGirlsEncounter } from "./girls-renderer.js?v=23-sofa-claim";
import { CAT_PROTOTYPE, activeCatFurnitureSpot, shooCatsFromFurniture, blockingCats, createCatSystem, ensureCollisionSafeCatSpawns, floorCats, nervousCatNearPlayer, reactPlayerToCats, updateCats } from "./cat-system.js?v=11-sofa-shoo";
import { CAT_FURNITURE_ELIGIBLE_IDS, SHARED_CAT_FURNITURE_IDS, catsScenario, placeCatsScenario } from "./cats-scenario.js?v=8-nervous-passing";
import { drawCats } from "./cat-renderer.js?v=7-girl-seating";
import { createFamily, familyActors, updateFamily, reactPaToReveal, reactGrandmaToReveal, rugItemsRemaining } from "./family-system.js?v=6-practice-taxi";
import { familyScenario, createFamilyScenarioItems, createHouseholdClutter, prepareFamilyItems } from "./family-scenario.js?v=5-library-arrival";
import { drawFamily } from "./family-renderer.js?v=2-kitchen-help";
import { createLornaHousehold, drawLornaHousehold } from "./lorna-household.js?v=1";
import { createLivingRoomFurniture, restoreLivingRoomFurniture } from "./living-room-furniture.js?v=4-crawl-clear-opening";
import { drawLivingRoomFurniture } from "./living-room-renderer.js?v=2-opening-sofa";
import { createLivingRoomMission, updateLivingRoomMission, requestLivingRoomHint, livingRoomMissionText, jamesRecruitmentBlock, createHouseholdSequence, updateHouseholdSequence, householdMissionText, HOUSEHOLD_SEQUENCE, LIVING_ROOM_GUIDANCE } from "./living-room-mission.js?v=4-staged-lego";
import { drawKissesEnding } from "./kisses-ending.js?v=1";
import { seededCatRandom } from "./cat-system.js?v=11-sofa-shoo";
import { createBumtacheAudio } from "./bumtache-audio.js?v=3-display-cutoff";
import { createBroichanCallAudio } from "./broichan-call-audio.js?v=1";
import { cameraZoomFromScroll, clampCameraZoom } from "./camera-zoom.js?v=2-player-centred";
import { furnitureWithPlayabilityOverrides } from "./playability-overrides.js?v=3-source-plan";
import { LEVEL_DATA } from "./level-data.js?v=124-library-window-end";
import { PLAYER_MASS_KG, SPRINT_SPEED, WALK_SPEED, SNIFF_SPEED, nextVelocity, nextMovementFacing } from "./movement-physics.js?v=92-running-turns";
import { toleranceForState } from "./pressure-model.js?v=3-bounded-reprieve";
import {
  DIRECT_IMPACT_BOUNCE_SECONDS,
  DIRECT_IMPACT_RECOVERY_SECONDS,
  IMPACT_RESPONSE_MIN_SPEED,
  collisionResponse,
} from "./collision-response.js?v=65-impact-1";
import {
  crawlDepth,
  crawlSpeedAtDepth,
  furnitureDepthRange,
  inwardDistanceFromEntry,
  nextCrawlMotion,
} from "./crawl-physics.js?v=69-consistent-controls-1";
import {
  beginRestrictedReturn,
  detectionAt,
  findForcedReturnRoute,
  initialWatcherState,
  isPlayerControlLocked,
  nextWatcherPatrolStep,
  nextForcedReturnStep,
} from "./restricted-wing.js?v=4-layout-refresh-1";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const toleranceValue = document.querySelector("#tolerance-value");
const toleranceFill = document.querySelector("#tolerance-fill");
const toleranceNote = document.querySelector("#tolerance-note");
const progressValue = document.querySelector("#progress-value");
const statusText = document.querySelector("#status-text");
const restartButton = document.querySelector("#restart-button");
const dropButton = document.querySelector("#drop-button");
const debugTimerToggle = document.querySelector("#debug-timer-toggle");
const woodFrictionInput = document.querySelector("#wood-friction");
const woodFrictionValue = document.querySelector("#wood-friction-value");
const jamesToleranceSecondsInput = document.querySelector("#james-tolerance-seconds");
const lornaEnabledInput = document.querySelector("#lorna-enabled");
const toleranceTitle = document.querySelector("#tolerance-title");
const controlsPanel = document.querySelector("#controls-panel");
const controlsToggle = document.querySelector("#controls-toggle");
const controlsClose = document.querySelector("#controls-close");
const infoToggle = document.querySelector("#info-toggle");
const carriedIndicator = document.querySelector("#carried-indicator");
const carriedIcon = document.querySelector("#carried-icon");
const carriedIconContext = carriedIcon.getContext("2d");
const carriedName = document.querySelector("#carried-name");
const actionButtons = [...document.querySelectorAll("[data-dog-action]")];
const soundToggle = document.querySelector("#sound-toggle");
const characterReadout = document.querySelector("#character-readout");
const jamesReadout = document.querySelector("#james-readout");
const girlsReadout = document.querySelector("#girls-readout");
const catsReadout = document.querySelector("#cats-readout");
const familyReadout = document.querySelector("#family-readout");
const missionStrip = document.querySelector("#mission-strip");
const missionTitle = document.querySelector("#mission-title");
const missionHint = document.querySelector("#mission-hint");
const missionHintButton = document.querySelector("#mission-hint-button");
const cameraZoomOutput = document.querySelector("#camera-zoom");
const choir = createBumtacheAudio();
const broichanCall = createBroichanCallAudio();

let placementStorage;
try { placementStorage = window.localStorage; } catch { /* Export remains available. */ }
const placementStore = createPlacementStore(LEVEL_DATA, placementStorage, DEFAULT_PLACEMENTS, {
  defaultCatFurnitureIds: SHARED_CAT_FURNITURE_IDS,
  eligibleCatFurnitureIds: CAT_FURNITURE_ELIGIBLE_IDS,
});
let activeLevel = applyFurniturePlacements(LEVEL_DATA, placementStore.applied);
let { layers } = activeLevel;
const { world } = LEVEL_DATA;
let editingFurniture = false;
let editorUI = null;
let furniture = furnitureWithPlayabilityOverrides(layers.furniture);
let furnitureById = new Map(furniture.map((entity) => [entity.id, entity]));
let fixedFixtures = furnitureWithPlayabilityOverrides(layers.fixedFixtures);
let fixturesById = new Map(fixedFixtures.map((entity) => [entity.id, entity]));
let concealmentById = new Map(layers.concealmentZones.map((zone) => [zone.id, zone]));
const restrictedRegions = layers.restrictedRegions ?? [];
const watchers = layers.detectionGeometry?.watchers ?? [];
const query = new URLSearchParams(window.location.search);
const scenario = query.get("scenario");
const hasFocusedGirlsObjectives = scenario === 'girls' || scenario === 'cats';
const hasLivingRoomMission = !scenario || scenario === 'living-room';
const hasFamily = hasLivingRoomMission || scenario === 'grandma-pa';
const hasNormalLucy = hasFamily;
const jamesPosition = query.get("position") ?? "passage";
const girlsPosition = query.get("position") ?? "reading";
const jamesPressureMode = scenario === "james" && query.get("pressure") === "1";
let jamesEncounter = placeJamesEncounter(jamesScenario(jamesPosition), LEVEL_DATA, placementStore.applied);
let jamesConfig = scenario === "james" ? jamesEncounter : placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, placementStore.applied);
let girlsConfig = buildGirlsConfig(!scenario ? 'houseOpening' : hasNormalLucy ? 'houseCats' : scenario === 'cats' ? 'cats' : girlsPosition);
let activeCatsConfig;
const TUNING_STORAGE_KEY = "kisses-movement-tuning-v3";
const tuning = { woodFriction: 3.35, lornaEnabled: false, jamesToleranceSeconds: 30 };
try {
  const saved = JSON.parse(window.localStorage?.getItem(TUNING_STORAGE_KEY) ?? "null");
  const previousV2 = JSON.parse(window.localStorage?.getItem("kisses-movement-tuning-v2") ?? "null");
  const previous = saved ?? previousV2 ?? JSON.parse(window.localStorage?.getItem("kisses-movement-tuning-v1") ?? "null");
  const savedGrip = saved ?? previousV2;
  if (Number.isFinite(savedGrip?.woodFriction)) tuning.woodFriction = Math.max(0.25, Math.min(6, savedGrip.woodFriction));
  if (typeof previous?.lornaEnabled === "boolean") tuning.lornaEnabled = previous.lornaEnabled;
  if (Number.isFinite(saved?.jamesToleranceSeconds)) {
    tuning.jamesToleranceSeconds = Math.max(5, Math.min(600, saved.jamesToleranceSeconds));
  }
} catch { /* Practice controls still work when browser storage is unavailable. */ }
if (jamesPressureMode || scenario === 'grandma-pa') tuning.lornaEnabled = true;
woodFrictionInput.value = String(tuning.woodFriction);
jamesToleranceSecondsInput.value = String(tuning.jamesToleranceSeconds);
lornaEnabledInput.checked = tuning.lornaEnabled;

function saveTuning() {
  try { window.localStorage?.setItem(TUNING_STORAGE_KEY, JSON.stringify(tuning)); } catch { /* Session-only fallback. */ }
}

const MATERIALS = {
  carpet: "#a9a7a2",
  oak: "#c99f68",
  "herringbone-oak": "#b88a58",
  brick: "#a66d57",
  "dark-brick": "#624750",
  slate: "#65717b",
  "bathroom-tile": "#e6ebee",
};

// Keep roughly one living-room footprint on screen. The camera only moves
// when Broichan leaves its central dead zone, so nearby activity stays legible
// without pinning him rigidly to the centre of the view.
const CAMERA_WORLD_WIDTH = 855;
const CAMERA_WORLD_HEIGHT = 630;
const CAMERA_BASE_EDGE_MARGIN = 92;
const CAMERA_DEAD_ZONE_SCALE = 0.6;
const SWEEP_BACKWARD_SPEED = 100;

const SHAPES = {
  wall: "#ffffff",
  fixture: "#7b8791",
  storage: "#9c8059",
  furniture: "#b7bcc0",
  bed: "#c6d4df",
  dogBed: "#e79aa6",
  chair: "#8792a0",
  counter: "#d2cbc2",
};

function clonePoint(value) {
  return { x: value.x, y: value.y };
}

function makeSolids() {
  const geometry = layers.collisionGeometry;
  const solids = geometry.structuralSolids.map((shape, index) => ({ id: `wall-${index}`, type: "rect", ...shape }));
  for (const id of geometry.closedFixtureIds) {
    const shape = entityCollider(fixturesById.get(id));
    if (shape) solids.push({ id, ...shape });
  }
  for (const item of furniture.filter(entity => entity.collides)) {
    const id = item.id;
    const shape = entityCollider(item);
    if (shape) solids.push({ id, ...shape });
  }
  return solids;
}

let solids = makeSolids();
// Cache only exact navigation-grid samples. Actors remain live obstacles;
// applying furniture clears the cache before any new routes are planned.
const navigationStaticCache = new Map();
const walkableFloorRegions = [
  ...layers.collisionGeometry.walkableRegions,
  ...layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect),
];
activeCatsConfig = buildCatsConfig();

function hasFloorAt(x, y, radius) {
  return walkableFloorRegions.some((region) => (
    x >= region.x + radius && x <= region.x + region.width - radius &&
    y >= region.y + radius && y <= region.y + region.height - radius
  ));
}

function couchAcrobaticsFor(entity) {
  if (!entity?.rect) return null;
  const rect = entity.rect;
  const angle = (entity.rotationDegrees ?? 0) * Math.PI / 180;
  const centre = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const direction = { x: -Math.sin(angle), y: Math.cos(angle) };
  const back = { x: -direction.x, y: -direction.y };
  const clearance = GIRLS_PROTOTYPE.girlRadius + 10;
  return {
    furnitureId: entity.id,
    girlIds: ['julia'],
    chance: 0.28,
    approach: {
      x: centre.x + back.x * (rect.height / 2 + clearance),
      y: centre.y + back.y * (rect.height / 2 + clearance),
    },
    seated: {
      x: centre.x + direction.x * rect.height * 0.08,
      y: centre.y + direction.y * rect.height * 0.08,
    },
    stand: {
      x: centre.x + direction.x * (rect.height / 2 + clearance),
      y: centre.y + direction.y * (rect.height / 2 + clearance),
    },
    direction,
  };
}

function buildGirlsConfig(position) {
  const base = girlsScenario(position);
  const target = (id, label) => ({ id, label, position: clonePoint(activeLevel.qaSpawns[id]) });
  const seatIds = {
    elizabeth: ['reading-chair', 'elizabeth-bunk', 'dining-chair-west-north'],
    julia: ['living-green-loveseat', 'living-red-recliner', 'julia-bunk'],
    lucy: ['lucy-daybed', 'dining-chair-east-south', 'reading-chair'],
  };
  const seats = Object.fromEntries(Object.entries(seatIds).map(([girlId, ids]) => [girlId,
    ids.map(id => furnitureById.get(id)).filter(item => item?.visible !== false && !item.areaOnly)
      .map(item => ({
        furnitureId: item.id,
        point: furnitureLocalPoint(item, { u: 0.5, v: 0.5 }),
        approaches: [
          { u: 0.5, v: 0, offsetY: -GIRLS_PROTOTYPE.girlRadius - 10 },
          { u: 1, v: 0.5, offsetX: GIRLS_PROTOTYPE.girlRadius + 10 },
          { u: 0.5, v: 1, offsetY: GIRLS_PROTOTYPE.girlRadius + 10 },
          { u: 0, v: 0.5, offsetX: -GIRLS_PROTOTYPE.girlRadius - 10 },
        ].map(anchor => furnitureLocalPoint(item, anchor)),
      }))]));
  return {
    ...base,
    roamTargets: [
      target('library', 'the library'),
      target('living', 'the living room'),
      target('kitchen', 'the kitchen'),
      target('service', 'the far end of the house'),
    ],
    couchAcrobatics: couchAcrobaticsFor(furnitureById.get('living-grey-sofa')),
    seats,
  };
}

function buildCatsConfig(restoration = null) {
  const base = hasFamily ? catsScenario('normal')
    : scenario === 'girls' && girlsPosition === 'reading' ? catsScenario('girls')
      : scenario === 'cats' ? catsScenario('cats') : null;
  const catFurnitureById = new Map([...furniture, ...fixedFixtures].map(item => [item.id, item]));
  const overturned = restoration?.jobs.filter(job => !job.restored) ?? [];
  return base ? placeCatsScenario(base, catFurnitureById, {
    preferredFurnitureIds: placementStore.appliedCatFurnitureIds,
    // Keep James's sightline clear while this room needs work. Every chosen
    // perch, including his sofa, returns when the room is righted.
    unavailableFurnitureIds: [...overturned.map(job => job.id), ...(overturned.length ? ['living-grey-sofa'] : [])],
    isAccessClear: point => hasFloorAt(
      point.x,
      point.y,
      Math.min(CAT_PROTOTYPE.radius, layers.collisionGeometry.playerRadius),
    ) && !hitsSolid(point.x, point.y, CAT_PROTOTYPE.radius),
  }) : null;
}

function hitsSolid(x, y, radius, ignoredSolidIds = new Set()) {
  return solids.some((solid) => (
    !ignoredSolidIds.has(solid.id) &&
    circleTouchesSolid(x, y, radius, solid)
  ));
}

function actorId(actor) {
  if (actor === state?.player) return 'player';
  return actor?.id ?? null;
}

function floorActors() {
  const actors = [];
  if (state?.player) actors.push({ ...state.player, id: 'player' });
  if (state?.james && state.james.mode !== 'lounging' && !state.james.onSofaPhone) actors.push(state.james);
  actors.push(...(state?.girls?.girls ?? []).filter(girl =>
    !['seated-on-furniture', 'climbing-onto-seat', 'climbing-off-seat'].includes(girl.mode)));
  actors.push(...floorCats(state?.cats));
  actors.push(...familyActors(state?.family));
  if (state?.lorna) actors.push(state.lorna);
  return actors;
}

function dynamicBlockerAt(actor, point, { ignoreActorIds = [] } = {}) {
  const ignored = new Set([actorId(actor), ...ignoreActorIds].filter(Boolean));
  return floorActors().find(candidate => !ignored.has(candidate.id)
    && Math.hypot(point.x - candidate.x, point.y - candidate.y)
      < (actor.radius ?? 14) + (candidate.radius ?? 14) - 0.001) ?? null;
}

function staticActorStand(actor, point) {
  const radius = actor.radius ?? 14;
  const onGrid = point.x % 3 === 0 && point.y % 3 === 0;
  const key = onGrid ? `${radius}:${point.x}:${point.y}` : null;
  if (key && navigationStaticCache.has(key)) return navigationStaticCache.get(key);
  const clear = hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius))
    && !hitsSolid(point.x, point.y, radius);
  if (key) navigationStaticCache.set(key, clear);
  return clear;
}

function canAutonomousStand(actor, point, { ignoreActorIds = [] } = {}) {
  return staticActorStand(actor, point) && !dynamicBlockerAt(actor, point, { ignoreActorIds });
}

function canAutonomousTraverse(actor, from, to, options = {}) {
  const travel = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(travel / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!canAutonomousStand(actor, {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    }, options)) return false;
  }
  return true;
}

function planActorRoute(actor, target, options = {}) {
  // A search is synchronous, so one snapshot of moving blockers is exact for
  // the whole search. Movement still rechecks the live actors at every step.
  const ignored = new Set([actorId(actor), ...(options.ignoreActorIds ?? [])]);
  const blockers = floorActors().filter(candidate => !ignored.has(candidate.id));
  const walkable = point => staticActorStand(actor, point) && !blockers.some(candidate =>
    Math.hypot(point.x - candidate.x, point.y - candidate.y)
      < (actor.radius ?? 14) + (candidate.radius ?? 14) - 0.001);
  const traversable = (from, to) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      if (!walkable({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })) return false;
    }
    return true;
  };
  if (!target || !walkable(target)) return null;
  if (traversable(actor, target)) return [{ ...target }];
  return findForcedReturnRoute({
    start: actor,
    returnData: {
      safeReturnPoint: target,
      navigation: { bounds: { x: 0, y: 0, width: world.width, height: world.height }, cellSize: 12 },
    },
    isWalkable: walkable,
    canTraverse: traversable,
  });
}

function pointInsideRect(point, shape) {
  if (shape.rotationDegrees) point = localPoint(point, { ...shape, type: 'rotated-rect' });
  return point.x >= shape.x && point.x <= shape.x + shape.width &&
    point.y >= shape.y && point.y <= shape.y + shape.height;
}

function distanceToEntry(point, zone) {
  if (!zone.entryRegion) return Math.hypot(zone.entryPoint.x - point.x, zone.entryPoint.y - point.y);
  if (zone.entryRegion.rotationDegrees) point = localPoint(point, { ...zone.entryRegion, type: 'rotated-rect' });
  const nearestX = Math.max(zone.entryRegion.x, Math.min(point.x, zone.entryRegion.x + zone.entryRegion.width));
  const nearestY = Math.max(zone.entryRegion.y, Math.min(point.y, zone.entryRegion.y + zone.entryRegion.height));
  return Math.hypot(point.x - nearestX, point.y - nearestY);
}

function canStandAt(x, y, radius, { ignoredGirlId = null, ignoredActorIds = [] } = {}) {
  const activeCrawlSpace = state?.player?.crawlSpaceId
    ? concealmentById.get(state.player.crawlSpaceId)
    : null;
  const insideCrawlTunnel = activeCrawlSpace && pointInsideRect({ x, y }, activeCrawlSpace.traversalRect);
  // The entry strip doubles as the one permitted way back out. It remains
  // data-authored, so crawling cannot leak through another side of furniture.
  const insideCrawlEntry = activeCrawlSpace?.entryRegion && pointInsideRect({ x, y }, activeCrawlSpace.entryRegion);
  if (activeCrawlSpace && !insideCrawlTunnel && !insideCrawlEntry) return false;
  const ignoredSolidIds = insideCrawlTunnel || insideCrawlEntry
    ? new Set([activeCrawlSpace.furnitureId])
    : new Set();
  const james = state?.james;
  const ignored = new Set(ignoredActorIds);
  const jamesAtFloorLevel = james && james.mode !== "lounging" && !james.onSofaPhone;
  const blockedByJames = jamesAtFloorLevel && !ignored.has(james.id)
    && Math.hypot(x - james.x, y - james.y) < radius + james.radius;
  const blockedByGirl = state?.girls?.girls.some(girl => girl.id !== ignoredGirlId
    && !ignored.has(girl.id)
    && Math.hypot(x - girl.x, y - girl.y) < radius + girl.radius);
  const blockedByHousehold = [...familyActors(state?.family), ...(state?.lorna ? [state.lorna] : [])]
    .some(actor => !ignored.has(actor.id) && Math.hypot(x - actor.x, y - actor.y) < radius + actor.radius);
  return !blockedByJames && !blockedByGirl && !blockedByHousehold
    && hasFloorAt(x, y, radius) && !hitsSolid(x, y, radius, ignoredSolidIds);
}

function canPlayerTraverse(from, to, radius, ignoredActorId = null) {
  const travel = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(travel / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!canStandAt(
      from.x + (to.x - from.x) * fraction,
      from.y + (to.y - from.y) * fraction,
      radius,
      { ignoredActorIds: ignoredActorId ? [ignoredActorId] : [] },
    )) return false;
  }
  return true;
}

function girlRoutePointClear(girl, x, y) {
  return canAutonomousStand(girl, { x, y });
}

function canGirlTraverseStatic(girl, from, to) {
  const travel = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(travel / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    const x = from.x + (to.x - from.x) * fraction;
    const y = from.y + (to.y - from.y) * fraction;
    if (!girlRoutePointClear(girl, x, y)) return false;
  }
  return true;
}

function planGirlRoute(girl, target, options = {}) {
  return planActorRoute(girl, target, options);
}

function planCatRoute(cat, target, options = {}) {
  if (target.kind === 'furniture-return' && jamesReservesSofa(target.furnitureId)) return null;
  return planActorRoute(cat, target, options);
}

function jamesReservesSofa(id) {
  const james = state?.james;
  return Boolean(james && (james.sofaRest?.sofaId ?? james.opening?.sofaId) === id
    && (james.onSofaPhone || (james.sofaRest && james.recruited && furnitureRemaining() === 0)));
}

function jamesSofaAvailable(id) {
  return !state.girls?.girls.some(girl => (girl.seat?.furnitureId === id)
    || (state.girls.config.couchAcrobatics?.furnitureId === id && girl.acrobatics))
    && !state.cats?.cats.some(cat => cat.surface === 'furniture'
      && activeCatFurnitureSpot(cat)?.furnitureId === id);
}

function playerControlLocked() {
  return isPlayerControlLocked(state.player) || Boolean(state.girls?.cuddledBy)
    || girlsRestrainingPlayer(state.girls) || (state.family?.attackRemaining ?? 0) > 0;
}

function scenarioConfig() {
  const pressure = activeLevel.pressure;
  if (hasFamily) {
    const familyConfig = familyScenario(scenario === 'grandma-pa' ? 'qa' : scenario === 'living-room' ? 'living-room' : 'normal', activeLevel);
    return { time: pressure.pressureHorizonSeconds, threshold: 30,
      fullLoadSeconds: familyConfig.fullLoadSeconds,
      label: hasLivingRoomMission ? 'The cats drove out the fox-demon. Help put the living room right.' : familyConfig.instruction };
  }
  if (scenario === "james") {
    const practiceItemCount = createJamesScenarioItems(jamesEncounter).length;
    return { time: pressure.pressureHorizonSeconds,
      threshold: Math.max(pressure.tolerancePressureThreshold, practiceItemCount + 1),
      fullLoadSeconds: tuning.jamesToleranceSeconds,
      label: `${jamesPressureMode ? "TIME PRESSURE · " : ""}${jamesEncounter.instruction}` };
  }
  if (scenario === "character") {
    return { time: pressure.pressureHorizonSeconds, threshold: pressure.tolerancePressureThreshold,
      label: "Broichan: B bum-tache · T tail sweep. Move to interrupt a pose." };
  }
  if (scenario === 'girls') {
    return { time: pressure.pressureHorizonSeconds, threshold: Math.max(30, pressure.tolerancePressureThreshold),
      label: girlsConfig.instruction };
  }
  if (scenario === 'cats') {
    return { time: pressure.pressureHorizonSeconds, threshold: Math.max(30, pressure.tolerancePressureThreshold),
      label: activeCatsConfig.instruction };
  }
  if (scenario === "impact") {
    return { time: 90, threshold: pressure.tolerancePressureThreshold, label: "Impact QA scenario." };
  }
  if (scenario === "tolerance") {
    return { time: 90, threshold: 4.12, label: "Tolerance QA scenario: Lorna's pressure threshold is deliberately tight." };
  }
  if (scenario === "completion") {
    return { time: 90, threshold: pressure.tolerancePressureThreshold, label: "Completion QA scenario: only the hidden shoe remains." };
  }
  if (scenario === "restricted") {
    return { time: 180, threshold: pressure.tolerancePressureThreshold, label: "Restricted-wing QA scenario: Broichan starts unseen in the lower bedroom corridor." };
  }
  if (scenario === "hide") {
    return { time: 180, threshold: pressure.tolerancePressureThreshold, label: "Hide QA scenario: Broichan starts beside Lucy's bed before Lorna enters the corridor." };
  }
  if (scenario === "hide-carry") {
    return { time: 180, threshold: pressure.tolerancePressureThreshold, label: "Hide-with-item QA scenario: Broichan starts beside Lucy's bed with the loose shoe in his mouth." };
  }
  if (scenario === "carry") {
    return { time: 90, threshold: pressure.tolerancePressureThreshold, label: "Carry QA scenario: Broichan starts with the loose shoe in his mouth." };
  }
  return { time: pressure.pressureHorizonSeconds, threshold: pressure.tolerancePressureThreshold, label: activeLevel.qaSpawns[scenario] ? "House layout review." : "Starting at Broichan’s Bed." };
}

function nearbyClearPoint(preferred, isClear) {
  if (isClear(preferred)) return { x: preferred.x, y: preferred.y };
  for (let radius = 8; radius <= 128; radius += 8) {
    for (let index = 0; index < 24; index += 1) {
      const angle = index * Math.PI / 12;
      const point = { x: preferred.x + Math.cos(angle) * radius, y: preferred.y + Math.sin(angle) * radius };
      if (isClear(point)) return point;
    }
  }
  return null;
}

function newState() {
  // Runtime battle damage is rebuilt from the accepted applied homes on restart.
  furniture = furnitureWithPlayabilityOverrides(layers.furniture);
  furnitureById = new Map(furniture.map(item => [item.id, item]));
  solids = makeSolids();
  navigationStaticCache.clear();
  const config = scenarioConfig();
  const familyConfig = hasFamily ? familyScenario(scenario === 'grandma-pa' ? 'qa' : scenario === 'living-room' ? 'living-room' : 'normal', activeLevel) : null;
  const family = familyConfig ? createFamily(familyConfig) : null;
  const girls = hasFocusedGirlsObjectives || hasNormalLucy ? createGirlsEncounter(girlsConfig) : null;
  if (girls && (scenario === 'grandma-pa' || scenario === 'living-room')) girls.random = seededCatRandom(9347);
  const impactQa = scenario === "impact";
  const restrictedQa = scenario === "restricted";
  const hideQa = scenario === "hide";
  const hideCarryQa = scenario === "hide-carry";
  const carryQa = scenario === "carry";
  const playerSpawn = clonePoint(scenario === 'living-room' ? jamesConfig.playerSpawn : scenario === 'grandma-pa' ? familyConfig.playerSpawn : scenario === "james" ? jamesEncounter.playerSpawn
    : hasFocusedGirlsObjectives ? girlsConfig.playerSpawn
    : impactQa ? activeLevel.qaSpawns.impact
      : restrictedQa ? activeLevel.qaSpawns.restricted
        : hideQa || hideCarryQa ? activeLevel.qaSpawns.hide
          : activeLevel.qaSpawns[scenario] ?? activeLevel.startingLocation.spawn);
  const looseItems = scenario === "james" ? createJamesScenarioItems(jamesEncounter)
    : hasFocusedGirlsObjectives ? [] : layers.looseObjects.map((item) => ({
    ...item,
    position: clonePoint(item.position),
    state: item.initialState ?? "loose",
    ownerId: null,
  }));
  if (familyConfig) {
    if (scenario === 'grandma-pa') looseItems.push(...createFamilyScenarioItems(familyConfig));
    // Only encounter state moves these props; accepted source data stays intact.
    else prepareFamilyItems(looseItems, familyConfig);
    looseItems.push(...createHouseholdClutter(familyConfig));
  }
  if (scenario === "completion") {
    for (const item of looseItems.filter((candidate) => candidate.id !== "loose-shoe")) {
      const destination = layers.storageDestinations.find((candidate) => candidate.id === item.correctStorageId);
      item.state = "stored";
      item.position = clonePoint(destination.position);
    }
  }
  if (impactQa || carryQa || hideCarryQa) {
    looseItems.find((item) => item.id === "loose-shoe").state = "carried";
    looseItems.find((item) => item.id === "loose-shoe").ownerId = "player";
  }
  const furnitureRestoration = hasLivingRoomMission ? createLivingRoomFurniture({
    furniture, solids,
    openingSofa: !scenario,
    openingCrawlZone: !scenario ? layers.concealmentZones.find(zone =>
      zone.furnitureId === 'living-grey-sofa')?.traversalRect : null,
    isFloorClear: (x, y, radius) => hasFloorAt(x, y, radius),
    protectedPoints: [
      { ...playerSpawn, radius: layers.collisionGeometry.playerRadius },
      { ...jamesConfig.standPoint, radius: 18 },
      ...(girls?.girls ?? []),
      ...looseItems.filter(item => item.state === 'loose').map(item => ({ ...item.position, radius: item.radius })),
    ],
  }) : null;
  if (furnitureRestoration) {
    furniture = furnitureRestoration.runtimeFurniture;
    furnitureById = new Map(furniture.map(item => [item.id, item]));
    solids = makeSolids();
  }
  activeCatsConfig = buildCatsConfig(furnitureRestoration);
  const furnitureCount = furnitureRestoration?.jobs.length ?? 0;
  const catObjectiveCount = scenario === 'cats'
    ? (activeCatsConfig?.requiredCatIds?.length ?? activeCatsConfig?.cats?.length ?? 0) : 0;
  const originalItemCount = girls
    && hasFocusedGirlsObjectives
    ? (scenario === 'cats' ? catObjectiveCount : girls.lego.length + roomItemsRemaining(girls))
    : looseItems.filter((item) => item.required).length + legoRemaining(girls) + roomItemsRemaining(girls);
  const remainingItemCount = girls && hasFocusedGirlsObjectives
    ? (scenario === 'cats' ? catObjectiveCount : legoRemaining(girls) + roomItemsRemaining(girls))
    : looseItems.filter((item) => item.required && item.state !== "stored").length + legoRemaining(girls) + roomItemsRemaining(girls);
  const initialTolerance = toleranceForState({
    remainingItems: remainingItemCount + (family ? 1 : 0) + furnitureCount,
    originalItems: originalItemCount + (family ? 1 : 0) + furnitureCount,
    originalTime: config.time,
    failureThreshold: config.threshold,
    fullLoadSeconds: config.fullLoadSeconds,
  });
  const player = {
    id: 'player',
    ...playerSpawn,
    radius: layers.collisionGeometry.playerRadius,
    facing: scenario === 'living-room' ? { ...jamesConfig.playerFacing } : scenario === 'grandma-pa' ? { ...familyConfig.playerFacing } : scenario === "james" ? { ...jamesEncounter.playerFacing }
      : hasFocusedGirlsObjectives ? { ...girlsConfig.playerFacing } : impactQa ? { x: 1, y: 0 } : { x: 0, y: -1 },
    velocity: impactQa ? { x: 330, y: 0 } : { x: 0, y: 0 },
    massKg: PLAYER_MASS_KG,
    carryingId: impactQa || carryQa || hideCarryQa ? "loose-shoe" : null,
    wasSprinting: impactQa,
    sprinting: false,
    crawlSpaceId: null,
    impactRecovery: 0,
    impactBounceRemaining: 0,
    forcedReturn: null,
    action: null,
    tapStep: null,
    tapQueue: [],
    stepPhase: null,
    stepSide: 1,
    locomotion: { state:"sit", phase:0, sit:1, crouch:0, run:0, moving:false },
    catGlance: null,
  };
  const livingRoom = layers.architecture.floorZones.find(zone => zone.id === 'living-room').rect;
  const sofa = furnitureById.get('living-grey-sofa');
  const openingSofaJob = furnitureRestoration?.openingSofaJob;
  let openingPropsClear = true;
  if (openingSofaJob) {
    // An applied sofa move can put a loose opening prop under its footprint.
    // Keep the actual item and objective, but place it on nearby clear floor
    // before the non-interactive sofa repair so James cannot stall forever.
    const sofaSolid = entityCollider(sofa);
    const crawlEntry = layers.concealmentZones.find(zone => zone.furnitureId === sofa.id)?.entryPoint;
    const moved = [];
    for (const item of looseItems.filter(candidate => ['loose', 'revealed'].includes(candidate.state)
      && circleTouchesSolid(candidate.position.x, candidate.position.y, candidate.radius ?? 8, sofaSolid))) {
      const radius = item.radius ?? 8;
      const target = nearbyClearPoint(item.position, point =>
        point.x >= livingRoom.x + radius && point.x <= livingRoom.x + livingRoom.width - radius
        && point.y >= livingRoom.y + radius && point.y <= livingRoom.y + livingRoom.height - radius
        && hasFloorAt(point.x, point.y, radius) && !hitsSolid(point.x, point.y, radius)
        && (!crawlEntry || Math.hypot(point.x - crawlEntry.x, point.y - crawlEntry.y) >= radius + 45)
        && looseItems.every(other => other === item || !['loose', 'revealed'].includes(other.state)
          || Math.hypot(point.x - other.position.x, point.y - other.position.y) >= radius + (other.radius ?? 8))
        && [player, ...(girls?.girls ?? [])].every(actor =>
          Math.hypot(point.x - actor.x, point.y - actor.y) >= radius + actor.radius));
      if (!target) { openingPropsClear = false; break; }
      moved.push({ item, position: item.position });
      item.position = target;
    }
    if (!openingPropsClear) for (const { item, position } of moved) item.position = position;
  }
  const openingY = sofa?.rect ? sofa.rect.y - 40 : livingRoom.y + 45;
  const openingClear = point => hasFloorAt(point.x, point.y, JAMES_RECRUITMENT.radius)
    && !hitsSolid(point.x, point.y, JAMES_RECRUITMENT.radius)
    && [player, ...(girls?.girls ?? [])].every(actor =>
      Math.hypot(point.x - actor.x, point.y - actor.y) >= JAMES_RECRUITMENT.radius + actor.radius)
    && looseItems.every(item => !['loose', 'revealed'].includes(item.state)
      || Math.hypot(point.x - item.position.x, point.y - item.position.y)
        >= JAMES_RECRUITMENT.radius + (item.radius ?? 8));
  const openingSpawn = openingSofaJob?.position ? nearbyClearPoint({
    x: livingRoom.x + livingRoom.width + 18, y: openingY,
  }, openingClear) : null;
  const openingEntry = openingSpawn ? nearbyClearPoint({
    x: livingRoom.x + livingRoom.width - 52, y: openingY,
  }, openingClear) : null;
  const playOpening = Boolean(openingPropsClear && openingSofaJob?.position && openingSpawn && openingEntry);
  const sofaRest = hasLivingRoomMission && sofa ? {
    sofaId: sofa.id, seatPoint: furnitureLocalPoint(sofa, { u: 0.5, v: 0.5 }),
    seatFacing: { x: -Math.sin((sofa.rotationDegrees ?? 0) * Math.PI / 180),
      y: Math.cos((sofa.rotationDegrees ?? 0) * Math.PI / 180) },
    exitCandidates: [
      ...[0.5, 0.3, 0.7].map(u => furnitureLocalPoint(sofa, { u, v: 1, offsetY: JAMES_RECRUITMENT.radius + 7 })),
      ...[{ u: 1, v: 0.5, offsetX: JAMES_RECRUITMENT.radius + 7 },
        { u: 0, v: 0.5, offsetX: -JAMES_RECRUITMENT.radius - 7 },
        { u: 0.5, v: 0, offsetY: -JAMES_RECRUITMENT.radius - 7 }].map(point => furnitureLocalPoint(sofa, point)),
    ],
  } : null;
  if (openingSofaJob && !playOpening) openingSofaJob.restored = true;
  const james = hasFamily || scenario === "james" ? createJames({ ...jamesConfig,
    ...(hasLivingRoomMission ? { distractionChance: 0.12, distractionAfterFurniture: 3, distractionLimit: 1 } : {}),
    sofaRest,
    ...(playOpening ? { spawn: openingSpawn, startLying: false, opening: {
      entryPoint: openingEntry,
      messFocus: { x: livingRoom.x + livingRoom.width * 0.48, y: livingRoom.y + livingRoom.height * 0.58 },
      exitCandidates: [0.5, 0.3, 0.7].map(u => furnitureLocalPoint(sofa,
        { u, v: 1, offsetY: JAMES_RECRUITMENT.radius + 7 })).concat(openingSofaJob.alternatePositions),
    } } : {}),
    furniturePhoneAfter: scenario === 'living-room' ? 1 : undefined,
    furnitureFallbackRadius: hasLivingRoomMission ? 250 : undefined,
    preferredItemIds: scenario === "james" ? ["james-atlas", "james-paperback"] : undefined,
    random: (scenario === 'grandma-pa' || scenario === 'living-room') ? seededCatRandom(2543) : Math.random,
    positionRandom: (scenario === 'grandma-pa' || scenario === 'living-room') ? seededCatRandom(5231) : Math.random }) : null;
  const lorna = hasFamily ? createLornaHousehold({ fixedFixtures }) : null;
  if (lorna) {
    const occupied = [player, ...(girls?.girls ?? []), ...(james?.mode === 'lounging' ? [] : [james].filter(Boolean))];
    const clear = point => hasFloorAt(point.x, point.y, 12) && !hitsSolid(point.x, point.y, lorna.radius)
      && occupied.every(actor => Math.hypot(point.x - actor.x, point.y - actor.y) >= lorna.radius + actor.radius);
    const spawn = nearbyClearPoint(lorna, clear);
    if (!spawn) throw new Error('No clear kitchen position for Lorna.');
    Object.assign(lorna, spawn);
  }
  const cats = activeCatsConfig ? createCatSystem(activeCatsConfig,
    (scenario === 'grandma-pa' || scenario === 'living-room') ? { random: seededCatRandom(6819) } : {}) : null;
  ensureCollisionSafeCatSpawns(cats, {
    isClear: (cat, point, placed) => {
      const fixedActors = [player, ...(lorna ? [lorna] : []), ...(girls?.girls ?? []),
        ...(james && !['lounging', 'getting-up'].includes(james.mode) ? [james] : []), ...placed];
      return hasFloorAt(point.x, point.y, cat.radius) && !hitsSolid(point.x, point.y, cat.radius)
        && fixedActors.every(actor => Math.hypot(point.x - actor.x, point.y - actor.y)
          >= cat.radius + (actor.radius ?? 14));
    },
  });
  const livingRoomMission = furnitureRestoration ? createLivingRoomMission({
    items: looseItems, room: layers.architecture.floorZones.find(zone => zone.id === 'living-room').rect,
    rug: familyConfig.rug,
  }) : null;
  updateLivingRoomMission(livingRoomMission, 0, { james, player, jobs: furnitureRestoration?.jobs ?? [], items: looseItems });
  const openingCamera = playOpening ? {
    x: livingRoom.x + livingRoom.width * 0.55, y: livingRoom.y + livingRoom.height * 0.48,
  } : null;
  return {
    player,
    furnitureRestoration,
    livingRoomMission,
    householdSequence: !scenario ? createHouseholdSequence() : null,
    cameraCue: null,
    camera: clonePoint(openingCamera ?? playerSpawn),
    cameraStart: clonePoint(openingCamera ?? playerSpawn),
    cameraZoom: 1,
    looseItems,
    james,
    openingCamera,
    girls,
    cats,
    family,
    lorna,
    watcherStates: Object.fromEntries(watchers.map((watcher) => [watcher.id, initialWatcherState(watcher)])),
    timeLeft: config.time,
    originalTime: config.time,
    originalItemCount,
    toleranceThreshold: config.threshold,
    toleranceFullLoadSeconds: initialTolerance.fullLoadSeconds,
    toleranceDrainRate: initialTolerance.drainRate,
    tolerance: initialTolerance.tolerance,
    status: playOpening ? 'opening' : "playing",
    message: playOpening ? 'A moment before Broichan begins…' : config.label,
    lastRejectedDestinationId: null,
    pickupBlockedId: null,
    sniffPulse: 0,
    debugTimerFrozen: scenario === 'living-room' || scenario === "character" || scenario === 'girls' || scenario === 'cats'
      || (scenario === "james" && !jamesPressureMode),
    animationTime: 0,
    lastTimestamp: null,
  };
}

let state = newState();
const heldKeys = new Set();
const movementPresses = new Map();
function clearMovementKeys() {
  heldKeys.clear();
  movementPresses.clear();
}

function requiredItems() {
  return state.looseItems.filter((item) => item.required);
}

function completedItems() {
  return requiredItems().filter((item) => item.state === "stored");
}

function girlsRemainingItems() {
  return legoRemaining(state.girls) + roomItemsRemaining(state.girls)
    + requiredItems().length - completedItems().length;
}

function catsRemainingForLucy() {
  const required = new Set(state.cats?.requiredCatIds ?? []);
  const handled = new Set(state.cats?.handledCatIds ?? []);
  return [...required].filter(id => !handled.has(id)).length;
}

function remainingObjectives() {
  if (scenario === 'cats') return catsRemainingForLucy();
  if (scenario === 'girls') return girlsRemainingItems();
  return requiredItems().length - completedItems().length + legoRemaining(state.girls) + roomItemsRemaining(state.girls)
    + (state.family && state.family.hoover.mode !== 'finished' ? 1 : 0) + furnitureRemaining();
}

function furnitureRemaining() {
  return state.furnitureRestoration?.jobs.filter(job => !job.restored).length ?? 0;
}

function restoreMissionFurniture(job, james) {
  if (!state.furnitureRestoration || !restoreLivingRoomFurniture(state.furnitureRestoration, job, {
    actors: floorActors(), items: state.looseItems, solids,
    isFloorClear: (x, y, radius) => hasFloorAt(x, y, radius),
  })) return false;
  furniture = state.furnitureRestoration.runtimeFurniture;
  furnitureById = new Map(furniture.map(item => [item.id, item]));
  solids = makeSolids();
  navigationStaticCache.clear();
  // Restored pieces return to the same shared cat preference pool. Append
  // newly available spots so a cat already travelling keeps its spot index.
  activeCatsConfig = buildCatsConfig(state.furnitureRestoration);
  for (const cat of state.cats?.cats ?? []) {
    const configured = activeCatsConfig.cats.find(candidate => candidate.id === cat.id);
    const known = new Set(cat.furnitureRestSpots.map(spot => spot.id));
    for (const spot of configured?.furnitureRestSpots ?? []) {
      if (!known.has(spot.id)) cat.furnitureRestSpots.push(spot);
    }
  }
  return true;
}

function updateMission(dt) {
  const mission = state.livingRoomMission;
  const wasComplete = mission?.complete;
  updateLivingRoomMission(mission, dt, {
    james: state.james, player: state.player,
    jobs: state.furnitureRestoration?.jobs ?? [], items: state.looseItems,
  });
  if (mission?.complete && !wasComplete) setMessage('Living room put right! Furniture restored and the loose clutter put away.');
  if (state.householdSequence && mission?.complete) requestGirlsLego(state.girls);
  const cue = updateHouseholdSequence(state.householdSequence, {
    livingRoom: mission, legoRemaining: legoRemaining(state.girls),
    libraryReady: ['tipping', 'out'].includes(state.girls?.legoStage),
  });
  if (cue === 'library') {
    state.cameraCue = { elapsed: 0, from: clonePoint(state.camera),
      target: clonePoint(state.girls.config.playCircle.centre) };
    state.status = 'mission-cue';
    clearMovementKeys();
    cancelTapSteps();
    state.player.action = null;
    state.player.velocity = { x: 0, y: 0 };
    choir.stop();
    broichanCall.stop();
    setMessage(HOUSEHOLD_SEQUENCE.libraryPrompt);
  }
}

function requestMissionHint() {
  if (state.householdSequence?.phase === 'library') {
    state.householdSequence.hintLevel = Math.min(2, state.householdSequence.hintLevel + 1);
  } else requestLivingRoomHint(state.livingRoomMission);
  updateMission(0);
  updateHud();
  canvas.focus?.({ preventScroll: true });
}

function setMessage(message) {
  state.message = message;
  statusText.textContent = message;
}

function addGirlMess(girl, serial) {
  const messByGirl = {
    elizabeth: { label: 'book', type: 'book', storageId: 'library-bookcase-storage' },
    julia: { label: 'mug', type: 'mug', storageId: 'kitchen-island-storage' },
    lucy: { label: 'shoe', type: 'shoe', storageId: 'boot-lobby-shoe-shelf-storage' },
  };
  const mess = messByGirl[girl.id] ?? messByGirl.elizabeth;
  const direction = girl.facing ?? { x: 1, y: 0 };
  const side = { x: -direction.y, y: direction.x };
  const distance = girl.radius + 15;
  const candidates = [
    { x: girl.x - direction.x * distance, y: girl.y - direction.y * distance },
    { x: girl.x + side.x * distance, y: girl.y + side.y * distance },
    { x: girl.x - side.x * distance, y: girl.y - side.y * distance },
    { x: girl.x, y: girl.y },
  ];
  const position = candidates.find(point => hasFloorAt(point.x, point.y, 11) && !hitsSolid(point.x, point.y, 11))
    ?? { x: girl.x, y: girl.y };
  const item = {
    id: `girls-dropped-${mess.type}-${serial}`,
    label: `${girl.label}’s dropped ${mess.label}`,
    type: mess.type,
    color: girl.colour,
    correctStorageId: mess.storageId,
    radius: 11,
    required: true,
    state: 'loose',
    ownerId: null,
    position,
  };
  state.looseItems.push(item);
  state.originalItemCount += 1;
  // New mess expands the shared workload, including the rug work unit. Keep
  // the legacy threshold valid; the already-fixed drain horizon never resets.
  state.toleranceThreshold = Math.max(state.toleranceThreshold,
    state.originalItemCount + (state.family ? 1 : 0) + (state.furnitureRestoration?.jobs.length ?? 0) + 1);
  setMessage(`${girl.label} has dropped a ${mess.label} while wandering around.`);
}

function setFurnitureEditing(active) {
  editingFurniture = active;
  choir.stop();
  broichanCall.stop();
  clearMovementKeys();
  if (active) { cancelTapSteps(); setControlsOpen(false); }
}

function ensurePlaytestSpawn() {
  if (!Object.keys(placementStore.applied).length || canStandAt(state.player.x, state.player.y, state.player.radius)) return;
  const origin = clonePoint(state.player);
  // Furniture stays exactly where placed. Only a blocked player start is repaired.
  for (let distance = 8; distance < Math.hypot(world.width, world.height); distance += 8) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 32) {
      const point = { x: origin.x + Math.cos(angle) * distance, y: origin.y + Math.sin(angle) * distance };
      if (canStandAt(point.x, point.y, state.player.radius)) {
        Object.assign(state.player, point); state.camera = clonePoint(point); state.cameraStart = clonePoint(point);
        state.message = 'Playtest started beside the blocked starting point.';
        return;
      }
    }
  }
}

function applyFurnitureLayout(placements) {
  activeLevel = applyFurniturePlacements(LEVEL_DATA, placements);
  layers = activeLevel.layers;
  furniture = furnitureWithPlayabilityOverrides(layers.furniture);
  fixedFixtures = furnitureWithPlayabilityOverrides(layers.fixedFixtures);
  furnitureById = new Map(furniture.map(item => [item.id, item]));
  fixturesById = new Map(fixedFixtures.map(item => [item.id, item]));
  concealmentById = new Map(layers.concealmentZones.map(zone => [zone.id, zone]));
  solids = makeSolids();
  navigationStaticCache.clear();
  jamesEncounter = placeJamesEncounter(jamesScenario(jamesPosition), LEVEL_DATA, placements);
  jamesConfig = scenario === 'james' ? jamesEncounter : placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, placements);
  girlsConfig = buildGirlsConfig(!scenario ? 'houseOpening' : hasNormalLucy ? 'houseCats' : scenario === 'cats' ? 'cats' : girlsPosition);
  activeCatsConfig = buildCatsConfig();
  resetGame();
}

function resetGame() {
  choir.stop();
  broichanCall.stop();
  clearMovementKeys();
  state = newState();
  ensurePlaytestSpawn();
  setMessage(state.message);
  updateHud();
}

function contactNormalAt(x, y, radius, movement) {
  const contacts = [];
  if (state.james && Math.hypot(x - state.james.x, y - state.james.y) < radius + state.james.radius) {
    const normal = contactNormal(x, y, { type: "circle", x: state.james.x, y: state.james.y, radius: state.james.radius });
    if (normal) contacts.push(normal);
  }
  for (const girl of state.girls?.girls ?? []) {
    if (Math.hypot(x - girl.x, y - girl.y) >= radius + girl.radius) continue;
    const normal = contactNormal(x, y, { type: 'circle', x: girl.x, y: girl.y, radius: girl.radius });
    if (normal) contacts.push(normal);
  }
  for (const cat of [...familyActors(state.family), ...(state.lorna ? [state.lorna] : [])]) {
    if (Math.hypot(x - cat.x, y - cat.y) >= radius + cat.radius) continue;
    const normal = contactNormal(x, y, { type: 'circle', x: cat.x, y: cat.y, radius: cat.radius });
    if (normal) contacts.push(normal);
  }
  for (const solid of solids) {
    if (!circleTouchesSolid(x, y, radius, solid)) continue;
    const normal = contactNormal(x, y, solid);
    if (normal) contacts.push(normal);
  }

  if (contacts.length === 0) {
    const movementLength = Math.hypot(movement.x, movement.y) || 1;
    return { x: -movement.x / movementLength, y: -movement.y / movementLength };
  }
  const sum = contacts.reduce((total, contact) => ({ x: total.x + contact.x, y: total.y + contact.y }), { x: 0, y: 0 });
  const sumLength = Math.hypot(sum.x, sum.y);
  if (sumLength <= 0.001) {
    const movementLength = Math.hypot(movement.x, movement.y) || 1;
    return { x: -movement.x / movementLength, y: -movement.y / movementLength };
  }
  return { x: sum.x / sumLength, y: sum.y / sumLength };
}

function movePlayer(dx, dy) {
  const { player } = state;
  let movedX = dx === 0;
  let movedY = dy === 0;
  const collisionNormals = [];
  if (dx !== 0) {
    if (canStandAt(player.x + dx, player.y, player.radius)) {
      player.x += dx;
      movedX = true;
    } else {
      collisionNormals.push(contactNormalAt(player.x + dx, player.y, player.radius, { x: dx, y: 0 }));
    }
  }
  if (dy !== 0) {
    if (canStandAt(player.x, player.y + dy, player.radius)) {
      player.y += dy;
      movedY = true;
    } else {
      collisionNormals.push(contactNormalAt(player.x, player.y + dy, player.radius, { x: 0, y: dy }));
    }
  }
  return { movedX, movedY, collisionNormals };
}

function beginMovementPress(key) {
  if (heldKeys.has(key)) return;
  const singleDirection = !["w", "a", "s", "d"].some((other) => heldKeys.has(other));
  cancelTapSteps();
  movementPresses.set(key, {
    startedAt: performance.now() / 1000,
    travelled: 0,
    eligible: singleDirection && !heldKeys.has("shift") && !state.player.action?.held && state.status === "playing"
      && controlsPanel.hidden && !playerControlLocked(),
  });
  heldKeys.add(key);
}

function endMovementPress(key, allowTap = true) {
  const press = movementPresses.get(key);
  movementPresses.delete(key);
  heldKeys.delete(key);
  const stillWalking = ["w", "a", "s", "d"].some((other) => heldKeys.has(other));
  if (!heldKeys.has("shift") && !stillWalking) {
    const distance = allowTap && !state.player.wasSprinting ? releasedTapDistance(press, performance.now() / 1000) : 0;
    if (distance > 0) nudgePlayer(key, distance);
    if (!state.player.wasSprinting) state.player.velocity = { x: 0, y: 0 };
  }
}

function nudgePlayer(key, distance) {
  if (state.status !== "playing" || !controlsPanel.hidden || playerControlLocked()) return;
  if (state.player.action?.kind !== "sniff" && !state.player.action?.held) cancelCharacterAction();
  const direction = {
    w: { x: 0, y: -1 },
    a: { x: -1, y: 0 },
    s: { x: 0, y: 1 },
    d: { x: 1, y: 0 },
  }[key];
  state.player.tapQueue.push({ direction, distance });
  state.player.wasSprinting = false;
}

function cancelTapSteps() {
  state.player.tapStep = null;
  state.player.tapQueue = [];
  state.player.stepPhase = null;
  for (const press of movementPresses.values()) press.eligible = false;
}

function updateTapStep(dt) {
  const player = state.player;
  if (!player.tapStep && player.tapQueue.length > 0) {
    const request = player.tapQueue.shift();
    const duration = player.crawlSpaceId
      ? Math.max(TAP_STEP_SECONDS, request.distance * 1.5 / crawlSpeedAtDepth(activeCrawlContext().depth))
      : TAP_STEP_SECONDS;
    player.tapStep = beginTapStep(request.direction, duration, request.distance);
    player.stepSide *= -1;
    player.facing = { ...player.tapStep.direction };
    player.velocity = { x: 0, y: 0 };
  }
  if (!player.tapStep) {
    player.stepPhase = null;
    return false;
  }
  const direction = player.tapStep.direction;
  const next = advanceTapStep(player.tapStep, dt);
  const before = { x: player.x, y: player.y };
  const nervousPace = nervousCatNearPlayer(state.cats, player)?.pace ?? 1;
  movePlayer(direction.x * next.distance * nervousPace, direction.y * next.distance * nervousPace);
  player.stepPhase = next.phase;
  player.tapStep = next.step;
  player.velocity = dt > 0 ? { x: (player.x - before.x) / dt, y: (player.y - before.y) / dt } : { x: 0, y: 0 };
  updateCrawlState();
  return true;
}

function updatePlayer(dt) {
  state.player.sprinting = false;
  if ((state.family?.attackRemaining ?? 0) > 0) {
    state.player.action = null;
    state.player.velocity = { x: 0, y: 0 };
    cancelTapSteps();
    return;
  }
  if (state.player.forcedReturn || state.player.impactRecovery > 0) cancelTapSteps();
  if (!canPerformAction(state.player) && state.player.action) {
    state.player.action = null;
    choir.stop();
  }
  const moving = !girlsRestrainingPlayer(state.girls) && ["w", "a", "s", "d"].some((key) => heldKeys.has(key));
  const heldSweep = state.player.action?.kind === "sweep" && state.player.action.held
    && state.player.action.release === null;
  if (moving && state.player.action?.kind !== "sniff" && !heldSweep) cancelCharacterAction();
  // Sniffing overlays walking. A running dog first brakes using the usual
  // floor physics; the head animation's clock starts at walking speed.
  const waitingToSniff = state.player.action?.kind === "sniff"
    && state.player.action.release === null
    && Math.hypot(state.player.velocity.x, state.player.velocity.y) > WALK_SPEED + 0.001;
  const previousAction = state.player.action;
  const actionStep = advanceAction(previousAction, waitingToSniff ? 0 : dt);
  state.player.action = actionStep.action;
  const fartTriggered = previousAction?.kind === 'fart' && previousAction.release === null
    && previousAction.elapsed < FART_EMIT_TIME
    && previousAction.elapsed + (waitingToSniff ? 0 : dt) >= FART_EMIT_TIME;
  if (fartTriggered && girlsFartAvailable(state.girls)) {
    const anchors = broichanAnchors(state.player, actionPose(state.player.action), state.animationTime);
    emitFart(state.girls, {
      origin: anchors.bum,
      direction: anchors.bumDirection,
      solids,
      cats: state.cats,
      onMessage: setMessage,
    });
  }
  if (actionStep.reveal) {
    const sounded = choir.play(BUMTACHE_DISPLAY_DURATION);
    const anchors = broichanAnchors(state.player, actionPose(state.player.action), state.animationTime);
    const reaction = state.james && reactJamesToReveal(state.james, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
      furnitureJobs: state.furnitureRestoration?.jobs,
      recruitmentBlocked: jamesRecruitmentBlock(state.livingRoomMission, state.looseItems),
    });
    const paReaction = state.family && reactPaToReveal(state.family, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
    });
    const grandmaReaction = state.family && reactGrandmaToReveal(state.family, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
    });
    setMessage(paReaction || grandmaReaction || reaction || (state.james
      ? ["lounging", "getting-up", "obstruct", "pondering", "distracted"].includes(state.james.mode)
        ? "Face James in clear view, a few steps away. He needs to see the light."
        : "James is already helping."
      : sounded ? "Aaaah! The magnificent bum-tache." : "The magnificent bum-tache!"));
  }
  if (state.player.action && state.player.action.kind !== "sniff" && state.player.action.release === null && !heldSweep) return;
  if (state.player.forcedReturn) {
    updateForcedReturn(dt);
    return;
  }
  if (state.player.impactRecovery > 0) {
    state.player.impactRecovery = Math.max(0, state.player.impactRecovery - dt);
    if (state.player.impactBounceRemaining > 0) {
      const bounceDt = Math.min(dt, state.player.impactBounceRemaining);
      state.player.impactBounceRemaining = Math.max(0, state.player.impactBounceRemaining - dt);
      const movement = movePlayer(state.player.velocity.x * bounceDt, state.player.velocity.y * bounceDt);
      if (!movement.movedX) state.player.velocity.x = 0;
      if (!movement.movedY) state.player.velocity.y = 0;
      const damping = Math.max(0, 1 - bounceDt * 7);
      state.player.velocity.x *= damping;
      state.player.velocity.y *= damping;
    } else {
      state.player.velocity = { x: 0, y: 0 };
    }
    if (state.player.impactRecovery === 0) setMessage("Broichan is back on his paws.");
    return;
  }
  if (state.girls?.cuddledBy || girlsRestrainingPlayer(state.girls)) {
    cancelTapSteps();
    if (state.girls?.cuddledBy) clearMovementKeys();
    state.player.velocity = { x: 0, y: 0 };
    return;
  }

  if (moving || heldKeys.has("shift")) {
    state.player.tapStep = null;
    state.player.tapQueue = [];
    state.player.stepPhase = null;
  }
  else if (updateTapStep(dt)) return;

  const input = heldMovement(heldKeys);
  let horizontal = input.x;
  let vertical = input.y;
  const material = floorMaterialAt(state.player.x, state.player.y);
  const isCrawling = Boolean(state.player.crawlSpaceId);
  if (isCrawling) {
    const motion = nextCrawlMotion({
      facing: state.player.facing,
      velocity: state.player.velocity,
      input: { x: horizontal, y: vertical },
      depth: activeCrawlContext().depth,
      dt,
    });
    state.player.facing = motion.facing;
    state.player.velocity = motion.velocity;
  } else {
    const hasInput = horizontal !== 0 || vertical !== 0;
    const sniffing = state.player.action?.kind === "sniff";
    const sprinting = heldKeys.has("shift") && hasInput && !sniffing && !heldSweep;
    state.player.sprinting = sprinting;
    const skidding = !hasInput && state.player.wasSprinting;
    const slowingFromSprint = hasInput && !sprinting && state.player.wasSprinting;
    if (hasInput) {
      const length = Math.hypot(horizontal, vertical);
      horizontal /= length;
      vertical /= length;
      if (heldSweep) state.player.action = {
        ...state.player.action, targetFacing: { x: horizontal, y: vertical },
      };
      state.player.facing = heldSweep ? { x: -horizontal, y: -vertical } : nextMovementFacing({
        facing: state.player.facing,
        input: { x: horizontal, y: vertical },
        hasMomentum: state.player.wasSprinting,
        dt,
      });
    }
    state.player.velocity = heldSweep ? {
      x: horizontal * SWEEP_BACKWARD_SPEED,
      y: vertical * SWEEP_BACKWARD_SPEED,
    } : nextVelocity({
      velocity: state.player.velocity,
      input: { x: horizontal, y: vertical },
      sprinting,
      sniffing,
      skidding,
      slowingFromSprint,
      material,
      dt,
      massKg: state.player.massKg,
      woodFriction: tuning.woodFriction,
    });
    if (hasInput) {
      const nervousPace = nervousCatNearPlayer(state.cats, state.player)?.pace ?? 1;
      const nervousSpeed = (sprinting ? SPRINT_SPEED : heldSweep ? SWEEP_BACKWARD_SPEED
        : sniffing ? SNIFF_SPEED : WALK_SPEED) * nervousPace;
      const speed = Math.hypot(state.player.velocity.x, state.player.velocity.y);
      // Sprint acceleration uses last frame's velocity. Multiplying it by
      // the cat pace every frame compounds the slowdown; cap its speed
      // instead. Walking retains its existing immediate paced response.
      const scale = sprinting || slowingFromSprint
        ? speed > nervousSpeed ? nervousSpeed / speed : 1
        : nervousPace;
      state.player.velocity.x *= scale;
      state.player.velocity.y *= scale;
    }
    const speed = Math.hypot(state.player.velocity.x, state.player.velocity.y);
    const walkingSpeed = heldSweep ? SWEEP_BACKWARD_SPEED : sniffing ? SNIFF_SPEED : WALK_SPEED;
    const pacedWalkingSpeed = walkingSpeed * (nervousCatNearPlayer(state.cats, state.player)?.pace ?? 1);
    const walkingVelocityError = Math.hypot(state.player.velocity.x-horizontal*pacedWalkingSpeed,
      state.player.velocity.y-vertical*pacedWalkingSpeed);
    state.player.wasSprinting = sprinting || (skidding && speed > 0.001)
      || (slowingFromSprint && walkingVelocityError > 0.001);
  }

  const beforeMovement = { x: state.player.x, y: state.player.y };
  const incomingVelocity = { ...state.player.velocity };
  const incomingSpeed = Math.hypot(incomingVelocity.x, incomingVelocity.y);
  const distanceX = state.player.velocity.x * dt;
  const distanceY = state.player.velocity.y * dt;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(distanceX), Math.abs(distanceY)) / 5));
  const collisionNormals = [];
  for (let step = 0; step < steps; step += 1) {
    const movement = movePlayer(distanceX / steps, distanceY / steps);
    collisionNormals.push(...movement.collisionNormals);
    if (incomingSpeed < IMPACT_RESPONSE_MIN_SPEED) {
      if (!movement.movedX) state.player.velocity.x = 0;
      if (!movement.movedY) state.player.velocity.y = 0;
    }
  }

  if (collisionNormals.length > 0 && incomingSpeed >= IMPACT_RESPONSE_MIN_SPEED) {
    const combined = collisionNormals.reduce(
      (total, normal) => ({ x: total.x + normal.x, y: total.y + normal.y }),
      { x: 0, y: 0 },
    );
    if (Math.hypot(combined.x, combined.y) <= 0.001) {
      combined.x = -incomingVelocity.x;
      combined.y = -incomingVelocity.y;
    }
    const response = collisionResponse({
      velocity: incomingVelocity,
      normal: combined,
      material,
      massKg: state.player.massKg,
    });
    state.player.velocity = response.velocity;
    if (response.direct) {
      const droppedItem = releaseCarriedItem();
      state.player.impactRecovery = DIRECT_IMPACT_RECOVERY_SECONDS;
      state.player.impactBounceRemaining = DIRECT_IMPACT_BOUNCE_SECONDS;
      setMessage(
        droppedItem
          ? `Oof! Broichan hit that square on, dropped the ${droppedItem.label.toLowerCase()}, and sat down.`
          : "Oof! Broichan hit that square on and sat down.",
      );
    }
  }
  const travelled = Math.hypot(state.player.x - beforeMovement.x, state.player.y - beforeMovement.y);
  for (const press of movementPresses.values()) press.travelled += travelled;
  updateCrawlState();
}

function beginBedroomWingReturn(watcher, region) {
  cancelTapSteps();
  state.player.action = null;
  choir.stop();
  clearMovementKeys();
  state.player.crawlSpaceId = null;
  state.player.impactRecovery = 0;
  state.player.impactBounceRemaining = 0;
  const route = findForcedReturnRoute({
    start: state.player,
    returnData: region.forcedReturn,
    isWalkable: (position) => canStandAt(position.x, position.y, state.player.radius),
    canTraverse: (from, to) => canTraverseReturnRoute(from, to),
  });
  if (!route) {
    setMessage("Lorna spotted Broichan, but he cannot find a clear route back to the corridor doorway.");
    return;
  }
  Object.assign(state.player, beginRestrictedReturn(state.player, { ...region.forcedReturn, route }));
  setMessage(`Spotted in the restricted bedroom wing by ${watcher.label}. Broichan is running back to the bedroom-corridor doorway.`);
}

function canTraverseReturnRoute(from, to) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!canStandAt(
      from.x + (to.x - from.x) * fraction,
      from.y + (to.y - from.y) * fraction,
      state.player.radius,
    )) return false;
  }
  return true;
}

function updateForcedReturn(dt) {
  const player = state.player;
  const previousPosition = { x: player.x, y: player.y };
  const step = nextForcedReturnStep({
    position: player,
    forcedReturn: player.forcedReturn,
    dt,
  });
  const movement = movePlayer(step.position.x - player.x, step.position.y - player.y);
  if (!movement.movedX || !movement.movedY) {
    // A furniture collision can invalidate a route only if the level changes
    // underneath this rule. Re-plan from his actual physical position rather
    // than converting a catch into an unrelated level failure.
    const route = findForcedReturnRoute({
      start: player,
      returnData: player.forcedReturn.returnData,
      isWalkable: (position) => canStandAt(position.x, position.y, player.radius),
      canTraverse: (from, to) => canTraverseReturnRoute(from, to),
    });
    if (route) {
      player.forcedReturn = {
        ...player.forcedReturn,
        routeIndex: 0,
        returnData: { ...player.forcedReturn.returnData, route },
      };
      setMessage("Broichan is finding a clear route back to the bedroom-corridor doorway.");
      return;
    }
    player.velocity = { x: 0, y: 0 };
    setMessage("Broichan needs a clear route to the bedroom-corridor doorway before he can return.");
    return;
  }
  player.facing = step.facing;
  player.velocity = {
    x: (step.position.x - previousPosition.x) / dt,
    y: (step.position.y - previousPosition.y) / dt,
  };
  // Advance through every authored/grid route waypoint. Without this, a
  // multi-waypoint return reaches the first turn and remains locked there.
  player.forcedReturn = step.forcedReturn;
  if (step.complete) {
    player.x = step.position.x;
    player.y = step.position.y;
    player.velocity = { x: 0, y: 0 };
    player.forcedReturn = null;
    setMessage("Broichan is back at the bedroom-corridor doorway. Player control restored.");
  }
}

function checkRestrictedDetection() {
  if (!tuning.lornaEnabled || state.lorna) return;
  const crawlSpace = state.player.crawlSpaceId ? concealmentById.get(state.player.crawlSpaceId) : null;
  if (state.player.forcedReturn || crawlSpace?.hidesFromWatchers) return;
  for (const region of restrictedRegions) {
    const detection = detectionAt(state.player, region, watchers, state.watcherStates, solids);
    if (detection) {
      beginBedroomWingReturn(detection.watcher, region);
      return;
    }
  }
}

function updateWatchers(dt) {
  if (!tuning.lornaEnabled || state.lorna) return;
  for (const watcher of watchers) {
    state.watcherStates[watcher.id] = nextWatcherPatrolStep({
      watcher,
      watcherState: state.watcherStates[watcher.id],
      dt,
    });
  }
}

function floorMaterialAt(x, y) {
  const surfaces = [...layers.architecture.floorZones, ...layers.architecture.floorTransitions];
  for (let index = surfaces.length - 1; index >= 0; index -= 1) {
    const surface = surfaces[index];
    if (
      x >= surface.rect.x && x <= surface.rect.x + surface.rect.width &&
      y >= surface.rect.y && y <= surface.rect.y + surface.rect.height
    ) return surface.material;
  }
  return "brick";
}

function concealedItemsIn(zone) {
  return zone.itemIds
    .map((id) => state.looseItems.find((item) => item.id === id))
    .filter(Boolean);
}

function activeCrawlContext() {
  const zone = concealmentById.get(state.player.crawlSpaceId);
  const furniture = zone ? furnitureById.get(zone.furnitureId) : null;
  return {
    zone,
    furniture,
    depth: zone && furniture?.rect
      ? crawlDepth(state.player, zone.entryPoint, zone.entryNormal, { ...furniture.rect, rotationDegrees: furniture.rotationDegrees })
      : 0,
  };
}

function updateCrawlState() {
  const crawlSpace = concealmentById.get(state.player.crawlSpaceId);
  if (!crawlSpace) return;
  const furniture = furnitureById.get(crawlSpace.furnitureId);
  const outwardDistance =
    (state.player.x - crawlSpace.entryPoint.x) * crawlSpace.entryNormal.x +
    (state.player.y - crawlSpace.entryPoint.y) * crawlSpace.entryNormal.y;
  const inwardDistance = inwardDistanceFromEntry(state.player, crawlSpace.entryPoint, crawlSpace.entryNormal);
  const furnitureDepth = furnitureDepthRange({ ...furniture.rect, rotationDegrees: furniture.rotationDegrees }, crawlSpace.entryPoint, crawlSpace.entryNormal);
  const exitedOriginalSide = outwardDistance >= 10;
  const exitedFarSide = inwardDistance >= furnitureDepth.far + state.player.radius + 2;
  if (!exitedOriginalSide && !exitedFarSide && pointInsideRect(state.player, crawlSpace.traversalRect)) return;
  state.player.crawlSpaceId = null;
  state.player.velocity = { x: 0, y: 0 };
  setMessage(
    exitedFarSide
      ? `Broichan squeezed through and crawled out the far side of ${crawlSpace.label.toLowerCase()}.`
      : `Broichan crawled backwards out from ${crawlSpace.label.toLowerCase()}.`,
  );
}

function useDogAction() {
  if (editingFurniture || state.status !== "playing" || !controlsPanel.hidden || playerControlLocked()) return;
  cancelTapSteps();
  cancelCharacterAction();
  state.sniffPulse = 0.65;
  if (state.player.crawlSpaceId) {
    setMessage("Broichan is already underneath the sofa — crawl back out with WASD.");
    return;
  }

  const lucyAvailability = lucyCallAvailability(state.girls, state.cats, state.player);
  if (['available', 'release'].includes(lucyAvailability.status)
      && beginLucyCall(state.girls, state.cats, state.player)) {
    startSniffAnimation();
    void broichanCall.unlock();
    setMessage(lucyAvailability.status === 'release'
      ? `Hold Space — call Lucy again to let ${lucyAvailability.cat.label} go.`
      : 'Hold Space — Broichan’s sniff is building into a loud snort and whine for Lucy.');
    return;
  }
  if (lucyAvailability.status === 'busy') {
    startSniffAnimation();
    setMessage('Lucy is already helping with a cat. Broichan will have to wait before calling her again.');
    return;
  }
  const nearbyZones = layers.concealmentZones
    .map((zone) => ({
      zone,
      distance: distanceToEntry(state.player, zone),
    }))
    .sort((left, right) => left.distance - right.distance);
  const hiddenTarget = nearbyZones.find(({ zone, distance }) => (
    distance <= zone.sniffRadius && concealedItemsIn(zone).some((item) => item.state === "hidden")
  ));
  if (hiddenTarget) {
    startSniffAnimation();
    const revealedItems = concealedItemsIn(hiddenTarget.zone).filter((item) => item.state === "hidden");
    for (const item of revealedItems) item.state = "revealed";
    const itemLabel = revealedItems.length === 1 ? revealedItems[0].label.toLowerCase() : "some hidden items";
    setMessage(`Broichan sniffed out the ${itemLabel} beneath the grey sofa. Move to the highlighted opening and press Space.`);
    return;
  }

  const crawlTarget = nearbyZones.find(({ zone, distance }) => (
    distance <= zone.entryRadius && (zone.allowsHiding || concealedItemsIn(zone).some((item) => item.state === "revealed"))
  ));
  if (crawlTarget) {
    const zone = crawlTarget.zone, entry = zone.entryPoint;
    if (zone.entryBlocked || !hasFloorAt(entry.x, entry.y, state.player.radius) ||
        hitsSolid(entry.x, entry.y, state.player.radius, new Set([zone.furnitureId]))) {
      setMessage('This crawl entrance is blocked. Leave a clear approach when placing furniture.');
      return;
    }
    if (state.player.carryingId && !crawlTarget.zone.allowsHiding) {
      setMessage("Broichan needs an empty mouth before crawling under the sofa.");
      return;
    }
    state.player.facing = {
      x: -crawlTarget.zone.entryNormal.x,
      y: -crawlTarget.zone.entryNormal.y,
    };
    state.player.x = crawlTarget.zone.entryPoint.x;
    state.player.y = crawlTarget.zone.entryPoint.y;
    state.player.velocity = { x: 0, y: 0 };
    state.player.crawlSpaceId = crawlTarget.zone.id;
    state.player.action = null;
    setMessage(
      crawlTarget.zone.hidesFromWatchers
        ? "Broichan is hidden under Lucy's bed. WASD controls are unchanged while he hides."
        : "Broichan is crawling under the grey sofa. WASD controls are unchanged while he crawls.",
    );
    return;
  }

  if (['lego-first', 'lego-pending'].includes(lucyAvailability.status)) {
    startSniffAnimation();
    setMessage(lucyAvailability.status === 'lego-pending'
      ? 'Lucy is making mischief. She’ll help with cats after the library Lego task.'
      : 'Lucy is still with the Lego. Clear it before Broichan can call her to a cat.');
    return;
  }

  setMessage("Broichan had a good sniff, but found nothing hidden nearby.");
  startSniffAnimation();
}

function startSniffAnimation() {
  if (!canPerformAction(state.player)) return;
  choir.stop();
  state.player.action = startAction("sniff", state.player);
  state.player.wasSprinting ||= Math.hypot(state.player.velocity.x, state.player.velocity.y) > WALK_SPEED;
  state.player.sprinting = false;
}

function maybePickUp() {
  if (state.player.carryingId) return;
  if (state.pickupBlockedId) {
    const blockedItem = state.looseItems.find((candidate) => candidate.id === state.pickupBlockedId);
    const clearDistance = blockedItem
      ? blockedItem.radius + state.player.radius + 8
      : 0;
    if (
      !blockedItem || blockedItem.state !== "loose" ||
      Math.hypot(blockedItem.position.x - state.player.x, blockedItem.position.y - state.player.y) > clearDistance
    ) state.pickupBlockedId = null;
  }
  const item = state.looseItems.find((candidate) => (
    (candidate.state === "loose" || (
      candidate.state === "revealed" && candidate.concealmentZoneId === state.player.crawlSpaceId
    )) &&
    candidate.id !== state.pickupBlockedId &&
    Math.hypot(candidate.position.x - state.player.x, candidate.position.y - state.player.y) <= candidate.radius + state.player.radius
  ));
  if (!item) return;
  if (!claimItem(state.player, item, "player")) return;
  state.lastRejectedDestinationId = null;
  setMessage(`${item.label} picked up — it is now in Broichan’s mouth.`);
}

function releaseCarriedItem() {
  if (state.status !== "playing" || !controlsPanel.hidden || !state.player.carryingId) return;
  const item = state.looseItems.find((candidate) => candidate.id === state.player.carryingId);
  if (!item) return;

  const { player } = state;
  const distance = player.radius + item.radius + 6;
  const side = { x: -player.facing.y, y: player.facing.x };
  const directions = [
    { x: -player.facing.x, y: -player.facing.y },
    side,
    { x: -side.x, y: -side.y },
    player.facing,
  ];
  const dropPosition = directions
    .map((direction) => ({ x: player.x + direction.x * distance, y: player.y + direction.y * distance }))
    .find((position) => canStandAt(position.x, position.y, item.radius)) ?? clonePoint(player);

  if (!releaseItem(state.player, item, "player", dropPosition)) return;
  state.pickupBlockedId = item.id;
  state.lastRejectedDestinationId = null;
  return item;
}

function dropCarriedItem() {
  if (playerControlLocked()) return;
  if (state.player.crawlSpaceId) {
    setMessage("Broichan must crawl back out before dropping what is in his mouth.");
    return;
  }
  const item = releaseCarriedItem();
  if (!item) return;
  setMessage(`${item.label} dropped. Move away before picking it up again.`);
  updateHud();
}

function playerCarriedItemPose() {
  const { player } = state;
  const anchors = broichanAnchors(player, actionPose(player.action), state.animationTime);
  const direction = anchors.noseDirection ?? player.facing;
  const mouthOffset = {
    x: anchors.mouth.x + direction.x * 9 - player.x,
    y: anchors.mouth.y + direction.y * 9 - player.y,
  };
  const mouthDistance = Math.hypot(mouthOffset.x, mouthOffset.y) || 1;
  const carryFacing = { x: mouthOffset.x / mouthDistance, y: mouthOffset.y / mouthDistance };
  let carryDistance = mouthDistance;
  while (carryDistance > 0) {
    const position = {
      x: player.x + carryFacing.x * carryDistance,
      y: player.y + carryFacing.y * carryDistance,
    };
    if (!hitsSolid(position.x, position.y, 10) && hasFloorAt(position.x, position.y, 6)) {
      return { position, direction };
    }
    carryDistance -= 1;
  }
  return { position: clonePoint(player), direction };
}

function maybeStore() {
  if (!state.player.carryingId) return;
  const item = state.looseItems.find((candidate) => candidate.id === state.player.carryingId);
  const carriedPose = playerCarriedItemPose();
  const destination = layers.storageDestinations.find((candidate) => (
    Math.hypot(candidate.position.x - carriedPose.position.x, candidate.position.y - carriedPose.position.y) + item.radius <= candidate.radius
  ));
  if (!destination) {
    state.lastRejectedDestinationId = null;
    return;
  }

  const isCorrectDestination = destination.id === item.correctStorageId && destination.accepts.includes(item.type);
  if (!isCorrectDestination) {
    if (state.lastRejectedDestinationId !== destination.id) {
      setMessage(`${item.label} does not belong in the ${destination.label}. Follow its highlighted storage marker.`);
    }
    state.lastRejectedDestinationId = destination.id;
    return;
  }

  if (!storeItem(state.player, item, "player", destination, carriedPose.position)) return;
  state.lastRejectedDestinationId = null;
  if (checkCompletion()) {
    return;
  } else {
    setMessage(`${item.label} stored in the ${destination.label}.`);
  }
}

function checkCompletion() {
  if (hasFocusedGirlsObjectives && state.girls) {
    if (!state.girls.complete || completedItems().length !== requiredItems().length) return false;
    state.status = "success";
    cancelTapSteps();
    state.player.action = null;
    choir.stop();
    broichanCall.stop();
    setMessage(scenario === 'cats'
      ? 'Lucy has helped all three cats, one at a time. Press R to replay the deterministic cat scenario.'
      : "The girls are tidying their rooms, Dusky is with Lucy, and every Lego block is in the provisional tub. Press R to replay.");
    return true;
  }
  if (state.family && !tuning.lornaEnabled && houseIsTidy()) {
    startKissesEnding(false);
    return true;
  }
  if (houseIsTidy() && !state.family) {
    state.status = "success";
    cancelTapSteps();
    state.player.action = null;
    choir.stop();
    broichanCall.stop();
    setMessage(scenario === "james" ? "Everything put away! Press R to replay James’s encounter."
      : "House ready! Every required item is put away and the rug is clean.");
    return true;
  }
  return false;
}

function houseIsTidy() {
  return completedItems().length === requiredItems().length
    && legoRemaining(state.girls) === 0 && roomItemsRemaining(state.girls) === 0
    && (!state.family || state.family.hoover.mode === 'finished') && furnitureRemaining() === 0;
}

function startKissesEnding(guestsArrived = true) {
  state.status = 'success';
  state.ending = { kind: 'kisses', elapsed: 0 };
  cancelTapSteps();
  clearMovementKeys();
  state.player.action = null;
  choir.stop();
  broichanCall.stop();
  setMessage(guestsArrived
    ? 'The house is tidy as Granny and Grandpa arrive! Lorna and Broichan exchange a wild flurry of kisses.'
    : 'The house is tidy! Lorna and Broichan exchange a wild flurry of kisses.');
}

function fail(reason) {
  if (state.status !== "playing") return;
  state.status = "failure";
  cancelTapSteps();
  state.player.action = null;
  choir.stop();
  broichanCall.stop();
  clearMovementKeys();
  setMessage(reason);
}

function update(dt) {
  if (editingFurniture || !controlsPanel.hidden) return;
  if (state.status === 'mission-cue') {
    advanceLegoTip(state.girls, dt);
    state.cameraCue.elapsed += dt;
    if (state.cameraCue.elapsed >= HOUSEHOLD_SEQUENCE.panSeconds * 2 + HOUSEHOLD_SEQUENCE.holdSeconds) {
      state.camera = clonePoint(state.cameraCue.from);
      state.cameraCue = null;
      state.status = 'playing';
      clearMovementKeys();
    }
    return;
  }
  if (state.status === 'opening') {
    state.animationTime += dt;
    updateJamesOpening(state.james, dt, {
      openingSofaJob: state.furnitureRestoration?.openingSofaJob,
      restoreFurniture: restoreMissionFurniture,
      player: state.player, solids, bounds: jamesConfig.navigation.bounds,
      dynamicActors: floorActors().filter(actor => actor.id !== 'james' && actor.id !== 'player'),
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      onMessage: setMessage,
    });
    if (state.james.opening?.complete) {
      state.status = 'playing';
      clearMovementKeys();
      updateMission(0);
    }
    return;
  }
  if (state.status !== "playing") return;
  state.animationTime += dt;
  state.sniffPulse = Math.max(0, state.sniffPulse - dt);
  updateWatchers(dt);
  const animationStart = { x:state.player.x, y:state.player.y };
  updatePlayer(dt);
  let protest = { started: false };
  if (state.girls && !(state.family?.attackRemaining > 0)) {
    protest = beginPlayCirclePush(state.girls, state.player, {
      canStand: (point, radius, ignoredGirlId) => canStandAt(point.x, point.y, radius, { ignoredGirlId }),
      onMessage: setMessage,
    });
  }
  if (protest.started) {
    cancelTapSteps();
  }
  if (state.girls) {
    const physicalPush = updatePlayCirclePush(state.girls, dt, {
      player: state.player,
      solids,
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      canPlayerStand: (point, radius, ignoredGirlId) => canStandAt(point.x, point.y, radius, { ignoredGirlId }),
      canActorStand: canAutonomousStand,
      planRoute: planActorRoute,
      onMessage: setMessage,
    });
    if (physicalPush.active) {
      cancelTapSteps();
    }
  }
  if (state.cats) {
    updateCats(state.cats, dt, {
      player: state.player,
      socialTargets: [...(state.girls?.girls ?? []), ...(state.james ? [state.james] : [])],
      canStand: canAutonomousStand,
      blockerAt: dynamicBlockerAt,
      planRoute: planCatRoute,
      onFurnitureRetreat: (cat, spot) => setMessage(
        `${cat.label} darts toward ${spot?.label ?? 'a clear perch'} before Broichan can get any closer.`,
      ),
    });
  }
  reactPlayerToCats(state.cats, state.player, {
    lucyCallStatus: cat => lucyCallAvailability(state.girls, state.cats, state.player, cat.id).status,
    onMessage: setMessage,
  });
  state.player.locomotion = advanceLocomotion(state.player.locomotion, state.player, actionPose(state.player.action), dt,
    Math.hypot(state.player.x - animationStart.x, state.player.y - animationStart.y));
  checkRestrictedDetection();
  if (!state.player.forcedReturn && !girlsRestrainingPlayer(state.girls) && !(state.family?.attackRemaining > 0)) {
    maybePickUp();
    maybeStore();
  }
  if (state.girls) {
    updateGirls(state.girls, dt, {
      player: state.player,
      cats: state.cats,
      solids,
      callHeld: heldKeys.has('space'),
      playerBusy: state.family?.attackRemaining > 0,
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      planRoute: planGirlRoute,
      seatAvailable: id => !jamesReservesSofa(id)
        && !state.furnitureRestoration?.jobs.some(job => job.id === id && !job.restored),
      canActorStand: canAutonomousStand,
      blockerAt: dynamicBlockerAt,
      onLucySummoned: (cat) => {
        broichanCall.play();
        setMessage(`Broichan snorts and whines loudly. Lucy is coming to move ${cat.label}.`);
      },
      onLucyReleased: (cat) => {
        broichanCall.play();
        setMessage(`Lucy lets ${cat.label} go with a final cuddle.`);
      },
      onLucyRouteBlocked: () => setMessage('Lucy heard Broichan, but cannot find a clear route to the selected cat yet.'),
      onLucyCallCancelled: () => setMessage('Broichan stops before Lucy hears him. Hold Space near the cat to call her.'),
      onGirlDropsMess: addGirlMess,
      onCuddleStarted: (girl, seconds) => {
        if (seconds !== null) setMessage(`${girl.label} caught Broichan for a three-second cuddle! Dodge the girls while tidying.`);
      },
      onCuddleReleased: () => setMessage('Cuddle over! Broichan has a moment to get away.'),
    });
    if (state.girls.cuddledBy || girlsRestrainingPlayer(state.girls)) {
      if (state.girls.cuddledBy) clearMovementKeys();
      cancelTapSteps();
      state.player.velocity = { x: 0, y: 0 };
    }
    const movedLego = sweepLego(state.girls, {
      player: state.player,
      pose: actionPose(state.player.action),
      tail: sweepTailGeometry(state.player, actionPose(state.player.action), state.animationTime),
      dt,
      solids,
      cats: state.cats,
    });
    if (movedLego > 0) setMessage(`${legoRemaining(state.girls)} Lego blocks remain outside the provisional tub.`);
    if (checkCompletion()) return;
  }
  if (state.status !== "playing") return;
  if (state.james) {
    updateJames(state.james, dt, {
      items: state.looseItems, destinations: layers.storageDestinations, player: state.player,
      furnitureJobs: state.furnitureRestoration?.jobs, restoreFurniture: restoreMissionFurniture,
      sofaAvailable: jamesSofaAvailable,
      clearSofa: id => shooCatsFromFurniture(state.cats, id, { solids, canStand: canAutonomousStand,
        onShoo: cat => setMessage(`James shoos ${cat.label} off the sofa before sitting down.`) }),
      solids, bounds: jamesConfig.navigation.bounds, config: jamesConfig,
      dynamicActors: floorActors().filter(actor => actor.id !== 'james' && actor.id !== 'player'),
      // Floor-region overlaps are authored with Broichan's padding. Reusing
      // that admission keeps real door bridges connected for a larger actor;
      // James's full radius is still swept against every wall and fixture.
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      onMessage: setMessage,
    });
    if (checkCompletion()) return;
  }

  updateMission(dt);
  if (state.status === 'mission-cue') return;
  const timerRunning = tuning.lornaEnabled && !state.debugTimerFrozen;
  const familyStep = state.family ? updateFamily(state.family, dt, {
    player: state.player, items: state.looseItems, destinations: layers.storageDestinations, solids,
    canStand: canAutonomousStand, canTraverse: canAutonomousTraverse,
    planRoute: planActorRoute, blockerAt: dynamicBlockerAt,
    pressureRunning: timerRunning,
    arrivalTriggers: { 'library-cleared': Boolean(state.householdSequence?.parentsReady) },
    isHouseTidy: houseIsTidy,
    playerBusy: Boolean(state.player.forcedReturn || state.girls?.cuddledBy || girlsRestrainingPlayer(state.girls)),
    onMessage: setMessage,
  }) : null;
  if (familyStep?.attackStarted) {
    clearMovementKeys();
    cancelTapSteps();
    state.player.action = null;
    state.player.velocity = { x: 0, y: 0 };
    choir.stop();
  }
  if (familyStep?.guestsArrivedNow && state.family.config.endsOnGuestArrival !== false) {
    if (familyStep.houseTidyAtArrival) startKissesEnding();
    else if (timerRunning) fail('Granny and Grandpa have arrived by taxi before the house was tidy. Game over.');
    if (state.status !== 'playing') return;
  }
  if (checkCompletion()) return;
  if (timerRunning) state.timeLeft = Math.max(0, state.timeLeft - dt);
  const remainingItems = remainingObjectives();
  const toleranceState = toleranceForState({
    remainingItems,
    originalItems: state.originalItemCount + (state.family ? 1 : 0) + (state.furnitureRestoration?.jobs.length ?? 0),
    originalTime: state.originalTime,
    failureThreshold: state.toleranceThreshold,
    fullLoadSeconds: state.toleranceFullLoadSeconds,
    currentTolerance: state.tolerance,
    elapsedSeconds: timerRunning ? dt : 0,
    reprieveSeconds: timerRunning ? (familyStep?.reprieveSeconds ?? 0) : 0,
  });
  state.toleranceDrainRate = toleranceState.drainRate;
  state.tolerance = toleranceState.tolerance;

  if (timerRunning && toleranceState.failed) {
    fail("Lorna’s pressure exceeded her window of tolerance. Level failed.");
  }
}

function updateHud() {
  const mission = state.livingRoomMission;
  const nextMission = householdMissionText(state.householdSequence, {
    legoRemaining: legoRemaining(state.girls), playingGirls: girlsBlockingLegoSweep(state.girls),
    parentsArrived: Boolean(state.family?.pa.arrived && state.family?.grandma.arrived),
  });
  missionStrip.hidden = !mission || editingFurniture || !['playing', 'mission-cue'].includes(state.status)
    || (!nextMission && mission.complete && mission.completedSeconds > LIVING_ROOM_GUIDANCE.completionSeconds);
  if (mission) {
    const title = nextMission?.title ?? livingRoomMissionText(mission, state.furnitureRestoration.jobs);
    const hint = nextMission?.hint ?? mission.hint;
    if (missionTitle.textContent !== title) missionTitle.textContent = title;
    if (missionHint.textContent !== hint) missionHint.textContent = hint;
    missionHintButton.hidden = nextMission ? state.householdSequence.phase !== 'library' : mission.complete;
    missionStrip.dataset.phase = nextMission ? state.householdSequence.phase : mission.phase;
    missionStrip.dataset.complete = String(!nextMission && mission.complete);
    missionStrip.dataset.hintLevel = String(nextMission ? state.householdSequence.hintLevel : mission.hintLevel);
  }
  const actionBlocked = editingFurniture || state.status !== "playing" || !controlsPanel.hidden || !canPerformAction(state.player) || state.family?.attackRemaining > 0;
  const fartEnabled = girlsFartAvailable(state.girls);
  for (const button of actionButtons) {
    const fartUnavailable = button.dataset.dogAction === "fart" && (!fartEnabled || state.girls.fartSupply <= 0);
    const heldByCharacter = Boolean(state.girls?.cuddledBy) || girlsRestrainingPlayer(state.girls);
    const cuddleBlocked = heldByCharacter && button.dataset.dogAction !== "fart";
    button.hidden = button.dataset.dogAction === "fart" && !fartEnabled;
    button.disabled = actionBlocked || fartUnavailable || cuddleBlocked;
    button.setAttribute("aria-pressed", String(state.player.action?.kind === button.dataset.dogAction));
  }
  if (scenario === "character") {
    characterReadout.hidden = false;
    const pose = actionPose(state.player.action);
    characterReadout.textContent = `Character practice · timer frozen: ${state.debugTimerFrozen ? "yes" : "no"} · ${pose.kind} · (${Math.round(state.player.x)}, ${Math.round(state.player.y)})`;
  }
  updateJamesHud();
  updateGirlsHud();
  updateCatsHud();
  updateFamilyHud();
  const catQa = scenario === 'cats';
  const total = catQa ? (state.cats?.requiredCatIds.length ?? 0) : state.originalItemCount;
  const complete = catQa ? (state.cats?.handledCatIds.length ?? 0)
    : total - girlsRemainingItems();
  toleranceValue.textContent = tuning.lornaEnabled ? `${Math.ceil(state.tolerance)}%` : "OFF";
  toleranceTitle.textContent = tuning.lornaEnabled ? "Lorna’s window of tolerance" : `Practice · wood friction ${tuning.woodFriction.toFixed(2)}×`;
  woodFrictionValue.textContent = `${tuning.woodFriction.toFixed(2)}×`;
  woodFrictionInput.setAttribute("aria-valuetext", `${tuning.woodFriction.toFixed(2)} times original wood friction`);
  toleranceFill.style.width = `${Math.max(0, state.tolerance)}%`;
  toleranceNote.textContent = `${state.debugTimerFrozen ? "DEBUG — timer frozen. " : ""}Tolerance drain: ${state.toleranceDrainRate.toFixed(1)}%/s · ${total - complete} ${catQa ? 'cats await Lucy' : 'items remain'}`;
  if (state.family) toleranceNote.textContent += ` · rug ${state.family.hoover.mode === 'finished' ? 'clean' : 'needs hoovering'}`;
  if (state.family?.grandma.mode === 'chatting') toleranceNote.textContent += ' · Grandma is keeping the visitors talking';
  if (!tuning.lornaEnabled) toleranceNote.textContent = state.family
    ? 'Practice — tolerance drain and the taxi deadline are paused. Lorna is busy cooking; the household keeps moving.'
    : 'Lorna off — free practice. Patrol, forced returns and tolerance countdown are disabled.';
  debugTimerToggle.disabled = !tuning.lornaEnabled;
  debugTimerToggle.classList.toggle("is-frozen", state.debugTimerFrozen);
  debugTimerToggle.setAttribute("aria-pressed", String(state.debugTimerFrozen));
  debugTimerToggle.textContent = state.debugTimerFrozen
    ? "Debug: resume tolerance timer"
    : "Debug: freeze tolerance timer";
  const furnitureCount = state.furnitureRestoration?.jobs.length ?? 0;
  progressValue.textContent = `${complete + furnitureCount - furnitureRemaining()} / ${total + furnitureCount}`;
  cameraZoomOutput.value = `${Math.round(clampCameraZoom(state.cameraZoom) * 100)}%`;
  cameraZoomOutput.textContent = cameraZoomOutput.value;
  statusText.textContent = state.message;
  const carriedItem = state.looseItems.find((item) => item.id === state.player.carryingId);
  carriedIndicator.classList.toggle("is-empty", !carriedItem);
  carriedIndicator.setAttribute("aria-label", carriedItem ? `Held item: ${carriedItem.label}` : "Held item: empty");
  if (carriedItem) {
    carriedName.textContent = carriedItem.label;
    if (carriedIndicator.dataset.itemId !== carriedItem.id) {
      drawCarriedItemIcon(carriedItem);
      carriedIndicator.dataset.itemId = carriedItem.id;
    }
  } else {
    carriedName.textContent = "";
    carriedIconContext.clearRect(0, 0, carriedIcon.width, carriedIcon.height);
    delete carriedIndicator.dataset.itemId;
  }
  dropButton.disabled = state.status !== "playing" || !controlsPanel.hidden || playerControlLocked() || !state.player.carryingId;
}

function updateFamilyHud() {
  const family = state.family;
  familyReadout.hidden = !family;
  if (!family) return;
  const { pa, grandma, hoover } = family;
  const rugCount = rugItemsRemaining(family, state.looseItems).length;
  familyReadout.textContent = `GRANDMA & PA · Lorna’s parents\n${pa.arrived
    ? `Pa: ${pa.waitingForRoute ? 'waiting for a clear route' : pa.mode}${pa.recruited ? '' : ' — face him and press B'}`
    : 'Grandma and Pa are in the lobby'} · rug: ${rugCount} loose items · hoover: ${hoover.mode}\nGrandma: ${grandma.mode}${grandma.mode === 'helping-lorna' && !grandma.calledForGuests ? ' — face her in the kitchen and press B' : ''} · ${family.granny.arrived ? 'Granny and Grandpa have arrived by airport taxi' : 'Granny and Grandpa are coming by airport taxi'}\nLorna is stirring a saucepan for the visitors. ${family.attackRemaining > 0 ? 'Broichan is attacking the hoover — useful time is being lost!' : hoover.mode === 'warning' || hoover.mode === 'operating' ? 'Keep Broichan away from the operating hoover!' : ''}`;
  familyReadout.dataset.paMode = pa.mode;
  familyReadout.dataset.paRecruited = String(pa.recruited);
  familyReadout.dataset.grandmaMode = grandma.mode;
  familyReadout.dataset.grandmaCalled = String(grandma.calledForGuests);
  familyReadout.dataset.hoover = hoover.mode;
  familyReadout.dataset.reprieveUsed = String(family.reprieveUsed);
  familyReadout.dataset.attackCount = String(family.attackCount);
  familyReadout.dataset.actorPositions = JSON.stringify(familyActors(family).map(actor => ({ id: actor.id, x: actor.x, y: actor.y })));
}

function updateGirlsHud() {
  const encounter = state.girls;
  girlsReadout.hidden = !encounter;
  if (!encounter) return;
  const modes = Object.fromEntries(encounter.girls.map(girl => [girl.id, girl.mode]));
  const cuddle = encounter.cuddledBy
    ? ` · ${encounter.girls.find(girl => girl.id === encounter.cuddledBy)?.label ?? encounter.cuddledBy} is cuddling Broichan`
    : "";
  const restraint = encounter.playCirclePush
    ? ` · ${encounter.girls.find(girl => girl.id === encounter.playCirclePush.girlId)?.label ?? 'A girl'} is pushing Broichan out`
    : '';
  const lucy = encounter.girls.find(girl => girl.id === 'lucy');
  const targetCatId = encounter.lucyCall?.targetCatId ?? lucy?.catTask?.targetCatId
    ?? lucy?.carriedToRoomCatId ?? '';
  const targetCatLabel = state.cats?.cats.find(cat => cat.id === targetCatId)?.label ?? targetCatId;
  const activityLabel = girl => ({
    'roaming-to-destination': `roaming to ${girl.roamTargetLabel ?? 'another room'}`,
    'approaching-couch': 'heading for the couch',
    'couch-flipping': 'forward-flipping over the couch',
    'couch-sitting': 'sitting on the couch',
    'couch-standing-up': 'getting up from the couch',
  })[girl.mode] ?? girl.mode;
  const title = encounter.config.hudTitle ?? 'THE GIRLS';
  const summary = encounter.config.id === 'cats'
    ? `${state.cats?.handledCatIds.length ?? 0} / ${state.cats?.requiredCatIds.length ?? 0} cats helped`
    : `${girlsBlockingLegoSweep(encounter)} still playing with Lego · ${legoRemaining(encounter)} Lego · ${roomItemsRemaining(encounter)} room items · ${requiredItems().length - completedItems().length} dropped items`;
  girlsReadout.textContent = `${title}\n${encounter.girls.map(girl => `${girl.label}: ${girl.waitingForRoute ? "waiting for a clear route" : activityLabel(girl)}${girl.roomItemsRemaining ? ` (${girl.roomItemsRemaining} room items)` : ''}`).join(" · ")}\n${summary}${targetCatId ? ` · Lucy target: ${targetCatLabel}` : ''}${cuddle}${restraint}`;
  girlsReadout.dataset.girlIds = encounter.girls.map(girl => girl.id).join(",");
  girlsReadout.dataset.modes = JSON.stringify(modes);
  girlsReadout.dataset.cuddledBy = encounter.cuddledBy ?? "";
  girlsReadout.dataset.restrainedBy = encounter.playCirclePush?.girlId ?? '';
  girlsReadout.dataset.girlsRemaining = String(girlsBlockingLegoSweep(encounter));
  girlsReadout.dataset.legoRemaining = String(legoRemaining(encounter));
  girlsReadout.dataset.roomItemsRemaining = String(roomItemsRemaining(encounter));
  girlsReadout.dataset.droppedItemsRemaining = String(requiredItems().length - completedItems().length);
  girlsReadout.dataset.complete = String(encounter.complete);
  girlsReadout.dataset.lucyTargetCatId = targetCatId;
  girlsReadout.dataset.lucyCall = encounter.lucyCall ? String(encounter.lucyCall.elapsed) : '';
}

function updateCatsHud() {
  const system = state.cats;
  catsReadout.hidden = !system;
  if (!system) return;
  const lucy = state.girls?.girls.find(girl => girl.id === 'lucy');
  const targetCatId = state.girls?.lucyCall?.targetCatId ?? lucy?.catTask?.targetCatId
    ?? lucy?.carriedToRoomCatId ?? '';
  const targetCatLabel = system.cats.find(cat => cat.id === targetCatId)?.label ?? targetCatId;
  const houseCatHelper = state.girls?.config.id === 'house-cats';
  const unsettledCats = system.cats.some(cat => cat.mode !== 'cuddling-in-room');
  const modes = Object.fromEntries(system.cats.map(cat => [cat.id, cat.mode]));
  const positions = Object.fromEntries(system.cats.map(cat => [cat.id, {
    x: Math.round(cat.x), y: Math.round(cat.y), waiting: cat.waitingForRoute,
    blockedBy: cat.blockedById ?? '', surface: cat.surface,
    furnitureId: cat.mode === 'cuddling-in-room'
      ? cat.cuddleFurnitureSpot?.furnitureId ?? ''
      : cat.surface === 'furniture'
      ? cat.furnitureRestSpots?.[cat.activeFurnitureSpotIndex]?.furnitureId ?? cat.cuddleFurnitureSpot?.furnitureId ?? ''
      : cat.routeTarget?.kind === 'furniture-return' ? cat.routeTarget.furnitureId : '',
  }]));
  const lucyActivity = state.girls?.lucyCall
    ? 'listening for Broichan'
    : lucy?.carriedToRoomCatId
      ? 'taking the cat to her room'
    : ({
      'going-to-cat': 'coming to the cat',
      'collecting-cat': 'picking up the cat',
      'carrying-cat': 'carrying the cat to her room',
    })[lucy?.mode] ?? lucy?.mode;
  const helperLine = houseCatHelper
    ? `\nLucy: ${lucyActivity}${targetCatLabel ? ` · helping ${targetCatLabel}` : ''}${targetCatId ? '' : unsettledCats
      ? legoRemaining(state.girls) > 0
        ? ['packed', 'gathering'].includes(state.girls.legoStage)
          ? ' · Lucy will help with cats after the library task.'
          : ' · Lucy is with the Lego; clear it before calling her to a cat.'
        : ' · Hold Space near a cat to snort and whine for Lucy.'
      : ' · All three cats have been helped.'}`
    : targetCatId ? `\nLucy target: ${targetCatLabel}` : '';
  catsReadout.textContent = `CATS\n${system.cats.map(cat => `${cat.label}: ${cat.waitingForRoute
    ? 'waiting for a clear route' : cat.mode === 'cuddling-in-room' ? 'cuddling with Lucy'
      : cat.surface === 'furniture' ? `resting on ${cat.furnitureRestSpots?.[cat.activeFurnitureSpotIndex]?.label ?? 'furniture'}`
        : cat.mode === 'returning-to-furniture'
          ? `finding ${cat.furnitureRestSpots?.[cat.routeTarget?.furnitureSpotIndex]?.label ?? 'a perch'}`
          : cat.mode}`).join(' · ')}${helperLine}`;
  catsReadout.dataset.catIds = system.cats.map(cat => cat.id).join(',');
  catsReadout.dataset.modes = JSON.stringify(modes);
  catsReadout.dataset.positions = JSON.stringify(positions);
  catsReadout.dataset.lucyTargetCatId = targetCatId;
  catsReadout.dataset.groundedCats = String(floorCats(system).length);
  catsReadout.dataset.perchedBlockers = String(blockingCats(system).length);
  catsReadout.dataset.settled = String(system.cats.filter(cat => cat.mode === 'cuddling-in-room').length);
}

function updateJamesHud() {
  const james = state.james;
  jamesReadout.hidden = !james;
  if (!james) return;
  const hints = {
    lounging: "James is lying on the sofa, feet to the west. Face him and flash B to activate him.",
    "getting-up": james.waitingToStand
      ? "James is waiting for Broichan to move before getting off the sofa."
      : "The bum-tache worked. James is getting off the sofa to help.",
    obstruct: "James is in the way. Face him, press B, and wait for the light.",
    reaction: james.speech,
    seeking: "James is choosing something to put away. Don't block his route.",
    pondering: "James is stuck pondering. Approach, face him and flash B to get him moving.",
    storing: "He’s putting it away. Leave the passage clear.",
    "after-store": "That item is away. James pauses before choosing what to do next.",
    distracted: "He’s stopped to look at his phone! Face him and flash B again.",
    idle: "James is looking for more loose items to put away.",
  };
  jamesReadout.textContent = `JAMES · ${james.completedCount} put away\n${hints[james.mode] ?? james.speech}`;
  if (scenario === "james") {
    jamesReadout.textContent += `\n${jamesEncounter.label}${jamesPressureMode ? " · TIME PRESSURE" : ""} · Recruit → leave him working → watch for stuck pondering or phone use`;
  }
  if (state.status === "success") {
    jamesReadout.textContent = `JAMES · ${james.completedCount} put away\nEverything is stored. Press R to play again.`;
  }
  // Read-only, DOM-visible encounter telemetry for the dedicated play check.
  jamesReadout.dataset.mode = james.mode;
  jamesReadout.dataset.completed = String(james.completedCount);
  jamesReadout.dataset.playerX = String(Math.round(state.player.x));
  jamesReadout.dataset.playerY = String(Math.round(state.player.y));
  jamesReadout.dataset.jamesX = String(Math.round(james.x));
  jamesReadout.dataset.jamesY = String(Math.round(james.y));
  jamesReadout.dataset.milestones = JSON.stringify(james.milestones);
}

function canvasMetrics() {
  const bounds = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(bounds.width));
  const height = Math.max(1, Math.round(bounds.height));
  if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  }
  return { width, height, ratio };
}

function viewFor(metrics) {
  if (editingFurniture && editorUI) return editorUI.viewFor(metrics);
  const baseScale = Math.max(metrics.height / CAMERA_WORLD_HEIGHT, metrics.width / CAMERA_WORLD_WIDTH);
  const zoom = clampCameraZoom(state.cameraZoom);
  const scale = baseScale * zoom;
  const visibleWidth = metrics.width / scale;
  const visibleHeight = metrics.height / scale;
  const halfWidth = visibleWidth / 2;
  const halfHeight = visibleHeight / 2;
  if (state.cameraCue) {
    const { from, target, elapsed } = state.cameraCue;
    const pan = HOUSEHOLD_SEQUENCE.panSeconds;
    const t = elapsed < pan ? elapsed / pan
      : elapsed < pan + HOUSEHOLD_SEQUENCE.holdSeconds ? 1
        : Math.max(0, 1 - (elapsed - pan - HOUSEHOLD_SEQUENCE.holdSeconds) / pan);
    const eased = t * t * (3 - 2 * t);
    const x = from.x + (target.x - from.x) * eased;
    const y = from.y + (target.y - from.y) * eased;
    return { scale, offsetX: metrics.width / 2 - x * scale, offsetY: metrics.height / 2 - y * scale };
  }
  if (state.status === 'opening' && state.openingCamera) {
    const { x, y } = state.openingCamera;
    return { scale, offsetX: metrics.width / 2 - x * scale,
      offsetY: metrics.height / 2 - y * scale };
  }
  const playerIsAtStart = Math.hypot(state.player.x - state.cameraStart.x, state.player.y - state.cameraStart.y) < 0.001;
  if (playerIsAtStart || Math.abs(zoom - 1) > 0.001) {
    state.camera = clonePoint(state.player);
    return {
      scale,
      offsetX: metrics.width / 2 - state.player.x * scale,
      offsetY: metrics.height / 2 - state.player.y * scale,
    };
  }
  const baseHorizontalMargin = Math.min(CAMERA_BASE_EDGE_MARGIN, visibleWidth * 0.24);
  const baseVerticalMargin = Math.min(CAMERA_BASE_EDGE_MARGIN, visibleHeight * 0.24);
  const horizontalMargin = (visibleWidth - (visibleWidth - baseHorizontalMargin * 2) * CAMERA_DEAD_ZONE_SCALE) / 2;
  const verticalMargin = (visibleHeight - (visibleHeight - baseVerticalMargin * 2) * CAMERA_DEAD_ZONE_SCALE) / 2;
  let centerX = state.camera.x;
  let centerY = state.camera.y;

  const leftTrigger = centerX - halfWidth + horizontalMargin;
  const rightTrigger = centerX + halfWidth - horizontalMargin;
  const topTrigger = centerY - halfHeight + verticalMargin;
  const bottomTrigger = centerY + halfHeight - verticalMargin;

  if (state.player.x < leftTrigger) centerX -= leftTrigger - state.player.x;
  if (state.player.x > rightTrigger) centerX += state.player.x - rightTrigger;
  if (state.player.y < topTrigger) centerY -= topTrigger - state.player.y;
  if (state.player.y > bottomTrigger) centerY += state.player.y - bottomTrigger;

  centerX = visibleWidth >= world.width
    ? world.width / 2
    : Math.max(halfWidth, Math.min(world.width - halfWidth, centerX));
  centerY = visibleHeight >= world.height
    ? world.height / 2
    : Math.max(halfHeight, Math.min(world.height - halfHeight, centerY));
  state.camera = { x: centerX, y: centerY };
  return { scale, offsetX: metrics.width / 2 - centerX * scale, offsetY: metrics.height / 2 - centerY * scale };
}

function setCameraZoom(nextZoom) {
  const previousZoom = clampCameraZoom(state.cameraZoom);
  const zoom = clampCameraZoom(nextZoom);
  if (Math.abs(zoom - previousZoom) < 0.0001) return;
  state.camera = clonePoint(state.player);
  state.cameraZoom = zoom;
  cameraZoomOutput.value = `${Math.round(zoom * 100)}%`;
  cameraZoomOutput.textContent = cameraZoomOutput.value;
}

function withWorldTransform(metrics, view) {
  context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
  context.translate(view.offsetX, view.offsetY);
  context.scale(view.scale, view.scale);
}

function fillRectShape(shape, fill, stroke = null, lineWidth = 2) {
  if (!shape.rect && !shape.circle && !shape.ellipse) return;
  context.save();
  if (shape.rotationDegrees) {
    const centerX = shape.rect ? shape.rect.x + shape.rect.width / 2 : (shape.circle ?? shape.ellipse).x;
    const centerY = shape.rect ? shape.rect.y + shape.rect.height / 2 : (shape.circle ?? shape.ellipse).y;
    context.translate(centerX, centerY);
    context.rotate(shape.rotationDegrees * Math.PI / 180);
    context.translate(-centerX, -centerY);
  }
  context.beginPath();
  if (shape.rect && shape.outline==='triangle') {
    const r=shape.rect;
    context.moveTo(r.x,r.y);context.lineTo(r.x+r.width,r.y);context.lineTo(r.x+r.width/2,r.y+r.height);context.closePath();
  }
  else if (shape.rect) context.rect(shape.rect.x, shape.rect.y, shape.rect.width, shape.rect.height);
  else if (shape.circle) context.arc(shape.circle.x, shape.circle.y, shape.circle.radius, 0, Math.PI * 2);
  else if (shape.ellipse) context.ellipse(shape.ellipse.x, shape.ellipse.y, shape.ellipse.radiusX, shape.ellipse.radiusY, 0, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = lineWidth;
    context.stroke();
  }
  if (shape.circle?.neckRadius) {
    context.beginPath();context.arc(shape.circle.x,shape.circle.y,shape.circle.neckRadius,0,Math.PI*2);context.stroke();
  }
  context.restore();
}

function drawFloor(zone) {
  context.fillStyle = MATERIALS[zone.material] || "#7f8992";
  context.fillRect(zone.rect.x, zone.rect.y, zone.rect.width, zone.rect.height);
  context.fillStyle = "rgba(255,255,255,0.05)";
  const firstGridX = Math.ceil(zone.rect.x / GRID_SIZE) * GRID_SIZE;
  const firstGridY = Math.ceil(zone.rect.y / GRID_SIZE) * GRID_SIZE;
  for (let x = firstGridX; x < zone.rect.x + zone.rect.width; x += GRID_SIZE) context.fillRect(x, zone.rect.y, 1, zone.rect.height);
  for (let y = firstGridY; y < zone.rect.y + zone.rect.height; y += GRID_SIZE) context.fillRect(zone.rect.x, y, zone.rect.width, 1);
}

function drawWalls() {
  context.fillStyle = SHAPES.wall;
  for (const wall of layers.architecture.wallSegments) context.fillRect(wall.rect.x, wall.rect.y, wall.rect.width, wall.rect.height);
  for (const column of layers.architecture.columns) context.fillRect(column.rect.x, column.rect.y, column.rect.width, column.rect.height);
}

function drawWindowsAndDoors() {
  for (const window of layers.architecture.windows) {
    context.fillStyle = "#a7d7ee";
    context.fillRect(window.rect.x, window.rect.y, window.rect.width, window.rect.height);
    context.strokeStyle = "#344b60";
    context.lineWidth = 2;
    context.strokeRect(window.rect.x, window.rect.y, window.rect.width, window.rect.height);
  }
  context.strokeStyle = "#68a5e7";
  context.lineWidth = 2;
  for (const door of layers.architecture.doors) {
    const portal = door.portal;
    context.strokeRect(portal.x + 1, portal.y + 1, Math.max(1, portal.width - 2), Math.max(1, portal.height - 2));
    context.fillStyle = "#68a5e7";
    context.beginPath();
    context.arc(door.hinge.x, door.hinge.y, 3, 0, Math.PI * 2);
    context.fill();
  }
}

function fixtureColor(fixture) {
  if (fixture.kind === "storage" || fixture.kind === "bookcase" || fixture.kind === "shelf" || fixture.kind === "cupboard") return SHAPES.storage;
  if (fixture.kind === "counter" || fixture.kind === "sink") return SHAPES.counter;
  if (fixture.kind === "bath" || fixture.kind === "bathroom" || fixture.kind === "shower" || fixture.kind === "toilet") return "#d4dce1";
  if (fixture.kind === "drying-rack") return "#e8eef4";
  if (fixture.kind === "stove") return "#404952";
  return SHAPES.fixture;
}

function furnitureColor(item) {
  if (item.kind === "dog-bed") return SHAPES.dogBed;
  if (item.kind === "bed") return SHAPES.bed;
  if (item.kind === "sofa" || item.kind === "chair" || item.kind === "ottoman") return SHAPES.chair;
  if (item.kind === "table" || item.kind === "tables" || item.kind === "desk") return "#a78365";
  if (item.kind === "rug") return "#74677a";
  return SHAPES.furniture;
}

// Simple overhead symbols keep sanitary fittings and wall-mounted storage
// recognisable while using the same footprints as collision and the audit.
function drawFixtureDetail(fixture) {
  const r=fixture.rect;
  if (!r) return;
  context.save();
  if (fixture.rotationDegrees) {
    context.translate(r.x + r.width / 2, r.y + r.height / 2);
    context.rotate(fixture.rotationDegrees * Math.PI / 180);
    context.translate(-r.x - r.width / 2, -r.y - r.height / 2);
  }
  context.translate(r.x,r.y);
  const w=r.width,h=r.height;
  context.strokeStyle="#536879";
  context.fillStyle="#f1f6f8";
  context.lineWidth=1.5;
  const line=(x1,y1,x2,y2)=>{context.beginPath();context.moveTo(x1,y1);context.lineTo(x2,y2);context.stroke();};
  const oval=(x,y,rx,ry)=>{context.beginPath();context.ellipse(x,y,rx,ry,0,0,Math.PI*2);context.fill();context.stroke();};
  if(fixture.kind==='toilet' && fixture.cistern==='north') {
    context.fillRect(w*.08,0,w*.84,h*.25);context.strokeRect(w*.08,0,w*.84,h*.25);
    oval(w/2,h*.62,w*.40,h*.33);
    context.beginPath();context.ellipse(w/2,h*.62,w*.23,h*.18,0,0,Math.PI*2);context.stroke();
  } else if(fixture.kind==='toilet') {
    const cisternEast=/^(lucy|master|bathroom)/.test(fixture.id);
    context.fillRect(cisternEast?w*.76:0,h*.08,w*.24,h*.84);
    context.strokeRect(cisternEast?w*.76:0,h*.08,w*.24,h*.84);
    oval(cisternEast?w*.39:w*.61,h/2,w*.33,h*.40);
    context.beginPath();context.ellipse(cisternEast?w*.39:w*.61,h/2,w*.18,h*.23,0,0,Math.PI*2);context.stroke();
  } else if(fixture.kind==='sink') {
    oval(w/2,h/2,w*.34,h*.32);
    line(w*.78,h*.35,w*.78,h*.65);
    line(w*.78,h/2,w*.65,h/2);
  } else if(fixture.kind==='bath') {
    context.beginPath();context.roundRect(w*.07,h*.12,w*.86,h*.76,Math.min(w,h)*.28);context.fill();context.stroke();
    oval(w*.13,h/2,2,2);
  } else if(fixture.kind==='shower') {
    context.strokeRect(3,3,w-6,h-6);
    line(3,3,w-3,h-3);line(w-3,3,3,h-3);
    oval(w/2,h/2,3,3);
  } else if(fixture.kind==='drying-rack') {
    context.strokeRect(2,2,w-4,h-4);
    for(let x=7;x<w-3;x+=7)line(x,3,x,h-3);
  } else if(fixture.kind==='coat-hooks') {
    line(0,3,w,3);
    for(let x=6;x<w;x+=12){line(x,3,x,h*.55);context.beginPath();context.arc(x+3,h*.55,3,0,Math.PI);context.stroke();}
  } else if(fixture.kind==='towel-rail') {
    line(2,0,2,h);line(w-2,0,w-2,h);
    for(let y=5;y<h;y+=9)line(2,y,w-2,y);
  } else if(fixture.kind==='counter'||fixture.kind==='cupboard'||fixture.builtIn) {
    if(w>h){for(let x=38;x<w;x+=38)line(x,2,x,h-2);}
    else {for(let y=38;y<h;y+=38)line(2,y,w-2,y);}
    if(fixture.worktopFeature==='sink') {
      oval(w/2,h/2,Math.min(w*.22,14),Math.min(h*.22,14));
      line(w*.5,h*.25,w*.5,h*.4);
    } else if(fixture.worktopFeature==='hob') {
      const hw=Math.min(w-8,40),hh=Math.min(h-8,42),hx=(w-hw)/2,hy=(h-hh)/2;
      context.fillStyle='#2b343d';context.fillRect(hx,hy,hw,hh);
      context.strokeStyle='#cad3da';
      for(const x of [.27,.73])for(const y of [.27,.73]){
        context.beginPath();context.arc(hx+hw*x,hy+hh*y,Math.min(hw,hh)*.16,0,Math.PI*2);context.stroke();
      }
    }
  }
  context.restore();
}

function drawStaticEntities(renderFurniture = furniture, renderFixtures = fixedFixtures) {
  for (const item of renderFurniture.filter(e=>e.kind==="rug")) fillRectShape(item, furnitureColor(item), "#394652", 2);
  for (const fixture of renderFixtures.filter(e=>e.visible!==false).sort((a,b)=>(a.kind==="shower"?-1:0)-(b.kind==="shower"?-1:0))) {
    context.save();
    if (fixture.areaOnly) context.globalAlpha=0.25;
    if (!['coat-hooks','towel-rail','drying-rack'].includes(fixture.kind)) {
      fillRectShape(fixture, fixtureColor(fixture), "#394652", 2);
    }
    drawFixtureDetail(fixture);
    context.restore();
    if (fixture.kind === "stairs") {
      const r=fixture.rect;
      context.strokeStyle="#657584";
      context.lineWidth=1;
      context.beginPath();
      // 90 cm tread depth; the remaining enclosure depth is its two guards.
      const inset=(r.height-fixture.flightDepthCm*0.75)/2;
      for(let i=1;i<12;i++){
        const x=r.x+i*r.width/12;
        context.moveTo(x,r.y+inset);context.lineTo(x,r.y+r.height-inset);
      }
      context.stroke();
    }
  }
  for (const item of renderFurniture.filter(e=>e.kind!=="rug")) fillRectShape(item, furnitureColor(item), "#394652", 2);
}

function drawConcealmentZones() {
  for (const zone of layers.concealmentZones) {
    const items = concealedItemsIn(zone);
    const isHideZone = Boolean(zone.allowsHiding);
    if (!isHideZone && !items.some((item) => item.state === "revealed")) continue;
    const furniture = furnitureById.get(zone.furnitureId);
    if (!furniture?.rect) continue;

    const r = furniture.rect, cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const angle = (furniture.rotationDegrees ?? 0) * Math.PI / 180;
    context.save();
    context.translate(cx, cy); context.rotate(angle); context.translate(-cx, -cy);
    context.beginPath(); context.rect(r.x, r.y, r.width, r.height); context.clip();
    context.translate(cx, cy); context.rotate(-angle); context.translate(-cx, -cy);
    fillRectShape({ rect: zone.traversalRect, rotationDegrees: zone.traversalRect.rotationDegrees },
      isHideZone ? "rgba(26, 93, 88, 0.62)" : "rgba(19, 33, 43, 0.62)");
    context.restore();

    const pulse = 0.5 + Math.sin(performance.now() / 230) * 0.15;
    context.save();
    context.setLineDash([5, 4]);
    context.strokeStyle = isHideZone ? `rgba(129, 241, 204, ${pulse})` : `rgba(112, 209, 244, ${pulse})`;
    context.lineWidth = 2;
    if (zone.entryRegion) {
      fillRectShape({ rect: zone.entryRegion, rotationDegrees: zone.entryRegion.rotationDegrees }, 'transparent', context.strokeStyle);
    } else {
      context.beginPath();
      context.arc(zone.entryPoint.x, zone.entryPoint.y, zone.entryRadius, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
    context.fillStyle = isHideZone ? "#c6ffe9" : "#d6f5ff";
    context.font = "800 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const labelX = zone.entryRegion ? zone.entryRegion.x + zone.entryRegion.width / 2 : zone.entryPoint.x;
    const labelY = zone.entryRegion ? zone.entryRegion.y - 9 : zone.entryPoint.y + zone.entryRadius + 10;
    context.fillText(isHideZone ? "SPACE • HIDE" : "SPACE • CRAWL", labelX, labelY);
  }
}

function drawLabels(view, renderedFurnitureById = furnitureById) {
  const labelSize = Math.max(11, 15 / view.scale * 0.62);
  context.font = `800 ${labelSize}px system-ui, sans-serif`;
  context.fillStyle = "rgba(20, 31, 42, 0.8)";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const zone of layers.architecture.floorZones) {
    if (zone.rect.width < 130 || zone.rect.height < 90) continue;
    if (editingFurniture && context.measureText(zone.label).width > zone.rect.width - 8) continue;
    context.fillText(zone.label, zone.rect.x + zone.rect.width / 2, zone.rect.y + 20);
  }
  const bed = renderedFurnitureById.get("broichan-bed");
  context.font = `800 ${labelSize * 0.8}px system-ui, sans-serif`;
  context.fillStyle = "#782f42";
  context.fillText("BROICHAN'S BED", bed.rect.x + 20, bed.rect.y + 64);
}

function drawRestrictedWing() {
  if (!tuning.lornaEnabled || state.lorna) return;
  for (const region of restrictedRegions) {
    if (region.shape.type !== "rect") continue;
    context.save();
    context.fillStyle = "rgba(213, 94, 75, 0.075)";
    context.fillRect(region.shape.x, region.shape.y, region.shape.width, region.shape.height);
    context.strokeStyle = "rgba(255, 158, 118, 0.72)";
    context.lineWidth = 2;
    context.setLineDash([8, 6]);
    context.strokeRect(region.shape.x, region.shape.y, region.shape.width, region.shape.height);
    context.setLineDash([]);
    context.font = "800 12px system-ui, sans-serif";
    context.fillStyle = "rgba(255, 218, 194, 0.92)";
    context.textAlign = "center";
    context.fillText("RESTRICTED BEDROOM WING", region.shape.x + region.shape.width / 2, region.shape.y + region.shape.height - 18);
    const boundary = region.permittedBoundary;
    context.strokeStyle = "#ffd080";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(boundary.portal.x, boundary.portal.y);
    context.lineTo(boundary.portal.x + boundary.portal.width, boundary.portal.y);
    context.stroke();
    context.restore();
  }
  for (const watcher of watchers) {
    const watcherState = state.watcherStates[watcher.id];
    if (!watcherState) continue;
    context.save();
    const coneHalfAngle = watcher.sight.fieldOfViewRadians / 2;
    const nearRange = 150;
    context.fillStyle = "rgba(255, 213, 93, 0.18)";
    context.strokeStyle = "rgba(255, 227, 130, 0.84)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(watcherState.position.x, watcherState.position.y);
    context.arc(
      watcherState.position.x,
      watcherState.position.y,
      nearRange,
      Math.atan2(watcherState.facing.y, watcherState.facing.x) - coneHalfAngle,
      Math.atan2(watcherState.facing.y, watcherState.facing.x) + coneHalfAngle,
    );
    context.closePath();
    context.fill();
    context.stroke();
    context.setLineDash([8, 5]);
    context.beginPath();
    context.moveTo(watcherState.position.x, watcherState.position.y);
    context.lineTo(
      watcherState.position.x + watcherState.facing.x * watcher.sight.range,
      watcherState.position.y + watcherState.facing.y * watcher.sight.range,
    );
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "#fff0ae";
    context.beginPath();
    context.arc(watcherState.position.x, watcherState.position.y, 10, 0, Math.PI * 2);
    context.fill();
    context.font = "800 10px system-ui, sans-serif";
    context.textAlign = "left";
    context.fillText("LORNA • PATROL", watcherState.position.x + 14, watcherState.position.y + 4);
    context.restore();
  }
}

function drawStorageDestination(destination) {
  const isActive = [state.player.carryingId, state.james?.carryingId].some(id =>
    id && state.looseItems.find(item => item.id === id)?.correctStorageId === destination.id);
  const wasRejected = state.lastRejectedDestinationId === destination.id;
  context.save();
  context.translate(destination.position.x, destination.position.y);
  context.strokeStyle = wasRejected ? "#ff7278" : isActive ? "#f1f8b5" : "#8ee089";
  context.fillStyle = wasRejected ? "rgba(220, 63, 77, 0.45)" : isActive ? "rgba(188, 229, 107, 0.4)" : "rgba(91, 184, 103, 0.26)";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, destination.radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.fillStyle = "#eaf9e3";
  context.font = "800 9px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(wasRejected ? "WRONG" : destination.shortLabel, 0, 1);
  context.restore();
}

function drawItemToken(item, compact = false, renderContext = context) {
  const size = compact ? 8 : item.radius;
  renderContext.fillStyle = item.color;
  renderContext.strokeStyle = "#1b607f";
  renderContext.lineWidth = 2;
  renderContext.beginPath();
  if (item.type === "mug") {
    renderContext.arc(-1, 0, size * 0.68, 0, Math.PI * 2);
    renderContext.fill();
    renderContext.stroke();
    renderContext.beginPath();
    renderContext.arc(size * 0.62, 0, size * 0.42, -Math.PI / 2, Math.PI / 2);
    renderContext.stroke();
  } else if (item.type === "shoe") {
    renderContext.moveTo(-size * 0.92, -size * 0.68);
    renderContext.lineTo(-size * 0.18, -size * 0.58);
    renderContext.lineTo(size * 0.14, size * 0.05);
    renderContext.lineTo(size * 0.92, size * 0.24);
    renderContext.quadraticCurveTo(size * 1.08, size * 0.62, size * 0.58, size * 0.72);
    renderContext.lineTo(-size * 0.7, size * 0.55);
    renderContext.closePath();
    renderContext.fill();
    renderContext.stroke();
  } else if (item.type === "towel") {
    renderContext.rect(-size * 0.82, -size * 0.82, size * 1.64, size * 1.64);
    renderContext.fill();
    renderContext.stroke();
    renderContext.beginPath();
    renderContext.moveTo(-size * 0.65, size * 0.35);
    renderContext.lineTo(size * 0.65, size * 0.35);
    renderContext.stroke();
  } else {
    const height = item.type === "book" ? size * 1.4 : size * 1.15;
    renderContext.rect(-size, -height / 2, size * 2, height);
    renderContext.fill();
    renderContext.stroke();
    if (item.type === "book") {
      renderContext.beginPath();
      renderContext.moveTo(0, -height / 2);
      renderContext.lineTo(0, height / 2);
      renderContext.stroke();
    }
  }
}

function drawCarriedItemIcon(item) {
  const width = carriedIcon.width;
  const height = carriedIcon.height;
  carriedIconContext.setTransform(1, 0, 0, 1, 0, 0);
  carriedIconContext.clearRect(0, 0, width, height);
  carriedIconContext.save();
  carriedIconContext.translate(width / 2, height / 2);
  carriedIconContext.scale(1.45, 1.45);
  drawItemToken(item, false, carriedIconContext);
  carriedIconContext.restore();
}

function drawLooseItem(item) {
  if (item.state === "stored" || item.state === "carried" || item.state === "hidden") return;
  context.save();
  context.translate(item.position.x, item.position.y);
  context.rotate(Math.PI / 8);
  if (item.state === "revealed") {
    context.globalAlpha = 0.84;
    context.strokeStyle = "#75d9ff";
    context.lineWidth = 2;
    context.setLineDash([4, 3]);
    context.beginPath();
    context.arc(0, 0, item.radius + 8, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
  }
  drawItemToken(item);
  context.restore();
}

function drawSniffPulse() {
  if (state.sniffPulse <= 0) return;
  const progress = 1 - state.sniffPulse / 0.65;
  context.save();
  context.strokeStyle = `rgba(132, 224, 255, ${0.7 * (1 - progress)})`;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(state.player.x, state.player.y, 28 + progress * 82, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawStunStars(player) {
  if (player.impactRecovery <= 0) return;
  const phase = performance.now() / 210;
  context.save();
  context.fillStyle = "#ffe06a";
  context.strokeStyle = "#805b18";
  context.lineWidth = 1.2;
  for (let starIndex = 0; starIndex < 3; starIndex += 1) {
    const angle = phase + starIndex * (Math.PI * 2 / 3);
    const starX = player.x + Math.cos(angle) * 25;
    const starY = player.y - 19 + Math.sin(angle) * 7;
    context.beginPath();
    for (let pointIndex = 0; pointIndex < 10; pointIndex += 1) {
      const pointAngle = -Math.PI / 2 + pointIndex * Math.PI / 5 + angle * 0.25;
      const radius = pointIndex % 2 === 0 ? 5 : 2.2;
      const x = starX + Math.cos(pointAngle) * radius;
      const y = starY + Math.sin(pointAngle) * radius;
      if (pointIndex === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.stroke();
  }
  context.restore();
}

function drawBroichan() {
  const { player } = state;
  const isCrawling = Boolean(player.crawlSpaceId);
  const pose = actionPose(player.action);
  context.save();
  if (state.family?.attackRemaining > 0) {
    // A small braced, shaking attack pose; the physical body stays collision-safe.
    context.translate(Math.sin(state.animationTime * 33) * 1.5, Math.cos(state.animationTime * 29));
  }
  drawBroichanGlory(context, { player, pose, time: state.animationTime });
  const anchors = drawBroichanBody(context, { player, pose, time: state.animationTime });

  const carried = state.looseItems.find((item) => item.id === player.carryingId);
  if (carried) {
    const carriedPose = playerCarriedItemPose();
    context.save();
    context.translate(carriedPose.position.x, carriedPose.position.y);
    context.rotate(Math.atan2(carriedPose.direction.y, carriedPose.direction.x));
    drawItemToken(carried, true);
    context.restore();
  }

  context.restore();
  drawStunStars(player);

  context.fillStyle = "#f2f8fb";
  context.font = "700 12px system-ui, sans-serif";
  context.textAlign = "center";
  const playerLabel = state.family?.attackRemaining > 0
    ? "BROICHAN • ATTACKING HOOVER"
    : player.impactRecovery > 0
    ? "BROICHAN • STUNNED"
    : player.forcedReturn ? "BROICHAN • RETURNING" : isCrawling ? "BROICHAN • CRAWLING"
      : pose.kind === "bumtache" ? "BUM-TACHE!" : pose.kind === "sweep" ? "TAIL SWEEP"
        : pose.kind === "fart" ? "FART!" : "BROICHAN";
  const labelHeight = pose.kind === "bumtache" ? 48 : player.impactRecovery > 0 ? 38 : 28;
  context.fillText(playerLabel, player.x, player.y - labelHeight);
}

function drawOverlay(metrics) {
  context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
  if (state.status === 'opening') {
    context.fillStyle = 'rgba(20, 28, 35, 0.75)';
    context.fillRect(metrics.width / 2 - 90, 12, 180, 25);
    context.fillStyle = '#f6f2db';
    context.textAlign = 'center';
    context.font = '700 13px system-ui, sans-serif';
    context.fillText('A MOMENT EARLIER', metrics.width / 2, 29);
    return;
  }
  if (state.status === "playing" || state.status === 'mission-cue') return;
  if (state.ending?.kind === 'kisses') {
    drawKissesEnding(context, metrics.width, metrics.height, state.ending.elapsed);
    return;
  }
  context.fillStyle = "rgba(8, 13, 19, 0.64)";
  context.fillRect(0, 0, metrics.width, metrics.height);
  context.textAlign = "center";
  context.fillStyle = state.status === "success" ? "#d7f5be" : "#ffd3d6";
  context.font = "800 26px system-ui, sans-serif";
  context.fillText(state.status === "success"
    ? scenario === "james" ? "EVERYTHING PUT AWAY" : scenario === "girls" ? "LEGO TIDIED"
      : scenario === 'cats' ? 'ALL CATS HELPED' : "HOUSE READY"
    : "LEVEL FAILED", metrics.width / 2, metrics.height / 2 - 12);
  context.fillStyle = "#f0f5f9";
  context.font = "500 15px system-ui, sans-serif";
  context.fillText("Press R or Restart to try again.", metrics.width / 2, metrics.height / 2 + 18);
}

function draw() {
  const metrics = canvasMetrics();
  const view = viewFor(metrics);
  context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
  context.clearRect(0, 0, metrics.width, metrics.height);
  context.fillStyle = "#2a333b";
  context.fillRect(0, 0, metrics.width, metrics.height);
  withWorldTransform(metrics, view);
  for (const zone of layers.architecture.floorZones) drawFloor(zone);
  for (const transition of layers.architecture.floorTransitions) drawFloor(transition);
  drawWalls();
  drawWindowsAndDoors();
  if (editingFurniture) {
    const draftItems = new Map(placementStore.items().map(item => [item.id, item]));
    drawStaticEntities(layers.furniture.map(item => draftItems.get(item.id) ?? item),
      layers.fixedFixtures.map(item => draftItems.get(item.id) ?? item));
    drawLabels(view, draftItems);
    editorUI?.draw(context);
    return;
  }
  drawStaticEntities();
  if (state.furnitureRestoration) drawLivingRoomFurniture(context, { set: state.furnitureRestoration, time: state.animationTime });
  drawConcealmentZones();
  drawRestrictedWing();
  drawLabels(view);
  for (const destination of layers.storageDestinations) drawStorageDestination(destination);
  for (const item of state.looseItems) drawLooseItem(item);
  if (state.girls) drawGirlsEncounter(context, { encounter: state.girls, time: state.animationTime,
    solids, furnitureItems: [...furniture, ...fixedFixtures] });
  if (state.james) drawJames(context, { james: state.james, items: state.looseItems, time: state.animationTime,
    drawItem: (item, targetContext) => drawItemToken(item, true, targetContext) });
  if (state.cats) drawCats(context, { system: state.cats, time: state.animationTime,
    furnitureItems: [...furniture, ...fixedFixtures] });
  if (state.lorna) drawLornaHousehold(context, { lorna: state.lorna, time: state.animationTime });
  if (state.family) drawFamily(context, { family: state.family, time: state.animationTime, items: state.looseItems,
    drawItem: (item, targetContext) => drawItemToken(item, true, targetContext) });
  drawBroichan();
  drawSniffPulse();
  drawOverlay(metrics);
}

function frame(timestamp) {
  if (state.lastTimestamp === null) state.lastTimestamp = timestamp;
  const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
  state.lastTimestamp = timestamp;
  if (state.ending?.kind === 'kisses' && state.status === 'success') {
    state.animationTime += dt;
    state.ending.elapsed += dt;
  }
  update(dt);
  updateHud();
  draw();
  requestAnimationFrame(frame);
}

function normaliseKey(key) {
  const lower = key.toLowerCase();
  return ["w", "a", "s", "d"].includes(lower) ? lower : null;
}

function setControlsOpen(open) {
  if (open) { choir.stop(); broichanCall.stop(); }
  clearMovementKeys();
  controlsPanel.hidden = !open;
  if (!open) canvas.focus?.({ preventScroll: true });
  controlsToggle.setAttribute("aria-expanded", String(open));
  controlsToggle.setAttribute("aria-label", open ? "Hide controls" : "Show controls");
  updateHud();
}

function toggleDebugTimer() {
  state.debugTimerFrozen = !state.debugTimerFrozen;
  const resumed = !state.debugTimerFrozen;
  setMessage(
    resumed
      ? "Debug timer resumed. Returning to play."
      : "Debug timer frozen. Lorna can still spot Broichan and force a return.",
  );
  if (resumed) {
    setControlsOpen(false);
  } else {
    updateHud();
  }
}

function setLornaEnabled(enabled) {
  tuning.lornaEnabled = enabled;
  lornaEnabledInput.checked = enabled;
  if (!enabled && state.player.forcedReturn) {
    state.player.forcedReturn = null;
    state.player.velocity = { x: 0, y: 0 };
    state.player.wasSprinting = false;
    clearMovementKeys();
  }
  // Switching to practice after a tolerance failure makes the current level usable.
  if (!enabled && state.status === "failure") state.status = "playing";
  saveTuning();
  setMessage(state.family
    ? enabled ? 'Tolerance pressure and the taxi deadline resume. Lorna remains busy cooking.' : 'Practice: tolerance pressure and the taxi deadline are paused. Lorna remains busy cooking.'
    : enabled ? "Lorna enabled. Patrol and tolerance rules restored." : "Lorna off. Free practice — adjust wood friction in Controls.");
  updateHud();
}

function setJamesToleranceSeconds(seconds) {
  if (!Number.isFinite(seconds)) return;
  tuning.jamesToleranceSeconds = Math.max(5, Math.min(600, Math.round(seconds)));
  jamesToleranceSecondsInput.value = String(tuning.jamesToleranceSeconds);
  if (scenario === "james") {
    state.toleranceFullLoadSeconds = tuning.jamesToleranceSeconds;
    const remainingItems = requiredItems().length - completedItems().length;
    state.toleranceDrainRate = toleranceForState({
      remainingItems,
      originalItems: state.originalItemCount + (state.family ? 1 : 0) + (state.furnitureRestoration?.jobs.length ?? 0),
      originalTime: state.originalTime,
      failureThreshold: state.toleranceThreshold,
      fullLoadSeconds: state.toleranceFullLoadSeconds,
      currentTolerance: state.tolerance,
    }).drainRate;
  }
  saveTuning();
  updateHud();
}

function cancelCharacterAction() {
  if (!state.player.action || state.player.action.release !== null) return;
  if (state.player.action.kind === "sweep" && state.player.action.held) {
    // T owns the tailward heading while held. Return the nose to that same
    // heading when the player lets go, even after backing with WASD.
    state.player.facing = { ...state.player.action.targetFacing };
  }
  state.player.action = releaseAction(state.player.action);
  choir.stop();
  setMessage("Broichan is back on the job.");
}

function performCharacterAction(kind, { held = false } = {}) {
  if (state.family?.attackRemaining > 0) {
    setMessage('Broichan is occupied attacking the hoover.');
    return;
  }
  if (editingFurniture || state.status !== "playing" || !controlsPanel.hidden) return;
  if (state.girls?.cuddledBy && kind !== "fart") {
    setMessage(state.girls.cuddleRemaining !== null
      ? 'Broichan is caught in a three-second cuddle. She’ll let him go soon.'
      : 'Broichan is held in the cuddle. Fart to wriggle free.');
    return;
  }
  if (girlsRestrainingPlayer(state.girls) && kind !== 'fart') {
    setMessage('A girl has hold of Broichan and will release him at the edge of the play circle.');
    return;
  }
  if (!canPerformAction(state.player)) {
    setMessage(state.player.crawlSpaceId ? "Broichan needs to come out before striking a pose." : "Let Broichan get back on his paws first.");
    return;
  }
  if (kind === "fart" && !girlsFartAvailable(state.girls)) {
    setMessage(state.girls?.cuddledBy
      ? 'Broichan is caught in a three-second cuddle. She’ll let him go soon.'
      : 'Farting becomes available when the girls get the Lego out.');
    return;
  }
  if (kind === "fart" && state.girls.fartSupply <= 0) {
    setMessage("Broichan has no farts left. Press R to retry the prototype.");
    return;
  }
  if (state.player.action?.kind === kind && state.player.action.release === null) {
    if (held && kind === "sweep" && !state.player.action.held) {
      state.player.action = { ...state.player.action, held: true };
      for (const press of movementPresses.values()) press.eligible = false;
    }
    return;
  }
  choir.stop();
  cancelTapSteps();
  // Audio is unlocked by the input gesture; it sounds only at the visual reveal.
  void choir.unlock();
  if (held) {
    for (const press of movementPresses.values()) press.eligible = false;
  } else {
    clearMovementKeys();
  }
  state.player.velocity = { x: 0, y: 0 };
  state.player.wasSprinting = false;
  state.player.action = startAction(kind, state.player, { held });
  const actionMessage = {
    bumtache: "Behold the bum-tache…",
    sweep: "Broichan looks back and sweeps with his tail.",
    fart: "Broichan braces himself…",
  }[kind];
  setMessage(kind === "sweep" && state.girls?.playCircle && girlsBlockingLegoSweep(state.girls) > 0
    ? "The girls are still playing here. Broichan needs to clear the space before sweeping."
    : actionMessage);
  updateHud();
}

function toggleCharacterSound() {
  choir.setMuted(!choir.muted);
  broichanCall.setMuted(choir.muted);
  soundToggle.textContent = choir.muted ? "Sound off" : "Sound on";
  soundToggle.setAttribute("aria-pressed", String(!choir.muted));
}

function toggleInfoPanels() {
  const showing = document.querySelector('.play-area').classList.toggle('show-info-panels');
  infoToggle.setAttribute('aria-pressed', String(showing));
  infoToggle.setAttribute('aria-label', showing ? 'Hide character details' : 'Show character details');
}

window.addEventListener("keydown", (event) => {
  if (editingFurniture) return;
  // During play, Space always belongs to Broichan, including when the help
  // button still has keyboard focus. Suppress the browser's button click.
  if (event.code === "Space" && controlsPanel.hidden) {
    event.preventDefault();
    heldKeys.add('space');
    if (!event.repeat) useDogAction();
    return;
  }
  // Native form keys are appropriate only while the settings are visible.
  if (!controlsPanel.hidden && ((["INPUT", "SELECT", "TEXTAREA"].includes(event.target?.tagName) &&
       !["h", "escape"].includes(event.key.toLowerCase())) ||
      (event.code === "Space" && event.target?.tagName === "BUTTON"))) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const actionKind = { b: "bumtache", t: "sweep", f: "fart" }[event.key.toLowerCase()];
  if (actionKind) {
    event.preventDefault();
    if (!event.repeat) performCharacterAction(actionKind, { held: actionKind === "sweep" });
    return;
  }
  const key = normaliseKey(event.key);
  if (event.key === "Shift") {
    event.preventDefault();
    heldKeys.add("shift");
    for (const press of movementPresses.values()) press.eligible = false;
  }
  if (key) {
    event.preventDefault();
    beginMovementPress(key);
  }
  if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    resetGame();
  }
  if (event.key.toLowerCase() === "q") {
    event.preventDefault();
    if (!event.repeat) dropCarriedItem();
  }
  if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) useDogAction();
  }
  if (event.key.toLowerCase() === "h") {
    event.preventDefault();
    if (!event.repeat) setControlsOpen(controlsPanel.hidden);
  }
  if (event.key.toLowerCase() === "i") {
    event.preventDefault();
    if (!event.repeat) toggleInfoPanels();
  }
  if (event.key === "Escape") setControlsOpen(false);
});

window.addEventListener("keyup", (event) => {
  if (editingFurniture) return;
  if (event.code === "Space" && controlsPanel.hidden) {
    event.preventDefault();
    heldKeys.delete('space');
  }
  if (event.key.toLowerCase() === "t" && state.player.action?.kind === "sweep" && state.player.action.held) {
    event.preventDefault();
    cancelCharacterAction();
  }
  const key = normaliseKey(event.key);
  if (event.key === "Shift") heldKeys.delete("shift");
  if (key) {
    endMovementPress(key);
  }
});

canvas.addEventListener("wheel", (event) => {
  if (editingFurniture || !controlsPanel.hidden) return;
  event.preventDefault();
  setCameraZoom(cameraZoomFromScroll(state.cameraZoom, event.deltaY));
}, { passive: false });

window.addEventListener("blur", () => {
  if (editingFurniture) return;
  clearMovementKeys();
  cancelTapSteps();
  cancelCharacterAction();
  choir.stop();
  broichanCall.stop();
});
for (const button of actionButtons) {
  button.addEventListener("click", () => {
    performCharacterAction(button.dataset.dogAction);
    button.blur();
  });
}
soundToggle.addEventListener("click", toggleCharacterSound);
restartButton.addEventListener("click", resetGame);
dropButton.addEventListener("click", dropCarriedItem);
debugTimerToggle.addEventListener("click", toggleDebugTimer);
woodFrictionInput.addEventListener("input", () => {
  const value = Number(woodFrictionInput.value);
  if (!Number.isFinite(value)) return;
  tuning.woodFriction = Math.max(0.25, Math.min(6, value));
  saveTuning();
  updateHud();
});
jamesToleranceSecondsInput.addEventListener("change", () => setJamesToleranceSeconds(Number(jamesToleranceSecondsInput.value)));
lornaEnabledInput.addEventListener("change", () => setLornaEnabled(lornaEnabledInput.checked));
controlsToggle.addEventListener("click", () => setControlsOpen(controlsPanel.hidden));
controlsClose.addEventListener("click", () => setControlsOpen(false));
infoToggle.addEventListener("click", toggleInfoPanels);
missionHintButton.addEventListener("click", requestMissionHint);

for (const button of document.querySelectorAll(".move-button")) {
  const key = button.dataset.key;
  const press = (event) => {
    event.preventDefault();
    beginMovementPress(key);
    button.setPointerCapture?.(event.pointerId);
  };
  const release = (event) => {
    event.preventDefault();
    endMovementPress(key, event.type === "pointerup");
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
  // Pointer controls share immediate walking and release-only tap detection.
}

ensurePlaytestSpawn();
// Offline engine regressions provide a minimal DOM; browser UI mounts in the real document.
if (document.createElement) {
  editorUI = mountFurnitureEditor({ document, window, canvas, baseline: LEVEL_DATA, store: placementStore,
    onMode: setFurnitureEditing, onApply: applyFurnitureLayout, getPlayView: () => viewFor(canvasMetrics()) });
  if (query.get('edit') === '1') editorUI.setMode(true);
}
updateHud();
requestAnimationFrame(frame);
