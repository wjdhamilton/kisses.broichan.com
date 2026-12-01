import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { createGirlsEncounter, sweepLego } from '../src/girls-encounter.js';
import { GIRLS_SCENARIOS } from '../src/girls-scenario.js';

// The screenshot's chair has moved slightly north/east of the accepted home.
// Its rotated edge intersects the authored red-block position. Keep the chair
// exactly where the editor put it; relocate only encounter-owned Lego.
const chairPlacement = { x: 96.875, y: 1797.875, rotationDegrees: 45 };
const baseLego = JSON.stringify(GIRLS_SCENARIOS.reading.lego);
for (const search of ['?scenario=girls', '?stage=lego', '']) {
  const game = await gameHarness(search);
  game.run(`applyFurnitureLayout({...placementStore.applied,'reading-chair':${JSON.stringify(chairPlacement)}})`);
  assert.equal(game.run(`{
    const p=girlsConfig.lego.find(p=>p.id==='lego-red').position;
    solids.some(s=>s.id==='reading-chair'&&circleTouchesSolid(p.x,p.y,6,s));
  }`), true, 'This fixture must reproduce the actual overlap before scatter preparation.');
  assert.deepEqual(game.json("furnitureById.get('reading-chair').rect"), {
    x: chairPlacement.x, y: chairPlacement.y, width: 56.25, height: 56.25,
  });
  assert.equal(game.run("furnitureById.get('reading-chair').rotationDegrees"), 45);
  assert.equal(game.run(`state.girls.lego.every(p=>!p.placementBlocked
    &&hasFloorAt(p.position.x,p.position.y,p.radius)
    &&!solids.some(s=>circleTouchesSolid(p.position.x,p.position.y,p.radius+2,s)))`), true);
  assert.equal(game.run(`state.girls.lego.every((p,i)=>state.girls.lego.slice(i+1)
    .every(q=>Math.hypot(p.position.x-q.position.x,p.position.y-q.position.y)>=14-1e-8))`), true,
  'Relocating the red block cannot stack it onto another block.');
  const scatter = game.json('state.girls.lego.map(p=>p.position)');
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.deepEqual(game.json('state.girls.lego.map(p=>p.position)'), scatter, 'Restart must rebuild the same safe scatter.');
}
assert.equal(JSON.stringify(GIRLS_SCENARIOS.reading.lego), baseLego, 'The authored scatter must remain immutable.');

// Hold actual T through the real update loop. The fixture guides Broichan's
// body in small collision-checked steps behind each block so it stays within
// the sweep drawn by the game.
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=girls');
  game.run(`applyFurnitureLayout({...placementStore.applied,'reading-chair':${JSON.stringify(chairPlacement)}});
    for(const girl of state.girls.girls){
      const target=state.girls.config.roomRoutes[girl.id].at(-1);
      const point=nearbyClearPoint(target,p=>canAutonomousStand(girl,p));
      Object.assign(girl,point,{mode:'tidying',leftPlayArea:true,roomItemsRemaining:999});
    }`);
  const blockIds = game.json('state.girls.lego.map(p=>p.id)');
  for (const id of blockIds) {
    if (game.run(`state.girls.lego.find(p=>p.id==='${id}').tidy`)) continue;
    game.run(`{
      const p=state.girls.lego.find(p=>p.id==='${id}'), tub=state.girls.tub.position;
      const d=Math.hypot(tub.x-p.x,tub.y-p.y), direction={x:(tub.x-p.x)/d,y:(tub.y-p.y)/d};
      clearMovementKeys();
      Object.assign(state.player,{x:p.x-direction.x*26,y:p.y-direction.y*26,
        facing:direction,velocity:{x:0,y:0},action:null});
    }`);
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true,
      `${id} needs a real, clear tail-sweep approach.`);
    game.key('t');
    let steps = 0;
    while (!game.run(`state.girls.lego.find(p=>p.id==='${id}').tidy`) && steps++ < fps * 20) {
      game.run(`{
        const p=state.girls.lego.find(p=>p.id==='${id}'), tub=state.girls.tub.position;
        const length=Math.hypot(tub.x-p.x,tub.y-p.y);
        const target={x:p.x-(tub.x-p.x)/length*26,y:p.y-(tub.y-p.y)/length*26};
        const dx=target.x-state.player.x,dy=target.y-state.player.y,d=Math.hypot(dx,dy);
        const amount=Math.min(d,WALK_SPEED/${fps});
        if(d>0) movePlayer(dx/d*amount,dy/d*amount);
        state.player.velocity={x:0,y:0};
      }`);
      game.advance(1 / fps, fps);
      assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
      assert.equal(game.run(`state.girls.lego.every(p=>p.tidy||!solids.some(s=>circleTouchesSolid(p.x,p.y,p.radius,s)))`), true,
        'No swept block may enter furniture or walls.');
    }
    game.keyUp('t');
    assert.equal(game.run(`state.girls.lego.find(p=>p.id==='${id}').tidy`), true,
      `${id} must be sweepable into the actual tub at ${fps} fps.`);
  }
  assert.equal(game.run('legoRemaining(state.girls)'), 0);
  assert.deepEqual(game.json('state.girls.lego.map(p=>p.id)'), blockIds, 'No stuck block may be deleted or awarded free credit.');
}

function sweptBlock({ tub, wall, dt, tubRadius = 4 }) {
  const encounter = createGirlsEncounter({ girls: [], legoTub: { position: tub, radius: tubRadius },
    lego: [{ id: 'test', position: { x: 0, y: 0 }, colour: '#f00' }] });
  sweepLego(encounter, { player: { velocity: { x: 355, y: 0 } }, pose: { kind: 'sweep' },
    tail: { active: true, root: { x: -1, y: 0 }, rear: { x: 1, y: 0 }, reach: 24 },
    dt, solids: [wall] });
  return encounter.lego[0];
}
for (const tub of [{ x: 100, y: 0 }, { x: 18, y: 0 }]) {
  const piece = sweptBlock({ tub, dt: .05, wall: { type: 'rect', x: 8, y: -20, width: 1, height: 40 } });
  assert.equal(piece.x, 0, 'A clear endpoint beyond a thin wall is not a clear swept path.');
  assert.equal(piece.tidy, false, 'Entering the tub radius cannot award credit through a wall.');
}
const received = sweptBlock({ tub: { x: 100, y: 0 }, dt: 1, tubRadius: 31,
  wall: { type: 'rect', x: 95, y: -20, width: 10, height: 40 } });
assert.equal(received.tidy, true, 'A tub against shelving must still accept a block through its clear receiving edge.');
const occluded = createGirlsEncounter({ girls: [], legoTub: { position: { x: 100, y: 0 }, radius: 4 },
  lego: [{ id: 'test', position: { x: 20, y: 0 }, colour: '#f00' }] });
sweepLego(occluded, { player: {}, pose: { kind: 'sweep' }, dt: 0.1,
  tail: { active: true, root: { x: 0, y: 0 }, rear: { x: 1, y: 0 }, reach: 24 },
  solids: [{ type: 'rect', x: 8, y: -20, width: 1, height: 40 }] });
assert.equal(occluded.lego[0].x, 20, 'A block in reach on the other side of a wall cannot be swept remotely.');
console.log('Lego clearance PASS: safe scatter, real T sweep and collision-checked collection at 30/60/120 fps, occlusion, thin walls and tub receiving edges.');
