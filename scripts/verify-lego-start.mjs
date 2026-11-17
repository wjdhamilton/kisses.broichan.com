import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { LEGO_STILTON_STORY_CONTENT } from '../src/lego-stilton-story.js';

// Fixed expectations for the accepted revised writing. The mutable saved plan
// stays independent: later editor autosaves must not alter or fail this game.
const housePanel = (id, title, text) => ({ id, title, speaker: '', text, artwork: 'house' });
const expectedIntros = {
  lego: [],
  'lego-try': [
    housePanel('intro-2', "Oh no! There's Lego everywhere!",
      "The girls have tipped all the Lego out in the Reading Room, that'll never do! Go through and tidy it up. "),
    housePanel('intro-3', 'Tail Sweep', 'Hold T + WASD to sweep tail-first'),
  ],
  'lego-find': [housePanel('intro-3', 'Need to move the girls',
    "Well, that was rude! You'll need to find another way to move the girls. Perhaps your digestive tract could assist? Press C to sniff")],
  'lego-eat': [],
};
const expectedFindHints = [
  'Perhaps your digestive tract could provide a solution?',
  'Go and look in the kitchen for something not-so-delicious',
  'Go to the kitchen and press C to sniff it out',
];
const runtimeTask = id => LEGO_STILTON_STORY_CONTENT.tasks.find(task => task.id === id);
for (const [id, intro] of Object.entries(expectedIntros)) {
  assert.deepEqual(runtimeTask(id)?.intro, intro, `${id} retains the accepted panels and their order.`);
}
assert.deepEqual(runtimeTask('lego-find').hints, expectedFindHints);
assert.equal(runtimeTask('lego-eat').objective, 'Eat the Stinky Stilton without being sick.');
assert.equal(runtimeTask('lego-sweep').intro[0].text, 'Hold T + WASD to sweep tail-first!');
assert.match(runtimeTask('lego').hints[2], /After the girls push Broichan away.*C.*automatic fart.*F unlocks afterwards/,
  'The runtime major hint must retain the earned automatic-first-fart gate.');
assert.doesNotMatch(runtimeTask('lego').hints[2], /Face the girls and press F/);

const press = (game, key) => { game.key(key); game.keyUp(key); };
function readEveryPanel(game) {
  const panels = [];
  for (let count = 0; game.run('Boolean(state.story.active)') && count < 30; count++) {
    panels.push(game.json('({...state.story.active.panels[state.story.active.index],taskId:state.story.active.taskId,beat:state.story.active.beat})'));
    game.run('advanceStory()');
  }
  assert.equal(game.run('Boolean(state.story.active)'), false, 'Every panel advances individually.');
  return panels;
}

function clearHamperApproach(game) {
  game.run(`{
    const hamper=state.legoChapter.hamper,candidates=[];
    for(const radius of [32,40,24,48])for(let index=0;index<32;index++){
      const angle=index*Math.PI/16;
      candidates.push({x:hamper.x+Math.cos(angle)*radius,y:hamper.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&!isSightBlocked(p,hamper,solids));
    if(!point)throw new Error('The real kitchen hamper needs an accessible sniffing point');
    clearMovementKeys();Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
  }`);
}

function clearReadingApproach(game) {
  game.run(`{
    const circle=state.girls.playCircle,candidates=[];
    for(const radius of [0,30,45,60,75,90])for(let index=0;index<32;index++){
      const angle=index*Math.PI/16;
      candidates.push({x:circle.centre.x+Math.cos(angle)*radius,y:circle.centre.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&state.girls.girls.every(g=>g.leftPlayArea||!isSightBlocked(p,g,solids)));
    if(!point)throw new Error('The real Reading Room needs an accessible fart waiting point');
    clearMovementKeys();Object.assign(state.player,point,{action:null,velocity:{x:0,y:0},facing:{x:1,y:0}});
  }`);
}

for (const fps of [30, 60, 120]) {
  const writing = new Map([['kisses-story-plan-v1', 'independent browser writing']]);
  const game = await gameHarness('?stage=lego', { storyPanels: true, storage: writing });
  assert.equal(game.run('state.livingRoomMission.complete'), true, 'Only earlier household work is credited by the menu start.');
  assert.ok(game.run('state.legoChapter'), 'The visible Clear the Lego menu must instantiate the full chapter.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(game.run('state.family.pa.arrived'), false);
  if (game.run("state.legoChapter.phase==='waiting'")) game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.phase'), 'try');
  const intro = readEveryPanel(game);
  assert.equal(intro.filter(panel => panel.taskId === 'lego' && panel.beat === 'intro').length, 0);
  assert.deepEqual(intro.filter(panel => panel.taskId === 'lego-try' && panel.beat === 'intro'),
    expectedIntros['lego-try'].map(panel => ({ ...panel, taskId: 'lego-try', beat: 'intro' })));
  assert.equal(intro.some(panel => ['living-room', 'rug', 'furniture'].includes(panel.taskId)), false,
    'Starting Lego does not replay a fictional living-room chapter.');
  assert.equal(game.run('state.legoChapter.events.some(event=>event.type==="complete")'), false,
    'Reading the menu-start panels grants no chapter completion.');
  game.run(`{
    const fartButton=document.querySelector('#test-fart-button');
    fartButton.dataset.dogAction='fart';actionButtons.push(fartButton);updateHud();
  }`);
  assert.equal(game.element('#test-fart-button').hidden, true, 'The Lego menu start also hides the unavailable F button.');
  assert.equal(game.element('#test-fart-button').disabled, true);
  const supply = game.run('state.girls.fartSupply');
  press(game, 'f'); game.advance(1, fps);
  assert.equal(game.run('state.player.action'), null);
  assert.equal(game.run('state.girls.gasClouds.length'), 0);
  assert.equal(game.run('state.girls.fartSupply'), supply);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 0);

  // Use the actual ordinary house and checked push. This clear approach is
  // covered by the shared approach/collision regression; it does not fabricate
  // contact, displacement, release evidence or chapter progression.
  game.run('clearMovementKeys();Object.assign(state.player,{x:150,y:1800,action:null,velocity:{x:0,y:0}})');
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  game.advance(1 / fps, fps);
  assert.ok(game.run('state.girls.playCirclePush'));
  game.until("state.legoChapter.phase==='find'", 10, fps);
  assert.equal(game.run('state.girls.lastPlayCircleRelease.finished'), true);
  assert.equal(game.run('state.girls.lastPlayCircleRelease.contacted'), true);
  assert.ok(game.run('state.girls.lastPlayCircleRelease.moved') > 0);
  assert.equal(game.run('state.story.active.taskId'), 'lego-find',
    'The same real push release immediately opens the kitchen-search panels.');
  const refusalState = game.json('state.legoChapter');
  game.advance(2, fps);
  assert.deepEqual(game.json('state.legoChapter'), refusalState, 'Reading the kitchen panel pauses gameplay.');
  const kitchenPanels = readEveryPanel(game);
  assert.deepEqual(kitchenPanels, expectedIntros['lego-find'].map(panel => ({
    ...panel, taskId: 'lego-find', beat: 'intro',
  })), 'The real refusal immediately plays the revised authored kitchen-search sequence.');
  assert.equal(game.run('state.legoChapter.phase'), 'find');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.match(game.run('currentStoryGuidance().title'), /kitchen.*hamper/);
  game.run("state.story.hintLevels['lego-find']=2");
  assert.equal(game.run('currentStoryGuidance().hint'), expectedFindHints[2],
    'The revised strongest search hint directs C in the kitchen.');

  clearHamperApproach(game); press(game, 'c');
  assert.equal(game.run('state.legoChapter.phase'), 'eat');
  const hamperPanels = readEveryPanel(game);
  assert.ok(hamperPanels.some(panel => panel.taskId === 'lego-find' && panel.beat === 'completion'));
  assert.equal(hamperPanels.some(panel => panel.taskId === 'lego-eat' && panel.beat === 'intro'), false,
    'The authored empty eating introduction adds no panel after real hamper discovery.');
  assert.equal(game.run('state.story.seen.includes("lego-eat:intro")'), true);
  assert.equal(game.run('state.legoChapter.phase'), 'eat', 'Acknowledging the empty introduction cannot eat the cheese.');
  assert.equal(game.run('state.legoChapter.progress'), 0, 'The challenge requires real eating input.');
  let eating = false;
  for (let frame = 0; frame < 40 * fps && game.run("state.legoChapter.phase==='eat'"); frame++) {
    const strain = game.run('state.legoChapter.strain');
    if (!eating && strain < .28) { game.key('e'); eating = true; }
    if (eating && strain > .6) { game.keyUp('e'); eating = false; }
    game.advance(1 / fps, fps);
  }
  game.keyUp('e');
  assert.equal(game.run('state.legoChapter.phase'), 'return');
  assert.equal(game.run('LEGO_STILTON_CONFIG.returnSeconds'), 10);
  assert.equal(game.run('state.legoChapter.returnRemaining'), 10, 'Eating starts the requested ten-second return countdown.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Eating completion alone cannot unlock F.');
  const returnPanelState = game.json('state.legoChapter');
  press(game, 'f'); game.advance(12, fps);
  assert.deepEqual(game.json('state.legoChapter'), returnPanelState,
    'Reading the return panel pauses the entire ten-second countdown and rejects F.');
  readEveryPanel(game);
  press(game, 'f'); game.advance(.2, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 0, 'F cannot trigger the automatic first fart.');
  assert.equal(game.run('state.girls.gasClouds.length'), 0);
  clearReadingApproach(game); game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.waiting'), true);
  const beforeExpiry = game.run('state.legoChapter.returnRemaining');
  game.advance(beforeExpiry - 1 / fps, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 0, 'The first fart waits through the penultimate countdown frame.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 1, 'The automatic fart fires on the ten-second deadline.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), true);
  game.run('updateHud()');
  assert.equal(game.element('#test-fart-button').hidden, false, 'The actual successful automatic fart releases the F button.');
  assert.equal(game.element('#test-fart-button').disabled, false);
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="reacting")'), true,
    'The automatic circular blast reaches girls on every side without aiming.');
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
  assert.equal(game.run('state.family.pa.arrived'), false);
  game.until("state.legoChapter.phase==='sweep'", 20, fps);
  readEveryPanel(game);

  // Subsequent ordinary F must match its circular fog as well. Return the
  // original girls to their real clear Lego seats to inspect this later action;
  // the mandatory first fart and real departure above are already complete.
  const seats = game.json('state.girls.config.girls.map(girl=>({id:girl.id,position:girl.spawn}))');
  game.run(`{
    for(const seat of ${JSON.stringify(seats)}){
      const girl=state.girls.girls.find(girl=>girl.id===seat.id);
      Object.assign(girl,seat.position,{mode:'playing',leftPlayArea:false,reactionRemaining:0,route:[],routeTarget:null});
    }
  }`);
  clearReadingApproach(game);
  game.run('state.player.facing={x:1,y:0}');
  press(game, 'f'); game.advance(.37, fps);
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="reacting")'), true,
    'Later F clears every girl in the circular fog regardless of facing.');
  assert.equal(game.run('state.legoChapter.automaticFarts'), 1, 'Manual F cannot create another first-fart event.');
  assert.equal(writing.get('kisses-story-plan-v1'), 'independent browser writing');

  press(game, 'r');
  assert.ok(game.run('state.legoChapter'));
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Restarting the Lego menu start restores the first-fart gate.');
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
}

// Inspect the timed emission boundary from an explicitly prepared return
// state. The complete menu-start route above earns this state through real
// gameplay; these focused fixtures put only part of the cast in the fog.
for (const fps of [30, 60, 120]) for (const nonLegoOnly of [false, true]) {
  const game = await gameHarness('?stage=lego');
  const fixture = game.json(`(()=>{
    const room=layers.architecture.floorZones.find(zone=>zone.id==='reading-room').rect;
    for(let y=room.y+12;y<=room.y+room.height-12;y+=10)
      for(let x=room.x+12;x<=room.x+room.width-12;x+=10){
        const point={x,y},affected=girlsInFartRange(state.girls,{
          origin:point,radius:LEGO_STILTON_CONFIG.fartRadius,solids});
        if(canStandAt(x,y,state.player.radius)&&affected.length===1)
          return{point,ids:affected.map(girl=>girl.id)};
      }
    throw new Error('Partial radial fixture needs one real visible girl inside the fog');
  })()`);
  const hitId = fixture.ids[0];
  game.run(`{
    clearMovementKeys();Object.assign(state.player,${JSON.stringify(fixture.point)},
      {action:null,velocity:{x:0,y:0},facing:{x:-1,y:0}});
    Object.assign(state.legoChapter,{phase:'return',currentSubtaskId:'lego-move',returnRemaining:${1 / fps}});
    if(${nonLegoOnly}){
      const girl=state.girls.girls.find(girl=>girl.id==='${hitId}');
      girl.leftPlayArea=true;girl.mode='mischief';
    }
  }`);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 1);
  assert.equal(game.run(`state.girls.girls.find(girl=>girl.id==='${hitId}').mode`), 'reacting',
    'The automatic fart affects everyone actually inside the fog, even if the whole group is not present.');
  assert.equal(game.run(`state.girls.girls.filter(girl=>girl.id!=='${hitId}').every(girl=>girl.mode==='playing')`), true,
    'Girls outside the fog remain where they are.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), !nonLegoOnly,
    'The unlock needs an actual Lego blocker hit; a nearby bystander alone cannot grant the chapter gate.');
  assert.equal(game.run('state.legoChapter.phase'), nonLegoOnly ? 'retry' : 'departing');
  assert.equal(game.run('state.householdSequence.parentsReady'), false);
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
}

console.log('Lego menu start PASS: revised authored panel/hint snapshot, real push/kitchen panels, C discovery, E eating, ten-second automatic radial first fart and story pause, locked F, partial-area targets and non-Lego bystanders, subsequent unaimed radial F, selected-stage restart and independent writing at 30/60/120 fps.');
