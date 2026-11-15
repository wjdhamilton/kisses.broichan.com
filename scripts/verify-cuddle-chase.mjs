import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls, requestGirlsLego, GIRLS_PROTOTYPE } from '../src/girls-encounter.js';
import { updateGirlCuddleChase } from '../src/girls-cuddle-chase.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { gameHarness } from './lib/game-harness.mjs';

const ids = ['elizabeth', 'julia', 'lucy'];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copy = value => JSON.parse(JSON.stringify(value));
function fixture(firstGirl = 'lucy', extras = {}) {
  const encounter = createGirlsEncounter({
    id: 'cuddle-pursuit-test', cuddleEnabled: true, preLegoCuddleSeconds: 3,
    legoInitiallyPacked: true, fartSupply: 0, random: () => .5,
    girls: ids.map((id, index) => ({ id, label: id, initialMode: 'mischief',
      spawn: id === firstGirl ? { x: 0, y: 0 } : { x: -600 - index * 80, y: 100 },
      messDropCount: 0, roomItems: 0 })),
    lego: [{ id: 'block', position: { x: 500, y: 500 } }],
    legoTub: { id: 'tub', position: { x: 500, y: 500 }, radius: 24 },
    playCircle: { centre: { x: 500, y: 500 }, radius: 60 },
    roamTargets: [], furnitureSitChance: 0,
  });
  for (const girl of encounter.girls) {
    girl.roamActivityRemaining = Infinity; girl.wanderPause = Infinity;
  }
  const player = { id: 'player', x: 170, y: 0, radius: 12,
    impactRecovery: 0, carryingId: 'owned-prop' };
  const item = { id: 'owned-prop', state: 'carried', ownerId: 'player' };
  const targets = [];
  const context = {
    player, items: [item], solids: [], cuddleChaseEnabled: true,
    isWalkable: () => true,
    canActorStand(actor, point) {
      return [player, ...encounter.girls].every(other => other.id === actor.id
        || distance(point, other) >= actor.radius + other.radius - .001);
    },
    planRoute(_girl, target) { targets.push({ ...target }); return [{ ...target }]; },
    ...extras,
  };
  const step = dt => updateGirls(encounter, dt, context);
  const advance = (seconds, fps) => {
    const frames = Math.round(seconds * fps);
    for (let frame = 0; frame < frames; frame++) step(1 / fps);
  };
  const until = (predicate, seconds, fps) => {
    for (let frame = 0; frame < Math.ceil(seconds * fps) && !predicate(); frame++) step(1 / fps);
    assert.ok(predicate(), `Cuddle pursuit failed at ${fps}fps: ${JSON.stringify(encounter.girls.map(girl => ({ id: girl.id, mode: girl.mode, x: girl.x, y: girl.y })))}`);
  };
  return { encounter, player, item, context, targets, step, advance, until,
    girl: encounter.girls.find(girl => girl.id === firstGirl) };
}

for (const fps of [30, 60, 120]) for (const id of ids) {
  const f = fixture(id);
  f.step(1 / fps);
  assert.equal(f.girl.mode, 'chasing-cuddle');
  assert.ok(f.girl.x > 0, 'A visible girl should physically pursue a distant dog.');
  f.until(() => f.encounter.cuddledBy !== null, 3, fps);
  assert.equal(f.encounter.cuddledBy, id);
  assert.equal(f.encounter.cuddleDuration, 3);
  assert.equal(f.encounter.girls.filter(girl => girl.mode === 'cuddling').length, 1);
  assert.ok(distance(f.girl, f.player) <= GIRLS_PROTOTYPE.cuddleRange);
  assert.ok(distance(f.girl, f.player) >= f.girl.radius + f.player.radius - .001,
    'A catch must not walk a girl through the dog.');
  assert.equal(f.encounter.girls.some(girl => girl.cuddleChase || girl.mode === 'chasing-cuddle'), false,
    'All other chases must stop when a girl catches Broichan.');
  f.advance(3, fps);
  assert.equal(f.encounter.cuddledBy, null);
  assert.equal(f.encounter.cuddleReleaseRemaining, GIRLS_PROTOTYPE.cuddleReleaseGraceByGirl[id]);
  // Put all three at valid nearby contact points. The releasing girl's grace
  // period protects Broichan from the entire cast, including a different girl.
  for (const [index, girl] of f.encounter.girls.entries()) {
    const angle = index * Math.PI * 2 / 3;
    Object.assign(girl, { x: f.player.x + Math.cos(angle) * 29,
      y: f.player.y + Math.sin(angle) * 29, mode: 'mischief',
      wanderPause: Infinity, roamActivityRemaining: Infinity });
  }
  const grace = f.encounter.cuddleReleaseRemaining;
  for (let frame = 0; frame < grace * fps - 1; frame++) {
    f.step(1 / fps);
    assert.equal(f.encounter.cuddledBy, null, 'No girl may recapture during the shared grace period.');
    assert.equal(f.encounter.girls.some(girl => girl.mode === 'chasing-cuddle'), false,
      'Cooldown must suppress pursuit as well as the grab.');
  }
  assert.ok(f.encounter.cuddleReleaseRemaining > 0);
  f.step(1 / fps);
  assert.ok(f.encounter.cuddledBy, 'Cuddles become available when the existing cooldown actually expires.');
  assert.equal(f.player.carryingId, 'owned-prop');
  assert.deepEqual(f.item, { id: 'owned-prop', state: 'carried', ownerId: 'player' });
}

for (const fps of [30, 60, 120]) {
  const moving = fixture(); moving.player.x = 220;
  moving.advance(.2, fps);
  moving.player.y = 110;
  moving.advance(.5, fps);
  assert.ok(moving.girl.y > 10, 'Pursuit must follow the moving dog rather than finish a stale route.');
  assert.ok(moving.targets.some(target => target.y > 50), 'The actual shared planner receives the changed approach.');
  assert.equal(moving.encounter.cuddledBy, null);

  const hidden = fixture('lucy', { solids: [{ type: 'rect', x: 75, y: -100, width: 8, height: 200 }] });
  hidden.advance(.5, fps);
  assert.equal(hidden.girl.mode, 'mischief');
  assert.equal(hidden.targets.length, 0, 'A solid wall must prevent chase acquisition.');
  assert.equal(hidden.encounter.cuddledBy, null);

  const lost = fixture(); lost.advance(.1, fps);
  lost.context.solids.push({ type: 'rect', x: 75, y: -100, width: 8, height: 200 });
  lost.step(1 / fps);
  assert.equal(lost.girl.mode, 'mischief', 'A new occluding wall ends pursuit.');
  assert.equal(lost.girl.cuddleChase, null);
  assert.ok(!circleTouchesSolid(lost.girl.x, lost.girl.y, lost.girl.radius, lost.context.solids[0]));

  const far = fixture(); far.advance(.1, fps); far.player.x = 600; far.step(1 / fps);
  assert.equal(far.girl.mode, 'mischief', 'A dog who gets well away is no longer pursued.');

  const blocked = fixture('lucy', { planRoute: () => null });
  blocked.advance(3, fps);
  assert.deepEqual({ x: blocked.girl.x, y: blocked.girl.y }, { x: 0, y: 0 });
  assert.equal(blocked.encounter.cuddledBy, null, 'A rejected route never creates a remote cuddle.');
  blocked.context.planRoute = (_girl, target) => [{ ...target }];
  blocked.until(() => blocked.encounter.cuddledBy !== null, 4, fps);

  const ended = fixture(); ended.advance(.1, fps); ended.context.cuddleChaseEnabled = false;
  ended.step(1 / fps);
  assert.equal(ended.girl.mode, 'mischief');
  assert.equal(ended.girl.cuddleChase, null, 'Chapter completion clears pursuit immediately.');
  const lego = fixture(); lego.advance(.1, fps); requestGirlsLego(lego.encounter);
  assert.equal(lego.encounter.girls.some(girl => girl.cuddleChase), false);
  lego.step(1 / fps);
  assert.equal(lego.encounter.girls.some(girl => girl.mode === 'chasing-cuddle'), false,
    'Lego gathering must never restore a stale chase route.');
}

for (const mode of ['going-to-room', 'going-to-cat', 'carrying-cat', 'tidying',
  'going-to-lego', 'playing', 'seated-on-furniture', 'climbing-onto-seat', 'couch-flipping']) {
  const f = fixture(); f.girl.mode = mode;
  f.girl.carriedToRoomCatId = mode === 'carrying-cat' ? 'reserved-cat' : null;
  const before = copy({ mode: f.girl.mode, carried: f.girl.carriedToRoomCatId });
  updateGirlCuddleChase(f.girl, f.encounter, .1, f.context);
  assert.deepEqual(copy({ mode: f.girl.mode, carried: f.girl.carriedToRoomCatId }), before,
    'Pursuit may not interrupt mandatory work, perched activities or carried cats.');
}

function placeRuntimeAudience(game) {
  game.run(`{
    const girl=state.girls.girls.find(girl=>girl.id==='lucy');
    const player=state.player;
    const point=[80,100,120,150].flatMap(radius=>Array.from({length:16},(_,index)=>({
      x:player.x+Math.cos(index*Math.PI/8)*radius,y:player.y+Math.sin(index*Math.PI/8)*radius})))
      .find(point=>canAutonomousStand(girl,point)&&!isSightBlocked(point,player,solids));
    if(!point)throw new Error('A real collision-clear chase start is required.');
    Object.assign(girl,point,{mode:'mischief',seat:null,acrobatics:null,catTask:null,
      carriedToRoomCatId:null,route:null,routeTarget:null,cuddleChase:null,
      cuddleChaseRetryRemaining:0,roamActivityRemaining:100,wanderPause:100});
    state.player.action=null;state.player.velocity={x:0,y:0};
  }`);
}
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=furniture');
  placeRuntimeAudience(game); game.advance(.1, fps);
  assert.equal(game.run('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")'), false,
    'The furniture entry must still let Broichan recruit James before pursuit starts.');
  game.run('state.livingRoomMission.furnitureWorkStarted=true');
  game.until('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")', 3, fps);
  const paused = game.json('({girls:state.girls,items:state.looseItems,player:state.player})');
  game.run('controlsPanel.hidden=false'); game.advance(2, fps);
  assert.deepEqual(game.json('({girls:state.girls,items:state.looseItems,player:state.player})'), paused);
  game.run('controlsPanel.hidden=true;storyUI={paused:true,editing:false,render(){}}');
  game.advance(2, fps);
  assert.deepEqual(game.json('({girls:state.girls,items:state.looseItems,player:state.player})'), paused,
    'Story reading freezes pursuit and ownership together.');
  game.run('storyUI=null;state.livingRoomMission.complete=true;update(0)');
  assert.equal(game.run('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle"||girl.cuddleChase)'), false);
  game.key('r'); game.keyUp('r');
  assert.equal(game.run('state.livingRoomMission.furnitureWorkStarted'), false);
  assert.equal(game.run('state.girls.cuddleReleaseRemaining'), 0);
  assert.equal(game.run('state.girls.girls.every(girl=>!girl.cuddleChase&&girl.cuddleChaseRetryRemaining===0)'), true);
  const qa = await gameHarness('?scenario=living-room');
  placeRuntimeAudience(qa); qa.run('state.livingRoomMission.furnitureWorkStarted=true'); qa.advance(.1, fps);
  assert.equal(qa.run('state.girls.girls.some(girl=>girl.mode==="chasing-cuddle")'), false,
    'Existing focused living-room QA remains an opt-out from ordinary chapter pursuit.');
}
console.log('Cuddle chase PASS: visible physical pursuit/catch, moving-target routes, walls/lost sight/range, blocked recovery, one cuddle with original whole-cast7/5/3s grace and3s hold, protected activities/ownership, chapter/Lego cancellation, runtime gating, pause/restart and QA opt-out at30/60/120fps.');
