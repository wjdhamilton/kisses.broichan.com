import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { LEGO_STILTON_CONFIG } from '../src/lego-stilton.js';

const chapter = 'state.legoChapter';
const { bitesTotal, throatCapacity, swallowSeconds, biteInterval, gagSeconds } = LEGO_STILTON_CONFIG;
const snapshot = `({chapter:state.legoChapter,player:state.player,girls:state.girls,
  items:state.looseItems,time:state.timeLeft,tolerance:state.tolerance,family:state.family})`;
const press = (game, key, modifiers) => { game.key(key, modifiers); game.keyUp(key); };
const dismiss = game => game.run('skipStory()');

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
}

function cleanSpill(game, fps, checkPause = false) {
  assert.equal(game.run(`${chapter}.phase`), 'cleanup');
  assert.equal(game.run(`${chapter}.scentTrail.length`), 0, 'A failed attempt cannot offer a new helping before cleanup.');
  assert.ok(game.run(`${chapter}.spill.lickRemaining`) > 0);
  assert.equal(game.run(`${chapter}.spill.retchRemaining`) > 0, true, 'The retch happens before licking can begin.');
  assert.equal(game.run(`hasFloorAt(${chapter}.spill.x,${chapter}.spill.y,6) && !hitsSolid(${chapter}.spill.x,${chapter}.spill.y,6)`), true,
    'The puddle appears on reachable floor by the failed eating attempt.');
  const spill = game.json(`${chapter}.spill`);
  game.advance(.8, fps);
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
  game.until(`${chapter}.phase==='retry'`, 4, fps);
  assert.equal(game.run(`${chapter}.spill`), null, 'Completing the timed lick removes the puddle.');
  assert.equal(game.run("heldKeys.has('c')"), false, 'Cleanup consumes the held input so retry requires a fresh C.');
  game.keyUp('c');
}

function eatSuccessfully(game, fps) {
  assert.equal(game.run(`${chapter}.phase`), 'eat');
  const kept = game.run(`${chapter}.swallowedBites`);
  for (let swallowed = kept; swallowed < bitesTotal; swallowed++) {
    press(game, 'e');
    game.until(`${chapter}.swallowedBites===${swallowed + 1}`, swallowSeconds + .1, fps);
  }
  assert.equal(game.run(`${chapter}.phase`), 'return', 'Paced bites must finish the cheese.');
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
  for (const id of ids) {
    if (game.run(`state.girls.lego.find(block=>block.id==='${id}').tidy`)) continue;
    game.run(`{
      const block=state.girls.lego.find(block=>block.id==='${id}'),tub=state.girls.tub.position;
      const d=Math.hypot(tub.x-block.x,tub.y-block.y),direction={x:(tub.x-block.x)/d,y:(tub.y-block.y)/d};
      globalThis.tailApproach={x:block.x-direction.x*26,y:block.y-direction.y*26,facing:direction};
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
        const target={x:block.x-(tub.x-block.x)/length*26,y:block.y-(tub.y-block.y)/length*26};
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
  assert.equal(game.run('state.girls.legoStage'), 'gathering');
  waitForLego(game, fps);
  assert.equal(game.run(`${chapter}.phase`), 'try');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'Tipping Lego cannot unlock F.');
  assert.equal(game.run('state.family.pa.arrived'), false);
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
  for (const key of ['q', ' ', 'b', 't', 'f']) press(game, key);
  game.key('w'); game.advance(.1, fps); game.keyUp('w');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), eatingPosition);
  assert.equal(game.run('state.player.carryingId'), 'loose-hand-towel', 'Starting/eating cheese never discards an existing mouth item.');
  game.key('e'); game.advance(.1, fps);
  assert.equal(game.run(`${chapter}.queuedBites`), 1);
  game.run('setControlsOpen(true)');
  const controlsPause = game.json(snapshot); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), controlsPause, 'Controls pauses the swallow queue, gag timer and the whole household.');
  game.run('setControlsOpen(false)');
  assert.equal(game.run("heldKeys.has('e')"), false);
  game.advance(.2, fps);
  assert.equal(game.run(`${chapter}.queuedBites`), 1, 'Closing Controls cannot resume a stale held bite.');
  game.run('document.hidden=true');
  const hiddenPause = game.json(snapshot); press(game, 'e'); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), hiddenPause, 'Hidden tabs freeze all chapter timers and reject challenge input.');
  game.run('document.hidden=false;storyUI={paused:true,editing:true,render(){}}');
  const writingPause = game.json(snapshot); press(game, 'e'); game.advance(3, fps);
  assert.deepEqual(game.json(snapshot), writingPause, 'Writing pauses the challenge and preserves editor-owned input.');
  game.run('storyUI=null;resumeFromStory()');
  game.listeners.get('keydown')({key:'e',code:'KeyE',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  assert.equal(game.run("heldKeys.has('e')"), false, 'An OS repeat cannot restore held input.');
  game.advance(.2, fps);
  assert.equal(game.run(`${chapter}.queuedBites + ${chapter}.swallowedBites`), 1,
    'An OS repeat cannot take another bite without a fresh press.');
  game.until(`${chapter}.swallowedBites===1`, swallowSeconds + .1, fps);

  for (let bite = 0; bite < throatCapacity; bite++) press(game, 'e');
  assert.equal(game.run(`${chapter}.queuedBites`), throatCapacity, 'Quick taps each queue a bite between frames.');
  game.key('e');
  game.advance(gagSeconds / 2, fps);
  assert.equal(game.run(`${chapter}.queuedBites`), throatCapacity + 1, 'The extra bite fills the throat and starts the gag.');
  assert.ok(game.run(`${chapter}.gagElapsed`) > 0);
  assert.equal(game.run(`${chapter}.swallowedBites`), 1, 'A blocked throat cannot add to the stomach.');
  game.keyUp('e');
  game.until(`${chapter}.queuedBites===0`, swallowSeconds * (throatCapacity + 1) + .1, fps);
  const kept = throatCapacity + 2;
  assert.equal(game.run(`${chapter}.swallowedBites`), kept, 'Releasing E in time lets him recover and swallow the mouthfuls.');

  game.key('e'); game.advance(biteInterval + 1 / fps, fps);
  assert.equal(game.run(`${chapter}.queuedBites`), 2, 'Holding E takes another bite at the game cadence.');
  game.until(`${chapter}.phase!=='eat'`, 6, fps); game.keyUp('e');
  assert.equal(game.run(`${chapter}.lastResult`), 'eating-nausea', 'Holding E through the gag must have a real failure.');
  assert.equal(game.run(`${chapter}.queuedBites`), 0, 'Vomiting clears the queued mouthfuls.');
  assert.equal(game.run(`${chapter}.swallowedBites`), kept, 'Already swallowed bites stay down.');
  assert.equal(game.run(`${chapter}.progress`), kept / bitesTotal);
  cleanSpill(game, fps, true);
  game.until(`${chapter}.scentTrail.length>1`,3,fps);
  assert.equal(game.run("heldKeys.has('c')"),false,'Cleaning up releases the existing C press.');
  assert.deepEqual(game.json('visibleStiltonScent()'), [], 'The prepared retry scent stays hidden until a fresh C press.');
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(game.run("state.looseItems.find(item=>item.id==='loose-hand-towel').ownerId"), 'player');
  assert.deepEqual(game.json('state.livingRoomMission.itemIds.map(id=>[id,state.looseItems.find(item=>item.id===id).state])'), household);
  startEating(game);
  assert.equal(game.run(`${chapter}.swallowedBites`), kept, 'Cleanup and retry preserve the settled bites.');
  press(game, 'e');
  game.until(`${chapter}.phase==='cleanup'`, 36, fps);
  assert.equal(game.run(`${chapter}.lastResult`), 'eating-timeout', 'An abandoned eating attempt requires the same cleanup.');
  cleanSpill(game, fps);
  const keptAfterTimeout = kept + 1;
  assert.equal(game.run(`${chapter}.progress`), keptAfterTimeout / bitesTotal);
  assert.equal(game.run('girlsFartAvailable(state.girls)'), false, 'An eating timeout cannot award F.');
  assert.equal(game.run('state.player.carryingId'), 'loose-hand-towel');
  assert.equal(game.run("state.looseItems.find(item=>item.id==='loose-hand-towel').ownerId"), 'player');
  startEating(game);
  assert.equal(game.run(`${chapter}.swallowedBites`), keptAfterTimeout, 'The timed-out attempt can resume with its settled bites.');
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
  assert.equal(game.run(`${chapter}.swallowedBites`), 0, 'A missed return requires a new helping of Stilton.');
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
    for (let frame=0; frame<${1.5 * fps} && !${chapter}.waiting; frame++) {
      update(${1 / fps});
      if (state.player.y<lowerEdge-1e-8) return false;
    }
    return ${chapter}.waiting;
  })()`), true, 'The east approach reaches the girls within 1.5 seconds and stays on the Lego side of the shelving.');
  assert.ok(approachGame.run('state.player.x') < farReturn.x - 20,
    'Broichan walks beside the girls automatically when he reaches their room.');
  assert.ok(approachGame.run('Math.min(...state.girls.girls.filter(g=>!g.leftPlayArea).map(g=>Math.hypot(state.player.x-g.x,state.player.y-g.y)))')
    <= approachGame.run('LEGO_STILTON_CONFIG.waitDistance'), 'Waiting starts beside a remaining girl, not merely within fart range.');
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

  returnToGirls(game,{outside:true}); game.advance(.1, fps);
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
  for (let level = 0; level < 3; level++) {
    const guidance = game.run('currentStoryGuidance().hint');
    assert.match(guidance, /gather.*tip the Lego out/);
    assert.match(guidance, /F is still locked/);
    assert.doesNotMatch(guidance, /press F/i, 'Gathering hints must never send the player to the locked manual fart.');
    game.run('requestMissionHint()');
  }
  assert.equal(game.run('state.story.hintLevels.lego'), 2, 'Check the strongest requested hint as well as the first clue.');
  for (let frame = 0; frame < 120 * 60 && game.run(`${chapter}.phase==='waiting'`); frame++) {
    if (game.run('state.story.active')) dismiss(game);
    game.advance(1 / 60, 60);
  }
  assert.equal(game.run(`${chapter}.phase`), 'try');
  game.until('state.story.active', 1.1, 60);
  assert.equal(game.run('state.story.active.taskId'), 'lego-try',
    'The empty major introduction acknowledges itself and opens the actual two-panel try subtask.');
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
  assert.equal(game.run(`${chapter}.queuedBites`), 0);
  assert.equal(game.run(`${chapter}.gagElapsed`), 0);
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

console.log('Lego/Stilton chapter PASS: ordinary physical gathering/refusal, early search/F gates, bite queue and recovery, partial progress after cleanup, late and early ten-second automatic farts at actual locations, story/Controls/hidden/edit pause, repeat/release/restart, actual tail collection, family handoff and independent saved writing at 30/60/120 fps.');
