import assert from 'node:assert/strict';
import { gameHarness, addInspectionProp } from './lib/game-harness.mjs';
import { chooseStilton, steerStilton } from './lib/stilton-flight.mjs';
import { gasTouchesGirl } from '../src/girls-encounter.js';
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
    "Well, that was rude! You'll need to find another way to move the girls. Perhaps your digestive tract could assist? Hold C to sniff.")],
  'lego-eat': [housePanel('intro-1', 'The Stinky Stilton',
    "That's the stuff! Eat the Stinky Stilton, but try not to be sick - it has to get all the way to your stomach if it's going to work")],
};
const expectedFindHints = [
  'Perhaps your digestive tract could provide a solution?',
  'After the girls push Broichan away, hold C to reveal the blue scent to Grandpa’s hamper in the boot lobby.',
  'Hold C to reveal the blue scent. Follow it with WASD and keep holding C beside the hamper to find it.',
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

const press = (game, key, modifiers) => { game.key(key, modifiers); game.keyUp(key); };
const readingChairCats = `state.cats.cats.filter(cat=>activeCatFurnitureSpot(cat)?.furnitureId==='reading-chair')`;
const dusky = `state.cats.cats.find(cat=>cat.id==='reading-room-cat')`;

{
  const opening = await gameHarness('');
  assert.deepEqual(opening.json(`${readingChairCats}.map(cat=>cat.id)`), ['reading-room-cat'],
    'The ordinary opening has Dusky on the Reading Room chair ready for Lego.');

  const optedOut = await gameHarness('?stage=lego');
  optedOut.run(`placementStore.setCatFurniturePreferred('reading-chair',false);applyFurnitureLayout(placementStore.apply());`);
  assert.equal(optedOut.run(`${readingChairCats}.length`), 0, 'The actual applied chair preference still takes effect.');
  assert.equal(optedOut.run('state.legoChapter.phase'), 'try', 'An opted-out chair does not block the chapter.');

  const missed = await gameHarness('?stage=lego');
  missed.run(`Object.assign(state.player,activeLevel.qaSpawns.kitchen,{action:null,velocity:{x:0,y:0}});
    Object.assign(state.legoChapter,{phase:'return',returnRemaining:1/60});`);
  missed.advance(1 / 60);
  assert.equal(missed.run('state.legoChapter.phase'), 'retry');
  missed.advance(12);
  assert.deepEqual(missed.json(`${readingChairCats}.map(cat=>cat.id)`), ['reading-room-cat'],
    'A missed blast elsewhere leaves the chair cat in place for a successful retry.');
}

function readEveryPanel(game, fps) {
  const panels = [];
  if (game.run('state.story.queue.length')) game.until('state.story.active', 1.1, fps);
  for (let count = 0; game.run('Boolean(state.story.active)') && count < 30; count++) {
    panels.push(game.json('({...state.story.active.panels[state.story.active.index],taskId:state.story.active.taskId,beat:state.story.active.beat})'));
    game.run('advanceStory()');
  }
  assert.equal(game.run('Boolean(state.story.active)'), false, 'Every panel advances individually.');
  return panels;
}

function assertScentOrigin(game, message='The scent starts at Broichan’s current position.') {
  const route=game.json('visibleStiltonScent()');
  assert.ok(route.length>1,message);
  const player=game.json('({x:state.player.x,y:state.player.y})'),hamper=game.json('state.legoChapter.hamper');
  assert.ok(Math.hypot(route[0].x-player.x,route[0].y-player.y)<1e-8,message);
  assert.ok(Math.hypot(route.at(-1).x-hamper.x,route.at(-1).y-hamper.y)<1e-8,'The other end is the actual hamper.');
}

function waitForScent(game, fps) {
  assert.equal(game.run("heldKeys.has('c')"),false,'The cached path can be prepared without C input.');
  game.until('state.legoChapter.scentTrail.length>1', 3, fps);
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'The prepared path stays hidden until a real held-C sniff.');
}

function walkAlongScent(game, fps) {
  waitForScent(game, fps);
  const route = game.json('state.legoChapter.scentTrail');
  assert.equal(game.run(`state.legoChapter.scentTrail.every((point,index,route)=>{
    const from=index?route[index-1]:state.player,steps=Math.max(1,Math.ceil(Math.hypot(point.x-from.x,point.y-from.y)/8));
    for(let step=0;step<=steps;step++){
      const x=from.x+(point.x-from.x)*step/steps,y=from.y+(point.y-from.y)*step/steps;
      if(solids.some(solid=>circleTouchesSolid(x,y,state.player.radius,solid)))return false;
    }
    return true;
  })`), true, 'The visible scent follows a full-body-clear route around household geometry.');
  const endpoint = route.at(-1), hamper = game.json('state.legoChapter.hamper');
  assert.ok(Math.hypot(endpoint.x - hamper.x, endpoint.y - hamper.y) <= game.run('LEGO_STILTON_CONFIG.searchRadius'),
    'The scent leads to the actual hamper search area.');
  const position = '({x:state.player.x,y:state.player.y})';
  const start = game.json(position);
  game.key('c'); game.advance(.1, fps);
  assert.equal(game.run('playerVisualPose().kind'), 'sniff', 'Pressing C brings back Broichan’s air-sniff pose.');
  assert.ok(game.run('playerVisualPose().amount') > 0, 'The air-sniff pose visibly begins while he stands still.');
  game.advance(1.3, fps);
  assert.deepEqual(game.json(position), start, 'Holding C alone reveals the scent and leaves Broichan still.');
  assert.equal(game.run('playerVisualPose().kind'), 'idle', 'One C press plays a single sniff while the trail stays visible.');
  assertScentOrigin(game);
  game.run('state.player.impactRecovery=.1');
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'Recovery temporarily hides the scent.');
  game.advance(.2, fps);
  assert.deepEqual(game.json(position), start, 'Recovery does not start movement while C is still held.');
  assertScentOrigin(game);
  game.keyUp('c');
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'Releasing C hides the scent immediately.');
  game.advance(.3, fps);
  assert.deepEqual(game.json(position), start);
  press(game, 'c'); game.advance(.1, fps);
  assert.equal(game.run('playerVisualPose().kind'), 'sniff', 'A quick tap still gives Broichan time to sniff.');
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'A tap leaves the trail hidden after release.');

  // Use the checked scent waypoints as navigation cues. Only real WASD events
  // move the dog, and held C discovers the hamper when he gets near enough.
  const walkingSpeed = game.run('WALK_SPEED');
  let travelled = 0;
  game.key('c');
  for (const target of route.slice(1)) {
    if (game.run("state.legoChapter.phase === 'hamper'")) break;
    const from = game.json(position);
    const alongX = `{x:${target.x},y:state.player.y}`;
    const xFirst = game.run(`stiltonRouteAllowed(${alongX},state.player)
      && canPlayerTraverse(state.player,${alongX},state.player.radius)`);
    for (const axis of xFirst ? ['x', 'y'] : ['y', 'x']) {
      if (game.run("state.legoChapter.phase === 'hamper'")) break;
      const delta = target[axis] - from[axis];
      if (Math.abs(delta) < 1e-6) continue;
      const key = axis === 'x' ? (delta > 0 ? 'd' : 'a') : (delta > 0 ? 's' : 'w');
      game.key(key);
      for (let frame = 0; game.run("state.legoChapter.phase === 'find'"); frame++) {
        const before = game.json(position);
        const remaining = (target[axis] - before[axis]) * Math.sign(delta);
        if (remaining < 1e-6) break;
        assert.ok(frame < fps, `WASD should reach the next scent waypoint near (${target.x}, ${target.y}).`);
        const pace = game.run('nervousCatNearPlayer(state.cats,state.player)?.pace ?? 1');
        const dt = Math.min(1 / fps, remaining / (walkingSpeed * pace));
        game.advance(dt, fps);
        const after = game.json(position);
        const distance = Math.hypot(after.x - before.x, after.y - before.y);
        travelled += distance;
        assert.ok(distance <= walkingSpeed / fps + .001, 'Manual movement stays within ordinary walking speed.');
        if (distance > 1e-6) assert.ok(Math.abs(distance - walkingSpeed * pace * dt) < .001,
          'Holding C does not slow ordinary WASD input beyond the existing cat pace.');
        assert.equal(game.run('solids.some(solid=>circleTouchesSolid(state.player.x,state.player.y,state.player.radius,solid))'), false,
          'Every walking frame remains clear of furniture and walls.');
        if (game.run("state.legoChapter.phase === 'find'"))
          assertScentOrigin(game, 'The visible scent starts at Broichan as he walks.');
      }
      game.keyUp(key);
    }
  }
  game.keyUp('c');
  assert.ok(travelled>200,'The complete journey uses real movement.');
  assert.equal(game.run('state.legoChapter.phase'),'hamper','Walking there with WASD while holding C opens the actual hamper.');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),[],'Discovery clears the trail.');
}

function clearReadingApproach(game) {
  game.run(`{
    const circle=state.girls.playCircle,candidates=[];
    for(const radius of [75,90,105,120])for(let index=0;index<32;index++){
      const angle=index*Math.PI/16;
      candidates.push({x:circle.centre.x+Math.cos(angle)*radius,y:circle.centre.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&Math.hypot(p.x-circle.centre.x,p.y-circle.centre.y)>=circle.radius+state.player.radius
      &&state.girls.girls.some(g=>!g.leftPlayArea&&Math.hypot(p.x-g.x,p.y-g.y)<=LEGO_STILTON_CONFIG.waitDistance)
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
  assert.deepEqual(game.json(`${readingChairCats}.map(cat=>cat.id)`), ['reading-room-cat'],
    'One real cat is perched on the Reading Room chair as the Lego chapter starts.');
  const intro = readEveryPanel(game, fps);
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
  assert.equal(game.run('state.story.active'), null, 'The real push queues the search panel before it appears.');
  game.until('state.story.active', 1.1, fps);
  assert.equal(game.run('state.story.active.taskId'), 'lego-find',
    'The same real push release triggers the hamper-search panels.');
  const refusalState = game.json('state.legoChapter');
  game.advance(2, fps);
  assert.deepEqual(game.json('state.legoChapter'), refusalState, 'Reading the search panel pauses gameplay.');
  const searchPanels = readEveryPanel(game, fps);
  assert.deepEqual(searchPanels, expectedIntros['lego-find'].map(panel => ({
    ...panel, taskId: 'lego-find', beat: 'intro',
  })), 'The real refusal plays the revised authored hamper-search sequence.');
  assert.equal(game.run('state.legoChapter.phase'), 'find');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(game.run('currentStoryGuidance().title'), "Find Grandpa's Christmas hamper in the boot lobby. Hold C to reveal the blue scent.");
  game.run("state.story.hintLevels['lego-find']=2");
  assert.equal(game.run('currentStoryGuidance().hint'), expectedFindHints[2],
    'The search hint separates revealing the scent from steering.');
  // Give him a load whose storage marker is away from the route to the hamper.
  addInspectionProp(game.run, 'loose-hand-towel');
  const carried = game.run(`(()=>{
    const item=state.looseItems.find(item=>item.id==='loose-hand-towel');
    if(!item||!claimItem(state.player,item,'player'))throw new Error('The scent needs a real carried-item fixture');
    return item.id;
  })()`);

  waitForScent(game, fps);
  let checkedRibbon = game.json('state.legoChapter.scentTrail');
  game.key('c');
  assert.deepEqual(game.json('visibleStiltonScent()'),checkedRibbon,'Holding C reveals the prepared route from his present position.');
  game.key('w');game.advance(.15,fps);game.keyUp('w');
  assertScentOrigin(game,'Manual steering moves the scent origin with Broichan.');
  // Allow for the nearby cat changing sniff pace without re-entering the guarded circle.
  game.key('s');game.advance(.1,fps);game.keyUp('s');
  assertScentOrigin(game,'Sniff-walking keeps a route from the current position to the hamper.');
  checkedRibbon=game.json('state.legoChapter.scentTrail');
  game.keyUp('c');
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'C release hides the trail immediately.');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon);
  const checkedPath=game.json('state.legoChapter.scentPath');
  game.run(`{
    const originalActors=floorActors, point=state.legoChapter.scentTrail[1];
    floorActors=()=>[...originalActors(),{id:'scent-crossing-walker',x:point.x,y:point.y,radius:17}];
    updateStiltonScent(0);floorActors=originalActors;
  }`);
  assert.deepEqual(game.json('state.legoChapter.scentPath'),checkedPath,
    'A person crossing the scent cannot erase or reroute the smell. Real walkers keep their collision rules.');
  assert.ok(game.run('state.legoChapter.scentTrail.length')>1);
  game.key('c'); game.advance(.1,fps); game.keyUp('c');
  assert.ok(game.run('state.legoChapter.scentTrail.length')>1,'Releasing C retains the cached path for the next sniff.');
  const eventsBeforeRepeat=game.json('state.legoChapter.events');
  game.listeners.get('keydown')({key:'c',code:'KeyC',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  game.advance(.1, fps);
  assert.equal(game.run("heldKeys.has('c')"), false, 'An orphaned repeat cannot restore held sniff input.');
  assert.ok(game.run('state.legoChapter.scentTrail.length')>1,'The path remains cached without sniff input.');
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'Orphaned repeats cannot reveal the ribbon.');
  assert.equal(game.run('state.legoChapter.discovered'),false);
  assert.deepEqual(game.json('state.legoChapter.events'),eventsBeforeRepeat,'Repeated input grants no objective progress.');
  waitForScent(game, fps);
  checkedRibbon=game.json('state.legoChapter.scentTrail');
  game.key('c');
  game.run('state.player.jump={};updateStiltonScent(0)');
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'Airborne movement cannot reveal a sniff trail.');
  game.run('state.player.jump=null');game.keyUp('c');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon,'A protected jump does not discard the last safe scent route.');
  waitForScent(game, fps);
  game.key('c');
  assert.deepEqual(game.json('visibleStiltonScent()'),checkedRibbon);
  game.run('setControlsOpen(true)'); game.advance(.1, fps);
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'Controls clears held C and hides the trail without discarding its path.');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon,'Controls freezes the current route and its animation.');
  game.run('setControlsOpen(false)');
  waitForScent(game,fps);
  assert.equal(game.run("heldKeys.has('c')"),false,'Closing Controls cannot restore stale sniff input.');
  waitForScent(game, fps);
  game.key('c');
  game.run('document.hidden=true;onGameVisibilityChange()'); game.advance(.1, fps);
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'Hidden-tab pause releases the sniff.');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon,'Hidden-tab pause freezes the current scent route.');
  game.run('document.hidden=false;onGameVisibilityChange()');
  waitForScent(game, fps);
  game.key('c');game.run("replayCurrentStory('lego-find')");
  assert.deepEqual(game.json('visibleStiltonScent()'),[],'A story panel releases C and hides the trail.');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon,'Story reading freezes the current route and its animation.');
  readEveryPanel(game, fps);
  assert.equal(game.run('state.legoChapter.discovered'), false, 'Replaying the scent instruction cannot find the hamper.');
  waitForScent(game, fps);
  game.run('pauseForStory()');
  assert.deepEqual(game.json('state.legoChapter.scentTrail'),checkedRibbon,'The shared authoring/preview pause freezes the current route.');
  game.run('resumeFromStory()');
  // Explore elsewhere between sniffs: this must be a new route to the hamper,
  // not a connector leading back to the Reading Room's original scent marker.
  const originalPosition=game.json('({x:state.player.x,y:state.player.y})');
  game.run('Object.assign(state.player,activeLevel.qaSpawns.kitchen,{velocity:{x:0,y:0},action:null});updateStiltonScent(0)');
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true);
  game.until('state.legoChapter.scentGuide===null&&state.legoChapter.scentPath.length>1&&Math.hypot(state.legoChapter.scentPath[0].x-state.player.x,state.legoChapter.scentPath[0].y-state.player.y)<1e-8',4,fps);
  game.key('c');assertScentOrigin(game,'A fresh sniff in the kitchen starts there.');
  assert.equal(game.run('visibleStiltonScent().every(p=>p.x>1000)'),true,
    'The new kitchen route goes toward the nearby hamper without returning to the old Reading Room path.');
  game.keyUp('c');
  assert.equal(game.run('state.player.carryingId'),carried,'Exploring and rerouting preserve ownership.');
  game.run(`Object.assign(state.player,${JSON.stringify(originalPosition)});updateStiltonScent(0)`);
  game.until('state.legoChapter.scentGuide===null&&state.legoChapter.scentPath.length>1&&Math.hypot(state.legoChapter.scentPath[0].x-state.player.x,state.legoChapter.scentPath[0].y-state.player.y)<1e-8',4,fps);
  walkAlongScent(game, fps);
  assert.equal(game.run('state.player.carryingId'), carried, 'Following the scent and discovering the hamper preserve the carried item.');
  assert.equal(game.run(`state.looseItems.find(item=>item.id===${JSON.stringify(carried)}).ownerId`), 'player');
  assert.equal(game.run('state.girls.lucyCall'), null, 'Following the scent does not recruit Lucy to move a cat.');
  assert.equal(game.run('state.legoChapter.phase'), 'hamper');
  assert.equal(game.run('storyPanelsPending()'), false, 'Hamper discovery opens the food selection without presenting the eating introduction.');
  const hamperPosition = game.json('({x:state.player.x,y:state.player.y})');
  const hamperChoice = 'state.legoChapter.hamperChoice';
  press(game, 'e');
  assert.equal(game.run('state.legoChapter.phase'), 'hamper', 'An unexamined food cannot start the challenge.');
  const firstFood = game.run(`${hamperChoice}.selected`);
  press(game, 'c');
  assert.deepEqual(game.json(`${hamperChoice}.sniffed`), [firstFood],
    'Opening the hamper does not sniff every item for you.');
  press(game, 'e');
  assert.equal(game.run('state.legoChapter.phase'), 'hamper', 'A sniffed food other than Stilton cannot start the flight.');
  press(game, 'd'); press(game, 'c');
  press(game, 'a'); press(game, 's'); press(game, 'c');
  game.listeners.get('keydown')({key:'d',code:'KeyD',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  assert.equal(game.run(`${hamperChoice}.selected`), 2, 'An orphaned repeat cannot select another food.');
  chooseStilton(game);
  assert.deepEqual(game.json(`${hamperChoice}.sniffed`), [0, 1, 2, 3], 'All four foods have an independent sniff interaction.');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), hamperPosition,
    'The hamper controls only move its selection.');
  assert.equal(game.run('state.story.active'), null, 'The eating introduction waits after cheese selection.');
  assert.equal(game.run('state.story.delayRemaining'), 1);
  game.key('s');
  game.advance(1 - 1 / fps, fps);
  assert.equal(game.run('state.story.active'), null, 'The panel stays closed through the last lead-in frame.');
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.story.active.taskId'), 'lego-eat');
  game.advance(.25, fps); game.keyUp('s');
  assert.equal(game.run('state.legoChapter.progress'), 0, 'Steering cannot start a swallow during the lead-in or panel.');
  assert.equal(game.run('state.legoChapter.flight.started'), false, 'The pipe stays ready until a fresh steering press.');
  assert.deepEqual(readEveryPanel(game, fps), expectedIntros['lego-eat'].map(panel => ({
    ...panel, taskId: 'lego-eat', beat: 'intro',
  })), 'Selecting the Stilton plays only the authored Stilton intro.');
  assert.equal(game.run('state.story.seen.includes("lego-eat:intro")'), true);
  assert.equal(game.run('state.legoChapter.phase'), 'eat', 'Acknowledging the introduction cannot eat the cheese.');
  assert.equal(game.run('state.legoChapter.progress'), 0, 'The challenge requires real eating input.');
  const ready = game.json('state.legoChapter.flight');
  press(game, 'e'); game.advance(.2, fps);
  assert.deepEqual(game.json('state.legoChapter.flight'), ready, 'E cannot move a lump through the oesophagus.');
  steerStilton(game, fps, 1);
  assert.equal(game.run('state.legoChapter.progress'), 1 / 3,
    'Food fills the stomach only after the first successful traversal.');
  assert.equal(game.run('state.legoChapter.returnRemaining'), 0, 'The countdown waits until all lumps are kept down.');
  steerStilton(game, fps);
  assert.equal(game.run('state.legoChapter.phase'), 'return');
  assert.equal(game.run('LEGO_STILTON_CONFIG.returnSeconds'), 10);
  assert.equal(game.run('state.legoChapter.returnRemaining'), 10, 'Eating starts the requested ten-second return countdown.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Eating completion alone cannot unlock F.');
  assert.equal(game.run('state.story.active'), null, 'Eating completion queues the return panel before it appears.');
  const returnPanelState = game.json('state.legoChapter');
  press(game, 'f'); game.advance(12, fps);
  assert.equal(game.run('state.story.active.taskId'), 'lego-move');
  assert.deepEqual(game.json('state.legoChapter'), returnPanelState,
    'The story lead-in and reading pause preserve the entire ten-second countdown and reject F.');
  readEveryPanel(game, fps);
  press(game, 'f'); game.advance(.2, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 0, 'F cannot trigger the automatic first fart.');
  assert.equal(game.run('state.girls.gasClouds.length'), 0);
  clearReadingApproach(game); game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.waiting'), true);
  const beforeExpiry = game.run('state.legoChapter.returnRemaining');
  game.advance(beforeExpiry - 1 / fps, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 0, 'The first fart waits through the penultimate countdown frame.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.deepEqual(game.json(`${readingChairCats}.map(cat=>cat.id)`), ['reading-room-cat'],
    'The same cat stays on the chair through the search, cheese challenge and return.');
  const beforeFart = game.json(`(({x,y,fartReactionCount})=>({x,y,fartReactionCount}))(${dusky})`);
  game.run('globalThis.legoMeowCalls=[];stiltonAudio.meow=count=>legoMeowCalls.push(count)');
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.legoChapter.automaticFarts'), 1, 'The automatic fart fires on the ten-second deadline.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), true);
  game.run('updateHud()');
  assert.equal(game.element('#test-fart-button').hidden, false, 'The actual successful automatic fart releases the F button.');
  assert.equal(game.element('#test-fart-button').disabled, false);
  assert.equal(game.run('state.girls.girls.every(girl=>girl.mode==="reacting")'), true,
    'The automatic circular blast reaches girls on every side without aiming.');
  assert.equal(game.run(`${dusky}.fartReactionCount`), beforeFart.fartReactionCount + 1);
  assert.equal(game.run(`${dusky}.speech`), 'MIAOW!', 'The same blast startles the perched cat.');
  const meows = game.json('legoMeowCalls');
  assert.ok(meows.length === 1 && meows[0] >= 1, 'The timed blast plays the existing startled-cat sound.');
  game.until(`activeCatFurnitureSpot(${dusky})?.furnitureId!=='reading-chair'
    && Math.hypot(${dusky}.x-${beforeFart.x},${dusky}.y-${beforeFart.y})>20`, 2, fps);
  assert.equal(game.run(`${dusky}.fartReactionCount`), beforeFart.fartReactionCount + 1,
    'The cat runs away without retriggering the sound as the cloud expands.');
  assert.equal(game.run('legoMeowCalls.length'), 1);
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
  assert.equal(game.run('state.family.pa.arrived'), false);
  game.until("state.legoChapter.phase==='sweep'", 20, fps);
  readEveryPanel(game, fps);

  // Subsequent ordinary F returns to the original smaller directed plume. Return the
  // original girls to their real clear Lego seats to inspect this later action;
  // the mandatory first fart and real departure above are already complete.
  const seats = game.json('state.girls.config.girls.map(girl=>({id:girl.id,position:girl.spawn}))');
  game.run(`{
    for(const seat of ${JSON.stringify(seats)}){
      const girl=state.girls.girls.find(girl=>girl.id===seat.id);
      Object.assign(girl,seat.position,{mode:'playing',leftPlayArea:false,reactionRemaining:0,route:[],routeTarget:null});
    }
  }`);
  game.run(`{
    const elizabeth=state.girls.girls.find(girl=>girl.id==='elizabeth');
    const x=elizabeth.x-29,y=elizabeth.y-4,distance=Math.hypot(29,4);
    if(!canStandAt(x,y,state.player.radius))throw new Error('The directed toot needs clear floor beside Elizabeth');
    clearMovementKeys();
    Object.assign(state.player,{x,y,action:null,velocity:{x:0,y:0},facing:{x:-29/distance,y:-4/distance}});
  }`);
  const megaCloudsBefore=game.run('state.legoChapter.fog.length');
  press(game, 'f'); game.advance(.37, fps);
  assert.equal(game.run('Boolean(state.girls.gasClouds.at(-1).radial)'), false);
  const cloud=game.json('state.girls.gasClouds.at(-1)'), solids=game.json('solids');
  const expectedTargets=game.json('state.girls.girls').filter(girl=>gasTouchesGirl(cloud.origin,cloud.direction,girl,solids)).map(girl=>girl.id).sort();
  assert.ok(expectedTargets.length>0&&expectedTargets.length<3, 'A later directed toot reaches part of this group.');
  assert.deepEqual(game.json('state.girls.girls.filter(girl=>girl.mode==="reacting").map(girl=>girl.id).sort()'),expectedTargets);
  assert.ok(game.run('state.legoChapter.fog.length')<=megaCloudsBefore, 'Later F cannot add circular mega-fart fog.');
  assert.equal(game.run('state.legoChapter.automaticFarts'), 1, 'Manual F cannot create another first-fart event.');
  assert.equal(writing.get('kisses-story-plan-v1'), 'independent browser writing');

  press(game, 'r', { shiftKey: true });
  assert.ok(game.run('state.legoChapter'));
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Restarting the Lego menu start restores the first-fart gate.');
  assert.deepEqual(game.json(`${readingChairCats}.map(cat=>cat.id)`), ['reading-room-cat'],
    'Restart restores the chapter’s perched cat.');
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

console.log('Lego menu start PASS: authored panels and hints, real shove, stationary held-C scent with immediate hiding, checked WASD travel, actual hamper and food sniffing, steerable Stilton flight, ten-second automatic radial first fart and story pause, locked F, partial-area targets and non-Lego bystanders, subsequent smaller directed F, selected-stage restart and independent writing at 30/60/120 fps.');
