import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { LEVEL_DATA } from '../src/level-data.js';
import * as geometry from '../src/collision-geometry.js';
import * as movement from '../src/movement-physics.js';
import * as crawl from '../src/crawl-physics.js';
import * as collision from '../src/collision-response.js';
import * as pressure from '../src/pressure-model.js';
import * as restricted from '../src/restricted-wing.js';
import * as actions from '../src/broichan-actions.js';
import * as locomotion from '../src/broichan-locomotion.js';
import * as renderer from '../src/broichan-renderer.js';
import * as input from '../src/movement-input.js';
import { createBumtacheAudio } from '../src/bumtache-audio.js';
import { createBroichanCallAudio } from '../src/broichan-call-audio.js';
import * as jamesRecruitment from '../src/james-recruitment.js';
import * as itemOwnership from '../src/item-ownership.js';
import * as jamesScenario from '../src/james-scenario.js';
import * as jamesRenderer from '../src/james-renderer.js';
import * as girlsEncounter from '../src/girls-encounter.js';
import * as girlsScenario from '../src/girls-scenario.js';
import * as girlsRenderer from '../src/girls-renderer.js';
import * as catSystem from '../src/cat-system.js';
import * as catsScenario from '../src/cats-scenario.js';
import * as catRenderer from '../src/cat-renderer.js';
import * as familySystem from '../src/family-system.js';
import * as familyScenario from '../src/family-scenario.js';
import * as familyRenderer from '../src/family-renderer.js';
import * as lornaHousehold from '../src/lorna-household.js';
import * as livingRoomFurniture from '../src/living-room-furniture.js';
import * as livingRoomMission from '../src/living-room-mission.js';
import * as livingRoomRenderer from '../src/living-room-renderer.js';
import * as cameraZoom from '../src/camera-zoom.js';
import * as playabilityOverrides from '../src/playability-overrides.js';
import * as furniturePlacements from '../src/furniture-placements.js';
import * as furnitureEditor from '../src/furniture-editor.js';
import { DEFAULT_PLACEMENTS } from '../src/furniture-defaults.js';

// Run the actual game functions offline with a minimal DOM. This is an
// automated engine regression, separate from the browser play record.
const drawing = new Proxy({}, {get: () => () => {}});
const elements = new Map();
const windowListeners = new Map();
const savedSettings = new Map([['kisses-movement-tuning-v1', JSON.stringify({woodFriction:1, lornaEnabled:false})]]);
const element = id => {
  if (!elements.has(id)) elements.set(id, {
    hidden:true, style:{}, dataset:{}, classList:{toggle(){}}, textContent:'',
    listeners:{}, setAttribute(){}, addEventListener(type, callback){this.listeners[type]=callback;}, getContext:()=>drawing,
    getBoundingClientRect:()=>({width:1000,height:800}),
  });
  return elements.get(id);
};
const sandbox = vm.createContext({
  LEVEL_DATA, DEFAULT_PLACEMENTS, ...geometry, ...movement, ...crawl, ...collision, ...pressure, ...restricted,
  ...actions, ...locomotion, ...renderer, ...input, createBumtacheAudio, createBroichanCallAudio,
  ...jamesRecruitment, ...itemOwnership, ...jamesScenario, ...jamesRenderer,
  ...girlsEncounter, ...girlsScenario, ...girlsRenderer, ...catSystem, ...catsScenario, ...catRenderer,
  ...cameraZoom, ...familySystem, ...familyScenario, ...familyRenderer, ...lornaHousehold,
  ...livingRoomFurniture, ...livingRoomMission, ...livingRoomRenderer,
  ...playabilityOverrides, ...furniturePlacements, ...furnitureEditor,
  URLSearchParams, performance:{now:()=>0}, requestAnimationFrame(){},
  window:{location:{search:''},addEventListener:(type, callback)=>windowListeners.set(type, callback), localStorage:{getItem:key=>savedSettings.get(key),setItem:(key,value)=>savedSettings.set(key,value)}},
  document:{querySelector:element,querySelectorAll:()=>[]},
});
const source = readFileSync(new URL('../src/game.js',import.meta.url),'utf8')
  .replace(/^import [\s\S]*? from "[^"]+";\n/gm,'');
vm.runInContext(source,sandbox);
const run = text => vm.runInContext(text,sandbox);
run(`function finishOpening() {
  controlsPanel.hidden=true;
  for (let frame=0;frame<25*60 && state.status==='opening';frame++) update(1/60);
  if (state.status!=='playing') throw new Error('Ordinary opening did not hand control to Broichan');
}`);
assert.equal(run('SHAPES.wall'), '#ffffff', 'The rendered house walls must be white.');
assert.equal(run('state.camera.x'), run('state.player.x'), 'The initial camera must centre on Broichan horizontally.');
assert.equal(run('state.camera.y'), run('state.player.y'), 'The initial camera must centre on Broichan vertically.');
run('finishOpening()');
run('viewFor({width:1000,height:800,ratio:1})');
assert.equal(run('state.camera.x'), run('state.player.x'), 'The initial rendered view must keep Broichan centred horizontally.');
assert.equal(run('state.camera.y'), run('state.player.y'), 'The initial rendered view must keep Broichan centred vertically.');
run('state.player.x=640; state.player.y=1520; state.camera={x:100,y:100}; setCameraZoom(cameraZoomFromScroll(1,-10))');
assert.equal(run('state.camera.x'), 640, 'Changing zoom must centre the camera on Broichan horizontally.');
assert.equal(run('state.camera.y'), 1520, 'Changing zoom must centre the camera on Broichan vertically.');
assert.equal(run('state.cameraZoom>1'), true, 'Sliding up must increase the live camera zoom.');
run('state.player.x=435; state.player.y=1579; state.cameraZoom=0.65; viewFor({width:1000,height:800,ratio:1})');
assert.equal(run('state.camera.x'), 435, 'Zooming out near a world edge must keep Broichan centred horizontally.');
assert.equal(run('state.camera.y'), 1579, 'Zooming out near a world edge must keep Broichan centred vertically.');
assert.equal(run('state.cats.cats.length'), 3, 'The normal game must initialise the three-cat system.');
// Keep the pre-existing house, crawl and locomotion regressions deterministic;
// autonomous actor collision and route recovery are exercised by verify-cats.
run('resetGame(); state.cats=null; finishOpening()');
// Complete a real release-triggered animated tap; advance the engine so
// movement, collision, crawl exit and pickup all run together.
run(`function tap(key) {
  beginMovementPress(key); endMovementPress(key);
  let frames=0;
  do { update(1/60); if(++frames>300) throw new Error('Tap failed to finish'); }
  while(state.player.tapStep || state.player.tapQueue.length);
}`);

assert.equal(run('tuning.woodFriction'),3.35,'old saved grip overrides the newly chosen default');
run('state.player.x=550; state.player.y=1710; tap("d")');
assert.ok(Math.abs(run('state.player.x')-554)<1e-9, 'fine positioning tap must move four units');
// The old all-or-nothing 24-unit nudge was stuck here: north endpoint was
// beyond floor padding and east endpoint touched the first kitchen stool.
const kitchenFloor=LEVEL_DATA.layers.architecture.floorZones.find(z=>z.id==='kitchen').rect;
const lobbyFloor=LEVEL_DATA.layers.architecture.floorZones.find(z=>z.id==='boot-lobby').rect;
run(`state.player.x=${kitchenFloor.x+20}; state.player.y=${kitchenFloor.y+28}; for(let i=0;i<4;i++) tap("w"); for(let i=0;i<${Math.ceil((lobbyFloor.x-kitchenFloor.x+24)/4)};i++) tap("d")`);
assert.ok(run('state.player.x')>lobbyFloor.x,`kitchen passage ended at ${run('state.player.x')}, ${run('state.player.y')}; needed > ${lobbyFloor.x}`);
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));

const sofa=LEVEL_DATA.layers.concealmentZones.find(zone=>zone.id==='living-grey-sofa-under');
run('resetGame(); state.cats=null; finishOpening()');
run(`Object.assign(state.player,${JSON.stringify(sofa.entryPoint)});`);
const spaceEvent = () => ({key:' ', code:'Space', repeat:false, target:{tagName:'BUTTON'},
  defaultPrevented:false, preventDefault(){this.defaultPrevented=true;}});
for (let press=0; press<2; press++) {
  const down=spaceEvent();
  windowListeners.get('keydown')(down);
  const up=spaceEvent();
  windowListeners.get('keyup')(up);
  assert.ok(down.defaultPrevented && up.defaultPrevented,'Space can activate the focused help button during play');
  assert.equal(run('controlsPanel.hidden'),true,'Space opens settings instead of sniffing/crawling');
  if (press===0) assert.equal(run('state.player.action?.kind'),'sniff','Revealing a hidden item must animate the sniff.');
}
assert.equal(run('state.player.crawlSpaceId'),sofa.id);
assert.equal(run('state.player.action'),null,'A second Space must enter the opening without waiting for sniffing to finish.');
run('for(let i=0;i<40;i++) tap("w")');
assert.equal(run('state.player.crawlSpaceId'),null,'sofa far exit fails with normal taps');
assert.equal(run('state.player.carryingId'),'loose-shoe');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));
run('dropCarriedItem()');
assert.equal(run('state.player.carryingId'),null);
assert.equal(run('state.looseItems.find(item=>item.id==="loose-shoe").state'),'loose');

run('resetGame(); state.cats=null; finishOpening()');
run(`Object.assign(state.player,${JSON.stringify(sofa.entryPoint)}); useDogAction(); useDogAction(); tap("w"); for(let i=0;i<12;i++) tap("s");`);
assert.equal(run('state.player.crawlSpaceId'),null,'sofa original-side exit fails');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));

run('resetGame(); state.cats=null; finishOpening()');
run(`Object.assign(state.player,${JSON.stringify(LEVEL_DATA.qaSpawns.hide)}); useDogAction(); tap("s"); tap("s"); for(let i=0;i<12;i++) tap("w");`);
assert.equal(run('state.player.crawlSpaceId'),null,'Lucy north exit fails');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));
console.log('Runtime layout PASS: short positioning taps, physical kitchen-stool passage, sniff/pickup/carry/drop, both sofa exits and Lucy north exit using actual game functions.');

run('resetGame(); state.cats=null; finishOpening(); state.player.x=550; state.player.y=1720; useDogAction(); update(0.1)');
assert.equal(run('state.player.action?.kind'),'sniff','An unsuccessful search must also animate.');
assert.equal(run('state.player.x'),550,'Sniffing must stay in place.');
run('beginMovementPress("d"); update(1/60)');
assert.ok(run('state.player.x')>550,'Walking must start immediately while sniffing.');
assert.equal(run('state.player.action?.kind'),'sniff','Walking must preserve the sniff.');
assert.equal(run('state.player.locomotion.state'),'walk','Sniffing must retain walking footwork.');
run('endMovementPress("d"); update(0.2)');
assert.equal(run('state.player.action?.kind'),'sniff','A short walking tap must also preserve the sniff.');

// Keep each frame in clear floor space so this checks the input/action/physics
// interaction independently of room boundaries, for every cardinal heading.
for (const initialSpeed of [215,355]) for (const [key,x,y] of [['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]]) {
  run(`resetGame(); state.cats=null; finishOpening(); state.player.x=550; state.player.y=1720;
    state.player.velocity={x:${x}*${initialSpeed},y:${y}*${initialSpeed}}; state.player.wasSprinting=${initialSpeed>215};
    if (${initialSpeed}>215) heldKeys.add('shift'); beginMovementPress('${key}'); useDogAction();`);
  assert.equal(run('Math.hypot(state.player.velocity.x,state.player.velocity.y)'),initialSpeed,'Space must not instantly remove momentum.');
  let previousSpeed=initialSpeed, started=false, finished=false, reachedSniffSpeed=false;
  for(let frame=0;frame<240;frame++) {
    run('state.player.x=550; state.player.y=1720; update(1/120)');
    const speed=run('Math.hypot(state.player.velocity.x,state.player.velocity.y)');
    const elapsed=run('state.player.action?.elapsed');
    if(frame===0) assert.ok(speed>100 && speed<initialSpeed,'Walking and running must decelerate over several frames.');
    if(elapsed===undefined) {finished=true;break;}
    assert.equal(run('state.player.sprinting'),false,'Sniffing must override held Shift.');
    assert.ok(speed<=previousSpeed+1e-8,'Pending sniff must keep braking towards a walk.');
    if(previousSpeed>215.001) assert.equal(elapsed,0,'Head animation must wait for walking speed.');
    if(elapsed>0) {
      started=true;
      assert.ok(speed<=215,'Active sniff cannot run.');
      if (Math.abs(speed-100)<1e-8) reachedSniffSpeed=true;
      assert.equal(run('state.player.locomotion.state'),'walk');
      assert.equal(run('locomotionPose(state.player,actionPose(state.player.action)).moving'),true);
    }
    previousSpeed=speed;
  }
  assert.ok(started && finished && reachedSniffSpeed,'Sniff must finish after reaching its slower pace.');
  run('state.player.x=550; state.player.y=1720; update(1/120)');
  assert.equal(run('state.player.sprinting'),initialSpeed>215,'Ordinary movement resumes once sniffing finishes.');
}
console.log('Walking sniff PASS: stationary and moving sniffs, tap preservation, gradual braking before head motion in four headings, walking gait and held-Shift override.');

run('resetGame(); state.cats=null; finishOpening(); controlsPanel.hidden=true;');
assert.equal(run('tuning.lornaEnabled'),false);
const watcherBefore = run('JSON.stringify(state.watcherStates)');
const timeBefore = run('state.timeLeft');
run('update(1)');
assert.equal(run('state.timeLeft'),timeBefore,'Lorna-off practice clock advances');
assert.equal(run('JSON.stringify(state.watcherStates)'),watcherBefore,'disabled patrol moves');
run('setLornaEnabled(true); update(1)');
assert.ok(run('state.timeLeft') < timeBefore,'enabled tolerance clock does not resume');
assert.equal(run('state.lorna.mode'), 'cooking', 'Ordinary Lorna must remain occupied with her visible household task.');
assert.equal(run('JSON.stringify(state.watcherStates)'),watcherBefore,'Cooking Lorna must not also patrol the bedroom corridor.');
// The focused restricted-wing setups still use the original patrol system.
run('state.lorna=null; update(1)');
assert.notEqual(run('JSON.stringify(state.watcherStates)'),watcherBefore,'The legacy patrol must resume when the household task is absent.');
run('state.debugTimerFrozen=true; setControlsOpen(true); toggleDebugTimer()');
assert.equal(run('state.debugTimerFrozen'),false,'debug timer resume button must unfreeze the clock');
assert.equal(run('controlsPanel.hidden'),true,'debug timer resume button must return to play');
const resumedTime = run('state.timeLeft');
run('update(1)');
assert.ok(run('state.timeLeft') < resumedTime,'resumed debug timer must advance immediately');
run('state.player.forcedReturn={}; state.player.carryingId="loose-shoe"; setLornaEnabled(false)');
assert.equal(run('state.player.forcedReturn'),null);
assert.equal(run('state.player.carryingId'),'loose-shoe');
element('#wood-friction').value='3';
element('#wood-friction').listeners.input();
run('resetGame(); state.cats=null; finishOpening(); controlsPanel.hidden=true; state.player.x=145; state.player.y=1360; state.player.velocity={x:0,y:355}; state.player.wasSprinting=true; updatePlayer(0.1)');
assert.ok(Math.abs(run('state.player.velocity.y')-283)<1e-9,'slider value does not reach actual wood movement');
assert.equal(run('tuning.woodFriction'),3,'restart loses slider setting');
assert.deepEqual(JSON.parse(savedSettings.get('kisses-movement-tuning-v3')),{woodFriction:3,lornaEnabled:false,jamesToleranceSeconds:30});
console.log('Practice controls PASS: live friction reaches movement, settings saved and retained on restart, Lorna patrol and clock toggle, debug resume returns to play, forced return cancelled without losing carried item.');
run('setControlsOpen(true)');
const switchSpace=spaceEvent();
switchSpace.target.tagName='INPUT';
windowListeners.get('keydown')(switchSpace);
assert.equal(switchSpace.defaultPrevented,false,'Space cannot operate settings switches while the panel is open');
console.log('Space key PASS: focused help button cannot steal sniff/crawl during play; native settings switch keys remain available.');

// Exercise real key handlers and the complete movement update, including the
// rendered heading. A velocity-only check missed the immediate body flip.
const movementEvent = key => ({key, code:key==='Shift'?'ShiftLeft':`Key${key.toUpperCase()}`,
  target:{tagName:'CANVAS'}, preventDefault(){}});
for (const [floorX,floorY] of [[500,1680],[125,1332]]) for (const fps of [30,60,120]) {
  const traces=[];
  for (const [from,to,x,y] of [['d','a',1,0],['a','d',-1,0],['s','w',0,1],['w','s',0,-1]]) {
    run(`resetGame(); state.cats=null; finishOpening(); controlsPanel.hidden=true; tuning.woodFriction=3.35; state.player.x=${floorX}; state.player.y=${floorY};
      state.player.facing={x:${x},y:${y}};`);
    windowListeners.get('keydown')(movementEvent('Shift'));
    windowListeners.get('keydown')(movementEvent(from));
    // Keep the origin in one clear patch of floor in every heading, avoiding
    // collisions and transitions as confounds for the direction comparison.
    const step = () => run(`state.player.x=${floorX}; state.player.y=${floorY}; update(${1/fps})`);
    for(let frame=0;frame<fps;frame++)step();
    assert.ok(Math.abs(run('Math.hypot(state.player.velocity.x,state.player.velocity.y)')-355)<1e-8,
      'The comparison must begin at full speed without a collision');
    windowListeners.get('keyup')(movementEvent(from));
    windowListeners.get('keydown')(movementEvent(to));
    let oldFacing={x,y};
    const trace=[];
    for(let frame=0;frame<fps;frame++) {
      step();
      const velocity=run('state.player.velocity');
      const facing=run('state.player.facing');
      const forwardSpeed=velocity.x*x+velocity.y*y;
      const forwardFacing=facing.x*x+facing.y*y;
      if(frame===0) {
        assert.ok(forwardSpeed>0 && forwardSpeed<355,`${from} to ${to}: braking must preserve incoming momentum`);
        assert.ok(forwardFacing>0.8,`${from} to ${to}: the body must not flip instantly before braking`);
      }
      const turn=Math.acos(Math.max(-1,Math.min(1,oldFacing.x*facing.x+oldFacing.y*facing.y)));
      assert.ok(turn<=14/fps+1e-7,'Running turns must stay continuous between frames');
      trace.push([forwardSpeed,forwardFacing]);
      oldFacing={...facing};
    }
    assert.ok(trace.at(-1)[0]<-354.99 && trace.at(-1)[1]<-0.999,'Turn must finish facing and running the new way');
    traces.push(trace);
  }
  for(const trace of traces.slice(1)) trace.forEach((pair,frame)=>pair.forEach((value,i)=>
    assert.ok(Math.abs(value-traces[0][frame][i])<1e-8,'Horizontal and vertical reversal traces must agree')));
}
console.log('Running reversal PASS: real Shift/WASD events, gradual heading changes and matching horizontal/vertical momentum on brick and wood at 30/60/120 fps.');
