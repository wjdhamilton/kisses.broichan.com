import { hooverHoldsPlayer } from '../src/hoover-attack.js';
import { cancelFartFright } from '../src/fart-fright.js';
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { bendBodyPoint, bodyOutline } from "../src/broichan-renderer.js";
import { GRID_SIZE, TAP_DISTANCE, TAP_STEP_SECONDS, TAP_RELEASE_WINDOW, releasedTapDistance, heldMovement, beginTapStep, advanceTapStep } from "../src/movement-input.js";
import { nextVelocity, nextMovementFacing, WALK_SPEED } from "../src/movement-physics.js";
import { nervousCatNearPlayer } from "../src/cat-system.js";

// Measure the very spine mapping used for torso, hips, head and tail attachment.
// Curving must shorten the end-to-end distance without growing spinal length.
for (let phase = 0; phase <= 20; phase += 1) {
  const amount = phase / 20;
  let previous = bendBodyPoint(-13, 0, amount);
  let length = 0;
  for (let sample = 1; sample <= 1000; sample += 1) {
    const point = bendBodyPoint(-13 + 26 * sample / 1000, 0, amount);
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  assert.ok(Math.abs(length - 26) < 0.001, `The body must bend without elongating at phase ${amount}.`);
  const rear = bendBodyPoint(-13, 0, amount);
  assert.ok(Math.hypot(previous.x - rear.x, previous.y - rear.y) <= 26.001);
}

// Check the rendered silhouette, including the closed seam, for sudden corners
// or folded edges during the entire bend, not just the invisible centreline.
for (let phase = 0; phase <= 20; phase += 1) {
  const contour = bodyOutline(phase / 20);
  for (let index = 0; index < contour.length; index += 1) {
    const a = contour[index];
    const b = contour[(index + 1) % contour.length];
    const c = contour[(index + 2) % contour.length];
    const u = { x: b.x - a.x, y: b.y - a.y };
    const v = { x: c.x - b.x, y: c.y - b.y };
    const angle = Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y));
    assert.ok(angle < Math.PI / 18, "The visible body contour must have no abrupt kink, including at its seam.");
  }
}

for (const fps of [30, 60, 144]) {
  for (const direction of [{ x: 1, y: 0 }, { x: 0, y: -1 }]) {
    let step = beginTapStep(direction);
    assert.equal(advanceTapStep(step, 0).distance, 0, "Starting a step must not teleport the dog.");
    let distance = 0;
    let frames = 0;
    while (step) {
      const result = advanceTapStep(step, 1 / fps);
      assert.ok(result.distance >= 0 && result.distance < TAP_DISTANCE / 2, "A step must travel through intermediate positions.");
      distance += result.distance;
      step = result.step;
      frames += 1;
      assert.ok(frames < fps, "The stride must complete promptly even after key release.");
    }
    assert.ok(frames >= 5, "A tap must animate over several rendered frames.");
    assert.ok(Math.abs(distance - TAP_DISTANCE) < 1e-9, "One complete stride must travel exactly four units.");
  }
}

assert.ok(TAP_DISTANCE > 0 && TAP_DISTANCE < GRID_SIZE / 4, "One tap must be smaller than a quarter square.");
for (const [key, direction] of Object.entries({ w: {x:0,y:-1}, a: {x:-1,y:0}, s: {x:0,y:1}, d: {x:1,y:0} })) {
  const keys = new Set([key]);
  assert.deepEqual(heldMovement(keys), direction, "Walking must engage on key-down with no tap waiting period.");
  for (const fps of [30, 60, 144]) {
    const velocity = nextVelocity({ velocity: {x:0,y:0}, input: heldMovement(keys), sprinting:false, material:"brick", dt:1/fps });
    assert.equal(Math.round(Math.hypot(velocity.x, velocity.y)), 215, "The first held frame must use normal walking speed.");
  }
  keys.clear();
  assert.deepEqual(heldMovement(keys), {x:0,y:0});
}

for (const travelled of [0, 0.8, 2.5, 4, 7.5, 25]) {
  const press = { startedAt: 1, eligible: true, travelled };
  const remaining = releasedTapDistance(press, 1.05);
  assert.equal(remaining, Math.max(0, TAP_DISTANCE - travelled), "A tap must credit movement already made while held.");
  if (remaining > 0) {
    let step = beginTapStep({ x:1, y:0 }, undefined, remaining);
    let total = travelled;
    while (step) {
      const result = advanceTapStep(step, 1/60);
      total += result.distance;
      step = result.step;
    }
    assert.ok(Math.abs(total - TAP_DISTANCE) < 1e-9, "Released tap finishes one small step, without a second displacement.");
  }
  assert.equal(releasedTapDistance(press, 1 + TAP_RELEASE_WINDOW + 0.01), 0, "Releasing a held walk must not trigger a tap.");
  assert.equal(releasedTapDistance({...press, eligible:false}, 1.05), 0, "Sprint, mixed-direction and interrupted presses must not become taps.");
}
assert.equal(releasedTapDistance(undefined, 1), 0, "An unmatched key release must not move the dog.");
const keys = new Set(["d", "a"]);
assert.deepEqual(heldMovement(keys), {x:0,y:0}, "Opposite directions still cancel immediately.");
keys.delete("a"); keys.add("shift");
assert.deepEqual(heldMovement(keys), {x:1,y:0}, "Sprint input remains immediate.");

// Exercise the actual game input/update functions so a queued opening stride
// cannot silently override the immediate-input helper again.
const gameSource = readFileSync(new URL("../src/game.js", import.meta.url), "utf8");
let now = 0;
const state = { status:"playing", player: { x:0, y:0, facing:{x:1,y:0}, velocity:{x:0,y:0},
  action:null, tapStep:null, tapQueue:[], stepPhase:null, stepSide:1, massKg:25, impactRecovery:0 } };
const harness = {
  state, tuning:{woodFriction:3.35}, heldKeys:new Set(), movementPresses:new Map(), performance:{now:()=>now * 1000},
  controlsPanel:{hidden:true}, gamepadInput:{movement:{x:0,y:0},sprint:false,sniff:false}, playerControlLocked:()=>false,
  girlsRestrainingPlayer:()=>false,
  canPerformAction:()=>true, cancelCharacterAction:()=>{}, advanceAction:()=>({action:null,reveal:false}),
  hitsSolid:()=>false, floorMaterialAt:()=>"brick", updateCrawlState:()=>{}, IMPACT_RESPONSE_MIN_SPEED:300,
  heldMovement, releasedTapDistance, beginTapStep, advanceTapStep, nextVelocity, nextMovementFacing, TAP_STEP_SECONDS, WALK_SPEED,
  nervousCatNearPlayer, cancelFartFright, hooverHoldsPlayer,
  movePlayer(dx,dy) { state.player.x += dx; state.player.y += dy; return {movedX:true,movedY:true,collisionNormals:[]}; },
};
// Include the real chapter movement guards. This fixture has no chapter, so
// cleanup and the timed approach must leave ordinary taps unaffected.
runInNewContext(gameSource.slice(gameSource.indexOf('function playerMovementInput('),
  gameSource.indexOf('function cancelDogActionPress(')) + gameSource.slice(gameSource.indexOf('function stiltonChallengeOpen('),
  gameSource.indexOf('function playerControlLocked(')) + gameSource.slice(gameSource.indexOf('function cancelStiltonReturnApproach('),
  gameSource.indexOf('function updateLegoGameplay(')) + gameSource.slice(gameSource.indexOf("function beginMovementPress("),
  gameSource.indexOf("function beginBedroomWingReturn(")), harness);
harness.beginMovementPress("d");
assert.equal(state.player.tapQueue.length, 0, "Key-down must not queue a tap animation.");
harness.updatePlayer(1/60);
assert.ok(Math.abs(state.player.x - 215/60) < 1e-9, "The actual game must walk at normal speed on the first held frame.");
assert.equal(state.player.stepPhase, null, "Holding must use the normal gait immediately.");
now = 0.3;
harness.endMovementPress("d");
const afterWalk = state.player.x;
harness.updatePlayer(1/60);
assert.equal(state.player.x, afterWalk, "Releasing a held walk must stop without adding a tap stride.");
now = 1;
harness.beginMovementPress("d");
now = 1.01;
harness.endMovementPress("d");
assert.equal(state.player.x, afterWalk, "A quick release must not teleport the dog.");
for (let frame = 0; frame < 20; frame++) harness.updatePlayer(1/60);
assert.ok(Math.abs(state.player.x - afterWalk - TAP_DISTANCE) < 1e-9, "A confirmed quick tap must complete a small animated step.");
console.log("Compact pose / taps PASS: fixed spinal length, smooth contour, immediate full-speed walking, release-only tap completion without double movement, no tap after held walks, and animated strides at 30/60/144 Hz.");
