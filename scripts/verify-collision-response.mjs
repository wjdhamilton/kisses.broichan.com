import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { SPRINT_SPEED } from '../src/movement-physics.js';
import {
  DIRECT_IMPACT_RECOVERY_SECONDS,
  collisionResponse,
} from "../src/collision-response.js";

const glancingWood = collisionResponse({
  velocity: { x: 180, y: 300 },
  normal: { x: -1, y: 0 },
  material: "oak",
  massKg: 25,
});
if (glancingWood.direct) throw new Error("A glancing sprint was incorrectly classified as a direct crash.");
if (!(glancingWood.velocity.x < 0 && glancingWood.velocity.y > 0)) {
  throw new Error("A glancing sprint does not rebound while continuing along the obstacle.");
}

const glancingBrick = collisionResponse({
  velocity: { x: 180, y: 300 },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (!(glancingWood.velocity.y > glancingBrick.velocity.y)) {
  throw new Error("Wood does not preserve more post-impact tangent movement than brick.");
}

const squareSprint = collisionResponse({
  velocity: { x: SPRINT_SPEED, y: 0 },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (!squareSprint.direct || squareSprint.velocity.x >= 0 || DIRECT_IMPACT_RECOVERY_SECONDS <= 0) {
  throw new Error("A square sprint does not produce a rebound-and-sit response.");
}

const almostFullSpeed = collisionResponse({ velocity: { x: SPRINT_SPEED - 0.1, y: 0 }, normal: { x: -1, y: 0 } });
assert.equal(almostFullSpeed.direct, false, 'A head-on collision while accelerating cannot stun.');
assert.ok(almostFullSpeed.velocity.x < 0, 'An accelerating collision still deflects the dog.');

const diagonalSpeed = SPRINT_SPEED / Math.SQRT2;
const fortyFiveDegreeImpact = collisionResponse({
  velocity: { x: diagonalSpeed, y: diagonalSpeed },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (!fortyFiveDegreeImpact.direct) throw new Error("The inclusive 45-degree stun boundary is incorrect.");

const obliqueImpact = collisionResponse({
  velocity: { x: SPRINT_SPEED * Math.cos(Math.PI / 3), y: SPRINT_SPEED * Math.sin(Math.PI / 3) },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (obliqueImpact.direct) throw new Error("An impact more than 45 degrees from the obstacle normal causes a stun.");

console.log(
  `Collision response PASS: glancing hits preserve tangent motion, wood slides farther than brick, ` +
  `only full-speed impacts within ±45 degrees trigger ${DIRECT_IMPACT_RECOVERY_SECONDS.toFixed(2)} s recovery.`,
);


// Hold one real walking key throughout. The dog must get past each shape
// without requiring the player to push a second direction at contact.
for (const fps of [30, 60, 120]) {
  for (const againstOttoman of [true, false]) {
    const game = await gameHarness('?scenario=character');
    const ottoman = game.json("solids.find(solid => solid.id === 'living-ottoman')");
    const { x, y, clearedX, slideY } = againstOttoman
      ? { x: ottoman.x - 54, y: ottoman.y - 22, clearedX: ottoman.x + 33, slideY: ottoman.y - 30 }
      : { x: 450, y: 1787, clearedX: 525, slideY: 1780 }; // Rotated floral chair
    game.run(`Object.assign(state.player,{x:${x},y:${y}});
      const item=state.looseItems.find(item=>item.state==='loose');
      claimItem(state.player,item,'player')`);
    const itemId = game.run('state.player.carryingId');
    assert.ok(itemId);
    game.key('d');
    for (let frame = 0; frame < Math.ceil(.55 * fps); frame++) {
      game.advance(1 / fps, fps);
      assert.equal(game.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
      assert.equal(game.run('state.player.impactRecovery'), 0);
    }
    game.keyUp('d');
    assert.ok(game.run('state.player.x') > clearedX, 'A steady heading walks past the furniture.');
    assert.ok(game.run('state.player.y') < slideY, 'A furniture glance deflects the dog sideways.');
    assert.equal(game.run('state.player.carryingId'), itemId);
  }

  const stove = await gameHarness('?scenario=character');
  const beforeStove = stove.json('({x:state.player.x,y:state.player.y})');
  stove.key('w');
  stove.advance(.23, fps);
  stove.keyUp('w');
  assert.ok(stove.run('state.player.x') < beforeStove.x - 3, 'Walking north from bed slides around the stove.');
  assert.ok(stove.run('state.player.y') < beforeStove.y - 20);

  const direct = await gameHarness('?scenario=character');
  direct.run(`{
    const ottoman=solids.find(solid=>solid.id==='living-ottoman');
    Object.assign(state.player,{x:ottoman.x-54,y:ottoman.y});
  }`);
  direct.key('d');
  direct.advance(.5, fps);
  assert.ok(direct.run(`{
    const ottoman=solids.find(solid=>solid.id==='living-ottoman');
    ottoman.x-ottoman.radius-state.player.radius-state.player.x
  }`) < .1);
  assert.deepEqual(direct.json('state.player.velocity'), { x: 0, y: 0 });
  assert.equal(direct.run("state.player.y===solids.find(solid=>solid.id==='living-ottoman').y"), true);
  assert.equal(direct.run('state.player.impactRecovery'), 0, 'A head-on walk stops without a sprint stun.');

  const cramped = await gameHarness('?scenario=character');
  const ottoman = cramped.json("solids.find(solid => solid.id === 'living-ottoman')");
  cramped.run(`{
    Object.assign(state.player,{x:${ottoman.x - 54},y:${ottoman.y - 22}});
    solids.push({id:'qa-narrow-side',type:'rect',x:${ottoman.x - 46},y:${ottoman.y - 48},width:76,height:10});
  }`);
  cramped.key('d');
  for (let frame = 0; frame < Math.ceil(.6 * fps); frame++) {
    cramped.advance(1 / fps, fps);
    assert.equal(cramped.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
  }
  assert.ok(cramped.run('state.player.y') >= ottoman.y - 26, 'The side slide stays outside an adjacent blocker.');
  assert.ok(cramped.run('state.player.x') < ottoman.x - 1, 'Glancing cannot squeeze through a gap narrower than the dog.');
}
console.log('Walking furniture PASS: glancing around a round ottoman, rotated chair and stove, head-on stops, nearby blockers and carried items at 30/60/120 fps.');
