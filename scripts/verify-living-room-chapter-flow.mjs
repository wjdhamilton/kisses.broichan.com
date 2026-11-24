import assert from 'node:assert/strict';
import { createLivingRoomMission, updateLivingRoomMission, jamesRecruitmentBlock,
  LIVING_ROOM_CHAPTER_CONFIG } from '../src/living-room-mission.js';
import { createJames, reactJamesToReveal, updateJames } from '../src/james-recruitment.js';
import { claimItem, releaseItem, storeItem } from '../src/item-ownership.js';

function chapter() {
  const item = { id: 'opening-book', required: true, state: 'loose', radius: 8,
    ownerId: null, position: { x: 20, y: 20 }, type: 'book', correctStorageId: 'books' };
  const mission = createLivingRoomMission({ items: [item], chapterFlow: true,
    rug: { x: 0, y: 0, width: 100, height: 100 } });
  const james = { recruited: false, mode: 'distracted', onSofaPhone: true,
    recruitmentRefusals: 0, opening: { complete: false } };
  const context = { items: [item], jobs: [{ restored: false }], james, player: { x: 40, y: 40 } };
  const update = () => updateLivingRoomMission(mission, 0, context);
  const events = () => mission.events.map(event => `${event.taskId}:${event.type}`);
  const putAway = () => {
    const destination = { id: 'books', accepts: ['book'], position: { x: 200, y: 200 }, radius: 15 };
    assert.equal(claimItem(context.player, item, 'player'), true);
    assert.equal(storeItem(context.player, item, 'player', destination, destination.position), true);
  };
  return { item, mission, james, context, update, events, putAway };
}
{
  const f = chapter(); f.update();
  assert.deepEqual(f.events(), [], 'The opening must finish before chapter presentation begins.');
  f.james.opening.complete = true; f.update();
  assert.deepEqual(f.events(), ['living-room:start', 'ask-master:start']);
  assert.equal(f.mission.currentSubtaskId, 'ask-master');
  assert.match(jamesRecruitmentBlock(f.mission, f.context.items), /rug.*mess.*Clear it first/);
  f.james.recruitmentRefusals++; f.update();
  assert.deepEqual(f.events().slice(-2), ['ask-master:complete', 'rug:start']);
  assert.equal(f.mission.currentSubtaskId, 'rug');
  assert.equal(claimItem(f.context.player, f.item, 'player'), true);
  f.update();
  assert.equal(f.mission.remainingItems, 1, 'Carrying away is not storage.');
  assert.equal(f.mission.itemsOnRug, 0, 'A carried item is off the rug even before its floor position changes.');
  assert.equal(releaseItem(f.context.player, f.item, 'player', { x: 105, y: 50 }), true);
  f.update();
  assert.equal(f.mission.currentSubtaskId, 'rug', 'The prop still overlaps the rug even with its centre just beyond the edge.');
  assert.match(jamesRecruitmentBlock(f.mission, f.context.items), /rug.*mess/);
  assert.equal(claimItem(f.context.player, f.item, 'player'), true);
  assert.equal(releaseItem(f.context.player, f.item, 'player', { x: 120, y: 50 }), true);
  f.update();
  assert.equal(jamesRecruitmentBlock(f.mission, f.context.items), null);
  assert.equal(f.mission.itemsOnRug, 0);
  assert.equal(f.mission.remainingItems, 1);
  assert.deepEqual(f.events().slice(-2), ['rug:complete', 'recruit-master:start']);
  f.james.recruited = true; f.james.mode = 'reaction'; f.update();
  assert.equal(f.mission.currentSubtaskId, 'recruit-master', 'The reveal reaction is not useful furniture work yet.');
  f.james.mode = 'getting-up'; f.update();
  assert.equal(f.mission.currentSubtaskId, 'recruit-master');
  f.james.onSofaPhone = false; f.james.mode = 'seeking'; f.update();
  assert.deepEqual(f.events().slice(-2), ['recruit-master:complete', 'kitty-interference:start']);
  f.james.mode = 'distracted'; f.update();
  assert.equal(f.mission.currentSubtaskId, 'kitty-interference', 'A work reminder stays within the furniture subtask.');
  f.context.jobs[0].restored = true; f.update();
  assert.equal(f.mission.complete, false, 'Furniture repair alone does not complete the living room.');
  f.putAway(); f.update();
  assert.equal(f.mission.complete, true);
  assert.deepEqual(f.events().slice(-2), ['kitty-interference:complete', 'living-room:complete']);
  const completed = f.events(); f.update();
  assert.deepEqual(f.events(), completed, 'Gameplay events are monotonic and emitted once.');
}
{
  const f = chapter(); f.james.opening.complete = true; f.update();
  f.putAway(); f.update();
  assert.equal(f.mission.currentSubtaskId, 'recruit-master');
  assert.equal(f.events().includes('ask-master:complete'), false, 'Early tidying does not invent a refusal.');
  assert.equal(jamesRecruitmentBlock(f.mission, f.context.items), null);
  assert.equal(f.item.state, 'stored'); assert.equal(f.item.ownerId, null);
  assert.equal(f.context.player.carryingId, null);
  // Actual chapter criteria can be satisfied out of order without recruiting
  // James, completing unrelated housework or disturbing stored ownership.
  f.context.jobs[0].restored = true; f.update();
  assert.equal(f.mission.complete, true);
  assert.equal(f.item.state, 'stored');
  assert.equal(f.james.recruited, false);
}
{
  const f = chapter(); f.james.opening.complete = true; f.update();
  f.context.jobs[0].restored = true;
  f.putAway(); f.update();
  assert.equal(f.mission.complete, true);
  assert.equal(f.events().includes('ask-master:complete'), false,
    'Meeting the major criteria during the request step cannot manufacture a refusal.');
  assert.equal(f.events().includes('recruit-master:complete'), false,
    'Major completion cannot manufacture a successful recruitment either.');
}
console.log('Living-room chapter events PASS: post-prologue start, physical rug clearance, recruitment, separate storage and repair requirements, early storage and out-of-order completion.');

for (const fps of [30, 60, 120]) for (const random of [() => 0, () => 0.999]) {
  const jobs = Array.from({ length: 6 }, (_, index) => ({ id: `piece-${index}`, label: `Piece ${index}`,
    position: { x: 140 + index * 45, y: 100 }, focusPoint: { x: 160 + index * 45, y: 100 },
    restored: false, progress: 0, workSeconds: 0.2 }));
  const james = createJames({ spawn: { x: 80, y: 100 }, facing: { x: -1, y: 0 },
    ...LIVING_ROOM_CHAPTER_CONFIG.jamesWork, ponderChance: 0, random, postStoreDelay: 0.1 });
  const context = { furnitureJobs: jobs, items: [], destinations: [], dynamicActors: [], solids: [],
    bounds: { x: 0, y: 0, width: 600, height: 500 },
    player: { id: 'player', x: 50, y: 400, radius: 14 },
    restoreFurniture(job, actor) {
      assert.ok(Math.hypot(actor.x - job.position.x, actor.y - job.position.y) <= 3.0001);
      assert.equal(job.progress, 1); job.restored = true; return true;
    } };
  const until = predicate => {
    for (let frame = 0; frame < fps * 30 && !predicate(); frame++) updateJames(james, 1 / fps, context);
    assert.equal(predicate(), true, `James failed at ${fps}fps: ${james.mode}`);
  };
  const reveal = () => {
    james.facing = { x: -1, y: 0 };
    return reactJamesToReveal(james, { ...context,
      origin: { x: james.x - 60, y: james.y }, direction: { x: 1, y: 0 } });
  };
  assert.match(reveal(), /furniture/);
  for (const milestone of [2, 4]) {
    until(() => james.mode === 'distracted');
    assert.equal(james.restoredFurnitureCount, milestone);
    const prior = jobs.filter(job => job.restored).length;
    for (let frame = 0; frame < fps * 3; frame++) updateJames(james, 1 / fps, context);
    assert.equal(jobs.filter(job => job.restored).length, prior, 'Phone recovery needs a reveal, not elapsed time.');
    assert.match(reveal(), /phone away/);
  }
  until(() => jobs.every(job => job.restored));
  assert.equal(james.workDistractionCount, 2);
  assert.equal(james.recoveryCount, 2);
  assert.equal(james.milestones.resumedUsefulHelp, true);
  assert.equal(james.carryingId, null);
}
console.log('Living-room work pacing PASS: two configurable phone milestones, genuine reveal recovery and independent finish at 30/60/120 fps under both random extremes.');
