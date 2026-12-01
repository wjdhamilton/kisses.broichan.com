import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { detectionAt } from '../src/restricted-wing.js';
import { claimItem, releaseItem, storeItem } from '../src/item-ownership.js';
import { paRetrievalReady } from '../src/family-system.js';
import { createJames, updateJames, requestJamesBedroomWatch } from '../src/james-recruitment.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { REVEAL_TIME } from '../src/broichan-actions.js';
import { retrievalDestination } from '../src/bedroom-stealth.js';

const close = (a, b, message, epsilon = 1e-6) => assert.ok(Math.abs(a - b) <= epsilon, `${message}: ${a} versus ${b}`);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const itemExpr = "state.looseItems.find(item => item.id === state.bedroomStealth.config.item.id)";
const snapshot = game => game.json(`({mission:state.bedroomStealth, james:{x:state.james.x,y:state.james.y,mode:state.james.mode,facing:state.james.facing},
  girls:state.girls.girls.map(girl=>({id:girl.id,x:girl.x,y:girl.y,mode:girl.mode})),cats:state.cats.cats.map(cat=>({id:cat.id,x:cat.x,y:cat.y,mode:cat.mode})),
  items:state.looseItems.map(item=>({id:item.id,state:item.state,ownerId:item.ownerId,position:item.position}))})`);

// The shared sight primitive is the one used for James's real actor. Its cone,
// distance and actual solid intersection are independent requirements.
{
  const region = { id: 'wing', shape: { type: 'rect', x: 0, y: 0, width: 1000, height: 1000 } };
  const watcher = { id: 'james', regionId: 'wing', sight: { range: 200, fieldOfViewRadians: Math.PI / 2 } };
  const states = { james: { position: { x: 100, y: 300 }, facing: { x: 1, y: 0 } } };
  const sees = (point, solids = []) => Boolean(detectionAt(point, region, [watcher], states, solids));
  assert.equal(sees({ x: 250, y: 300 }), true);
  assert.equal(sees({ x: 301, y: 300 }), false, 'Range must be bounded.');
  assert.equal(sees({ x: 70, y: 300 }), false, 'James cannot see behind his head.');
  assert.equal(sees({ x: 180, y: 430 }), false, 'Sight must respect the facing cone.');
  assert.equal(sees({ x: -1, y: 300 }), false, 'Permitted space is not restricted.');
  assert.equal(sees({ x: 250, y: 300 }, [{ type: 'rect', x: 170, y: 270, width: 2, height: 60 }]), false, 'Thin walls block sight.');
  assert.equal(sees({ x: 250, y: 300 }, [{ type: 'rotated-rect', x: 170, y: 270, width: 15, height: 60, rotationDegrees: 37 }]), false, 'Rotated furniture blocks sight.');
  states.james.facing = { x: 0, y: -1 };
  assert.equal(sees({ x: 250, y: 300 }), false, 'Turning away really changes detection.');
}

// The Dyson is a data-configured prop with the ordinary exclusive
// lease. Helpers cannot claim it even if it is dropped on their work area.
{
  const game = await gameHarness('?scenario=stealth');
  const item = game.json(itemExpr);
  const room = game.json("layers.architecture.floorZones.find(zone=>zone.id==='elizabeth-bedroom').rect");
  assert.ok(item.position.x > room.x && item.position.x < room.x + room.width
    && item.position.y > room.y && item.position.y < room.y + room.height,
  'The provisional object must be further up the wing inside Elizabeth’s bedroom.');
  assert.equal(game.run(`canStandAt(${item.position.x},${item.position.y},state.player.radius)`), true,
    'The object needs a reachable floor position.');
  assert.equal(game.run('state.bedroomStealth.config.dialogue.request'), "I'm no usin' some foreign hoover, Broichan! Away and get me the Dyson");
  assert.match(game.run('state.bedroomStealth.config.dialogue.cue'), /Elizabeth/);
  assert.equal(item.type, 'vacuum'); assert.equal(item.playerOnly, true);
  assert.equal(item.label, 'Dyson cordless hoover'); assert.ok(item.appearance.shape);
  assert.equal(item.state, 'misplaced');
  const player = { carryingId: null }, james = { carryingId: null }, pa = { carryingId: null };
  item.state = 'loose';
  assert.equal(claimItem(james, item, 'james'), false); assert.equal(claimItem(pa, item, 'pa'), false);
  assert.equal(claimItem(player, item, 'player'), true);
  assert.equal(claimItem(james, item, 'james'), false); assert.equal(releaseItem(pa, item, 'pa', { x: 0, y: 0 }), false);
  const destination = game.json('state.bedroomStealth.config.destination');
  destination.position = { x: 20, y: 30 };
  assert.equal(storeItem(player, item, 'player', destination, { x: -100, y: 30 }), false);
  assert.equal(storeItem(player, item, 'player', destination, destination.position), true);
  assert.equal(storeItem(player, item, 'player', destination, destination.position), false);
  assert.equal(player.carryingId, null); assert.equal(item.ownerId, null);
  assert.equal(paRetrievalReady(game.json('state.family'), [item]), true);
  assert.equal(paRetrievalReady(game.json('state.family'), [{ ...item, state: 'carried' }]), false);
  const mission = game.json('state.bedroomStealth');
  mission.phase = 'retrieving';
  const family = { pa: { recruited: true }, alternate: { arrived: true, x: 30, y: 40 } };
  Object.assign(mission.config.destination, { actorId: 'alternate', offset: { x: 5, y: -10 } });
  assert.deepEqual(retrievalDestination(mission, family).position, { x: 35, y: 30 }, 'A configured recipient and offset must determine delivery geometry.');
  mission.config.destination.position = { x: 90, y: 100 };
  assert.deepEqual(retrievalDestination(mission, family).position, { x: 90, y: 100 }, 'A fixed configured destination must work without rebuilding the mechanics.');
}

// Order fixtures advance completed earlier tasks only. They do not award any
// stealth credit or bypass its real Pa recruitment, which is exercised below.
{
  const game = await gameHarness('');
  assert.equal(game.run('state.status'), 'opening');
  assert.equal(game.run('state.householdSequence.phase'), 'living-room');
  assert.equal(game.run('state.bedroomStealth.phase'), 'waiting-for-pa');
  assert.equal(game.run(`${itemExpr}.state`), 'misplaced');
  assert.equal(game.run('state.girls.legoStage'), 'packed');
  assert.equal(game.run('state.family.pa.arrived'), false);
  assert.equal(game.run('state.james.bedroomWatch'), null);
  game.run(`state.status='playing';state.james.opening.complete=true;
    for(const item of state.looseItems.filter(item=>state.livingRoomMission.itemIds.includes(item.id))) item.state='stored';
    for(const job of state.furnitureRestoration.jobs) job.restored=true;updateMission(0);`);
  assert.equal(game.run('state.householdSequence.phase'), 'library-gathering');
  assert.equal(game.run('state.family.pa.arrived'), false);
  game.run("state.girls.legoStage='out';updateMission(0)");
  game.until("state.status==='playing'", 4);
  assert.equal(game.run('state.householdSequence.phase'), 'library');
  assert.equal(game.run('state.status'), 'playing', 'Play resumes after the Lego spill and return pan.');
  assert.equal(game.run('state.cameraCue'), null);
  // This downstream order fixture represents a completed Stilton chapter as
  // well as swept blocks. Its real automatic gate is tested by Lego/Stilton.
  game.run(`state.status='playing';for(const block of state.girls.lego) block.tidy=true;
    Object.assign(state.legoChapter,{phase:'complete',currentSubtaskId:null,fartUnlocked:true});
    state.girls.fartUnlocked=true;updateMission(0)`);
  assert.equal(game.run('state.householdSequence.parentsReady'), true);
  assert.equal(game.run('state.bedroomStealth.phase'), 'waiting-for-pa');
  assert.equal(game.run('state.james.bedroomWatch'), null);
  assert.equal(game.run('state.family.config.pa.arrivalTrigger'), 'library-cleared');
  assert.equal(game.run('state.girls.config.preLegoCuddleSeconds'), 3);
}

async function recruitedGame(fps) {
  const game = await gameHarness('?scenario=stealth');
  game.advance(.1, fps);
  assert.equal(game.run('state.family.pa.arrived'), true);
  assert.equal(game.run('roomItemsRemaining(state.girls)'), 0, 'Inspection starts after earlier room chores.');
  assert.equal(game.run('state.james.onSofaPhone'), true);
  assert.equal(game.run('state.bedroomStealth.phase'), 'waiting-for-pa');
  game.key('b'); game.advance(REVEAL_TIME + .1, fps); game.keyUp('b');
  assert.equal(game.run('state.family.pa.recruited'), true, 'Actual B must recruit Pa.');
  assert.equal(game.run('state.bedroomStealth.phase'), 'retrieving');
  assert.equal(game.run(`${itemExpr}.state`), 'loose');
  assert.equal(game.run('state.cameraCue.kind'), 'retrieval');
  game.until("state.status==='playing'", 13, fps);
  game.advance(1 / fps, fps);
  assert.equal(game.run('state.james.mode'), 'getting-up', 'James leaves his real sofa with the shared checked climb.');
  assert.ok(game.run('state.james.lyingAmount>0&&state.james.lyingAmount<1'));
  assert.equal(game.run('state.family.hoover.mode'), 'off');
  return game;
}

// Each end of each hall chest is reachable through ordinary movement. A
// rounding Master can have a clear ray before he draws level with the dog.
for (const chestId of ['back-corridor-chest-a', 'back-corridor-chest-b']) {
  for (const side of [-1, 1]) {
    const game = await recruitedGame(60);
    const toward = side < 0 ? 's' : 'w';
    const away = side < 0 ? 'w' : 's';
    const post = game.json(`(() => {
      const { x, y, width, height } = furnitureById.get('${chestId}').rect;
      const edge = ${side} < 0 ? y : y + height;
      Object.assign(state.player, { x: x + width / 2, y: edge + ${side} * 38, velocity: { x: 0, y: 0 } });
      const position = { x: 145, y: ${side} < 0 ? y + height + 65 : y - 65 };
      const facing = { x: 0, y: ${-side} };
      Object.assign(state.james, position, { facing, mode: 'household-task', onSofaPhone: false, lyingAmount: 0 });
      Object.assign(state.james.bedroomWatch, { started: true, waypointIndex: 0, dwellRemaining: 30 });
      state.james.bedroomWatch.config.waypoints = [{ position, facing }];
      return position;
    })()`);
    game.advance(0.05);
    assert.equal(game.run('state.player.hallChestCoverId'), null, 'Standing away from the end gives no chest cover.');
    game.key(toward);
    game.until(`state.player.hallChestCoverId === '${chestId}'`, 1);
    game.keyUp(toward);
    assert.equal(game.run('playerVisualPose().kind'), 'lie-flat');
    assert.equal(game.run('state.player.crawlSpaceId'), null, 'Broichan remains on the floor beside the chest.');

    game.key(away);
    game.until('state.player.hallChestCoverId === null', 1);
    game.keyUp(away);
    game.key(toward);
    game.until(`state.player.hallChestCoverId === '${chestId}'`, 1);
    game.keyUp(toward);

    game.run(`Object.assign(state.james, { y: state.player.y - (${side}), facing: { x: -1, y: 0 } });`);
    assert.equal(game.run('isSightBlocked(state.james, state.player, solids)'), false,
      'The fixture must expose a direct ray around the chest just before Master draws level.');
    game.run('checkRestrictedDetection()');
    assert.equal(game.run('state.player.hallChestCoverId'), chestId);
    assert.equal(game.run('state.player.forcedReturn'), null);

    game.run('Object.assign(state.james, { y: state.player.y, facing: { x: 1, y: 0 } }); checkRestrictedDetection()');
    assert.equal(game.run('state.player.hallChestCoverId'), null);
    assert.notEqual(game.run('playerVisualPose().kind'), 'lie-flat');
    assert.equal(game.run('state.player.forcedReturn'), null, 'Master looking away does not catch Broichan.');

    game.run(`Object.assign(state.james, ${JSON.stringify(post)}); checkRestrictedDetection()`);
    assert.equal(game.run('state.player.hallChestCoverId'), chestId);
    game.run(`state.james.mode = 'household-roaming';
      state.james.bedroomWatch.config.waypoints = [{
        position: { x: state.james.x, y: state.player.y + ${side} * 30 }, facing: { x: 1, y: 0 },
      }];`);
    game.until('state.player.hallChestCoverId === null', 3);
    const passed = game.run(`(state.james.y - state.player.y) * ${side}`);
    assert.ok(passed >= 0 && passed <= 125 / 60 + 1e-6, 'The real patrol drops the pose on the frame Master draws level.');

    game.run(`Object.assign(state.james, ${JSON.stringify(post)}); checkRestrictedDetection()`);
    assert.equal(game.run('state.player.hallChestCoverId'), chestId);
    game.run('Object.assign(state.james, { y: state.player.y, facing: { x: -1, y: 0 } }); checkRestrictedDetection()');
    assert.equal(game.run('state.player.hallChestCoverId'), null);
    assert.equal(game.run('state.player.forcedReturn?.returnData.watcherId'), 'james', 'Master can catch Broichan when he draws level and looks toward him.');
  }
}

// Household jobs use the same live actor, but never take him into a bedroom.
// Every activity must be reachable, face its actual work and keep real steps.
for (const fps of [30, 60, 120]) {
  const game = await recruitedGame(fps);
  game.run("Object.assign(state.player,{x:500,y:1700})"); // clear the narrow library passage
  const posts = game.json('state.bedroomStealth.config.watch.waypoints');
  const visited = new Set();
  const taxiTime = game.run('state.family.visitorElapsed');
  let idleFrames = 0;
  for (let frame = 0; frame < fps * 120 && visited.size < posts.length; frame++) {
    const before = game.json('({x:state.james.x,y:state.james.y,mode:state.james.mode})');
    game.advance(1 / fps, fps);
    if (game.run("!state.james.onSofaPhone&&state.james.mode!=='getting-up'")) {
      assert.equal(game.run('canAutonomousStand(state.james,state.james)'), true, 'Household movement must fit the actual house and live cast.');
      if (before.mode !== 'getting-up') {
        const step = Math.hypot(game.run('state.james.x') - before.x, game.run('state.james.y') - before.y);
        assert.ok(step <= 125 / fps + 1e-5, 'Every household step must be physical.');
        idleFrames = step > 1e-6 ? 0 : idleFrames + 1;
        assert.ok(idleFrames <= 2 * fps, `Master must keep moving during his rounds at ${fps} fps.`);
      }
    }
    if (game.run('state.james.mode') !== 'household-task') continue;
    const post = posts[game.run('state.james.bedroomWatch.waypointIndex')];
    visited.add(post.id);
    assert.ok(post.activity);
    assert.deepEqual(game.json('state.james.facing'), post.facing, 'His task determines his visible gaze.');
    assert.equal(game.run(`layers.architecture.floorZones.filter(zone=>zone.id.endsWith('-bedroom')).some(zone=>pointInsideRect(state.james,zone.rect))`), false,
      'Routine household jobs must not be a renamed patrol into the bedrooms.');
  }
  assert.equal(visited.size, posts.length, `All reading/music and corridor jobs must be reachable at ${fps} fps.`);
  assert.equal(game.run('state.lorna.mode'), 'cooking');
  assert.equal(game.run('state.family.visitorElapsed'), taxiTime, 'Household work continues while the guest countdown is paused.');
}

// An occupied corridor cannot be crossed or permanently remove a household job.
{
  const game = await recruitedGame(60);
  game.until("state.james.mode==='household-task'", 60);
  game.run(`state.james.bedroomWatch.waypointIndex=3;state.james.mode='household-roaming';
    solids.push({id:'qa-upper-corridor-block',type:'rect',x:80,y:1150,width:90,height:12})`);
  game.advance(12);
  assert.ok(game.run('state.james.y') > 1162, 'A blocked upper corridor must physically stop James.');
  assert.equal(game.run('canAutonomousStand(state.james,state.james)'), true);
  game.run("solids.splice(solids.findIndex(solid=>solid.id==='qa-upper-corridor-block'),1)");
  game.until("state.james.mode==='household-task'&&state.james.bedroomWatch.waypointIndex===3", 75);
  assert.equal(game.run('canAutonomousStand(state.james,state.james)'), true);
}

// A sighting this far into the wing must still produce a physical, collision-
// checked return across both the bedroom doorway and the entire corridor.
{
  const game = await recruitedGame(60);
  game.run(`{
    const item=${itemExpr};item.position={x:125,y:1496};
    Object.assign(state.player,item.position,{facing:{x:0,y:-1},velocity:{x:0,y:0},action:null});
    Object.assign(state.james,{x:125,y:1440,facing:{x:0,y:1},mode:'watching-bedroom-wing',
      onSofaPhone:false,lyingAmount:0,route:[]});
    state.james.bedroomWatch.started=true;
    solids.push({id:'qa-drop-screen',type:'rect',x:140,y:1485,width:1,height:24});
    maybePickUp();checkRestrictedDetection();
  }`);
  const drop = game.json(`${itemExpr}.position`);
  assert.ok(drop.x < 125, 'Reject the drop behind Broichan outside the wing and the drop to his right through a thin wall.');
  assert.equal(game.run(`isInRestrictedRegion(${JSON.stringify(drop)},restrictedRegions[0])`), true);
  assert.equal(game.run(`canStandAt(${drop.x},${drop.y},${itemExpr}.radius)`), true);
  assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run('state.player.carryingId'), null);
}
for (const fps of [30, 60, 120]) {
  const game = await recruitedGame(fps);
  game.run(`{
    const item=${itemExpr};
    Object.assign(state.player,item.position,{velocity:{x:0,y:0},action:null});
    Object.assign(state.james,{x:item.position.x-100,y:item.position.y,facing:{x:1,y:0},
      mode:'watching-bedroom-wing',onSofaPhone:false,lyingAmount:0,route:[]});
    state.james.bedroomWatch.started=true;
    maybePickUp();checkRestrictedDetection();
  }`);
  assert.equal(game.run('state.player.forcedReturn.returnData.watcherId'), 'james');
  const droppedInRoom = game.json(`${itemExpr}.position`);
  assert.equal(game.run(`${itemExpr}.state`), 'loose');
  assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run('state.player.carryingId'), null);
  assert.equal(game.run(`canStandAt(${droppedInRoom.x},${droppedInRoom.y},${itemExpr}.radius)`), true);
  let distance = 0;
  for (let frame = 0; frame < fps * 30 && game.run('Boolean(state.player.forcedReturn)'); frame++) {
    const before = game.json('({x:state.player.x,y:state.player.y})');
    game.advance(1 / fps, fps);
    const moved = Math.hypot(game.run('state.player.x') - before.x, game.run('state.player.y') - before.y);
    assert.ok(moved <= 355 / fps + 1e-5);
    distance += moved;
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
    assert.equal(game.run(`${itemExpr}.ownerId`), null);
    assert.equal(game.run('state.player.carryingId'), null);
    assert.deepEqual(game.json(`${itemExpr}.position`), droppedInRoom, 'The dropped object stays in Elizabeth’s room throughout the return.');
  }
  assert.equal(game.run('state.player.forcedReturn'), null);
  assert.ok(distance > 900, 'The return must traverse the longer bedroom-wing route.');
  assert.equal(game.run('state.bedroomStealth.returns'), 1);
}

// A warning at the Reading Room doorway must leave room for the return,
// including when Lucy is on her way to her bedroom in the opposite direction.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=stealth');
  game.run(`{
    const { player, james, girls, bedroomStealth } = state;
    requestJamesBedroomWatch(james, bedroomStealth.config.watch);
    Object.assign(james, { x: 125, y: 1522, mode: 'watching-bedroom-wing', facing: { x: 0, y: -1 },
      onSofaPhone: false, lyingAmount: 0, route: [] });
    Object.assign(james.bedroomWatch, { started: true, dwellRemaining: 30 });
    Object.assign(player, { x: 145, y: 1482, facing: { x: 0, y: -1 }, velocity: { x: 0, y: 0 } });
    const lucy = girls.girls.find(girl => girl.id === 'lucy');
    girls.girls = [lucy];
    const route = girls.config.roomRoutes.lucy.slice(3);
    Object.assign(lucy, { x: 127, y: 1570, facing: { x: 0, y: -1 }, mode: 'going-to-room',
      route, routeIndex: 0, routeTarget: route.at(-1), leftPlayArea: true });
    checkRestrictedDetection();
  }`);
  assert.equal(game.run('state.player.forcedReturn?.returnData.watcherId'), 'james');
  assert.equal(game.run('dynamicBlockerAt(state.player, state.player.forcedReturn.returnData.safeReturnPoint)?.id'), 'james');
  for (let frame = 0; frame < fps * 15 && game.run('state.player.forcedReturn'); frame++) {
    const before = game.json('({ x: state.james.x, y: state.james.y })');
    game.advance(1 / fps, fps);
    const after = game.json('({ x: state.james.x, y: state.james.y })');
    assert.ok(distance(before, after) <= 125 / fps + 1e-5, 'Master walks clear at his normal pace.');
  }
  assert.equal(game.run('state.bedroomStealth.returns'), 1, `${fps} fps: Master clears the doorway during the forced return.`);
  assert.equal(game.run('playerControlLocked()'), false);
  assert.equal(game.run('state.james.mode'), 'household-roaming', 'Master resumes his household rounds.');
}

// Every authored landing can be occupied at once. The seated watcher must
// wait with finite coordinates, then use the physical climb when space clears.
{
  const game = await gameHarness('?scenario=stealth');
  game.advance(.1);
  const homes = game.json('([state.player,...state.girls.girls,state.family.pa,state.family.grandma].map(actor=>({x:actor.x,y:actor.y})))');
  game.run(`{
    const blockers=[state.player,...state.girls.girls,state.family.pa,state.family.grandma];
    state.james.sofaRest.exitCandidates.forEach((point,index)=>Object.assign(blockers[index],point));
    state.family.pa.recruited=true;updateBedroomMission();
  }`);
  game.until("state.status==='playing'", 13);
  game.advance(1/60);
  assert.equal(game.run('Number.isFinite(state.james.x)&&Number.isFinite(state.james.y)'),true);
  assert.equal(game.run('state.james.onSofaPhone'),true,'Fully occupied landings must keep James on the sofa.');
  assert.equal(game.run('state.james.waitingToStand'),true);
  game.run(`{const homes=${JSON.stringify(homes)};[state.player,...state.girls.girls,state.family.pa,state.family.grandma].forEach((actor,index)=>Object.assign(actor,homes[index]));}`);
  game.until("state.james.mode==='household-task'",60,60);
  assert.equal(game.run('canAutonomousStand(state.james,state.james)'),true);
}

for (const fps of [30, 60, 120]) {
  const game = await recruitedGame(fps);
  const watcherStart = game.json('state.watcherStates');
  const sofa = game.json('state.james.sofaRest.seatPoint');
  let sawFloorMovement = false;
  for (let frame = 0; frame < fps * 45 && game.run('state.james.mode') !== 'household-task'; frame++) {
    const before = game.json('({x:state.james.x,y:state.james.y,mode:state.james.mode})');
    game.advance(1 / fps, fps);
    if (game.run("!state.james.onSofaPhone&&state.james.mode!=='getting-up'")) {
      assert.equal(game.run('canAutonomousStand(state.james,state.james)'), true, 'Walking James must fit real geometry and the live cast.');
      if (before.mode !== 'getting-up') assert.ok(Math.hypot(game.run('state.james.x') - before.x, game.run('state.james.y') - before.y) <= 125 / fps + 1e-5);
      sawFloorMovement ||= game.run('state.james.moving');
    }
  }
  assert.equal(game.run('state.james.mode'), 'household-task'); assert.equal(sawFloorMovement, true);
  assert.ok(game.run(`Math.hypot(state.james.x-${sofa.x},state.james.y-${sofa.y})>200`));
  assert.equal(game.run("floorActors().filter(actor=>actor.id==='james').length"), 1);
  assert.deepEqual(game.json('state.watcherStates'), watcherStart, 'Cooking Lorna must not also patrol.');
  assert.equal(game.run('state.lorna.mode'), 'cooking');
  assert.equal(game.run('state.girls.girls.length'), 3); assert.equal(game.run('state.cats.cats.length'), 3);
  game.run("state.james.bedroomWatch.dwellRemaining=10");
  const gaze = game.json('state.james.facing');
  game.advance(.15, fps);
  assert.deepEqual(game.json('state.james.facing'), gaze, 'A watching James must keep his authored gaze while Broichan is elsewhere.');

  // Hold Pa's warning gate long enough for him to perform genuine rug work.
  game.until("state.family.pa.mode==='waiting-for-object'", 60, fps);
  assert.ok(game.run('state.family.pa.completedCount>0'));
  assert.equal(game.run('state.family.hoover.mode'), 'off');
  game.until('Math.hypot(state.family.pa.x-state.family.config.pa.waitPoint.x,state.family.pa.y-state.family.config.pa.waitPoint.y)<=2', 40, fps);
  assert.equal(game.run('state.family.hoover.mode'), 'off');

  const workCount = game.run('state.family.pa.completedCount');
  game.run(`{const item=state.looseItems.find(item=>item.id==='loose-paperback');item.state='loose';item.ownerId=null;item.position={...state.family.config.itemPlacements[0]};}`);
  game.until(`state.family.pa.completedCount===${workCount + 1}`, 50, fps);
  assert.equal(game.run('state.family.hoover.mode'), 'off', 'Pa still clears later rug clutter before object delivery.');
  game.until('state.family.pa.mode==="waiting-for-object"&&Math.hypot(state.family.pa.x-state.family.config.pa.waitPoint.x,state.family.pa.y-state.family.config.pa.waitPoint.y)<=2', 40, fps);

  // Waiting for Pa can legitimately end in a later cuddle. Escape through
  // the actual F control before relocating the fixture into the bedroom;
  // teleporting the dog alone would leave Lucy holding him remotely.
  if (game.run('Boolean(state.girls.cuddledBy)')) {
    game.key('f'); game.until('!state.girls.cuddledBy', 3, fps); game.keyUp('f');
  }
  assert.equal(game.run('playerControlLocked()'),false);

  // Fixture places the same watcher at his corridor post, looking north. The
  // bedroom wall conceals the object approach. WASD performs actual pickup.
  game.run(`{
    const post=state.bedroomStealth.config.watch.waypoints[0];
    Object.assign(state.james,post.position,{mode:'watching-bedroom-wing',facing:{...post.facing},route:[]});
    Object.assign(state.james.bedroomWatch,{waypointIndex:0,dwellRemaining:30,lastSeen:null});
    const item=${itemExpr};Object.assign(state.player,{x:item.position.x-25,y:item.position.y,facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
  }`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  game.key('d'); game.advance(.15, fps); game.keyUp('d');
  assert.equal(game.run('state.player.carryingId'), game.run(`${itemExpr}.id`));
  assert.equal(game.run(`${itemExpr}.ownerId`), 'player');
  assert.equal(game.run('state.player.forcedReturn'), null, 'A wall-shielded approach must remain unseen.');
  game.key('q'); game.keyUp('q');
  assert.equal(game.run('state.player.carryingId'), null); assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run(`${itemExpr}.state`), 'loose');
  const dropped = game.json(`${itemExpr}.position`);
  assert.equal(game.run(`canStandAt(${dropped.x},${dropped.y},${itemExpr}.radius)`), true, 'Q must drop on clear geometry.');
  game.run(`Object.assign(state.player,{x:${dropped.x},y:${dropped.y}-45,velocity:{x:0,y:0}});maybePickUp();
    Object.assign(state.player,{x:${dropped.x},y:${dropped.y},facing:{x:0,y:1}});maybePickUp();`);
  assert.equal(game.run('state.player.carryingId'), game.run(`${itemExpr}.id`));

  // Walking into Lucy's entrance keeps the Dyson in Broichan's mouth.
  game.run(`{const hide=concealmentById.get('lucy-daybed-under');Object.assign(state.player,{x:hide.entryPoint.x,y:hide.entryRegion.y+10,action:null,velocity:{x:0,y:0}})}`);
  game.key('s'); game.advance(.2, fps); game.keyUp('s');
  assert.equal(game.run('state.player.crawlSpaceId'), 'lucy-daybed-under');
  game.key('s'); game.until('bedroomSightPoints().length===0', 2, fps); game.keyUp('s');
  const detections = game.run('state.bedroomStealth.detections');
  game.run(`{
    const door=layers.architecture.doors.find(candidate=>candidate.id==='lucy-bedroom-door').portal;
    const post={position:{x:door.x+door.width+66,y:door.y+door.height/2}};
    const dx=state.player.x-post.position.x,dy=state.player.y-post.position.y,length=Math.hypot(dx,dy);
    Object.assign(state.james,post.position,{mode:'watching-bedroom-wing',facing:{x:dx/length,y:dy/length},route:[]});
    Object.assign(state.james.bedroomWatch,{waypointIndex:1,dwellRemaining:30,lastSeen:null});
  }`);
  assert.equal(game.run(`Boolean(detectionAt(state.player,
    restrictedRegions.find(region=>region.id===state.bedroomStealth.config.regionId),
    [{id:'james',regionId:state.bedroomStealth.config.regionId,sight:state.bedroomStealth.config.watch.sight}],
    {james:{position:state.james,facing:state.james.facing}},solids.filter(solid=>solid.id!=='lucy-daybed')))`), true,
    'Removing only the supporting bed from this diagnostic ray must expose the fully covered body; other walls remain in the test.');
  game.run('checkRestrictedDetection()');
  assert.equal(game.run('state.player.forcedReturn'), null, 'Active bed concealment must suppress an otherwise-positive James sighting.');
  game.run(`{const post=state.bedroomStealth.config.watch.waypoints[0];Object.assign(state.james,post.position,{facing:{...post.facing}});state.james.bedroomWatch.waypointIndex=0;}`);
  game.advance(.2, fps);
  assert.equal(game.run('state.bedroomStealth.detections'), detections);
  assert.equal(game.run(`${itemExpr}.ownerId`), 'player');
  game.key('w'); game.until('state.player.crawlSpaceId===null', 3, fps); game.keyUp('w');
  assert.equal(game.run('state.player.crawlSpaceId'), null, 'WASD must physically leave the bed concealment.');

  // A real sighting in the clear corridor locks controls. A temporary barrier
  // blocks the return, then removal allows the same physical route to recover.
  game.run(`{
    const post=state.bedroomStealth.config.watch.waypoints[0];
    Object.assign(state.player,{x:125,y:1350,action:null,velocity:{x:0,y:0},crawlSpaceId:null});
    // Keep the cast in their rooms while isolating the corridor catch.
    for (const girl of state.girls.girls) Object.assign(girl, state.bedroomStealth.config.inspection.girls[girl.id].position,
      {mode:'reacting',reactionRemaining:100,seat:null});
    const starts=[0,-8,8,-16,16,-24,24,-32,32].map(offset=>({x:post.position.x+offset,y:post.position.y}));
    const start=starts.find(point=>canAutonomousStand(state.james,point)
      && canAutonomousTraverse(state.james,point,{x:(point.x+state.player.x)/2,y:(point.y+state.player.y)/2}));
    if (!start) throw new Error('Master needs a clear approach to the sighting.');
    Object.assign(state.james,start,{mode:'watching-bedroom-wing',facing:{...post.facing},route:[]});
    Object.assign(state.james.bedroomWatch,{waypointIndex:0,dwellRemaining:30,lastSeen:null});
    solids.push({id:'qa-return-barrier',type:'rect',x:80,y:1480,width:90,height:14});
    state.family.config.pa.waitPoint={x:125,y:1645};
    state.debugTimerFrozen=false;setLornaEnabled(true);checkRestrictedDetection();
  }`);
  assert.equal(game.run('state.player.forcedReturn.returnData.watcherId'), 'james');
  assert.equal(game.run('state.james.mode'), 'intervening-bedroom-wing');
  assert.equal(game.run('state.james.bedroomWatch.lastSeen.y'), 1350);
  const caughtDrop = game.json(`${itemExpr}.position`);
  assert.equal(game.run(`${itemExpr}.state`), 'loose', 'A James sighting must drop the mouth item before even a blocked return.');
  assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run('state.player.carryingId'), null);
  assert.equal(game.run(`canStandAt(${caughtDrop.x},${caughtDrop.y},${itemExpr}.radius)`), true);
  assert.equal(game.run(`isInRestrictedRegion(${JSON.stringify(caughtDrop)},restrictedRegions[0])`), true,
    'The catch cannot drop the object over the permitted boundary.');
  const jamesCaughtAt = game.json('({x:state.james.x,y:state.james.y})');
  const taxi = game.run('state.family.visitorElapsed');
  const catchPosition = game.json('({x:state.player.x,y:state.player.y})');
  game.key('a');
  const closestIntervention = game.run(`(() => {
    let closest = Math.hypot(state.james.x-${catchPosition.x}, state.james.y-${catchPosition.y});
    for (let frame=0; frame<${fps}; frame+=1) {
      update(${1 / fps});
      closest = Math.min(closest, Math.hypot(state.james.x-${catchPosition.x}, state.james.y-${catchPosition.y}));
    }
    return closest;
  })()`);
  game.keyUp('a');
  close(game.run('state.player.x'), catchPosition.x, 'A blocked return must not teleport');
  close(game.run('state.player.y'), catchPosition.y, 'A blocked return waits physically');
  close(game.run('state.family.visitorElapsed') - taxi, 1, 'Existing taxi time advances once');
  assert.ok(closestIntervention < distance(jamesCaughtAt, catchPosition) - 10,
    'James must physically approach the observed spot before making room for the forced return.');
  assert.equal(game.run('state.james.bedroomWatch.lastSeen.y'), 1350, 'Intervention targets the observed position rather than tracking through walls.');
  assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run(`${itemExpr}.state`), 'loose');
  assert.deepEqual(game.json(`${itemExpr}.position`), caughtDrop, 'Waiting at the dropped object must not immediately pick it up again.');
  game.run("setLornaEnabled(false);solids.splice(solids.findIndex(solid=>solid.id==='qa-return-barrier'),1)");
  assert.ok(game.run('state.player.forcedReturn'), 'Pausing the guest countdown must preserve the James challenge.');
  const pausedTaxiTime = game.run('state.family.visitorElapsed');
  let returnDistance = 0;
  for (let frame = 0; frame < fps * 30 && game.run('Boolean(state.player.forcedReturn)'); frame++) {
    const before = game.json('({x:state.player.x,y:state.player.y})');
    game.advance(1 / fps, fps);
    const after = game.json('({x:state.player.x,y:state.player.y})');
    const travelled = Math.hypot(after.x - before.x, after.y - before.y);
    assert.ok(travelled <= 355 / fps + 1e-5, 'Every return step must be physical at the configured speed.');
    returnDistance += travelled;
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true, 'Return must respect real solids and actors.');
    assert.equal(game.run(`${itemExpr}.ownerId`), null);
    assert.equal(game.run('state.player.carryingId'), null);
    assert.deepEqual(game.json(`${itemExpr}.position`), caughtDrop);
  }
  assert.equal(game.run('state.player.forcedReturn'), null); assert.ok(returnDistance > 100);
  assert.equal(game.run('state.bedroomStealth.returns'), 1);
  close(game.run('state.player.y'), game.run('state.bedroomStealth.config.forcedReturn.safeReturnPoint.y'), 'Return ends at permitted doorway');
  close(game.run('state.family.visitorElapsed'), pausedTaxiTime, 'The guest countdown remains paused during a practice return');
  assert.equal(game.run('state.status'), 'playing');
  assert.equal(game.run('state.family.hoover.mode'), 'off', 'A dropped object is still undelivered work for Pa.');
  assert.equal(game.run('state.bedroomStealth.objectDropped'), true);
  game.run('updateHud()');
  assert.match(game.element('#mission-hint').textContent, /where the Dyson was dropped/,
    'After a catch, the cue must point to the dropped object rather than its original bedroom.');
  // Return to the dropped prop through the real pickup transition. The fixture
  // isolates reacquisition from the separate full collision/avoidance journey.
  game.run(`Object.assign(state.player,{x:${caughtDrop.x},y:${caughtDrop.y}-45,velocity:{x:0,y:0}});maybePickUp();
    Object.assign(state.player,${JSON.stringify(caughtDrop)});maybePickUp();`);
  assert.equal(game.run(`${itemExpr}.ownerId`), 'player');
  assert.equal(game.run('state.player.carryingId'), game.run(`${itemExpr}.id`));
  assert.equal(game.run('state.bedroomStealth.objectDropped'), false);

  // The Pa marker follows his actual actor. Facing and walking toward him
  // enters the entire mouth-item bound without overlapping either body.
  const delivery = game.json(`(() => {
    const pa=state.family.pa;
    for (const [x,y,key] of [[0,1,'w'],[0,-1,'s'],[1,0,'a'],[-1,0,'d']]) {
      const point={x:pa.x+x*55,y:pa.y+y*55};
      if (!canStandAt(point.x,point.y,state.player.radius) || isSightBlocked(point,pa,solids)) continue;
      Object.assign(state.player,point,{facing:{x:-x,y:-y},velocity:{x:0,y:0},action:null});
      const screen={id:'qa-delivery-screen',type:'rect',x:pa.x+x*15-(y?30:1),y:pa.y+y*15-(x?30:1),
        width:y?60:2,height:x?60:2};
      return {key,screen};
    }
    throw new Error('Pa needs a clear delivery approach.');
  })()`);
  const marker = game.json("activeStorageDestinations().find(destination=>destination.id==='pa-retrieval')");
  close(marker.position.x, game.run('state.family.pa.x'), 'Delivery marker follows Pa');
  assert.equal(game.run('state.family.hoover.mode'), 'off');
  assert.equal(game.run(`Math.hypot(playerCarriedItemPose().position.x-state.family.pa.x,playerCarriedItemPose().position.y-state.family.pa.y)+${itemExpr}.radius<=state.bedroomStealth.config.destination.radius`), true, 'Occluded-delivery control must be within the marker bounds.');
  game.run(`solids.push(${JSON.stringify(delivery.screen)})`);
  game.run('maybeStore()');
  assert.equal(game.run(`${itemExpr}.state`), 'carried', 'A delivery marker must not accept the object through a solid.');
  assert.equal(game.run(`${itemExpr}.ownerId`), 'player');
  game.run("solids.splice(solids.findIndex(solid=>solid.id==='qa-delivery-screen'),1)");
  game.key(delivery.key); game.advance(.15, fps); game.keyUp(delivery.key);
  assert.equal(game.run(`${itemExpr}.state`), 'stored'); assert.equal(game.run(`${itemExpr}.ownerId`), null);
  assert.equal(game.run('state.player.carryingId'), null); assert.equal(game.run('state.bedroomStealth.phase'), 'delivered');
  assert.equal(game.run('state.bedroomStealth.deliveries'), 1);
  game.run(`{const point=nearbyClearPoint({x:state.family.pa.x+180,y:state.family.pa.y+90},p=>canStandAt(p.x,p.y,state.player.radius));if(!point)throw new Error('No clear observation point');Object.assign(state.player,point,{velocity:{x:0,y:0}})}`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  game.until("state.family.hoover.mode==='finished'", 90, fps);
  game.run(`for(const item of requiredItems()) item.state='stored';for(const girl of state.girls.girls)girl.roomItemsRemaining=0;checkCompletion();`);
  assert.equal(game.run('state.status'), 'success', 'Pressure-free completion must still win.');
  assert.equal(game.run('state.ending.kind'), 'kisses');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.bedroomStealth.phase'), 'waiting-for-pa');
  assert.equal(game.run('state.bedroomStealth.detections'), 0); assert.equal(game.run('state.bedroomStealth.deliveries'), 0);
  assert.equal(game.run(`${itemExpr}.state`), 'misplaced'); assert.equal(game.run('state.james.onSofaPhone'), true);
  assert.equal(game.run('state.family.pa.recruited'), false);
  assert.deepEqual(snapshot(game), snapshot(await gameHarness('?scenario=stealth')), 'Restart restores the complete seeded setup.');
}
// Incremental route search can legitimately take longer than the temporary
// blockage retry. One route node per frame must retain its goal and finish.
{
  const originalPerformance = globalThis.performance;
  let tick = 0;
  globalThis.performance = {now: () => {tick += 4; return tick;}};
  try {
    const james = createJames({spawn:{x:100,y:100},navigation:{bounds:{x:0,y:0,width:700,height:700}}});
    const wall = {id:'divider',type:'rect',x:280,y:20,width:40,height:520};
    const context = {items:[],destinations:[],solids:[wall],player:{id:'player',x:650,y:650,radius:12}};
    requestJamesBedroomWatch(james,{waypoints:[
      {position:{x:500,y:100},facing:{x:1,y:0},dwellSeconds:3},
      {position:{x:500,y:150},facing:{x:0,y:1},dwellSeconds:3},
    ]});
    let frames=0;
    for(;frames<12000&&james.mode!=='watching-bedroom-wing';frames++) {
      const before = {x:james.x,y:james.y};
      updateJames(james,1/60,context);
      assert.equal(circleTouchesSolid(james.x,james.y,james.radius,wall),false);
      assert.ok(Math.hypot(james.x-before.x,james.y-before.y)<=105/60+1e-6);
    }
    assert.equal(james.mode,'watching-bedroom-wing');
    assert.equal(james.bedroomWatch.waypointIndex,0,'A pending incremental search must not be abandoned as a blocked post.');
    assert.ok(frames>150,'The fixture must outlast the normal blocked retry interval.');
  } finally {globalThis.performance=originalPerformance;}
}
console.log('Bedroom stealth PASS: ordering, actual Pa B, physical James transition and continuous household rounds, blocked recovery, actual gaze, bounded occluded sight, pickup/drop/ownership, movement-only hiding, blocked physical returns with clear-floor object drops and reacquisition, one-clock pressure and practice, Pa delivery/hoover gate, full cast and seeded restart at 30/60/120 fps.');
