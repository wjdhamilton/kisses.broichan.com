import { toleranceForState } from "../src/pressure-model.js";

const baseline = {
  originalItems: 4,
  originalTime: 90,
  failureThreshold: 8,
};

function state(remainingItems, currentTolerance = 100, elapsedSeconds = 0, overrides = {}) {
  return toleranceForState({ ...baseline, remainingItems, currentTolerance, elapsedSeconds, ...overrides });
}

const start = state(4);
if (start.tolerance !== 100 || start.drainRate <= 0 || start.failed) throw new Error("The level does not begin at full tolerance with an immediate drain.");

const firstSecond = state(4, 100, 1);
if (!(firstSecond.tolerance < 100) || firstSecond.failed) throw new Error("Tolerance does not fall during the first second.");

const fullLoadFailure = state(4, 100, 45);
if (fullLoadFailure.tolerance !== 0 || !fullLoadFailure.failed) throw new Error("A completely untidied level does not fail on its configured horizon.");

const afterProgress = state(3, 60, 0);
if (afterProgress.tolerance !== 60 || !(afterProgress.drainRate < start.drainRate)) throw new Error("Storing an item must slow the drain without recharging tolerance.");
const nextSecond = state(3, afterProgress.tolerance, 1);
if (!(nextSecond.tolerance < afterProgress.tolerance) || !(nextSecond.tolerance > 60 - start.drainRate)) throw new Error("Progress does not produce the slower continuing drain.");

const noMess = state(0, 32, 30);
if (noMess.drainRate !== 0 || noMess.tolerance !== 32 || noMess.failed) throw new Error("A completed tidy drains or refills tolerance.");

let steppedTolerance = 100;
for (let frame = 0; frame < 60; frame++) steppedTolerance = state(4, steppedTolerance, 1 / 60).tolerance;
if (Math.abs(steppedTolerance - firstSecond.tolerance) > 1e-9) throw new Error("Tolerance drain depends on frame rate.");

const longLevel = state(4, 100, 1, { originalTime: 180 });
if (!(longLevel.drainRate < firstSecond.drainRate)) throw new Error("The configured level horizon does not scale the drain rate.");

const secondsControl = state(4, 100, 1, { fullLoadSeconds: 120 });
if (Math.abs(secondsControl.drainRate - 100 / 120) > 1e-12 || Math.abs(secondsControl.tolerance - (100 - 100 / 120)) > 1e-12) {
  throw new Error("The full-load seconds control does not set the initial drain directly.");
}

console.log("Pressure model PASS: immediate frame-independent drain, progress slowdown without recharge, numeric full-load seconds and completed-tidy stop verified.");

const reprieved = state(4, 60, 1, { reprieveSeconds: 1 });
if (reprieved.tolerance !== 60 || reprieved.drainRate !== 0 || reprieved.chargedSeconds !== 0) {
  throw new Error('Grandma must pause drain without restoring tolerance.');
}
const endingConversation = state(4, 60, 1, { reprieveSeconds: 0.25 });
if (Math.abs(endingConversation.tolerance - (60 - start.drainRate * 0.75)) > 1e-12) {
  throw new Error('The partial frame at conversation end must charge exactly the unprotected time.');
}
const pausedClock = state(4, 60, 0, { reprieveSeconds: 1 });
if (pausedClock.tolerance !== 60 || pausedClock.chargedSeconds !== 0) {
  throw new Error('A paused clock and reprieve must never refund pressure.');
}
console.log('Pressure reprieve PASS: bounded frame accounting, partial expiry and no recharge.');
