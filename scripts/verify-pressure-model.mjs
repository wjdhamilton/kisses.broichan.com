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
