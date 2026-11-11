// Story and provisional tuning data. Replacing the prop or its joke requires no
// changes to carrying, ownership, navigation, sight or Pa's hoover machinery.
export function bedroomStealthConfig(level) {
  const objectRoom = level.layers.architecture.floorZones.find(zone => zone.id === 'elizabeth-bedroom').rect;
  const door = level.layers.architecture.doors.find(candidate => candidate.id === 'lucy-bedroom-door').portal;
  const juliaDoor = level.layers.architecture.doors.find(candidate => candidate.id === 'julia-bedroom-door').portal;
  const elizabethDoor = level.layers.architecture.doors.find(candidate => candidate.id === 'elizabeth-bedroom-door').portal;
  const corridor = level.layers.architecture.floorZones.find(zone => zone.id === 'bedroom-corridor').rect;
  const corridorX = corridor.x + corridor.width - 25;
  const region = level.layers.restrictedRegions.find(candidate => candidate.id === 'bedroom-wing');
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
      label: 'Pa', shortLabel: 'PA', accepts: ['vacuum'], radius: 46 },
    introduction: { panSeconds: 0.65, holdSeconds: 2.2,
      title: 'THE DYSON • ELIZABETH’S BEDROOM',
      instruction: 'Space hides Broichan under highlighted furniture. Use WASD to crawl in and out.',
    },
    regionId: region.id,
    forcedReturn: region.forcedReturn,
    watch: {
      speed: 125, blockedRetrySeconds: 2.5, interventionReach: 48, postClearance: 36,
      sight: { range: 480, fieldOfViewRadians: 1.75 },
      sightDisplay: { fill: 'rgba(255, 210, 85, 0.24)', edge: 'rgba(255, 225, 140, 0.85)' },
      waypoints: [
        { id: 'lower-corridor', position: { x: corridorX, y: door.y + door.height + 42 }, facing: { x: 0, y: -1 }, dwellSeconds: 2.4 },
        { id: 'lucy-room', position: { x: door.x + door.width + 66, y: door.y + door.height / 2 }, facing: { x: 1, y: 0 }, dwellSeconds: 2.8 },
        { id: 'corridor-north', position: { x: corridorX, y: juliaDoor.y + juliaDoor.height / 2 }, facing: { x: 0, y: -1 }, dwellSeconds: 1.2 },
        { id: 'elizabeth-room', position: { x: objectRoom.x + objectRoom.width * 0.52, y: objectRoom.y + objectRoom.height * 0.3 }, facing: { x: 1, y: 0 }, dwellSeconds: 2.8 },
        { id: 'elizabeth-doorway', position: { x: corridorX, y: elizabethDoor.y + elizabethDoor.height / 2 }, facing: { x: 0, y: 1 }, dwellSeconds: 1.0 },
        { id: 'corridor-south', position: { x: corridorX, y: juliaDoor.y + juliaDoor.height / 2 }, facing: { x: 0, y: 1 }, dwellSeconds: 1.2 },
      ],
      dialogue: {
        start: "The furniture's sorted. I'll keep an eye on the bedrooms. Dogs stay out.",
        boundary: 'Back back back! Get back you naughty snorter!',
        returned: "that's a good dog",
        reveal: 'Nice try, Broichan. The bedrooms are still out of bounds.',
      },
    },
    dialogue: {
      request: "I'm no usin' some foreign hoover, Broichan! Away and get me the Dyson",
      waiting: 'I still need the Dyson before I can hoover.',
      delivered: 'That’s the Dyson! Now I can finish the rug and hoover.',
      title: 'Fetch Pa’s Dyson',
      showLocation: 'Show Dyson',
      hidePrompt: 'SPACE • HIDE HERE',
      inspectionCue: 'Catch Pa’s eye with B to begin the retrieval inspection. James will leave his sofa and watch the wing.',
      cue: 'The Dyson is in Elizabeth’s bedroom. Avoid James’s yellow sight cone. Press Space at highlighted furniture to hide, then use WASD to crawl in and out.',
      carrying: 'Take the Dyson back to Pa. Keep out of James’s gaze; Q drops it on clear floor.',
      recover: 'Sneak back to where the Dyson was dropped, pick it up again and bring it to Pa. Avoid James’s yellow sight cone.',
      caughtWithItem: 'James spotted Broichan! He drops what was in his mouth and runs back through the doorway. Sneak back for it.',
      returning: 'James has spotted Broichan. He drops anything in his mouth and runs back through the permitted doorway. Sneak back for the Dyson.',
      completeTitle: 'Dyson delivered to Pa ✓',
      complete: 'Pa can hoover once the rug is clear. Tidy the other household clutter while he works; Grandma can help with the visitors.',
    },
    inspection: {
      playerSpawn: { x: 125, y: 1725 }, playerFacing: { x: 0, y: -1 },
      pa: { spawn: { x: 125, y: 1660 }, spawnFallbacks: [{ x: 145, y: 1660 }],
        waitPoint: { x: 125, y: 1660 }, facing: { x: 0, y: 1 }, arrivalTrigger: null, arrivalSeconds: 0 },
    },
  };
}

export function createBedroomStealth(config) {
  return { config, phase: 'waiting-for-pa', detections: 0, returns: 0, deliveries: 0, objectDropped: false, locationCueShown: false };
}

export function createRetrievalItem(config) {
  return { ...config.item, position: { ...config.item.position }, required: true, state: 'misplaced', ownerId: null };
}

export function retrievalDestination(mission, family) {
  if (!mission || mission.phase === 'waiting-for-pa' || !family?.pa.recruited) return null;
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
      : mission.phase === 'delivered' ? dialogue.complete
        : player.carryingId === mission.config.item.id ? dialogue.carrying
          : mission.objectDropped ? dialogue.recover : dialogue.cue };
}
