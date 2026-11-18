import assert from 'node:assert/strict';
import { FART_FRIGHT, startFartFright, updateFartFright, fartFrightPose } from '../src/fart-fright.js';
import { gameHarness } from './lib/game-harness.mjs';

for (const fps of [30,60,120]) {
  const player={x:0,y:0,facing:{x:1,y:0},velocity:{x:0,y:0},carryingId:'owned-book'};
  startFartFright(player);updateFartFright(player,1/fps,{ready:false});
  assert.equal(player.fartFright.pending,true,'An airborne/protected fart waits for safe floor.');
  assert.deepEqual([player.x,player.y],[0,0]);
  let moves=0;
  for(let frame=0;frame<fps*3&&player.fartFright;frame++) {
    updateFartFright(player,1/fps,{canTraverse:()=>false,move:()=>moves++});
  }
  assert.equal(moves,0,'A blocked chase turns on the spot instead of crossing a solid.');
  assert.equal(player.fartFright,null,'A blocked reaction still ends locally.');
  assert.equal(player.carryingId,'owned-book');

  const game=await gameHarness('?stage=stealth&story=on');
  game.run(`while(state.story.active)skipStory();
    globalThis.frightTargets=[...humanActors(),...state.cats.cats];
    globalThis.clearance=p=>Math.min(...frightTargets.map(actor=>Math.hypot(actor.x-p.x,actor.y-p.y)));
    globalThis.frightFloor=layers.architecture.floorZones.flatMap(zone=>{
      const r=zone.rect;return r?[{x:r.x+r.width/2,y:r.y+r.height/2},
        {x:r.x+60,y:r.y+60},{x:r.x+r.width-60,y:r.y+r.height-60}]:[];
    }).filter(p=>canStandAt(p.x,p.y,state.player.radius)&&clearance(p)>320)
      .sort((a,b)=>clearance(b)-clearance(a))[0];
    if(!frightFloor)throw new Error('A real empty floor area is required');
    Object.assign(state.player,frightFloor,{facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
    globalThis.carried=state.looseItems.find(item=>item.state==='loose'&&!item.ownerId);
    if(!carried||!claimItem(state.player,carried,'player'))throw new Error('A real owned prop is required');`);
  const ownership=game.json('state.looseItems.map(item=>[item.id,item.state,item.ownerId])');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  assert.equal(game.run('state.player.fartFrightCount'),1,'A real untargeted F starts one reaction.');
  assert.equal(game.run('playerVisualPose().kind'),'fright');
  const pause=()=>game.json('({player:state.player,time:state.animationTime,chapter:state.legoChapter})');
  game.run('setControlsOpen(true)');const controls=pause();game.advance(3,fps);
  assert.deepEqual(pause(),controls,'Controls freezes fright, tail chase and cloud age.');
  game.run('setControlsOpen(false);document.hidden=true;onGameVisibilityChange()');
  const hidden=pause();game.advance(3,fps);assert.deepEqual(pause(),hidden);
  game.run('document.hidden=false;onGameVisibilityChange()');
  assert.equal(game.run("replayCurrentStory('family')"),true);
  const story=pause();game.advance(3,fps);assert.deepEqual(pause(),story,'Story replay cannot advance the reaction.');
  game.run('skipStory();setFurnitureEditing(true)');const editor=pause();game.advance(3,fps);
  assert.deepEqual(pause(),editor,'Furniture editing freezes the reaction.');game.run('setFurnitureEditing(false)');
  game.advance(.35,fps);assert.equal(game.run('playerVisualPose().kind'),'tail-chase');
  const count=game.run('state.player.fartFrightCount');
  game.key('f',{repeat:true});game.keyUp('f');assert.equal(game.run('state.player.fartFrightCount'),count);
  let distance=0;
  const speed=Math.PI*2*FART_FRIGHT.turns*FART_FRIGHT.radius/FART_FRIGHT.chaseSeconds;
  for(let frame=0;frame<fps*3&&game.run('Boolean(state.player.fartFright)');frame++) {
    const before=game.json('({x:state.player.x,y:state.player.y})');game.advance(1/fps,fps);
    const after=game.json('({x:state.player.x,y:state.player.y})'),step=Math.hypot(after.x-before.x,after.y-before.y);
    distance+=step;assert.ok(step<=speed/fps+.001,'Every chase frame is continuous, never a teleport.');
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true);
  }
  assert.ok(distance>50,'The dog physically chases his tail rather than only changing a label.');
  assert.equal(game.run('state.player.fartFright'),null);
  assert.deepEqual(game.json('state.looseItems.map(item=>[item.id,item.state,item.ownerId])'),ownership,
    'The reaction cannot drop, scatter, pick up or store household items.');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  assert.ok(game.run('state.player.fartFright'));
  game.key('w');assert.equal(game.run('state.player.fartFright'),null,'A fresh movement press settles him immediately.');
  game.advance(.1,fps);game.keyUp('w');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  game.key('R',{shiftKey:true});game.keyUp('R');
  assert.equal(game.run('state.player.fartFright'),null);assert.equal(game.run('state.player.fartFrightCount'),0);

  const first=await gameHarness('?stage=lego&story=off');
  first.run(`Object.assign(state.player,{x:160,y:300,facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
    Object.assign(state.legoChapter,{phase:'return',returnRemaining:.001,progress:1});`);
  first.key('f');first.advance(.05,fps);first.keyUp('f');
  assert.equal(first.run('state.legoChapter.automaticFarts'),1,'A missed first fart still happens automatically.');
  assert.equal(first.run('state.girls.fartUnlocked'),false);assert.equal(first.run('state.legoChapter.phase'),'retry');
  assert.equal(first.run('state.player.fartFrightCount'),1,'An untargeted automatic fart also startles him.');
  first.advance(2.1,fps);assert.equal(first.run('state.player.fartFright'),null);
  assert.equal(first.run('state.girls.fartUnlocked'),false,'A tail chase cannot unlock F or complete the chapter.');
}
console.log('Fart fright PASS: real untargeted F/automatic events, fright and checked tail chase, blocked/protected recovery, ownership, movement cancel, pause/edit/replay/hidden, repeat/restart and first-fart gates at 30/60/120 fps.');
