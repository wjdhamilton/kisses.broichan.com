import { toleranceForState } from "../src/pressure-model.js";

const baseline = {
  originalItems: 4,
  originalTime: 90,
  failureThreshold: 8,
};

function state(remainingItems, timeLeft, overrides = {}) {
  return toleranceForState({ ...baseline, remainingItems, timeLeft, ...overrides });
}

const start = state(4, 90);
if (start.pressure !== 4 || start.tolerance !== 100 || start.failed) throw new Error("The four-item level does not begin at full tolerance with T=4.");

const halfwayUntidied = state(4, 45);
if (halfwayUntidied.pressure !== 8 || halfwayUntidied.tolerance !== 0 || halfwayUntidied.failed) throw new Error("The threshold boundary is not T=8 at half time.");

const beyondThreshold = state(4, 44);
if (!beyondThreshold.failed) throw new Error("Untidied mess does not fail after pressure exceeds 8.");

const itemStored = state(3, 45);
if (itemStored.pressure !== 6 || itemStored.tolerance !== 50 || itemStored.failed) throw new Error("Storing an item does not restore the expected tolerance margin.");

const noMess = state(0, 0);
if (noMess.pressure !== 0 || noMess.tolerance !== 100 || noMess.failed) throw new Error("A completed tidy still creates pressure.");

const sameProportionLongLevel = toleranceForState({ ...baseline, remainingItems: 4, timeLeft: 180, originalTime: 360 });
if (sameProportionLongLevel.pressure !== halfwayUntidied.pressure) throw new Error("Pressure depends on raw seconds rather than the proportion of original time.");

const exhaustedHorizon = state(1, 0);
if (!exhaustedHorizon.failed || exhaustedHorizon.pressure !== Number.POSITIVE_INFINITY) throw new Error("The single pressure system does not fail when its internal time proportion is exhausted with mess remaining.");

console.log("Pressure model PASS: item counts, normalized internal time, threshold failure, tolerance recovery and exhausted-horizon failure verified.");
