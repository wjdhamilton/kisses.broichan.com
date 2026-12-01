import { HOOVER_BARK_STORY, HOOVER_CHALLENGE, barkAtHoover, hooverAttackPose, hooverHoldsPlayer } from './hoover-attack.js?v=3-controller';
import { startFartFright, cancelFartFright, updateFartFright, fartFrightPose } from './fart-fright.js?v=5-full-turn';
import { reactHouseholdToFart } from './household-fart.js?v=9-hoover-signposts';
import { characterNames } from './character-names.js?v=3-stilton-followups';
import { uncoveredPlayerPoints, crawlCoverRect } from './concealment-sight.js?v=10-neck-turn';
import { insideCrawlRect, bedCrawlFits } from './bedroom-desks.js?v=2-character-fart';
import { createSceneRenderer, SHAPES } from './scene-renderer.js?v=112-hall-chest';
import { createGameHud } from './game-hud.js?v=60-kitchen-dialogue';
import { createGamepadInput } from './gamepad-input.js?v=6-opening-signpost';
import { mountGameInput } from './game-input.js?v=14-guest-countdown';
import { createRuntimeWorld, makeWorldSolids } from './runtime-world.js?v=7-sofa-approach';
import { BUILTIN_JUMP_BLOCKS, createPlacementStore, applyFurniturePlacements, furnitureLocalPoint, furnitureLocalVector, furnitureOrigin, positionedFurniture, placeJamesEncounter } from "./furniture-placements.js?v=120-ground-collision";
import { localSeatFront } from './house-finishes.js?v=10-seat-front';
import { DEFAULT_PLACEMENTS } from "./furniture-defaults.js?v=125-depositories";
import { mountFurnitureEditor } from "./furniture-editor.js?v=121-ground-collision";
import { entityCollider, circleTouchesSolid, sweptCircleTouchesSolid, contactNormal, localPoint, worldVector } from "./collision-geometry.js?v=5-sofa-approach";
import { createNavigationQueue } from './navigation-queue.js?v=2-result-expiry';
import { createRouteSearch } from './navigation-search.js?v=3-route-admission';
import { createNavigationPortals, createGapRefinementRegions } from './navigation-portals.js?v=1';
import { isRoutePending, routePoints } from './navigation-result.js?v=1';
import { createTrafficCoordinator } from './traffic-coordinator.js?v=2-corridor-passing';
import { advanceLocomotion } from "./broichan-locomotion.js?v=12-startled-hop";
import { JUMP_CONFIG, planJump, advanceJump } from './broichan-jump.js?v=3-two-metres';
import { furnitureLandingAt, furnitureOutsideDistance, rebukeFurnitureLanding } from './furniture-jump-rebuke.js?v=5-seated-gaze';
import { TAP_STEP_SECONDS, beginTapStep, advanceTapStep, heldMovement, releasedTapDistance } from "./movement-input.js?v=3-immediate-walk";
import { BUMTACHE_DISPLAY_DURATION, FART_EMIT_TIME, actionPose, advanceAction, canPerformAction, releaseAction, startAction } from "./broichan-actions.js?v=14-sweep";
import { broichanAnchors, sweepTailGeometry } from "./broichan-renderer.js?v=43-hall-chest";
import { JAMES_RECRUITMENT, createJames, updateJames, updateJamesOpening, reactJamesToReveal, requestJamesBedroomWatch, isJamesWatchingBedrooms, reactJamesToBedroomSighting, finishJamesBedroomReturn, callJamesFromGirl } from "./james-recruitment.js?v=50-kitchen-dialogue";
import { claimItem, releaseItem, storeItem, itemTouchesDestination } from "./item-ownership.js?v=4-target-contact";
import { JAMES_ENCOUNTER, createJamesScenarioItems, jamesScenario } from "./james-scenario.js?v=8-tidy-art";
import { GIRLS_PROTOTYPE, beginLucyCall, cancelPendingLucyCall, beginPlayCirclePush, createGirlsEncounter, requestGirlsLego, advanceLegoTip, emitFart, girlsInFartRange, girlsFartAvailable, girlsBlockingLegoSweep, girlsRestrainingPlayer, legoRemaining, lucyCallAvailability, roomItemsRemaining, legoPathClear, sweepLego, updateGirls, updatePlayCirclePush } from "./girls-encounter.js?v=77-sweep";
import { girlsScenario } from "./girls-scenario.js?v=30-depositories";
import { CAT_PROTOTYPE, activeCatFurnitureSpot, shooCatsFromFurniture, blockingCats, createCatSystem, ensureCollisionSafeCatSpawns, floorCats, nervousCatNearPlayer, reactPlayerToCats, updateCats, seededCatRandom } from "./cat-system.js?v=21-lego-chair-cat";
import { CAT_FURNITURE_ELIGIBLE_IDS, SHARED_CAT_FURNITURE_IDS, catsScenario, placeCatsScenario } from "./cats-scenario.js?v=13-november-layout";
import { createFamily, familyActors, updateFamily, reactPaToReveal, reactGrandmaToReveal, rugItemsRemaining, hooverPosition } from "./family-system.js?v=30-immediate-reprieve";
import { familyScenario, createFamilyScenarioItems, createHouseholdClutter, prepareFamilyItems } from "./family-scenario.js?v=15-oxford";
import { COTTAGE_CHEESE, SPILL_MESSAGE, createCottageCheese, tipCottageCheese, nearestCheesePatch, updateCottageCheese, cottageLickWave } from './cottage-cheese.js?v=5-entry-time';
import { MASTER_DINNER_LINE, MASTER_SPILL_LINE, MISTRESS_YUK, MISTRESS_SPILL_LINE, MISTRESS_POTS_LINE,
  KITCHEN_DELIVERY, createKitchenDelivery, dinnerPotPosition } from './kitchen-delivery.js?v=9-kitchen-dialogue';
import { bedroomStealthConfig, createBedroomStealth, createRetrievalItem, retrievalDestination, bedroomGirlSighting } from './bedroom-stealth.js?v=19-tidy-art';
import { isSightBlocked } from './visibility.js?v=1';
import { createStoryStore } from './story-content.js?v=11-stilton-art';
import { createStoryPlanStore } from './story-plan.js?v=6-stilton-art';
import { createStoryProgress, syncStoryTask, syncStoryEvents, syncOptionalStoryTask, completeStoryTask, advanceStoryPanel,
  skipStoryPanels, replayStoryTask, requestStoryHint, storyTaskGuidance, updateStoryDelay } from './story-progress.js?v=6-lego-signpost';
import { createCatChallenge, updateCatChallenge, reactLucyToCatChallengeReveal,
  catChallengeGuidance, CAT_CHALLENGE_STORY } from './cat-challenge.js?v=9-target-body';
import { LIVING_ROOM_STORY_CONTENT, LIVING_ROOM_CHECKPOINT_CONTENT, livingRoomStoryGuidance } from './living-room-story.js?v=7-tidy-rug';
import { LEGO_STILTON_CONFIG, createLegoChapter, canSearchHamper, searchStiltonHamper, chooseStiltonHamperItem,
  updateLegoChapter, addStiltonFog, legoChapterGuidance } from './lego-stilton.js?v=24-stilton-wait';
import { LEGO_STILTON_STORY_CONTENT } from './lego-stilton-story.js?v=13-hamper';
import { createStiltonAudio } from './stilton-audio.js?v=20-volume-mixer';
import { mountVolumeMixer } from './volume-mixer.js?v=1';
import { mountStoryUI } from './story-ui.js?v=19-hamper';
import { createLornaHousehold } from "./lorna-household.js?v=10-character-labels";
import { createLivingRoomFurniture, restoreLivingRoomFurniture, furnitureOnRug,
  planRugFurnitureMove, rugFurnitureSweepClear } from "./living-room-furniture.js?v=10-ground-collision";
import { createLivingRoomMission, updateLivingRoomMission, requestLivingRoomHint, jamesRecruitmentBlock, createHouseholdSequence, updateHouseholdSequence, HOUSEHOLD_SEQUENCE, LIVING_ROOM_CHAPTER_CONFIG } from "./living-room-mission.js?v=13-opening-refusal";
import { createBumtacheAudio } from "./bumtache-audio.js?v=4-volume-mixer";
import { createBroichanCallAudio } from "./broichan-call-audio.js?v=7-volume-mixer";
import { createCircusMusic } from './circus-music.js?v=11-volume-mixer';
import { cameraZoomFromScroll, clampCameraZoom } from "./camera-zoom.js?v=2-player-centred";
import { furnitureWithPlayabilityOverrides } from "./playability-overrides.js?v=3-source-plan";
import { LEVEL_DATA } from "./level-data.js?v=134-depositories";
import { PLAYER_MASS_KG, SPRINT_SPEED, WALK_SPEED, SNIFF_SPEED, nextVelocity, nextMovementFacing } from "./movement-physics.js?v=92-running-turns";
import { DIRECT_IMPACT_BOUNCE_SECONDS, DIRECT_IMPACT_RECOVERY_SECONDS, IMPACT_RESPONSE_MIN_SPEED, collisionResponse, walkingSlide } from "./collision-response.js?v=67-full-speed-stun";
import { crawlDepth, crawlSpeedAtDepth, furnitureDepthRange, inwardDistanceFromEntry, nextCrawlMotion,  } from "./crawl-physics.js?v=69-consistent-controls-1";
import { beginRestrictedReturn, detectionAt, findForcedReturnRoute, initialWatcherState, isInRestrictedRegion, isPlayerControlLocked, nextWatcherPatrolStep, nextForcedReturnStep } from "./restricted-wing.js?v=7-shared-search";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const progressValue = document.querySelector("#progress-value");
const statusText = document.querySelector("#status-text");
const restartButton = document.querySelector("#restart-button");
const dropButton = document.querySelector("#drop-button");
const debugTimerToggle = document.querySelector("#debug-timer-toggle");
const woodFrictionInput = document.querySelector("#wood-friction");
const woodFrictionValue = document.querySelector("#wood-friction-value");
const lornaEnabledInput = document.querySelector("#lorna-enabled");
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
const musicToggle = document.querySelector('#music-toggle');
const characterReadout = document.querySelector("#character-readout");
const jamesReadout = document.querySelector("#james-readout");
const girlsReadout = document.querySelector("#girls-readout");
const catsReadout = document.querySelector("#cats-readout");
const familyReadout = document.querySelector("#family-readout");
const missionStrip = document.querySelector("#mission-strip");
const missionTitle = document.querySelector("#mission-title");
const missionHint = document.querySelector("#mission-hint");
const missionHintButton = document.querySelector("#mission-hint-button");
const missionLocationButton = document.querySelector('#mission-location-button');
const missionContext = document.querySelector('#mission-context');
const entryClock = document.querySelector('#guest-entry-clock');
const entryTime = document.querySelector('#guest-entry-time');
const entryClockLabel = document.querySelector('#guest-clock-label');
const entryClockNote = document.querySelector('#guest-clock-note');
const entryClockStart = document.querySelector('#guest-clock-start');
const catChallengeStrip = document.querySelector('#cat-challenge-strip');
const catChallengeTitle = document.querySelector('#cat-challenge-title');
const catChallengeHint = document.querySelector('#cat-challenge-hint');
const catChallengeHintButton = document.querySelector('#cat-challenge-hint-button');
const cameraZoomOutput = document.querySelector("#camera-zoom");
const choir = createBumtacheAudio();
const broichanCall = createBroichanCallAudio();
const circusMusic = createCircusMusic();
const stiltonAudio = createStiltonAudio();
let volumeMixer = null;

let placementStorage;
try { placementStorage = window.localStorage; } catch { /* Export remains available. */ }
const query = new URLSearchParams(window.location.search);
const scenario = query.get("scenario");
const girlsPosition = query.get("position") ?? "reading";
const inspectionTub = scenario === 'girls' && girlsScenario(girlsPosition).legoTub;
const layoutBaseline = inspectionTub
  ? { ...LEVEL_DATA, layers: { ...LEVEL_DATA.layers, legoTub: inspectionTub } } : LEVEL_DATA;
const placementStore = createPlacementStore(layoutBaseline, placementStorage, DEFAULT_PLACEMENTS, {
  defaultCatFurnitureIds: SHARED_CAT_FURNITURE_IDS,
  eligibleCatFurnitureIds: CAT_FURNITURE_ELIGIBLE_IDS,
});
let activeLevel = applyFurniturePlacements(layoutBaseline, placementStore.applied);
let { layers } = activeLevel;
const { world } = LEVEL_DATA;
let editingFurniture = false;
let editorUI = null;
const runtimeWorld = createRuntimeWorld(layers);
const navigationQueue = createNavigationQueue({ budgetMs: 2, maxSteps: 256, now: () => performance.now() });
const navigationPortalFactories = new Map();
let navigationGapRegions = new Map();
let navigationOriginRevisions = new WeakMap();
const scentGeometry = new WeakMap();
let navigationFallbackRetries = new WeakMap();
const traffic = createTrafficCoordinator({ getId: actorId });
const trafficPaths = new Map();
const trafficRoutineRegions = new WeakMap();
let trafficFrame = 0;
let trafficFrameSeconds = 0;
let { furniture, furnitureById, fixedFixtures, fixturesById, concealmentById, solids } = runtimeWorld.geometry;
function refreshRuntimeWorld(nextFurniture = furniture, nextFixedFixtures = fixedFixtures) {
  navigationQueue.clear();
  navigationPortalFactories.clear();
  navigationGapRegions.clear();
  navigationOriginRevisions = new WeakMap();
  navigationFallbackRetries = new WeakMap();
  traffic.clear();
  trafficPaths.clear();
  ({ furniture, furnitureById, fixedFixtures, fixturesById, concealmentById, solids } = runtimeWorld.rebuild(layers, {
    furniture: nextFurniture, fixedFixtures: nextFixedFixtures,
  }));
}
const restrictedRegions = layers.restrictedRegions ?? [];
const watchers = layers.detectionGeometry?.watchers ?? [];
const hallChestIds = ['back-corridor-chest-a', 'back-corridor-chest-b'];
// Focused mechanics inspections keep their original flow. Story can be opted
// into on any setup; ordinary play includes it by default.
const storyEnabled = query.get('story') === 'on' || (!scenario && query.get('story') !== 'off');
const storyStore = createStoryStore(placementStorage);
// Authoring describes proposed work for the programmer. It is never consumed
// by the mission state machine or live story progression.
const storyPlanStore = createStoryPlanStore(placementStorage, { legacyContent: storyStore.draft });
let storyUI = null;
const requestedStage = query.get('stage');
const startAtStilton = !scenario && requestedStage === 'stilton';
const missionStartRank = scenario ? 0 : ['rug', 'furniture', 'lego', 'stealth', 'hoover', 'grandma']
  .indexOf(startAtStilton ? 'lego' : requestedStage) + 1;
const hasFocusedGirlsObjectives = scenario === 'girls' || scenario === 'cats';
const hasLivingRoomMission = !scenario || scenario === 'living-room';
const hasBedroomStealth = !scenario || scenario === 'stealth';
const hasFamily = hasLivingRoomMission || hasBedroomStealth || scenario === 'grandma-pa';
const hasNormalLucy = hasFamily;
const jamesPosition = query.get("position") ?? "passage";
const ordinaryGirlsSetup = missionStartRank < 3 ? 'houseOpening' : missionStartRank === 3 ? 'houseLego' : 'houseCats';
const girlsSetup = !scenario ? ordinaryGirlsSetup : hasNormalLucy ? 'houseCats' : scenario === 'cats' ? 'cats' : girlsPosition;
let jamesEncounter = placeJamesEncounter(jamesScenario(jamesPosition), LEVEL_DATA, placementStore.applied);
let jamesConfig = scenario === "james" ? jamesEncounter : placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, placementStore.applied);
let girlsConfig = buildGirlsConfig(girlsSetup);
let activeCatsConfig;
const TUNING_STORAGE_KEY = "kisses-movement-tuning-v3";
const tuning = { woodFriction: 3.35, lornaEnabled: false, soundMuted: false };
try {
  const saved = JSON.parse(window.localStorage?.getItem(TUNING_STORAGE_KEY) ?? "null");
  const previousV2 = JSON.parse(window.localStorage?.getItem("kisses-movement-tuning-v2") ?? "null");
  const previous = saved ?? previousV2 ?? JSON.parse(window.localStorage?.getItem("kisses-movement-tuning-v1") ?? "null");
  const savedGrip = saved ?? previousV2;
  if (typeof saved?.soundMuted === "boolean") tuning.soundMuted = saved.soundMuted;
  if (Number.isFinite(savedGrip?.woodFriction)) tuning.woodFriction = Math.max(0.25, Math.min(6, savedGrip.woodFriction));
  if (typeof previous?.lornaEnabled === "boolean") tuning.lornaEnabled = previous.lornaEnabled;
} catch { /* Practice controls still work when browser storage is unavailable. */ }
setSoundMuted(tuning.soundMuted);
if (scenario === 'grandma-pa') tuning.lornaEnabled = true;
woodFrictionInput.value = String(tuning.woodFriction);
lornaEnabledInput.checked = tuning.lornaEnabled;

function saveTuning() {
  try { window.localStorage?.setItem(TUNING_STORAGE_KEY, JSON.stringify(tuning)); } catch { /* Session-only fallback. */ }
}

// Keep roughly one living-room footprint on screen. The camera only moves
// when Broichan leaves its small central dead zone. The wider edge margin
// leaves room to see a jump ahead without pinning him rigidly to the centre.
const CAMERA_WORLD_WIDTH = 855;
const CAMERA_WORLD_HEIGHT = 630;
const CAMERA_BASE_EDGE_MARGIN = 92;
const CAMERA_DEAD_ZONE_SCALE = 0.35;
const SWEEP_BACKWARD_SPEED = 100;

function clonePoint(value) {
  return { x: value.x, y: value.y };
}

function makeSolids() {
  return makeWorldSolids(layers, furniture, fixturesById);
}
const navigationStaticCache = runtimeWorld.navigationStaticCache;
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
  const base = { ...girlsScenario(position) };
  if (base.legoTub) base.legoTub = layers.legoTub;
  const target = (id, label) => ({ id, label, position: clonePoint(activeLevel.qaSpawns[id]) });
  const seatIds = {
    elizabeth: ['reading-chair', 'elizabeth-bunk', 'dining-chair-west-north'],
    julia: ['living-green-loveseat', 'living-red-recliner', 'julia-bunk'],
    lucy: ['lucy-daybed', 'dining-chair-east-south', 'reading-chair'],
  };
  const seats = Object.fromEntries(Object.entries(seatIds).map(([girlId, ids]) => [girlId,
    ids.map(id => furnitureById.get(id)).filter(item => item && item.visible !== false && !item.areaOnly)
      .map(item => {
        const front = localSeatFront(item);
        return {
          furnitureId: item.id,
          facing: front && furnitureLocalVector(item, front),
          point: furnitureLocalPoint(item, { u: 0.5, v: 0.5 }),
          approaches: [
            { u: 0.5, v: 0, offsetY: -GIRLS_PROTOTYPE.girlRadius - 10 },
            { u: 1, v: 0.5, offsetX: GIRLS_PROTOTYPE.girlRadius + 10 },
            { u: 0.5, v: 1, offsetY: GIRLS_PROTOTYPE.girlRadius + 10 },
            { u: 0, v: 0.5, offsetX: -GIRLS_PROTOTYPE.girlRadius - 10 },
          ].map(anchor => furnitureLocalPoint(item, anchor)),
        };
      })]));
  if (scenario === 'girls' && position === 'reading-chair') {
    const chair = seats.elizabeth.find(seat => seat.furnitureId === 'reading-chair');
    if (chair) {
      const sitter = base.girls.find(girl => girl.id === query.get('girl')) ?? base.girls[0];
      return { ...base, label: 'Red reading chair', instruction: 'Watch her climb into the Red Chair. Press R to replay.',
        girls: [{ ...sitter, spawn: chair.approaches[0], initialMode: 'mischief', messDropCount: 0 }],
        seats: { [sitter.id]: [chair] }, furnitureSitChance: 1, cuddleEnabled: false };
    }
  }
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
    : scenario === 'girls' && ['reading', 'cat-fart'].includes(girlsPosition) ? catsScenario('girls')
      : scenario === 'cats' ? catsScenario('cats') : null;
  const catFurnitureById = new Map([...furniture, ...fixedFixtures].map(item => [item.id, item]));
  const overturned = restoration?.jobs.filter(job => !job.restored) ?? [];
  return base ? placeCatsScenario(base, catFurnitureById, {
    preferredFurnitureIds: placementStore.appliedCatFurnitureIds,
    // Keep Master's sightline clear while this room needs work. Every chosen
    // perch, including his sofa, returns when the room is righted.
    unavailableFurnitureIds: [...overturned.map(job => job.id), ...(overturned.length ? ['living-grey-sofa'] : [])],
    isAccessClear: point => hasFloorAt(
      point.x,
      point.y,
      Math.min(CAT_PROTOTYPE.radius, layers.collisionGeometry.playerRadius),
    ) && !hitsSolid(point.x, point.y, CAT_PROTOTYPE.radius),
  }) : null;
}

const LEGO_CHAIR_CAT = Object.freeze({ catId: 'reading-room-cat', furnitureId: 'reading-chair' });

function hitsSolid(x, y, radius, ignoredSolidIds) {
  return runtimeWorld.hitsSolid(solids, x, y, radius, ignoredSolidIds);
}

function actorId(actor) {
  if (actor === state?.player) return 'player';
  return actor?.id ?? null;
}

function floorActors() {
  const actors = [];
  // Reserve the landing rather than an airborne body on the floor.
  if (state?.player) actors.push({ ...state.player, ...(state.player.jump?.end ?? {}), id: 'player' });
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
  const collision = runtimeWorld.syncSolids(solids);
  const radius = actor.radius ?? 14;
  const onGrid = point.x % 3 === 0 && point.y % 3 === 0;
  const key = onGrid ? `${radius}:${point.x}:${point.y}` : null;
  if (key && navigationStaticCache.has(key)) return navigationStaticCache.get(key);
  const clear = hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius))
    && !collision.hitsSolid(point.x, point.y, radius);
  if (key) navigationStaticCache.set(key, clear);
  return clear;
}

function canAutonomousStand(actor, point, { ignoreActorIds = [] } = {}) {
  return staticActorStand(actor, point) && !dynamicBlockerAt(actor, point, { ignoreActorIds });
}

function actorSegmentClear(actor, from, to, blockers, ignoredSolidIds) {
  const radius = actor.radius ?? 14;
  return !runtimeWorld.syncSolids(solids).sweepHitsSolid(from, to, radius, ignoredSolidIds)
    && !blockers.some(blocker => sweptCircleTouchesSolid(from, to, radius,
      { type: 'circle', x: blocker.x, y: blocker.y, radius: blocker.radius ?? 14 }));
}

function traverseWithBlockers(actor, from, to, blockers) {
  // The sweep checks every floor actor continuously. Only floor coverage
  // and exact static endpoint clearances need the additional samples.
  if (!actorSegmentClear(actor, from, to, blockers)) return false;
  const travel = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(travel / 3));
  for (let step = 1; step <= steps; step += 1) {
    const fraction = step / steps;
    if (!staticActorStand(actor, {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    })) return false;
  }
  return true;
}

function canAutonomousTraverse(actor, from, to, options = {}) {
  const ignored = new Set([actorId(actor), ...(options.ignoreActorIds ?? [])]);
  return traverseWithBlockers(actor, from, to, floorActors().filter(candidate => !ignored.has(candidate.id)));
}

function planActorRoute(actor, target, options = {}) {
  // Offline layout probes retain the synchronous API. Runtime callbacks use
  // requestActorRoute below and share one cooperative frame budget.
  const ignored = new Set([actorId(actor), ...(options.ignoreActorIds ?? [])]);
  const blockers = floorActors().filter(candidate => !ignored.has(candidate.id));
  const walkable = point => staticActorStand(actor, point) && !blockers.some(candidate =>
    Math.hypot(point.x - candidate.x, point.y - candidate.y)
      < (actor.radius ?? 14) + (candidate.radius ?? 14) - 0.001);
  const traversable = (from, to) => traverseWithBlockers(actor, from, to, blockers);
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

function navigationIntent(actor) {
  return JSON.stringify([actor.mode, actor.navigationGeneration ?? 0, actor.roamTargetId,
    actor.catTask?.targetCatId, actor.carriedToRoomCatId, actor.targetItemId,
    actor.targetFurnitureId, actor.carryingId, actor.crawlSpaceId,
    actor.routeTarget?.kind, actor.routeTarget?.furnitureId, actor.routeTarget?.x, actor.routeTarget?.y,
    actor === state?.player ? [Boolean(actor.forcedReturn), actor.forcedReturn?.returnData.watcherId,
      actor.forcedReturn?.returnData.safeReturnPoint?.x, actor.forcedReturn?.returnData.safeReturnPoint?.y] : null]);
}

function requestActorRoute(actor, target, options = {}) {
  if (!target || ![target.x, target.y].every(Number.isFinite)) return { status: 'unreachable' };
  const origin = options.start ?? actor;
  const start = { x: origin.x, y: origin.y };
  const goal = { x: target.x, y: target.y };
  const radius = actor.radius ?? 14;
  const sourceSolids = solids, sourceLength = solids.length;
  const originRevision = navigationOriginRevisions.get(actor) ?? 0;
  const intent = options.trafficKey ?? navigationIntent(actor);
  const ignored = new Set([actorId(actor), ...(options.ignoreActorIds ?? [])]);
  const blockers = floorActors().filter(candidate => !ignored.has(candidate.id))
    .map(candidate => ({ id: candidate.id, x: candidate.x, y: candidate.y, radius: candidate.radius ?? 14 }));
  const zone = options.forcedReturn && actor.crawlSpaceId ? concealmentById.get(actor.crawlSpaceId) : null;
  const ignoredHost = new Set(zone?.ignoredSolidIds ?? (zone ? [zone.furnitureId] : []));
  const reach = options.reach ?? 0, cellSize = options.cellSize ?? 12;
  const refine = options.refine !== false, fineCellSize = options.fineCellSize ?? 2;
  const connector = options.connector ?? 'axis';
  const bounds = options.bounds ?? { x: 0, y: 0, width: world.width, height: world.height };
  const key = JSON.stringify([intent, goal.x, goal.y, radius, reach, cellSize, connector,
    refine, fineCellSize, options.portals !== false,
    bounds.x, bounds.y, bounds.width, bounds.height,
    options.start ? [start.x, start.y] : null, [...ignored].sort(), options.forcedReturn ?? false]);
  let staleSnapshot = false;
  const isCurrent = () => !staleSnapshot && sourceSolids === solids && sourceLength === solids.length
    && (options.trafficKey ? options.isCurrent?.() === true : navigationIntent(actor) === intent
      && (navigationOriginRevisions.get(actor) ?? 0) === originRevision);
  const priority = options.priority ?? (actor === state?.player ? 100
    : ['roaming-to-destination', 'approaching-seat', 'approaching-couch', 'mischief', 'wandering'].includes(actor.mode) ? 0 : 20);
  return navigationQueue.request(actor, key, function* () {
    // Capture the existing geometry revision. Later furniture moves get a
    // new index while this route keeps its original walls and floor actors.
    const collision = runtimeWorld.syncSolids(solids).snapshot;
    const gapRegions = navigationGapRegions;
    const bodyHits = new Map();
    const recordBodyHit = (blocker, point) => {
      if (!blocker.id) return;
      let entry = bodyHits.get(blocker.id);
      if (!entry) { entry = { blocker, points: [] }; bodyHits.set(blocker.id, entry); }
      if (entry.points.length < 8 && !entry.points.some(p => Math.hypot(p.x - point.x, p.y - point.y) < 3)) {
        entry.points.push({ x: point.x, y: point.y });
      }
    };
    const walkable = point => {
      if (options.isAllowed && !options.isAllowed(point)) return false;
      if (!hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius))) return false;
      const insideHost = zone && ((zone.partialBedCrawl ? bedCrawlFits(zone, point, radius)
        : pointInsideRect(point, zone.traversalRect)) || (zone.entryRegion && pointInsideRect(point, zone.entryRegion)));
      if (collision.hitsSolid(point.x, point.y, radius, insideHost ? ignoredHost : undefined)) return false;
      const blocker = blockers.find(body => Math.hypot(point.x - body.x, point.y - body.y) < radius + body.radius - 0.001);
      if (blocker) { recordBodyHit(blocker, point); return false; }
      return true;
    };
    const traversable = (from, to) => {
      if (collision.sweepHitsSolid(from, to, radius, ignoredHost)) return false;
      const blocker = blockers.find(body => sweptCircleTouchesSolid(from, to, radius, { type: 'circle', ...body }));
      if (blocker) {
        const dx = to.x - from.x, dy = to.y - from.y;
        const t = Math.max(0, Math.min(1, ((blocker.x - from.x) * dx + (blocker.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
        recordBodyHit(blocker, { x: from.x + t * dx, y: from.y + t * dy });
        return false;
      }
      return walkable(to);
    };
    const canContinue = () => {
      if (!bodyHits.size) return true;
      const current = new Map(floorActors().map(body => [body.id, body]));
      const cleared = [...bodyHits].some(([id, { blocker, points }]) => {
        // A pursuit keeps its chosen moving target until that query finishes.
        if (id === 'player' && (actor.cuddleChase || actor.pendingChaseRoute)) return false;
        const body = current.get(id);
        if (!body) return true;
        if (Math.hypot(body.x - blocker.x, body.y - blocker.y) < Math.max(8, (radius + blocker.radius) / 2)) return false;
        return points.some(p => Math.hypot(p.x - body.x, p.y - body.y) >= radius + (body.radius ?? 14) + 0.001);
      });
      if (!cleared) return true;
      const retryKey = `${key}:${originRevision}`;
      let retry = navigationFallbackRetries.get(actor);
      const task = trafficTaskToken(actor);
      if (!retry || retry.source !== sourceSolids || retry.length !== sourceLength
        || retry.origin !== originRevision || retry.task !== task) {
        retry = { source: sourceSolids, length: sourceLength, origin: originRevision, task, entries: new Map() };
        navigationFallbackRetries.set(actor, retry);
      }
      // Restart only after a coarse miss, and only twice for this task/goal.
      // Continuous crowd motion must not starve a genuine local refinement.
      const count = retry.entries.get(retryKey) ?? 0;
      if (count >= 2) return true;
      if (!retry.entries.has(retryKey) && retry.entries.size >= 32) retry.entries.delete(retry.entries.keys().next().value);
      retry.entries.delete(retryKey);
      retry.entries.set(retryKey, count + 1);
      staleSnapshot = true;
      return false;
    };
    let factory = navigationPortalFactories.get(cellSize);
    if (!factory) {
      factory = createNavigationPortals({ architecture: layers.architecture,
        collisionGeometry: layers.collisionGeometry,
        bounds: { x: 0, y: 0, width: world.width, height: world.height }, cellSize });
      navigationPortalFactories.set(cellSize, factory);
    }
    const hints = factory.forRadius(radius);
    const gapKey = `${radius}:${cellSize}`;
    const getRefineRegions = function* () {
      const cached = gapRegions.get(gapKey);
      if (cached?.snapshot === collision) return cached.regions;
      const regions = yield* createGapRefinementRegions({ solids: collision.solids, radius, cellSize,
        bounds: { x: 0, y: 0, width: world.width, height: world.height } });
      // Only immutable geometry hints are shared. Every route still checks its
      // own frozen body snapshot and rechecks live bodies during movement.
      if (runtimeWorld.syncSolids(solids).snapshot === collision) {
        gapRegions.set(gapKey, { snapshot: collision, regions });
      }
      return regions;
    };
    return yield* createRouteSearch({ start, target: goal,
      bounds,
      cellSize, reach, connector, isWalkable: walkable, canTraverse: traversable,
      canReachTarget: options.canReachTarget,
      portals: options.portals === false ? [] : hints.portals,
      refineRegions: hints.refineRegions, getRefineRegions, refine, fineCellSize, canContinue });
  }, { isCurrent, priority, consumeFound: true });
}

function trafficTaskToken(actor) {
  // A detour belongs to the chore, not a particular A* result. Replanning a
  // moving pursuit must not revoke right-of-way halfway through a retreat.
  return JSON.stringify([actor.mode, actor.targetItemId, actor.targetFurnitureId,
    actor.carryingId, actor.catTask?.targetCatId, actor.carriedToRoomCatId,
    actor.reservedByLucy, actor.carriedBy, actor.opening?.phase, actor.roamTargetId,
    actor === state?.james ? Boolean(actor.bedroomWatch?.reposition) : null,
    actor.id === 'lucy' && state.girls?.lucyCall?.committed ? state.girls.lucyCall.targetCatId : null,
    actor === state?.player ? [Boolean(actor.forcedReturn),
      actor.forcedReturn?.returnData.safeReturnPoint?.x,
      actor.forcedReturn?.returnData.safeReturnPoint?.y] : null]);
}

function trafficActorEligible(actor) {
  if (actor === state?.player) return Boolean(actor.forcedReturn) && !actor.crawlSpaceId;
  if (actor.id === state?.girls?.playCirclePush?.girlId) return false;
  return !['absent', 'playing', 'cuddling', 'collecting-cat', 'tidying', 'reacting',
    'climbing-onto-seat', 'seated-on-furniture', 'climbing-off-seat',
    'couch-flipping', 'couch-sitting', 'couch-standing-up', 'lounging',
    'cooking', 'helping-lorna', 'chatting', 'visiting', 'finished',
    'resting', 'carried', 'cuddling-in-room', 'busy-in-room', 'hearing-girl-call'].includes(actor.mode)
    && !['household-task', 'watching-bedroom-wing', 'pondering', 'reaction',
      'restoring-furniture'].includes(actor.mode)
    && !actor.onSofaPhone && !actor.carriedBy && !actor.reservedByLucy;
}

function trafficPriority(actor) {
  if (actor === state?.player) return 3;
  if (actor.id === 'lucy' && state.girls?.lucyCall?.committed) return 2;
  if (actor.carryingId || actor.catTask || actor.carriedToRoomCatId) return 2;
  return ['going-to-room', 'going-to-lego', 'returning-to-lego', 'storing',
    'approaching-furniture', 'checking-girl-report'].includes(actor.mode) ? 1 : 0;
}

function trafficAreaAllows(actor, point) {
  if (actor.mode === 'kitchen-delivery') return true;
  const duty = actor === state?.james ? actor.bedroomWatch : null;
  if (duty?.config.kind !== 'household' || duty.report || duty.lastSeen) return true;
  let areas = trafficRoutineRegions.get(duty.config);
  if (!areas) {
    const rooms = [...new Map(duty.config.waypoints.map(waypoint => waypoint.area).filter(Boolean)
      .map(area => [JSON.stringify(area), area])).values()];
    const bridges = layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect);
    const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x
      && a.y < b.y + b.height && a.y + a.height > b.y;
    const routine = [...rooms, ...bridges.filter(bridge => rooms.filter(room => overlaps(bridge, room)).length >= 2)];
    // James starts these rounds on the living-room sofa. While approaching
    // the first permitted room he also needs room to yield on his way in.
    const living = layers.architecture.floorZones.find(zone => zone.id === 'living-room')?.rect;
    const approach = living ? [living, ...bridges.filter(bridge => overlaps(bridge, living)
      && rooms.some(room => overlaps(bridge, room)))] : [];
    areas = { routine, approach };
    trafficRoutineRegions.set(duty.config, areas);
  }
  const includes = (regions, position) => regions.some(area => pointInsideRect(position, area));
  if (!areas.routine.length || includes(areas.routine, point)) return true;
  return !includes(areas.routine, actor) && includes(areas.approach, actor) && includes(areas.approach, point);
}

function canTrafficTraverseStatic(actor, from, to) {
  if (!actorSegmentClear(actor, from, to, [])) return false;
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
  for (let index = 1; index <= steps; index++) {
    const t = index / steps;
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    if (!trafficAreaAllows(actor, point) || !hasFloorAt(point.x, point.y,
      Math.min(actor.radius ?? 14, layers.collisionGeometry.playerRadius))) return false;
  }
  return true;
}

function canTrafficTraverse(actor, from, to) {
  return canTrafficTraverseStatic(actor, from, to) && canAutonomousTraverse(actor, from, to);
}

function advanceTraffic(dt) {
  trafficFrame++;
  trafficFrameSeconds = dt;
  const allActors = floorActors().filter(actor => actor.id !== 'player');
  if (state.player.forcedReturn) allActors.push(state.player);
  const actors = allActors.filter(trafficActorEligible);
  traffic.beginFrame(dt, actors, {
    taskToken: trafficTaskToken,
    canStandStatic: (actor, point) => trafficAreaAllows(actor, point) && staticActorStand(actor, point),
    canTraverseStatic: canTrafficTraverseStatic,
    canStand: canAutonomousStand, canTraverse: canTrafficTraverse,
    hasLineOfSight: (from, to) => !isSightBlocked(from, to, solids),
  });
  for (const [actor, path] of trafficPaths) if (!traffic.valid(actor, path.leaseId)) {
    actor.trafficWaiting = false; actor.trafficYielding = false;
    trafficPaths.delete(actor);
  }
  for (const actor of allActors) {
    const decision = traffic.decision(actor);
    actor.trafficWaiting = Boolean(decision);
    actor.trafficYielding = decision?.kind === 'retreat';
    if (!decision) trafficPaths.delete(actor);
  }
}

function trafficStep(actor, target, dt, speed, reach = 0) {
  if (!trafficActorEligible(actor)) return false;
  if (target && [target.x, target.y].every(Number.isFinite)) {
    const gap = Math.hypot(target.x - actor.x, target.y - actor.y);
    const stop = gap > reach ? {
      x: target.x + (actor.x - target.x) * reach / gap,
      y: target.y + (actor.y - target.y) * reach / gap,
    } : { x: actor.x, y: actor.y };
    const startIndex = actor.routeIndex ?? 0;
    const next = actor.route?.slice(startIndex, startIndex + 8)
      .find(point => Math.hypot(point.x - actor.x, point.y - actor.y) > 0.001);
    // A route may approach the same doorway from opposite sides even when
    // both final chores lie west of it. Advertise the next physical leg.
    const heading = next ? { x: next.x - actor.x, y: next.y - actor.y } : undefined;
    traffic.intent(actor, stop, { speed, heading, priority: trafficPriority(actor),
      movable: actor !== state.player });
  } else if (!traffic.decision(actor) || !traffic.renew(actor)) {
    traffic.intent(actor, actor, { speed: 0 });
  }
  const decision = traffic.decision(actor);
  actor.trafficWaiting = Boolean(decision);
  actor.trafficYielding = decision?.kind === 'retreat';
  if (!decision) return false;
  if (decision.kind === 'wait') return true;
  let path = trafficPaths.get(actor);
  if (!path || path.leaseId !== decision.leaseId) {
    path = { leaseId: decision.leaseId, route: [], index: 0, retry: 0, frame: -1, secondsLeft: 0 };
    trafficPaths.set(actor, path);
  }
  // Family motion can use several simulation substeps. Share the outer frame's
  // time allowance across calls, retaining its full pace at every frame rate.
  if (path.frame !== trafficFrame) {
    path.frame = trafficFrame;
    path.secondsLeft = trafficFrameSeconds;
  }
  const seconds = Math.min(Math.max(0, dt), path.secondsLeft);
  path.secondsLeft -= seconds;
  if (seconds <= 0) return true;
  path.retry = Math.max(0, path.retry - seconds);
  if (!path.route.length) {
    if (path.retry > 0) return true;
    const planned = requestActorRoute(actor, decision.point, {
      trafficKey: `traffic:${decision.leaseId}`,
      isCurrent: () => traffic.valid(actor, decision.leaseId), priority: 3,
      isAllowed: point => trafficAreaAllows(actor, point),
    });
    if (isRoutePending(planned)) return true;
    path.route = routePoints(planned) ?? [];
    path.index = 0;
    if (!path.route.length) { path.retry = 0.25; return true; }
  }
  let budget = Math.max(0, speed * seconds);
  while (path.route[path.index] && budget > 0) {
    for (let skipped = 0; skipped < 4 && path.index + 1 < path.route.length
      && canTrafficTraverse(actor, actor, path.route[path.index + 1]); skipped++) path.index++;
    const waypoint = path.route[path.index];
    const gap = Math.hypot(waypoint.x - actor.x, waypoint.y - actor.y);
    if (gap < 0.000001) { path.index++; continue; }
    const step = Math.min(gap, budget);
    const direction = { x: (waypoint.x - actor.x) / gap, y: (waypoint.y - actor.y) / gap };
    const next = { x: actor.x + direction.x * step, y: actor.y + direction.y * step };
    if (!canTrafficTraverse(actor, actor, next)) {
      path.route = []; path.index = 0; path.retry = 0.2;
      return true;
    }
    if (!path.rebased) {
      // Courtesy moved this actor away from the search's physical origin.
      // Retain the chore, but discard its old frozen-body route snapshot.
      navigationOriginRevisions.set(actor, (navigationOriginRevisions.get(actor) ?? 0) + 1);
      path.rebased = true;
    }
    actor.x = next.x; actor.y = next.y; actor.facing = direction;
    actor.moving = true;
    if (Number.isFinite(actor.travelledDistance)) actor.travelledDistance += step;
    budget -= step;
    if (gap <= step + 0.000001) path.index++;
  }
  return true;
}

function pointInsideRect(point, shape) {
  if (shape.rotationDegrees) point = localPoint(point, { ...shape, type: 'rotated-rect' });
  return point.x >= shape.x && point.x <= shape.x + shape.width &&
    point.y >= shape.y && point.y <= shape.y + shape.height;
}

function distanceToEntry(point, zone) {
  if (zone.entries) return Math.min(...zone.entries.map(entry => distanceToEntry(point, { entryRegion: entry.region })));
  if (!zone.entryRegion) return Math.hypot(zone.entryPoint.x - point.x, zone.entryPoint.y - point.y);
  if (zone.entryRegion.rotationDegrees) point = localPoint(point, { ...zone.entryRegion, type: 'rotated-rect' });
  const nearestX = Math.max(zone.entryRegion.x, Math.min(point.x, zone.entryRegion.x + zone.entryRegion.width));
  const nearestY = Math.max(zone.entryRegion.y, Math.min(point.y, zone.entryRegion.y + zone.entryRegion.height));
  return Math.hypot(point.x - nearestX, point.y - nearestY);
}

function canStandAt(x, y, radius, { ignoredGirlId = null, ignoredActorIds = [],
  allowFurnitureSurface = true, ignoredFurnitureIds = [] } = {}) {
  const activeCrawlSpace = state?.player?.crawlSpaceId
    ? concealmentById.get(state.player.crawlSpaceId)
    : null;
  const insideCrawlTunnel = activeCrawlSpace && (activeCrawlSpace.partialBedCrawl
    ? bedCrawlFits(activeCrawlSpace, { x, y }, radius)
    : pointInsideRect({ x, y }, activeCrawlSpace.traversalRect));
  // The entry strip doubles as the one permitted way back out. It remains
  // data-authored, so crawling cannot leak through another side of furniture.
  const insideCrawlEntry = activeCrawlSpace?.entryRegion && pointInsideRect({ x, y }, activeCrawlSpace.entryRegion);
  if (activeCrawlSpace && !state.player.forcedReturn && !insideCrawlTunnel && !insideCrawlEntry) return false;
  const ignoredSolidIds = insideCrawlTunnel || insideCrawlEntry
    ? new Set(activeCrawlSpace.ignoredSolidIds ?? [activeCrawlSpace.furnitureId])
    : new Set();
  for (const id of ignoredFurnitureIds) ignoredSolidIds.add(id);
  if (allowFurnitureSurface && state?.player?.furnitureSurface) ignoredSolidIds.add(state.player.furnitureSurface.id);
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

function requestGirlRoute(girl, target, options = {}) {
  return requestActorRoute(girl, target, options);
}

function planCatRoute(cat, target, options = {}) {
  if (target.kind === 'furniture-return' && jamesReservesSofa(target.furnitureId)) return null;
  return planActorRoute(cat, target, options);
}

function requestCatRoute(cat, target, options = {}) {
  if (target.kind === 'furniture-return' && jamesReservesSofa(target.furnitureId)) return { status: 'unreachable' };
  return requestActorRoute(cat, target, options);
}

function jamesReservesSofa(id) {
  const james = state?.james;
  return Boolean(james && (james.sofaRest?.sofaId ?? james.opening?.sofaId) === id
    && (james.onSofaPhone || (james.sofaRest && james.recruited && furnitureRemaining() === 0)));
}

function jamesSofaAvailable(id) {
  return state.player.furnitureSurface?.id !== id && state.player.jump?.landingFurnitureId !== id
    && !state.girls?.girls.some(girl => (girl.seat?.furnitureId === id)
    || (state.girls.config.couchAcrobatics?.furnitureId === id && girl.acrobatics))
    && !state.cats?.cats.some(cat => cat.surface === 'furniture'
      && activeCatFurnitureSpot(cat)?.furnitureId === id);
}

function stiltonChallengeOpen() {
  return ['hamper', 'eat'].includes(state.legoChapter?.phase);
}

function playerControlLocked() {
  return stiltonChallengeOpen() || stiltonCleanupActive() || state.legoChapter?.waiting || state.cottageCheese?.retchRemaining > 0 || Boolean(state.player.fartFright) || Boolean(state.player.jump) || isPlayerControlLocked(state.player) || Boolean(state.girls?.cuddledBy)
    || girlsRestrainingPlayer(state.girls) || hooverHoldsPlayer(state.family);
}

function householdFamilyConfig() {
  const config = familyScenario(scenario || 'ordinary', activeLevel);
  if (hasBedroomStealth) {
    const stealth = bedroomStealthConfig(activeLevel);
    config.retrieval = { itemId: stealth.item.id, dialogue: stealth.dialogue, hooverItem: stealth.item };
    if (scenario === 'stealth') {
      Object.assign(config.pa, stealth.inspection.pa);
      config.grandma.arrivalTrigger = null;
      config.grandma.arrivalSeconds = 0;
    }
  }
  return config;
}

function activeStorageDestinations() {
  const destination = retrievalDestination(state.bedroomStealth, state.family);
  return destination ? [...layers.storageDestinations, destination] : layers.storageDestinations;
}

function scenarioMessage(familyConfig) {
  if (hasLivingRoomMission) return 'The cats drove out the fox-demon. Help put the living room right.';
  if (familyConfig) return familyConfig.instruction;
  switch (scenario) {
    case 'james': return jamesEncounter.instruction;
    case 'girls': return girlsConfig.instruction;
    case 'cats': return activeCatsConfig.instruction;
    case 'character': return 'Broichan: B bum-tache · T tail sweep. Move to interrupt a pose.';
    case 'impact': return 'Impact QA scenario.';
    case 'completion': return 'Completion QA scenario: only the hidden shoe remains.';
    case 'restricted': return 'Restricted-wing QA scenario: Broichan starts unseen in the lower bedroom corridor.';
    case 'hide': return "Hide QA scenario: Broichan starts beside Lucy's bed before Mistress enters the corridor.";
    case 'hide-carry': return "Hide-with-item QA scenario: Broichan starts beside Lucy's bed with the loose shoe in his mouth.";
    case 'carry': return 'Carry QA scenario: Broichan starts with the loose shoe in his mouth.';
    default: return activeLevel.qaSpawns[scenario] ? 'House layout review.' : 'Starting at Broichan’s Bed.';
  }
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

function placeGirlsLego(config) {
  if (!config.legoTub) return config;
  const placed = [], radius = GIRLS_PROTOTYPE.legoRadius;
  const playerRadius = layers.collisionGeometry.playerRadius;
  const floorClear = (point, clearance) => hasFloorAt(point.x, point.y, clearance);
  const lego = config.lego.map(piece => {
    const clear = point => {
      // Two extra units keep the rectangular greybox token visibly clear of
      // the solid, and reserve space between neighbouring blocks.
      if (!legoPathClear(point, point, radius + 2, solids, floorClear)
        || placed.some(other => Math.hypot(point.x - other.x, point.y - other.y) < radius * 2 + 2)) return false;
      const dx = config.legoTub.position.x - point.x, dy = config.legoTub.position.y - point.y;
      const length = Math.hypot(dx, dy), direction = { x: dx / (length || 1), y: dy / (length || 1) };
      const travel = Math.max(0, length - config.legoTub.radius - radius);
      const edge = { x: point.x + direction.x * travel, y: point.y + direction.y * travel };
      // Reserve a 26-unit tail-first approach, close enough for real tail
      // contact during the active wag even at 30 fps, plus the dog's body
      // corridor and the block's own clear path. This spacing is provisional.
      const behind = target => ({ x: target.x - direction.x * 26, y: target.y - direction.y * 26 });
      return legoPathClear(point, edge, radius, solids, floorClear)
        && legoPathClear(behind(point), behind(edge), playerRadius, solids, floorClear);
    };
    const position = nearbyClearPoint(piece.position, clear)
      ?? nearbyClearPoint(config.playCircle?.centre ?? config.legoTub.position, clear);
    placed.push(position ?? piece.position);
    return { ...piece, position: position ?? { ...piece.position }, placementBlocked: !position };
  });
  return { ...config, lego };
}

function startGirlsInBedrooms(encounter) {
  encounter.bedroomHoldRemaining = LIVING_ROOM_CHAPTER_CONFIG.girlsBedroomSeconds;
  for (const girl of encounter.girls) {
    const room = layers.architecture.floorZones.find(zone => zone.id === `${girl.id}-bedroom`).rect;
    const preferred = encounter.config.roomRoutes[girl.id].at(-1);
    const { radius } = girl;
    const spawn = nearbyClearPoint(preferred, point =>
      point.x >= room.x + radius && point.x <= room.x + room.width - radius
      && point.y >= room.y + radius && point.y <= room.y + room.height - radius
      && !hitsSolid(point.x, point.y, radius));
    Object.assign(girl, spawn ?? preferred, { mode: 'in-bedroom', leftPlayArea: true });
  }
}

function newState() {
  // Runtime battle damage is rebuilt from the accepted applied homes on restart.
  refreshRuntimeWorld(furnitureWithPlayabilityOverrides(layers.furniture));
  const familyConfig = hasFamily ? householdFamilyConfig() : null;
  const bedroomStealth = hasBedroomStealth ? createBedroomStealth(bedroomStealthConfig(activeLevel)) : null;
  const family = familyConfig ? createFamily(familyConfig) : null;
  const cottageCheese = !scenario ? createCottageCheese() : null;
  const girls = hasFocusedGirlsObjectives || hasNormalLucy ? createGirlsEncounter(placeGirlsLego(girlsConfig)) : null;
  if (!scenario && missionStartRank < 3) startGirlsInBedrooms(girls);
  // The visible Lego start includes its refusal, hamper and first automatic
  // fart. Only starts after this chapter have already earned manual F.
  const legoChapter = !scenario && missionStartRank <= 3 ? createLegoChapter() : null;
  if (legoChapter) {
    girls.fartUnlocked = false;
    girls.catHelpUnlocked = false;
  }
  if (girls && (scenario === 'grandma-pa' || scenario === 'living-room' || scenario === 'stealth')) girls.random = seededCatRandom(9347);
  if (scenario === 'stealth') {
    girls.legoStage = 'out';
    for (const block of girls.lego) block.tidy = true;
    for (const girl of girls.girls) {
      girl.mode = 'mischief'; girl.leftPlayArea = true;
      const setup = bedroomStealth.config.inspection.girls[girl.id];
      if (setup && !hitsSolid(setup.position.x, setup.position.y, girl.radius)) {
        Object.assign(girl, setup.position, { facing: { ...setup.facing },
          wanderPause: bedroomStealth.config.inspection.girlPauseSeconds,
          roamActivityRemaining: bedroomStealth.config.inspection.girlPauseSeconds });
      }
    }
  }
  const impactQa = scenario === "impact";
  const restrictedQa = scenario === "restricted";
  const hideQa = scenario === "hide";
  const hideCarryQa = scenario === "hide-carry";
  const carryQa = scenario === "carry";
  const playerSpawn = clonePoint(scenario === 'stealth' ? bedroomStealth.config.inspection.playerSpawn : scenario === 'living-room' ? jamesConfig.playerSpawn : scenario === 'grandma-pa' ? familyConfig.playerSpawn : scenario === "james" ? jamesEncounter.playerSpawn
    : hasFocusedGirlsObjectives ? girlsConfig.playerSpawn
    : impactQa ? activeLevel.qaSpawns.impact
      : restrictedQa ? activeLevel.qaSpawns.restricted
        : hideQa || hideCarryQa ? activeLevel.qaSpawns.hide
          : activeLevel.qaSpawns[scenario] ?? activeLevel.startingLocation.spawn);
  const inspectionProps = ['completion', 'impact', 'carry', 'hide-carry'].includes(scenario);
  const looseItems = scenario === "james" ? createJamesScenarioItems(jamesEncounter)
    : hasFocusedGirlsObjectives ? [] : layers.looseObjects.filter(item => !item.inspectionOnly || inspectionProps).map((item) => ({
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
  if (bedroomStealth) looseItems.push(createRetrievalItem(bedroomStealth.config));
  if (scenario === 'stealth') {
    // Start after the earlier chores, retaining one rug prop for Grandmaster Pa's gate.
    for (const item of looseItems) {
      if (item.id !== bedroomStealth.config.item.id && item.id !== 'loose-paperback') {
        item.state = 'stored'; item.ownerId = null;
      }
    }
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
    openingSofa: !scenario && !missionStartRank,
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
    if (missionStartRank >= 3) {
      for (const job of furnitureRestoration.jobs) {
        job.restored = true; job.progress = 1;
        furnitureRestoration.runtimeFurniture = furnitureRestoration.runtimeFurniture.map(item => item.id === job.id ? job.homeEntity : item);
      }
    }
    refreshRuntimeWorld(furnitureRestoration.runtimeFurniture);
  }
  activeCatsConfig = buildCatsConfig(furnitureRestoration);
  if (legoChapter) {
    // Start Dusky on a real resolved perch so the girls' immediate Lego
    // handoff never has to wait for a cat to cross the house.
    const cat = activeCatsConfig?.cats.find(candidate => candidate.id === LEGO_CHAIR_CAT.catId);
    const chair = cat?.furnitureRestSpots.find(spot => spot.furnitureId === LEGO_CHAIR_CAT.furnitureId);
    if (chair) cat.initialFurnitureSpotId = chair.id;
  }
  const catObjectiveCount = scenario === 'cats'
    ? (activeCatsConfig?.requiredCatIds?.length ?? activeCatsConfig?.cats?.length ?? 0) : 0;
  const originalItemCount = girls
    && hasFocusedGirlsObjectives
    ? (scenario === 'cats' ? catObjectiveCount : girls.lego.length + roomItemsRemaining(girls))
    : Number(Boolean(cottageCheese)) + looseItems.filter((item) => item.required).length + legoRemaining(girls) + roomItemsRemaining(girls);
  const player = {
    id: 'player',
    ...playerSpawn,
    radius: layers.collisionGeometry.playerRadius,
    facing: scenario === 'stealth' ? { ...bedroomStealth.config.inspection.playerFacing } : scenario === 'living-room' ? { ...jamesConfig.playerFacing } : scenario === 'grandma-pa' ? { ...familyConfig.playerFacing } : scenario === "james" ? { ...jamesEncounter.playerFacing }
      : hasFocusedGirlsObjectives ? { ...girlsConfig.playerFacing } : impactQa ? { x: 1, y: 0 } : { x: 0, y: -1 },
    velocity: impactQa ? { x: 330, y: 0 } : { x: 0, y: 0 },
    massKg: PLAYER_MASS_KG,
    carryingId: impactQa || carryQa || hideCarryQa ? "loose-shoe" : null,
    wasSprinting: impactQa,
    sprinting: false,
    crawlSpaceId: null,
    hallChestCoverId: null,
    jump: null,
    furnitureSurface: null,
    elevation: 0,
    impactRecovery: 0,
    impactBounceRemaining: 0,
    forcedReturn: null,
    action: null,
    fartFright: null, fartFrightCount: 0,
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
    // before the non-interactive sofa repair so Master cannot stall forever.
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
  const sofaRest = (hasLivingRoomMission || scenario === 'stealth') && sofa ? {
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
    ...(hasLivingRoomMission ? !scenario ? LIVING_ROOM_CHAPTER_CONFIG.jamesWork
      : { distractionChance: 0.12, distractionAfterFurniture: 3, distractionLimit: 1 } : {}),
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
    random: (scenario === 'grandma-pa' || scenario === 'living-room' || scenario === 'stealth') ? seededCatRandom(2543) : Math.random,
    positionRandom: (scenario === 'grandma-pa' || scenario === 'living-room' || scenario === 'stealth') ? seededCatRandom(5231) : Math.random }) : null;
  if (scenario === 'stealth' || missionStartRank) {
    Object.assign(james, sofaRest.seatPoint, {
      mode: 'distracted', recruited: scenario === 'stealth' || missionStartRank >= 3,
      onSofaPhone: true, lyingAmount: 1, speech: '', speechRemaining: 0,
    });
    james.sofaRest.complete = scenario === 'stealth' || missionStartRank >= 3;
    james.sofaRest.offSofaPoint = { ...sofaRest.exitCandidates[0] };
    james.facing = { ...sofaRest.seatFacing };
  }
  const lorna = hasFamily ? createLornaHousehold({ fixedFixtures }) : null;
  if (lorna) {
    const occupied = [player, ...(girls?.girls ?? []), ...(james?.mode === 'lounging' ? [] : [james].filter(Boolean))];
    const clear = point => hasFloorAt(point.x, point.y, 12) && !hitsSolid(point.x, point.y, lorna.radius)
      && occupied.every(actor => Math.hypot(point.x - actor.x, point.y - actor.y) >= lorna.radius + actor.radius);
    const spawn = nearbyClearPoint(lorna, clear);
    if (!spawn) throw new Error('No clear kitchen position for Mistress.');
    Object.assign(lorna, spawn);
  }
  const cats = activeCatsConfig ? createCatSystem(activeCatsConfig,
    (scenario === 'grandma-pa' || scenario === 'living-room' || scenario === 'stealth') ? { random: seededCatRandom(6819) } : {}) : null;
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
    chapterFlow: !scenario,
  }) : null;
  if (scenario === 'girls' && girlsPosition === 'cat-fart') {
    const cat = cats?.cats.find(cat => activeCatFurnitureSpot(cat));
    const spot = activeCatFurnitureSpot(cat);
    const point = spot && Array.from({ length: 24 }, (_, index) => ({
      x: spot.perch.x + Math.cos(index * Math.PI / 12) * 100,
      y: spot.perch.y + Math.sin(index * Math.PI / 12) * 100,
    })).find(point => hasFloorAt(point.x, point.y, player.radius) && !hitsSolid(point.x, point.y, player.radius)
      && girls.girls.every(girl => Math.hypot(point.x - girl.x, point.y - girl.y) >= player.radius + girl.radius)
      && !isSightBlocked(point, spot.perch, solids.filter(solid => solid.id !== spot.furnitureId)));
    if (point) {
      Object.assign(player, point, { facing: { x: (spot.perch.x - point.x) / 100, y: (spot.perch.y - point.y) / 100 } });
      cat.activityTimer = 99;
    }
  }
  if (legoChapter) {
    const lobby = layers.architecture.floorZones.find(zone => zone.id === 'boot-lobby').rect;
    const hamper = nearbyClearPoint(legoChapter.hamper, point => point.x >= lobby.x + 25
      && point.x <= lobby.x + lobby.width - 25 && point.y >= lobby.y + 25
      && point.y <= lobby.y + lobby.height - 25 && !hitsSolid(point.x, point.y, 25)
      && [player, lorna, ...girls.girls].filter(Boolean).every(actor =>
        Math.hypot(point.x - actor.x, point.y - actor.y) >= 25 + actor.radius));
    // This prop has no ownership/collision body and never displaces a stored,
    // loose or carried item. Discovery still requires a clear grounded approach.
    if (hamper) legoChapter.hamper = hamper;
  }
  updateLivingRoomMission(livingRoomMission, 0, { james, player, jobs: furnitureRestoration?.jobs ?? [], items: looseItems });
  const openingCamera = playOpening ? {
    x: livingRoom.x + livingRoom.width * 0.55, y: livingRoom.y + livingRoom.height * 0.48,
  } : null;
  return {
    player,
    furnitureRestoration,
    livingRoomMission,
    legoChapter,
    cottageCheese,
    fartFog: [],
    bedroomStealth,
    householdSequence: !scenario ? createHouseholdSequence() : null,
    story: createStoryProgress({ delaySeconds: 1 }),
    legoIntroAt: null,
    introMusicComplete: Boolean(scenario || missionStartRank),
    cameraCue: null,
    camera: clonePoint(openingCamera ?? playerSpawn),
    cameraStart: clonePoint(openingCamera ?? playerSpawn),
    cameraZoom: 1,
    looseItems,
    james,
    openingCamera,
    girls,
    cats,
    sofaGreeting: null,
    catChallenge: !scenario ? createCatChallenge(cats) : null,
    family,
    lorna,
    watcherStates: Object.fromEntries(watchers.map((watcher) => [watcher.id, initialWatcherState(watcher)])),
    originalItemCount,
    status: playOpening ? 'opening' : "playing",
    message: playOpening ? 'A moment before Broichan begins…' : scenarioMessage(familyConfig),
    lastRejectedDestinationId: null,
    pickupBlockedId: null,
    sniffPulse: 0,
    stiltonSniff: null,
    debugTimerFrozen: scenario === 'stealth' || scenario === 'living-room',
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
  gamepadInput.clear();
  state.stiltonSniff = null;
  cancelDogActionPress();
}

function playerMovementInput() {
  const keyboard = heldMovement(heldKeys);
  return keyboard.x || keyboard.y ? keyboard : gamepadInput.movement;
}

function movementHeld() {
  return ['w', 'a', 's', 'd'].some(key => heldKeys.has(key))
    || Boolean(gamepadInput.movement.x || gamepadInput.movement.y);
}

function sniffHeld() {
  return heldKeys.has('c') || gamepadInput.sniff;
}

function cancelDogActionPress() {
  if (cancelPendingLucyCall(state.girls, state.cats)) broichanCall.stop();
}

function canJumpTraverse(from, to) {
  const radius = state.player.radius;
  const vaultable = new Set([...furniture, ...fixedFixtures.filter(item => item.planId)]
    .filter(item => !item.blocksJump && !BUILTIN_JUMP_BLOCKS.includes(item.id)).map(item => item.id));
  if (runtimeWorld.syncSolids(solids).sweepHitsSolid(from, to, radius, vaultable)) return false;
  const girls = new Set(state.girls?.girls.map(girl => girl.id) ?? []);
  if (floorActors().some(actor => actor.id !== 'player' && !girls.has(actor.id)
    && !floorCats(state.cats).some(cat => cat.id === actor.id)
    && sweptCircleTouchesSolid(from, to, radius, { type: 'circle', ...actor }))) return false;
  const samples = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2));
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    if (!hasFloorAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, radius)) return false;
  }
  return true;
}

function beginPlayerJump() {
  if (editingFurniture || storyOverlayPaused() || !controlsPanel.hidden || state.status !== 'playing'
    || state.player.crawlSpaceId || playerControlLocked()) return false;
  const input = playerMovementInput();
  const direction = Math.hypot(input.x, input.y) > 0 ? input : state.player.facing;
  const catClear = (point, margin) => !(state.cats?.cats ?? []).some(cat => cat.surface !== 'carried'
    && Math.hypot(point.x - cat.x, point.y - cat.y) < state.player.radius + cat.radius + margin);
  const occupantsClear = (point, margin) => catClear(point, margin) && humanActors().every(actor =>
    Math.hypot(point.x - actor.x, point.y - actor.y) >= state.player.radius + (actor.radius ?? 17) + margin);
  const jump = planJump({ position: state.player, direction, canTraverse: canJumpTraverse,
    canLand: (point, margin) => occupantsClear(point, margin)
      && canStandAt(point.x, point.y, state.player.radius + margin, { allowFurnitureSurface: false }),
    furnitureAt: (point, margin) => {
      const surface = furnitureLandingAt(point, state.player.radius + margin, [...furniture, ...fixedFixtures]);
      if (!surface || !canStandAt(point.x, point.y, state.player.radius + margin,
        { allowFurnitureSurface: false, ignoredFurnitureIds: [surface.id] })) return null;
      if (!occupantsClear(point, margin)) return null;
      return surface;
    } });
  if (!jump) { setMessage('Broichan needs a clear landing spot to jump.'); return false; }
  launchPlayerJump(jump);
  setMessage('Broichan jumps!');
  return true;
}

function launchPlayerJump(jump) {
  cancelTapSteps(); cancelCharacterAction(); choir.stop(); broichanCall.stop();
  state.player.action = null;
  state.player.jump = jump;
  state.player.facing = { x: (jump.end.x - jump.start.x) / jump.distance, y: (jump.end.y - jump.start.y) / jump.distance };
  state.player.velocity = { x: 0, y: 0 };
  state.player.wasSprinting = false;
}

function humanActors() {
  return [...(state.james ? [state.james] : []), ...(state.girls?.girls ?? []),
    ...familyActors(state.family), ...(state.lorna ? [state.lorna] : [])];
}

function updateFurnitureSupport() {
  const surface = state.player.furnitureSurface;
  if (!surface || state.player.jump) return;
  const host = furnitureById.get(surface.id) ?? fixturesById.get(surface.id);
  const outside = furnitureOutsideDistance(host, state.player);
  if (outside >= state.player.radius) {
    state.player.furnitureSurface = null;
    state.player.elevation = 0;
    return;
  }
  // Walking off an edge lowers the dog over the last body-width of support.
  state.player.elevation = surface.height * Math.max(0, 1 - outside / state.player.radius);
}

// Story observes the existing mission gates. Content cannot recruit actors,
// complete work, change the mission order or award inventory/progress.
function currentStoryTaskId() {
  if (state.status === 'success') return 'finish';
  if (state.livingRoomMission && !state.livingRoomMission.complete) {
    if (state.livingRoomMission.chapterFlow) return state.livingRoomMission.currentSubtaskId ?? 'living-room';
    return state.livingRoomMission.phase === 'rug' ? 'rug' : 'furniture';
  }
  if (state.legoChapter && !['waiting', 'complete'].includes(state.legoChapter.phase)) return state.legoChapter.currentSubtaskId;
  if (state.householdSequence && ['living-room', 'library-gathering', 'library'].includes(state.householdSequence.phase)) return 'lego';
  if (state.bedroomStealth?.phase === 'retrieving') return 'dyson';
  if (state.bedroomStealth?.phase === 'delivered' || state.family?.pa.recruited) {
    return state.family.hoover.mode === 'finished' && state.cottageCheese?.phase !== 'waiting' ? 'finish' : 'hoover';
  }
  if (state.family) return 'family';
  return scenario === 'girls' || scenario === 'cats' ? 'lego' : 'rug';
}

function playableStoryContent() {
  const applied = storyStore.appliedSnapshot;
  // Approved chapter copy is code-owned. Saved live copy and the independent
  // editor brief remain intact; later chapters retain their existing content.
  const livingRoomStory = state.james?.opening ? LIVING_ROOM_STORY_CONTENT : LIVING_ROOM_CHECKPOINT_CONTENT;
  let tasks = state.livingRoomMission?.chapterFlow ? [...livingRoomStory.tasks,
    ...applied.tasks.filter(task => !['rug', 'furniture'].includes(task.id))] : applied.tasks;
  if (state.legoChapter) tasks = [...tasks.filter(task => task.id !== 'lego'), ...LEGO_STILTON_STORY_CONTENT.tasks];
  if (state.family) {
    // Family tasks use live cues. Saved story copy may still contain panels.
    tasks = tasks.map(task => ['family', 'dyson', 'hoover'].includes(task.id)
      ? { ...task, intro: [], completion: [] } : task);
    tasks.push(HOOVER_BARK_STORY);
  }
  return state.catChallenge ? { tasks: [...tasks, CAT_CHALLENGE_STORY] } : { tasks };
}

function storyPanelsPending() {
  return Boolean(state.story.active || state.story.queue.length);
}

function storyOverlayPaused() {
  return storyPanelsPending() || Boolean(storyUI?.paused);
}

function pauseForStory() {
  clearMovementKeys(); cancelTapSteps(); cancelCharacterAction();
  choir.stop(); broichanCall.stop(); stiltonAudio.stop();
  syncMusic();
}

function resumeFromStory() {
  clearMovementKeys(); cancelTapSteps();
  syncMusic();
  if (!storyOverlayPaused() && controlsPanel.hidden) canvas.focus?.({ preventScroll: true });
}

function syncStoryGuidance() {
  if (!storyEnabled || state.status === 'failure') return;
  if (kitchenIntroductionActive() || state.lorna?.kitchenSpeech?.shouting
    || (state.status === 'success' && state.lorna?.kitchenSpeech)) return;
  if (state.status === 'opening' && state.livingRoomMission?.chapterFlow) return;
  const pendingBefore = storyPanelsPending();
  const content = playableStoryContent();
  if (state.livingRoomMission?.chapterFlow || state.legoChapter) syncStoryEvents(state.story,
    [...(state.livingRoomMission?.chapterFlow ? state.livingRoomMission.events : []),
      ...(state.legoChapter?.events ?? [])], content, {
      panelOptions: ({ taskId, type }) => {
        if (state.livingRoomMission?.chapterFlow && state.legoChapter && taskId === 'living-room' && type === 'complete') {
          return { silent: true };
        }
        if (taskId === 'ask-master' && type === 'complete') {
          // Master responds at the start of the reveal. Let the flash play
          // through before the rug panel freezes the scene.
          return { defer: state.player.action?.kind === 'bumtache' };
        }
        if (taskId === 'lego-try' && type === 'start' && state.legoIntroAt !== null) {
          return { defer: state.animationTime + 1e-8 < state.legoIntroAt, delaySeconds: 0 };
        }
      },
    });
  if ((!state.livingRoomMission?.chapterFlow || state.livingRoomMission.complete)
    && (!state.legoChapter || state.legoChapter.phase === 'complete')) {
    syncStoryTask(state.story, currentStoryTaskId(), content);
  }
  if (state.catChallenge) syncOptionalStoryTask(state.story, CAT_CHALLENGE_STORY.id, content, {
    available: state.catChallenge.available && state.status !== 'success',
    complete: state.catChallenge.complete,
  });
  if (state.family) syncOptionalStoryTask(state.story, HOOVER_BARK_STORY.id, content, {
    available: state.family.milestones.hooverStarted,
    complete: state.family.hoover.challenge.successes > 0,
  });
  if (state.status === 'success') completeStoryTask(state.story, content);
  if (!pendingBefore && storyPanelsPending()) pauseForStory();
}

function advanceStory(direction = 1) {
  if (!advanceStoryPanel(state.story, playableStoryContent(), direction)) return;
  syncMusic();
  if (!state.story.active) resumeFromStory();
  storyUI?.render(); updateHud();
}

function skipStory() {
  skipStoryPanels(state.story);
  resumeFromStory(); storyUI?.render(); updateHud();
}

function tryOpeningBumtache() {
  const panel = state.story.active;
  if (state.status !== 'playing' || !state.james?.opening?.complete || editingFurniture || storyUI?.editing || document.hidden
    || !controlsPanel.hidden || panel?.taskId !== 'living-room' || panel.beat !== 'intro' || panel.replay) return false;
  advanceStory();
  performCharacterAction('bumtache');
  return true;
}

function replayCurrentStory(requestedTaskId = currentStoryTaskId()) {
  if (editingFurniture) return false;
  if (!state.story.currentTaskId) syncStoryGuidance();
  if (storyPanelsPending()) return false;
  if (!state.story.seen.includes(`${requestedTaskId}:intro`)) return false;
  const replayed = replayStoryTask(state.story, requestedTaskId, playableStoryContent());
  if (replayed) pauseForStory();
  storyUI?.render(); updateHud();
  return replayed;
}

function currentStoryGuidance() {
  const chapter = legoChapterGuidance(state.legoChapter, state.story, playableStoryContent());
  if (chapter) return chapter;
  if (state.legoChapter?.phase === 'waiting' && state.livingRoomMission?.complete) return {
    title: state.girls.bedroomHoldRemaining > 0 ? 'Living room put right' : 'The girls are going to the Reading Room',
    hint: state.girls.bedroomHoldRemaining > 0 ? 'The girls are still in their bedrooms.'
      : 'Give them room to gather and tip the Lego out. Then try T + WASD at the blocks. F is still locked.',
    hintLevel: 0, taskId: 'lego',
  };
  if (!storyEnabled) return null;
  const taskId = currentStoryTaskId();
  const mission = state.livingRoomMission;
  if (mission?.chapterFlow && !mission.complete) return livingRoomStoryGuidance(state.story, taskId, {
    remainingFurniture: furnitureRemaining(), remainingItems: mission.remainingItems,
    carryingItem: state.looseItems.find(item => item.id === state.player.carryingId),
  });
  return storyTaskGuidance(state.story, taskId, playableStoryContent());
}

function requiredItems() {
  return state.looseItems.filter((item) => item.required);
}

function completedItems() {
  return requiredItems().filter((item) => item.state === "stored");
}

function girlsRemainingItems() {
  return legoRemaining(state.girls) + roomItemsRemaining(state.girls)
    + requiredItems().length - completedItems().length + cheeseRemaining();
}

function catsRemainingForLucy() {
  const required = new Set(state.cats?.requiredCatIds ?? []);
  const handled = new Set(state.cats?.handledCatIds ?? []);
  return [...required].filter(id => !handled.has(id)).length;
}

function cheeseRemaining() {
  return state.cottageCheese && state.cottageCheese.phase !== 'clean' ? 1 : 0;
}

function remainingObjectives() {
  if (scenario === 'cats') return catsRemainingForLucy();
  if (scenario === 'girls') return girlsRemainingItems();
  return girlsRemainingItems()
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
  refreshRuntimeWorld(state.furnitureRestoration.runtimeFurniture);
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

function nextRugFurnitureJob(pa, remaining) {
  return remaining.filter(item => !state.furnitureRestoration?.jobs.some(job => job.id === item.id && !job.restored))
    .flatMap(item => planRugFurnitureMove(item, state.family.config.rug, pa, {
      furniture, solids, isFloorClear: hasFloorAt,
    }))
    .sort((a, b) => a.score - b.score)
    .find(job => canAutonomousStand(pa, job.start) && !pa.deferredFurnitureApproaches.some(approach =>
      approach.id === job.id && Math.hypot(approach.point.x - job.start.x, approach.point.y - job.start.y) < 1));
}

function pushRugFurniture(job, step, { checkOccupants = true } = {}) {
  const item = furnitureById.get(job.id);
  const travelled = job.travelled + step;
  const next = positionedFurniture(item, {
    x: job.origin.x + job.direction.x * travelled,
    y: job.origin.y + job.direction.y * travelled,
  });
  if (checkOccupants && !rugFurnitureSweepClear(item, next, floorActors(), state.looseItems)) return false;
  const before = furnitureOrigin(item), after = furnitureOrigin(next);
  const offset = { x: after.x - before.x, y: after.y - before.y };
  const shift = p => { p.x += offset.x; p.y += offset.y; };
  for (const cat of state.cats?.cats ?? []) {
    if (activeCatFurnitureSpot(cat)?.furnitureId === item.id) shift(cat);
    for (const spot of [...cat.furnitureRestSpots, cat.cuddleFurnitureSpot]) {
      if (spot?.furnitureId !== item.id) continue;
      shift(spot.perch);
      spot.accessPoints.forEach(shift);
    }
  }
  runtimeWorld.moveFurniture(next);
  if (next.collides) navigationGapRegions = new Map();
  return true;
}

function beginMissionCameraCue(target, { kind = 'library', panSeconds = HOUSEHOLD_SEQUENCE.panSeconds,
  prePanSeconds = 0, holdSeconds = HOUSEHOLD_SEQUENCE.holdSeconds, message = HOUSEHOLD_SEQUENCE.libraryPrompt } = {}) {
  state.cameraCue = { kind, elapsed: 0, from: clonePoint(state.camera), target: clonePoint(target), prePanSeconds, panSeconds, holdSeconds };
  state.status = 'mission-cue';
  clearMovementKeys(); cancelTapSteps();
  state.player.action = null; state.player.velocity = { x: 0, y: 0 };
  choir.stop(); broichanCall.stop(); setMessage(message);
}

function showRetrievalLocation({ readPaFirst = false } = {}) {
  const mission = state.bedroomStealth;
  const item = state.looseItems.find(candidate => candidate.id === mission?.config.item.id);
  if (!mission || mission.phase !== 'retrieving' || item?.state !== 'loose' || state.player.forcedReturn) return false;
  mission.locationCueShown = true;
  const introduction = mission.config.introduction;
  beginMissionCameraCue(item.position, { ...introduction, kind: 'retrieval', message: mission.config.dialogue.request,
    prePanSeconds: readPaFirst ? introduction.prePanSeconds : 0 });
  return true;
}

function nearbyHidingZone() {
  if (state.status !== 'playing' || state.player.crawlSpaceId || state.player.furnitureSurface || playerControlLocked()) return null;
  return layers.concealmentZones.find(zone => zone.allowsHiding && !zone.entryBlocked
    && distanceToEntry(state.player, zone) <= zone.entryRadius) ?? null;
}

function updateBedroomMission({ showCue = true } = {}) {
  const mission = state.bedroomStealth;
  if (!mission) return;
  const item = state.looseItems.find(candidate => candidate.id === mission.config.item.id);
  if (mission.phase === 'waiting-for-pa' && state.family.pa.recruited) {
    mission.phase = 'retrieving';
    item.state = 'loose';
    requestJamesBedroomWatch(state.james, mission.config.watch);
    setMessage(mission.config.dialogue.request);
    if (showCue) showRetrievalLocation({ readPaFirst: true });
  }
  if (mission.phase === 'retrieving' && item.state === 'stored') {
    mission.phase = 'delivered';
    mission.deliveries += 1;
    setMessage(mission.config.dialogue.delivered);
  }
}

function updateMission(dt) {
  updateBedroomMission();
  if (state.legoChapter && state.girls) state.girls.catHelpUnlocked = state.legoChapter.phase === 'complete';
  updateCatChallenge(state.catChallenge, { cats: state.cats, unlocked: state.girls?.catHelpUnlocked !== false });
  const mission = state.livingRoomMission;
  const wasComplete = mission?.complete;
  updateLivingRoomMission(mission, dt, {
    james: state.james, player: state.player,
    jobs: state.furnitureRestoration?.jobs ?? [], items: state.looseItems,
  });
  if (mission?.complete && !wasComplete) setMessage('Living room put right! Furniture restored and the loose clutter put away.');
  const sequence = state.householdSequence;
  if (sequence && mission?.complete && state.girls?.legoStage === 'packed') {
    if (state.legoChapter && !sequence.libraryCueShown && state.status === 'playing') {
      sequence.libraryCueShown = true;
      state.girls.bedroomHoldRemaining = 0;
      beginMissionCameraCue(state.girls.config.playCircle.centre, {
        holdSeconds: Infinity, message: 'The girls are rushing into the Reading Room.',
      });
    } else if (state.cameraCue?.kind !== 'library') requestGirlsLego(state.girls);
  }
  const cue = updateHouseholdSequence(sequence, {
    livingRoom: mission, legoRemaining: legoRemaining(state.girls),
    libraryReady: ['tipping', 'out'].includes(state.girls?.legoStage),
    chapterComplete: !state.legoChapter || state.legoChapter.phase === 'complete',
  });
  if (cue === 'library') {
    if (state.legoChapter) setMessage('The girls are getting the Lego out in the Reading Room.');
    else beginMissionCameraCue(state.girls.config.playCircle.centre);
  }
  syncStoryGuidance();
}

function requestMissionHint() {
  if (state.status !== 'playing' || storyOverlayPaused()) return;
  if (storyEnabled || (state.legoChapter && !['waiting', 'complete'].includes(state.legoChapter.phase))) {
    requestStoryHint(state.story, currentStoryTaskId(), playableStoryContent());
    updateHud(); canvas.focus?.({ preventScroll: true }); return;
  }
  if (state.bedroomStealth?.phase === 'retrieving' && showRetrievalLocation()) { updateHud(); return; }
  if (state.householdSequence?.phase === 'library') {
    state.householdSequence.hintLevel = Math.min(2, state.householdSequence.hintLevel + 1);
  } else requestLivingRoomHint(state.livingRoomMission);
  updateMission(0);
  updateHud();
  canvas.focus?.({ preventScroll: true });
}

function setMessage(message, names) {
  state.message = characterNames(message, names);
  statusText.textContent = state.message;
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
  setMessage(`${girl.label} has dropped a ${mess.label} while wandering around.`);
}

function setFurnitureEditing(active) {
  editingFurniture = active;
  choir.stop();
  broichanCall.stop();
  stiltonAudio.stop();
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
  activeLevel = applyFurniturePlacements(layoutBaseline, placements);
  layers = activeLevel.layers;
  refreshRuntimeWorld(furnitureWithPlayabilityOverrides(layers.furniture),
    furnitureWithPlayabilityOverrides(layers.fixedFixtures));
  jamesEncounter = placeJamesEncounter(jamesScenario(jamesPosition), LEVEL_DATA, placements);
  jamesConfig = scenario === 'james' ? jamesEncounter : placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, placements);
  girlsConfig = buildGirlsConfig(girlsSetup);
  activeCatsConfig = buildCatsConfig();
  resetGame();
}

// Fresh ordinary-play starts; inspection scenarios keep their own contracts.
function startSelectedMission() {
  if (!missionStartRank) return;
  state.status = 'playing';
  state.cameraCue = null;
  const { james, girls, family, legoChapter, livingRoomMission: mission } = state;
  if (mission) {
    mission.events = []; mission.currentSubtaskId = null;
    mission.furnitureWorkStarted = false;
    // Later-stage inspection starts do not replay or complete an unplayed
    // chapter. Their existing later-story and gameplay contracts are retained.
    if (missionStartRank >= 3) mission.chapterFlow = false;
  }
  // Stage shortcuts are inspection setups: begin at the selected playable
  // subtask without claiming a fictional refusal in the ordinary opening.
  if (missionStartRank === 1 && mission?.chapterFlow) james.recruitmentRefusals = 1;
  if (missionStartRank >= 2) {
    for (const item of state.looseItems.filter(item => mission.itemIds.includes(item.id))) {
      item.state = 'stored'; item.ownerId = null;
    }
  }
  if (missionStartRank >= 3) {
    james.restoredFurnitureCount = state.furnitureRestoration.jobs.length;
    state.householdSequence.libraryCueShown = true;
  }
  if (missionStartRank >= 4) {
    for (const block of girls.lego) block.tidy = true;
    for (const girl of girls.girls) { girl.mode = 'mischief'; girl.leftPlayArea = true; }
    state.householdSequence.parentsReady = true;
    updateFamily(family, 1 / 60, {
      player: state.player, items: state.looseItems, destinations: layers.storageDestinations, solids,
      canStand: canAutonomousStand, canTraverse: canAutonomousTraverse, planRoute: requestActorRoute,
      arrivalTriggers: { 'library-cleared': true }, pressureRunning: false,
    });
    // Setup is not elapsed play time and spends none of Grandma's reprieve.
    family.elapsed = 0;
  }
  if (missionStartRank >= 5) {
    const [start, next] = family.config.hooverPath;
    const stand = nearbyClearPoint(start, point => canAutonomousStand(family.pa, point));
    if (stand) {
      const length = Math.hypot(next.x - start.x, next.y - start.y) || 1;
      Object.assign(family.pa, stand, { facing: { x: (next.x - start.x) / length, y: (next.y - start.y) / length } });
    }
    family.pa.recruited = true; family.pa.mode = 'seeking'; family.pa.recruitmentCount = 1;
    family.milestones.recruited = true;
    family.grandma.mode = 'to-kitchen';
    updateBedroomMission({ showCue: false });
    const item = state.looseItems.find(item => item.id === state.bedroomStealth.config.item.id);
    Object.assign(item, { state: 'stored', ownerId: null, position: { x: family.pa.x, y: family.pa.y } });
  }
  if (missionStartRank === 6) {
    for (const item of requiredItems()) Object.assign(item, { state: 'stored', ownerId: null });
    for (const girl of girls.girls) girl.messDropRemaining = 0;
    // The post-hoover shortcut starts with Pa's work already done.
    let job = nextRugFurnitureJob(family.pa, furnitureOnRug(furniture, family.config.rug));
    while (job) {
      pushRugFurniture(job, job.length, { checkOccupants: false });
      job = nextRugFurnitureJob(family.pa, furnitureOnRug(furniture, family.config.rug));
    }
    Object.assign(family.hoover, { mode: 'finished', completedCount: 1, progress: 1,
      pathIndex: family.config.hooverPath.length });
    family.hoover.dirt.length = 0;
    family.pa.mode = 'finished';
    Object.assign(family.milestones, { rugCleared: true, warned: true, hooverStarted: true, hooverFinished: true });
    const kitchen = nearbyClearPoint(family.config.grandma.kitchenPoint, p => canAutonomousStand(family.grandma, p));
    if (kitchen) Object.assign(family.grandma, kitchen, { mode: 'helping-lorna' });
    // This late-stage start finds Master fetching supper at the dining table.
    // In an uninterrupted game he walks there from his current household job.
    const pickup = nearbyClearPoint(kitchenDeliveryForHouse().pickup, p => canAutonomousStand(james, p));
    if (pickup) Object.assign(james, pickup, { onSofaPhone: false, lyingAmount: 0, mode: 'seeking' });
  }
  updateMission(0);
  const hamper = legoChapter?.hamper;
  const preferred = missionStartRank === 1 ? sofaGreetingTargets()[0] ?? james.sofaRest.exitCandidates[0]
    : startAtStilton ? { x: hamper.x - 40, y: hamper.y }
    : missionStartRank === 3 ? girls.config.playerSpawn
    : missionStartRank === 4 ? { x: family.pa.x, y: family.pa.y + 60 }
      : missionStartRank === 5 ? family.config.hooverPlayerStart
      : missionStartRank === 6 ? { x: family.grandma.x, y: family.grandma.y + 58 } : state.player;
  const canSpawn = point => canStandAt(point.x, point.y, state.player.radius)
    && (!startAtStilton || canSearchHamper(legoChapter, point, { clear: !isSightBlocked(point, hamper, solids) }));
  const spawn = nearbyClearPoint(preferred, canSpawn)
    ?? (missionStartRank === 1 ? nearbyClearPoint(state.player, canSpawn) : null);
  if (!spawn) throw new Error('No clear starting point for the selected level.');
  const facing = missionStartRank === 1 ? sofaGreetingFacing(spawn)
    : missionStartRank === 3 ? { ...girls.config.playerFacing } : { x: 0, y: -1 };
  Object.assign(state.player, spawn, { facing });
  if (missionStartRank === 3 && !startAtStilton) updateLegoGameplay(0);
  state.camera = clonePoint(spawn); state.cameraStart = clonePoint(spawn);
  if (startAtStilton) {
    const dx = hamper.x - spawn.x, dy = hamper.y - spawn.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0) state.player.facing = { x: dx / distance, y: dy / distance };
    // Put the player beside the same open hamper used in ordinary play.
    legoChapter.phase = 'find';
    searchStiltonHamper(legoChapter, state.player, { onMessage: setMessage });
    if (storyEnabled) {
      const content = playableStoryContent();
      syncStoryTask(state.story, 'lego', content, { silent: true });
      syncStoryEvents(state.story, legoChapter.events, content, { silent: true });
    }
    return;
  }
  setMessage(['', 'Clear the rug.', 'The rug is clear. Catch Master’s eye to get the furniture sorted.',
    'The girls have got the Lego out. Clear the play area and sweep it into its tub.',
    'Grandma and Grandmaster Pa are here. Catch Grandmaster Pa’s eye to begin the bedroom retrieval.',
    'The Dyson is delivered.', 'Listen! That’s the airport taxi at the door.'][missionStartRank]);
}

function resetGame() {
  choir.stop();
  broichanCall.stop();
  stiltonAudio.stop();
  clearMovementKeys();
  state = newState();
  ensurePlaytestSpawn();
  startSelectedMission();
  syncStoryGuidance();
  syncMusic();
  storyUI?.render();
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
  for (const solid of runtimeWorld.syncSolids(solids).touchingSolids(x, y, radius)) {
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
  cancelFartFright(state.player);
  const singleDirection = !movementHeld();
  cancelTapSteps();
  movementPresses.set(key, {
    startedAt: performance.now() / 1000,
    travelled: 0,
    eligible: singleDirection && !(heldKeys.has("shift") || gamepadInput.sprint) && !state.player.action?.held && state.status === "playing"
      && controlsPanel.hidden && !playerControlLocked(),
  });
  heldKeys.add(key);
}

function endMovementPress(key, allowTap = true) {
  const press = movementPresses.get(key);
  movementPresses.delete(key);
  heldKeys.delete(key);
  if (!(heldKeys.has("shift") || gamepadInput.sprint) && !movementHeld()) {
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
    if (state.bedroomStealth?.phase === 'retrieving') tryAutoCrawl(request.direction);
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
  updateCrawlState(direction);
  return true;
}

function moveWalkingFurnitureStep(dx, dy) {
  const { player } = state;
  const requested = { x: player.x + dx, y: player.y + dy };
  if (!hitsSolid(requested.x, requested.y, player.radius)) return false;
  const reach = player.radius + Math.hypot(dx, dy) + 0.001;
  const nearby = runtimeWorld.syncSolids(solids).touchingSolids(player.x, player.y, reach);
  const isFurniture = solid => furnitureById.has(solid.id) || fixturesById.get(solid.id)?.planId;
  if (!nearby.some(solid => isFurniture(solid)
    && circleTouchesSolid(requested.x, requested.y, player.radius, solid))) return false;
  const sweepsSolid = (from, to, solid) => sweptCircleTouchesSolid(from, to, player.radius, solid);
  const clearPath = (from, to) => canPlayerTraverse(from, to, player.radius)
    && !nearby.some(solid => sweepsSolid(from, to, solid));

  // Stop the first part of the step just before contact. The tangent can spend
  // only the remaining motion budget and has to fit past the full collision body.
  const pointAt = fraction => ({ x: player.x + dx * fraction, y: player.y + dy * fraction });
  let clearFraction = 0, blockedFraction = 1;
  for (let probe = 0; probe < 7; probe++) {
    const middle = (clearFraction + blockedFraction) / 2;
    const point = pointAt(middle);
    if (clearPath(player, point)) clearFraction = middle;
    else blockedFraction = middle;
  }
  const blocked = pointAt(blockedFraction);
  const atContact = nearby.filter(solid => sweepsSolid(player, blocked, solid));
  if (!atContact.length || atContact.some(solid => !isFurniture(solid))) return false;

  const contact = pointAt(clearFraction);
  const normal = contactNormalAt(blocked.x, blocked.y, player.radius, { x: dx, y: dy });
  const slide = walkingSlide({ x: dx * (1 - clearFraction), y: dy * (1 - clearFraction) }, normal);
  const next = slide && { x: contact.x + slide.x, y: contact.y + slide.y };
  // A second obstacle, a wall or another character can end the slide.
  const clear = next && clearPath(contact, next);
  Object.assign(player, clear ? next : contact);
  return true;
}

function updatePlayer(dt) {
  state.player.sprinting = false;
  if (state.player.fartFright && !state.player.fartFright.pending && !fartFrightReady()) cancelFartFright(state.player);
  if (state.cottageCheese?.retchRemaining > 0) {
    state.player.velocity = { x: 0, y: 0 };
    cancelTapSteps();
    return;
  }
  if (stiltonChallengeOpen() || state.legoChapter?.waiting || stiltonCleanupActive()) {
    state.player.velocity = { x: 0, y: 0 }; state.player.action = null;
    if (state.legoChapter.waiting) {
      const nearest = state.girls.girls.filter(girl => !girl.leftPlayArea)
        .sort((a, b) => Math.hypot(a.x-state.player.x,a.y-state.player.y)-Math.hypot(b.x-state.player.x,b.y-state.player.y))[0];
      if (nearest) {
        const dx=nearest.x-state.player.x, dy=nearest.y-state.player.y, length=Math.hypot(dx,dy)||1;
        state.player.facing={x:dx/length,y:dy/length};
      }
    }
    if (state.legoChapter.spill) faceStiltonSpill();
    cancelTapSteps(); return;
  }
  if (state.player.jump) {
    const activeJump = state.player.jump;
    const before = { x: state.player.x, y: state.player.y };
    const step = advanceJump(state.player.jump, dt);
    Object.assign(state.player, step.position, { jump: step.jump, elevation: step.height });
    if (step.complete) {
      if (activeJump.stiltonReturn && state.legoChapter?.phase === 'return') state.legoChapter.waiting = true;
      state.player.furnitureSurface = activeJump.landingFurnitureId
        ? { id: activeJump.landingFurnitureId, height: activeJump.landingHeight } : null;
      if (state.player.furnitureSurface) {
        const witnesses = rebukeFurnitureLanding({ player: state.player, furnitureId: activeJump.landingFurnitureId,
          actors: humanActors(), solids });
        const label = furnitureById.get(activeJump.landingFurnitureId)?.label
          ?? fixturesById.get(activeJump.landingFurnitureId)?.label ?? 'furniture';
        setMessage(`Broichan lands on ${label.toLowerCase()}.${witnesses.length ? ' Someone spotted him!' : ''} Press Space to jump down.`);
      }
    }
    state.player.velocity = step.complete || dt <= 0 ? { x: 0, y: 0 }
      : { x: (state.player.x - before.x) / dt, y: (state.player.y - before.y) / dt };
    return;
  }
  if (hooverHoldsPlayer(state.family)) {
    state.player.action = null;
    state.player.velocity = { x: 0, y: 0 };
    const snap = hooverAttackPose(state.family, state.player, state.family.hoover.position);
    if (snap) state.player.facing = snap.targetFacing;
    cancelTapSteps();
    return;
  }
  if (state.player.fartFright && fartFrightReady()) {
    updateFartFright(state.player, dt, { onStart: () => broichanCall.yelp() });
    return;
  }
  if (updateStiltonReturnApproach(dt)) return;
  if (state.player.forcedReturn || state.player.impactRecovery > 0) cancelTapSteps();
  if (!canPerformAction(state.player) && state.player.action) {
    state.player.action = null;
    choir.stop();
  }
  const moving = !girlsRestrainingPlayer(state.girls) && movementHeld();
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
    const fart = emitFart(state.girls, {
      origin: anchors.bum,
      direction: anchors.bumDirection,
      solids,
      cats: state.cats,
      onMessage: setMessage,
      onCatMeow: cats => stiltonAudio.meow(cats.length),
    });
    if (fart.emitted) {
      stiltonAudio.toot();
      const adults = reactHouseholdToFart(state, { origin: anchors.bum, direction: anchors.bumDirection,
        solids, onMessage: setMessage });
      reactToUntargetedFart(fart, adults);
    }
  }
  if (state.player.fartFright && fartFrightReady()) return;
  if (actionStep.reveal) {
    const sounded = choir.play(BUMTACHE_DISPLAY_DURATION);
    const anchors = broichanAnchors(state.player, actionPose(state.player.action), state.animationTime);
    const reaction = state.james && reactJamesToReveal(state.james, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
      furnitureJobs: state.furnitureRestoration?.jobs,
      recruitmentBlocked: jamesRecruitmentBlock(state.livingRoomMission, state.looseItems),
    });
    // A flash that recruits Pa cannot also count as a call to Grandma.
    const paWasRecruited = state.family?.pa.recruited;
    const paReaction = state.family && reactPaToReveal(state.family, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
    });
    const grandmaReaction = paWasRecruited && reactGrandmaToReveal(state.family, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
    });
    const lucyReaction = reactLucyToCatChallengeReveal(state.catChallenge, state.girls, {
      origin: anchors.bum, direction: anchors.bumDirection, player: state.player, solids,
    });
    const grandmaHint = state.family?.guestPhase === 'entrance' && state.family.grandma.mode === 'helping-lorna'
      ? 'Grandma didn’t see that. Face her in the kitchen and press B or Triangle again.' : '';
    setMessage(lucyReaction || paReaction || grandmaReaction || reaction || grandmaHint || (state.james
      ? ["lounging", "getting-up", "obstruct", "pondering", "distracted"].includes(state.james.mode)
        ? "Aim towards Master from a few steps away, with a clear path for the light."
        : "Master is already helping."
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

  const sprintHeld = heldKeys.has("shift") || gamepadInput.sprint;
  if (moving || sprintHeld) {
    state.player.tapStep = null;
    state.player.tapQueue = [];
    state.player.stepPhase = null;
  }
  else if (updateTapStep(dt)) return;

  const input = playerMovementInput();
  let horizontal = input.x;
  let vertical = input.y;
  const material = floorMaterialAt(state.player.x, state.player.y);
  if (state.bedroomStealth?.phase === 'retrieving' && !heldSweep) tryAutoCrawl(input);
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
    const sprinting = sprintHeld && hasInput && !sniffing && !heldSweep;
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
  const walkingOnFloor = moving && !heldSweep && !isCrawling && !state.player.furnitureSurface
    && !state.player.wasSprinting && incomingSpeed < IMPACT_RESPONSE_MIN_SPEED;
  let touchedFurnitureWalking = false;
  for (let step = 0; step < steps; step += 1) {
    const dx = distanceX / steps, dy = distanceY / steps;
    if (walkingOnFloor && moveWalkingFurnitureStep(dx, dy)) {
      touchedFurnitureWalking = true;
      continue;
    }
    const movement = movePlayer(dx, dy);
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
      broichanCall.yelp();
      setMessage(
        droppedItem
          ? `Oof! Broichan hit that square on, dropped the ${droppedItem.label.toLowerCase()}, and sat down.`
          : "Oof! Broichan hit that square on and sat down.",
      );
    }
  }
  const movedX = state.player.x - beforeMovement.x, movedY = state.player.y - beforeMovement.y;
  const travelled = Math.hypot(movedX, movedY);
  if (touchedFurnitureWalking && dt > 0) {
    state.player.velocity = { x: movedX / dt, y: movedY / dt };
    if (travelled > 0.01) state.player.facing = { x: movedX / travelled, y: movedY / travelled };
  }
  for (const press of movementPresses.values()) press.travelled += travelled;
  updateCrawlState(input);
}

function beginBedroomWingReturn(watcher, region) {
  navigationQueue.cancel(state.player);
  state.player.navigationGeneration = (state.player.navigationGeneration ?? 0) + 1;
  cancelTapSteps();
  state.player.action = null;
  choir.stop();
  clearMovementKeys();
  state.player.impactRecovery = 0;
  state.player.impactBounceRemaining = 0;
  const dropped = watcher.id === 'james' ? releaseCarriedItem({ allowedRegion: region }) : null;
  // Keep an exposed dog's current crawl passage open until he physically
  // emerges. Clearing it here would strand his collision circle inside a bed.
  Object.assign(state.player, beginRestrictedReturn(state.player, {
    ...region.forcedReturn, route: [], watcherId: watcher.id,
  }));
  // A blocked exit costs time and retries; it never discards the sighting or
  // teleports the dog. Master's catch has already released mouth ownership.
  requestPlayerReturnRoute();
  if (watcher.id === 'james') {
    if (reactJamesToBedroomSighting(state.james, state.player)) stiltonAudio.masterWarning();
    state.bedroomStealth.detections += 1;
  }
  setMessage(watcher.id === 'james' ? state.james.speech : dropped ? state.bedroomStealth.config.dialogue.caughtWithItem
    : `Spotted in the restricted bedroom wing by ${watcher.label}. Broichan is running back to the bedroom-corridor doorway.`);
}

function requestPlayerReturnRoute() {
  const player = state.player, returning = player.forcedReturn;
  const data = returning.returnData;
  const result = requestActorRoute(player, data.safeReturnPoint ?? data.route.at(-1), {
    forcedReturn: true, bounds: data.navigation?.bounds,
    cellSize: data.navigation?.cellSize ?? 12, priority: 3,
  });
  returning.routePending = isRoutePending(result);
  if (returning.routePending) return false;
  let route = routePoints(result);
  if (route && !route.length) route = [{ ...data.safeReturnPoint }];
  returning.returnData.route = route ?? [];
  returning.routeIndex = 0;
  returning.replanRemaining = route ? 0 : 0.5;
  return Boolean(route?.length);
}

function canTraverseReturnRoute(from, to) {
  const zone = concealmentById.get(state.player.crawlSpaceId);
  const ignoredSolidIds = new Set(zone?.ignoredSolidIds ?? (zone ? [zone.furnitureId] : []));
  if (!actorSegmentClear(state.player, from, to, floorActors().filter(actor => actor.id !== 'player'), ignoredSolidIds)) return false;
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
  if (trafficStep(player, player.forcedReturn.returnData.safeReturnPoint, dt,
    player.forcedReturn.returnData.runSpeed)) {
    player.velocity = { x: 0, y: 0 };
    return;
  }
  const previousPosition = { x: player.x, y: player.y };
  if (!player.forcedReturn.returnData.route.length) {
    player.velocity = { x: 0, y: 0 };
    if (!player.forcedReturn.routePending) {
      player.forcedReturn.replanRemaining = Math.max(0, (player.forcedReturn.replanRemaining ?? 0) - dt);
      if (player.forcedReturn.replanRemaining > 0) return;
    }
    if (!requestPlayerReturnRoute()) return;
  }
  const returningWatcherId = player.forcedReturn.returnData.watcherId;
  let secondsLeft = dt;
  while (player.forcedReturn && secondsLeft > 0.000000001) {
    const returning = player.forcedReturn;
    const route = returning.returnData.route;
    // Collinear grid points can be skipped without changing movePlayer's
    // axis-by-axis collision path. Keep physical turns as separate moves.
    while (returning.routeIndex + 1 < route.length) {
      const first = route[returning.routeIndex], next = route[returning.routeIndex + 1];
      const sameAxis = (Math.abs(first.x - player.x) < 0.000001 && Math.abs(next.x - player.x) < 0.000001)
        || (Math.abs(first.y - player.y) < 0.000001 && Math.abs(next.y - player.y) < 0.000001);
      if (!sameAxis || !canTraverseReturnRoute(player, next)) break;
      returning.routeIndex++;
    }
    const speed = player.crawlSpaceId ? crawlSpeedAtDepth(activeCrawlContext().depth) : returning.returnData.runSpeed;
    if (!(speed > 0)) break;
    const beforeStep = { x: player.x, y: player.y };
    const step = nextForcedReturnStep({
      position: player, forcedReturn: returning,
      dt: secondsLeft * speed / returning.returnData.runSpeed,
    });
    const bend = { x: step.position.x, y: player.y };
    const clearMove = canTraverseReturnRoute(player, bend) && canTraverseReturnRoute(bend, step.position);
    const movement = clearMove ? movePlayer(step.position.x - player.x, step.position.y - player.y)
      : { movedX: false, movedY: false };
    if (!movement.movedX || !movement.movedY) {
      // A live blocker invalidates only the remaining movement. Retry from
      // the actual position, preserving movement already made this frame.
      navigationQueue.cancel(player);
      player.navigationGeneration = (player.navigationGeneration ?? 0) + 1;
      player.forcedReturn = { ...returning, routeIndex: 0,
        returnData: { ...returning.returnData, route: [] }, replanRemaining: 0 };
      requestPlayerReturnRoute();
      player.velocity = { x: (player.x - previousPosition.x) / dt, y: (player.y - previousPosition.y) / dt };
      setMessage("Broichan is finding a clear route back to the bedroom-corridor doorway.");
      return;
    }
    player.facing = step.facing;
    secondsLeft = Math.max(0, secondsLeft - Math.hypot(player.x - beforeStep.x, player.y - beforeStep.y) / speed);
    if (player.crawlSpaceId) {
      const zone = concealmentById.get(player.crawlSpaceId);
      const touchingHost = solids.some(solid => (zone.ignoredSolidIds ?? [zone.furnitureId]).includes(solid.id)
        && circleTouchesSolid(player.x, player.y, player.radius, solid));
      if (!insideCrawlRect(player, zone.traversalRect) && !touchingHost) player.crawlSpaceId = null;
    }
    player.forcedReturn = step.forcedReturn;
    if (step.complete) {
      navigationQueue.cancel(player);
      player.velocity = { x: 0, y: 0 };
      player.crawlSpaceId = null;
      if (returningWatcherId === 'james') {
        state.bedroomStealth.returns += 1;
        if (finishJamesBedroomReturn(state.james)) stiltonAudio.masterGoodDog();
        setMessage(state.james.speech);
      } else setMessage("Broichan is back at the bedroom-corridor doorway. Player control restored.");
      return;
    }
  }
  player.velocity = {
    x: (player.x - previousPosition.x) / dt,
    y: (player.y - previousPosition.y) / dt,
  };
}

function bedroomSightPoints() {
  const crawlSpace = state.player.crawlSpaceId ? concealmentById.get(state.player.crawlSpaceId) : null;
  return uncoveredPlayerPoints(state.player, crawlSpace, playerVisualPose(), state.animationTime,
    crawlCoverRect(crawlSpace, furnitureById.get(crawlSpace?.furnitureId)));
}

function hallChestCoverAt(player, master, sight) {
  if (!sight || !isJamesWatchingBedrooms(master) || player.jump || player.furnitureSurface
    || player.crawlSpaceId || player.forcedReturn || player.impactRecovery > 0
    || player.action || player.fartFright) return null;
  const corridor = layers.architecture.floorZones.find(zone => zone.id === 'bedroom-corridor')?.rect;
  if (!corridor || !pointInsideRect(player, corridor) || !pointInsideRect(master, corridor)
    || Math.hypot(master.x - player.x, master.y - player.y) > sight.range) return null;

  for (const id of hallChestIds) {
    const chest = furnitureById.get(id);
    if (!chest?.collides || !chest.rect) continue;
    const solid = entityCollider(chest);
    if (!circleTouchesSolid(player.x, player.y, player.radius + 3, solid)) continue;
    const dog = localPoint(player, solid);
    const bottom = solid.y + solid.height;
    if (dog.x < solid.x || dog.x > solid.x + solid.width || (dog.y >= solid.y && dog.y <= bottom)) continue;
    const opposite = localPoint(master, solid);
    const atNorthEnd = dog.y < solid.y;
    if (atNorthEnd ? opposite.y <= dog.y : opposite.y >= dog.y) continue;
    // The chest must separate them at first. Keep the cover as Master rounds
    // its end, until his position along the hall reaches Broichan's.
    if (player.hallChestCoverId === id || (atNorthEnd ? opposite.y >= bottom : opposite.y <= solid.y)
      || isSightBlocked(master, player, [solid])) return id;
  }
  return null;
}

function checkRestrictedDetection() {
  const { player, james, bedroomStealth: stealth } = state;
  player.hallChestCoverId = hallChestCoverAt(player, james, stealth?.config.watch.sight);
  if (player.forcedReturn || player.jump || player.furnitureSurface) return;
  const visiblePoints = bedroomSightPoints();
  if (!visiblePoints.length) return;
  if (stealth && !player.hallChestCoverId && isJamesWatchingBedrooms(james)) {
    const region = restrictedRegions.find(candidate => candidate.id === stealth.config.regionId);
    const watcher = { id: 'james', label: 'Master', regionId: region.id, sight: stealth.config.watch.sight };
    const detection = isInRestrictedRegion(state.player, region) && visiblePoints.some(point => detectionAt(point, region, [watcher], {
      james: { position: state.james, facing: state.james.facing },
    }, solids));
    if (detection) { beginBedroomWingReturn(watcher, region); return; }
  }
  if (!tuning.lornaEnabled || state.lorna) return;
  for (const region of restrictedRegions) {
    const detection = detectionAt(state.player, region, watchers, state.watcherStates, solids);
    if (detection) {
      beginBedroomWingReturn(detection.watcher, region);
      return;
    }
  }
}

function updateBedroomGirlCalls(dt) {
  const mission = state.bedroomStealth;
  if (!mission || mission.phase === 'waiting-for-pa') return;
  for (const id of Object.keys(mission.girlCallCooldowns)) {
    mission.girlCallCooldowns[id] = Math.max(0, mission.girlCallCooldowns[id] - dt);
  }
  mission.girlAlert = state.james?.bedroomWatch?.report ?? null;
  const config = mission.config.watch.girlCall;
  if (!config || mission.girlAlert || !isJamesWatchingBedrooms(state.james)) return;
  const region = restrictedRegions.find(candidate => candidate.id === mission.config.regionId);
  const girl = bedroomGirlSighting(state.girls?.girls ?? [], state.player, region, solids,
    config.sight, false, mission.girlCallCooldowns, bedroomSightPoints());
  if (girl && callJamesFromGirl(state.james, girl, state.player)) {
    girl.speech = config.call; girl.speechRemaining = config.warningSeconds;
    mission.girlCallCooldowns[girl.id] = config.cooldownSeconds;
    mission.girlCalls += 1;
    mission.girlAlert = state.james.bedroomWatch.report;
    setMessage(`${girl.label} calls: “${config.call}” Hide before Master arrives!`);
  }
}

function girlsShouldCallInWing() {
  const mission = state.bedroomStealth;
  return mission && mission.phase !== 'waiting-for-pa' && isInRestrictedRegion(state.player,
    restrictedRegions.find(candidate => candidate.id === mission.config.regionId));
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
  const entry = zone?.entries?.[state.player.crawlEntryIndex ?? 0];
  return {
    zone,
    furniture,
    depth: zone && furniture?.rect
      ? crawlDepth(state.player, entry?.point ?? zone.entryPoint, entry?.normal ?? zone.entryNormal,
        zone.partialBedCrawl ? zone.traversalRect : { ...furniture.rect, rotationDegrees: furniture.rotationDegrees })
      : 0,
  };
}

function updateCrawlState(input) {
  const { player } = state;
  const crawlSpace = concealmentById.get(player.crawlSpaceId);
  if (!crawlSpace) return;
  const direction = input.x || input.y ? input : player.velocity;
  if (crawlSpace.partialBedCrawl) {
    const touchingHost = solids.some(solid => crawlSpace.ignoredSolidIds.includes(solid.id)
      && circleTouchesSolid(player.x, player.y, player.radius, solid));
    const movingOut = crawlSpace.entries.some(entry => insideCrawlRect(player, entry.corridor)
      && direction.x * entry.normal.x + direction.y * entry.normal.y > 0.001);
    if (!touchingHost && movingOut) {
      player.crawlSpaceId = null;
      player.velocity = { x: 0, y: 0 };
      setMessage(`Broichan came out from ${crawlSpace.label.toLowerCase()}.`);
    }
    return;
  }
  const furniture = furnitureById.get(crawlSpace.furnitureId);
  const outwardDistance =
    (state.player.x - crawlSpace.entryPoint.x) * crawlSpace.entryNormal.x +
    (state.player.y - crawlSpace.entryPoint.y) * crawlSpace.entryNormal.y;
  const inwardDistance = inwardDistanceFromEntry(state.player, crawlSpace.entryPoint, crawlSpace.entryNormal);
  const furnitureDepth = furnitureDepthRange({ ...furniture.rect, rotationDegrees: furniture.rotationDegrees }, crawlSpace.entryPoint, crawlSpace.entryNormal);
  const exitedOriginalSide = outwardDistance >= 10;
  const exitedFarSide = inwardDistance >= furnitureDepth.far + state.player.radius + 2;
  // The marked approach overlaps Lucy's tunnel. Stay low while going in
  // through that strip, and stand up when the player backs out through it.
  if (crawlSpace.entryRegion && insideCrawlRect(player, crawlSpace.entryRegion)
    && direction.x * crawlSpace.entryNormal.x + direction.y * crawlSpace.entryNormal.y <= 0) return;
  if (!exitedOriginalSide && !exitedFarSide && pointInsideRect(state.player, crawlSpace.traversalRect)) return;
  state.player.crawlSpaceId = null;
  state.player.velocity = { x: 0, y: 0 };
  setMessage(
    exitedFarSide
      ? `Broichan squeezed through and crawled out the far side of ${crawlSpace.label.toLowerCase()}.`
      : `Broichan crawled backwards out from ${crawlSpace.label.toLowerCase()}.`,
  );
}

function enterCrawlSpace(zone, { entryIndex = 0, preservePosition = false } = {}) {
  const { player } = state;
  const entry = zone.entries?.[entryIndex];
  const stayAtEntry = entry || preservePosition;
  const { x, y } = stayAtEntry ? player : zone.entryPoint;
  const clear = stayAtEntry ? canStandAt(x, y, player.radius) : hasFloorAt(x, y, player.radius)
    && !hitsSolid(x, y, player.radius, new Set([zone.furnitureId]));
  if (zone.entryBlocked || !clear) {
    setMessage('This crawl entrance is blocked. Leave a clear approach when placing furniture.');
    return;
  }
  if (player.carryingId && !zone.allowsHiding) {
    setMessage("Broichan needs an empty mouth before crawling under the sofa.");
    return;
  }
  const normal = entry?.normal ?? zone.entryNormal;
  Object.assign(player, { x, y, facing: { x: -normal.x, y: -normal.y },
    velocity: { x: 0, y: 0 }, crawlSpaceId: zone.id, crawlEntryIndex: entryIndex,
    sprinting: false, wasSprinting: false, action: null });
  setMessage(
    zone.hidesFromWatchers
      ? `Broichan is crawling ${zone.label.toLowerCase()}. Keep going until he is fully under cover.`
      : "Broichan is crawling under the grey sofa. WASD controls are unchanged while he crawls.",
  );
}

function tryAutoCrawl(input) {
  const { player } = state;
  if (player.crawlSpaceId || player.furnitureSurface || !(input.x || input.y)) return;
  const entering = (region, normal) => region && insideCrawlRect(player, region)
    && input.x * normal.x + input.y * normal.y < -0.001;
  for (const zone of layers.concealmentZones) {
    if (!zone.allowsHiding || zone.entryBlocked) continue;
    const index = zone.entries ? zone.entries.findIndex(entry => entering(entry.region, entry.normal))
      : entering(zone.entryRegion, zone.entryNormal) ? 0 : -1;
    if (index < 0) continue;
    enterCrawlSpace(zone, { entryIndex: index, preservePosition: true });
    return;
  }
}

function useDogAction() {
  if (storyOverlayPaused()) return;
  if (editingFurniture || state.status !== "playing" || !controlsPanel.hidden) return;
  if (state.legoChapter?.phase === 'cleanup') {
    if (canLickStiltonSpill()) {
      cancelTapSteps(); cancelCharacterAction();
      setMessage('Keep holding C or □ to lick up the puddle.');
    } else {
      setMessage('Go beside the Stilton puddle and hold C or □ to lick it up.');
    }
    return;
  }
  if (nearbyCottageCheese()) {
    setMessage('Hold C or Square beside the cottage cheese and sauerkraut. Release to settle your stomach.');
    return;
  }
  if (state.player.fartFright && ['find', 'retry'].includes(state.legoChapter?.phase)
    && canSearchHamper(state.legoChapter, state.player,
      { clear: !isSightBlocked(state.player, state.legoChapter.hamper, solids) })) cancelFartFright(state.player);
  if (playerControlLocked()) return;
  if (tryStiltonHamper()) return;
  if (stiltonScentAvailable()) {
    // Use the sniff pose without entering the slower sniff locomotion.
    state.stiltonSniff = startAction('sniff', state.player);
    setMessage('Hold C to reveal the scent. Use WASD to follow it to Grandpa’s hamper in the boot lobby.');
    return;
  }
  if (state.player.furnitureSurface) { setMessage('Press Space to jump down before sniffing or crawling.'); return; }
  cancelTapSteps();
  cancelCharacterAction();
  state.sniffPulse = 0.65;
  if (state.player.crawlSpaceId) {
    setMessage("Broichan is already crawling — move back out with WASD.");
    return;
  }

  const bedEntry = layers.concealmentZones.find(zone => zone.partialBedCrawl
    && zone.entries.some(entry => insideCrawlRect(state.player, entry.region)));
  if (bedEntry) {
    const entryIndex = bedEntry.entries.findIndex(entry => insideCrawlRect(state.player, entry.region));
    enterCrawlSpace(bedEntry, { entryIndex });
    return;
  }
  const nearbyZones = layers.concealmentZones
    .map(zone => ({ zone, distance: distanceToEntry(state.player, zone) }))
    .sort((left, right) => left.distance - right.distance);
  // The actual hiding entrance owns C even if a cat is resting nearby.
  // Outside that small entrance area the usual Lucy call remains available.
  const hidingTarget = nearbyZones.find(({ zone, distance }) =>
    !zone.partialBedCrawl && zone.allowsHiding && distance <= zone.entryRadius);
  if (hidingTarget) {
    enterCrawlSpace(hidingTarget.zone);
    return;
  }
  const lucyAvailability = lucyCallAvailability(state.girls, state.cats, state.player);
  if (['available', 'release'].includes(lucyAvailability.status)
      && beginLucyCall(state.girls, state.cats, state.player)) {
    startSniffAnimation();
    void broichanCall.unlock();
    setMessage(lucyAvailability.status === 'release'
      ? `Hold C — call Lucy again to let ${lucyAvailability.cat.label} go.`
      : 'Hold C — Broichan’s sniff is building into a loud snort and whine for Lucy.');
    return;
  }
  if (lucyAvailability.status === 'busy') {
    startSniffAnimation();
    setMessage('Lucy is already helping with a cat. Broichan will have to wait before calling her again.');
    return;
  }
  const hiddenTarget = nearbyZones.find(({ zone, distance }) => (
    distance <= zone.sniffRadius && concealedItemsIn(zone).some((item) => item.state === "hidden")
  ));
  if (hiddenTarget) {
    startSniffAnimation();
    const revealedItems = concealedItemsIn(hiddenTarget.zone).filter((item) => item.state === "hidden");
    for (const item of revealedItems) item.state = "revealed";
    const itemLabel = revealedItems.length === 1 ? revealedItems[0].label.toLowerCase() : "some hidden items";
    setMessage(`Broichan sniffed out the ${itemLabel} beneath the grey sofa. Move to the highlighted opening and press C.`);
    return;
  }

  const crawlTarget = nearbyZones.find(({ zone, distance }) => (
    !zone.partialBedCrawl && distance <= zone.entryRadius && (zone.allowsHiding || concealedItemsIn(zone).some((item) => item.state === "revealed"))
  ));
  if (crawlTarget) {
    enterCrawlSpace(crawlTarget.zone);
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
  if (item.id === state.bedroomStealth?.config.item.id) state.bedroomStealth.objectDropped = false;
  state.lastRejectedDestinationId = null;
  setMessage(`${item.label} picked up — it is now in Broichan’s mouth.`);
}

function releaseCarriedItem({ allowedRegion = null } = {}) {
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
    .find((position) => (!allowedRegion || isInRestrictedRegion(position, allowedRegion))
      && canStandAt(position.x, position.y, item.radius)
      && canPlayerTraverse(player, position, item.radius)) ?? clonePoint(player);

  if (!releaseItem(state.player, item, "player", dropPosition)) return;
  if (item.id === state.bedroomStealth?.config.item.id) state.bedroomStealth.objectDropped = true;
  state.pickupBlockedId = item.id;
  state.lastRejectedDestinationId = null;
  return item;
}

function dropCarriedItem() {
  if (storyOverlayPaused()) return;
  if (playerControlLocked()) return;
  if (state.player.furnitureSurface) { setMessage('Jump down before dropping what is in Broichan’s mouth.'); return; }
  if (state.player.crawlSpaceId) {
    setMessage("Broichan must crawl back out before dropping what is in his mouth.");
    return;
  }
  const item = releaseCarriedItem();
  if (!item) return;
  setMessage(`${item.label} dropped. Move away before picking it up again.`);
  updateHud();
}

function playerVisualPose() {
  const chest = furnitureById.get(state.player.hallChestCoverId);
  if (chest) {
    const solid = entityCollider(chest);
    const side = localPoint(state.player, solid).y < solid.y ? -1 : 1;
    return { kind: 'lie-flat', targetFacing: worldVector({ x: 0, y: side }, solid) };
  }
  if (state.sofaGreeting?.phase === 'pawing') {
    const beat = (state.sofaGreeting.elapsed - 0.18) / 0.42;
    return { kind: 'paw', amount: beat >= 0 && beat < 2 ? Math.sin(Math.PI * (beat % 1)) : 0 };
  }
  const spill = state.cottageCheese;
  if (spill?.licking || spill?.retchRemaining > 0) {
    return { kind: 'sniff', amount: 1, sniff: spill.licking ? cottageLickWave(spill) : Math.sin(state.animationTime * 18),
      eating: !spill.retchRemaining };
  }
  if (stiltonCleanupActive()) {
    const retching = state.legoChapter.spill.retchRemaining > 0;
    return { kind: 'sniff', amount: 1,
      sniff: Math.sin(state.animationTime * (retching ? 25 : 18)), eating: !retching };
  }
  if (state.legoChapter?.waiting) return { kind: 'anticipate', amount: 1,
    wag: Math.sin(state.animationTime * 18) * 13, tailLift: 0.18 };
  return hooverAttackPose(state.family, state.player, hooverPosition(state.family))
    ?? fartFrightPose(state.player) ?? actionPose(state.player.action ?? state.stiltonSniff);
}

function fartFrightReady() {
  return canPerformAction(state.player) && !state.girls?.cuddledBy && !girlsRestrainingPlayer(state.girls)
    && !hooverHoldsPlayer(state.family) && !stiltonChallengeOpen() && !stiltonCleanupActive();
}

function reactToUntargetedFart(result, adults) {
  if (!result.emitted || result.affected.length || result.affectedCats?.length || adults.length) return;
  if (!startFartFright(state.player)) return;
  cancelTapSteps();
  updateFartFright(state.player, 0, { ready: fartFrightReady(), onStart: () => broichanCall.yelp() });
  setMessage('His own fart startled Broichan! He spins round to investigate.');
}

function tryStiltonHamper() {
  const chapter = state.legoChapter;
  if (!chapter || !canSearchHamper(chapter, state.player,
    { clear: !isSightBlocked(state.player, chapter.hamper, solids) })) return false;
  const used = searchStiltonHamper(chapter, state.player, { onMessage: setMessage });
  if (used) {
    if (chapter.phase === 'hamper') clearScentTrail(chapter);
    clearMovementKeys(); cancelTapSteps(); state.player.action = null;
    state.player.velocity = { x: 0, y: 0 }; state.sniffPulse = 0.65;
    syncStoryGuidance();
  }
  return used;
}

function chooseHamperItem(key) {
  const chapter = state.legoChapter;
  if (chapter?.phase === 'hamper' && key === 'c') {
    chapter.hamperChoice.sniffAt = state.animationTime;
    stiltonAudio.sniff();
  }
  if (chooseStiltonHamperItem(chapter, key)) {
    clearMovementKeys();
    setMessage('Press Space or ✕ to swallow the wedge.');
    syncStoryGuidance();
  } else if (chapter.hamperChoice.note) setMessage(chapter.hamperChoice.note);
}

function recordFartEffect(origin) {
  const holder = state.legoChapter ?? { fog: state.fartFog };
  addStiltonFog(holder, origin);
  stiltonAudio.fart();
}

function stiltonScentAvailable() {
  const player = state.player;
  return Boolean(state.legoChapter && ['find', 'retry'].includes(state.legoChapter.phase)
    && !player.fartFright && !player.jump && !player.furnitureSurface && !player.crawlSpaceId && !player.forcedReturn
    && !(player.impactRecovery > 0) && !state.girls?.cuddledBy && !girlsRestrainingPlayer(state.girls));
}

function visibleStiltonScent() {
  return sniffHeld() && stiltonScentAvailable() ? state.legoChapter.scentTrail : [];
}

function moveAlongStiltonReturnRoute(next, allowed) {
  const player = state.player;
  const dx = next.x - player.x, dy = next.y - player.y;
  const xFirst = { x: next.x, y: player.y };
  const yFirst = { x: player.x, y: next.y };
  const clear = bend => allowed(bend) && canTraverseReturnRoute(player, bend)
    && canTraverseReturnRoute(bend, next);
  if (!allowed(next)) return false;
  if (clear(xFirst)) {
    movePlayer(dx, dy);
    return true;
  }
  if (!clear(yFirst)) return false;
  movePlayer(0, dy);
  movePlayer(dx, 0);
  return true;
}

function clearScentTrail(owner) {
  if (owner.scentGuide) navigationQueue.cancel(owner.scentGuide);
  scentGeometry.delete(owner);
  owner.scentGuide = null; owner.scentPath = []; owner.scentTrail = []; owner.scentRetry = 0;
}

function stiltonRouteAllowed(point, origin) {
  const circle=state.girls.playCircle;
  if(!circle)return true;
  // Inside the guarded area, allow an outward escape rather than requiring
  // a connector back to the position from which the search first started.
  const clearance=Math.min(circle.radius+state.player.radius,
    Math.hypot(origin.x-circle.centre.x,origin.y-circle.centre.y));
  return Math.hypot(point.x-circle.centre.x,point.y-circle.centre.y)+1e-8>=clearance;
}

function scentRouteFromPlayer(path, isAllowed) {
  const player=state.player;
  const candidates=[];
  for(let index=1;index<path.length;index++) {
    const a=path[index-1],b=path[index],dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    const point={x:a.x+t*dx,y:a.y+t*dy};
    candidates.push({point,index,distance:Math.hypot(point.x-player.x,point.y-player.y)});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  for(const join of candidates) {
    if(!actorSegmentClear(player,player,join.point,[]))continue;
    const steps=Math.max(1,Math.ceil(join.distance/3));
    let clear=true;
    for(let step=0;step<=steps;step++) {
      const t=step/steps,p={x:player.x+(join.point.x-player.x)*t,y:player.y+(join.point.y-player.y)*t};
      if(!staticActorStand(player,p)||(isAllowed&&!isAllowed(p,player))){clear=false;break;}
    }
    if(!clear)continue;
    const route=[clonePoint(player)];
    for(const point of [join.point,...path.slice(join.index)])
      if(Math.hypot(point.x-route.at(-1).x,point.y-route.at(-1).y)>1e-6)route.push(clonePoint(point));
    return route;
  }
  return [];
}

function updateScentTrail(owner, target, dt, { id, isCurrent, isAllowed }) {
  const player = state.player;
  if (owner.scentPath.length && scentGeometry.get(owner) !== solids) clearScentTrail(owner);
  // Keep a valid current-position connector visible while a fresh search is
  // pending. No breadcrumbs, fixed starting point or per-frame route flicker.
  owner.scentTrail = scentRouteFromPlayer(owner.scentPath, isAllowed);
  owner.scentRetry = Math.max(0, owner.scentRetry - dt);
  const origin = owner.scentPath[0];
  const moved = !origin || Math.hypot(player.x - origin.x, player.y - origin.y) >= 36;
  if (!owner.scentGuide && (owner.scentRetry > 0 || (owner.scentTrail.length > 1 && !moved))) return;
  owner.scentGuide ??= { ...clonePoint(player), id, radius: player.radius, mode: 'scent' };
  const guide = owner.scentGuide;
  guide.ignoreActorIds ??= floorActors().map(actor => actor.id);
  const result = requestActorRoute(guide, target, {
    ignoreActorIds: guide.ignoreActorIds, trafficKey: id, priority: 30, connector: 'direct',
    isAllowed: isAllowed && (point => isAllowed(point, guide)),
    isCurrent: () => owner.scentGuide === guide && isCurrent(),
  });
  if (isRoutePending(result)) return;
  navigationQueue.cancel(guide);
  const route = routePoints(result);
  owner.scentGuide = null;
  owner.scentRetry = 0.35;
  if (route?.length) {
    owner.scentPath = [clonePoint(guide), ...route];
    owner.scentTrail = scentRouteFromPlayer(owner.scentPath, isAllowed);
    scentGeometry.set(owner, solids);
  }
}

function updateStiltonScent(dt) {
  const chapter = state.legoChapter;
  const available = stiltonScentAvailable();
  if (state.stiltonSniff) state.stiltonSniff = available ? advanceAction(state.stiltonSniff, dt).action : null;
  if (!chapter) return;
  if (!['find', 'retry'].includes(chapter.phase)) { clearScentTrail(chapter); return; }
  if (sniffHeld() && available && tryStiltonHamper()) return;
  updateScentTrail(chapter, chapter.hamper, dt, { id: 'stilton-scent', isAllowed: stiltonRouteAllowed,
    isCurrent: () => state.legoChapter === chapter && ['find', 'retry'].includes(chapter.phase) });
}

function cancelStiltonReturnApproach() {
  if (!state.legoChapter?.returnApproach) return;
  state.legoChapter.returnApproach = null;
  if (!state.player.forcedReturn) navigationQueue.cancel(state.player);
}

function readingRoomRect() {
  return layers.architecture.floorZones.find(zone => zone.id === 'reading-room').rect;
}

function stiltonReturnGirls() {
  return state.girls.girls.filter(girl => !girl.leftPlayArea
    && ['playing', 'reacting', 'restraining', 'returning-from-push'].includes(girl.mode));
}

function stiltonReturnTargets(player, room, girls) {
  const candidates = [];
  const { waitDistance, fartRadius, returnWaitMargin } = LEGO_STILTON_CONFIG;
  const circle = state.girls.playCircle;
  if (!circle) return candidates;
  const { centre, radius } = circle;
  const angle = Math.atan2(player.y - centre.y, player.x - centre.x);
  // Find a launch point just outside the Lego with a clear view of the group.
  for (const margin of [4, returnWaitMargin - 4]) {
    const distance = radius + player.radius + margin;
    for (let index = 0; index < 24; index++) {
      const heading = angle + index * Math.PI / 12;
      const dx = Math.cos(heading), dy = Math.sin(heading);
      const point = { x: centre.x + dx * distance, y: centre.y + dy * distance };
      if (!pointInsideRect(point, room) || !canStandAt(point.x, point.y, player.radius)
        || !girls.some(girl => Math.hypot(point.x - girl.x, point.y - girl.y) <= waitDistance)) continue;
      if (!girls.every(target => Math.hypot(point.x - target.x, point.y - target.y) <= fartRadius + target.radius
        && !isSightBlocked(point, target, solids))) continue;
      // Prefer an open aisle to a spot hemmed in by the circle and furniture.
      const stepOut = { x: point.x + dx * player.radius * 2, y: point.y + dy * player.radius * 2 };
      candidates.push({ point, open: canTraverseReturnRoute(point, stepOut),
        distance: Math.hypot(point.x - player.x, point.y - player.y) });
    }
  }
  return candidates.sort((a, b) => Number(b.open) - Number(a.open) || a.distance - b.distance)
    .map(candidate => candidate.point);
}

function outsideGuardedLego(point) {
  const circle = state.girls.playCircle;
  return !circle || Math.hypot(point.x - circle.centre.x, point.y - circle.centre.y) + 1e-8
    >= circle.radius + state.player.radius;
}

function planStiltonReturnJump(player, room, girls) {
  const { centre, radius } = state.girls.playCircle;
  const middle = { x: 0, y: 0 };
  for (const girl of girls) {
    middle.x += girl.x / girls.length;
    middle.y += girl.y / girls.length;
  }
  // Leave enough room for perched cats to get down and bolt when the fart hits.
  const groundedCats = floorCats(state.cats);
  const catLandings = (state.cats?.cats ?? []).flatMap(cat =>
    (activeCatFurnitureSpot(cat)?.accessPoints ?? []).map(point => ({ ...point, radius: cat.radius })));
  const canLand = (point, margin) => {
    const clearance = player.radius + margin;
    if (!pointInsideRect(point, room) || Math.hypot(point.x - centre.x, point.y - centre.y) > radius - clearance
      || !canStandAt(point.x, point.y, clearance, { allowFurnitureSurface: false })
      || groundedCats.some(cat => Math.hypot(point.x - cat.x, point.y - cat.y) < clearance + cat.radius)
      || catLandings.some(landing => Math.hypot(point.x - landing.x, point.y - landing.y)
        < clearance + landing.radius + player.radius)) return false;
    const reachable = girlsInFartRange(state.girls, { origin: point, radius: LEGO_STILTON_CONFIG.fartRadius, solids });
    return girls.every(girl => reachable.includes(girl));
  };
  const target = nearbyClearPoint(middle, point => {
    const distance = Math.hypot(point.x - player.x, point.y - player.y);
    return distance >= JUMP_CONFIG.minDistance && distance <= JUMP_CONFIG.maxDistance
      && canLand(point, JUMP_CONFIG.landingMargin) && canJumpTraverse(player, point);
  });
  if (!target) return null;
  const direction = { x: target.x - player.x, y: target.y - player.y };
  return planJump({ position: player, direction, maxDistance: Math.hypot(direction.x, direction.y),
    canLand, canTraverse: canJumpTraverse });
}

function updateStiltonReturnApproach(dt) {
  const chapter = state.legoChapter, player = state.player;
  if (chapter?.phase !== 'return' || chapter.waiting || playerControlLocked()
    || !canPerformAction(player)) {
    cancelStiltonReturnApproach();
    return false;
  }
  const room = readingRoomRect(), margin = LEGO_STILTON_CONFIG.returnRoomMargin;
  // The sofa and shelving can divide the walkable parts of the Reading Room.
  // Once the dog has entered, let the route use the adjoining passage to
  // walk around them. The waiting spot itself must be inside the room.
  const bounds = { x: room.x - margin, y: room.y - margin,
    width: room.width + margin * 2, height: room.height + margin * 2 };
  if (!pointInsideRect(player, chapter.returnApproach ? bounds : room)) {
    cancelStiltonReturnApproach();
    return false;
  }
  if (dt <= 0 || chapter.returnRemaining <= 0) return false;
  const girls = stiltonReturnGirls();
  if (!girls.length || !state.girls.playCircle) return false;
  const { centre, radius } = state.girls.playCircle;
  const { waitDistance, returnWaitMargin } = LEGO_STILTON_CONFIG;
  if (chapter.returnRemaining >= JUMP_CONFIG.duration + dt && outsideGuardedLego(player)
    && Math.hypot(player.x - centre.x, player.y - centre.y) <= radius + player.radius + returnWaitMargin
    && girls.some(girl => Math.hypot(player.x - girl.x, player.y - girl.y) <= waitDistance)) {
    const jump = planStiltonReturnJump(player, room, girls);
    if (jump) {
      cancelStiltonReturnApproach();
      launchPlayerJump({ ...jump, stiltonReturn: true });
      return true;
    }
  }
  const approach = chapter.returnApproach ??= { target: null, step: null, rejected: [], retry: 0 };
  cancelTapSteps();
  if (player.action) cancelCharacterAction();
  player.velocity = { x: 0, y: 0 }; player.wasSprinting = false;
  if (approach.retry > 0) {
    approach.retry = Math.max(0, approach.retry - dt);
    return true;
  }
  if (!approach.target) {
    const targets = stiltonReturnTargets(player, room, girls).filter(point => !approach.rejected.some(rejected =>
      Math.hypot(rejected.x - point.x, rejected.y - point.y) < 8));
    const guardedArea = { type: 'circle', ...centre, radius };
    const direct = targets.find(point => !sweptCircleTouchesSolid(player, point, player.radius, guardedArea)
      && canTraverseReturnRoute(player, point));
    approach.target = direct ?? targets[0];
    if (!approach.target) {
      approach.rejected = [];
      approach.retry = LEGO_STILTON_CONFIG.returnRepathSeconds;
      return true;
    }
    if (direct) approach.step = { routeIndex: 0,
      returnData: { route: [direct], runSpeed: LEGO_STILTON_CONFIG.returnWalkSpeed } };
  }
  if (!approach.step) {
    const solved = requestActorRoute(player, approach.target, {
      trafficKey: 'stilton-return', priority: 100, bounds, connector: 'direct',
      isAllowed: point => stiltonRouteAllowed(point, player),
      isCurrent: () => state.legoChapter === chapter && chapter.phase === 'return'
        && chapter.returnApproach === approach && !chapter.waiting && pointInsideRect(player, bounds),
    });
    if (isRoutePending(solved)) return true;
    const route = routePoints(solved);
    if (!route?.length) {
      approach.rejected.push(approach.target);
      approach.target = null;
      return true;
    }
    approach.step = { routeIndex: 0, returnData: { route, runSpeed: LEGO_STILTON_CONFIG.returnWalkSpeed } };
  }
  const before = clonePoint(player);
  const speed = LEGO_STILTON_CONFIG.returnWalkSpeed;
  let time = Math.min(dt, chapter.returnRemaining);
  while (approach.step && time > 1e-8) {
    const step = nextForcedReturnStep({ position: player, forcedReturn: approach.step, dt: time });
    const travel = Math.hypot(step.position.x - player.x, step.position.y - player.y);
    if (!moveAlongStiltonReturnRoute(step.position, point => stiltonRouteAllowed(point, player))) {
      approach.rejected.push(approach.target);
      approach.target = null;
      approach.step = null;
      approach.retry = LEGO_STILTON_CONFIG.returnRepathSeconds;
      break;
    }
    if (travel > 1e-8) player.facing = step.facing;
    time -= travel / speed;
    approach.step = step.forcedReturn;
    if (!approach.step) {
      approach.rejected.push(approach.target);
      approach.target = null;
    }
  }
  player.velocity = { x: (player.x - before.x) / dt, y: (player.y - before.y) / dt };
  return true;
}

function stiltonSpillPoint() {
  const player = state.player;
  const { x, y } = player.facing;
  for (const direction of [{ x, y }, { x: -y, y: x }, { x: y, y: -x }, { x: -x, y: -y }]) {
    const point = { x: player.x + direction.x * 26, y: player.y + direction.y * 26 };
    if (hasFloorAt(point.x, point.y, 6) && !hitsSolid(point.x, point.y, 11)
      && !isSightBlocked(player, point, solids)) return point;
  }
  return clonePoint(player);
}

function nearbyCottageCheese() {
  if (state.cottageCheese?.phase !== 'spilled' || stiltonChallengeOpen() || state.legoChapter?.phase === 'cleanup'
    || !canPerformAction(state.player)
    || state.player.fartFright || state.girls?.cuddledBy || girlsRestrainingPlayer(state.girls)
    || hooverHoldsPlayer(state.family) || (state.player.action && state.player.action.kind !== 'sniff')) return null;
  return nearestCheesePatch(state.cottageCheese, state.player, patch => !isSightBlocked(state.player, patch, solids));
}

function kitchenDeliveryForHouse() {
  const kitchen = layers.architecture.floorZones.find(zone => zone.id === 'kitchen').rect;
  const door = layers.collisionGeometry.doorwayBridges.find(bridge => bridge.id === 'dining-kitchen-north-gap-bridge').rect;
  return createKitchenDelivery(furnitureById.get('dining-table'), state.lorna, kitchen, door);
}

function kitchenIntroductionActive() {
  return state.cottageCheese?.phase === 'delivering' || state.cameraCue?.kind === 'spill';
}

function startKitchenDelivery() {
  state.cottageCheese.phase = 'delivering';
  state.cottageCheese.delivery = kitchenDeliveryForHouse();
  state.family.entryRemaining += COTTAGE_CHEESE.extraEntrySeconds;
  setMessage('The airport taxi is here. Master is fetching the cottage cheese.');
}

function mistressSays(text, seconds, shouting = false) {
  state.lorna.kitchenSpeech = { text, remaining: seconds, shouting };
}

function onDinnerEvent(event) {
  const delivery = state.cottageCheese.delivery;
  if (event === 'lift') {
    setMessage('Master picks up the pot and hurries into the kitchen.');
  } else if (event === 'announce') {
    state.james.speech = MASTER_DINNER_LINE;
    state.james.speechRemaining = KITCHEN_DELIVERY.announceSeconds;
    setMessage(`Master says, “${MASTER_DINNER_LINE}”`);
  } else if (event === 'reply-pan') {
    state.james.speechRemaining = 0;
    setMessage('Master is carrying the pot through the kitchen.');
    state.cameraCue = { kind: 'kitchen-reply', from: clonePoint(state.james), target: clonePoint(state.lorna),
      panSeconds: KITCHEN_DELIVERY.replyPanSeconds, holdSeconds: Infinity, elapsed: 0 };
  } else if (event === 'reply') {
    mistressSays(MISTRESS_YUK, KITCHEN_DELIVERY.yukSeconds);
  } else if (event === 'resume') {
    state.cameraCue = { kind: 'kitchen-delivery', from: clonePoint(state.lorna), target: clonePoint(state.james),
      panSeconds: KITCHEN_DELIVERY.replyPanSeconds, holdSeconds: Infinity, elapsed: 0 };
  } else if (event === 'spill') {
    startKitchenSpill(dinnerPotPosition(delivery, state.james), delivery.kitchen);
    state.james.speech = MASTER_SPILL_LINE;
    state.james.speechRemaining = KITCHEN_DELIVERY.spillCrySeconds;
  }
}

function startKitchenSpill(origin, room) {
  const kitchenHelpers = [state.lorna, state.family.grandma];
  tipCottageCheese(state.cottageCheese, state.james, origin, room, p => hasFloorAt(p.x, p.y, state.player.radius)
    && !hitsSolid(p.x, p.y, 16) && kitchenHelpers.every(actor => Math.hypot(p.x - actor.x, p.y - actor.y) >= 30)
    && !isSightBlocked(state.james, p, solids));
  // Hold on the dropped pot, then return to Broichan's live position.
  state.cameraCue = { kind: 'spill', target: clonePoint(origin), from: clonePoint(state.player),
    panSeconds: 0.6, holdSeconds: 1.2, elapsed: 0.6 };
  setMessage(SPILL_MESSAGE);
}

function canLickStiltonSpill() {
  const spill = state.legoChapter?.spill, player = state.player;
  return Boolean(spill && spill.retchRemaining <= 0 && canPerformAction(player)
    && !state.girls?.cuddledBy && !girlsRestrainingPlayer(state.girls) && !hooverHoldsPlayer(state.family)
    && Math.hypot(player.x - spill.x, player.y - spill.y) <= LEGO_STILTON_CONFIG.cleanupReach
    && !isSightBlocked(player, spill, solids));
}

function lickingStiltonSpill() {
  return sniffHeld() && !movementHeld() && canLickStiltonSpill();
}

function stiltonCleanupActive() {
  return state.legoChapter?.spill?.retchRemaining > 0 || lickingStiltonSpill();
}

function faceStiltonSpill() {
  const player = state.player, spill = state.legoChapter.spill;
  const x = spill.x - player.x, y = spill.y - player.y;
  const distance = Math.hypot(x, y);
  if (distance > 1e-8) player.facing = { x: x / distance, y: y / distance };
}

function updateLegoGameplay(dt) {
  const chapter = state.legoChapter;
  if (!chapter) {
    for (const cloud of state.fartFog) cloud.age += dt;
    state.fartFog = state.fartFog.filter(cloud => cloud.age < cloud.duration);
    return;
  }
  const blockers = girlsBlockingLegoSweep(state.girls);
  const flying = chapter.flight?.started;
  const keyboardSteer = Number(heldKeys.has('s') || heldKeys.has('arrowdown')) - Number(heldKeys.has('w') || heldKeys.has('arrowup'));
  const steer = keyboardSteer || gamepadInput.steer;
  updateLegoChapter(chapter, dt, {
    girls: state.girls, player: state.player, ready: Boolean(state.livingRoomMission?.complete),
    steer, licking: lickingStiltonSpill(),
    spillPoint: stiltonSpillPoint, onCleanupComplete: () => {
      heldKeys.delete('c');
      gamepadInput.clearSniff();
    },
    remainingLego: legoRemaining(state.girls), blockers,
    onGurgle: stiltonAudio.gurgle, onWallHit: stiltonAudio.gag, onMessage: setMessage,
    onAutomaticFart: () => {
      // Expiry always sounds and blooms at his real position, even on a miss.
      // No teleport, F press, item drop or panel can trigger this first fart.
      const blockerIds = new Set(stiltonReturnGirls().map(girl => girl.id));
      stiltonAudio.setPanting(false);
      recordFartEffect(state.player);
      const result = emitFart(state.girls, { automatic: true, origin: clonePoint(state.player),
        direction: { x: 1, y: 0 }, radius: LEGO_STILTON_CONFIG.fartRadius, solids, cats: state.cats,
        onCatMeow: cats => stiltonAudio.meow(cats.length) });
      const adults = reactHouseholdToFart(state, { origin: clonePoint(state.player), radial: true,
        radius: LEGO_STILTON_CONFIG.fartRadius, solids, onMessage: setMessage });
      reactToUntargetedFart(result, adults);
      // Every girl reached by the blast reacts, including a partial group.
      // An actual hit on a Lego girl earns subsequent F; any remaining girls
      // can then be cleared with subsequent smaller directed F presses.
      return result.affected.some(girl => blockerIds.has(girl.id));
    },
  });
  if (chapter.phase === 'return') stiltonAudio.setPanting(chapter.waiting);
  if (flying && !chapter.flight?.started) clearMovementKeys();
  if (chapter.phase !== 'return' || chapter.waiting) cancelStiltonReturnApproach();
  updateStiltonScent(dt);
}

function playerCarriedItemPose() {
  const { player } = state;
  const anchors = broichanAnchors(player, playerVisualPose(), state.animationTime);
  const direction = anchors.noseDirection ?? player.facing;
  const mouthOffset = {
    x: anchors.mouth.x + direction.x * 9 - player.x,
    y: anchors.mouth.y + direction.y * 9 - player.y,
  };
  const mouthDistance = Math.hypot(mouthOffset.x, mouthOffset.y) || 1;
  if (player.jump || player.furnitureSurface) return { position: { x: player.x + mouthOffset.x, y: player.y + mouthOffset.y }, direction };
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
  const touching = activeStorageDestinations().filter(candidate =>
    itemTouchesDestination(item, candidate, carriedPose.position)
      && !isSightBlocked(carriedPose.position, candidate.position, solids)
      && !isSightBlocked(state.player, carriedPose.position, solids));
  const destination = touching.find(candidate => candidate.id === item.correctStorageId) ?? touching[0];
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
  updateBedroomMission();
  state.lastRejectedDestinationId = null;
  if (checkCompletion()) {
    return;
  } else {
    setMessage(`${item.label} stored in the ${destination.label}.`);
  }
}

function checkCompletion() {
  if (state.player.jump) return false;
  if (hasFocusedGirlsObjectives && state.girls) {
    if (!state.girls.complete || completedItems().length !== requiredItems().length) return false;
    state.status = "success";
    cancelTapSteps();
    state.player.action = null;
    choir.stop();
    broichanCall.stop();
    setMessage(scenario === 'cats'
      ? 'Lucy has helped all three cats, one at a time. Press Shift+R to replay the deterministic cat scenario.'
      : "The girls are tidying their rooms, Dusky is with Lucy, and every Lego block is in the provisional tub. Press Shift+R to replay.");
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
    setMessage(scenario === "james" ? "Everything put away! Press Shift+R to replay Master’s encounter."
      : "House ready! Every required item is put away and the rug is clean.");
    return true;
  }
  return false;
}

function houseworkComplete() {
  return requiredItems().every(item => item.state === 'stored')
    && legoRemaining(state.girls) === 0 && roomItemsRemaining(state.girls) === 0
    && (!state.family || state.family.hoover.mode === 'finished') && furnitureRemaining() === 0;
}

function houseIsTidy() {
  return !cheeseRemaining() && houseworkComplete();
}

function startKissesEnding(guestsInside = true) {
  state.status = 'success';
  state.ending = { kind: 'kisses', elapsed: 0 };
  cancelTapSteps();
  clearMovementKeys();
  state.player.action = null;
  choir.stop();
  broichanCall.stop();
  stiltonAudio.stop();
  setMessage(guestsInside
    ? 'The house is tidy as Granny and Grandpa come inside! Mistress and Broichan exchange a wild flurry of kisses.'
    : 'The house is tidy! Mistress and Broichan exchange a wild flurry of kisses.');
}

function fail(reason) {
  if (state.status !== "playing") return;
  state.status = "failure";
  cancelTapSteps();
  state.player.action = null;
  choir.stop();
  broichanCall.stop();
  stiltonAudio.stop();
  clearMovementKeys();
  setMessage(reason);
}

function updateHouseholdGirls(dt, duringPan = false) {
  const legoWasOut = state.girls.legoStage === 'out';
  updateGirls(state.girls, dt, {
    player: state.player,
    catChallenge: state.catChallenge,
    catChallengeRoom: layers.architecture.floorZones.find(zone => zone.id === 'lucy-bedroom')?.rect,
    cuddleChaseEnabled: !duringPan && !scenario,
    cuddleChaseAggressive: !scenario && !state.householdSequence.parentsReady,
    cats: state.cats,
    solids,
    callHeld: !duringPan && sniffHeld(),
    playerBusy: duringPan || Boolean(stiltonChallengeOpen() || stiltonCleanupActive() || state.player.furnitureSurface || state.player.forcedReturn
      || state.player.jump?.stiltonReturn || state.legoChapter?.waiting || hooverHoldsPlayer(state.family) || girlsShouldCallInWing()),
    isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
    planRoute: requestGirlRoute,
    trafficStep,
    seatAvailable: id => !jamesReservesSofa(id)
      && !state.furnitureRestoration?.jobs.some(job => job.id === id && !job.restored),
    canActorStand: canAutonomousStand,
    canActorTraverse: canAutonomousTraverse,
    blockerAt: dynamicBlockerAt,
    onGirlChaseStarted: girlId => stiltonAudio.girlChase(girlId),
    onLucySummoned: (cat) => {
      broichanCall.play();
      setMessage(`Broichan snorts and whines loudly. Lucy is coming to move ${cat.label}.`);
    },
    onLucyReleased: (cat) => {
      broichanCall.play();
      setMessage(`Lucy lets ${cat.label} go with a final cuddle.`);
    },
    onLucyRouteBlocked: () => setMessage('Lucy heard Broichan, but cannot find a clear route to the selected cat yet.'),
    onLucyCallCancelled: () => setMessage('Broichan stops before Lucy hears him. Hold C near the cat to call her.'),
    onGirlDropsMess: addGirlMess,
    onCuddleStarted: (girl, seconds) => {
      if (seconds !== null) setMessage(`${girl.label} caught Broichan for a three-second cuddle! Dodge the girls while tidying.`);
    },
    onCuddleReleased: () => setMessage('Cuddle over! Broichan has a moment to get away.'),
  });
  if (!legoWasOut && state.girls.legoStage === 'out' && state.legoChapter && state.livingRoomMission?.chapterFlow) {
    state.legoIntroAt = state.animationTime + HOUSEHOLD_SEQUENCE.legoSignpostSeconds;
  }
}

function sofaGreetingTargets() {
  const { james, player } = state;
  const sofa = furnitureById.get(james.sofaRest.sofaId);
  return [player.radius + 3, player.radius + 12].flatMap(offsetY =>
    [0.56, 0.44, 0.5, 0.62, 0.38].map(u => furnitureLocalPoint(sofa, { u, v: 1, offsetY })))
    .filter(point => canAutonomousStand(player, point) && !state.looseItems.some(item =>
      item.state === 'loose' && Math.hypot(item.position.x - point.x, item.position.y - point.y) <= item.radius + player.radius));
}

function sofaGreetingFacing(point) {
  const dx = state.james.x - point.x, dy = state.james.y - point.y;
  const gap = Math.hypot(dx, dy) || 1;
  return { x: dx / gap, y: dy / gap };
}

function updateSofaGreeting(dt) {
  if (dt <= 0) return false;
  const { james, player } = state;
  const approachSpeed = 170;
  if (!state.sofaGreeting) {
    const targets = sofaGreetingTargets();
    const direct = targets.find(point => canAutonomousTraverse(player, player, point));
    state.sofaGreeting = { phase: 'approach', elapsed: 0, targets,
      step: direct ? { routeIndex: 0, returnData: { route: [direct], runSpeed: approachSpeed } } : null };
    james.speechRemaining = 0;
    setMessage('');
  }
  const greeting = state.sofaGreeting;
  greeting.elapsed += dt;
  if (greeting.phase === 'approach' && greeting.elapsed < 4) {
    player.velocity = { x: 0, y: 0 };
    if (!greeting.step && greeting.targets.length) {
      const result = requestActorRoute(player, greeting.targets[0], { connector: 'direct' });
      if (isRoutePending(result)) return false;
      const route = routePoints(result);
      greeting.targets.shift();
      if (route?.length) greeting.step = { routeIndex: 0, returnData: { route, runSpeed: approachSpeed } };
    }
    if (greeting.step) {
      const step = nextForcedReturnStep({ position: player, forcedReturn: greeting.step, dt });
      if (canAutonomousTraverse(player, player, step.position)) {
        const dx = step.position.x - player.x, dy = step.position.y - player.y;
        Object.assign(player, step.position, { facing: step.facing, velocity: { x: dx / dt, y: dy / dt } });
        player.locomotion = advanceLocomotion(player.locomotion, player, {}, dt, Math.hypot(dx, dy));
        greeting.step = step.forcedReturn;
        if (step.complete) {
          greeting.phase = 'pawing';
          greeting.elapsed = 0;
          player.velocity = { x: 0, y: 0 };
          player.facing = sofaGreetingFacing(player);
        }
        return false;
      }
      greeting.step = null;
    }
    if (greeting.targets.length) return false;
  } else if (greeting.phase === 'pawing') {
    player.locomotion = advanceLocomotion(player.locomotion, player, {}, dt, 0);
    if (greeting.elapsed < 1.15) return false;
  } else if (greeting.phase === 'question') {
    player.locomotion = advanceLocomotion(player.locomotion, player, {}, dt, 0);
    if (greeting.elapsed < 1.45) return false;
    james.speechRemaining = 0;
    james.opening.greetingAttention = false;
    state.sofaGreeting = null;
    return true;
  }
  // With the sofa boxed in by an edited layout, the question still plays.
  navigationQueue.cancel(player);
  player.velocity = { x: 0, y: 0 };
  player.facing = sofaGreetingFacing(player);
  james.facing = { x: -player.facing.x, y: -player.facing.y };
  james.opening.greetingAttention = true;
  james.speech = 'What do you want?';
  james.speechRemaining = 1.45;
  setMessage(james.speech);
  stiltonAudio.masterQuestion();
  greeting.phase = 'question';
  greeting.elapsed = 0;
  return false;
}

function update(dt) {
  if (document.hidden || editingFurniture || !controlsPanel.hidden || storyUI?.paused || volumeMixer?.open) return;
  if (storyPanelsPending()) {
    updateStoryDelay(state.story, dt);
    return;
  }
  if (state.lorna?.kitchenSpeech) {
    state.lorna.kitchenSpeech.remaining -= dt;
    if (state.lorna.kitchenSpeech.remaining <= 1e-8) state.lorna.kitchenSpeech = null;
  }
  if (['playing', 'opening'].includes(state.status) || state.cameraCue?.kind === 'library') {
    advanceTraffic(dt);
    navigationQueue.advance();
  }
  if (state.status === 'mission-cue') {
    const cue = state.cameraCue;
    const libraryHandoff = cue.kind === 'library' && state.legoChapter;
    cue.elapsed += dt;
    if (libraryHandoff) {
      state.animationTime += dt;
      if (cue.holdSeconds === Infinity && cue.elapsed >= cue.panSeconds) {
        requestGirlsLego(state.girls);
        updateHouseholdGirls(dt, true);
        const spilled = state.girls.legoStage === 'out';
        // Give control back if the live route stays blocked by furniture or
        // another character. The same gathering continues in ordinary play.
        const blocked = cue.elapsed >= cue.panSeconds + HOUSEHOLD_SEQUENCE.legoGatherLimitSeconds
          && state.girls.legoStage === 'gathering';
        if (spilled || blocked) {
          cue.holdSeconds = cue.elapsed - cue.panSeconds + (spilled ? HOUSEHOLD_SEQUENCE.legoRevealSeconds : 0);
          if (spilled) setMessage('The girls have tipped out the Lego. Hold T + WASD to try tidying it.');
        }
      }
    } else advanceLegoTip(state.girls, dt);
    if (cue.elapsed >= cue.prePanSeconds + cue.panSeconds * 2 + cue.holdSeconds) {
      state.camera = clonePoint(cue.from);
      state.cameraCue = null;
      state.status = 'playing';
      clearMovementKeys();
      if (libraryHandoff) {
        updateLegoGameplay(0);
        updateMission(0);
      }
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
      planRoute: requestActorRoute,
      trafficStep,
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      onMessage: setMessage,
    });
    if (state.james.opening?.complete && updateSofaGreeting(dt)) {
      state.status = 'playing';
      state.camera = clonePoint(state.player);
      state.cameraStart = clonePoint(state.player);
      clearMovementKeys();
      updateMission(0);
      syncMusic();
    }
    return;
  }
  if (state.status !== "playing") return;
  state.animationTime += dt;
  state.sniffPulse = Math.max(0, state.sniffPulse - dt);
  for (const actor of humanActors()) {
    if (actor.furnitureRebuke) actor.furnitureRebuke.remaining = Math.max(0, actor.furnitureRebuke.remaining - dt);
    if (actor.fartReaction) actor.fartReaction.remaining = Math.max(0, actor.fartReaction.remaining - dt);
  }
  updateWatchers(dt);
  const animationStart = { x:state.player.x, y:state.player.y };
  const startedOnFoot = !state.player.jump && !state.player.furnitureSurface
    && !state.player.crawlSpaceId && !state.player.forcedReturn && !(state.player.impactRecovery > 0)
    && !state.girls?.cuddledBy && !girlsRestrainingPlayer(state.girls);
  updatePlayer(dt);
  updateFurnitureSupport();
  const pushContext = {
    player: state.player,
    solids,
    isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
    canPlayerStand: (point, radius, ignoredGirlId) => canStandAt(point.x, point.y, radius, { ignoredGirlId }),
    canActorStand: canAutonomousStand,
    gripClear: (from, to) => !isSightBlocked(from, to, solids),
    planRoute: requestActorRoute,
    onMessage: setMessage,
  };
  let protest = { started: false };
  if (state.girls && (!state.legoChapter || ['waiting', 'try', 'find', 'cleanup', 'retry', 'return', 'departing'].includes(state.legoChapter.phase))
    && !state.legoChapter?.waiting && !state.player.furnitureSurface && !hooverHoldsPlayer(state.family)) {
    protest = beginPlayCirclePush(state.girls, state.player, {
      ...pushContext,
      movementHeld: movementHeld(),
    });
  }
  if (protest.started) {
    cancelTapSteps();
  }
  if (state.girls) {
    const physicalPush = updatePlayCirclePush(state.girls, dt, pushContext);
    if (physicalPush.active) {
      cancelTapSteps();
    }
  }
  if (state.cats) {
    updateCats(state.cats, dt, {
      player: state.player,
      solids,
      socialTargets: [...(state.girls?.girls ?? []), ...(state.james ? [state.james] : [])],
      canStand: canAutonomousStand,
      canTraverse: canAutonomousTraverse,
      blockerAt: dynamicBlockerAt,
      planRoute: requestCatRoute,
      trafficStep,
      holdPerch: cat => Boolean(state.legoChapter && !state.legoChapter.fartUnlocked && !cat.fartReactionCount
        && cat.id === LEGO_CHAIR_CAT.catId && activeCatFurnitureSpot(cat)?.furnitureId === LEGO_CHAIR_CAT.furnitureId),
      onFurnitureRetreat: (cat, spot) => setMessage(
        `${cat.label} darts toward ${spot?.label ?? 'a clear perch'} before Broichan can get any closer.`,
      ),
    });
  }
  reactPlayerToCats(state.cats, state.player, {
    lucyCallStatus: cat => state.catChallenge?.available && !state.catChallenge.recruited
      ? 'optional-available' : lucyCallAvailability(state.girls, state.cats, state.player, cat.id).status,
    onMessage: setMessage,
  });
  updateCatChallenge(state.catChallenge, {
    nervous: nervousCatNearPlayer(state.cats, state.player), cats: state.cats,
    unlocked: state.girls?.catHelpUnlocked !== false,
    moving: startedOnFoot && !state.player.jump && !state.player.furnitureSurface && !state.player.crawlSpaceId
      && !state.player.forcedReturn && !state.girls?.cuddledBy && !girlsRestrainingPlayer(state.girls)
      && !(state.player.impactRecovery > 0)
      && Math.hypot(state.player.x - animationStart.x, state.player.y - animationStart.y) > 0.0001,
  });
  state.player.locomotion = advanceLocomotion(state.player.locomotion, state.player,
    state.legoChapter?.waiting || state.player.fartFright || stiltonCleanupActive() ? playerVisualPose() : actionPose(state.player.action), dt,
    Math.hypot(state.player.x - animationStart.x, state.player.y - animationStart.y));
  checkRestrictedDetection();
  const eatingPatch = sniffHeld() ? nearbyCottageCheese() : null;
  if (eatingPatch && !movementHeld()) {
    const dx = eatingPatch.x - state.player.x, dy = eatingPatch.y - state.player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1) state.player.facing = { x: dx / distance, y: dy / distance };
  }
  const cheeseEvent = updateCottageCheese(state.cottageCheese, dt, sniffHeld(), eatingPatch);
  if (cheeseEvent === 'gurk') stiltonAudio.gurk();
  if (cheeseEvent === 'sick') setMessage('Too fast! Broichan brought his last mouthful back up. Release C or Square and take a breather.');
  if (cheeseEvent === 'clean') {
    setMessage('Kitchen floor licked clean! Check the remaining tidying before Granny and Grandpa come inside.');
    mistressSays(MISTRESS_POTS_LINE, KITCHEN_DELIVERY.potsLineSeconds);
  }
  if (!stiltonChallengeOpen() && !stiltonCleanupActive() && !state.player.fartFright && !state.player.jump && !state.player.furnitureSurface && !state.player.forcedReturn && !girlsRestrainingPlayer(state.girls) && !hooverHoldsPlayer(state.family)) {
    maybePickUp();
    maybeStore();
  }
  if (state.girls) {
    updateHouseholdGirls(dt);
    if (state.girls.cuddledBy || girlsRestrainingPlayer(state.girls)) {
      if (state.girls.cuddledBy) clearMovementKeys();
      cancelTapSteps();
      state.player.velocity = { x: 0, y: 0 };
    }
    updateLegoGameplay(dt);
    if (storyPanelsPending()) return;
    const sweepPose = actionPose(state.player.action);
    const movedLego = sweepPose.sweepActive && (!state.legoChapter || ['sweep', 'complete'].includes(state.legoChapter.phase)) ? sweepLego(state.girls, {
      player: state.player,
      pose: sweepPose,
      tail: sweepTailGeometry(state.player, sweepPose, state.animationTime),
      dt,
      solids,
      cats: state.cats,
    }) : 0;
    if (movedLego > 0) setMessage(`${legoRemaining(state.girls)} Lego blocks remain outside the provisional tub.`);
    if (checkCompletion()) return;
  }
  if (state.status !== "playing") return;
  updateBedroomGirlCalls(dt);
  if (state.james) {
    const dinner = state.cottageCheese?.delivery;
    updateJames(state.james, dt, {
      items: state.looseItems, destinations: layers.storageDestinations, player: state.player,
      dinner, onDinnerEvent,
      furnitureJobs: state.furnitureRestoration?.jobs, restoreFurniture: restoreMissionFurniture,
      sofaAvailable: jamesSofaAvailable,
      clearSofa: id => shooCatsFromFurniture(state.cats, id, { solids, canStand: canAutonomousStand,
        onShoo: cat => setMessage(`Master shoos ${cat.label} off the sofa before sitting down.`) }),
      solids, collision: runtimeWorld.syncSolids(solids), geometryRevision: runtimeWorld.revision,
      bounds: jamesConfig.navigation.bounds, config: jamesConfig,
      dynamicActors: floorActors().filter(actor => actor.id !== 'james' && actor.id !== 'player'),
      planRoute: requestActorRoute,
      trafficStep,
      canReposition: state.bedroomStealth?.phase === 'retrieving' ? canTrafficTraverse : null,
      // Floor-region overlaps are authored with Broichan's padding. Reusing
      // that admission keeps real door bridges connected for a larger actor;
      // Master's full radius is still swept against every wall and fixture.
      isWalkable: (point, radius) => hasFloorAt(point.x, point.y, Math.min(radius, layers.collisionGeometry.playerRadius)),
      onMessage: setMessage,
    });
    if (state.player.hallChestCoverId) checkRestrictedDetection();
    if (state.cameraCue?.kind === 'kitchen-delivery') {
      state.cameraCue.elapsed += dt;
      state.cameraCue.target = clonePoint(state.james);
    } else if (state.cameraCue?.kind === 'kitchen-reply') {
      state.cameraCue.elapsed += dt;
    } else if (dinner?.phase === 'lift'
      || (dinner?.phase === 'fetch' && state.james.mode === 'kitchen-delivery' && state.james.moving)) {
      state.cameraCue = { kind: 'kitchen-delivery', from: clonePoint(state.camera), target: clonePoint(state.james),
        panSeconds: 0.65, holdSeconds: Infinity, elapsed: dt };
    }
    if (state.bedroomStealth) state.bedroomStealth.girlAlert = state.james.bedroomWatch?.report ?? null;
    if (checkCompletion()) return;
  }

  updateMission(dt);
  if (state.status === 'mission-cue' || storyOverlayPaused()) return;
  const kitchenReady = state.cottageCheese?.phase === 'waiting' && state.family != null && houseworkComplete();
  const guestClockRunning = tuning.lornaEnabled && !state.debugTimerFrozen && !kitchenIntroductionActive();
  const familyStep = state.family ? updateFamily(state.family, dt, {
    player: state.player, items: state.looseItems, destinations: layers.storageDestinations,
    get solids() { return solids; },
    get rugFurniture() { return furnitureOnRug(furniture, state.family.config.rug); },
    planRugFurniture: nextRugFurnitureJob, pushRugFurniture,
    canStand: canAutonomousStand, canTraverse: canAutonomousTraverse,
    planRoute: requestActorRoute, blockerAt: dynamicBlockerAt, trafficStep,
    pressureRunning: guestClockRunning,
    arrivalTriggers: { 'library-cleared': Boolean(state.householdSequence?.parentsReady) },
    taxiAtDoor: kitchenReady,
    playerBusy: !canPerformAction(state.player) || Boolean(state.player.fartFright || state.girls?.cuddledBy)
      || girlsRestrainingPlayer(state.girls),
    onMessage: setMessage,
  }) : null;
  if (kitchenReady && state.family.guestPhase === 'entrance') startKitchenDelivery();
  else if (familyStep?.guestsArrivedNow) setMessage('The airport taxi is here! Granny and Grandpa are waiting at the entrance.');
  if (familyStep?.guestsEnteredNow && state.family.config.endsOnGuestEntry !== false) {
    if (houseIsTidy()) startKissesEnding();
    else fail('Granny and Grandpa have come inside before the house was tidy. Game over.');
    if (state.status !== 'playing') return;
  }
  if (state.status === 'mission-cue' || checkCompletion()) return;
  syncStoryGuidance();
  if (storyOverlayPaused()) return;
  const cue = state.cameraCue;
  if (cue?.kind === 'spill') {
    const replyAt = cue.panSeconds + KITCHEN_DELIVERY.spillCrySeconds;
    if (cue.elapsed < replyAt && cue.elapsed + dt >= replyAt) {
      state.james.speechRemaining = 0;
      mistressSays(MISTRESS_SPILL_LINE, KITCHEN_DELIVERY.spillReplySeconds, true);
    }
    cue.elapsed += dt;
    cue.from = clonePoint(state.player);
    if (cue.elapsed >= cue.panSeconds * 2 + cue.holdSeconds) {
      state.camera = cue.from;
      state.cameraCue = null;
    }
  }
}

const { updateHud, updateFamilyHud, updateGirlsHud, updateCatsHud, updateJamesHud } = createGameHud({
  scenario, tuning, missionStrip, missionTitle, missionHint, missionHintButton, missionLocationButton, missionContext,
  entryClock, entryTime, entryClockLabel, entryClockNote, entryClockStart,
  catChallengeStrip, catChallengeTitle, catChallengeHint, catChallengeHintButton,
  actionButtons, controlsPanel, characterReadout, familyReadout, girlsReadout,
  catsReadout, jamesReadout, woodFrictionValue, woodFrictionInput, debugTimerToggle, progressValue,
  cameraZoomOutput, statusText, carriedIndicator, carriedName, carriedIconContext,
  carriedIcon, dropButton, requiredItems, completedItems,
  girlsRemainingItems, furnitureRemaining, remainingObjectives, playerControlLocked,
  get storyGuidance() { return currentStoryGuidance(); },
  get catGuidance() { return catChallengeGuidance(state.catChallenge, state.story); },
  get storyPaused() { return storyOverlayPaused(); },
  drawCarriedItemIcon: (...args) => drawCarriedItemIcon(...args),
  get state() { return state; },
  get editingFurniture() { return editingFurniture; },
  get jamesEncounter() { return jamesEncounter; },
});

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
  // At normal zoom, narrow or shallow screens still need room for the full
  // jump in front of the follow margin.
  const minimumSpan = JUMP_CONFIG.maxDistance * 2.5;
  const baseScale = Math.min(
    Math.max(metrics.height / CAMERA_WORLD_HEIGHT, metrics.width / CAMERA_WORLD_WIDTH),
    metrics.width / minimumSpan, metrics.height / minimumSpan,
  );
  const zoom = clampCameraZoom(state.cameraZoom);
  const scale = baseScale * zoom;
  const visibleWidth = metrics.width / scale;
  const visibleHeight = metrics.height / scale;
  const halfWidth = visibleWidth / 2;
  const halfHeight = visibleHeight / 2;
  if (state.cameraCue) {
    const { from, target, prePanSeconds = 0, panSeconds: pan, holdSeconds } = state.cameraCue;
    const elapsed = Math.max(0, state.cameraCue.elapsed - prePanSeconds);
    const t = elapsed < pan ? elapsed / pan
      : elapsed < pan + holdSeconds ? 1
        : Math.max(0, 1 - (elapsed - pan - holdSeconds) / pan);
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

const {
  withWorldTransform, fillRectShape, drawFloor, drawWalls, drawWindowsAndDoors,
  fixtureColor, furnitureColor, drawFixtureDetail, drawStaticEntities,
  drawConcealmentZones, drawRestrictedWing, drawJamesSight, drawStorageDestination,
  drawItemToken, drawCarriedItemIcon, drawLooseItem, drawSniffPulse, drawStunStars,
  drawBroichan, drawOverlay, draw,
} = createSceneRenderer({
  context, carriedIcon, carriedIconContext, performance, scenario, tuning,
  restrictedRegions, watchers, placementStore, canvasMetrics, viewFor,
  concealedItemsIn, playerCarriedItemPose, playerVisualPose, activeStorageDestinations, nearbyHidingZone,
  visibleStiltonScent,
  get controllerActive() { return gamepadInput.active; },
  get state() { return state; },
  get layers() { return layers; },
  get furniture() { return furniture; },
  get fixedFixtures() { return fixedFixtures; },
  get furnitureById() { return furnitureById; },
  get editingFurniture() { return editingFurniture; },
  get editorUI() { return editorUI; },
  get solids() { return solids; },
  get geometryRevision() { return runtimeWorld.syncSolids(solids).revision; },
});

const controllerKeycaps = [...document.querySelectorAll('[data-controller-label]')];
let showingControllerKeycaps = false;

function updateControllerKeycaps() {
  if (gamepadInput.active === showingControllerKeycaps) return;
  showingControllerKeycaps = gamepadInput.active;
  for (const keycap of controllerKeycaps) {
    keycap.dataset.keyboardLabel ??= keycap.textContent;
    keycap.textContent = showingControllerKeycaps ? keycap.dataset.controllerLabel : keycap.dataset.keyboardLabel;
  }
}

function frame(timestamp) {
  gamepadInput.poll();
  updateControllerKeycaps();
  if (state.lastTimestamp === null) state.lastTimestamp = timestamp;
  const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
  state.lastTimestamp = timestamp;
  // Authoring and its previews render on editor actions. Keep the paused
  // backdrop still instead of invalidating the HUD/canvas during native scroll.
  // Advancing the timestamp here also prevents catch-up time on returning.
  if (storyUI?.editing) { requestAnimationFrame(frame); return; }
  syncMusic();
  if (state.ending?.kind === 'kisses' && state.status === 'success' && !storyOverlayPaused() && !state.lorna?.kitchenSpeech) {
    state.animationTime += dt;
    state.ending.elapsed += dt;
  }
  update(dt);
  canvas.dataset.navigation = JSON.stringify(navigationQueue.stats());
  canvas.dataset.traffic = JSON.stringify(traffic.stats());
  syncStoryGuidance();
  storyUI?.render();
  updateHud();
  draw();
  requestAnimationFrame(frame);
}

function normaliseKey(key) {
  const lower = key.toLowerCase();
  return ["w", "a", "s", "d"].includes(lower) ? lower : null;
}

function setControlsOpen(open) {
  if (open) { choir.stop(); broichanCall.stop(); stiltonAudio.stop(); }
  clearMovementKeys();
  controlsPanel.hidden = !open;
  syncMusic();
  if (!open) void circusMusic.unlock();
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
      ? "Guest countdown resumed. Returning to play."
      : "Guest countdown paused.",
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
  if (!enabled && state.player.forcedReturn && state.player.forcedReturn.returnData?.watcherId !== 'james') {
    state.player.forcedReturn = null;
    state.player.velocity = { x: 0, y: 0 };
    state.player.wasSprinting = false;
    clearMovementKeys();
  }
  // Switching to practice allows play to continue after the guests enter.
  if (!enabled && state.status === "failure") state.status = "playing";
  saveTuning();
  setMessage(state.family
    ? enabled ? 'The guest countdown is enabled. Mistress is busy cooking.' : 'Practice: the guest countdown is paused.'
    : enabled ? "Mistress’s patrol is enabled." : "Practice: Mistress’s patrol is disabled.");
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
  if (storyOverlayPaused() || document.hidden || editingFurniture || state.status !== 'playing' || !controlsPanel.hidden) return;
  if (kind === 'bark') {
    if (playerControlLocked() || !canPerformAction(state.player) || !barkAtHoover(state.family, state.player, solids)) return;
    cancelTapSteps();
    state.player.action = null;
    state.player.velocity = { x: 0, y: 0 };
    state.player.facing = playerVisualPose().targetFacing;
    choir.stop();
    broichanCall.bark(state.family.config.hooverChallenge.barkSeconds);
    updateHud();
    return;
  }
  if (state.player.fartFright) { setMessage('Broichan is investigating that noise. WASD settles him.'); return; }
  if (stiltonChallengeOpen() || state.cottageCheese?.retchRemaining > 0) return;
  if (state.legoChapter?.phase === 'cleanup') {
    setMessage('Hold C or □ beside the puddle to lick it up before retrying the level.');
    return;
  }
  if (hooverHoldsPlayer(state.family)) {
    setMessage('Give Broichan a moment to get his paws under him.');
    return;
  }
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
      : state.legoChapter ? 'F unlocks after the automatic Stilton fart sends the girls away. Follow the current Lego task.'
        : 'Farting becomes available when the girls get the Lego out.');
    return;
  }
  if (kind === "fart" && state.girls.fartSupply <= 0) {
    setMessage("Broichan has no farts left. Press Shift+R to retry the prototype.");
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

function setSoundMuted(muted) {
  choir.setMuted(muted);
  broichanCall.setMuted(muted);
  circusMusic.setMuted(muted);
  stiltonAudio.setMuted(muted);
  soundToggle.textContent = muted ? "Unmute" : "Mute";
  soundToggle.setAttribute("aria-label", muted ? "Unmute all audio" : "Mute all audio");
  soundToggle.setAttribute("aria-pressed", String(muted));
  soundToggle.setAttribute("title", muted ? "All audio muted" : "Mute music and sound effects");
  musicToggle.dataset.playing = String(circusMusic.playing);
}

entryClockStart.addEventListener('click', () => {
  if (entryClock.hidden || entryClockStart.hidden) return;
  setLornaEnabled(true);
  canvas.focus?.({ preventScroll: true });
});

function toggleCharacterSound() {
  setSoundMuted(!choir.muted);
  tuning.soundMuted = choir.muted;
  saveTuning();
  soundToggle.blur();
  if (!choir.muted) { void circusMusic.unlock(); void broichanCall.unlock(); void stiltonAudio.unlock(); }
}

function syncMusic() {
  const introWasComplete = state.introMusicComplete;
  const initialIntroPending = [state.story.active, ...state.story.queue].some(beat =>
    beat?.taskId === 'living-room' && beat.beat === 'intro' && !beat.replay);
  if (!state.introMusicComplete && state.status !== 'opening' && !initialIntroPending
    && (!storyEnabled || state.story.seen.includes('living-room:intro'))) state.introMusicComplete = true;
  circusMusic.setArrangement(state.introMusicComplete ? 'full' : 'bass',
    { restart: !introWasComplete && state.introMusicComplete });
  circusMusic.setPaused(editingFurniture || Boolean(storyUI?.editing) || !controlsPanel.hidden || Boolean(document.hidden));
  musicToggle.dataset.arrangement = circusMusic.arrangement;
  musicToggle.dataset.playing = String(circusMusic.playing);
}

musicToggle.addEventListener('click', () => {
  circusMusic.setEnabled(!circusMusic.enabled);
  musicToggle.textContent = circusMusic.enabled ? 'Music on' : 'Music off';
  musicToggle.setAttribute('aria-pressed', String(circusMusic.enabled));
  syncMusic();
  if (circusMusic.enabled) void circusMusic.unlock();
});
// Retry on input when the browser blocked the initial autoplay request.
// A successful startup keeps its existing loop across later gestures.
// Capture input before instruction panels consume it.
function unlockGameAudio() {
  syncMusic();
  void circusMusic.unlock();
  void broichanCall.unlock();
  void stiltonAudio.unlock();
}
for (const eventName of ['keydown', 'pointerdown']) window.addEventListener(eventName, event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || volumeMixer?.open) return;
  unlockGameAudio();
}, true);
function onGameVisibilityChange() {
  state.lastTimestamp = null;
  if (document.hidden) volumeMixer?.stopPreview();
  syncMusic();
  if (document.hidden) {
    clearMovementKeys(); cancelTapSteps(); cancelCharacterAction();
    choir.stop(); broichanCall.stop(); stiltonAudio.stop();
  }
  else void circusMusic.unlock();
}
document.addEventListener?.('visibilitychange', onGameVisibilityChange);
window.addEventListener('pagehide', () => {
  volumeMixer?.stopPreview();
  circusMusic.setPaused(true);
});

function toggleInfoPanels() {
  const showing = document.querySelector('.play-area').classList.toggle('show-info-panels');
  infoToggle.setAttribute('aria-pressed', String(showing));
  infoToggle.setAttribute('aria-label', showing ? 'Hide character details' : 'Show character details');
}

function controllerMenuItems() {
  return [...document.querySelectorAll('.level-picker a'), restartButton];
}

function focusControllerMenu(step) {
  const items = controllerMenuItems();
  const current = items.indexOf(document.activeElement);
  const next = current < 0 ? (step < 0 ? items.length - 1 : 0)
    : (current + step + items.length) % items.length;
  items[next].focus();
}

function startStiltonLump() {
  const chapter = state.legoChapter;
  if (state.status === 'playing' && chapter?.phase === 'eat' && chapter.flight) chapter.flight.started = true;
}

const gamepadInput = createGamepadInput({
  navigator: window.navigator,
  get mode() {
    if (document.hidden || document.hasFocus?.() === false || editingFurniture || storyUI?.editing || volumeMixer?.open) return 'disabled';
    if (state.story.active) return 'story';
    if (storyOverlayPaused()) return 'disabled';
    if (!controlsPanel.hidden) return 'controls';
    if (state.status !== 'playing') return 'waiting';
    if (state.legoChapter?.phase === 'hamper') return 'hamper';
    if (state.legoChapter?.phase === 'eat') return 'flight';
    return 'play';
  },
  onInput: unlockGameAudio,
  beginControllerMovement() {
    cancelFartFright(state.player);
    cancelTapSteps();
  },
  releaseSniff() { if (!heldKeys.has('c')) cancelDogActionPress(); },
  releaseSweep() {
    if (!heldKeys.has('t') && state.player.action?.kind === 'sweep' && state.player.action.held) cancelCharacterAction();
  },
  showControls(open) {
    setControlsOpen(open);
    if (open) focusControllerMenu(0);
  },
  moveControl: focusControllerMenu,
  confirmControl() {
    const focused = document.activeElement;
    if (!controllerMenuItems().includes(focused)) { focusControllerMenu(0); return; }
    if (focused === restartButton) setControlsOpen(false);
    focused.click();
  },
  advanceStory, skipStory, tryOpeningBumtache, chooseHamperItem, startStiltonLump,
  useDogAction() { if (!heldKeys.has('c')) useDogAction(); },
  beginPlayerJump, performCharacterAction, dropCarriedItem, requestMissionHint,
});

mountGameInput({
  window, document, canvas, controlsPanel, heldKeys, movementPresses, actionButtons,
  soundToggle, restartButton, dropButton, debugTimerToggle, woodFrictionInput, tuning,
  lornaEnabledInput, controlsToggle, controlsClose,
  infoToggle, missionHintButton, useDogAction, beginPlayerJump, cancelDogActionPress, performCharacterAction, normaliseKey,
  beginMovementPress, resetGame, dropCarriedItem, setControlsOpen, toggleInfoPanels,
  endMovementPress, cancelCharacterAction, setCameraZoom, clearMovementKeys,
  cancelTapSteps, choir, broichanCall, toggleCharacterSound, toggleDebugTimer,
  stiltonAudio, chooseHamperItem,
  get barkKey() { return state.family?.config.hooverChallenge.key ?? HOOVER_CHALLENGE.key; },
  startStiltonLump,
  get controllerSniffHeld() { return gamepadInput.sniff; },
  get controllerSweepHeld() { return gamepadInput.sweep; },
  saveTuning, updateHud, setLornaEnabled, requestMissionHint,
  get state() { return state; },
  get editingFurniture() { return editingFurniture; },
  get storyPaused() { return storyOverlayPaused(); },
});

ensurePlaytestSpawn();
startSelectedMission();
// Offline engine regressions provide a minimal DOM; browser UI mounts in the real document.
if (document.createElement) {
  editorUI = mountFurnitureEditor({ document, window, canvas, baseline: layoutBaseline, store: placementStore,
    onMode: setFurnitureEditing, onApply: applyFurnitureLayout, getPlayView: () => viewFor(canvasMetrics()),
    getPlayCollision: id => solids.some(solid => solid.id === id) });
  if (query.get('edit') === '1') editorUI.setMode(true);
  storyUI = mountStoryUI({ document, window, store: storyStore, planStore: storyPlanStore,
    getProgress: () => state.story, getTaskId: currentStoryTaskId, getContent: playableStoryContent,
    onPause: pauseForStory, onResume: resumeFromStory,
    onAdvance: advanceStory, onSkip: skipStory, onReplay: replayCurrentStory, onBumtache: tryOpeningBumtache,
  });
  volumeMixer = mountVolumeMixer({ document, storage: placementStorage, music: circusMusic,
    effects: stiltonAudio, choir, dog: broichanCall, toggleMute: toggleCharacterSound });
}
missionLocationButton.addEventListener('click', () => {
  if (storyOverlayPaused() || state.status !== 'playing') return;
  if (showRetrievalLocation()) updateHud();
});
catChallengeHintButton.addEventListener('click', () => {
  if (storyOverlayPaused() || state.status !== 'playing' || !state.catChallenge?.available) return;
  requestStoryHint(state.story, CAT_CHALLENGE_STORY.id, playableStoryContent());
  updateHud(); canvas.focus?.({ preventScroll: true });
});
syncStoryGuidance();
syncMusic();
void circusMusic.unlock();
if (state.status === 'opening') void stiltonAudio.preloadMasterQuestion();
storyUI?.render();
updateHud();
requestAnimationFrame(frame);
