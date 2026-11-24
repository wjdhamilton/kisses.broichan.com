import assert from 'node:assert/strict';
import { FART_FRIGHT, startFartFright, updateFartFright, fartFrightPose } from '../src/fart-fright.js';
import { gameHarness } from './lib/game-harness.mjs';
import { drawBroichanBody, broichanAnchors } from '../src/broichan-renderer.js';

// Record the actual drawn paw ellipses after Canvas transforms. A pose field
// alone cannot prove that the planted-leg renderer lets the feet leave ground.
function drawing(player,pose) {
  let matrix=[1,0,0,1,0,0];const stack=[],paws=[];
  const multiply=([a,b,c,d,e,f])=>{const[g,h,i,j,k,l]=matrix;
    matrix=[g*a+i*b,h*a+j*b,g*c+i*d,h*c+j*d,g*e+i*f+k,h*e+j*f+l];};
  const methods={save(){stack.push([...matrix]);},restore(){matrix=stack.pop();},
    translate(x,y){multiply([1,0,0,1,x,y]);},scale(x,y){multiply([x,0,0,y,0,0]);},
    rotate(a){multiply([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},
    ellipse(x,y,rx,ry){if(rx!==3.2||ry!==2.05)return;const[a,b,c,d,e,f]=matrix;
      paws.push({x:a*x+c*y+e,y:b*x+d*y+f,facing:Math.atan2(b,a)});}};
  const ctx=new Proxy(methods,{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
  const anchors=drawBroichanBody(ctx,{player,pose,time:0});
  assert.deepEqual(anchors,broichanAnchors(player,pose,0),'Carried items use the same moving head as the drawing.');
  assert.equal(paws.length,4);assert.equal(stack.length,0);
  return {paws,anchors};
}
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
  const sample=age=>{const player={x:100,y:100,radius:12,facing:{x:Math.cos(heading),y:Math.sin(heading)},velocity:{x:0,y:0}};
    startFartFright(player);updateFartFright(player,age);return {player,pose:fartFrightPose(player)};};
  const lead=sample(.07),head=drawing(lead.player,lead.pose).anchors;
  assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(head.bodyDirection.y,head.bodyDirection.x)-heading),
    Math.cos(Math.atan2(head.bodyDirection.y,head.bodyDirection.x)-heading)))<1e-8,'The head turns before the body.');
  assert.ok(Math.acos(Math.min(1,head.bodyDirection.x*head.noseDirection.x+head.bodyDirection.y*head.noseDirection.y))>.8,
    'The drawn muzzle already looks around while the body still faces forwards.');
  for(const age of [.12,.22,.32]) {
    const {player,pose}=sample(age),air=drawing(player,pose),floor=drawing(player,{...pose,hopHeight:0,arcOffset:{x:0,y:0}});
    for(let i=0;i<4;i++) {
      assert.ok(Math.abs(air.paws[i].x-floor.paws[i].x-pose.arcOffset.x)<1e-8);
      assert.ok(Math.abs(air.paws[i].y-floor.paws[i].y-pose.arcOffset.y+pose.hopHeight)<1e-8,
        'Every drawn paw follows the same airborne rise and curved flight, rather than staying planted.');
    }
    if(age===.22) {
      const normal={x:-air.anchors.bodyDirection.y,y:air.anchors.bodyDirection.x};
      assert.ok(Math.abs((floor.anchors.bum.x-player.x)*normal.x+(floor.anchors.bum.y-player.y)*normal.y)>2,
        'The drawn spine curls into the turn instead of rotating as a straight plank.');
    }
  }
  const landed=sample(.34),view=drawing(landed.player,landed.pose);
  assert.equal(landed.pose.airborne,0);assert.equal(landed.pose.hopHeight,0);assert.equal(landed.pose.headLead,0);
  const stance=drawing(landed.player,{kind:'fright',amount:1}).paws;
  for(let i=0;i<4;i++)assert.ok(Math.hypot(view.paws[i].x-stance[i].x,view.paws[i].y-stance[i].y)<1e-8,
    'All four feet regain their normal planted stance together on landing.');
  for(const paw of view.paws)assert.ok(Math.cos(paw.facing-heading)>.99,'Every paw lands with his original heading after one full turn.');
}

for (const fps of [30,60,120]) {
  const player={x:0,y:0,facing:{x:1,y:0},velocity:{x:0,y:0},carryingId:'owned-book'};
  let yelps=0;const onStart=()=>yelps++;
  startFartFright(player);updateFartFright(player,1/fps,{ready:false,onStart});
  assert.equal(yelps,0,'A protected pending reaction has not started its yelp.');
  assert.equal(player.fartFright.pending,true,'An airborne/protected fart waits for safe floor.');
  assert.deepEqual([player.x,player.y],[0,0]);
  let turn=0, previousAngle=0, maxHeight=0, frames=0;
  for(let frame=0;frame<fps*3&&player.fartFright;frame++) {
    updateFartFright(player,1/fps,{onStart});frames++;
    const angle=Math.atan2(player.facing.y,player.facing.x);
    turn+=Math.abs(Math.atan2(Math.sin(angle-previousAngle),Math.cos(angle-previousAngle)));
    previousAngle=angle;maxHeight=Math.max(maxHeight,fartFrightPose(player)?.hopHeight??0);
    assert.deepEqual([player.x,player.y],[0,0],'The hop never moves his collision body into furniture or characters.');
  }
  assert.ok(Math.abs(turn-Math.PI*2)<1e-8,'Exactly one full turn restores his original heading, without repeated circling.');
  assert.ok(maxHeight>FART_FRIGHT.hopHeight*.9,'The turn has a visible little hop.');
  assert.ok(frames/fps<.65,'The whole reaction is brief.');
  assert.equal(player.fartFright,null,'The reaction ends locally even in a confined space.');
  assert.equal(yelps,1,'Only the transition into the fright sounds, never subsequent animation frames.');
  assert.equal(player.carryingId,'owned-book');

  const game=await gameHarness('?stage=stealth&story=on');
  game.run(`skipStory();
    globalThis.frightYelps=0;globalThis.frightAudio=[];
    broichanCall.yelp=()=>{frightYelps++;frightAudio.push(['yip',state.animationTime]);return true;};
    stiltonAudio.toot=()=>{frightAudio.push(['short fart',state.animationTime]);return true;};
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
  assert.equal(game.run('frightYelps'),1,'The real untargeted F starts one short yelp.');
  const sounds = game.json('frightAudio');
  assert.deepEqual(sounds.map(([name]) => name), ['short fart', 'yip'], 'The untargeted manual fart plays both recordings once.');
  assert.equal(sounds[0][1], sounds[1][1], 'The short fart and startled yip start on the same simulation frame.');
  const fartHeading=game.json('state.girls.gasClouds.at(-1).direction');
  assert.equal(game.run('playerVisualPose().kind'),'fright');
  const pause=()=>game.json('({player:state.player,time:state.animationTime,chapter:state.legoChapter})');
  game.run('setControlsOpen(true)');const controls=pause();game.advance(3,fps);
  assert.deepEqual(pause(),controls,'Controls freezes the startled hop and cloud age.');
  game.run('setControlsOpen(false);document.hidden=true;onGameVisibilityChange()');
  const hidden=pause();game.advance(3,fps);assert.deepEqual(pause(),hidden);
  game.run('document.hidden=false;onGameVisibilityChange()');
  assert.equal(game.run("state.story.seen.push('finish:intro');replayCurrentStory('finish')"),true);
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
  assert.ok(game.run('state.player.facing.x')>.99,'The full turn restores his original heading.');
  const landedHeading=game.json('state.player.facing');
  assert.ok(Math.hypot(landedHeading.x-fartHeading.x,landedHeading.y-fartHeading.y)<1e-8,
    'After the real directed fart he lands facing the same way as its plume, rather than away from it.');
  assert.equal(game.run('state.player.fartFright'),null);
  assert.equal(game.run('frightYelps'),1,'Pause, replay, input repeats and landing cannot repeat the yelp.');
  assert.deepEqual(game.json('frightAudio'), sounds, 'Pause and replay do not reschedule either paired recording.');
  assert.deepEqual(game.json('state.looseItems.map(item=>[item.id,item.state,item.ownerId])'),ownership,
    'The reaction cannot drop, scatter, pick up or store household items.');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  assert.ok(game.run('state.player.fartFright'));
  game.key('w');assert.equal(game.run('state.player.fartFright'),null,'A fresh movement press settles him immediately.');
  game.advance(.1,fps);game.keyUp('w');
  game.key('f');game.advance(.4,fps);game.keyUp('f');
  game.key('R',{shiftKey:true});game.keyUp('R');
  assert.equal(game.run('state.player.fartFright'),null);assert.equal(game.run('state.player.fartFrightCount'),0);
  assert.equal(game.run('frightYelps'),3,'Restart cannot sound an old fright.');

  const first=await gameHarness('?stage=lego&story=off');
  first.run(`globalThis.frightYelps=0;broichanCall.yelp=()=>{frightYelps++;return true;};
    Object.assign(state.player,{x:160,y:300,facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
    Object.assign(state.legoChapter,{phase:'return',returnRemaining:.001,progress:1});`);
  first.key('f');first.advance(.05,fps);first.keyUp('f');
  assert.equal(first.run('state.legoChapter.automaticFarts'),1,'A missed first fart still happens automatically.');
  assert.equal(first.run('state.girls.fartUnlocked'),false);assert.equal(first.run('state.legoChapter.phase'),'retry');
  assert.equal(first.run('state.player.fartFrightCount'),1,'An untargeted automatic fart also startles him.');
  assert.equal(first.run('frightYelps'),1,'The missed automatic fart also has its short yelp.');
  first.advance(2.1,fps);assert.equal(first.run('state.player.fartFright'),null);
  assert.equal(first.run('state.girls.fartUnlocked'),false,'The startled hop cannot unlock F or complete the chapter.');
}
console.log('Fart fright PASS: real untargeted F/automatic events, one brief full turn landing toward the plume, confined/protected recovery, ownership, movement cancel, pause/edit/replay/hidden, repeat/restart and first-fart gates at 30/60/120 fps.');
