import assert from 'node:assert/strict';
import { gameHarness, addInspectionProp } from './lib/game-harness.mjs';
import { chooseStilton, steerStilton } from './lib/stilton-flight.mjs';
import { STILTON_FLIGHT, advanceStiltonFlight, createStiltonFlight, stiltonTubeAt } from '../src/stilton-challenge.js';

const chapter = 'state.legoChapter';
const snapshot = `({chapter:state.legoChapter,player:state.player,girls:state.girls,
  items:state.looseItems,family:state.family})`;
const press = (game, key, modifiers) => { game.key(key, modifiers); game.keyUp(key); };
const dismiss = game => game.run('skipStory()');

// A line that fits through the wide gullet strikes the muscle at each ring.
for (const [index, distance] of STILTON_FLIGHT.gates.entries()) {
  const throat = stiltonTubeAt(distance);
  const entrance = stiltonTubeAt(distance - STILTON_FLIGHT.gateRadius);
  assert.ok(entrance.halfWidth - throat.halfWidth > STILTON_FLIGHT.chipRadius);
  const flight = createStiltonFlight(index);
  Object.assign(flight, { distance, started: true, y: throat.centre + throat.halfWidth });
  let contacts = 0;
  advanceStiltonFlight(flight, 1 / 120, 0, () => contacts++);
  assert.equal(contacts, 1, `Ring ${index + 1} collides with the edge of the wedge.`);
}

async function ordinaryGame(fps, { panels = false, drawing } = {}) {
  const storage = new Map([
    ['kisses-story-plan-v1', '{"writing":"independent authored plan"}'],
    ['kisses-story-v1', '{"writing":"independent story copy"}'],
  ]);
  const game = await gameHarness('', { storyPanels: panels, storage, drawing });
  game.until("state.status==='playing'", 30, fps);
  dismiss(game);
  game.run('setLornaEnabled(false)');
  return { game, storage };
}

// The living-room suite verifies carrying, recruitment and physical repairs.
// Complete its explicit prerequisites here, retaining the ordinary chapter,
// shared cast, house, pressure rules and real girls' walk to the Reading Room.
function finishPreviousChapter(game) {
  game.run(`Object.assign(state.player,activeLevel.qaSpawns.kitchen,
      {action:null,velocity:{x:0,y:0}});
    for(const id of state.livingRoomMission.itemIds){
      const item=state.looseItems.find(item=>item.id===id);
      if(item.ownerId)throw new Error('Previous-work fixture cannot steal ownership');
      item.state='stored';item.ownerId=null;
    }
    for(const job of state.furnitureRestoration.jobs)job.restored=true;
    updateMission(0);`);
  dismiss(game);
}

function waitForLego(game, fps) {
  for (let frame = 0; frame < 120 * fps; frame++) {
    if (game.run('state.story.active')) dismiss(game);
    if (game.run("state.status==='playing' && state.girls.legoStage==='out' && state.legoChapter.phase==='try'")) return;
    game.advance(1 / fps, fps);
  }
  assert.fail('The ordinary cast must physically gather and tip the Lego.');
}

function approachHamper(game) {
  game.run(`{
    const hamper=state.legoChapter.hamper;
    const candidates=[];
    for(const radius of [32,40,24,48])for(let index=0;index<32;index++){
      const angle=index*Math.PI/16;
      candidates.push({x:hamper.x+Math.cos(angle)*radius,y:hamper.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&!isSightBlocked(p,hamper,solids));
    if(!point)throw new Error('The hamper must have an actual clear sniffing approach');
    clearMovementKeys();Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
  }`);
}

function startEating(game) {
  approachHamper(game); press(game, 'c'); dismiss(game);
  chooseStilton(game); dismiss(game);
}

function cleanSpill(game, fps, checkPause = false) {
  assert.equal(game.run(`${chapter}.phase`), 'cleanup');
  assert.equal(game.run(`${chapter}.scentTrail.length`), 0, 'A failed attempt cannot offer a new helping before cleanup.');
  assert.ok(game.run(`${chapter}.spill.lickRemaining`) > 0);
  assert.equal(game.run(`${chapter}.spill.retchRemaining`) > 0, true, 'The retch happens before licking can begin.');
  assert.equal(game.run(`hasFloorAt(${chapter}.spill.x,${chapter}.spill.y,6) && !hitsSolid(${chapter}.spill.x,${chapter}.spill.y,6)`), true,
    'The puddle appears on reachable floor by the failed eating attempt.');
  const spill = game.json(`${chapter}.spill`);
  const position = game.json('({x:state.player.x,y:state.player.y})');
  game.key('s', { repeat: true });
  game.advance(.8, fps);
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), position,
    'Holding the steering key through a crash cannot walk Broichan away from the puddle.');
  game.keyUp('s');
  assert.equal(game.run(`${chapter}.spill.lickRemaining`), spill.lickRemaining, 'Waiting cannot remove the puddle.');
  if (checkPause) {
    const nearby = game.json('({x:state.player.x,y:state.player.y})');
    game.run(`Object.assign(state.player,activeLevel.qaSpawns.kitchen)`);
    game.key('c'); game.advance(.3, fps); game.keyUp('c');
    assert.equal(game.run(`${chapter}.spill.lickRemaining`), spill.lickRemaining, 'Remote C cannot clean a floor puddle.');
    game.run(`Object.assign(state.player,${JSON.stringify(nearby)})`);
  }
  game.key('c'); game.advance(.5, fps);
  assert.ok(game.run(`${chapter}.spill.lickRemaining`) < spill.lickRemaining, 'Holding C by the puddle consumes active time licking it up.');
  if (checkPause) {
    game.run('setControlsOpen(true)');
    const paused = game.json(`${chapter}.spill`);
    game.advance(4, fps);
    game.run('setControlsOpen(false)');
    game.advance(.5, fps);
    assert.deepEqual(game.json(`${chapter}.spill`), paused, 'Paused licking stops and requires a fresh held C on resume.');
    game.key('c');
  }
  game.until(`${chapter}.phase==='eat'`, 4, fps);
  assert.equal(game.run(`${chapter}.spill`), null, 'Completing the timed lick removes the puddle.');
  assert.equal(game.run("heldKeys.has('c')"), false, 'Cleanup consumes the held lick input.');
  game.keyUp('c');
}

function eatSuccessfully(game, fps) {
  assert.equal(game.run(`${chapter}.phase`), 'eat');
  const start = game.run(`${chapter}.flight.gatesPassed`);
  for (let ring = start + 1; ring <= 3; ring++) {
    assert.equal(steerStilton(game, fps, ring), 0, 'Following the bends can clear the sphincter without a hit.');
    assert.equal(game.run(`${chapter}.progress`), 0, 'Clearing a ring does not put cheese into the stomach.');
  }
  const flight = `${chapter}.flight`;
  assert.equal(steerStilton(game, fps, 'stomach'), 0, 'Steering the last bend reaches the stomach inlet.');
  assert.ok(game.run(`${flight}.stomachTime !== null && ${flight}.stomachTime < 1 / ${fps} + 1e-8`),
    'Passing the outlet starts the visible drop.');
  game.advance(STILTON_FLIGHT.fallSeconds - 2 / fps, fps);
  assert.equal(game.run(`${chapter}.progress`), 0, 'The acid stays quiet during the fall.');
  game.until(`${chapter}.progress === 1`, 3 / fps, fps);
  assert.ok(game.run(`${flight}.stomachTime >= ${STILTON_FLIGHT.fallSeconds}`), 'Contact starts the boil.');
  game.advance(STILTON_FLIGHT.boilSeconds - 2 / fps, fps);
  assert.equal(game.run(`${chapter}.phase`), 'eat', 'The game stays inside the stomach while the acid boils.');
  assert.equal(game.run(`${chapter}.returnRemaining`), 0);
  game.until(`${chapter}.phase === 'return'`, 3 / fps, fps);
  assert.equal(game.run('LEGO_STILTON_CONFIG.returnSeconds'), 10);
  assert.equal(game.run(`${chapter}.returnRemaining`), 10, 'Each successful eating attempt starts a fresh ten-second countdown.');
  dismiss(game);
}

function returnToGirls(game, { outside = false } = {}) {
  game.run(`{
    const circle=state.girls.playCircle,candidates=[];
    const edge=circle.radius+state.player.radius;
    const radii=${outside}?[edge+2,edge+8,edge+14]:[0,30,45,60,75,90,105,120];
    for(const radius of radii)for(let index=0;index<32;index++){
      const angle=index*Math.PI/16;
      candidates.push({x:circle.centre.x+Math.cos(angle)*radius,y:circle.centre.y+Math.sin(angle)*radius});
    }
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&(!${outside}||(Math.hypot(p.x-circle.centre.x,p.y-circle.centre.y)>=circle.radius+state.player.radius
        &&state.girls.girls.some(g=>!g.leftPlayArea&&Math.hypot(p.x-g.x,p.y-g.y)<=LEGO_STILTON_CONFIG.waitDistance)))
      &&state.girls.girls.every(g=>g.leftPlayArea||!isSightBlocked(p,g,solids)));
    if(!point)throw new Error('The ordinary Reading Room must have a reachable fart position');
    clearMovementKeys();Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
  }`);
}

function sweepEveryBlock(game, fps) {
  const ids = game.json('state.girls.lego.map(block=>block.id)');
  // Put each block within the body of the wagging tail. Grazing its tip can
  // make the fixture's collection time depend on the phase of the wag.
  const tailDistance = 22;
  for (const id of ids) {
    if (game.run(`state.girls.lego.find(block=>block.id==='${id}').tidy`)) continue;
    game.run(`{
      const block=state.girls.lego.find(block=>block.id==='${id}'),tub=state.girls.tub.position;
      const d=Math.hypot(tub.x-block.x,tub.y-block.y),direction={x:(tub.x-block.x)/d,y:(tub.y-block.y)/d};
      globalThis.tailApproach={x:block.x-direction.x*${tailDistance},y:block.y-direction.y*${tailDistance},facing:direction};
    }`);
    // Returning girls can cross the next contact point. Wait for the actual
    // body to clear (using the normal F cuddle escape if needed) before placing
    // this fixture's player; never create an overlap by teleporting onto her.
    for(let frame=0;frame<fps*8&&!game.run('canStandAt(tailApproach.x,tailApproach.y,state.player.radius)');frame++){
      if(game.run('Boolean(state.girls.cuddledBy)'))press(game,'f');
      game.advance(1/fps,fps);
    }
    assert.equal(game.run('canStandAt(tailApproach.x,tailApproach.y,state.player.radius)'),true,
      `${id} must have a body-clear tail contact point before positioning.`);
    game.run('clearMovementKeys();Object.assign(state.player,tailApproach,{velocity:{x:0,y:0},action:null})');
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true,
      `${id} needs a real tail approach: ` + game.run('JSON.stringify({player:state.player,girls:state.girls.girls.map(g=>({id:g.id,x:g.x,y:g.y,mode:g.mode})),solids:solids.filter(s=>circleTouchesSolid(state.player.x,state.player.y,state.player.radius,s))})'));
    game.key('t');
    for (let frame = 0; frame < 20 * fps && !game.run(`state.girls.lego.find(block=>block.id==='${id}').tidy`); frame++) {
      if (game.run('Boolean(state.girls.cuddledBy)')) {
        game.keyUp('t'); press(game, 'f');
        game.until('!state.girls.cuddledBy', 4, fps); game.key('t');
      }
      if (game.run('state.player.action?.kind!=="sweep"')) game.key('t');
      game.run(`{
        const block=state.girls.lego.find(block=>block.id==='${id}'),tub=state.girls.tub.position;
        const length=Math.hypot(tub.x-block.x,tub.y-block.y);
        const target={x:block.x-(tub.x-block.x)/length*${tailDistance},y:block.y-(tub.y-block.y)/length*${tailDistance}};
        const dx=target.x-state.player.x,dy=target.y-state.player.y,d=Math.hypot(dx,dy);
        const amount=Math.min(d,WALK_SPEED/${fps});
        if(d>0)movePlayer(dx/d*amount,dy/d*amount);
        state.player.velocity={x:0,y:0};
      }`);
      game.advance(1 / fps, fps);
      assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
      assert.equal(game.run('state.girls.lego.every(block=>block.tidy||!solids.some(s=>circleTouchesSolid(block.x,block.y,block.radius,s)))'), true);
    }
    game.keyUp('t');
    assert.equal(game.run(`state.girls.lego.find(block=>block.id==='${id}').tidy`), true,
      `${id} requires actual drawn-tail contact and clear movement into its tub: `
      +game.run(`JSON.stringify({player:state.player,block:state.girls.lego.find(block=>block.id==='${id}'),tub:state.girls.tub,girls:state.girls.girls.map(g=>({id:g.id,x:g.x,y:g.y,mode:g.mode})),phase:state.legoChapter.phase})`));
  }
  assert.deepEqual(game.json('state.girls.lego.map(block=>block.id)'), ids);
}

for (const fps of [30, 60, 120]) {
  const { game, storage } = await ordinaryGame(fps);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  approachHamper(game); game.key('c'); game.advance(.2, fps); game.keyUp('c');
  assert.equal(game.run(`${chapter}.phase`), 'waiting', 'Early lobby exploration cannot start the chapter.');
  assert.deepEqual(game.json(`${chapter}.scentTrail`), [], 'Holding C early cannot expose the gated scent or start eating.');
  assert.equal(game.run(`${chapter}.discovered`), false);
  const stored = game.json('state.looseItems.filter(item=>item.state==="stored").map(item=>item.id)');
  finishPreviousChapter(game);
  assert.equal(game.run('state.girls.legoStage'), 'packed', 'The girls wait for the pan before spilling the Lego.');
  waitForLego(game, fps);
  assert.equal(game.run(`${chapter}.phase`), 'try');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Tipping Lego cannot unlock F.');
  assert.equal(game.run('state.family.pa.arrived'), false);
  addInspectionProp(game.run, 'loose-hand-towel');
  game.run(`{
    const towel=state.looseItems.find(item=>item.id==='loose-hand-towel');
    if(!claimItem(state.player,towel,'player'))throw new Error('A real household carried prop is required');
  }`);
  returnToGirls(game);
  game.key('t');
  game.until('Boolean(state.girls.playCirclePush)', 3, fps);
  game.keyUp('t');
  game.until(`${chapter}.phase==='find'`, 10, fps);
  assert.ok(game.run('state.girls.playCirclePushFinishedCount') > 0);
  assert.equal(game.run('state.girls.lastPlayCircleRelease.finished'), true,
    'Actual paired push and release introduce the search.');
  assert.equal(game.run('state.player.carryingId'), 'loose-hand-towel');
  assert.equal(game.run("state.looseItems.find(item=>item.id==='loose-hand-towel').ownerId"), 'player');
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
  const household = game.json('state.livingRoomMission.itemIds.map(id=>[id,state.looseItems.find(item=>item.id===id).state])');
  startEating(game);
  assert.equal(game.run(`${chapter}.phase`), 'eat');
  const eatingPosition = game.json('({x:state.player.x,y:state.player.y})');
  for (const key of ['q', 'b', 't', 'f']) press(game, key);
  press(game, 'ArrowDown'); game.advance(.1, fps);
  assert.equal(game.run(`${chapter}.flight.distance`), 0, 'Steering alone leaves the wedge ready to launch.');
  press(game, ' ');
  assert.equal(game.run('state.player.jump'), null, 'Space launches the cheese during the challenge.');
  game.key('ArrowDown'); game.advance(.1, fps);
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), eatingPosition);
  assert.equal(game.run('state.player.carryingId'), 'loose-hand-towel', 'Starting/eating cheese never discards an existing mouth item.');
  assert.ok(game.run(`${chapter}.flight.distance`) > 0 && game.run(`${chapter}.flight.y`) > 0,
    'A held down arrow moves the cheese down while it flies forwards.');
  game.run('setControlsOpen(true)');
  const controlsPause = game.json(snapshot); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), controlsPause, 'Controls pauses the flight and the whole household.');
  game.run('setControlsOpen(false)');
  assert.equal(game.run('heldKeys.size'), 0, 'Closing Controls cannot resume stale held steering.');
  game.advance(.2, fps);
  assert.ok(game.run(`${chapter}.flight.distance`) > controlsPause.chapter.flight.distance,
    'The running flight resumes forward travel when Controls closes.');
  game.run('document.hidden=true');
  const hiddenPause = game.json(snapshot); press(game, 'ArrowUp'); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), hiddenPause, 'Hidden tabs freeze all chapter timers and reject challenge input.');
  game.run('document.hidden=false;storyUI={paused:true,editing:true,render(){}}');
  const writingPause = game.json(snapshot); press(game, 'ArrowUp'); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), writingPause, 'Writing pauses the challenge and preserves editor-owned input.');
  game.run('storyUI=null;resumeFromStory()');
  game.listeners.get('keydown')({key:'ArrowDown',code:'ArrowDown',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  assert.equal(game.run('heldKeys.size'), 0, 'An OS repeat cannot restore held steering.');

  game.key('s');
  game.until(`${chapter}.flight?.wallHits===1`, 3, fps); game.keyUp('s');
  assert.ok(game.run(`${chapter}.flight.hitFlash`) > 0, 'A genuine collision produces hit feedback.');
  steerStilton(game, fps, 1);
  assert.equal(game.run(`${chapter}.progress`), 0);
  assert.equal(game.run(`${chapter}.flight.started`), true, 'The first ring keeps the same wedge in flight.');
  assert.equal(game.run(`${chapter}.flight.wallHits`), 0, 'Clearing a ring restores the allowance of wall hits.');
  game.key('s');
  game.until(`${chapter}.flight?.wallHits===2`, 3, fps);
  game.until(`${chapter}.phase==='cleanup'`, 6, fps); game.keyUp('s');
  assert.equal(game.run(`${chapter}.lastResult`), 'eating-wall-hits', 'Steering into the wall repeatedly makes Broichan retch.');
  assert.equal(game.run(`${chapter}.flight`), null, 'Vomiting ends the failed traversal.');
  assert.equal(game.run(`${chapter}.spill.gatesPassed`), 1, 'Failure remembers the last cleared ring.');
  press(game, ' ');
  assert.equal(game.run(`${chapter}.phase`), 'cleanup', 'Space cannot restart the level before licking up the puddle.');
  cleanSpill(game, fps, true);
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'Retrying this level needs no return to the hamper.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(game.run("state.looseItems.find(item=>item.id==='loose-hand-towel').ownerId"), 'player');
  assert.deepEqual(game.json('state.livingRoomMission.itemIds.map(id=>[id,state.looseItems.find(item=>item.id===id).state])'), household);
  const freshFlight = game.json(`${chapter}.flight`);
  assert.deepEqual(freshFlight, createStiltonFlight(1), 'Licking up the wedge returns it to the ring checkpoint.');
  assert.ok(freshFlight.distance > STILTON_FLIGHT.gates[0] && freshFlight.distance < STILTON_FLIGHT.gates[1]);
  assert.equal(freshFlight.wallHits, 0);
  assert.equal(game.run(`${chapter}.progress`), 0);
  game.advance(2, fps);
  assert.deepEqual(game.json(`${chapter}.flight`), freshFlight, 'Waiting to launch spends no time on the ready screen.');
  eatSuccessfully(game, fps);
  const lateOrigin = game.json('({x:state.player.x,y:state.player.y})');
  game.advance(10 - 1 / fps, fps);
  assert.equal(game.run(`${chapter}.automaticFarts`), 0, 'A missed return still waits for the full ten-second deadline.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  press(game, 'f');
  assert.equal(game.run(`${chapter}.automaticFarts`), 0, 'F cannot spend the final countdown frame.');
  game.advance(1 / fps, fps);
  assert.equal(game.run(`${chapter}.automaticFarts`), 1, 'The missed automatic fart fires exactly when ten active seconds expire.');
  assert.equal(game.run(`${chapter}.phase`), 'retry', 'A late return has a local retry instead of a restart.');
  assert.equal(game.run(`${chapter}.lastResult`), 'missed-return');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'A missed lobby fart does not unlock F.');
  assert.equal(game.run('state.girls.girls.every(girl=>!girl.leftPlayArea)'), true);
  const lateFog = game.json(`${chapter}.fog.at(-1)`);
  assert.deepEqual({ x: lateFog.x, y: lateFog.y }, lateOrigin, 'The missed automatic fart occurs at the player, never at a scripted location.');
  assert.deepEqual(game.json('state.livingRoomMission.itemIds.map(id=>[id,state.looseItems.find(item=>item.id===id).state])'), household);
  startEating(game);
  assert.equal(game.run(`${chapter}.progress`), 0, 'A missed return requires a new helping of Stilton.');
  eatSuccessfully(game, fps);
  const firstTimer = game.run(`${chapter}.returnRemaining`);
  press(game, 'f'); game.advance(.2, fps);
  assert.equal(game.run(`${chapter}.automaticFarts`), 1, 'F must not bypass the first successful timed fart, including retries.');
  assert.ok(Math.abs(game.run(`${chapter}.returnRemaining`) - (firstTimer - .2)) < 1e-8,
    'F leaves the ten-second countdown running at its normal rate.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  // Being inside the blast radius is not being beside the girls. Keep the
  // return playable across the clear floor, then stop only at their bodies.
  const approachGame = await gameHarness('?stage=lego');
  approachGame.run("skipStory();state.legoChapter.phase='return';state.legoChapter.returnRemaining=10");
  approachGame.run(`{
    const candidates=[1770,1780,1790].flatMap(y=>[380,370,360,350,345,340].map(x=>({x,y})));
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius)
      &&state.girls.girls.every(g=>g.leftPlayArea||(
        Math.hypot(p.x-g.x,p.y-g.y)<LEGO_STILTON_CONFIG.fartRadius
        &&!isSightBlocked(p,g,solids)))
      &&state.girls.girls.every(g=>g.leftPlayArea||Math.hypot(p.x-g.x,p.y-g.y)>100));
    if(!point)throw new Error('The Reading Room needs a clear far-but-in-range return approach');
    clearMovementKeys();Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
  }`);
  approachGame.advance(1 / fps, fps);
  assert.equal(approachGame.run(`${chapter}.waiting`), false,
    'Entering the Reading Room within the whole group blast radius must not stop Broichan at its far end.');
  const farReturn = approachGame.json('({x:state.player.x,y:state.player.y})');
  const approachTimer = approachGame.run(`${chapter}.returnRemaining`);
  assert.equal(approachGame.run(`(() => {
    const shelf=solids.find(solid=>solid.id==='library-north-shelving');
    const lowerEdge=shelf.y+shelf.height+state.player.radius;
    for (let frame=0; frame<${2.2 * fps} && !${chapter}.waiting; frame++) {
      update(${1 / fps});
      if (state.player.y<lowerEdge-1e-8) return false;
    }
    return ${chapter}.waiting;
  })()`), true, 'The east approach jumps into the group while staying on the Lego side of the shelving.');
  assert.ok(approachGame.run('state.player.x') < farReturn.x - 20,
    'Broichan approaches the girls automatically when he reaches their room.');
  assert.ok(approachGame.run('Math.min(...state.girls.girls.filter(g=>!g.leftPlayArea).map(g=>Math.hypot(state.player.x-g.x,state.player.y-g.y)))')
    <= approachGame.run('LEGO_STILTON_CONFIG.waitDistance'), 'Waiting starts among the girls.');
  assert.ok(approachGame.run(`${chapter}.returnRemaining`) < approachTimer, 'The approach spends the same ten-second deadline.');
  const besideGirls = approachGame.json('({x:state.player.x,y:state.player.y})');
  approachGame.key('a'); approachGame.advance(.1, fps); approachGame.keyUp('a');
  assert.deepEqual(approachGame.json('({x:state.player.x,y:state.player.y})'), besideGirls,
    'Once beside the girls Broichan stays and wags even if movement remains held.');
  approachGame.run(`state.legoChapter.waiting=false;state.legoChapter.returnRemaining=.15;
    Object.assign(state.player,${JSON.stringify(farReturn)},{velocity:{x:0,y:0}})`);
  approachGame.advance(.15, fps);
  assert.equal(approachGame.run(`${chapter}.automaticFarts`), 1,
    'The timed fart still fires if the final approach runs out of time.');
  const shortFart = approachGame.json(`({x:${chapter}.fog.at(-1).x,y:${chapter}.fog.at(-1).y})`);
  assert.ok(Math.hypot(shortFart.x - farReturn.x, shortFart.y - farReturn.y) <= 215 * .15 + 1e-8,
    'Expiry uses the actual approach position without a late dash or teleport.');

  const northEntry = await gameHarness('?stage=lego&story=off');
  northEntry.run(`Object.assign(state.player,{x:398.5,y:1566});
    Object.assign(state.legoChapter,{phase:'return',returnRemaining:7,progress:1})`);
  assert.equal(northEntry.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  northEntry.until(`${chapter}.waiting`, 3, fps);
  assert.ok(northEntry.run(`(() => {
    const stairs=solids.find(solid=>solid.id==='stairs');
    return state.player.y>stairs.y+stairs.height && stiltonReturnGirls().some(girl=>
      Math.hypot(state.player.x-girl.x,state.player.y-girl.y)<=LEGO_STILTON_CONFIG.waitDistance);
  })()`), 'From the actual north approach the dog passes the stairs before waiting beside the girls.');
  const northRemaining = northEntry.run(`${chapter}.returnRemaining`);
  assert.ok(northRemaining > 4,
    'A reachable target beyond the shelving must not use up the countdown searching within the room rectangle.');
  const northOrigin = northEntry.json('({x:state.player.x,y:state.player.y})');
  northEntry.advance(northRemaining - 1 / fps, fps);
  assert.equal(northEntry.run(`${chapter}.automaticFarts`), 0, 'The approach does not hurry the deadline.');
  northEntry.advance(1 / fps, fps);
  assert.equal(northEntry.run(`${chapter}.automaticFarts`), 1);
  assert.deepEqual(northEntry.json(`({x:${chapter}.fog.at(-1).x,y:${chapter}.fog.at(-1).y})`), northOrigin,
    'After taking the north approach, the automatic fart starts beside the Lego at his actual waiting position.');
  assert.equal(northEntry.run('state.girls.girls.every(girl=>girl.mode==="reacting")'),true);

  returnToGirls(game,{outside:true});
  game.run(`globalThis.panting=false; globalThis.pantedAtFart=null;
    stiltonAudio.setPanting=playing=>{panting=playing};
    stiltonAudio.fart=()=>{pantedAtFart=panting}`);
  game.until('state.player.jump?.stiltonReturn && state.player.elevation>10', 2, fps);
  assert.equal(game.run(`${chapter}.waiting || panting`), false, 'Panting starts on landing.');
  game.until(`${chapter}.waiting`, 1, fps);
  assert.equal(game.run('panting'), true);
  assert.equal(game.run(`(() => {
    const {centre,radius}=state.girls.playCircle;
    const player=state.player;
    const girls=stiltonReturnGirls();
    const middle={x:girls.reduce((sum,girl)=>sum+girl.x,0)/girls.length,
      y:girls.reduce((sum,girl)=>sum+girl.y,0)/girls.length};
    return Math.hypot(player.x-middle.x,player.y-middle.y)<20
      &&Math.hypot(player.x-centre.x,player.y-centre.y)+player.radius<=radius
      &&canStandAt(player.x,player.y,player.radius)&&!state.girls.playCirclePush;
  })()`), true, 'Broichan lands on clear floor in the middle of the girls.');
  assert.equal(game.run(`${chapter}.waiting`), true, 'Early arrival waits for the same automatic deadline: '
    + game.run('JSON.stringify({player:state.player,girls:state.girls.girls,chapter:state.legoChapter,reachable:girlsInFartRange(state.girls,{origin:state.player,radius:LEGO_STILTON_CONFIG.fartRadius,solids}).map(g=>g.id),blockers:girlsBlockingLegoSweep(state.girls)})'));
  assert.equal(game.run('playerVisualPose().kind'),'anticipate','Early waiting uses an eager standing pose, not seated idle.');
  game.advance(.2,fps);
  assert.equal(game.run('state.player.locomotion.state'),'stand');
  assert.ok(game.run('state.player.locomotion.sit')<.01,'His haunches stay up while waiting.');
  const wag=game.run('playerVisualPose().wag');game.advance(.1,fps);
  assert.notEqual(game.run('playerVisualPose().wag'),wag,'The eager raised tail keeps wagging.');
  const origin = game.json('({x:state.player.x,y:state.player.y})');
  const timer = game.run(`${chapter}.returnRemaining`);
  game.run('setControlsOpen(true)');
  const returnPause = game.json(snapshot); press(game, 'f'); game.advance(12, fps);
  assert.deepEqual(game.json(snapshot), returnPause, 'The return countdown and early waiting pose pause with Controls.');
  game.run('setControlsOpen(false)');
  game.run('document.hidden=true;onGameVisibilityChange()');
  const hiddenReturnPause = game.json(snapshot); press(game, 'f'); game.advance(12, fps);
  assert.deepEqual(game.json(snapshot), hiddenReturnPause, 'Hidden tabs pause the ten-second return countdown and reject F.');
  game.run('document.hidden=false;onGameVisibilityChange();storyUI={paused:true,editing:true,render(){}}');
  const editedReturnPause = game.json(snapshot); press(game, 'f'); game.advance(12, fps);
  assert.deepEqual(game.json(snapshot), editedReturnPause, 'Editing pauses the ten-second return countdown and rejects F.');
  game.run('storyUI=null;resumeFromStory()');
  game.advance(timer - 1 / fps, fps);
  assert.equal(game.run(`${chapter}.automaticFarts`), 1);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'F stays locked through the final return countdown frame.');
  game.advance(1 / fps, fps);
  assert.equal(game.run(`${chapter}.automaticFarts`), 2, 'The retry succeeds at its ten-second active-play deadline.');
  assert.equal(game.run('pantedAtFart'), false, 'Panting stops before the automatic fart plays.');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), origin);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), true);
  assert.ok(game.run(`${chapter}.fog.length`) > 0, 'The automatic blast creates a visible radial fog.');
  assert.equal(game.run('state.family.pa.arrived'), false, 'Dispersing the girls does not finish the Lego.');
  game.until(`${chapter}.phase==='sweep'`, 20, fps); dismiss(game);
  game.until('girlsBlockingLegoSweep(state.girls)===0', 20, fps);
  game.until('state.girls.girls.every(girl=>Math.hypot(girl.x-state.girls.playCircle.centre.x,girl.y-state.girls.playCircle.centre.y)>160)', 30, fps);
  assert.equal(game.run('legoRemaining(state.girls)'), 12);
  sweepEveryBlock(game, fps);
  game.until(`${chapter}.phase==='complete'`, 1, fps);
  assert.equal(game.run(`${chapter}.phase`), 'complete');
  assert.equal(game.run('state.householdSequence.parentsReady'), true);
  assert.equal(game.run('state.player.carryingId'), 'loose-hand-towel');
  assert.equal(game.run("state.looseItems.find(item=>item.id==='loose-hand-towel').ownerId"), 'player');
  game.until('state.family.pa.arrived && state.family.grandma.arrived', 20, fps);
  assert.deepEqual(game.json('state.looseItems.filter(item=>item.state==="stored").map(item=>item.id).filter(id=>'+JSON.stringify(stored)+'.includes(id))'), stored);
  assert.equal(storage.get('kisses-story-plan-v1'), '{"writing":"independent authored plan"}');
  assert.equal(storage.get('kisses-story-v1'), '{"writing":"independent story copy"}');
  press(game, 'r', { shiftKey: true });
  assert.equal(game.run(`${chapter}.phase`), 'waiting');
  assert.equal(game.run(`${chapter}.automaticFarts`), 0);
  assert.equal(game.run(`${chapter}.fog.length`), 0);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
}

// Story is an observer of the same ordinary path. Its multi-page sequences
// and replays cannot substitute for physical refusal, sniffing or eating.
{
  const { game } = await ordinaryGame(60, { panels: true });
  finishPreviousChapter(game);
  game.until('state.girls.legoStage === "gathering"', 2);
  const guidance = game.run('currentStoryGuidance().hint');
  assert.match(guidance, /gather.*tip the Lego out/);
  assert.match(guidance, /F is still locked/);
  assert.doesNotMatch(guidance, /press F/i, 'Gathering hints must never send the player to the locked manual fart.');
  game.run('requestMissionHint()');
  assert.equal(game.run('state.story.hintLevels.lego'), undefined, 'The cue does not take hint input.');
  for (let frame = 0; frame < 120 * 60 && game.run(`${chapter}.phase==='waiting'`); frame++) {
    if (game.run('state.story.active')) dismiss(game);
    game.advance(1 / 60, 60);
  }
  assert.equal(game.run(`${chapter}.phase`), 'try');
  assert.equal(game.run('storyPanelsPending()'), false);
  game.until("state.story.active?.taskId==='lego-try'", 1);
  assert.equal(game.run('state.story.active.taskId'), 'lego-try',
    'The two-panel instructions appear after the pan returns.');
  assert.equal(game.run('state.story.active.index'), 0);
  const beforePanels = game.json(snapshot);
  game.advance(2, 60);
  assert.deepEqual(game.json(snapshot), beforePanels);
  game.run('advanceStory()');
  assert.equal(game.run('state.story.active.index'), 1);
  game.run('advanceStory(-1)');
  assert.equal(game.run('state.story.active.index'), 0);
  dismiss(game);
  game.run("replayCurrentStory('lego-try')");
  const replayed = game.json(snapshot); press(game, 'e'); press(game, 'f'); game.advance(3, 60);
  assert.deepEqual(game.json(snapshot), replayed);
  dismiss(game);
  assert.equal(game.run(`${chapter}.phase`), 'try');
  assert.equal(game.run(`${chapter}.discovered`), false);
  assert.equal(game.run(`${chapter}.events.some(event=>event.taskId==='lego-try'&&event.type==='complete')`), false);
  // Explicitly empty panels remain legal. Only presentation is replaced;
  // the real shared refusal and lobby C still own their progression.
  game.run(`globalThis.originalContent=playableStoryContent;
    playableStoryContent=()=>{
      const content=JSON.parse(JSON.stringify(originalContent()));
      for(const task of content.tasks.filter(task=>task.id.startsWith('lego'))){task.intro=[];task.completion=[];}
      return content;
    };`);
  returnToGirls(game); game.key('t');
  game.until(`${chapter}.phase==='find'`, 10, 60); game.keyUp('t');
  assert.equal(game.run('state.story.active'), null, 'Empty authored sequences cannot block actual work.');
  startEating(game);
  assert.equal(game.run(`${chapter}.phase`), 'eat');
  assert.equal(game.run('state.story.active'), null);
  assert.equal(game.run(`${chapter}.progress`), 0, 'Acknowledging an empty eating panel earns no cheese.');
  press(game, 'r', { shiftKey: true });
  assert.equal(game.run(`${chapter}.phase`), 'waiting');
  assert.equal(game.run(`${chapter}.progress`), 0);
  assert.equal(game.run(`${chapter}.flight`), null);
}

// A shared pending approach must release Broichan without crediting a
// refusal. Walking clear restores a real second attempt in the same game.
{
  const { game } = await ordinaryGame(60);
  finishPreviousChapter(game); waitForLego(game, 60); returnToGirls(game);
  game.run('globalThis.originalQueueRequest=navigationQueue.request;navigationQueue.request=()=>({status:"pending"})');
  game.key('t'); game.until('Boolean(state.girls.playCirclePush)', 3, 60); game.keyUp('t');
  game.until('!state.girls.playCirclePush', 8, 60);
  assert.equal(game.run('state.girls.lastPlayCircleRelease.aborted'), true);
  assert.equal(game.run(`${chapter}.phase`), 'try', 'A pending-route timeout does not invent the real refusal.');
  assert.equal(game.run('playerControlLocked()'), false);
  game.run(`navigationQueue.request=originalQueueRequest;
    Object.assign(state.player,activeLevel.qaSpawns.kitchen,{action:null,velocity:{x:0,y:0}});`);
  game.advance(5, 60);
  returnToGirls(game); game.key('t');
  game.until(`${chapter}.phase==='find'`, 12, 60); game.keyUp('t');
  assert.equal(game.run('state.girls.lastPlayCircleRelease.finished'), true);
}

// Browsers can issue throttled animation frames while a tab is hidden. Those
// frames must not turn the first visible frame into an early automatic fart.
{
  const drawing = new Proxy({
    measureText: value => ({ width: String(value).length * 6 }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const { game } = await ordinaryGame(60, { drawing });
  game.run(`Object.assign(state.player,activeLevel.qaSpawns.kitchen,{action:null,velocity:{x:0,y:0}});
    Object.assign(state.legoChapter,{phase:'return',returnRemaining:0.02});
    document.hidden=true;onGameVisibilityChange();frame(1000);frame(2000);`);
  assert.equal(game.run(`${chapter}.returnRemaining`), .02);
  assert.equal(game.run(`${chapter}.automaticFarts`), 0);
  game.run('document.hidden=false;onGameVisibilityChange();frame(3000)');
  assert.equal(game.run(`${chapter}.returnRemaining`), .02,
    'The actual visibility handler excludes hidden wall time even after a background RAF.');
  assert.equal(game.run(`${chapter}.automaticFarts`), 0,
    'Returning to the tab cannot immediately spend the last 20ms of the countdown.');
  game.run('frame(3010)');
  assert.ok(Math.abs(game.run(`${chapter}.returnRemaining`) - .01) < 1e-8);
  game.run('frame(3025)');
  assert.equal(game.run(`${chapter}.automaticFarts`), 1, 'The same deadline resumes on subsequent visible frames.');
}

console.log('Lego/Stilton chapter PASS: ordinary physical gathering/refusal, early search/F gates, hamper selection, steerable flight and collision failure, cleanup/restart, late and early ten-second automatic farts at actual locations, story/Controls/hidden/edit pause, repeat/release/restart, actual tail collection, family handoff and independent saved writing at 30/60/120 fps.');
