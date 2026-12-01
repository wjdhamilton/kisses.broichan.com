import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { REVEAL_TIME } from '../src/broichan-actions.js';

const request="I'm no usin' some foreign hoover, Broichan! Away and get me the Dyson";
for(const search of ['?stage=stealth','?scenario=stealth']) for(const fps of [30,60,120]) {
  const game=await gameHarness(search);
  game.advance(.1,fps);
  if(search.includes('stage')) game.run(`{
    const pa=state.family.pa;
    const candidates=Array.from({length:24},(_,i)=>({x:pa.x+Math.cos(i*Math.PI/12)*65,y:pa.y+Math.sin(i*Math.PI/12)*65}));
    const point=candidates.find(p=>canStandAt(p.x,p.y,state.player.radius));
    if(!point) throw new Error('Pa needs a clear B approach.');
    const d=Math.hypot(pa.x-point.x,pa.y-point.y);
    Object.assign(state.player,point,{facing:{x:(pa.x-point.x)/d,y:(pa.y-point.y)/d},velocity:{x:0,y:0},action:null});
  }`);
  game.key('b');game.advance(REVEAL_TIME+.1,fps);game.keyUp('b');
  assert.equal(game.run('state.family.pa.recruited'),true);
  assert.equal(game.run('state.family.pa.speech'),request,'Use James’s exact dialogue.');
  assert.equal(game.run('state.status'),'mission-cue');
  assert.equal(game.run('state.cameraCue.kind'),'retrieval');
  assert.equal(game.run('state.bedroomStealth.locationCueShown'),true);
  const item=game.json('state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id)');
  assert.deepEqual(game.json('state.cameraCue.target'),item.position,'Show the actual Dyson, not an arbitrary bedroom centre.');
  assert.equal(item.label,'Dyson cordless hoover');
  assert.equal(item.type,'vacuum');
  game.run('updateHud()');
  assert.equal(game.element('#status-text').textContent, request);
  assert.equal(game.element('#mission-strip').hidden, true, 'Hide the hints during Pa’s dialogue.');
  assert.equal(game.element('#mission-hint-button').disabled,true);
  const snapshot=()=>game.json(`({player:state.player,
    family:state.family,james:state.james,girls:state.girls,cats:state.cats})`);
  const before=snapshot();
  const cue = game.json('state.cameraCue');
  const cameraView = () => game.json('viewFor({width:1000,height:800,ratio:1})');
  const firstView = cameraView();
  assert.equal(cue.prePanSeconds, 5, 'Pa’s instruction gets five seconds before the camera moves.');
  game.advance(cue.prePanSeconds - cue.elapsed - 1 / fps, fps);
  assert.deepEqual(cameraView(), firstView, 'The camera stays in the lobby for the whole reading pause.');
  game.run('updateHud()');
  assert.equal(game.element('#status-text').textContent, request, 'Pa’s full line stays visible before the pan.');
  game.advance(cue.panSeconds / 2 + 1 / fps, fps);
  assert.notDeepEqual(cameraView(), firstView, 'The camera starts moving after the reading pause.');
  game.advance(cue.panSeconds / 2, fps);
  const view = cameraView();
  assert.ok(Math.abs(item.position.x*view.scale+view.offsetX-500)<1e-6);
  assert.ok(Math.abs(item.position.y*view.scale+view.offsetY-400)<1e-6);
  game.key('w');game.advance(.5,fps);game.keyUp('w');
  assert.deepEqual(snapshot(),before,'The tour freezes actors, mouth ownership, pressure and visitor time.');
  game.advance(3.5, fps);game.run('updateHud()');
  assert.equal(game.element('#status-text').textContent, request, 'The full line stays visible during the hold.');
  assert.equal(game.element('#mission-strip').hidden, true, 'The hints stay out of the way for the camera hold.');
  assert.equal(game.run('state.cameraCue.kind'), 'retrieval');
  game.key('h');game.keyUp('h');
  const elapsed=game.run('state.cameraCue.elapsed');game.advance(1,fps);
  assert.equal(game.run('state.cameraCue.elapsed'),elapsed,'Controls pause the tour too.');
  game.key('h');game.keyUp('h');
  game.until("state.status==='playing'", 8, fps);
  assert.equal(game.run('state.cameraCue'),null);
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'),{x:before.player.x,y:before.player.y});
  assert.equal(game.run('state.family.hoover.mode'),'off');
  game.run('updateHud()');
  assert.equal(game.element('#mission-strip').hidden, false, 'Restore the hints when play resumes.');
  assert.match(game.element('#mission-hint').textContent,/Walk into a highlighted opening.*hide/);
  assert.equal(game.element('#mission-hint-button').textContent,'Show Dyson');
  assert.equal(game.element('#mission-hint-button').hidden,false);
  // A recovery cue must follow the dropped position rather than the original.
  game.run(`{const i=state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id);
    i.position={x:i.position.x+8,y:i.position.y};state.bedroomStealth.objectDropped=true;}`);
  game.element('#mission-hint-button').listeners.click();
  assert.equal(game.run('state.cameraCue.target.x'),item.position.x+8);
  assert.equal(game.run('state.cameraCue.prePanSeconds'), 0, 'Show Dyson replays the tour directly.');
  game.until("state.status==='playing'", 8, fps);
  game.run('updateBedroomMission();updateHud()');
  assert.equal(game.run('state.cameraCue'),null,'Normal updates must not replay the introduction.');
  game.key('r', { shiftKey: true });game.keyUp('r');
  assert.equal(game.run('state.bedroomStealth.locationCueShown'),false);
}

const text=[],arcs=[];
const drawing=new Proxy({}, {get:(_target,key)=>key==='fillText'?(value)=>text.push(value)
  :key==='measureText'?value=>({width:String(value).length*7})
  :key==='createRadialGradient'?()=>({addColorStop(){}})
  :key==='arc'?(...args)=>arcs.push(args):()=>{}});
const game=await gameHarness('?scenario=stealth',{drawing});
game.run(`{
  state.bedroomStealth.phase = 'retrieving';
  const hide=concealmentById.get('lucy-daybed-under');
  Object.assign(state.player,{x:hide.entryPoint.x,y:hide.entryRegion.y+10,velocity:{x:0,y:0}});
}`);
assert.equal(game.run('nearbyHidingZone().id'),'lucy-daybed-under');
game.run("concealmentById.get('lucy-daybed-under').entryBlocked=true");
assert.equal(game.run('nearbyHidingZone()'),null,'Blocked entrances must not advertise hiding.');
game.run("concealmentById.get('lucy-daybed-under').entryBlocked=false");
game.run('draw()');
assert.ok(text.includes('MOVE IN TO HIDE'),'A prominent nearby prompt must use the real hiding entrance.');
assert.ok(!text.includes('C • HIDE') && !text.includes('C • HIDE HERE'), 'Retrieval prompts use movement alone.');
game.advance(.2);
assert.equal(game.run('state.player.crawlSpaceId'),null,'An idle player does not enter the crawlspace.');
game.key('s');game.advance(.2);game.keyUp('s');
assert.equal(game.run('state.player.crawlSpaceId'),'lucy-daybed-under');
assert.equal(game.run('nearbyHidingZone()'),null,'Already-hidden Broichan needs no entry prompt.');
game.run(`state.player.crawlSpaceId=null;Object.assign(state.player,{x:125,y:1725});`);
assert.equal(game.run('nearbyHidingZone()'),null,'Ordinary floor must not advertise imaginary hiding.');
// The world, carrying and HUD use the same configurable token drawing.
arcs.length=0;
game.run('drawItemToken(state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id))');
assert.equal(arcs.length,2,'The motor and filter must render, rather than falling back to a placeholder rectangle.');
assert.ok(arcs.every(([x,y,r])=>Math.hypot(x,y)+r<=9),'The greybox silhouette must fit the existing item radius.');
arcs.length=0;
game.run('drawItemToken(state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id),true)');
assert.equal(arcs.length,2,'The mouth/Pa compact token must retain the same silhouette.');
text.length=0;
game.run("state.family.pa.arrived=true;state.family.hoover.mode='operating';draw()");
assert.ok(text.includes('DYSON ON · STEP IN TO BARK'),'Pa must visibly use the delivered Dyson silhouette.');
console.log('Dyson guidance PASS: exact Pa request, hidden hints during dialogue, actual-object camera pan/return, pressure/actor/pause safety, replay at dropped location, one-shot/restart, and movement-only hiding guidance at 30/60/120 fps.');
