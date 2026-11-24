import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameHarness } from './lib/game-harness.mjs';
import { BROICHAN_YELP, createBroichanCallAudio } from '../src/broichan-call-audio.js';

for (const fps of [30,60,120]) {
  const game=await gameHarness('?scenario=impact');
  game.run(`globalThis.yelps=0;broichanCall.yelp=()=>{yelps++;return true;};
    globalThis.setImpactRunUp=y=>Object.assign(state.player,{x:125,y,facing:{x:0,y:-1},velocity:{x:0,y:0},wasSprinting:false});
    setImpactRunUp(1325);
    solids.push({id:'qa-impact-wall',type:'rect',x:80,y:1240,width:90,height:8});`);
  const shoe = game.run('state.player.carryingId');
  assert.ok(shoe);
  game.key('Shift');game.key('w');
  game.until('state.player.velocity.y>0',1,fps);
  game.keyUp('w');game.keyUp('Shift');
  assert.equal(game.run('state.player.impactRecovery'),0,'Hitting the wall during the run-up does not stun.');
  assert.equal(game.run('yelps'),0,'A short run-up cannot trigger the stun yelp.');
  assert.equal(game.run('state.player.carryingId'),shoe,'A short run-up cannot dislodge the shoe.');
  game.run('setImpactRunUp(1380)');
  game.key('Shift');game.key('w');
  game.until('state.player.impactRecovery>0',2,fps);
  game.keyUp('w');game.keyUp('Shift');
  assert.equal(game.run('yelps'),1,'A real stun starts exactly one yelp.');
  assert.equal(game.run('state.player.carryingId'),null,'The original impact/drop consequence is retained.');
  game.advance(.3,fps);assert.equal(game.run('yelps'),1,'Recovery and bounce must not repeat the sound.');
  game.until('state.player.impactRecovery===0',2,fps);assert.equal(game.run('yelps'),1);
  game.key('r', { shiftKey: true });game.keyUp('r');assert.equal(game.run('yelps'),1,'Restart must not replay an old impact.');
  game.run(`Object.assign(state.player,{x:125,y:1350,velocity:{x:0,y:0},wasSprinting:false});
    solids.push({id:'qa-walk-wall',type:'rect',x:80,y:1240,width:90,height:8});`);
  game.key('w');game.advance(1,fps);game.keyUp('w');
  assert.equal(game.run('state.player.impactRecovery'),0);
  assert.equal(game.run('yelps'),1,'An ordinary walking bump must not yelp.');
}

// Decode/play the bundled field recording; no oscillator may substitute for it.
const bytes=readFileSync(new URL('../assets/audio/dog-stun-yelp.wav',import.meta.url));
assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WAVE');
assert.equal(bytes.readUInt16LE(20),1);assert.equal(bytes.readUInt16LE(22),1);
assert.equal(bytes.readUInt32LE(24),48000);assert.equal(bytes.readUInt16LE(34),16);
assert.equal(bytes.readUInt32LE(40)/2/48000,BROICHAN_YELP.duration);
assert.ok(BROICHAN_YELP.duration<=.3,'The stun cue must remain a short yip.');
assert.equal(bytes.readInt16LE(44),0);assert.equal(bytes.readInt16LE(bytes.length-2),0,'Fades prevent cut-point clicks.');
let peak=0;for(let i=44;i<bytes.length;i+=2)peak=Math.max(peak,Math.abs(bytes.readInt16LE(i)));
assert.ok(peak>10000,'The recording must contain an audible yelp.');
const previous=globalThis.AudioContext,sources=[];
const node=()=>({connect(other){return other;}});
const decoded={duration:BROICHAN_YELP.duration};let fetches=0,decodes=0;
class AudioFixture {
  constructor(){this.currentTime=10;this.state='suspended';this.destination={};}
  resume(){this.state='running';return Promise.resolve();}
  createGain(){return {...node(),gain:{value:0}};}
  decodeAudioData(data){assert.deepEqual(Buffer.from(data),bytes);decodes++;return Promise.resolve(decoded);}
  createOscillator(){throw new Error('The real yelp must not synthesize an oscillator.');}
  createBufferSource(){const source={...node(),starts:[],stops:[],
    start(...args){this.starts.push(args);},stop(...args){this.stops.push(args);}};sources.push(source);return source;}
}
try {
  globalThis.AudioContext=AudioFixture;
  const fetchAudio=async url=>{assert.match(url,/dog-stun-yelp\.wav/);fetches++;
    return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
  const audio=createBroichanCallAudio({fetchAudio});
  assert.equal(audio.yelp(),false);assert.equal(sources.length,0,'Never queue a yelp while audio is locked.');
  await Promise.all([audio.unlock(),audio.unlock()]);
  assert.equal(fetches,1);assert.equal(decodes,1,'Concurrent input gestures share one decoded sample.');
  assert.equal(sources.length,0,'Loading/unlock must not replay a missed impact.');
  assert.equal(audio.yelp(),true);assert.equal(sources.length,1);
  const voice=sources[0];assert.equal(voice.buffer,decoded);assert.deepEqual(voice.starts,[[10]]);
  assert.equal(voice.loop??false,false,'One stun plays one recording, without looping.');
  audio.setMuted(true);assert.deepEqual(voice.stops.at(-1),[],'Master mute immediately stops the active yelp.');
  assert.equal(audio.yelp(),false);assert.equal(sources.length,1);
  audio.setMuted(false);assert.equal(audio.yelp(),true);
  audio.stop();assert.deepEqual(sources[1].stops.at(-1),[],'Pause/restart/hidden-tab stop cancels the recording.');
  await audio.unlock();assert.equal(fetches,1,'Restart/input must reuse the decoded recording.');
  let attempts=0;
  const retry=createBroichanCallAudio({fetchAudio:async url=>{if(++attempts===1)throw new Error('temporary load failure');return fetchAudio(url);}});
  await retry.unlock();assert.equal(retry.yelp(),false,'A missing recording does not substitute a fake yelp or block play.');
  await retry.unlock();assert.equal(retry.yelp(),true,'A later gesture retries failed loading.');retry.stop();
} finally {globalThis.AudioContext=previous;}
console.log('Stun yelp PASS: one real impact at 30/60/120 fps, no bounce/recovery/restart duplicates, walking bumps and carried-item drop; real WAV decode/play, shared loading/retry, mute/stop and no delayed playback.');
