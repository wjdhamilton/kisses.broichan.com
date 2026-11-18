import assert from 'node:assert/strict';
import { createCatSystem, updateCats, CAT_PROTOTYPE } from '../src/cat-system.js';
import { createGirlsEncounter, emitFart } from '../src/girls-encounter.js';
import { girlsScenario } from '../src/girls-scenario.js';
import { gameHarness } from './lib/game-harness.mjs';
import { circleTouchesSolid } from '../src/collision-geometry.js';

const chair={id:'chair',type:'rect',x:85,y:-40,width:30,height:20};
function fixture(id='dusky') {
  const cats=createCatSystem({cats:[{id,label:id,spawn:{x:100,y:0},initialTimer:99,
    speed:60,cuddleSpot:{x:0,y:0},preferredLocations:[],furnitureRestSpots:[
      {id:'chair',furnitureId:'chair',perch:{x:100,y:-30},accessPoints:[{x:100,y:0}]},
      {id:'safe',furnitureId:'safe',perch:{x:500,y:-30},accessPoints:[{x:500,y:0}]},
    ]}]});
  return {cats,cat:cats.cats[0],girls:createGirlsEncounter({...girlsScenario(),girls:[]})};
}
const hit=(f,options={})=>emitFart(f.girls,{origin:{x:0,y:-30},direction:{x:1,y:0},
  solids:[chair],cats:f.cats,...options});
for(const fps of [30,60,120]) for(const id of ['dusky','columbo','momo']) {
  const f=fixture(id);let voices=0,blocked=true;
  assert.equal(hit(f,{onCatMeow:cats=>voices+=cats.length}).emitted,true);
  assert.equal(voices,1);assert.equal(f.cat.fartReactionCount,1);assert.equal(f.cat.speech,'MIAOW!');
  const context={solids:[chair],canStand:()=>!blocked,planRoute:(_cat,target)=>[{...target}]};
  for(let frame=0;frame<fps;frame++) updateCats(f.cats,1/fps,context);
  assert.equal(f.cat.surface,'furniture','An occupied landing cannot teleport the cat to floor.');
  assert.equal(f.cat.pendingFartEscape,true);
  blocked=false;let speed=0;
  for(let frame=0;frame<fps*4&&(f.cat.surface!=='furniture'||f.cat.pendingFartEscape);frame++) {
    assert.ok(frame<fps*4,'Flight must make sustained progress.');
    const from={x:f.cat.x,y:f.cat.y};updateCats(f.cats,1/fps,context);
    speed=Math.max(speed,Math.hypot(f.cat.x-from.x,f.cat.y-from.y)*fps);
    assert.equal(circleTouchesSolid(f.cat.x,f.cat.y,f.cat.radius,chair),false);
  }
  assert.equal(f.cat.surface,'furniture','Flight reaches another actual perch.');
  assert.ok(speed>CAT_PROTOTYPE.fleeSpeed*.9);assert.equal(f.cat.activeFurnitureSpotIndex,1);
  assert.equal(f.cat.fartReactionCount,1,'Lingering gas cannot restart flight or repeat the meow.');
  assert.equal(f.cats.handledCatIds.length,0,'Farting gives no Lucy collection credit.');
}
for(const options of [
  {direction:{x:-1,y:0}},
  {solids:[chair,{id:'wall',type:'rect',x:45,y:-100,width:5,height:200}]},
]) {
  const f=fixture();hit(f,options);assert.equal(f.cat.fartReactionCount,0,'Wrong-facing or wall-blocked gas misses.');
}
{
  const f=fixture();f.girls.fartUnlocked=false;
  const result=hit(f,{automatic:true,origin:{x:100,y:100},radius:240,direction:{x:0,y:1}});
  assert.equal(f.cat.fartReactionCount,1,'The mega-fart reaches a perched cat without aiming.');
  assert.deepEqual(result.affected,[]);assert.equal(f.girls.fartUnlocked,false,
    'Hitting only a cat cannot count as reaching a Lego girl or unlock F.');
}
{
  const f=fixture();Object.assign(f.cat,{surface:'floor',x:100,y:0,mode:'wandering'});
  hit(f,{origin:{x:0,y:0}});updateCats(f.cats,1/60,{canStand:()=>true,planRoute:(_cat,target)=>[{...target}]});
  assert.equal(f.cat.fartReactionCount,1);assert.equal(f.cat.fleeingFromPlayer,true);
  assert.ok(f.cat.x>100,'A floor cat also meows and makes a physical escape.');
}
for(const state of [{reservedByLucy:true},{callAttention:true},{mode:'being-collected'},
  {mode:'carried',carriedBy:'lucy',surface:'carried'},{mode:'cuddling-in-room'},{mode:'busy-in-room',busy:true}]) {
  const f=fixture();Object.assign(f.cat,state);const before={mode:f.cat.mode,carriedBy:f.cat.carriedBy,busy:f.cat.busy,reservedByLucy:f.cat.reservedByLucy};
  let meows=0;hit(f,{automatic:true,onCatMeow:cats=>meows+=cats.length});
  assert.equal(meows,1,'Owned and delivered cats still miaow when reached.');
  assert.equal(f.cat.speech,'MIAOW!');assert.equal(f.cat.pendingFartEscape,true);
  updateCats(f.cats,1/60,{});
  assert.deepEqual({mode:f.cat.mode,carriedBy:f.cat.carriedBy,busy:f.cat.busy,reservedByLucy:f.cat.reservedByLucy},before,
    'The immediate protest must preserve Lucy ownership and delivered-cat work; escape waits for safe release.');
}
{
  const f=fixture();f.girls.fartUnlocked=false;assert.equal(hit(f).emitted,false);
  assert.equal(f.cat.fartReactionCount,0,'Locked F cannot scare cats or bypass the first automatic fart.');
}

// Actual ordinary post-chapter F input: choose a clear approach from the live
// cat perch and real bum anchors, retaining the full cast and household work.
for(const fps of [30,60,120]) {
  const game=await gameHarness('?stage=stealth');
  game.run(`globalThis.meowCount=0;stiltonAudio.meow=count=>{meowCount+=count;return true};
    globalThis.catFartTarget=state.cats.cats.find(cat=>cat.surface==='furniture');
    catFartTarget.activityTimer=99;
    globalThis.originalFurniture=activeCatFurnitureSpot(catFartTarget).furnitureId;
    {
      const perch=activeCatFurnitureSpot(catFartTarget).perch;
      const positions=Array.from({length:24},(_,index)=>({x:perch.x+Math.cos(index*Math.PI/12)*100,
        y:perch.y+Math.sin(index*Math.PI/12)*100}));
      const point=positions.find(p=>canStandAt(p.x,p.y,state.player.radius)&&!dynamicBlockerAt(state.player,p));
      if(!point)throw new Error('A clear cat approach is required');
      Object.assign(state.player,point,{facing:{x:(perch.x-point.x)/100,y:(perch.y-point.y)/100},
        velocity:{x:0,y:0},action:null});
    }`);
  const household=game.json('state.looseItems.map(item=>[item.id,item.state,item.ownerId])');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  assert.ok(game.run('meowCount')>0,`Real ordinary F emits a cat meow at ${fps} fps: `+game.run('JSON.stringify({player:state.player,gas:state.girls.gasClouds,cat:catFartTarget,phase:state.legoChapter?.phase})'));
  assert.ok(game.run('catFartTarget.fartReactionCount')>0);
  assert.equal(game.run('state.player.fartFright'),null,'A cat reached by the gas counts as a target.');
  game.run('setControlsOpen(true)');const paused=game.json('catFartTarget');game.advance(2,fps);
  assert.deepEqual(game.json('catFartTarget'),paused,'Controls freezes the flee and avoided-perch timer.');
  game.run('setControlsOpen(false)');
  game.until('catFartTarget.surface==="floor"||activeCatFurnitureSpot(catFartTarget)?.furnitureId!==originalFurniture',5,fps);
  assert.deepEqual(game.json('state.looseItems.map(item=>[item.id,item.state,item.ownerId])'),household);
  game.run('resetGame()');assert.ok(game.run('state.cats.cats.every(cat=>!cat.fartAvoid&&!cat.pendingFartEscape&&!cat.fartReactionCount)'));
}
console.log('Cat fart PASS: all cats, loud one-shot meow, directed/radial reach and walls, safe get-down, blocked recovery, fast flight to another perch, Lucy/busy ownership, F gate, ordinary input, pause/restart at 30/60/120 fps.');

{
 const game=await gameHarness('?scenario=girls&position=cat-fart');
 game.run('globalThis.qaMeows=0;stiltonAudio.meow=count=>{qaMeows+=count;return true}');
 game.key('f');game.advance(.5);game.keyUp('f');assert.ok(game.run('qaMeows')>0,'The focused inspection uses real F input and shared cat flight.');
}
