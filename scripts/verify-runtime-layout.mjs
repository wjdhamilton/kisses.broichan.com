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
  LEVEL_DATA, ...geometry, ...movement, ...crawl, ...collision, ...pressure, ...restricted,
  URLSearchParams, performance:{now:()=>0}, requestAnimationFrame(){},
  window:{location:{search:''},addEventListener:(type, callback)=>windowListeners.set(type, callback), localStorage:{getItem:key=>savedSettings.get(key),setItem:(key,value)=>savedSettings.set(key,value)}},
  document:{querySelector:element,querySelectorAll:()=>[]},
});
const source = readFileSync(new URL('../src/game.js',import.meta.url),'utf8')
  .replace(/^import [\s\S]*? from "[^"]+";\n/gm,'');
vm.runInContext(source,sandbox);
const run = text => vm.runInContext(text,sandbox);

assert.equal(run('tuning.woodFriction'),3.35,'old saved grip overrides the newly chosen default');
run('state.player.x=550; state.player.y=1680; nudgePlayer("d")');
assert.ok(Math.abs(run('state.player.x')-556)<1e-9, 'fine positioning tap must move six units');
// The old all-or-nothing 24-unit nudge was stuck here: north endpoint was
// beyond floor padding and east endpoint touched the first kitchen stool.
run('state.player.x=982; state.player.y=1526.6; for(let i=0;i<4;i++) nudgePlayer("w"); for(let i=0;i<48;i++) nudgePlayer("d")');
assert.ok(run('state.player.x')>1205,'keyboard taps cannot traverse the north kitchen passage');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));

const sofa=LEVEL_DATA.layers.concealmentZones.find(zone=>zone.id==='living-grey-sofa-under');
run('resetGame()');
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
}
assert.equal(run('state.player.crawlSpaceId'),sofa.id);
run('for(let i=0;i<24;i++) nudgePlayer("w")');
assert.equal(run('state.player.crawlSpaceId'),null,'sofa far exit fails with normal taps');
assert.equal(run('state.player.carryingId'),'loose-shoe');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));
run('dropCarriedItem()');
assert.equal(run('state.player.carryingId'),null);
assert.equal(run('state.looseItems.find(item=>item.id==="loose-shoe").state'),'loose');

run('resetGame()');
run(`Object.assign(state.player,${JSON.stringify(sofa.entryPoint)}); useDogAction(); useDogAction(); nudgePlayer("w"); for(let i=0;i<12;i++) nudgePlayer("s");`);
assert.equal(run('state.player.crawlSpaceId'),null,'sofa original-side exit fails');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));

run('resetGame()');
run(`Object.assign(state.player,${JSON.stringify(LEVEL_DATA.qaSpawns.hide)}); useDogAction(); nudgePlayer("s"); nudgePlayer("s"); for(let i=0;i<12;i++) nudgePlayer("w");`);
assert.equal(run('state.player.crawlSpaceId'),null,'Lucy north exit fails');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'));
console.log('Runtime layout PASS: short positioning taps, physical kitchen-stool passage, sniff/pickup/carry/drop, both sofa exits and Lucy north exit using actual game functions.');

run('resetGame(); controlsPanel.hidden=true;');
assert.equal(run('tuning.lornaEnabled'),false);
const watcherBefore = run('JSON.stringify(state.watcherStates)');
const timeBefore = run('state.timeLeft');
run('update(1)');
assert.equal(run('state.timeLeft'),timeBefore,'Lorna-off practice clock advances');
assert.equal(run('JSON.stringify(state.watcherStates)'),watcherBefore,'disabled patrol moves');
run('setLornaEnabled(true); update(1)');
assert.ok(run('state.timeLeft') < timeBefore,'enabled tolerance clock does not resume');
assert.notEqual(run('JSON.stringify(state.watcherStates)'),watcherBefore,'enabled patrol does not resume');
run('state.player.forcedReturn={}; state.player.carryingId="loose-shoe"; setLornaEnabled(false)');
assert.equal(run('state.player.forcedReturn'),null);
assert.equal(run('state.player.carryingId'),'loose-shoe');
element('#wood-friction').value='3';
element('#wood-friction').listeners.input();
run('resetGame(); controlsPanel.hidden=true; state.player.x=145; state.player.y=1360; state.player.velocity={x:0,y:355}; state.player.wasSprinting=true; updatePlayer(0.1)');
assert.ok(Math.abs(run('state.player.velocity.y')-283)<1e-9,'slider value does not reach actual wood movement');
assert.equal(run('tuning.woodFriction'),3,'restart loses slider setting');
assert.deepEqual(JSON.parse(savedSettings.get('kisses-movement-tuning-v2')),{woodFriction:3,lornaEnabled:false});
console.log('Practice controls PASS: live friction reaches movement, settings saved and retained on restart, Lorna patrol and clock toggle, forced return cancelled without losing carried item.');
run('setControlsOpen(true)');
const switchSpace=spaceEvent();
switchSpace.target.tagName='INPUT';
windowListeners.get('keydown')(switchSpace);
assert.equal(switchSpace.defaultPrevented,false,'Space cannot operate settings switches while the panel is open');
console.log('Space key PASS: focused help button cannot steal sniff/crawl during play; native settings switch keys remain available.');
