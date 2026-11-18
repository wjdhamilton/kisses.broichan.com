import assert from 'node:assert/strict';
import { FART_FRIGHT, startFartFright, updateFartFright, fartFrightPose } from '../src/fart-fright.js';
import { gameHarness } from './lib/game-harness.mjs';

for (const fps of [30,60,120]) {
  const player={x:0,y:0,facing:{x:1,y:0},velocity:{x:0,y:0},carryingId:'owned-book'};
  startFartFright(player);updateFartFright(player,1/fps,{ready:false});
  assert.equal(player.fartFright.pending,true,'An airborne/protected fart waits for safe floor.');
  assert.deepEqual([player.x,player.y],[0,0]);
  let turn=0, previousAngle=0, maxHeight=0, frames=0;
  for(let frame=0;frame<fps*3&&player.fartFright;frame++) {
    updateFartFright(player,1/fps);frames++;
    const angle=Math.atan2(player.facing.y,player.facing.x);
    turn+=Math.abs(Math.atan2(Math.sin(angle-previousAngle),Math.cos(angle-previousAngle)));
    previousAngle=angle;maxHeight=Math.max(maxHeight,fartFrightPose(player)?.hopHeight??0);
    assert.deepEqual([player.x,player.y],[0,0],'The hop never moves his collision body into furniture or characters.');
  }
  assert.ok(Math.abs(turn-Math.PI)<1e-8,'One half turn looks behind him, with no full circles.');
  assert.ok(maxHeight>FART_FRIGHT.hopHeight*.9,'The turn has a visible little hop.');
  assert.ok(frames/fps<.65,'The whole reaction is brief.');
  assert.equal(player.fartFright,null,'The reaction ends locally even in a confined space.');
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
  assert.deepEqual(pause(),controls,'Controls freezes the startled hop and cloud age.');
  game.run('setControlsOpen(false);document.hidden=true;onGameVisibilityChange()');
  const hidden=pause();game.advance(3,fps);assert.deepEqual(pause(),hidden);
  game.run('document.hidden=false;onGameVisibilityChange()');
  assert.equal(game.run("replayCurrentStory('family')"),true);
  const story=pause();game.advance(3,fps);assert.deepEqual(pause(),story,'Story replay cannot advance the reaction.');
  game.run('skipStory();setFurnitureEditing(true)');const editor=pause();game.advance(3,fps);
  assert.deepEqual(pause(),editor,'Furniture editing freezes the reaction.');game.run('setFurnitureEditing(false)');
  game.advance(.35,fps);assert.equal(game.run('playerVisualPose().phase'),'look');
  const count=game.run('state.player.fartFrightCount');
  game.key('f',{repeat:true});game.keyUp('f');assert.equal(game.run('state.player.fartFrightCount'),count);
  const position=game.json('({x:state.player.x,y:state.player.y})');
  for(let frame=0;frame<fps*3&&game.run('Boolean(state.player.fartFright)');frame++) {
    game.advance(1/fps,fps);
    assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'),position,'The quick look stays on his safe floor position.');
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'),true);
  }
  assert.ok(game.run('state.player.facing.x')<-.99,'He actually faces behind his original heading.');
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
  assert.equal(first.run('state.girls.fartUnlocked'),false,'The startled hop cannot unlock F or complete the chapter.');
}
console.log('Fart fright PASS: real untargeted F/automatic events, one brief hopping half turn, confined/protected recovery, ownership, movement cancel, pause/edit/replay/hidden, repeat/restart and first-fart gates at 30/60/120 fps.');
