import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';

// The rug must be clear for Master to start. Storage and repairs complete the chapter.
export const LIVING_ROOM_GUIDANCE = Object.freeze({ attentionSeconds: 14, clueSeconds: 30, completionSeconds: 7 });
export const LIVING_ROOM_CHAPTER_CONFIG = Object.freeze({
  girlsBedroomSeconds: 60,
  jamesWork: Object.freeze({ ponderChance: 0, distractionChance: 0, distractionLimit: 0 }),
  dialogue: Object.freeze({
    refusal: "I'd like to fix the furniture, but the rug's too much of a mess. Clear it first, Broichan.",
  }),
  askHints: Object.freeze([
    'Get Master off his phone',
    'Perhaps you should show him your glory?',
    'Flash your tache at Master (press B)!',
  ]),
});
export const HOUSEHOLD_SEQUENCE = Object.freeze({ panSeconds: 0.75, holdSeconds: 1.7,
  legoGatherLimitSeconds: 14, legoRevealSeconds: 0.55, legoSignpostSeconds: 2,
  libraryPrompt: 'Look at all this Lego lying around! Get the girls out of there and sweep it into its tub.' });

function itemTouchesRug(item, area) {
  const { x, y } = item.position;
  return area.type ? circleTouchesSolid(x, y, item.radius ?? 8, area)
    : x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
}

function countLooseRugItems(area, items) {
  return items.filter(item => (item.state === 'loose' || item.state === 'revealed')
    && item.ownerId == null && itemTouchesRug(item, area)).length;
}

export function createLivingRoomMission({ items, room, rug = null, chapterFlow = false }) {
  const rugArea = rug ? { ...rug, type: rug.rotationDegrees ? 'rotated-rect' : 'rect' } : room;
  return {
    elapsed: 0, attentionSeconds: 0, distractionSeconds: 0,
    hintLevel: 0, hintRequested: false, phase: 'rug', complete: false,
    completedSeconds: 0, hint: '',
    chapterFlow, events: [], currentSubtaskId: null, furnitureWorkStarted: false,
    rugArea, itemsOnRug: countLooseRugItems(rugArea, items),
    // The chapter's storage objective tracks the visible opening aftermath.
    itemIds: items.filter(item => item.required && item.state === 'loose'
      && itemTouchesRug(item, rugArea)).map(item => item.id),
  };
}

export function livingRoomClutterRemaining(mission, items) {
  return mission?.itemIds.filter(id => items.find(item => item.id === id)?.state !== 'stored').length ?? 0;
}

export function jamesRecruitmentBlock(mission, items) {
  return mission && countLooseRugItems(mission.rugArea, items) > 0
    ? mission?.chapterFlow ? LIVING_ROOM_CHAPTER_CONFIG.dialogue.refusal
      : "I'd like to fix the furniture, but the rug's too much of a mess." : null;
}

function recordChapterEvent(mission, taskId, type) {
  if (mission.events.some(event => event.taskId === taskId && event.type === type)) return;
  mission.events.push({ taskId, type });
}

// Explicit gameplay events are a record of work, never panel acknowledgements.
// Early tidying can omit an obsolete request/refusal without undoing any item.
function updateChapterEvents(mission, james, remainingItems, remainingFurniture, itemsOnRug) {
  if (!mission.chapterFlow || (james?.opening && !james.opening.complete)) return;
  const started = taskId => mission.events.some(event => event.taskId === taskId && event.type === 'start');
  const completeStarted = taskId => {
    if (started(taskId)) recordChapterEvent(mission, taskId, 'complete');
  };
  recordChapterEvent(mission, 'living-room', 'start');
  if (james?.recruited && !james.onSofaPhone
    && ['seeking', 'idle', 'restoring', 'storing', 'after-store', 'pondering'].includes(james.mode)) {
    mission.furnitureWorkStarted = true;
  }
  if (itemsOnRug === 0) recordChapterEvent(mission, 'rug', 'complete');
  const next = remainingFurniture + remainingItems === 0 ? null
    : mission.furnitureWorkStarted ? 'kitty-interference'
      : james?.recruited ? 'recruit-master'
        : itemsOnRug === 0 ? 'recruit-master'
        : remainingFurniture > 0 && !(james?.recruitmentRefusals > 0) ? 'ask-master' : 'rug';
  if (james?.recruitmentRefusals > 0) completeStarted('ask-master');
  if (mission.furnitureWorkStarted) completeStarted('recruit-master');
  if (!next) {
    // Finishing real work out of order does not invent a refusal or a
    // recruitment. Only this subtask's furniture predicate is now satisfied.
    completeStarted('kitty-interference');
    recordChapterEvent(mission, 'living-room', 'complete');
  } else recordChapterEvent(mission, next, 'start');
  mission.currentSubtaskId = next;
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
  const itemsOnRug = countLooseRugItems(mission.rugArea, items);
  updateChapterEvents(mission, james, remainingItems, remainingFurniture, itemsOnRug);
  const distracted = james?.mode === 'distracted';
  const phase = remainingFurniture + remainingItems === 0 ? 'complete'
    : !james?.recruited && itemsOnRug > 0
      ? mission.chapterFlow && !(james?.recruitmentRefusals > 0) && remainingFurniture > 0 ? 'ask-master' : 'rug'
      : !james?.recruited ? 'notice' : distracted ? 'phone' : james.mode === 'pondering' ? 'ponder' : 'working';
  if (phase !== mission.phase) {
    mission.phase = phase;
    mission.hintLevel = 0;
    mission.hintRequested = false;
    mission.distractionSeconds = 0;
  }
  mission.remainingFurniture = remainingFurniture;
  mission.remainingItems = remainingItems;
  mission.itemsOnRug = itemsOnRug;
  if (phase === 'complete') {
    mission.complete = true;
    mission.hint = 'Furniture righted, clutter away. That looks like a living room again!';
    return;
  }
  if (phase === 'ask-master') {
    mission.hint = LIVING_ROOM_CHAPTER_CONFIG.askHints[mission.hintLevel];
  } else if (phase === 'rug') {
    mission.hint = 'The cats chased out the fox-demon. Clear the books, shoes and other bits off the rug first.';
    if (mission.hintLevel >= 1) mission.hint = 'Walk over a loose object to pick it up, then carry it to its highlighted storage.';
    if (mission.hintLevel >= 2) mission.hint = 'Move the clutter off the rug so Master can start. Books go to the library, shoes to the lobby and mugs to the kitchen.';
  } else if (phase === 'notice') {
    // The opening explains the cause and goal. The clue grows only while Master
    // is nearby, so crossing the house does not consume a discovery opportunity.
    if (james && Math.hypot(james.x - player.x, james.y - player.y) < 230) mission.attentionSeconds += dt;
    mission.hint = mission.elapsed < LIVING_ROOM_GUIDANCE.attentionSeconds
      ? 'The rug is clear. Master could fix the furniture if Broichan catches his eye.'
      : 'Master could put this right… if you can get his attention.';
    if (mission.attentionSeconds >= LIVING_ROOM_GUIDANCE.clueSeconds || mission.hintLevel >= 1) {
      mission.hint = 'Broichan has a glorious side Master hasn’t seen yet.';
    }
    // The exact action is an optional second Hint request, never a timed order.
    if (mission.hintLevel >= 2) mission.hint = 'Face Master in clear view and press B. Stay still until he sees the bum-tache.';
  } else if (phase === 'phone' || phase === 'ponder') {
    mission.distractionSeconds += dt;
    mission.hint = phase === 'phone' ? james.recruited
      ? 'Master has found his phone. You’ve caught his attention before…'
      : 'Master has righted the sofa, then found his phone. Could Broichan catch his eye?'
      : 'Master has stopped to ponder. He could use another reminder.';
    if (mission.hintLevel >= 1) mission.hint = 'Show Master the glorious rear view again, where he can see it.';
    if (mission.hintLevel >= 2) mission.hint = 'Face Master and press B again. Let the reveal finish.';
  } else {
    mission.hint = remainingFurniture > 0
      ? 'Master is putting the furniture right. You can carry the loose things home.'
      : 'The furniture is righted. Put the remaining living-room clutter away.';
    if (mission.hintLevel >= 1) mission.hint = 'Walk over loose objects to pick them up; carry each to its highlighted storage.';
  }
}

export function livingRoomMissionText(mission, jobs) {
  if (!mission) return '';
  if (mission.complete) return 'Living room put right ✓';
  if (mission.phase === 'ask-master') return 'Ask Master for help';
  if (mission.phase === 'rug') return `Clear the rug · ${mission.itemsOnRug} on the rug`;
  const restored = jobs.filter(job => job.restored).length;
  return `Put the living room right · ${restored}/${jobs.length} furniture · ${mission.remainingItems ?? mission.itemIds.length} loose`;
}

export function createHouseholdSequence() {
  return { phase: 'living-room', parentsReady: false, libraryCueShown: false, hintLevel: 0 };
}

export function updateHouseholdSequence(sequence, { livingRoom, legoRemaining, libraryReady = true, chapterComplete = true }) {
  if (!sequence || !livingRoom?.complete) return null;
  if (!libraryReady) { sequence.phase = 'library-gathering'; return null; }
  if (legoRemaining === 0 && chapterComplete) {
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

export function householdMissionText(sequence, { legoRemaining, playingGirls, parentsArrived, girlsInBedrooms }) {
  if (sequence?.phase === 'library-gathering') return {
    title: 'Living room put right ✓', hint: girlsInBedrooms
      ? 'The girls are still in their bedrooms.' : 'The girls are going to get the Lego out in the library…',
  };
  if (sequence?.phase === 'library') return {
    title: `Clear the library Lego · ${legoRemaining} blocks · ${playingGirls} girls playing`,
    hint: sequence.hintLevel >= 2 ? 'Face the girls and press F to send them away. Hold T and back up so the wagging tail touches each block.'
      : sequence.hintLevel >= 1 ? 'A nasty smell could send the girls elsewhere. Broichan’s tail can sweep the blocks into the tub.'
        : HOUSEHOLD_SEQUENCE.libraryPrompt,
  };
  if (sequence?.phase === 'family') return {
    title: parentsArrived ? 'Grandma and Grandmaster Pa are here' : 'Grandma and Grandmaster Pa are coming',
    hint: 'Meet them at the east lobby. Catch Grandmaster Pa’s eye so he can hoover the rug; Grandma will go to help Mistress in the kitchen.',
  };
  return null;
}
