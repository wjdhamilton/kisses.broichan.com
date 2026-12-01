import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { bedroomGirlSighting } from '../src/bedroom-stealth.js';
import { createJames, requestJamesBedroomWatch, callJamesFromGirl, updateJames } from '../src/james-recruitment.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';

const region = { id: 'wing', shape: { type: 'rect', x: 0, y: 0, width: 800, height: 800 } };
const sight = { range: 260, fieldOfViewRadians: 1.9 };
for (const id of ['lucy', 'julia', 'elizabeth']) {
  const girl = { id, x: 100, y: 300, facing: { x: 1, y: 0 } };
  const sees = (player, solids = [], hidden = false, cooldowns = {}) => Boolean(bedroomGirlSighting([girl], player, region, solids, sight, hidden, cooldowns));
  assert.equal(sees({ x: 200, y: 300 }), true);
  for (const point of [{ x: 70, y: 300 }, { x: 361, y: 300 }, { x: 200, y: 500 }, { x: -1, y: 300 }]) assert.equal(sees(point), false);
  const wall = { id: 'wall', type: 'rect', x: 145, y: 270, width: 2, height: 60 };
  const furniture = { id: 'chair', type: 'rotated-rect', x: 145, y: 270, width: 15, height: 60, rotationDegrees: 37 };
  assert.equal(sees({ x: 200, y: 300 }, [wall]), false);
  assert.equal(sees({ x: 200, y: 300 }, [furniture]), false);
  assert.equal(sees({ x: 200, y: 300 }, [], true), false, 'Hiding defeats girls’ sight too.');
  assert.equal(sees({ x: 200, y: 300, forcedReturn: {} }), false);
  assert.equal(sees({ x: 200, y: 300 }, [], false, { [id]: .1 }), false);
  girl.mode = 'seated-on-furniture';
  girl.seat = { furnitureId: 'bed', facing: { ...girl.facing } };
  const bed = { id: 'bed', type: 'rect', x: 80, y: 280, width: 40, height: 40 };
  assert.equal(sees({ x: 200, y: 300 }, [bed]), true, 'Her own perch must not blind a seated girl.');
  assert.equal(sees({ x: 200, y: 300 }, [bed, wall]), false, 'Ignoring her perch must not ignore other walls.');
  girl.facing = { x: -1, y: 0 };
  assert.equal(sees({ x: 50, y: 300 }, [bed]), false, 'A sitter looking over her shoulder cannot see directly behind her.');
  assert.equal(sees({ x: 150, y: 390 }, [bed]), true, 'The sitter can still spot someone on the side she turns towards.');
}

async function setup(fps, id = 'lucy') {
  const game = await gameHarness('?scenario=stealth');
  game.advance(.1, fps); game.key('b'); game.advance(1.4, fps); game.keyUp('b');
  game.until("state.status==='playing'", 13, fps);
  game.until("state.james.mode==='household-task'", 60, fps);
  game.run(`{
    Object.assign(state.james,{x:315,y:1830,mode:'household-task',facing:{x:0,y:1},route:[]});
    Object.assign(state.james.bedroomWatch,{waypointIndex:2,dwellRemaining:30,report:null,lastSeen:null});
    for (const girl of state.girls.girls) Object.assign(girl,{mode:'reacting',reactionRemaining:100,seat:null});
    const girl=state.girls.girls.find(g=>g.id==='${id}');
    Object.assign(girl,{x:270,y:1409,facing:{x:1,y:0}});
    Object.assign(state.player,{x:330,y:1409,facing:{x:0,y:1},velocity:{x:0,y:0},action:null});
  }`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.bedroomStealth.girlCalls'), 1);
  assert.equal(game.run('state.james.mode'), 'hearing-girl-call');
  assert.equal(game.run('state.bedroomStealth.girlAlert.girlId'), id);
  assert.equal(game.run('state.player.forcedReturn'), null, 'A girl’s call must not immediately catch Broichan.');
  assert.equal(game.run('state.girls.cuddledBy'), null, 'Girls report wing trespasses instead of starting a cuddle there.');
  // Render the same mission warning as the browser. Another helper can put
  // away an item in this frame and legitimately replace the ambient message.
  game.run('updateHud()');
  assert.match(game.element('#mission-hint').textContent, /called Master! Hide now/);
  return game;
}

for (const fps of [30, 60, 120]) {
  for (const id of ['lucy', 'julia', 'elizabeth']) {
    const game = await setup(fps, id);
    const start = game.json('({x:state.james.x,y:state.james.y})');
    // Controls pause the real warning and all existing clocks.
    const remaining = game.run('state.james.bedroomWatch.report.warningRemaining');
    game.element('#controls-panel').hidden = false; game.advance(2, fps);
    assert.equal(game.run('state.james.bedroomWatch.report.warningRemaining'), remaining);
    game.element('#controls-panel').hidden = true;
    game.key('s'); game.advance(.2, fps); game.keyUp('s');
    assert.equal(game.run('state.player.crawlSpaceId'), 'lucy-daybed-under', 'Moving into the opening starts crawling during the warning.');
    assert.ok(game.run('bedroomSightPoints().length') > 0, 'Entering leaves an exposed rear to tuck under the bed.');
    assert.deepEqual(game.json('({x:state.james.x,y:state.james.y})'), start, 'Master gives a brief warning before moving.');
    game.key('s'); game.until('bedroomSightPoints().length===0', 2, fps); game.keyUp('s');
    assert.equal(game.run('state.bedroomStealth.girlCalls'), 1, 'A call cannot stack or restart the warning.');
    assert.equal(game.run(`state.girls.girls.find(g=>g.id==='${id}').speech`), 'Dad! Broichan’s in the bedrooms!');
    const reportPoint = game.json('state.james.bedroomWatch.report.position');
    const taxiTime = game.run('state.family.visitorElapsed');
    let moved = 0, checked = false;
    for (let frame = 0; frame < fps * 30 && game.run('Boolean(state.james.bedroomWatch.report)'); frame++) {
      const before = game.json('({x:state.james.x,y:state.james.y})');
      game.advance(1 / fps, fps);
      const step = game.run(`Math.hypot(state.james.x-${before.x},state.james.y-${before.y})`);
      assert.ok(step <= 125 / fps + 1e-5); moved += step;
      assert.equal(game.run('canAutonomousStand(state.james,state.james)'), true);
      if (game.run('Boolean(state.james.bedroomWatch.report)')) assert.deepEqual(game.json('state.james.bedroomWatch.report.position'), reportPoint,
        'The report must never follow the dog into hiding.');
      checked ||= game.run("state.james.mode==='checking-girl-report'");
      assert.equal(game.run('state.player.forcedReturn'), null, 'Staying hidden must defeat the real response.');
    }
    assert.ok(moved > 400); assert.equal(checked, true);
    assert.equal(game.run('state.james.bedroomWatch.report'), null, 'Master eventually resumes his household work.');
    assert.ok(game.run('state.james.bedroomWatch.callQuietRemaining') > 0);
    assert.equal(game.run('state.family.visitorElapsed'), taxiTime, 'The guest countdown stays paused in the practice scenario.');
    assert.equal(game.run('state.lorna.mode'), 'cooking');
    assert.equal(game.run("floorActors().filter(actor=>actor.id==='james').length"), 1);
    game.key('r', { shiftKey: true }); game.keyUp('r');
    assert.equal(game.run('state.bedroomStealth.girlCalls'), 0);
    assert.equal(game.run('state.bedroomStealth.girlAlert'), null);
    assert.equal(game.run('state.james.bedroomWatch'), null);
  }
  // If Broichan stays on the reported floor, the responding real Master sees
  // him, speaks, and uses the existing physical catch/drop/return machinery.
  const game = await setup(fps);
  game.run(`{const item=state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id);
    item.position={x:state.player.x,y:state.player.y};maybePickUp();}`);
  assert.ok(game.run('state.player.carryingId'));
  game.until('Boolean(state.player.forcedReturn)', 25, fps);
  assert.match(game.run('state.james.speech'), /Back back back!/);
  assert.equal(game.run('state.bedroomStealth.detections'), 1);
  assert.equal(game.run('state.player.carryingId'), null);
  assert.equal(game.run('state.looseItems.find(i=>i.id===state.bedroomStealth.config.item.id).ownerId'), null);
  game.until('!state.player.forcedReturn', 30, fps);
  assert.equal(game.run('state.james.speech'), "that's a good dog");
  assert.equal(game.run('state.bedroomStealth.returns'), 1);
  assert.equal(game.run('state.family.hoover.mode'), 'off');
}

// The shared response must retry a blocked route physically, and give up a
// permanently inaccessible report rather than becoming a stuck guard.
for (const clears of [true, false]) {
  const james = createJames({ spawn: { x: 100, y: 100 } });
  const wall = { id: 'door', type: 'rect', x: 180, y: 0, width: 20, height: 300 };
  const config = { kind: 'household', waypoints: [{ position: { x: 100, y: 100 }, facing: { x: 1, y: 0 }, dwellSeconds: 20 }],
    girlCall: { warningSeconds: 3, searchSeconds: 3, blockedSeconds: 6, quietSeconds: 4 } };
  requestJamesBedroomWatch(james, config);
  const context = { items: [], destinations: [], solids: [wall], bounds: { x: 0, y: 0, width: 400, height: 300 }, player: { x: 350, y: 250, radius: 12 } };
  updateJames(james, 1 / 60, context);
  assert.equal(callJamesFromGirl(james, { id: 'lucy', label: 'Lucy' }, { x: 280, y: 100 }), true);
  assert.equal(callJamesFromGirl(james, { id: 'julia', label: 'Julia' }, { x: 350, y: 250 }), false);
  for (let frame = 0; frame < 8 * 60; frame++) {
    updateJames(james, 1 / 60, context);
    assert.equal(circleTouchesSolid(james.x, james.y, james.radius, wall), false);
  }
  assert.ok(james.x < 180);
  if (clears) context.solids = [];
  let arrived = false;
  for (let frame = 0; frame < 10 * 60 && james.bedroomWatch.report; frame++) {
    updateJames(james, 1 / 60, context);
    arrived ||= james.mode === 'checking-girl-report';
  }
  assert.equal(arrived, clears, 'Only a clear physical route reaches the report.');
  assert.equal(james.bedroomWatch.report, null);
  assert.equal(james.mode, 'household-roaming');
  assert.equal(callJamesFromGirl(james,{id:'lucy',label:'Lucy'},{x:280,y:100}),false,'A quiet interval prevents an immediate repeat call.');
  for(let frame=0;frame<4*60+1;frame++) updateJames(james,1/60,context);
  assert.equal(callJamesFromGirl(james,{id:'julia',label:'Julia'},{x:280,y:100}),true,'The bounded quiet interval must expire.');
}
{
  const game=await setup(60);
  game.run('state.debugTimerFrozen=false;setLornaEnabled(true)');
  const before=game.json('({taxiTime:state.family.visitorElapsed,warning:state.james.bedroomWatch.report.warningRemaining})');
  game.advance(1,60);
  assert.ok(Math.abs(game.run('state.family.visitorElapsed')-(before.taxiTime+1))<1e-6,'A warning does not pause or duplicate the guest countdown.');
  assert.ok(Math.abs(game.run('state.james.bedroomWatch.report.warningRemaining')-(before.warning-1))<1e-6);
}
console.log('Household calls PASS: all girls’ directional/occluded/perch sight, warning, pause, automatic crawling, physical fixed-point response, avoidance, catch/drop/return, cooldown, restart, blocked recovery and full cast at 30/60/120 fps.');
