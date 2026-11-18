import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { HOOVER_ATTACK, hooverAttackPose } from '../src/hoover-attack.js';
import { createBroichanCallAudio } from '../src/broichan-call-audio.js';
import { broichanAnchors, drawBroichanBody } from '../src/broichan-renderer.js';
import { GIRLS_PROTOTYPE } from '../src/girls-behaviour-core.js';

for(const fps of [30,60,120]) {
  const game=await gameHarness('?stage=hoover');
  game.until("state.family.hoover.mode==='operating'",90,fps);
  game.run(`{
    const target=hooverPosition(state.family),radius=48;
    // Collision-clear floor can still be inside the girls' larger cuddle
    // reach. At 120 fps Julia could grab the fixture before updateFamily,
    // correctly preventing the attack while the player was already busy.
    // Retain the live cast and choose a valid attack encounter instead.
    const cuddleClearance=${GIRLS_PROTOTYPE.cuddleRange}+${GIRLS_PROTOTYPE.girlSpeed}/ ${fps}+1;
    const point=Array.from({length:24},(_,i)=>({x:target.x+Math.cos(i*Math.PI/12)*radius,y:target.y+Math.sin(i*Math.PI/12)*radius}))
      .find(p=>canStandAt(p.x,p.y,state.player.radius)&&!isSightBlocked(p,target,solids)
        &&state.girls.girls.every(girl=>Math.hypot(p.x-girl.x,p.y-girl.y)>cuddleClearance));
    if(!point) throw new Error('A clear attack approach is required.');
    Object.assign(state.player,point,{action:null,velocity:{x:0,y:0}});
    const item=state.looseItems.find(i=>i.state==='loose'&&!i.playerOnly);
    if(!item) throw new Error('A real household prop is required.');
    item.position={...point};maybePickUp();
    globalThis.barks=[];
    broichanCall.bark=()=>{barks.push(state.family.lastBarkIndex);return true;};
  }`);
  const carrying=game.run('state.player.carryingId');
  assert.ok(carrying);
  assert.equal(game.run('state.girls.cuddledBy'),null,'The attack encounter starts without an unrelated cuddle.');
  game.until('state.family.attackRemaining>0',1,fps);
  assert.equal(game.run('state.girls.cuddledBy'),null,'The attack approach must remain outside the cuddle trigger.');
  const start=game.json('({x:state.player.x,y:state.player.y})');
  const count=game.run('state.family.attackCount');
  assert.equal(game.run('playerVisualPose().kind'),'hoover-attack');
  assert.equal(game.run('playerControlLocked()'),true);
  game.advance(.1,fps);
  assert.ok(game.run('playerVisualPose().mouthOpen')>.5,'The bark must visibly open his jaws.');
  const anchors=game.json('broichanAnchors(state.player,playerVisualPose(),state.animationTime)');
  const carried=game.json('playerCarriedItemPose()');
  assert.ok(Math.hypot(anchors.mouth.x-carried.position.x,anchors.mouth.y-carried.position.y)<12,
    'A carried prop must follow the animated mouth rather than the idle head.');
  game.key('h');game.keyUp('h');
  const paused=game.run('state.family.attackRemaining');const barkCount=game.run('barks.length');
  game.advance(1,fps);
  assert.equal(game.run('state.family.attackRemaining'),paused);
  assert.equal(game.run('barks.length'),barkCount,'Pause cannot emit or queue barks.');
  game.key('h');game.keyUp('h');
  game.until('state.family.attackRemaining===0',3,fps);
  assert.deepEqual(game.json('barks'),[0,1,2,3],`${fps} fps: one short bark per snap, without frame-rate duplicates.`);
  assert.equal(game.run('state.family.attackCount'),count);
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'),start,'Jaw/head lunges must not teleport the collision body.');
  assert.equal(game.run('state.player.carryingId'),carrying);
  assert.equal(game.run(`state.looseItems.find(i=>i.id==='${carrying}').ownerId`),'player');
  assert.notEqual(game.run('playerVisualPose().kind'),'hoover-attack');
  assert.equal(game.run('playerControlLocked()'),false);
  game.key('r', { shiftKey: true });game.keyUp('r');
  assert.equal(game.run('state.family.attackRemaining'),0);
  assert.equal(game.run('state.family.lastBarkIndex'),-1);
}

// The same attack phase drives the rig and the sound event index. The head
// reaches forward as the jaw closes, while the actor's real position stays put.
const player={x:0,y:0,radius:12,facing:{x:1,y:0},velocity:{x:0,y:0},locomotion:{state:'sit',sit:1,crouch:0,run:0,phase:0}};
const family={attackDuration:2.4,attackRemaining:2.31,config:{}};
const open=hooverAttackPose(family,player,{x:50,y:0});
family.attackRemaining=2.18;
const snap=hooverAttackPose(family,player,{x:50,y:0});
assert.ok(open.mouthOpen>.9);assert.equal(snap.mouthOpen,0);assert.ok(snap.headReach>.99);
assert.ok(broichanAnchors(player,snap).mouth.x>broichanAnchors(player,open).mouth.x+2,
  'The closing snap must reach toward the hoover.');
family.attackRemaining=1e-12;
assert.equal(hooverAttackPose(family,player,{x:50,y:0}).barkIndex,3,'Floating-point expiry must not emit a fifth bark.');
const fills=[];
const drawing=new Proxy({}, {get:(target,key)=>key==='fill'?()=>fills.push(target.fillStyle):()=>{}});
drawBroichanBody(drawing,{player,pose:open});
assert.ok(fills.includes('#492c28')&&fills.includes('#f8ead1'),'The open jaw and small teeth must actually render.');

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
  assert.ok(sources.every(s=>s.starts[0][0]===0&&s.stops[0][0]===HOOVER_ATTACK.barkDuration));
  audio.setMuted(true);
  assert.ok(sources.every(s=>s.stops.at(-1).length===0),'Master mute stops both bark components immediately.');
  assert.equal(audio.bark(),false);assert.equal(sources.length,2);
  audio.setMuted(false);await audio.unlock();assert.equal(audio.bark(),true);
  audio.stop();assert.ok(sources.slice(-2).every(s=>s.stops.at(-1).length===0));
} finally {globalThis.AudioContext=previous;}
console.log('Hoover attack PASS: four synchronized barks/jaw snaps at 30/60/120 fps, facing, head reach, stationary collision body, carried ownership, pause/restart, no expiry bark, real audio scheduling and immediate master mute.');
