import assert from "node:assert/strict";
import {
  actionPose,
  advanceAction,
  canPerformAction,
  releaseAction,
  startAction,
  ACTION_DURATIONS,
  BUMTACHE_DISPLAY_DURATION,
  BUMTACHE_DURATION,
  BUMTACHE_RETURN_TIME,
  BUMTACHE_SETTLE_TIME,
  POSE_SETTLE_TIME,
  REVEAL_TIME,
} from "../src/broichan-actions.js";
import { CHOIR_ATTACK_SECONDS, bumtacheAudioEnvelope } from "../src/bumtache-audio.js";

const player = Object.freeze({
  x: 123,
  y: 456,
  facing: Object.freeze({ x: 0.6, y: 0.8 }),
  velocity: Object.freeze({ x: 0, y: 0 }),
  carryingId: "lego-test-block",
  crawlSpaceId: null,
  forcedReturn: null,
  impactRecovery: 0,
});
const originalPlayer = structuredClone(player);
const kinds = ["sweep", "bumtache", "sniff", "fart"];
const idle = actionPose(null);

assert.equal(BUMTACHE_DISPLAY_DURATION, 0.6,
  "The display after Broichan points his bum should match the voiced part of the recording.");
assert.equal(BUMTACHE_DURATION, REVEAL_TIME + BUMTACHE_DISPLAY_DURATION + BUMTACHE_RETURN_TIME,
  "The display timer must begin at the reveal, after the pointing phase.");
assert.equal(ACTION_DURATIONS.bumtache, BUMTACHE_DURATION);
assert.ok(BUMTACHE_SETTLE_TIME < POSE_SETTLE_TIME,
  "The bum-tache should settle faster than the longer tail-sweep pose.");
assert.ok(REVEAL_TIME >= BUMTACHE_SETTLE_TIME && REVEAL_TIME - BUMTACHE_SETTLE_TIME <= 0.04,
  "The choir cue should follow the settled pose within 40 ms.");
assert.ok(REVEAL_TIME <= 0.28, "B should activate the reveal promptly after being pressed.");
assert.ok(CHOIR_ATTACK_SECONDS <= 0.12, "The choir should become audible promptly after its cue.");
const choirEnvelope = bumtacheAudioEnvelope(BUMTACHE_DISPLAY_DURATION);
assert.equal(choirEnvelope.duration, BUMTACHE_DISPLAY_DURATION,
  "The choir must use the post-pointing display timer.");
assert.equal(choirEnvelope.cutoff, BUMTACHE_DISPLAY_DURATION,
  "The audible output must cut off exactly when the display animation ends.");
assert.equal(actionPose(advanceAction(startAction("bumtache", player), REVEAL_TIME).action).amount, 1,
  "Broichan must finish presenting before the choir cue.");
assert.equal(actionPose(advanceAction(startAction("bumtache", player), REVEAL_TIME + BUMTACHE_DISPLAY_DURATION - 0.01).action).amount, 1,
  "Broichan must hold the pointed pose for the complete spoken-word timer.");

assert.equal(canPerformAction(player), true, "An unrestricted dog should be able to pose while carrying.");
let heldSweep = startAction("sweep", player, { held: true });
assert.equal(heldSweep.held, true, "A keyboard-held sweep must be distinguishable from the finite button action.");
heldSweep = advanceAction(heldSweep, ACTION_DURATIONS.sweep * 3).action;
assert.ok(heldSweep, "A held sweep must continue beyond the one-shot animation duration.");
assert.equal(actionPose(heldSweep).held, true);
heldSweep = releaseAction(heldSweep);
assert.equal(heldSweep.held, false, "Releasing T must begin the normal smooth return.");
assert.equal(advanceAction(heldSweep, 0.2).action, null, "The released held sweep must promptly return control.");
for (const invalid of ["look", "recruit", "toString", "__proto__", "", undefined]) {
  assert.equal(startAction(invalid, player), null, `Unknown action ${String(invalid)} must not lock the dog.`);
}
for (const restriction of [
  { crawlSpaceId: "living-grey-sofa" },
  { forcedReturn: { target: { x: 0, y: 0 } } },
  { impactRecovery: 0.5 },
]) {
  const restrictedPlayer = Object.freeze({ ...player, ...restriction });
  assert.equal(canPerformAction(restrictedPlayer), false, "Poses must not interrupt crawling, forced return or a stun.");
  for (const kind of kinds) assert.equal(startAction(kind, restrictedPlayer), null);
}

function checkPose(pose, previous, label) {
  for (const field of ["amount", "sweep", "glory"]) {
    assert.ok(Number.isFinite(pose[field]), `${label}: ${field} must be finite.`);
    const lowerBound = field === "sweep" ? -1 : 0;
    assert.ok(pose[field] >= lowerBound && pose[field] <= 1, `${label}: ${field} is outside its drawable range.`);
    // Sample at 240 Hz: a visible pose may move, but must not jump to another extreme in one frame.
    assert.ok(Math.abs(pose[field] - previous[field]) < 0.12, `${label}: ${field} snaps between frames.`);
  }
}

for (const kind of kinds) {
  // Cover normal render cadence and frame-rate variation, independently of internal action timings.
  for (const frameTimes of [[1 / 60], [1 / 144], [0.016, 0.04, 0.009, 0.023]]) {
    let action = startAction(kind, player);
    assert.ok(action, `${kind} should start.`);
    let sounds = 0;
    let elapsed = 0;
    let frame = 0;
    while (action && elapsed < 5) {
      const dt = frameTimes[frame++ % frameTimes.length];
      const result = advanceAction(action, dt);
      sounds += Number(result.reveal);
      action = result.action;
      elapsed += dt;
    }
    assert.equal(action, null, `${kind} must finish and release movement within five seconds.`);
    assert.equal(sounds, kind === "bumtache" ? 1 : 0, `${kind} should emit only its intended reveal sound.`);
    assert.deepEqual(actionPose(action), idle, `${kind} must return to an ordinary idle pose.`);
    assert.deepEqual(advanceAction(action, 1 / 60), { action: null, reveal: false });
  }

  let action = startAction(kind, player);
  let previous = actionPose(action);
  let minimumSweep = 0;
  let maximumSweep = 0;
  let maximumAmount = 0;
  let maximumGlory = 0;
  for (let frame = 0; action && frame < 1200; frame += 1) {
    action = advanceAction(action, 1 / 240).action;
    const pose = actionPose(action);
    checkPose(pose, previous, kind);
    minimumSweep = Math.min(minimumSweep, pose.sweep);
    maximumSweep = Math.max(maximumSweep, pose.sweep);
    maximumAmount = Math.max(maximumAmount, pose.amount);
    maximumGlory = Math.max(maximumGlory, pose.glory);
    previous = pose;
  }
  assert.ok(maximumAmount > 0.9, `${kind} should reach a readable pose.`);
  if (kind === "sweep") {
    assert.ok(minimumSweep < -0.5 && maximumSweep > 0.5, "Tail sweeping must cover both sides.");
  } else {
    assert.equal(minimumSweep, 0);
    assert.equal(maximumSweep, 0);
  }
  assert.equal(maximumGlory > 0.9, kind === "bumtache", "Only the bum-tache gets glorious illumination.");

  // Cancellation can happen before the reveal or while a pose is fully extended.
  const cancellationTimes = kind === "bumtache" ? [0, 0.12, 0.25, 0.5, 0.9]
    : kind === "fart" ? [0, 0.12, 0.33, 0.6, 0.85]
      : [0, 0.2, 0.6, 0.9, 1.2];
  for (const elapsedBeforeCancel of cancellationTimes) {
    action = advanceAction(startAction(kind, player), elapsedBeforeCancel).action;
    assert.ok(action, `${kind} should still be in progress for this cancellation scenario.`);
    previous = actionPose(action);
    action = releaseAction(action);
    checkPose(actionPose(action), previous, `${kind} cancellation start`);
    let frames = 0;
    while (action && frames++ < 120) {
      // Repeated movement input must not restart the cancellation timer.
      action = releaseAction(action);
      const result = advanceAction(action, 1 / 240);
      assert.equal(result.reveal, false, "A cancelled reveal must never play a delayed sound.");
      action = result.action;
      const pose = actionPose(action);
      checkPose(pose, previous, `${kind} cancellation`);
      previous = pose;
    }
    assert.equal(action, null, "Cancellation must release the dog within half a second, even with repeated input.");
    assert.deepEqual(actionPose(action), idle);
  }
}

assert.deepEqual(player, originalPlayer, "Character poses must preserve position, facing, velocity and carried items.");
assert.equal(releaseAction(null), null, "Cancelling an idle action must be harmless.");
const turningPlayer = { ...originalPlayer, facing: { x: 0, y: -2 } };
let presentation = startAction("bumtache", turningPlayer);
turningPlayer.facing.y = 1;
turningPlayer.facing.x = 0.5;
presentation = advanceAction(presentation, 0.35).action;
assert.deepEqual(actionPose(presentation).targetFacing, { x: 0, y: -1 }, "B must remember the original audience direction independently of later movement.");
console.log("Broichan actions PASS: restricted states, completion, one reveal, smooth bounded poses, bidirectional sweep, cancellation and player/carry preservation.");
