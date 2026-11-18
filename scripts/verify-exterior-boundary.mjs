import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

// Negative control retains the former solids: prove this is a reachable escape
// through the bridge overlap, rather than a point that floor admission blocks.
{
  const oldWorld = await gameHarness('?scenario=carry');
  oldWorld.run(`{
    const doors=new Set(layers.architecture.doors.filter(d=>d.exterior).map(d=>d.id));
    solids=solids.filter(s=>!doors.has(s.id));
    Object.assign(state.player,{x:1096,y:1558,facing:{x:0,y:-1},velocity:{x:0,y:0},wasSprinting:false});
  }`);
  oldWorld.key('w'); oldWorld.advance(2, 60); oldWorld.keyUp('w');
  assert.ok(oldWorld.run('state.player.y<1506.6666666666667'),
    'The original missing-door geometry must reproduce the screenshot escape.');
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=carry');
  const doors = game.json('layers.architecture.doors.filter(door=>door.exterior)');
  assert.equal(doors.length, 5);
  for (const door of doors) {
    const p = door.portal;
    assert.equal(game.run(`hitsSolid(${p.x + p.width / 2},${p.y + p.height / 2},12)`), true,
      `${door.id}: the closed exterior door must block the shared collision world.`);
    assert.equal(game.run(`isSightBlocked({x:${p.x + p.width / 2},y:${p.y - 20}},
      {x:${p.x + p.width / 2},y:${p.y + p.height + 20}},solids)`), true);
  }

  // Screenshot location: the west edge of the dining/kitchen passage's
  // generous navigation bridge overlaps the dining sliding door. Previously
  // that allowed the dog to walk north of the house's visible floor.
  for (const sprint of [false, true]) {
    game.run(`Object.assign(state.player,{x:1096,y:1558,facing:{x:0,y:-1},
      velocity:{x:0,y:${sprint ? -355 : 0}},wasSprinting:${sprint},impactRecovery:0,impactBounceRemaining:0});`);
    assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
    if (sprint) game.key('Shift');
    game.key('w'); game.advance(2, fps); game.keyUp('w'); game.keyUp('Shift');
    assert.ok(game.run('state.player.y-state.player.radius>=1518.3333333333333'),
      `Dining sliding door must contain the dog at ${fps} fps, sprint=${sprint}.`);
    assert.equal(game.run('hasFloorAt(state.player.x,state.player.y,state.player.radius)'), true);
    assert.equal(game.run('hitsSolid(state.player.x,state.player.y,state.player.radius)'), false);
    if (!sprint) {
      assert.equal(game.run('state.player.carryingId'), 'loose-shoe', 'A walking wall bump keeps the carried item.');
    } else {
      assert.equal(game.run('state.player.carryingId'), null, 'A sprint impact keeps the established drop consequence.');
    }
  }
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('hitsSolid(1096,1512,12)'), true, 'Restart must retain the closed-door collider.');
}
console.log('Exterior boundary PASS: all five closed doors block collision and sight; screenshot escape route, walking/carrying, sprint impact and restart at 30/60/120 fps.');
