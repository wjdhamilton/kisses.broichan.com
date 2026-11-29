// Story and provisional tuning data. Replacing the prop or its joke requires no
// changes to carrying, ownership, navigation, sight or Grandmaster Pa's hoover machinery.
import { detectionAt, isInRestrictedRegion } from './restricted-wing.js?v=6-desk-returns';
import { personLookDirection } from './head-turn.js?v=1';

export function bedroomStealthConfig(level) {
  const objectRoom = level.layers.architecture.floorZones.find(zone => zone.id === 'elizabeth-bedroom').rect;
  const door = level.layers.architecture.doors.find(candidate => candidate.id === 'lucy-bedroom-door').portal;
  const juliaDoor = level.layers.architecture.doors.find(candidate => candidate.id === 'julia-bedroom-door').portal;
  const elizabethDoor = level.layers.architecture.doors.find(candidate => candidate.id === 'elizabeth-bedroom-door').portal;
  const corridor = level.layers.architecture.floorZones.find(zone => zone.id === 'bedroom-corridor').rect;
  const corridorX = corridor.x + corridor.width - 25;
  const reading = level.layers.architecture.floorZones.find(zone => zone.id === 'reading-room').rect;
  const region = level.layers.restrictedRegions.find(candidate => candidate.id === 'bedroom-wing');
  const inspectionPa = { x: 125, y: 1660 };
  // Start beside the piano stool so the inspection's first reveal can reach Pa.
  const inspectionPlayer = { x: 160, y: 1725 };
  const inspectionDistance = Math.hypot(inspectionPa.x - inspectionPlayer.x, inspectionPa.y - inspectionPlayer.y);
  return {
    provisional: true,
    item: {
      id: 'bedroom-misplaced-object', label: 'Dyson cordless hoover', shortLabel: 'DYSON', type: 'vacuum',
      color: '#a8adb2', radius: 9,
      // Greybox cordless silhouette; dimensions are multiples of the existing
      // item radius, so artwork changes do not change its physical footprint.
      appearance: { shape: 'parts', outline: '#39444d', parts: [
        { shape: 'rect', x: -0.075, y: -0.35, width: 0.15, height: 1.03, color: '#b9bec3' },
        { shape: 'rect', x: -0.64, y: 0.6, width: 1.28, height: 0.25, color: '#78648b' },
        { shape: 'rect', x: 0.2, y: -0.65, width: 0.25, height: 0.35, color: '#626b73' },
        { shape: 'circle', x: 0, y: -0.5, radius: 0.3, color: '#a8adb2' },
        { shape: 'circle', x: -0.22, y: -0.55, radius: 0.18, color: '#9772b3' },
      ] },
      // Provisional clear floor in Elizabeth's room, beyond Julia's doorway.
      // Room-relative placement stays independent of future bed/desk edits.
      position: { x: objectRoom.x + objectRoom.width * 0.6, y: objectRoom.y + objectRoom.height * 0.4 },
      correctStorageId: 'pa-retrieval', playerOnly: true,
    },
    destination: { id: 'pa-retrieval', actorId: 'pa', offset: { x: 0, y: 0 },
      label: 'Grandmaster Pa', shortLabel: 'GRANDMASTER PA', accepts: ['vacuum'], radius: 46 },
    introduction: { prePanSeconds: 5, panSeconds: 1.1, holdSeconds: 5,
      title: 'THE DYSON • ELIZABETH’S BEDROOM',
      instruction: 'Walk into a highlighted opening to crawl under furniture and hide.',
    },
    regionId: region.id,
    forcedReturn: region.forcedReturn,
    watch: {
      kind: 'household', seed: 17,
      speed: 125, dwellSeconds: 1.2, repositionAfterSeconds: 1.65, blockedRetrySeconds: 1.4,
      interventionReach: 48, postClearance: 36,
      interventionExit: { x: reading.x + 98, y: reading.y + 52 },
      sight: { range: 480, fieldOfViewRadians: 1.75 },
      sightDisplay: { fill: 'rgba(255, 210, 85, 0.24)', edge: 'rgba(255, 225, 140, 0.85)' },
      waypoints: [
        { id: 'lower-corridor', activity: 'CHECKING HALL LIGHT', position: { x: corridorX, y: door.y + door.height + 42 }, facing: { x: 0, y: -1 } },
        { id: 'sheet-music', activity: 'SORTING SHEET MUSIC', position: { x: reading.x + 52, y: reading.y + 157 }, facing: { x: -1, y: 0 } },
        { id: 'library-books', activity: 'STRAIGHTENING BOOKS', position: { x: reading.x + 235, y: reading.y + reading.height - 65 }, facing: { x: 0, y: 1 } },
        { id: 'julia-door', activity: 'CHECKING DOOR LATCH', position: { x: corridorX, y: juliaDoor.y + juliaDoor.height / 2 }, facing: { x: 1, y: 0 } },
        { id: 'elizabeth-door', activity: 'CHECKING DOOR LATCH', position: { x: corridorX, y: elizabethDoor.y + elizabethDoor.height / 2 }, facing: { x: 1, y: 0 } },
      ].map(task => ({ ...task, area: ['sheet-music', 'library-books'].includes(task.id) ? reading : corridor })),
      girlCall: { sight: { range: 260, fieldOfViewRadians: 1.9 }, warningSeconds: 1.6,
        cooldownSeconds: 8, quietSeconds: 4, searchSeconds: 1.2, blockedSeconds: 1.6,
        call: 'Dad! Broichan’s in the bedrooms!', answer: 'Coming! Broichan, what are you up to?' },
      dialogue: {
        start: "I'll sort those books and the music, then check the doors.",
        boundary: 'Back back back! Get back you naughty snorter!',
        returned: "that's a good dog",
        reveal: 'Nice try, Broichan. The bedrooms are still out of bounds.',
      },
    },
    dialogue: {
      request: "I'm no usin' some foreign hoover, Broichan! Away and get me the Dyson",
      waiting: 'I still need the Dyson before I can hoover.',
      delivered: 'That’s the Dyson! Now I can finish the rug and hoover.',
      title: 'Fetch Grandmaster Pa’s Dyson',
      showLocation: 'Show Dyson',
      inspectionCue: 'Catch Grandmaster Pa’s eye with B to begin the retrieval inspection. Master has jobs in the reading room and back corridor. The girls may call him if they see Broichan.',
      cue: 'The Dyson is in Elizabeth’s bedroom. Avoid Master’s yellow sight cone. Walk into a highlighted opening to crawl under furniture and hide.',
      carrying: 'Take the Dyson back to Grandmaster Pa. Keep out of Master’s gaze; Q drops it on clear floor.',
      recover: 'Sneak back to where the Dyson was dropped, pick it up again and bring it to Grandmaster Pa. Avoid Master’s yellow sight cone.',
      caughtWithItem: 'Master spotted Broichan! He drops what was in his mouth and runs back through the doorway. Sneak back for it.',
      returning: 'Master has spotted Broichan. He drops anything in his mouth and runs back through the permitted doorway. Sneak back for the Dyson.',
      completeTitle: 'Dyson delivered to Grandmaster Pa ✓',
      complete: 'Grandmaster Pa can hoover once the rug is clear. Tidy the other household clutter while he works; Grandma can help with the visitors.',
    },
    inspection: {
      playerSpawn: inspectionPlayer, playerFacing: {
        x: (inspectionPa.x - inspectionPlayer.x) / inspectionDistance,
        y: (inspectionPa.y - inspectionPlayer.y) / inspectionDistance,
      },
      // A short ordinary wander pause exposes a real girl's sight/call on the
      // first trip. Afterwards all three resume their shared household roaming.
      girls: {
        lucy: { position: { x: door.x + door.width + 90, y: door.y + door.height / 2 - 35 }, facing: { x: 1, y: 0 } },
        julia: { position: { x: juliaDoor.x + juliaDoor.width + 90, y: juliaDoor.y + juliaDoor.height / 2 + 35 }, facing: { x: 1, y: 0 } },
        elizabeth: { position: { x: elizabethDoor.x + elizabethDoor.width + 90, y: elizabethDoor.y + elizabethDoor.height / 2 - 35 }, facing: { x: 1, y: 0 } },
      }, girlPauseSeconds: 20,
      pa: { spawn: inspectionPa, spawnFallbacks: [{ x: 145, y: 1660 }],
        waitPoint: { ...inspectionPa }, facing: { x: 0, y: 1 }, arrivalTrigger: null, arrivalSeconds: 0 },
    },
  };
}

export function createBedroomStealth(config) {
  return { config, phase: 'waiting-for-pa', detections: 0, returns: 0, deliveries: 0, objectDropped: false, locationCueShown: false,
    girlCalls: 0, girlAlert: null, girlCallCooldowns: {} };
}

// Girls use the same directional, occluded sight as Master. A seated girl's
// supporting furniture does not blind her, but every other solid still does.
export function bedroomGirlSighting(girls, player, region, solids, sight, hidden = false, cooldowns = {}, visiblePoints = [player]) {
  if (hidden || player.forcedReturn || !isInRestrictedRegion(player, region)) return null;
  for (const girl of girls) {
    if ((cooldowns[girl.id] ?? 0) > 0 || girl.mode === 'carried') continue;
    const watcher = { id: girl.id, regionId: region.id, sight };
    const occluders = girl.seat ? solids.filter(solid => solid.id !== girl.seat.furnitureId) : solids;
    const poses = { [girl.id]: { position: girl, facing: personLookDirection(girl) } };
    if (visiblePoints.some(point => detectionAt(point, region, [watcher], poses, occluders))) return girl;
  }
  return null;
}

export function createRetrievalItem(config) {
  return { ...config.item, position: { ...config.item.position }, required: true, state: 'misplaced', ownerId: null };
}

export function retrievalDestination(mission, family) {
  if (mission?.phase !== 'retrieving' || !family?.pa.recruited) return null;
  const destination = mission.config.destination;
  const actor = family[destination.actorId];
  const position = destination.position ?? (actor?.arrived ? {
    x: actor.x + (destination.offset?.x ?? 0), y: actor.y + (destination.offset?.y ?? 0),
  } : null);
  return position ? { ...destination, position: { ...position } } : null;
}

export function bedroomMissionText(mission, player) {
  if (!mission || mission.phase === 'waiting-for-pa') return null;
  const dialogue = mission.config.dialogue;
  return { title: mission.phase === 'delivered' ? dialogue.completeTitle : dialogue.title,
    hint: player.forcedReturn?.returnData.watcherId === 'james' ? dialogue.returning
      : mission.girlAlert?.warningRemaining > 0 ? `${mission.girlAlert.girlLabel} called Master! Hide now · ${Math.ceil(mission.girlAlert.warningRemaining)}s · Move into a highlighted opening.`
      : mission.girlAlert ? 'Master is coming to where Broichan was seen. Keep hidden or slip out of his sight.'
      : mission.phase === 'delivered' ? dialogue.complete
        : player.carryingId === mission.config.item.id ? dialogue.carrying
          : mission.objectDropped ? dialogue.recover : dialogue.cue };
}
