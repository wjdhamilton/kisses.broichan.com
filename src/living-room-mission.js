import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';

// Real stored work advances the sequence. Hint timers only choose wording.
export const LIVING_ROOM_GUIDANCE = Object.freeze({ attentionSeconds: 14, clueSeconds: 30, completionSeconds: 7 });
export const HOUSEHOLD_SEQUENCE = Object.freeze({ panSeconds: 0.75, holdSeconds: 1.7,
  libraryPrompt: 'Look at all this Lego lying around! Get the girls out of there and sweep it into its tub.' });

export function createLivingRoomMission({ items, room, rug = null }) {
  return {
    elapsed: 0, attentionSeconds: 0, distractionSeconds: 0,
    hintLevel: 0, hintRequested: false, phase: 'rug', complete: false,
    completedSeconds: 0, hint: '',
    // Only the visible aftermath present at the opening belongs to this mission.
    // Hidden objects and new mess remain part of the shared house objective.
    itemIds: items.filter(item => item.required && item.state === 'loose'
      && (rug ? circleTouchesSolid(item.position.x, item.position.y, item.radius ?? 8,
        { ...rug, type: rug.rotationDegrees ? 'rotated-rect' : 'rect' })
        : item.position.x >= room.x && item.position.x <= room.x + room.width
          && item.position.y >= room.y && item.position.y <= room.y + room.height)).map(item => item.id),
  };
}

export function livingRoomClutterRemaining(mission, items) {
  return mission?.itemIds.filter(id => items.find(item => item.id === id)?.state !== 'stored').length ?? 0;
}

export function jamesRecruitmentBlock(mission, items) {
  return livingRoomClutterRemaining(mission, items) > 0
    ? "I'd like to fix the furniture, but the rug's too much of a mess." : null;
}

export function requestLivingRoomHint(mission) {
  if (!mission || mission.complete) return;
  mission.hintRequested = true;
  mission.hintLevel = Math.min(2, mission.hintLevel + 1);
}

export function updateLivingRoomMission(mission, dt, { james, player, jobs, items }) {
  if (!mission || !Number.isFinite(dt) || dt < 0) return;
  mission.elapsed += dt;
  if (mission.complete) { mission.completedSeconds += dt; return; }
  const remainingFurniture = jobs.filter(job => !job.restored).length;
  const remainingItems = livingRoomClutterRemaining(mission, items);
  const distracted = james?.mode === 'distracted';
  const phase = remainingFurniture + remainingItems === 0 ? 'complete'
    : !james?.recruited && remainingItems > 0 ? 'rug'
      : !james?.recruited ? 'notice' : distracted ? 'phone' : james.mode === 'pondering' ? 'ponder' : 'working';
  if (phase !== mission.phase) {
    mission.phase = phase;
    mission.hintLevel = 0;
    mission.hintRequested = false;
    mission.distractionSeconds = 0;
  }
  mission.remainingFurniture = remainingFurniture;
  mission.remainingItems = remainingItems;
  if (phase === 'complete') {
    mission.complete = true;
    mission.hint = 'Furniture righted, clutter away. That looks like a living room again!';
    return;
  }
  if (phase === 'rug') {
    mission.hint = 'The cats chased out the fox-demon. Clear the books, shoes and other bits off the rug first.';
    if (mission.hintLevel >= 1) mission.hint = 'Walk over a loose object to pick it up, then carry it to its highlighted storage.';
    if (mission.hintLevel >= 2) mission.hint = 'Books go on the library shelves, shoes on the lobby shelf, and mugs in the kitchen. Put them away; dropping them elsewhere leaves the job unfinished.';
  } else if (phase === 'notice') {
    // The opening explains the cause and goal. The clue grows only while James
    // is nearby, so crossing the house does not consume a discovery opportunity.
    if (james && Math.hypot(james.x - player.x, james.y - player.y) < 230) mission.attentionSeconds += dt;
    mission.hint = mission.elapsed < LIVING_ROOM_GUIDANCE.attentionSeconds
      ? 'The rug is clear. James could fix the furniture if Broichan catches his eye.'
      : 'James could put this right… if you can get his attention.';
    if (mission.attentionSeconds >= LIVING_ROOM_GUIDANCE.clueSeconds || mission.hintLevel >= 1) {
      mission.hint = 'Broichan has a glorious side James hasn’t seen yet.';
    }
    // The exact action is an optional second Hint request, never a timed order.
    if (mission.hintLevel >= 2) mission.hint = 'Face James in clear view and press B. Stay still until he sees the bum-tache.';
  } else if (phase === 'phone' || phase === 'ponder') {
    mission.distractionSeconds += dt;
    mission.hint = phase === 'phone' ? james.recruited
      ? 'James has found his phone. You’ve caught his attention before…'
      : 'James has righted the sofa, then found his phone. Could Broichan catch his eye?'
      : 'James has stopped to ponder. He could use another reminder.';
    if (mission.hintLevel >= 1) mission.hint = 'Show James the glorious rear view again, where he can see it.';
    if (mission.hintLevel >= 2) mission.hint = 'Face James and press B again. Let the reveal finish.';
  } else {
    mission.hint = remainingFurniture > 0
      ? 'James is putting the furniture right. You can carry the loose things home.'
      : 'The furniture is righted. Put the remaining living-room clutter away.';
    if (mission.hintLevel >= 1) mission.hint = 'Walk over loose objects to pick them up; carry each to its highlighted storage.';
  }
}

export function livingRoomMissionText(mission, jobs) {
  if (!mission) return '';
  if (mission.complete) return 'Living room put right ✓';
  if (mission.phase === 'rug') return `Clear the rug · ${mission.remainingItems ?? mission.itemIds.length} things to put away`;
  const restored = jobs.filter(job => job.restored).length;
  return `Put the living room right · ${restored}/${jobs.length} furniture · ${mission.remainingItems ?? mission.itemIds.length} loose`;
}

export function createHouseholdSequence() {
  return { phase: 'living-room', parentsReady: false, libraryCueShown: false, hintLevel: 0 };
}

export function updateHouseholdSequence(sequence, { livingRoom, legoRemaining, libraryReady = true }) {
  if (!sequence || !livingRoom?.complete) return null;
  if (!libraryReady) { sequence.phase = 'library-gathering'; return null; }
  if (legoRemaining === 0) {
    sequence.phase = 'family';
    sequence.parentsReady = true;
    return null;
  }
  sequence.phase = 'library';
  if (sequence.libraryCueShown) return null;
  sequence.libraryCueShown = true;
  sequence.hintLevel = 0;
  return 'library';
}

export function householdMissionText(sequence, { legoRemaining, playingGirls, parentsArrived }) {
  if (sequence?.phase === 'library-gathering') return {
    title: 'Living room put right ✓', hint: 'The girls are going to get the Lego out in the library…',
  };
  if (sequence?.phase === 'library') return {
    title: `Clear the library Lego · ${legoRemaining} blocks · ${playingGirls} girls playing`,
    hint: sequence.hintLevel >= 2 ? 'Face the girls and press F to send them away. Hold T and back up so the wagging tail touches each block.'
      : sequence.hintLevel >= 1 ? 'A nasty smell could send the girls elsewhere. Broichan’s tail can sweep the blocks into the tub.'
        : HOUSEHOLD_SEQUENCE.libraryPrompt,
  };
  if (sequence?.phase === 'family') return {
    title: parentsArrived ? 'Grandma and Pa are here' : 'Grandma and Pa are coming',
    hint: 'Meet them at the east lobby. Catch Pa’s eye so he can hoover the rug; Grandma will go to help Lorna in the kitchen.',
  };
  return null;
}
