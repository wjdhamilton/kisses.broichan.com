import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { HOOVER_CHALLENGE, hooverAttackPose } from '../src/hoover-attack.js';
import { createFamily, updateFamily } from '../src/family-system.js';
import { createBroichanCallAudio } from '../src/broichan-call-audio.js';
import { broichanAnchors, drawBroichanBody } from '../src/broichan-renderer.js';
import { drawRugDirt } from '../src/hoover-rug.js';

const challenge = 'state.family.hoover.challenge';
const phaseIs = phase => challenge + '.phase===' + JSON.stringify(phase);
const dogPosition = '({x:state.player.x,y:state.player.y})';
const tap = (game, key, options) => { game.key(key, options); game.keyUp(key); };
const restart = game => tap(game, 'r', { shiftKey: true });

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=hoover', { storyPanels: true, storage: new Map() });
  const initialDirt = game.json('state.family.hoover.dirt');
  const sofa = game.json("furnitureById.get('living-grey-sofa')");
  const applied = game.json('placementStore.applied');
  const movable = 'furnitureOnRug(furniture,state.family.config.rug)';
  const rugPieces = game.json(movable);
  assert.deepEqual(rugPieces.map(item => item.id), ['living-nesting-table-large', 'living-nesting-table-small']);
  assert.ok(initialDirt.length >= 8);
  assert.equal(game.run('state.bedroomStealth.deliveries'), 1);
  assert.equal(game.run('rugItemsRemaining(state.family,state.looseItems).length'), 0);
  game.run(`{
    const plan = storyPlanStore.draft;
    plan.notes = 'Independent autosaved writing';
    storyPlanStore.save(plan);
    globalThis.barks = 0;
    globalThis.sounding = false;
    broichanCall.bark = () => { barks++; sounding = true; };
    broichanCall.stop = () => { sounding = false; };
  }`);
  const writing = game.run('storyPlanStore.exportPlan()');
  assert.match(writing, /Independent autosaved writing/);
  const snapshot = () => game.json('({family:state.family,player:[state.player.x,state.player.y,state.player.carryingId]})');
  const checkPaused = (label, open, close) => {
    game.run(open);
    const before = snapshot(), barks = game.run('barks');
    tap(game, 'v'); tap(game, 'd'); game.run("performCharacterAction('bark')");
    game.advance(2, fps);
    assert.deepEqual(snapshot(), before, label + ' freezes the nozzle, cue, work, dog and pressure');
    assert.equal(game.run('sounding'), false, label + ' cuts off the bark');
    assert.equal(game.run('barks'), barks, label + ' rejects challenge input');
    game.run(close);
    game.key('v', { repeat: true }); game.keyUp('v');
    assert.equal(game.run('barks'), barks, label + ' does not replay a held key');
  };
  assert.equal(game.run('storyPanelsPending()'), false, 'The shortcut starts with live rug clearance.');
  game.until("state.family.pa.furnitureJob?.travelled>2", 3, fps);
  assert.equal(game.run('state.family.hoover.mode'), 'off', 'Pa must finish moving furniture before the warning.');
  assert.ok(game.run(movable + '.length') > 0);
  const moving = game.json(`(() => {
    const job = state.family.pa.furnitureJob;
    return {job, origin:furnitureOrigin(furnitureById.get(job.id))};
  })()`);
  assert.ok(Math.hypot(moving.origin.x - moving.job.origin.x, moving.origin.y - moving.job.origin.y) > 2);
  assert.ok(moving.job.travelled < moving.job.length, 'Furniture moves with Pa over multiple frames.');
  game.until("state.family.hoover.mode==='warning'", 15, fps);
  assert.equal(game.run(movable + '.length'), 0);
  assert.deepEqual(game.json("furnitureById.get('living-grey-sofa')"), sofa);
  assert.deepEqual(game.json('placementStore.applied'), applied);
  tap(game, 'v'); assert.equal(game.run('barks'), 0, 'Startup warning is not a bark window.');
  assert.deepEqual(game.json('state.family.hoover.dirt'), initialDirt);
  game.until(phaseIs('windup'), 9, fps);
  assert.equal(game.run('playerControlLocked()'), false);
  assert.equal(game.run('state.story.seen.includes("subtask-11:intro")'), true);
  // Use a real prop and ordinary pickup. Its owner must survive every pose and pause.
  game.run(`{
    const cup=state.looseItems.find(i=>i.id==='house-teacup');
    cup.position={x:state.player.x,y:state.player.y};maybePickUp();
  }`);
  assert.equal(game.run('state.player.carryingId'), 'house-teacup');
  game.key('v');
  assert.equal(game.run(phaseIs('recover')), true);
  assert.equal(game.run(challenge+'.miss'), 'early');
  assert.equal(game.run('playerControlLocked()'), true);
  const planted = game.json(dogPosition);
  tap(game, 'q'); tap(game, 'b');
  game.key('s'); game.advance(.1, fps); game.keyUp('s');
  assert.deepEqual(game.json(dogPosition), planted);
  assert.equal(game.run('state.player.action'), null);
  assert.equal(game.run('sounding'), true);
  assert.ok(game.run('playerVisualPose().mouthOpen') > .75);
  const mouth = game.json('broichanAnchors(state.player,playerVisualPose(),state.animationTime).mouth');
  const item = game.json('playerCarriedItemPose().position');
  assert.ok(Math.hypot(mouth.x-item.x,mouth.y-item.y)<12);
  checkPaused('Controls', 'setControlsOpen(true)', 'setControlsOpen(false)');
  // Make the finish introduction available to exercise a real story replay
  // during the pass, without changing the family's live-only cues.
  checkPaused('Story replay', "state.story.seen.push('finish:intro');replayCurrentStory('finish')", 'skipStory()');
  checkPaused('Story editing', 'storyUI={paused:true,editing:true,render(){}};pauseForStory()', 'storyUI=null;resumeFromStory()');
  checkPaused('Furniture editing', 'setFurnitureEditing(true)', 'setFurnitureEditing(false)');
  checkPaused('Hidden tab', 'document.hidden=true;onGameVisibilityChange()', 'document.hidden=false;onGameVisibilityChange()');
  assert.equal(game.run('state.story.seen.includes("subtask-11:completion")'), false);
  game.until(phaseIs('bark'), 7, fps);
  assert.ok(game.run('state.family.pa.travelledDistance') > 15, 'The cue must follow a moving nozzle.');
  assert.ok(game.run('state.family.hoover.dirt.length') < initialDirt.length);
  game.key('v'); game.key('v'); game.key('v', { repeat: true });
  assert.equal(game.run(challenge+'.attempts'), 2);
  assert.equal(game.run('barks'), 2);
  assert.equal(game.run(phaseIs('dodge')), true);
  game.key('d');
  game.until(phaseIs('boost'), HOOVER_CHALLENGE.dodgeSeconds, fps);
  game.keyUp('d'); game.keyUp('v');
  assert.equal(game.run(challenge+'.successes'), 1);
  assert.equal(game.run('state.story.seen.includes("subtask-11:completion")'), true);
  assert.equal(game.run('state.story.currentTaskId'), 'hoover', 'Helping on one pass cannot finish the rug.');
  assert.ok(game.run('Math.hypot(state.player.x-state.family.hoover.position.x,state.player.y-state.family.hoover.position.y)') > HOOVER_CHALLENGE.radius);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  assert.equal(game.run('state.player.carryingId'), 'house-teacup');
  assert.equal(game.run("state.looseItems.find(i=>i.id==='house-teacup').ownerId"), 'player');
  assert.equal(game.run('state.family.visitorElapsed'), 0, 'Practice runs the challenge while the taxi waits.');
  restart(game);
  assert.equal(game.run(challenge+'.attempts'), 0);
  assert.equal(game.run(challenge+'.successes'), 0);
  assert.equal(game.run(challenge+'.snapRemaining'), 0);
  assert.equal(game.run('sounding || heldKeys.size > 0'), false);
  assert.deepEqual(game.json('state.family.hoover.dirt'), initialDirt);
  assert.deepEqual(game.json(movable), rugPieces, 'Restart restores the applied furniture.');
  assert.equal(game.run('storyPlanStore.exportPlan()'), writing);

  const missed = await gameHarness('?stage=hoover');
  missed.run('setLornaEnabled(true)');
  missed.until(phaseIs('bark'), 20, fps);
  const taxiTime = missed.run('state.family.visitorElapsed');
  missed.key('v'); // Keep V held while the nozzle passes a stationary dog.
  missed.until(phaseIs('recover'), 2, fps);
  assert.equal(missed.run(challenge+'.miss'), 'close');
  assert.equal(missed.run(challenge+'.successes'), 0);
  assert.ok(missed.run('state.family.visitorElapsed') > taxiTime, 'The taxi clock advances during a hoover attempt.');
  missed.until(phaseIs('bark'), 6, fps);
  missed.key('v'); missed.key('v', { repeat: true });
  assert.equal(missed.run(challenge+'.attempts'), 1, 'Holding the key cannot earn a retry.');
  missed.keyUp('v');
  missed.until(phaseIs('rest'), 8, fps);
  tap(missed, 'v');
  assert.equal(missed.run(challenge+'.miss'), 'late');
  restart(missed);
  assert.equal(missed.run('playerControlLocked()'), false);
}

{
  const blocked = await gameHarness('?stage=hoover');
  blocked.until("state.family.pa.furnitureJob?.travelled>2", 3);
  const home = blocked.json(dogPosition);
  const first = blocked.run('state.family.pa.furnitureJob.id');
  const origin = () => blocked.json(`furnitureOrigin(furnitureById.get(${JSON.stringify(first)}))`);
  const before = origin();
  blocked.run(`Object.assign(state.player, ${JSON.stringify(before)})`);
  blocked.advance(.3);
  assert.deepEqual(origin(), before, 'Pa must wait if Broichan is in the furniture sweep.');
  assert.equal(blocked.run('state.family.hoover.mode'), 'off');
  blocked.run(`Object.assign(state.player, ${JSON.stringify(home)})`);
  blocked.until("state.family.hoover.mode==='warning'", 15);
  assert.notDeepEqual(origin(), before, 'Pa resumes clearing the rug when Broichan moves away.');
}

// Enter from the ordinary bedroom mission. Only the approaches are arranged
// here. Recruitment, pickup, mouth contact, storage, rug clearance and all
// passes go through the same entry points as play from the opening.
for (const fps of [30, 60, 120]) {
  const ordinary = await gameHarness('?stage=stealth');
  ordinary.advance(.1, fps);
  assert.equal(ordinary.run('state.cottageCheese.phase'), 'waiting');
  tap(ordinary, 'b');
  ordinary.until("state.bedroomStealth.phase==='retrieving'", 3, fps);
  ordinary.until("state.status==='playing'", 13, fps);
  ordinary.until("state.family.pa.mode==='waiting-for-object'", 4, fps);
  ordinary.run(`{
    const dyson=state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id);
    Object.assign(state.player,dyson.position,{action:null,velocity:{x:0,y:0}});
    maybePickUp();
  }`);
  assert.equal(ordinary.run('state.player.carryingId'), ordinary.run('state.bedroomStealth.config.item.id'));
  tap(ordinary, 'v'); ordinary.advance(1/fps, fps);
  assert.equal(ordinary.run('state.family.hoover.mode'), 'off', 'Carrying the Dyson cannot start a pass.');
  ordinary.run(`{
    const cup=state.looseItems.find(i=>i.id==='house-teacup');
    if(cup.state!=='loose') throw new Error('Expected a remaining household prop.');
    cup.position={...state.family.config.hooverPath[0]};
    globalThis.approachDelivery = function () {
      const item=state.looseItems.find(i=>i.id===state.player.carryingId);
      const dest=activeStorageDestinations().find(d=>d.id===item.correctStorageId);
      for(let gap=dest.radius+12;gap>=0;gap-=4) for(let i=0;i<24;i++) {
        const x=Math.cos(i*Math.PI/12),y=Math.sin(i*Math.PI/12);
        const point={x:dest.position.x+gap*x,y:dest.position.y+gap*y};
        if(!canStandAt(point.x,point.y,state.player.radius)) continue;
        Object.assign(state.player,point,{facing:{x:-x,y:-y},velocity:{x:0,y:0},action:null});
        const mouth=playerCarriedItemPose().position;
        if(itemTouchesDestination(item,dest,mouth) && !isSightBlocked(point,mouth,solids)
          && !isSightBlocked(mouth,dest.position,solids)) return;
      }
      throw new Error('No clear delivery approach to '+dest.id);
    };
    approachDelivery();
  }`);
  ordinary.advance(1/fps, fps);
  assert.equal(ordinary.run('state.bedroomStealth.deliveries'), 1);
  assert.equal(ordinary.run("activeStorageDestinations().some(d=>d.id==='pa-retrieval')"), false);
  ordinary.advance(.4, fps);
  assert.equal(ordinary.run('state.family.hoover.mode'), 'off', 'The delivered Dyson still waits for a clear rug.');
  ordinary.run(`{
    const cup=state.looseItems.find(i=>i.id==='house-teacup');
    Object.assign(state.player,cup.position,{action:null,velocity:{x:0,y:0}});maybePickUp();
    Object.assign(state.player,activeLevel.qaSpawns.kitchen);
  }`);
  assert.equal(ordinary.run('state.player.carryingId'), 'house-teacup');
  ordinary.until("state.family.hoover.mode==='warning'", 35, fps);
  ordinary.until("state.family.hoover.mode==='operating'", 40, fps);
  assert.equal(ordinary.run('state.family.hoover.challenge.phase'), 'idle');
  assert.equal(ordinary.run('state.cottageCheese.phase'), 'waiting');
  tap(ordinary, 'v');
  assert.equal(ordinary.run('state.family.hoover.challenge.attempts'), 0, 'A distant bark cannot reach the nozzle.');
  ordinary.run('approachDelivery()'); ordinary.advance(1/fps, fps);
  assert.equal(ordinary.run("state.looseItems.find(i=>i.id==='house-teacup').state"), 'stored',
    'The player can complete another delivery while Pa hoovers.');
  // Walk out of the dining aisle and turn south into the living room, leaving
  // the passage clear for Master and the girls to pass in either direction.
  for (const [key, axis, end, direction] of [['a', 'x', 788, -1], ['s', 'y', 1640, 1]]) {
    const position = `state.player.${axis}`;
    const cleared = `(${position} - ${end}) * ${direction} >= 0`;
    for (let attempt = 0; attempt < 10 && !ordinary.run(cleared); attempt++) {
      ordinary.until('!playerControlLocked()', 5, fps);
      const before = ordinary.run(position);
      ordinary.key(key); ordinary.advance(.55, fps); ordinary.keyUp(key);
      if (ordinary.run('!playerControlLocked()') && (ordinary.run(position) - before) * direction < 4) {
        tap(ordinary, ' ');
        ordinary.advance(.65, fps);
      }
    }
    assert.ok(ordinary.run(cleared), 'Broichan can clear the dining aisle.');
  }
  ordinary.until("state.family.hoover.mode==='finished'", 45, fps);
  assert.equal(ordinary.run('state.family.hoover.pathIndex'), ordinary.run('state.family.config.hooverPath.length'));
  assert.equal(ordinary.run('state.family.hoover.dirt.length'), 0);
  assert.equal(ordinary.run('state.family.hoover.challenge.successes'), 0);
  ordinary.until("state.family.guestPhase==='entrance'", 1, fps);
  assert.equal(ordinary.run('state.cottageCheese.phase'), 'delivering');
  assert.equal(ordinary.run('state.cottageCheese.patches.length'), 0);
  ordinary.until("state.cottageCheese.delivery.phase==='lift'", 40, fps);
  ordinary.until("state.cottageCheese.phase==='spilled'", 35, fps);
  assert.equal(ordinary.run('state.cottageCheese.patches.length'), 5);
  assert.equal(ordinary.run('currentStoryTaskId()'), 'finish');
}

// Measure the reward on the same clear physical pass. Neither branch receives
// waypoint credit until Pa actually reaches it.
for (const fps of [30, 60, 120]) {
  for (const [phase, multiplier] of [['idle',1],['boost',HOOVER_CHALLENGE.speedMultiplier]]) {
    const family=createFamily({hooverPath:[{x:400,y:100}],hooverSpeed:40,grandma:{arrivalSeconds:Infinity}});
    Object.assign(family.pa,{arrived:true,recruited:true,mode:'hoovering',x:100,y:100});
    family.hoover.mode='operating';
    Object.assign(family.hoover.challenge,{phase,remaining:1.5});
    for(let i=0;i<fps;i++) updateFamily(family,1/fps,{pressureRunning:false});
    assert.ok(Math.abs(family.pa.x-100-40*multiplier)<1e-6);
    assert.equal(family.hoover.pathIndex,0);
  }
}

// The single bark opens the existing lower jaw and brings the closing snap
// forward. These draws use the production rig, including a real carried mouth.
const player={x:0,y:0,radius:12,facing:{x:1,y:0},velocity:{x:0,y:0},locomotion:{state:'sit',sit:1,crouch:0,run:0,phase:0}};
const family=createFamily({rug:{x:0,y:0,width:200,height:140}});
family.hoover.challenge.snapRemaining=HOOVER_CHALLENGE.snapSeconds-0.09;
const open=hooverAttackPose(family,player,{x:50,y:0});
family.hoover.challenge.snapRemaining=HOOVER_CHALLENGE.snapSeconds-0.22;
const snap=hooverAttackPose(family,player,{x:50,y:0});
assert.ok(open.mouthOpen>.9);assert.equal(snap.mouthOpen,0);assert.ok(snap.headReach>.99);
assert.ok(broichanAnchors(player,snap).mouth.x>broichanAnchors(player,open).mouth.x+2);
const fills=[];
const drawing=new Proxy({}, {get:(target,key)=>key==='fill'?()=>fills.push(target.fillStyle):()=>{}});
drawBroichanBody(drawing,{player,pose:open});
assert.ok(fills.includes('#492c28')&&fills.includes('#f8ead1'),'The open jaw and small teeth must actually render.');
fills.length=0;
drawRugDirt(drawing,family.hoover.dirt);
assert.ok(fills.includes('#523e37')&&fills.includes('#d6b283'),'Mud and crumbs render on the rug.');
fills.length=0; drawRugDirt(drawing,[]); assert.equal(fills.length,0);

// Verify real Web Audio scheduling and mute/stop using a recording context.
const previous=globalThis.AudioContext, sources=[];
let ctx;
const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({connect(other){return other;}});
class AudioFixture {
  constructor(){ctx=this;this.currentTime=0;this.state='suspended';this.sampleRate=24000;this.destination={};}
  resume(){this.state='running';return Promise.resolve();}
  createGain(){return {...node(),gain:param()};}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()};}
  createBuffer(_channels,length){return {getChannelData:()=>new Float32Array(length)};}
  source(){const source={...node(),frequency:param(),starts:[],stops:[],start(...args){this.starts.push(args);},stop(...args){this.stops.push(args);}};sources.push(source);return source;}
  createOscillator(){return this.source();}
  createBufferSource(){return this.source();}
}
try {
  globalThis.AudioContext=AudioFixture;
  const audio=createBroichanCallAudio();
  assert.equal(audio.bark(),false,'Suspended contexts must not queue a delayed bark.');
  assert.equal(sources.length,0);
  await audio.unlock();assert.equal(audio.bark(),true);assert.equal(sources.length,2);
  assert.ok(sources.every(s=>s.starts[0][0]===0&&s.stops[0][0]===HOOVER_CHALLENGE.barkSeconds));
  audio.setMuted(true);
  assert.ok(sources.every(s=>s.stops.at(-1).length===0),'Master mute stops both bark components immediately.');
  assert.equal(audio.bark(),false);assert.equal(sources.length,2);
  audio.setMuted(false);await audio.unlock();assert.equal(audio.bark(),true);
  audio.stop();assert.ok(sources.slice(-2).every(s=>s.stops.at(-1).length===0));
} finally {globalThis.AudioContext=previous;}
console.log('Hoover challenge PASS: physical passes and dirt, timed bark/snap, dodge, pace reward, misses and retries, ownership, pressures, pauses, restart and audio at 30/60/120 fps.');
