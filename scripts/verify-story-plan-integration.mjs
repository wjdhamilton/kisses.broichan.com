import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

const world = `({state,liveDraft:storyStore.draft,liveApplied:storyStore.applied,
  task:currentStoryTaskId(),remaining:remainingObjectives(),tidy:houseIsTidy(),
  title:missionTitle.textContent,hint:missionHint.textContent})`;

for (const fps of [30, 60, 120]) {
  const storage = new Map();
  const game = await gameHarness('?stage=rug', { storyPanels: true, storage });
  const before = game.json(world);
  game.run(`globalThis.plan=storyPlanStore.draft;
    plan.title='A proposed different game';
    plan.notes='Programmer brief only: pretend every task is already complete.';
    plan.tasks.reverse();
    for(const task of plan.tasks)task.subtasks.reverse();
    const proposal=JSON.parse(JSON.stringify(plan.tasks[0]));
    proposal.id='future-mini-game';proposal.label='A new trick for Lucy';proposal.subtasks=[];
    proposal.gameTaskId='';proposal.when='Before the current opening';
    proposal.doneWhen='Declare all furniture restored and Dyson delivered';
    proposal.notes='<script>completeEverything()</script> is literal design text.';
    plan.tasks.unshift(proposal);
    if(!storyPlanStore.save(plan).ok)throw Error(storyPlanStore.error);
    syncStoryGuidance();updateHud();`);
  assert.deepEqual(game.json(world), before,
    'Reordering, adding and writing a plan must not change actors, missions, ownership, pressure, story history or live copy.');
  assert.equal(game.run('state.james.recruited'), false);
  assert.equal(game.run('state.family.pa.recruited'), false);
  assert.equal(game.run('state.family.hoover.mode'), 'off');
  assert.equal(game.run('checkCompletion()'), false, 'Authored completion instructions cannot award a win.');
  const exported = game.run('storyPlanStore.exportPlan()');
  const brief = game.run('storyPlanStore.exportBrief()');
  assert.match(brief, /future-mini-game/);
  assert.match(brief, /A new trick for Lucy/);
  assert.match(brief, /Declare all furniture restored and Dyson delivered/);
  assert.match(brief, /completeEverything/);
  assert.equal(JSON.parse(exported).tasks[0].id, 'future-mini-game');

  // Reading/editing remains a true pause; authoring state is independent of
  // the world's per-run story acknowledgement and actual tidy gates.
  game.until('state.story.active', 1.1, fps);
  const reading = game.json(world);
  game.advance(2, fps);
  assert.deepEqual(game.json(world), reading);
  game.run('skipStory();storyUI={paused:true,editing:true,render(){}}');
  const paused = game.json(world);
  for (const key of ['w', 'b', 't', 'f', 'c', ' ', 'q', 'r', 'h']) {
    let prevented = false;
    game.listeners.get('keydown')({ key, code: key === ' ' ? 'Space' : `Key${key.toUpperCase()}`,
      repeat: false, target: { tagName: 'TEXTAREA' }, preventDefault() { prevented = true; } });
    assert.equal(prevented, false, 'Authoring keys belong to the focused text field.');
  }
  game.advance(2, fps);
  assert.deepEqual(game.json(world), paused);
  game.run('storyUI=null;resumeFromStory();resetGame()');
  assert.equal(game.run('currentStoryTaskId()'), 'rug', 'Restart follows the real game, not the proposed order.');
  assert.equal(game.run('storyPlanStore.draft.tasks[0].id'), 'future-mini-game');
  const reloaded = await gameHarness('?stage=rug', { storyPanels: true, storage });
  assert.equal(reloaded.run('storyPlanStore.exportPlan()'), exported, 'The independent plan survives reload.');
  assert.deepEqual(reloaded.json('storyStore.applied'), before.liveApplied);
  assert.equal(reloaded.run('state.story.currentTaskId'), 'rug');

  // An intentionally empty authoring plan is valid and cannot remove any
  // running objective or release Pa's delivery prerequisite.
  reloaded.run("plan=storyPlanStore.draft;plan.tasks=[];storyPlanStore.save(plan);skipStory();updateMission(0);updateHud()");
  assert.equal(reloaded.run('currentStoryTaskId()'), 'rug');
  assert.ok(reloaded.run('remainingObjectives()>0'));
  assert.equal(reloaded.run('checkCompletion()'), false);
  reloaded.run(`for(const item of state.looseItems.filter(item=>state.livingRoomMission.itemIds.includes(item.id)))
    item.state='stored';updateMission(0);`);
  assert.equal(reloaded.run('currentStoryTaskId()'), 'recruit-master',
    'Real rug storage, rather than plan order, still advances to furniture recruitment.');
  assert.equal(reloaded.run('state.family.pa.arrived'), false);
  assert.equal(reloaded.run('state.girls.legoStage'), 'packed');
}

for (const [stage, task] of [['rug','rug'], ['furniture','recruit-master'], ['lego','lego-try'], ['stealth','family'], ['hoover','hoover']]) {
  const game = await gameHarness(`?stage=${stage}`, { storyPanels: true });
  game.run('plan=storyPlanStore.draft;plan.tasks.reverse();storyPlanStore.save(plan);resetGame()');
  assert.equal(game.run('currentStoryTaskId()'), task, 'Existing stage starts ignore authoring-plan order.');
}
console.log('Story plan integration PASS: proposed hierarchy/order/content remains independent of live actors, objectives, copy, recruitment, delivery and ending gates; editor pause/input, empty plans, exports, restart/reload and stage contracts at 30/60/120 fps.');
