import assert from 'node:assert/strict';
import { createGirlsEncounter, updateGirls } from '../src/girls-encounter.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { gameHarness } from './lib/game-harness.mjs';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = actor => ({ x: actor.x, y: actor.y });
const gridLine = (end, cell = 12) => [
  ...Array.from({ length: Math.floor(end / cell) }, (_, index) => ({ x: (index + 1) * cell, y: 0 })),
  ...(end % cell ? [{ x: end, y: 0 }] : []),
];

function fixture({ route = gridLine(480), spawn = { x: 0, y: 0 },
  mode = 'going-to-room', chase = null, solids = [], actors = [], planRoute } = {}) {
  const encounter = createGirlsEncounter({
    id: 'route-following', cuddleEnabled: Boolean(chase), legoInitiallyPacked: true,
    preLegoCuddleSeconds: 3, random: () => .5, furnitureSitChance: 0,
    girls: [{ id: 'lucy', label: 'Lucy', spawn, initialMode: chase ? 'mischief' : mode,
      roomItems: 99, messDropCount: 0 }],
    lego: [], roamTargets: [],
  });
  const girl = encounter.girls[0];
  const player = { id: 'player', x: chase ? 240 : -1000, y: 0, radius: 12 };
  Object.assign(girl, { route: route.map(value => ({ ...value })), routeIndex: 0,
    routeTarget: { ...route.at(-1) }, roamActivityRemaining: Infinity, wanderPause: Infinity });
  const context = {
    player, solids, cuddleChaseEnabled: Boolean(chase),
    cuddleChaseAggressive: chase === 'aggressive', isWalkable: () => true,
    canActorStand(actor, position, { ignoreActorIds = [] } = {}) {
      const ignored = new Set([actor.id, ...ignoreActorIds]);
      return [player, ...encounter.girls, ...actors].every(other => ignored.has(other.id)
        || distance(position, other) >= actor.radius + other.radius - 1e-6);
    },
    blockerAt(actor, position) {
      return [player, ...actors].find(other => other.id !== actor.id
        && distance(position, other) < actor.radius + other.radius - 1e-6) ?? null;
    },
    planRoute: planRoute ?? ((_actor, target) => gridLine(target.x)),
  };
  const step = dt => updateGirls(encounter, dt, context);
  const advance = (seconds, fps) => {
    for (let frame = 0; frame < Math.round(seconds * fps); frame++) step(1 / fps);
  };
  return { encounter, girl, player, context, actors, step, advance };
}

// A dense route comes from the real 12-unit navigation grid. Finishing one
// grid edge must leave the rest of that frame's distance for following edges.
for (const fps of [30, 60, 120]) for (const [chase, speed] of [[null, 88], ['gentle', 140], ['aggressive', 190]]) {
  const f = fixture({ chase });
  f.advance(1, fps);
  assert.ok(Math.abs(f.girl.x - speed) < 1e-6,
    `${fps} fps ${chase ?? 'room route'}: expected ${speed} units in one second, got ${f.girl.x}.`);
  assert.ok(Math.abs(f.girl.y) < 1e-6);
}

for (const fps of [30, 60, 120]) {
  const duplicate = fixture({ route: [{ x: 0, y: 0 }, { x: 0, y: 0 },
    { x: .1, y: 0 }, { x: .1, y: 0 }, { x: .2, y: 0 }, { x: 48, y: 0 }] });
  duplicate.step(1 / fps);
  assert.ok(Math.abs(duplicate.girl.x - 88 / fps) < 1e-6,
    'Duplicate points and short edges must neither waste nor create a movement budget.');

  const arrival = fixture({ route: [{ x: .1, y: 0 }] });
  arrival.step(1 / fps);
  assert.ok(Math.abs(arrival.girl.x - .1) < 1e-6, 'Arrival must stop at the exact task endpoint.');
  assert.equal(arrival.girl.mode, 'tidying');
  assert.ok(arrival.girl.roomTidyElapsed <= 1 / fps - .1 / 88 + 1e-6,
    'The new room task may use only remaining time, never reuse the entire movement frame.');

  const staircase = Array.from({ length: 10 }, (_, index) => [
    { x: (index + 1) * 12, y: index * 12 },
    { x: (index + 1) * 12, y: (index + 1) * 12 },
  ]).flat();
  const open = fixture({ route: staircase });
  let maxDeviation = 0, turns = 0, lastDirection = null;
  for (let frame = 0; frame < fps; frame++) {
    const before = point(open.girl);
    open.step(1 / fps);
    const moved = distance(before, open.girl);
    if (moved > 1e-6) {
      const direction = { x: (open.girl.x - before.x) / moved, y: (open.girl.y - before.y) / moved };
      if (lastDirection && lastDirection.x * direction.x + lastDirection.y * direction.y < .98) turns++;
      lastDirection = direction;
    }
    maxDeviation = Math.max(maxDeviation, Math.abs(open.girl.x - open.girl.y));
  }
  assert.ok(maxDeviation < 4 && turns <= 1,
    'An open-floor staircase should become a smooth route instead of visibly following grid zigzags.');
  assert.ok(Math.abs(distance({ x: 0, y: 0 }, open.girl) - 88) < 1e-6);

  // The straight centre line is clear, but the girl's full radius would hit
  // this top wall edge. Smoothing has to retain a safe route over the corner.
  const wall = { id: 'corner-wall', type: 'rect', x: 60, y: 0, width: 20, height: 100 };
  const corner = fixture({ spawn: { x: 0, y: -10 }, solids: [wall],
    route: [{ x: 40, y: -20 }, { x: 100, y: -20 }, { x: 140, y: -10 }],
    planRoute: () => null });
  for (let frame = 0; frame < 4 * fps && corner.girl.mode === 'going-to-room'; frame++) {
    const before = point(corner.girl);
    corner.step(1 / fps);
    const travel = distance(before, corner.girl);
    assert.ok(travel <= 88 / fps + 1e-6);
    for (let sample = 1; sample <= 5; sample++) {
      const t = sample / 5;
      assert.equal(circleTouchesSolid(before.x + (corner.girl.x - before.x) * t,
        before.y + (corner.girl.y - before.y) * t, corner.girl.radius, wall), false,
      'A smoothed route must clear the wall with the entire actor radius.');
    }
  }
  assert.equal(corner.girl.mode, 'tidying', 'The safe corner detour must still complete the original room task.');
  assert.deepEqual(point(corner.girl), { x: 140, y: -10 });

  const rotatedWall = { ...wall, id: 'rotated-furniture', type: 'rotated-rect', rotationDegrees: 35 };
  const rotated = fixture({ spawn: { x: 0, y: -10 }, solids: [rotatedWall],
    route: [{ x: 0, y: -40 }, { x: 140, y: -40 }, { x: 140, y: -10 }], planRoute: () => null });
  for (let frame = 0; frame < 4 * fps && rotated.girl.mode === 'going-to-room'; frame++) {
    const before = point(rotated.girl);
    rotated.step(1 / fps);
    for (let sample = 1; sample <= 5; sample++) {
      const t = sample / 5;
      assert.equal(circleTouchesSolid(before.x + (rotated.girl.x - before.x) * t,
        before.y + (rotated.girl.y - before.y) * t, rotated.girl.radius, rotatedWall), false,
      'Smoothing must respect a rotated furniture corner, including its full actor clearance.');
    }
  }
  assert.equal(rotated.girl.mode, 'tidying');
  assert.deepEqual(point(rotated.girl), { x: 140, y: -10 });

  for (const blockerKind of ['actor', 'player']) {
    const blocker = { id: blockerKind === 'player' ? 'player' : 'zzz-blocker', x: 70, y: 0, radius: blockerKind === 'player' ? 12 : 14 };
    const actors = [];
    const requestedGoals = [];
    const traffic = fixture({ route: gridLine(240), actors,
      planRoute: (actor, target) => {
        requestedGoals.push({ ...target });
        return [{ x: actor.x, y: -50 }, { x: 120, y: -50 }, { ...target }];
      } });
    traffic.advance(.2, fps);
    if (blockerKind === 'player') Object.assign(traffic.player, blocker);
    else actors.push(blocker);
    for (let frame = 0; frame < 6 * fps && traffic.girl.mode === 'going-to-room'; frame++) {
      const before = point(traffic.girl);
      traffic.step(1 / fps);
      assert.ok(distance(before, traffic.girl) <= 88 / fps + 1e-6);
      assert.ok(distance(traffic.girl, blocker) >= traffic.girl.radius + blocker.radius - 1e-6,
        'A newly arrived actor must invalidate the old shortcut before any overlap.');
    }
    assert.ok(requestedGoals.length > 0, 'A late blocker must request a physical detour.');
    assert.ok(requestedGoals.every(goal => goal.x === 240 && goal.y === 0),
      'Replanning may change intermediate edges but must preserve the original task endpoint.');
    assert.equal(traffic.girl.mode, 'tidying');
    assert.deepEqual(point(traffic.girl), { x: 240, y: 0 });
  }

  const carrier = fixture({ route: gridLine(240), mode: 'carrying-cat' });
  const cat = { id: 'owned-cat', mode: 'carried', surface: 'carried', carriedBy: 'lucy',
    x: 0, y: 0, radius: 13, cuddleSpot: { x: 240, y: 0 } };
  carrier.context.cats = { cats: [cat], handledCatIds: [] };
  const task = { targetCatId: cat.id, resumeMode: 'tidying', returnToLego: false };
  carrier.girl.catTask = task;
  carrier.advance(1, fps);
  assert.ok(Math.abs(carrier.girl.x - 88) < 1e-6);
  assert.equal(carrier.girl.catTask, task, 'Route following must preserve ownership of the live cat task.');
  assert.equal(cat.carriedBy, 'lucy'); assert.equal(cat.mode, 'carried');
  assert.ok(distance(cat, carrier.girl) <= 1 + 1e-6, 'The carried cat must remain physically attached during movement.');
  for (let frame = 0; frame < 4 * fps && carrier.girl.mode === 'carrying-cat'; frame++) carrier.step(1 / fps);
  assert.deepEqual(point(carrier.girl), { x: 240, y: 0 });
  assert.deepEqual(point(cat), { x: 240, y: 0 });
  assert.equal(carrier.girl.catTask, null);
  assert.equal(cat.mode, 'cuddling-in-room'); assert.equal(cat.carriedBy, null);
  assert.deepEqual(carrier.context.cats.handledCatIds, [cat.id]);
}

// A large update still sweeps every traversed edge. Safe endpoints on both
// sides of a thin wall never authorize stepping through it in one frame.
const thinWall = { type: 'rect', x: 20, y: -100, width: 2, height: 200 };
const tunnelling = fixture({ route: [{ x: 44, y: 0 }], solids: [thinWall], planRoute: () => null });
tunnelling.step(.5);
assert.ok(tunnelling.girl.x <= 6, 'Full-radius wall contact must stop an ordinary route before the wall.');
assert.equal(circleTouchesSolid(tunnelling.girl.x, tunnelling.girl.y, tunnelling.girl.radius, thinWall), false);

const playerTunnel = fixture({ route: [{ x: 88, y: 0 }], planRoute: () => null });
Object.assign(playerTunnel.player, { x: 44, y: 0 });
playerTunnel.step(1);
assert.ok(playerTunnel.girl.x <= 18, 'A clear endpoint beyond Broichan must not authorize tunnelling through his circle.');
assert.ok(distance(playerTunnel.girl, playerTunnel.player) >= 26 - 1e-6);

// Exercise the real game coordinator, not just the pure single-edge return
// helper. Normal movement and floor/solid admission remain active throughout.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=character');
  game.run(`{
    const route=Array.from({length:20},(_,index)=>({x:140,y:1190+(index+1)*12}));
    if(!route.every(p=>canStandAt(p.x,p.y,state.player.radius)))throw new Error('Return fixture must use real clear floor.');
    state.player=beginRestrictedReturn({...state.player,x:140,y:1190,crawlSpaceId:null},
      {route,safeReturnPoint:route.at(-1),runSpeed:300,watcherId:'movement-budget-test'});
    for(let frame=0;frame<${fps / 2};frame++)updateForcedReturn(${1 / fps});
  }`);
  assert.ok(Math.abs(game.run('state.player.y') - 1340) < 1e-6,
    'Real forced-return movement must retain distance left over at dense navigation waypoints.');
  assert.equal(game.run('state.player.x'), 140);
}

const blockedReturn = await gameHarness('?scenario=character');
blockedReturn.run(`{
  const end={x:100,y:1360};
  state.player=beginRestrictedReturn({...state.player,x:100,y:1260,crawlSpaceId:null},
    {route:[end],safeReturnPoint:end,runSpeed:300,watcherId:'movement-budget-test'});
  if(!canTraverseReturnRoute(state.player,end))throw new Error('The original return edge must be clear.');
  solids.push({id:'late-return-wall',type:'rect',x:80,y:1300,width:90,height:2});
  updateForcedReturn(.4);
}`);
assert.ok(blockedReturn.run('state.player.y') <= 1288,
  'A live barrier on the current return edge must be swept even when there is no later waypoint to shortcut.');
assert.ok(blockedReturn.run('Boolean(state.player.forcedReturn)'), 'A blocked return must retain control until the route physically clears.');
blockedReturn.run(`{
  solids.splice(solids.findIndex(solid=>solid.id==='late-return-wall'),1);
  for(let frame=0;frame<120&&state.player.forcedReturn;frame++){
    navigationQueue.advance();
    updateForcedReturn(1/60);
  }
}`);
assert.equal(blockedReturn.run('state.player.forcedReturn'), null);
assert.equal(blockedReturn.run('state.player.x'), 100);
assert.equal(blockedReturn.run('state.player.y'), 1360);

const bentReturn = await gameHarness('?scenario=character');
const bentRoute = [
  ...Array.from({ length: 8 }, (_, index) => ({ x: 100, y: 1260 + (index + 1) * 12 })),
  { x: 100, y: 1360 },
  ...Array.from({ length: 4 }, (_, index) => ({ x: 100 + (index + 1) * 12, y: 1360 })),
  { x: 156, y: 1360 }, { x: 156, y: 1372 }, { x: 156, y: 1384 }, { x: 156, y: 1390 },
];
bentReturn.run(`{
  solids.push({id:'return-test-wall',type:'rect',x:122,y:1290,width:20,height:50});
  const route=${JSON.stringify(bentRoute)};
  if(!route.every(p=>canStandAt(p.x,p.y,state.player.radius)))throw new Error('Bent return requires clear authored edges.');
  state.player=beginRestrictedReturn({...state.player,x:100,y:1260,crawlSpaceId:null},
    {route,safeReturnPoint:route.at(-1),runSpeed:300,watcherId:'movement-budget-test'});
  const move=movePlayer;
  window.returnMovement=[];
  movePlayer=(dx,dy)=>{
    window.returnMovement.push({x:state.player.x,y:state.player.y,dx,dy});
    return move(dx,dy);
  };
  updateForcedReturn(.4);
}`);
assert.ok(Math.abs(bentReturn.run('state.player.x') - 120) < 1e-6);
assert.equal(bentReturn.run('state.player.y'), 1360);
const returnWall = { type: 'rect', x: 122, y: 1290, width: 20, height: 50 };
for (const move of bentReturn.json('window.returnMovement')) {
  assert.ok(Math.abs(move.dx) < 1e-6 || Math.abs(move.dy) < 1e-6,
    'The coordinator must apply each bent route edge physically, never aggregate turns into a diagonal shortcut.');
  for (let sample = 1; sample <= 20; sample++) {
    const t = sample / 20;
    assert.equal(circleTouchesSolid(move.x + move.dx * t, move.y + move.dy * t, 12, returnWall), false);
  }
}
bentReturn.run('for(let frame=0;frame<120&&state.player.forcedReturn;frame++)updateForcedReturn(1/60)');
assert.equal(bentReturn.run('state.player.forcedReturn'), null);
assert.equal(bentReturn.run('state.player.x'), 156);
assert.equal(bentReturn.run('state.player.y'), 1390);

console.log('Route following PASS: full walking/pursuit/forced-return budgets, duplicate edges and phase timing, smooth clear-floor routes, full-radius static/rotated geometry and dynamic actors, late replans, physical bent returns, endpoints and carried-cat ownership at 30/60/120 fps.');
