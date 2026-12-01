import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { chooseStilton, steerStilton } from './lib/stilton-flight.mjs';

const simulation = `({status:state.status,player:state.player,james:state.james,
  family:state.family,girls:state.girls,cats:state.cats,lorna:state.lorna,
  items:state.looseItems,camera:state.camera,cameraCue:state.cameraCue,legoChapter:state.legoChapter,
  animationTime:state.animationTime})`;
const dismiss = game => game.run('skipStory()');
function arrangement(game, expected, message) {
  assert.equal(game.run('circusMusic.arrangement'), expected, message);
  assert.equal(game.element('#music-toggle').dataset.arrangement, expected,
    'The visible music telemetry matches the selected arrangement.');
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('', { storyPanels: true });
  assert.equal(game.run('currentStoryTaskId()'), 'living-room');
  assert.equal(game.run('state.status'), 'opening', 'Ordinary play retains the existing prologue.');
  arrangement(game, 'bass', 'The ordinary prologue starts with the bass arrangement.');
  assert.equal(game.run('storyOverlayPaused()'), false, 'Chapter panels wait for the real prologue handoff.');
  const openingTaxiTime = game.run('state.family.visitorElapsed');
  game.until("state.status==='playing'", 30, fps);
  assert.equal(game.run('state.james.opening.complete'), true);
  assert.equal(game.run('state.family.visitorElapsed'), openingTaxiTime, 'The prologue does not advance the taxi clock.');
  assert.equal(game.run('currentStoryTaskId()'), 'ask-master');
  assert.equal(game.run('storyOverlayPaused()'), true);
  assert.equal(game.run('state.story.active'), null, 'The trigger freezes play before it opens the story panel.');
  assert.ok(game.run("state.story.seen.includes('living-room:intro')"),
    'The presentation records an introduction as seen when it is queued, before it is dismissed.');
  const initial = game.json(simulation);
  game.advance(.5, fps);
  arrangement(game, 'bass', 'The opening arrangement continues through the lead-in.');
  game.run('globalThis.leadInPlayer=state.player');
  for (const key of ['w', 'b', ' ', 'r']) {
    game.key(key, { shiftKey: key === 'r' }); game.keyUp(key);
  }
  assert.equal(game.run('state.player===leadInPlayer && heldKeys.size===0'), true,
    'The lead-in accepts no movement, jump, action or restart input.');
  for (const [pause, resume] of [
    ['document.hidden=true', 'document.hidden=false'],
    ['setControlsOpen(true)', 'setControlsOpen(false)'],
    ['setFurnitureEditing(true)', 'setFurnitureEditing(false)'],
    ['storyUI={paused:true,editing:true,render(){}}', 'storyUI=null'],
  ]) {
    game.run(pause);
    game.advance(2, fps);
    assert.equal(game.run('state.story.active'), null, `An interrupted lead-in stays pending during ${pause}.`);
    game.run(resume);
  }
  game.advance(.5 - 1 / fps, fps);
  assert.equal(game.run('state.story.active'), null, 'The panel is still pending one frame before one second.');
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.story.active.taskId'), 'living-room', 'The major introduction appears at one second.');
  assert.deepEqual(game.json(simulation), initial, 'The lead-in spends no gameplay time before the panel opens.');
  arrangement(game, 'bass', 'An acknowledged but still visible initial instruction keeps the bass arrangement.');
  game.advance(5, fps);
  assert.deepEqual(game.json(simulation), initial,
    'Reading freezes actors, pressure, visitor time, camera cues and animation.');
  arrangement(game, 'bass', 'Reading the opening instruction cannot start the full arrangement.');
  game.run('globalThis.originalPlayer=state.player');
  for (const key of ['w', 'a', 's', 'd', 'Shift', 'b', 't', 'f', ' ', 'q', 'r']) {
    game.key(key,{shiftKey:key==='r'}); game.keyUp(key);
  }
  assert.deepEqual(game.json(simulation), initial, 'Story controls must not leak into game input.');
  assert.equal(game.run('state.player===originalPlayer'), true, 'Shift+R must not restart behind the story.');
  dismiss(game);
  assert.equal(game.run('storyOverlayPaused()'), false);
  arrangement(game, 'full', 'Skipping the remaining initial instructions starts the full arrangement.');
  assert.equal(game.run('heldKeys.size'), 0, 'Dismissal clears held input.');
  assert.equal(game.run('remainingObjectives()>0'), true, 'Skipping text earns no objective credit.');
  const afterOpening = game.json(simulation);
  game.run("replayCurrentStory('living-room')");
  assert.equal(game.run('state.story.active.replay'), true, 'Manual replay opens immediately.');
  arrangement(game, 'full', 'Replaying the introduction does not return the soundtrack to bass.');
  game.advance(2, fps);
  assert.deepEqual(game.json(simulation), afterOpening, 'Replay pauses the existing world without replaying its prologue.');
  dismiss(game);
  game.run('syncStoryGuidance()');
  assert.equal(game.run('storyOverlayPaused()'), false, 'Normal updates cannot reopen an acknowledged beat.');

  // Presentation must derive the next task from actual work, never from
  // advancing/skipping/replaying a panel or editing a story field.
  game.run(`for(const item of state.looseItems.filter(item=>state.livingRoomMission.itemIds.includes(item.id)))item.state='stored';
    updateMission(0);syncStoryGuidance();`);
  assert.equal(game.run('currentStoryTaskId()'), 'recruit-master');
  assert.equal(game.run('storyOverlayPaused()'), false, 'Authored empty subtask sequences cannot block real rug progress.');
  assert.equal(game.run('state.family.pa.arrived'), false);
  assert.equal(game.run('state.girls.legoStage'), 'packed');
  dismiss(game);
  game.run('for(const job of state.furnitureRestoration.jobs)job.restored=true;updateMission(0);syncStoryGuidance();');
  assert.equal(game.run('currentStoryTaskId()'), 'lego');
  arrangement(game, 'full', 'Later instruction panels retain the full arrangement.');
  assert.equal(game.run('state.householdSequence.phase'), 'library-gathering');
  assert.equal(game.run('state.householdSequence.parentsReady'), false);
  assert.equal(game.run('state.cameraCue.kind'), 'library');
  game.run('updateHud()');
  assert.match(game.element('#mission-hint').textContent, /gather and tip the Lego out/);
  game.until('state.girls.legoStage === "gathering"', 2, fps);
  game.run('updateHud()');
  assert.match(game.element('#mission-context').textContent, /gathering.*tip the Lego out/,
    'Authored hints must retain the live explanation while Lego is not ready.');
  game.until("state.legoChapter.phase==='try'", 120, fps);
  assert.equal(game.run('storyPanelsPending()'), false, 'The camera returns before the Lego signpost opens.');
  assert.equal(game.run('state.story.seen.includes("lego:intro")'), true);
  game.run('syncStoryGuidance()');
  assert.equal(game.run('currentStoryTaskId()'), 'lego-try');
  assert.equal(game.run('storyOverlayPaused()'), false, 'The signpost lead-in leaves play live.');
  game.until("state.story.active?.taskId==='lego-try'", 1, fps);
  dismiss(game);
  game.run("state.status='playing';state.cameraCue=null;for(const block of state.girls.lego)block.tidy=true;updateMission(0);syncStoryGuidance();");
  assert.equal(game.run('state.householdSequence.parentsReady'), false,
    'Lego flags alone cannot bypass the ordinary Stilton chapter.');
  // This existing presentation fixture now enters its post-chapter state
  // explicitly. Real challenge/tail progression is in verify-lego-stilton.
  game.run("state.legoChapter.phase='complete';state.legoChapter.fartUnlocked=true;state.girls.fartUnlocked=true;updateMission(0);syncStoryGuidance();");
  assert.equal(game.run('currentStoryTaskId()'), 'family');
  assert.equal(game.run('state.bedroomStealth.phase'), 'waiting-for-pa');
  assert.equal(game.run('state.family.pa.recruited'), false);
  assert.equal(game.run('state.family.hoover.mode'), 'off');
  assert.equal(game.run('storyPanelsPending()'), false, 'The ordinary family arrival keeps play active.');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.status'), 'opening');
  arrangement(game, 'bass', 'Restarting ordinary play begins a fresh bass-only introduction.');

  const retrieval = await gameHarness('?stage=stealth', { storyPanels: true,
    drawing: new Proxy({}, { get: (target, key) => key === 'measureText' ? text => ({ width: String(text).length * 6 })
      : key === 'createRadialGradient' || key === 'createLinearGradient' ? () => ({ addColorStop() {} })
        : target[key] ?? (() => {}) }),
  });
  assert.equal(retrieval.run('currentStoryTaskId()'), 'family');
  assert.equal(retrieval.run('storyPanelsPending()'), false, 'The family introduction stays in play.');
  retrieval.advance(.1, fps);
  retrieval.key('b');
  retrieval.until("state.bedroomStealth.phase==='retrieving'", 3, fps);
  retrieval.keyUp('b');
  assert.equal(retrieval.run('currentStoryTaskId()'), 'dyson');
  assert.equal(retrieval.run('storyOverlayPaused()'), false, 'Pa’s recruitment opens no completion panel.');
  assert.equal(retrieval.run('state.cameraCue.kind'), 'retrieval', 'Recruiting Pa starts the Dyson camera tour.');
  assert.equal(retrieval.run('state.family.hoover.mode'), 'off', 'Recruitment still requires Dyson delivery before hoovering.');
  assert.equal(retrieval.run("state.looseItems.find(item=>item.id===state.bedroomStealth.config.item.id).state"), 'loose');
  retrieval.until("state.status==='playing'", 13, fps); retrieval.run('updateHud()');
  assert.equal(retrieval.element('#mission-location-button').hidden, false);
  assert.equal(retrieval.element('#mission-location-button').disabled, false);
  retrieval.element('#mission-location-button').listeners.click();
  assert.equal(retrieval.run('state.cameraCue.kind'), 'retrieval', 'Show Dyson remains separate from progressive Hint.');
  assert.equal(retrieval.run('storyOverlayPaused()'), false, 'Replaying the location must not repeat the introduction story.');
  retrieval.until("state.status==='playing'", 8, fps);
  retrieval.element('#mission-hint-button').listeners.click();
  assert.equal(retrieval.run('state.story.hintLevels.dyson'), 1);
  assert.equal(retrieval.run('state.cameraCue'), null, 'Hint must not unexpectedly move the camera.');
  retrieval.run(`state.looseItems.find(item=>item.id===state.bedroomStealth.config.item.id).state='stored';
    updateBedroomMission({showCue:false});syncStoryGuidance();`);
  assert.equal(retrieval.run('currentStoryTaskId()'), 'hoover');
  assert.equal(retrieval.run('state.bedroomStealth.deliveries'), 1);
  assert.equal(retrieval.run('storyPanelsPending()'), false, 'Delivery hands off to Pa without a story popup.');
  retrieval.run("state.family.hoover.mode='finished';state.family.pa.mode='finished'");
  retrieval.run("for (const item of requiredItems()) Object.assign(item, { state: 'stored', ownerId: null });");
  retrieval.until("state.cottageCheese.phase==='delivering'", 2, fps);
  retrieval.run('syncStoryGuidance()');
  assert.equal(retrieval.run('storyPanelsPending()'), false, 'Master carries in supper before the authored finish introduction.');
  retrieval.until("state.cottageCheese.delivery.phase==='lift'", 40, fps);
  retrieval.until("state.cottageCheese.phase==='spilled'", 18, fps);
  retrieval.until("state.status==='playing' && !state.cameraCue", 6, fps);
  assert.equal(retrieval.run('storyPanelsPending()'), false, 'The spill reaction finishes before the story panel.');
  retrieval.until('!state.lorna.kitchenSpeech', 4, fps);
  retrieval.run("syncStoryGuidance()");
  assert.equal(retrieval.run('currentStoryTaskId()'), 'finish');
  retrieval.advance(1, fps);
  assert.equal(retrieval.run('state.story.active.taskId'), 'finish');
  assert.equal(retrieval.run('state.story.queue.length'), 0, 'Pa’s last pass leads directly to the next chapter.');
  dismiss(retrieval);
  assert.equal(retrieval.run('checkCompletion()'), false, 'The final story signpost cannot bypass spill cleanup.');
  retrieval.run(`for(const item of state.looseItems){item.state='stored';item.ownerId=null;}
    for(const girl of state.girls.girls)girl.roomItemsRemaining=0;
    state.player.carryingId=null;state.cottageCheese.phase='clean';checkCompletion();syncStoryGuidance();`);
  assert.equal(retrieval.run('state.status'), 'success', 'The existing tidy rule still starts the real Kisses ending.');
  assert.equal(retrieval.run('state.story.active'), null, 'The final completion panel also has a lead-in.');
  retrieval.advance(1, fps);
  assert.equal(retrieval.run('state.story.active.beat'), 'completion');
  retrieval.run('frame(100);frame(1100)');
  assert.equal(retrieval.run('state.ending.elapsed'), 0, 'Reading the final response pauses the real ending animation.');
  retrieval.run('skipStory();frame(1200)');
  assert.ok(retrieval.run('state.ending.elapsed>0'), 'The existing ending resumes after the final panel.');

  const stilton = await gameHarness('?stage=stilton', { storyPanels: true });
  assert.equal(stilton.run('storyPanelsPending()'), false);
  chooseStilton(stilton);
  assert.equal(stilton.run('storyOverlayPaused()'), false, 'The next screen after the selection is the flight.');
  steerStilton(stilton, fps, 2);
  assert.equal(stilton.run('state.legoChapter.phase'), 'eat', 'The wedge still has to clear the last ring and reach his stomach.');
  assert.equal(stilton.run('state.legoChapter.returnRemaining'), 0);
  steerStilton(stilton, fps);
  assert.equal(stilton.run('state.legoChapter.phase'), 'return');
  assert.equal(stilton.run('state.story.active'), null, 'Finishing the stomach sequence triggers the return lead-in.');
  stilton.advance(1, fps);
  assert.equal(stilton.run('state.story.active.taskId'), 'lego-move');
  stilton.advance(2, fps);
  assert.equal(stilton.run('state.legoChapter.returnRemaining'), 10,
    'Both the lead-in and the story panel preserve the full Stilton countdown.');
  dismiss(stilton);
  stilton.advance(.25, fps);
  assert.ok(Math.abs(stilton.run('state.legoChapter.returnRemaining') - 9.75) < 1e-9,
    'The countdown starts spending time after the story is dismissed.');
}

// Level starts show only their current task, and restart preserves applied
// writing while rebuilding one-run acknowledgement and simulation state.
for (const [stage, task] of [['rug','rug'],['furniture','recruit-master'],['lego','lego-try'],['stealth','family'],['hoover','hoover']]) {
  const game = await gameHarness(`?stage=${stage}`, { storyPanels: true });
  arrangement(game, 'full', 'A level shortcut begins with the full arrangement.');
  assert.equal(game.run('currentStoryTaskId()'), task);
  assert.equal(game.run('state.story.currentTaskId'), task);
  if (stage === 'lego') {
    assert.equal(game.run('state.story.active'), null, 'A stage shortcut schedules its introduction before showing it.');
    game.advance(1);
    assert.equal(game.run('state.story.active.taskId'), task,
      'Starts show the authored current introduction, acknowledging empty sequences without fictional completion.');
  }
  const before = game.json('({items:state.looseItems,jobs:state.furnitureRestoration.jobs,phase:state.householdSequence.phase})');
  game.run('advanceStory();skipStory();replayCurrentStory();skipStory();');
  assert.deepEqual(game.json('({items:state.looseItems,jobs:state.furnitureRestoration.jobs,phase:state.householdSequence.phase})'), before);
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('storyOverlayPaused()'), !['stealth', 'hoover'].includes(stage),
    'Restart respects the panel setting for the selected task.');
  assert.equal(game.run('state.story.active'), null, 'Restart starts a fresh lead-in.');
  assert.equal(game.run('currentStoryTaskId()'), task);
  arrangement(game, 'full', 'Restarting a level shortcut retains its full arrangement.');
}
const oldHooverCopy = await gameHarness('?stage=hoover', { storyPanels: true, storage: new Map() });
oldHooverCopy.run(`{
  const content = storyStore.applied;
  for (const task of content.tasks.filter(task => ['dyson', 'hoover'].includes(task.id))) {
    task.intro = [{id:'old-intro',title:'Old intro',speaker:'',text:'Already saved copy',artwork:'house'}];
    task.completion = [{...task.intro[0],id:'old-completion'}];
  }
  storyStore.apply(content); resetGame();
}`);
assert.equal(oldHooverCopy.run('storyPanelsPending() || replayCurrentStory()'), false);
assert.equal(oldHooverCopy.run('storyStore.applied.tasks.find(task=>task.id==="hoover").intro[0].title'), 'Old intro');
const oldFixture = await gameHarness('?scenario=stealth');
assert.equal(oldFixture.run('storyOverlayPaused()'), false, 'QA scenarios retain their uninterrupted mechanics contract.');
arrangement(oldFixture, 'full', 'An uninterrupted QA scenario uses the full arrangement.');
const explicit = await gameHarness('?scenario=stealth&story=on');
assert.equal(explicit.run('currentStoryTaskId()'), 'family');
assert.equal(explicit.run('storyOverlayPaused()'), false, 'Explicit QA story opt-in still gives family live cues.');
arrangement(explicit, 'full', 'The QA shortcut retains its full arrangement.');

const pending = await gameHarness('?stage=lego', { storyPanels: true });
pending.advance(.75);
pending.run('resetGame()');
pending.advance(.25);
assert.equal(pending.run('state.story.active'), null, 'Restart discards elapsed lead-in time.');
dismiss(pending);
pending.advance(1);
assert.equal(pending.run('storyOverlayPaused()'), false, 'Skipping a queued batch cancels its lead-in.');

// Exercise both manual paging and empty authored introductions without changing
// the frozen production copy or any independently saved authoring content.
for (const panels of [0, 3]) {
  const game = await gameHarness('', { storyPanels: true });
  game.run(`globalThis.originalPlayableStoryContent=playableStoryContent;
    playableStoryContent=()=>{
      const content=JSON.parse(JSON.stringify(originalPlayableStoryContent()));
      const task=content.tasks.find(task=>task.id==='living-room');
      const first=task.intro[0];
      task.intro=Array.from({length:${panels}},(_,index)=>({...first,id:'music-intro-'+index}));
      return content;
    };`);
  arrangement(game, 'bass', 'Changing panel count does not skip the prologue arrangement.');
  game.until("state.status==='playing'", 30);
  // Ordinary frames own music synchronization even when no panel pauses play.
  game.run('syncMusic()');
  if (panels === 0) {
    assert.equal(game.run('state.story.active'), null);
    assert.equal(game.run('storyOverlayPaused()'), false, 'An empty beat adds no lead-in.');
    arrangement(game, 'full', 'An empty introduction starts full music at the real prologue handoff.');
  } else {
    game.advance(1);
    arrangement(game, 'bass', 'All pages in the initial instruction series share the bass arrangement.');
    for (let index = 0; index < panels - 1; index++) {
      game.run('advanceStory()');
      arrangement(game, 'bass', 'Advancing an initial page does not start the full arrangement early.');
    }
    game.run('advanceStory(-1)');
    arrangement(game, 'bass', 'Moving back within the initial series keeps bass music.');
    game.run('advanceStory();advanceStory()');
    assert.equal(game.run('state.story.active'), null);
    arrangement(game, 'full', 'Completing the final initial page starts the full arrangement.');
    game.run("replayCurrentStory('living-room');advanceStory();skipStory()");
    arrangement(game, 'full', 'Paging and skipping a replay retain the completed-introduction latch.');
  }
}
{
  const game = await gameHarness('?story=off');
  arrangement(game, 'bass', 'Disabling story panels still keeps bass during the physical prologue.');
  game.until("state.status==='playing'", 30);
  game.run('syncMusic()');
  arrangement(game, 'full', 'Without story panels, full music begins after the physical prologue.');
}

const storage = new Map();
const writing = await gameHarness('?scenario=living-room&story=on', { storyPanels: true, storage });
dismiss(writing);
const originalTitle = writing.element('#mission-title').textContent;
writing.run(`globalThis.editedStory=storyStore.draft;
  editedStory.tasks[0].objective='My rug objective';
  editedStory.tasks[0].hints=['My gentle hint','My useful hint','My exact hint'];
  editedStory.tasks[0].intro[0].text='My opening words';
  storyStore.saveDraft(editedStory);updateHud();`);
assert.equal(writing.element('#mission-title').textContent, originalTitle, 'Saved drafts cannot change live guidance.');
writing.run('storyStore.apply();updateHud()');
assert.equal(writing.element('#mission-title').textContent, 'My rug objective');
assert.equal(writing.element('#mission-hint').textContent, 'My gentle hint');
writing.element('#mission-hint-button').listeners.click();
assert.equal(writing.element('#mission-hint').textContent, 'My useful hint');
writing.element('#mission-hint-button').listeners.click();
writing.element('#mission-hint-button').listeners.click();
assert.equal(writing.element('#mission-hint').textContent, 'My exact hint', 'Hints stop at the strongest authored clue.');
writing.key('r', { shiftKey: true }); writing.keyUp('r');
assert.equal(writing.element('#mission-title').textContent, 'My rug objective', 'Restart retains applied writing.');
assert.equal(writing.element('#mission-hint').textContent, 'My gentle hint', 'Restart resets the per-run hint ladder.');
const reloaded = await gameHarness('?scenario=living-room&story=on', { storyPanels: true, storage });
assert.equal(reloaded.run('storyStore.applied.tasks[0].intro[0].text'), 'My opening words');
assert.equal(reloaded.element('#mission-title').textContent, 'My rug objective', 'Reload restores applied guidance.');

// The editor modal's pause contract is separate from the story progress. Its
// real DOM fields are browser-tested; this exercises the production input
// router with a focused textarea and the same editor paused/editing getters.
dismiss(reloaded);
reloaded.run('storyUI={paused:true,editing:true,render(){}};globalThis.editorPlayer=state.player');
const editingSnapshot = reloaded.json(simulation);
for (const key of ['w', 'b', 't', 'f', 'c', ' ', 'q', 'r', 'h']) {
  let prevented = false;
  reloaded.listeners.get('keydown')({key,shiftKey:key==='r',code:key===' '?'Space':`Key${key.toUpperCase()}`,repeat:false,
    target:{tagName:'TEXTAREA'},preventDefault(){prevented=true;}});
  assert.equal(prevented, false, 'Ordinary typing belongs to the editor, including Space.');
}
reloaded.advance(2, 60);
assert.deepEqual(reloaded.json(simulation), editingSnapshot, 'Writing freezes the whole game.');
assert.equal(reloaded.run('state.player===editorPlayer'), true, 'Typing R must not restart the game.');
reloaded.run('storyUI=null;resumeFromStory()');
assert.equal(reloaded.run('heldKeys.size'), 0);

// Exercise the real animation frame, not just update(): a paused authoring
// modal must leave its backdrop untouched while the browser scrolls the form.
for (const fps of [30, 60, 120]) {
  let paints = 0, hudWrites = 0;
  const backdrop = await gameHarness('?stage=rug', { drawing: new Proxy({}, {
    get: (target, key) => target[key] ?? ((...args) => {
      paints++;
      if (key === 'measureText') return { width: String(args[0]).length * 6 };
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return { addColorStop() {} };
    }),
  }) });
  const hud = backdrop.element('#progress-value'); let hudText = hud.textContent;
  Object.defineProperty(hud, 'textContent', { get: () => hudText, set: value => { hudWrites++; hudText = value; } });
  backdrop.run('globalThis.editorRenders=0;storyUI={paused:true,editing:true,render(){editorRenders++}};');
  const before = backdrop.json(simulation); paints = 0;
  backdrop.run(`for(let index=0;index<=${fps};index++)frame(1000+index*1000/${fps})`);
  assert.equal(paints, 0, 'The paused editor must not repaint the game canvas behind its scroll area.');
  assert.equal(hudWrites, 0, 'The paused editor must not rewrite the background HUD every frame.');
  assert.equal(backdrop.run('editorRenders'), 0, 'Editor actions render the form; idle animation frames leave it alone.');
  assert.deepEqual(backdrop.json(simulation), before);
  assert.equal(backdrop.run('state.lastTimestamp'), 2000, 'Paused frames still advance the frame timestamp.');
  backdrop.run('storyUI=null;frame(2016)');
  assert.ok(paints > 0 && hudWrites > 0, 'Closing the editor resumes canvas and HUD presentation.');
  assert.ok(backdrop.run('state.animationTime') - before.animationTime < .02,
    'Closing the editor must not apply its reading/scrolling time to gameplay.');
}
console.log('Story integration PASS: one-second gameplay lead-in, hidden/Controls/editor pause, bass/full introduction gate and paging/replay/reset, ordinary prologue and mission order, actual Pa recruitment/Dyson gate, one-shot/replay/skip, full simulation pause, idle editor backdrop, guarded input, no objective credit, stage starts and restart at 30/60/120 fps; legacy QA and explicit story inspection.');
