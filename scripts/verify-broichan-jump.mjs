import assert from 'node:assert/strict';
import { JUMP_CONFIG, planJump, advanceJump } from '../src/broichan-jump.js';
import { gameHarness } from './lib/game-harness.mjs';
import { tryStartCuddle } from '../src/girls-encounter.js';

const clear = { canLand: () => true, canTraverse: () => true };
const start = { x: 200, y: 300 };
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8,
  `${message}: expected ${expected}, received ${actual}`);

// The bound applies to travel along the diagonal, not independently to each axis.
const diagonal = planJump({ position: start, direction: { x: 3, y: 4 }, ...clear });
assert.equal(diagonal.distance, 150);
close(Math.hypot(diagonal.end.x - start.x, diagonal.end.y - start.y), 150, 'Diagonal range');
close(diagonal.end.x, 290, 'Normalised horizontal direction');
close(diagonal.end.y, 420, 'Normalised vertical direction');
assert.deepEqual(diagonal.start, start);
assert.equal(diagonal.elapsed, 0);
assert.equal(diagonal.height, 0);

const capped = planJump({ position: start, direction: { x: 1, y: 0 }, maxDistance: 1000, ...clear });
assert.equal(capped.distance, JUMP_CONFIG.maxDistance, 'A caller cannot extend the maximum jump.');
const shorter = planJump({ position: start, direction: { x: 1, y: 0 }, maxDistance: 60.2, ...clear });
assert.equal(shorter.distance, 60.2, 'A requested shorter range is respected without rounding up.');

// A blocked far landing can use the furthest clear point before it. Candidate
// spacing is no wider than one centimetre, including an uneven final interval.
const landingDistances = [];
const beforeFurniture = planJump({ position: start, direction: { x: 1, y: 0 },
  canTraverse: () => true,
  canLand(point, margin) {
    assert.equal(margin, JUMP_CONFIG.landingMargin);
    landingDistances.push(point.x - start.x);
    return point.x - start.x <= 80;
  },
});
assert.ok(beforeFurniture.distance <= 80 && beforeFurniture.distance > 79.25);
for (let i = 1; i < landingDistances.length; i++) {
  assert.ok(landingDistances[i - 1] - landingDistances[i] <= 0.75 + 1e-8);
}

const beforeWall = planJump({ position: start, direction: { x: 1, y: 0 },
  canLand: () => true,
  canTraverse(from, to) {
    assert.deepEqual(from, start);
    return to.x <= start.x + 40;
  },
});
assert.ok(beforeWall.distance <= 40 && beforeWall.distance > 39.25,
  'A structural barrier blocks every landing beyond the wall.');
assert.equal(planJump({ position: start, direction: { x: 1, y: 0 },
  canLand: () => true, canTraverse: () => false }), null, 'No path can cross an impassable wall.');
assert.equal(planJump({ position: start, direction: { x: 1, y: 0 },
  canLand: () => false, canTraverse: () => true }), null, 'A jump requires clear landing floor.');
const minimum = planJump({ position: start, direction: { x: 1, y: 0 }, maxDistance: 18.2,
  canLand: point => point.x - start.x <= JUMP_CONFIG.minDistance, canTraverse: () => true });
assert.equal(minimum.distance, JUMP_CONFIG.minDistance, 'An uneven search interval still tests the minimum range.');
assert.equal(planJump({ position: start, direction: { x: 0, y: 0 }, ...clear }), null);
assert.equal(planJump({ position: start, direction: { x: 1, y: 0 }, maxDistance: 17, ...clear }), null);

// Time advances the same world trajectory at each supported frame rate. The
// last frame clamps to the planned landing, including unusually large frames.
const half = advanceJump(diagonal, diagonal.duration / 2);
close(half.height, JUMP_CONFIG.visualHeight, 'Midpoint reaches the visual apex');
close(half.position.x, (start.x + diagonal.end.x) / 2, 'Midpoint world position');
assert.equal(half.complete, false);
const quarter = advanceJump(diagonal, diagonal.duration / 4);
const threeQuarters = advanceJump(half.jump, diagonal.duration / 4);
close(quarter.height, threeQuarters.height, 'The ascent and descent are symmetric');
assert.deepEqual(advanceJump(diagonal, 0).jump, diagonal, 'A paused clock preserves the jump.');

for (const fps of [30, 60, 120]) {
  let active = diagonal;
  let previousDistance = 0;
  let last;
  for (let frame = 0; active && frame < fps * 2; frame++) {
    last = advanceJump(active, 1 / fps);
    const travelled = Math.hypot(last.position.x - start.x, last.position.y - start.y);
    assert.ok(travelled >= previousDistance - 1e-8 && travelled <= 150 + 1e-8);
    assert.ok(last.height >= 0 && last.height <= JUMP_CONFIG.visualHeight + 1e-8);
    previousDistance = travelled;
    active = last.jump;
  }
  assert.equal(last.complete, true, `Jump completes at ${fps} fps.`);
  assert.deepEqual(last.position, diagonal.end);
  assert.equal(last.height, 0);
  assert.equal(last.jump, null);
}
const overshoot = advanceJump(diagonal, 30);
assert.deepEqual(overshoot.position, diagonal.end);
assert.equal(overshoot.height, 0);
assert.equal(overshoot.jump, null);
assert.deepEqual(diagonal.start, start, 'Advancing never mutates the original plan.');

// When the maximum leap ends on furniture, a supported landing is preferred
// to shortening the jump to earlier floor. Floor wins at the same position.
const supported = planJump({ position: start, direction: { x: 1, y: 0 },
  canTraverse: () => true,
  canLand: point => point.x - start.x <= 80,
  furnitureAt(point, margin) {
    assert.equal(margin, JUMP_CONFIG.landingMargin);
    return point.x - start.x >= 100 ? { id: 'sofa', height: 22 } : null;
  },
});
assert.equal(supported.distance, 150);
assert.equal(supported.landingFurnitureId, 'sofa');
assert.equal(supported.landingHeight, 22);
assert.equal(supported.startHeight, 0);
const floorPreferred = planJump({ position: start, direction: { x: 1, y: 0 }, ...clear,
  furnitureAt() { throw new Error('A clear floor landing must not query furniture support.'); },
});
assert.equal(floorPreferred.landingHeight, 0);
assert.equal(floorPreferred.landingFurnitureId, undefined);
assert.equal(planJump({ position: start, direction: { x: 1, y: 0 },
  canTraverse: () => false, canLand: () => false,
  furnitureAt() { throw new Error('Furniture support cannot permit a blocked path.'); },
}), null);

const descending = planJump({ position: { ...start, elevation: 22 }, direction: { x: 1, y: 0 }, ...clear });
assert.equal(descending.height, 22);
assert.equal(descending.startHeight, 22);
assert.equal(descending.landingHeight, 0);
close(advanceJump(descending, 0).height, 22, 'Elevated takeoff starts at its supporting surface');
close(advanceJump(descending, descending.duration / 2).height, 41, 'Descent combines elevation change with the visual arc');
const betweenSurfaces = planJump({ position: { ...start, elevation: 22 }, direction: { x: 1, y: 0 },
  canTraverse: () => true, canLand: () => false, furnitureAt: () => ({ id: 'table', height: 48 }),
});
close(advanceJump(betweenSurfaces, betweenSurfaces.duration / 2).height, 65, 'Furniture-to-furniture jump uses both surface elevations');
for (const planned of [supported, descending, betweenSurfaces]) for (const fps of [30, 60, 120]) {
  let active = planned;
  let last;
  while (active) {
    last = advanceJump(active, 1 / fps);
    assert.ok(Number.isFinite(last.height) && last.height >= 0);
    active = last.jump;
  }
  assert.deepEqual(last.position, planned.end);
  assert.equal(last.height, planned.landingHeight, `The exact supporting elevation is reached at ${fps} fps.`);
}

// These fixtures use the actual browser entry point, its input handlers and
// the accepted house geometry. Only actor/prop setup is controlled.
async function jumpGame(search = '?scenario=character') {
  const game = await gameHarness(search);
  game.run(`function setJumpStart(point, facing={x:1,y:0}) {
    clearMovementKeys();
    Object.assign(state.player,point,{facing,velocity:{x:0,y:0},jump:null,
      furnitureSurface:null,elevation:0,action:null,crawlSpaceId:null,forcedReturn:null,
      impactRecovery:0,wasSprinting:false});
  }
  function clearJumpStart(direction) {
    const length=Math.hypot(direction.x,direction.y);
    for(let y=1560;y<1840;y+=15)for(let x=480;x<770;x+=15){
      const from={x,y},to={x:x+150*direction.x/length,y:y+150*direction.y/length};
      if(canStandAt(x,y,14)&&canStandAt(to.x,to.y,14)
        &&canPlayerTraverse(from,to,14)&&canJumpTraverse(from,to))return from;
    }
    throw new Error('No clear accepted-layout jump fixture');
  }`);
  return game;
}
function tapSpace(game) { game.key(' '); game.keyUp(' '); }
const playerPoint = game => game.json('({x:state.player.x,y:state.player.y})');

for (const fps of [30, 60, 120]) {
  for (const [keys, direction] of [[[], { x: 1, y: 0 }], [['w'], { x: 0, y: -1 }],
    [['w', 'd'], { x: 1, y: -1 }]]) {
    const game = await jumpGame();
    game.run(`setJumpStart(clearJumpStart(${JSON.stringify(direction)}),${JSON.stringify(keys.length ? { x: -1, y: 0 } : direction)})`);
    for (const key of keys) game.key(key);
    const from = playerPoint(game);
    game.key(' ');
    const plan = game.json('state.player.jump');
    assert.ok(plan, `Space starts a jump immediately on keydown at ${fps} fps.`);
    game.keyUp(' ');
    assert.deepEqual(game.json('state.player.jump'), plan, 'Releasing Space does not change the jump.');
    close(plan.distance, 150, 'Real input maximum range');
    const headingLength = Math.hypot(direction.x, direction.y);
    close(plan.end.x - from.x, 150 * direction.x / headingLength, 'Real input horizontal heading');
    close(plan.end.y - from.y, 150 * direction.y / headingLength, 'Real input vertical heading');
    for (const key of keys) game.keyUp(key);
    game.advance(0.15, fps);
    assert.ok(game.run('state.player.jump.height') > 0, 'The visible airborne arc is present in runtime state.');
    const active = game.json('state.player.jump');
    tapSpace(game);
    assert.deepEqual(game.json('state.player.jump'), active, 'A second tap cannot restart or extend an airborne jump.');
    game.until('!state.player.jump', 1, fps);
    assert.deepEqual(playerPoint(game), plan.end, `The actual movement lands exactly at ${fps} fps.`);
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  }
}

for (const fps of [30, 60, 120]) {
  const game = await jumpGame();
  game.run('setJumpStart(clearJumpStart({x:1,y:0}))');
  game.key(' ');
  const plan = game.json('state.player.jump');
  assert.ok(plan, 'Space keydown launches without a tap/hold delay.');
  game.advance(1, fps);
  assert.deepEqual(playerPoint(game), plan.end, 'Holding Space beyond landing causes only one jump.');
  assert.equal(game.run('state.player.action'), null, 'A long Space hold never becomes a sniff.');
  game.listeners.get('keydown')({key:' ',code:'Space',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  game.key(' ');
  assert.equal(game.run('state.player.jump'), null, 'Auto-repeat and duplicate keydown cannot jump again while Space stays held.');
  game.keyUp(' ');
  assert.equal(game.run('state.player.jump'), null, 'Releasing a long Space hold does not jump.');
  assert.equal(game.run('state.player.action'), null, 'Releasing a long Space hold does not sniff.');
}

{
  const game = await jumpGame();
  game.run('setJumpStart(clearJumpStart({x:1,y:0}))');
  game.key('c');
  assert.equal(game.run('state.player.action.kind'), 'sniff', 'C starts the existing sniff/search immediately.');
  assert.equal(game.run('state.player.jump'), null);
  game.advance(0.1);
  const sniff = game.json('state.player.action');
  game.listeners.get('keydown')({key:'c',code:'KeyC',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}});
  assert.deepEqual(game.json('state.player.action'), sniff, 'Auto-repeat cannot restart the sniff clock.');
  game.keyUp('c');
  assert.deepEqual(game.json('state.player.action'), sniff, 'A short C press retains the existing fixed-duration sniff.');
  game.advance(2);
  assert.equal(game.run('state.player.action'), null);
  assert.equal(game.run('state.player.jump'), null, 'C release never launches a jump.');
}

for (const cancel of ['release', 'blur']) {
  const game = await jumpGame('?scenario=cats');
  assert.equal(game.run('lucyCallAvailability(state.girls,state.cats,state.player).status'), 'available');
  game.key('c');
  const targetId = game.run('state.girls.lucyCall?.targetCatId');
  assert.ok(targetId, 'C immediately starts building the nearby cat’s contextual Lucy call.');
  game.advance(0.1);
  if (cancel === 'release') game.keyUp('c');
  else game.listeners.get('blur')();
  assert.equal(game.run('state.girls.lucyCall'), null, 'A C release or blur before the call completes cannot summon Lucy.');
  assert.equal(game.run('state.cats.cats.some(cat=>cat.callAttention||cat.reservedByLucy)'), false,
    'An interrupted C call leaves no temporary cat attention or reservation.');
  assert.equal(game.run('state.player.jump'), null, 'An interrupted C call never jumps.');
}
{
  const game = await jumpGame('?scenario=cats');
  game.key('c');
  assert.ok(game.run('Boolean(state.girls.lucyCall)'), 'C starts the existing Lucy call immediately.');
  const targetId = game.run('state.girls.lucyCall.targetCatId');
  game.advance(0.61);
  assert.equal(game.run(`Boolean(state.girls.lucyCall?.committed
    ||state.cats.cats.find(cat=>cat.id===${JSON.stringify(targetId)}).reservedByLucy)`), true,
    'The existing sustained C call is heard after its real hold, including a pending route search.');
  assert.equal(game.run('state.player.jump'), null);
  game.keyUp('c');
  assert.equal(game.run('state.player.jump'), null, 'Releasing a true C/Lucy hold does not jump.');
  game.until(`state.girls.girls.find(girl=>girl.id==='lucy').catTask?.targetCatId===${JSON.stringify(targetId)}`, 5);
  assert.equal(game.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(targetId)}).reservedByLucy`), true);
  assert.equal(game.run('state.girls.girls.find(girl=>girl.id===\'lucy\').catTask.targetCatId'), targetId,
    'C release preserves the heard call and its real target while shared navigation finishes.');
}

// The actual dining table blocks walking and can be vaulted across its narrow
// dimension. Elizabeth's and Julia's bunk beds are explicit jump barriers.
{
  const game = await jumpGame();
  game.run(`globalThis.table=furnitureById.get('dining-table').rect;
    setJumpStart({x:table.x-state.player.radius-3,y:table.y+table.height/2});`);
  const from = playerPoint(game);
  assert.equal(game.run('canPlayerTraverse(state.player,{x:state.player.x+150,y:state.player.y},state.player.radius)'), false);
  tapSpace(game);
  const plan = game.json('state.player.jump');
  assert.ok(plan && plan.end.x > game.run('table.x+table.width+state.player.radius'));
  game.advance(JUMP_CONFIG.duration / 2);
  assert.equal(game.run('hitsSolid(state.player.x,state.player.y,state.player.radius)'), true,
    'The airborne dog actually crosses the solid table footprint.');
  game.until('!state.player.jump', 1);
  close(Math.hypot(game.run('state.player.x') - from.x, game.run('state.player.y') - from.y), 150, 'Table vault distance');
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
}
for (const fps of [30, 60, 120]) {
  const game = await jumpGame();
  const id = 'kitchen-east-cupboards';
  const start = `{
    const r=fixturesById.get('${id}').rect;
    setJumpStart({x:r.x+r.width/2-150,y:r.y+140});
  }`;
  game.run(start);
  assert.equal(game.run(`fixturesById.get('${id}').blocksJump`), true, 'F72 loads marked in the default game.');
  assert.equal(game.run('canJumpTraverse(state.player,{x:state.player.x+150,y:state.player.y})'), false);
  game.run(`placementStore.setFurnitureBlocksJump('${id}',false);
    applyFurnitureLayout(placementStore.apply());` + start);
  tapSpace(game);
  assert.equal(game.run('state.player.jump.landingFurnitureId'), id, 'Unmarked F72 can still support a jump landing.');
  game.run(start + `placementStore.setFurnitureBlocksJump('${id}',true);`);
  tapSpace(game);
  assert.equal(game.run('state.player.jump.landingFurnitureId'), id, 'Only the applied layout affects jumping.');
  game.run('applyFurnitureLayout(placementStore.apply());' + start);
  assert.equal(game.run(`canJumpTraverse(state.player,{x:state.player.x+150,y:state.player.y})`), false);
  tapSpace(game);
  const short = game.json('state.player.jump');
  assert.ok(short && !short.landingFurnitureId && short.end.x < game.run(`fixturesById.get('${id}').rect.x-state.player.radius`));
  game.until('!state.player.jump', 1, fps);
  assert.equal(game.run('state.player.furnitureSurface'), null);
  game.run('resetGame();' + start);
  assert.equal(game.run(`fixturesById.get('${id}').blocksJump`), true, 'Restart retains the applied jump restriction.');

  // A freestanding, formerly vaultable table proves that the full path is
  // blocked even when landing floor on the far side would otherwise be clear.
  game.run(`placementStore.setFurnitureBlocksJump('dining-table',true);
    applyFurnitureLayout(placementStore.apply());
    const table=furnitureById.get('dining-table').rect;
    setJumpStart({x:table.x-state.player.radius-3,y:table.y+table.height/2});`);
  tapSpace(game);
  assert.equal(game.run('state.player.jump'), null, 'The dog cannot vault a marked dining table from its edge.');
  game.run(`placementStore.setFurnitureBlocksJump('dining-table',false);
    applyFurnitureLayout(placementStore.apply());
    const unflagged=furnitureById.get('dining-table').rect;
    setJumpStart({x:unflagged.x-state.player.radius-3,y:unflagged.y+unflagged.height/2});`);
  tapSpace(game);
  assert.equal(game.run('state.player.jump.distance'), 150, 'Clearing and applying the flag restores the vault.');
}
for (const id of ['elizabeth-bunk', 'julia-bunk']) {
  const game = await jumpGame();
  // Isolate the real authored bed collider so its own protection is checked
  // independently of the adjacent bedroom dividing wall.
  game.run(`solids=solids.filter(solid=>solid.id===${JSON.stringify(id)});
    globalThis.bed=furnitureById.get(${JSON.stringify(id)}).rect;
    setJumpStart({x:bed.x+bed.width/2,y:bed.y-state.player.radius-3},{x:0,y:1});`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  assert.equal(game.run('canJumpTraverse(state.player,{x:state.player.x,y:state.player.y+150})'), false, `${id} blocks a jump path.`);
  tapSpace(game);
  assert.equal(game.run('state.player.jump'), null, `${id} cannot be jumped over.`);
}

{
  const game = await jumpGame();
  game.run(`setJumpStart(clearJumpStart({x:1,y:0}));
    solids.push({id:'jump-thin-wall',type:'rect',x:state.player.x+40,y:state.player.y-80,width:0.5,height:160});`);
  const from = playerPoint(game);
  assert.equal(game.run('canJumpTraverse(state.player,{x:state.player.x+150,y:state.player.y})'), false);
  tapSpace(game);
  const plan = game.json('state.player.jump');
  assert.ok(plan && plan.end.x <= from.x + 40 - game.run('state.player.radius') - JUMP_CONFIG.landingMargin,
    'The real swept wall check shortens the jump to a safe near-side landing.');
}

async function girlJumpGame(offset) {
  const game = await jumpGame('?scenario=girls');
  game.run(`state.cats=null;
    state.girls.girls=state.girls.girls.filter(girl=>girl.id==='elizabeth');
    state.girls.playCircle=null;state.girls.legoStage='packed';
    state.girls.config.preLegoCuddleSeconds=3;state.girls.config.cuddleEnabled=true;
    setJumpStart(clearJumpStart({x:1,y:0}));
    Object.assign(state.girls.girls[0],{x:state.player.x+${offset},y:state.player.y,
      mode:'mischief',leftPlayArea:true,roamActivityRemaining:100,wanderPause:100});`);
  return game;
}
{
  const game = await girlJumpGame(75);
  assert.equal(game.run('canPlayerTraverse(state.player,{x:state.player.x+150,y:state.player.y},state.player.radius)'), false,
    'The actual girl blocks ordinary walking.');
  tapSpace(game);
  assert.ok(game.run('Boolean(state.player.jump)'));
  game.advance(JUMP_CONFIG.duration / 2);
  close(game.run('state.player.x'), game.run('state.girls.girls[0].x'), 'Jump crosses the real girl');
  assert.equal(game.run('state.girls.cuddledBy'), null, 'A girl cannot catch the airborne dog.');
  assert.equal(tryStartCuddle(game.run('state.girls'), game.run('state.player'), 'elizabeth'), false,
    'The exported cuddle gate also rejects an airborne dog.');
  const end = game.json('state.player.jump.end');
  assert.deepEqual(game.json("floorActors().find(actor=>actor.id==='player') && ({x:floorActors().find(actor=>actor.id==='player').x,y:floorActors().find(actor=>actor.id==='player').y})"), end);
  assert.equal(game.run(`canAutonomousStand(state.girls.girls[0],${JSON.stringify(end)})`), false,
    'A moving girl cannot step into the reserved landing.');
  game.until('!state.player.jump', 1);
  assert.equal(game.run('state.girls.cuddledBy'), null);
}
{
  const game = await girlJumpGame(150);
  tapSpace(game);
  const plan = game.json('state.player.jump');
  assert.ok(plan && plan.distance < 150, 'An occupied far landing shortens the jump.');
  assert.ok(game.run('Math.hypot(state.player.jump.end.x-state.girls.girls[0].x,state.player.jump.end.y-state.girls.girls[0].y)')
    >= game.run('state.player.radius+state.girls.girls[0].radius') + JUMP_CONFIG.landingMargin);
}

// A route planned before takeoff must recheck the newly reserved landing.
// In particular, James has his own live obstacle checks in addition to the
// shared planner; an existing route cannot walk him under the arriving dog.
// His start stays 57.5 units beyond the full landing, so the longer jump is
// initially clear and his old route then brings him towards that reservation.
for (const fps of [30, 60, 120]) {
  const game = await jumpGame('?scenario=james');
  game.run(`state.status='playing';state.girls=null;state.cats=null;state.lorna=null;
    setJumpStart({x:480,y:1560});
    globalThis.routeBook={id:'jump-route-book',label:'Book',type:'book',state:'loose',
      position:{x:530,y:1560},radius:8,ownerId:null,correctStorageId:'library-bookcase-storage',required:false};
    state.looseItems.push(routeBook);
    Object.assign(state.james,{x:687.5,y:1560,mode:'seeking',recruited:true,lyingAmount:0,
      onSofaPhone:false,sofaRest:null,opening:null,carryingId:null,targetItemId:routeBook.id,
      route:[{x:530,y:1560}],routeTarget:{x:530,y:1560},routePending:false});
    state.james.config.speed=130;`);
  tapSpace(game);
  assert.equal(game.run('state.player.jump.distance'), 150);
  assert.equal(game.run('state.james.route.length'), 1, 'James already has a physical route before the landing is reserved.');
  game.advance(0.075, fps);
  assert.ok(game.run('state.james.x') < 687.5, 'James follows his existing route toward the landing.');
  game.until('!state.player.jump', 1, fps);
  assert.ok(game.run('Math.hypot(state.james.x-state.player.x,state.james.y-state.player.y)')
    >= game.run('state.james.radius+state.player.radius') - 1e-6,
  `James must wait outside the reserved landing at ${fps} fps.`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true,
    'Broichan lands on clear floor even when James already had a route through it.');
  assert.equal(game.run('state.james.targetItemId'), 'jump-route-book', 'Yielding preserves James’s useful task.');
}

// A real floor prop at the arc midpoint is not collected until Broichan is
// back on the floor. Existing carried ownership remains exclusive in flight.
{
  const game = await jumpGame();
  game.run(`setJumpStart(clearJumpStart({x:1,y:0}));
    globalThis.testItem=state.looseItems.find(item=>item.id==='loose-paperback');
    Object.assign(testItem,{state:'loose',ownerId:null,position:{x:state.player.x+75,y:state.player.y}});`);
  tapSpace(game);
  game.advance(JUMP_CONFIG.duration / 2);
  assert.equal(game.run('testItem.state'), 'loose');
  assert.equal(game.run('state.player.carryingId'), null);
  game.until('!state.player.jump', 1);
  game.run('testItem.position={x:state.player.x,y:state.player.y};maybePickUp()');
  assert.equal(game.run('state.player.carryingId'), 'loose-paperback', 'The same prop is collectible on the ground.');
}
{
  const game = await jumpGame();
  game.run(`setJumpStart(clearJumpStart({x:1,y:0}));
    globalThis.testItem=state.looseItems.find(item=>item.id==='loose-paperback');
    Object.assign(testItem,{state:'loose',ownerId:null});
    if(!claimItem(state.player,testItem,'player'))throw new Error('Could not set up real carried ownership');
    globalThis.storage=layers.storageDestinations.find(destination=>destination.id===testItem.correctStorageId);`);
  tapSpace(game);
  game.advance(JUMP_CONFIG.duration / 2);
  game.run('storage.position=playerCarriedItemPose().position');
  game.advance(1 / 120);
  assert.equal(game.run('testItem.state'), 'carried', 'Airborne mouth contact cannot complete storage.');
  assert.equal(game.run('testItem.ownerId'), 'player');
  assert.equal(game.run('state.player.carryingId'), 'loose-paperback');
  game.key('q'); game.keyUp('q');
  assert.equal(game.run('state.player.carryingId'), 'loose-paperback', 'Dropping is disabled in flight.');
  game.until('!state.player.jump', 1);
  game.run('storage.position=playerCarriedItemPose().position;maybeStore()');
  assert.equal(game.run('testItem.state'), 'stored', 'Grounded mouth contact still completes storage.');
}

{
  const game = await jumpGame();
  game.run('setJumpStart(clearJumpStart({x:1,y:0}))');
  tapSpace(game); game.advance(0.15);
  game.run('setControlsOpen(true)');
  const paused = game.json('state.player');
  game.advance(1);
  assert.deepEqual(game.json('state.player'), paused, 'Controls freezes the airborne trajectory.');
  game.run('setControlsOpen(false);storyUI={paused:true,editing:false,render(){}}');
  game.advance(1);
  assert.deepEqual(game.json('state.player'), paused, 'Instruction panels freeze the airborne trajectory.');
  game.run('storyUI=null');
  game.until('!state.player.jump', 1);
  game.run('setJumpStart(clearJumpStart({x:1,y:0}))');
  tapSpace(game); game.advance(0.15);
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.player.jump'), null, 'Restart clears airborne state.');
  assert.equal(game.run("heldKeys.has('space')||heldKeys.has('c')"), false, 'Restart clears held jump/search keys.');
}

// The accepted grey sofa is 2.4m long: the complete 2m jump cannot clear it.
// The actual placement and renderer surface are used without shrinking it.
async function sofaLandingGame(witness = 'visible') {
  const game = await jumpGame('?scenario=girls');
  game.run(`state.cats=null;
    state.girls.girls=state.girls.girls.filter(girl=>girl.id==='elizabeth');
    state.girls.playCircle=null;state.girls.legoStage='packed';
    state.girls.config.preLegoCuddleSeconds=3;state.girls.config.cuddleEnabled=true;
    globalThis.sofa=furnitureById.get('living-grey-sofa').rect;
    setJumpStart({x:sofa.x-state.player.radius-3,y:sofa.y+sofa.height/2});
    Object.assign(state.girls.girls[0],{x:state.player.x+150,y:state.player.y-80,
      facing:{x:0,y:${witness === 'away' ? -1 : 1}},mode:'mischief',leftPlayArea:true,
      roamActivityRemaining:100,wanderPause:100,speech:'Original task speech',speechRemaining:100});
    ${witness === 'wall' ? `solids.push({id:'witness-screening-wall',type:'rect',
      x:state.player.x+72.5,y:state.player.y-45,width:80,height:2});` : ''}`);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  return game;
}

for (const fps of [30, 60, 120]) {
  const game = await sofaLandingGame();
  tapSpace(game);
  const plan = game.json('state.player.jump');
  assert.equal(plan.distance, 150);
  assert.equal(plan.landingFurnitureId, 'living-grey-sofa', 'An uncleared sofa supplies a supported landing.');
  assert.ok(plan.landingHeight > 0);
  game.until('!state.player.jump', 1, fps);
  assert.deepEqual(playerPoint(game), plan.end);
  assert.deepEqual(game.json('state.player.furnitureSurface'), { id: 'living-grey-sofa', height: plan.landingHeight });
  assert.equal(game.run('state.player.elevation'), plan.landingHeight);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true,
    'Standing on the host is supported rather than treated as an embedded floor collision.');
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius,{allowFurnitureSurface:false})'), false,
    'The same point remains blocked for ordinary floor landings.');
  assert.match(game.run('state.girls.girls[0].furnitureRebuke.text'), /Broichan/i);
  close(game.run('state.girls.girls[0].furnitureRebuke.remaining'), 3, 'A visible witness rebukes the completed landing once');
  assert.equal(game.run('state.girls.girls[0].speech'), 'Original task speech', 'The rebuke preserves existing task speech.');
  game.advance(0.5, fps);
  close(game.run('state.girls.girls[0].furnitureRebuke.remaining'), 2.5, 'Remaining perched does not renew the rebuke every frame');

  const perched = game.json('({position:{x:state.player.x,y:state.player.y},surface:state.player.furnitureSurface,elevation:state.player.elevation})');
  game.run('setControlsOpen(true)');
  const pausedRebuke = game.run('state.girls.girls[0].furnitureRebuke.remaining');
  game.advance(1, fps);
  assert.equal(game.run('state.girls.girls[0].furnitureRebuke.remaining'), pausedRebuke);
  assert.deepEqual(game.json('({position:{x:state.player.x,y:state.player.y},surface:state.player.furnitureSurface,elevation:state.player.elevation})'), perched);
  game.run('setControlsOpen(false);state.player.facing={x:0,y:1}');
  tapSpace(game);
  const down = game.json('state.player.jump');
  assert.ok(down && !down.landingFurnitureId, 'Broichan can jump from the sofa to clear floor.');
  assert.equal(down.startHeight, plan.landingHeight, 'Jumping down starts at the supporting elevation.');
  assert.equal(down.height, plan.landingHeight, 'Takeoff from furniture has no visual drop to floor level.');
  game.until('!state.player.jump', 1, fps);
  assert.equal(game.run('state.player.furnitureSurface'), null);
  assert.equal(game.run('state.player.elevation'), 0);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius,{allowFurnitureSurface:false})'), true);
}

for (const witness of ['away', 'wall']) {
  const game = await sofaLandingGame(witness);
  tapSpace(game); game.until('!state.player.jump', 1);
  assert.equal(game.run('state.player.furnitureSurface.id'), 'living-grey-sofa');
  assert.equal(game.run('state.girls.girls[0].furnitureRebuke'), undefined,
    `${witness === 'away' ? 'A witness facing away' : 'A wall-screened witness'} cannot rebuke an unseen landing.`);
}

for (const fps of [30, 60, 120]) {
  const game = await sofaLandingGame();
  tapSpace(game); game.until('!state.player.jump', 1, fps);
  const height = game.run('state.player.elevation');
  game.key('w');
  game.until('state.player.elevation>0&&state.player.elevation<state.player.furnitureSurface.height', 1, fps);
  assert.ok(game.run('state.player.elevation') < height, 'Walking over an edge lowers Broichan gradually.');
  game.until('!state.player.furnitureSurface', 1, fps); game.keyUp('w');
  assert.equal(game.run('state.player.elevation'), 0);
  assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius,{allowFurnitureSurface:false})'), true,
    'Walking off the furniture returns to ordinary clear floor.');
}

{
  const game = await sofaLandingGame();
  game.run(`globalThis.carriedBook=JSON.parse(JSON.stringify(layers.looseObjects.find(item=>item.id==='loose-paperback')));
    Object.assign(carriedBook,{state:'loose',ownerId:null});state.looseItems.push(carriedBook);
    if(!claimItem(state.player,carriedBook,'player'))throw new Error('Could not prepare carried book');
    globalThis.bookStorage=layers.storageDestinations.find(destination=>destination.id===carriedBook.correctStorageId);`);
  tapSpace(game); game.until('!state.player.jump', 1);
  assert.equal(game.run('carriedBook.ownerId'), 'player');
  assert.equal(game.run('state.player.carryingId'), 'loose-paperback');
  game.run('bookStorage.position=playerCarriedItemPose().position');
  game.advance(0.1);
  assert.equal(game.run('carriedBook.state'), 'carried', 'Contact from a furniture surface cannot complete ground storage.');
  game.key('q'); game.keyUp('q'); game.key('b'); game.keyUp('b');
  assert.equal(game.run('carriedBook.ownerId'), 'player');
  assert.equal(game.run('state.player.action'), null, 'Ground poses are blocked while perched.');
  game.key('c'); game.advance(0.21); game.keyUp('c');
  assert.equal(game.run('state.player.action'), null, 'A C sniff cannot start while perched.');
  assert.equal(game.run('state.player.jump'), null, 'C cannot become a jump while perched.');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.player.furnitureSurface'), null);
  assert.equal(game.run('state.player.elevation'), 0, 'Restart clears the supporting surface and elevation.');
}
{
  const game = await sofaLandingGame();
  tapSpace(game); game.until('!state.player.jump', 1);
  game.run(`globalThis.floorBook=JSON.parse(JSON.stringify(layers.looseObjects.find(item=>item.id==='loose-paperback')));
    Object.assign(floorBook,{state:'loose',ownerId:null,position:{x:state.player.x,y:state.player.y}});
    state.looseItems.push(floorBook);`);
  game.advance(0.1);
  assert.equal(game.run('floorBook.state'), 'loose', 'Standing above a floor prop cannot collect it.');
  assert.equal(game.run('state.player.carryingId'), null);
}

{
  const game = await sofaLandingGame();
  game.run(`state.james=createJames({spawn:{x:state.player.x+150,y:state.player.y},startLying:true});
    state.james.onSofaPhone=true;`);
  assert.equal(game.run("floorActors().some(actor=>actor.id==='james')"), false,
    'A reclining James is omitted from the floor collision bodies.');
  tapSpace(game);
  assert.equal(game.run('state.player.jump.landingFurnitureId'), 'living-grey-sofa');
  assert.ok(game.run('state.player.jump.distance') < 150);
  assert.ok(game.run('Math.hypot(state.player.jump.end.x-state.james.x,state.player.jump.end.y-state.james.y)')
    >= game.run('state.player.radius+state.james.radius') + JUMP_CONFIG.landingMargin - 1e-8,
  'A sofa landing remains clear of James even when he is reclining rather than standing.');
}
{
  const game = await jumpGame('?scenario=cats');
  game.run(`setJumpStart(clearJumpStart({x:1,y:0}));
    state.cats.cats=[state.cats.cats[0]];
    Object.assign(state.cats.cats[0],{x:state.player.x+150,y:state.player.y,surface:'floor',mode:'resting'});`);
  assert.equal(game.run('canStandAt(state.cats.cats[0].x,state.cats.cats[0].y,state.player.radius+2)'), true,
    'The floor-cat fixture is otherwise clear landing floor.');
  tapSpace(game);
  assert.ok(game.run('state.player.jump.distance') < 150);
  assert.ok(game.run('Math.hypot(state.player.jump.end.x-state.cats.cats[0].x,state.player.jump.end.y-state.cats.cats[0].y)')
    >= game.run('state.player.radius+state.cats.cats[0].radius') + JUMP_CONFIG.landingMargin - 1e-8,
  'A floor landing cannot occupy a floor cat’s body.');
}

console.log('Broichan jump PASS: 2m range, Space input, girls/table vaults, protected beds/walls/landings, furniture support/rebukes/descent, inventory gates, pause/restart and 30/60/120 fps.');
