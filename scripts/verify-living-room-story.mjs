import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { REVEAL_TIME, actionPose, startAction } from '../src/broichan-actions.js';
import { broichanAnchors } from '../src/broichan-renderer.js';
import { canJamesSeeReveal } from '../src/james-recruitment.js';
import { LIVING_ROOM_STORY_CONTENT, livingRoomStoryGuidance } from '../src/living-room-story.js';
import { createStoryProgress, syncStoryEvents, currentStoryPanel, advanceStoryPanel,
  skipStoryPanels, replayStoryTask } from '../src/story-progress.js';

const clone = value => JSON.parse(JSON.stringify(value));
const world = '({player:state.player,james:state.james,items:state.looseItems,jobs:state.furnitureRestoration.jobs,mission:state.livingRoomMission,family:state.family,girls:state.girls,camera:state.camera})';

// Authored empty sequences acknowledge events without waiting for a button.
// Populated sequences still page individually, including across event beats.
const content = clone(LIVING_ROOM_STORY_CONTENT);
const panel = (id, text) => ({ id, text, title: text, speaker: '', artwork: 'house' });
content.tasks.find(task => task.id === 'ask-master').intro = [panel('one', 'First'), panel('two', 'Second')];
content.tasks.find(task => task.id === 'ask-master').completion = [panel('three', 'Refused')];
const progress = createStoryProgress();
const events = [{ taskId: 'living-room', type: 'start' }, { taskId: 'ask-master', type: 'start' }];
syncStoryEvents(progress, events, content);
assert.equal(currentStoryPanel(progress).taskId, 'living-room');
advanceStoryPanel(progress); assert.equal(currentStoryPanel(progress).text, 'First');
advanceStoryPanel(progress); assert.equal(currentStoryPanel(progress).text, 'Second');
advanceStoryPanel(progress, content, -1); assert.equal(currentStoryPanel(progress).text, 'First');
events.push({ taskId: 'ask-master', type: 'complete' }, { taskId: 'rug', type: 'start' });
syncStoryEvents(progress, events, content);
advanceStoryPanel(progress); advanceStoryPanel(progress);
assert.equal(currentStoryPanel(progress).text, 'Refused');
advanceStoryPanel(progress); assert.equal(currentStoryPanel(progress), null);
assert.ok(progress.seen.includes('rug:intro'));
assert.ok(!progress.seen.includes('living-room:completion'));
assert.equal(replayStoryTask(progress, 'living-room', content), true);
assert.equal(progress.queue.length, 0, 'Replay cannot invent major completion.');
skipStoryPanels(progress); syncStoryEvents(progress, events, content);
assert.equal(currentStoryPanel(progress), null);
const empty = createStoryProgress();
syncStoryEvents(empty, [{ taskId: 'rug', type: 'start' }, { taskId: 'rug', type: 'complete' }], LIVING_ROOM_STORY_CONTENT);
assert.equal(currentStoryPanel(empty), null);
assert.deepEqual(empty.seen, ['rug:intro', 'rug:completion']);

function installDelivery(game) {
  game.run(`function deliverChapterItem(id) {
    const item=state.looseItems.find(item=>item.id===id);
    if(item.state==='stored')return;
    if(state.player.carryingId!==id && !claimItem(state.player,item,'player'))throw new Error('Exclusive claim failed');
    const storage=layers.storageDestinations.find(destination=>destination.id===item.correctStorageId);
    for(const distance of [25,18,30,35,40])for(let index=0;index<32;index++) {
      const angle=index*Math.PI/16;
      const point={x:storage.position.x+Math.cos(angle)*distance,y:storage.position.y+Math.sin(angle)*distance};
      if(!canStandAt(point.x,point.y,state.player.radius))continue;
      Object.assign(state.player,point,{facing:{x:-Math.cos(angle),y:-Math.sin(angle)},action:null,velocity:{x:0,y:0}});
      maybeStore();if(item.state==='stored')return;
    }
    throw new Error('No real storage approach for '+id);
  }`);
}

function reveal(game, fps) {
  if (game.run('Boolean(state.girls.cuddledBy)')) game.until('!state.girls.cuddledBy', 6, fps);
  const scene = game.json('({james:state.james,player:state.player,solids,time:state.animationTime})');
  const points = game.json(`(() => {
    const points=[];
    for(const distance of [96,88,80,72,64,56])for(let index=0;index<48;index++) {
      const angle=Math.atan2(state.james.facing.y,state.james.facing.x)+(index%2?1:-1)*Math.ceil(index/2)*Math.PI/48;
      const point={x:state.james.x+Math.cos(angle)*distance,y:state.james.y+Math.sin(angle)*distance,
        facing:{x:-Math.cos(angle),y:-Math.sin(angle)}};
      if(canStandAt(point.x,point.y,state.player.radius)
        && state.girls.girls.every(girl=>Math.hypot(point.x-girl.x,point.y-girl.y)>65))points.push(point);
    }return points;
  })()`);
  const point = points.find(point => {
    const player = { ...scene.player, ...point, action: null };
    const action = startAction('bumtache', player); action.elapsed = REVEAL_TIME;
    const anchors = broichanAnchors(player, actionPose(action), scene.time);
    return canJamesSeeReveal(scene.james, { player, origin: anchors.bum, direction: anchors.bumDirection, solids: scene.solids });
  });
  assert.ok(point, 'The actual furniture must leave a visible audience approach.');
  game.run(`Object.assign(state.player,${JSON.stringify(point)},{action:null,velocity:{x:0,y:0}})`);
  game.key('b'); game.advance(REVEAL_TIME - .04, fps);
  const before = game.run('state.james.recruitmentRefusals + state.james.recruitmentCount');
  game.advance(.1, fps); game.keyUp('b');
  assert.equal(game.run('state.james.recruitmentRefusals + state.james.recruitmentCount'), before + 1);
}

for (const fps of [30, 60, 120]) for (const early of [false, true]) {
  const storage = new Map([['kisses-story-plan-v1', '{"saved":"independent writing"}']]);
  const game = await gameHarness('', { storyPanels: true, storage });
  installDelivery(game);
  game.run('globalThis.masterQuestions = 0; stiltonAudio.masterQuestion = () => { masterQuestions++; }');
  assert.equal(game.run('state.status'), 'opening');
  assert.equal(game.run('state.story.active'), null, 'Opening remains uninterrupted.');
  game.until("state.sofaGreeting?.phase==='pawing'", 20, fps);
  assert.equal(game.run('state.james.onSofaPhone'), true, 'Master is already seated for the greeting.');
  const seatedAt = game.json('clonePoint(state.player)');
  const greeting = game.run(`(() => {
    let lifts = 0, raised = false;
    for (let frame = 0; frame < 2 * ${fps} && state.sofaGreeting?.phase === 'pawing'; frame++) {
      update(1 / ${fps});
      const pawUp = playerVisualPose().kind === 'paw' && playerVisualPose().amount > 0.5;
      if (pawUp && !raised && state.player.locomotion.sit === 1) lifts++;
      if (pawUp && (!canAutonomousStand(state.player, state.player) || state.story.active)) return null;
      raised = pawUp;
    }
    return lifts;
  })()`);
  assert.equal(greeting, 2, 'Broichan stays on clear floor and reaches twice from his seated pose.');
  assert.deepEqual(game.json('clonePoint(state.player)'), seatedAt);
  assert.equal(game.run('state.james.speech'), 'What do you want?');
  assert.equal(game.run('masterQuestions'), 1, 'The recording is requested once at the spoken line.');
  assert.equal(game.run('storyPanelsPending()'), false, 'The first signpost waits for the spoken line.');
  game.until("state.status==='playing'", 30, fps);
  game.until('state.story.active', 1.1, fps);
  assert.equal(game.run('state.story.active.taskId'), 'living-room');
  assert.equal(game.run('state.story.active.panels[0].text'),
    "He doesn't understand you! Use your mighty bumtache (Press B / △)!");
  assert.equal(game.run('currentStoryTaskId()'), 'ask-master');
  assert.equal(game.run('state.james.onSofaPhone'), true);
  const paused = game.json(world); game.advance(3, fps);
  assert.deepEqual(game.json(world), paused);
  if (early) game.run('skipStory();syncStoryGuidance();updateHud()');
  else assert.equal(game.run('tryOpeningBumtache()'), true);
  assert.equal(game.run('state.story.active'), null);
  assert.match(game.element('#mission-title').textContent, /bum-tache/);
  if (!early) {
    game.until('state.james.recruitmentRefusals === 1', 2, fps);
    assert.equal(game.run('state.james.speech'), "I can't do anything whilst the rug is so untidy.");
    assert.equal(game.run('masterQuestions'), 1);
    assert.equal(game.run('currentStoryTaskId()'), 'rug');
    assert.equal(game.run('state.james.recruited'), false);
    assert.equal(game.run('storyPanelsPending()'), false, 'Master reacts before the storyboard queues.');
    game.until('playerVisualPose().glory >= .99', .22, fps);
    game.advance(.3, fps);
    assert.ok(game.run('playerVisualPose().glory >= .99'), 'The first bum-tache holds its full shine.');
    assert.equal(game.run('storyPanelsPending()'), false, 'The storyboard cannot freeze the shine or its fade.');
    game.until('storyPanelsPending()', 1, fps);
    assert.equal(game.run('state.player.action'), null, 'The bum-tache finishes before the storyboard pause.');
    assert.equal(game.run('state.story.active'), null, 'The reveal still gets the standard lead-in before the panel.');
    assert.equal(game.run('state.story.queue.length'), 1);
    game.until('state.story.active', 1.1, fps);
    assert.equal(game.run('state.story.active.panels[0].title'), 'Tidy the rug');
    assert.match(game.run('state.story.active.panels[0].text'), /carry it to the highlighted storage spots/);
    const beforeReading = game.json(world);
    game.advance(.5, fps);
    assert.deepEqual(game.json(world), beforeReading, 'Reading does not advance the room or the countdown.');
    game.run('advanceStory();syncStoryGuidance()');
    assert.equal(game.run('storyPanelsPending()'), false, 'Play resumes on the rug task after the storyboard.');
    assert.match(game.run('currentStoryGuidance().hint'), /loose things/);
  }
  const id = game.run('state.livingRoomMission.itemIds[0]');
  game.run(`claimItem(state.player,state.looseItems.find(item=>item.id===${JSON.stringify(id)}),'player');updateMission(0);`);
  if (!early) assert.match(game.run('currentStoryGuidance().hint'), /item in Broichan.*mouth/,
    'During rug clearing, phone-seated James must not hide the useful carrying hint.');
  const inventory = game.json('({items:state.looseItems,carrying:state.player.carryingId})');
  game.run("replayCurrentStory('living-room')");
  assert.deepEqual(game.json('({items:state.looseItems,carrying:state.player.carryingId})'), inventory);
  const carried = game.json(world); game.advance(2, fps);
  assert.deepEqual(game.json(world), carried, 'Story replay retains exclusive mouth ownership.');
  game.run('advanceStory();skipStory()');
  assert.equal(game.run('state.player.carryingId'), id);
  assert.ok(game.run('state.livingRoomMission.remainingItems>0'));
  if (!early) game.run(`releaseItem(state.player,state.looseItems.find(item=>item.id===${JSON.stringify(id)}),
    'player',state.girls.config.playCircle.centre)`);
  for (const itemId of game.json('state.livingRoomMission.itemIds')) {
    if (early || itemId !== id) game.run(`deliverChapterItem(${JSON.stringify(itemId)})`);
  }
  game.run('updateMission(0);updateHud()');
  assert.equal(game.run('currentStoryTaskId()'), 'recruit-master');
  assert.equal(game.run('state.james.recruitmentRefusals'), early ? 0 : 1);
  assert.equal(game.run('state.story.seen.includes("ask-master:completion")'), !early,
    'Clearing the rug first skips the refusal storyboard.');
  assert.equal(game.run('state.livingRoomMission.remainingItems'), early ? 0 : 1);
  assert.match(game.element('#mission-context').textContent, /rug is clear/i);
  assert.equal(game.run('state.story.seen.includes("living-room:completion")'), false);
  reveal(game, fps);
  assert.equal(game.run('state.james.recruited'), true);
  assert.equal(game.run('currentStoryTaskId()'), 'recruit-master', 'A visible response precedes actual getting-up completion.');
  game.run('Object.assign(state.player,activeLevel.qaSpawns.kitchen,{action:null,velocity:{x:0,y:0}})');
  game.until("currentStoryTaskId()==='kitty-interference'", 10, fps);
  assert.equal(game.run('state.james.onSofaPhone'), false);
  game.run('updateHud()');
  assert.match(game.element('#mission-hint').textContent, /Master is restoring the furniture/);
  assert.equal(game.run('state.story.seen.includes("living-room:completion")'), false);
  // The shared furniture verifier performs all six physical repairs. Here
  // probe the real predicate independently of later whole-house objectives.
  game.run('for(const job of state.furnitureRestoration.jobs)job.restored=true;updateMission(0);');
  if (!early) {
    game.run('updateHud()');
    assert.match(game.element('#mission-context').textContent, /1 item still needs putting away/);
    assert.equal(game.run('state.livingRoomMission.complete'), false);
    assert.equal(game.run('state.story.active'), null);
    game.run(`deliverChapterItem(${JSON.stringify(id)});updateMission(0)`);
  }
  assert.equal(game.run('state.livingRoomMission.complete'), true);
  assert.equal(game.run('houseIsTidy()'), false);
  assert.equal(game.run('state.family.pa.recruited'), false);
  assert.equal(game.run('state.householdSequence.phase'), 'library-gathering');
  assert.equal(game.run('state.cameraCue.kind'), 'library');
  assert.equal(game.run('state.girls.bedroomHoldRemaining'), 0, 'Finishing the living room calls the girls straight away.');
  assert.equal(game.run('storyPanelsPending()'), false, 'The room completion goes straight into the camera pan.');
  const pausedPlay = game.json('({ player: clonePoint(state.player), taxiTime: state.family.visitorElapsed })');
  game.key('d');
  game.advance(.35, fps);
  assert.equal(game.run("state.girls.legoStage"), 'packed', 'The camera pans ahead of the girls.');
  game.until("state.girls.legoStage==='tipping'", 14, fps);
  assert.equal(game.run("state.status"), 'mission-cue');
  assert.equal(game.run(`(() => {
    const metrics = canvasMetrics(), view = viewFor(metrics);
    const centre = state.girls.config.playCircle.centre;
    return Math.hypot((metrics.width / 2 - view.offsetX) / view.scale - centre.x,
      (metrics.height / 2 - view.offsetY) / view.scale - centre.y) < 1e-6;
  })()`), true, 'The camera frames the Reading Room as the Lego spills.');
  game.until("state.girls.legoStage==='out'", 1, fps);
  const spilledAt = game.run('state.animationTime');
  assert.equal(game.run("state.status"), 'mission-cue', 'The bricks land before the camera returns.');
  game.until("state.status==='playing'", 2, fps);
  game.keyUp('d');
  assert.deepEqual(game.json('({ player: clonePoint(state.player), taxiTime: state.family.visitorElapsed })'), pausedPlay);
  assert.equal(game.run('heldKeys.size'), 0, 'Held input does not carry across the pan.');
  assert.equal(game.run("state.legoChapter.phase"), 'try');
  assert.equal(game.run('storyPanelsPending()'), false, 'Play resumes before the Lego signpost.');
  assert.equal(game.run('state.story.seen.includes("lego:intro")'), true,
    'The authored empty major introduction is acknowledged only after the real tip.');
  game.advance(1.95 - (game.run('state.animationTime') - spilledAt), fps);
  assert.equal(game.run('storyPanelsPending()'), false, 'Gameplay stays live until the signpost appears.');
  game.until("state.story.active?.taskId==='lego-try'", .12, fps);
  const signpostDelay = game.run('state.animationTime') - spilledAt;
  assert.ok(signpostDelay >= 2 - 1e-8 && signpostDelay <= 2 + 1 / fps + 1e-8, 'The signpost opens two seconds after the last brick lands.');
  assert.equal(game.run('state.story.active.panels[0].title'), "Oh no! There's Lego everywhere!");
  game.run('skipStory();syncStoryGuidance()');
  assert.equal(game.run('storyPanelsPending()'), false, 'The signpost opens once per spill.');
  assert.equal(storage.get('kisses-story-plan-v1'), '{"saved":"independent writing"}');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.status'), 'opening');
  assert.deepEqual(game.json('state.story.seen'), []);
  assert.equal(game.run('state.james.workDistractionCount'), 0);
}
assert.match(livingRoomStoryGuidance({ hintLevels: { 'ask-master': 2 } }, 'ask-master').hint, /press B/);
assert.equal(LIVING_ROOM_STORY_CONTENT.tasks[4].objective, 'Put the clutter away while Master restores the furniture.');
console.log('Living-room story PASS: authored copy, event-only major/subtask beats, empty/multiple panels, normal/early B and actual delivery, post-prologue timing, carry ownership, work hints, real completion, pause/replay/skip/restart at 30/60/120 fps.');
