// A first household mission layered over shared play. These clocks only choose
// hints; they never gate actors, award tidying, or change the arrival deadline.
export const LIVING_ROOM_GUIDANCE = Object.freeze({ attentionSeconds: 14, clueSeconds: 30, completionSeconds: 7 });

export function createLivingRoomMission({ items, room }) {
  return {
    elapsed: 0, attentionSeconds: 0, distractionSeconds: 0,
    hintLevel: 0, hintRequested: false, phase: 'notice', complete: false,
    completedSeconds: 0, hint: '',
    // Only the visible aftermath present at the opening belongs to this mission.
    // Hidden objects and new mess remain part of the shared house objective.
    itemIds: items.filter(item => item.required && item.state === 'loose'
      && item.position.x >= room.x && item.position.x <= room.x + room.width
      && item.position.y >= room.y && item.position.y <= room.y + room.height).map(item => item.id),
  };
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
  const remainingItems = mission.itemIds.filter(id => items.find(item => item.id === id)?.state !== 'stored').length;
  const distracted = james?.mode === 'distracted';
  const phase = remainingFurniture + remainingItems === 0 ? 'complete'
    : distracted ? 'phone' : !james?.recruited ? 'notice' : james.mode === 'pondering' ? 'ponder' : 'working';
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
  if (phase === 'notice') {
    // The opening explains the cause and goal. The clue grows only while James
    // is nearby, so crossing the house does not consume a discovery opportunity.
    if (james && Math.hypot(james.x - player.x, james.y - player.y) < 230) mission.attentionSeconds += dt;
    mission.hint = mission.elapsed < LIVING_ROOM_GUIDANCE.attentionSeconds
      ? 'The cats chased out the fox-demon. The furniture came off worse.'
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
  const restored = jobs.filter(job => job.restored).length;
  return `Put the living room right · ${restored}/${jobs.length} furniture · ${mission.remainingItems ?? mission.itemIds.length} loose`;
}
