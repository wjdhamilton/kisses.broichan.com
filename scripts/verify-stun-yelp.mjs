import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { BROICHAN_YELP, createBroichanCallAudio } from '../src/broichan-call-audio.js';

for (const fps of [30,60,120]) {
  const game=await gameHarness('?scenario=impact');
  game.run(`globalThis.yelps=0;broichanCall.yelp=()=>{yelps++;return true;};
    Object.assign(state.player,{x:125,y:1350,facing:{x:0,y:-1},velocity:{x:0,y:-355},wasSprinting:true});
    solids.push({id:'qa-impact-wall',type:'rect',x:80,y:1240,width:90,height:8});`);
  game.key('Shift');game.key('w');
  game.until('state.player.impactRecovery>0',2,fps);
  game.keyUp('w');game.keyUp('Shift');
  assert.equal(game.run('yelps'),1,'A real stun starts exactly one yelp.');
  assert.equal(game.run('state.player.carryingId'),null,'The original impact/drop consequence is retained.');
  game.advance(.3,fps);assert.equal(game.run('yelps'),1,'Recovery and bounce must not repeat the sound.');
  game.until('state.player.impactRecovery===0',2,fps);assert.equal(game.run('yelps'),1);
  game.key('r');game.keyUp('r');assert.equal(game.run('yelps'),1,'Restart must not replay an old impact.');
  game.run(`Object.assign(state.player,{x:125,y:1350,velocity:{x:0,y:0},wasSprinting:false});
    solids.push({id:'qa-walk-wall',type:'rect',x:80,y:1240,width:90,height:8});`);
  game.key('w');game.advance(1,fps);game.keyUp('w');
  assert.equal(game.run('state.player.impactRecovery'),0);
  assert.equal(game.run('yelps'),1,'An ordinary walking bump must not yelp.');
}

// Record the real Web Audio envelope, silence controls and suspended-context
// behaviour, independently of the game-loop event spy above.
const previous=globalThis.AudioContext,sources=[];
const param=()=>({events:[],setValueAtTime(...args){this.events.push(['set',...args]);},
  exponentialRampToValueAtTime(...args){this.events.push(['ramp',...args]);}});
const node=()=>({connect(other){return other;}});
class AudioFixture {
  constructor(){this.currentTime=10;this.state='suspended';this.destination={};}
  resume(){this.state='running';return Promise.resolve();}
  createGain(){return {...node(),gain:param()};}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()};}
  createOscillator(){const source={...node(),frequency:param(),starts:[],stops:[],
    start(...args){this.starts.push(args);},stop(...args){this.stops.push(args);}};sources.push(source);return source;}
}
try {
  globalThis.AudioContext=AudioFixture;
  const audio=createBroichanCallAudio();
  assert.equal(audio.yelp(),false);assert.equal(sources.length,0,'Never queue a yelp while audio is locked.');
  await audio.unlock();assert.equal(sources.length,0,'Unlock must not replay the missed impact.');
  assert.equal(audio.yelp(),true);assert.equal(sources.length,1);
  const voice=sources[0];
  assert.deepEqual(voice.starts,[[10]]);assert.deepEqual(voice.stops,[[10+BROICHAN_YELP.duration]]);
  assert.deepEqual(voice.frequency.events,[['set',BROICHAN_YELP.fromHz,10],
    ['ramp',BROICHAN_YELP.peakHz,10+BROICHAN_YELP.peakSeconds],['ramp',BROICHAN_YELP.toHz,10+BROICHAN_YELP.duration]]);
  audio.setMuted(true);assert.deepEqual(voice.stops.at(-1),[],'Master mute immediately stops the active yelp.');
  assert.equal(audio.yelp(),false);assert.equal(sources.length,1);
  audio.setMuted(false);assert.equal(audio.yelp(),true);
  audio.stop();assert.deepEqual(sources[1].stops.at(-1),[],'Existing pause/restart/hidden-tab stop also cancels the yelp.');
} finally {globalThis.AudioContext=previous;}
console.log('Stun yelp PASS: one real impact event, no bounce/recovery/restart duplicates, walking bumps, carried-item drop at 30/60/120 fps; real pitch/envelope scheduling, immediate mute/stop and no delayed unlock playback.');
