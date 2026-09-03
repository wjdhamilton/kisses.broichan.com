import {
  PLAYER_MASS_KG,
  SPRINT_SPEED,
  WALK_SPEED,
  nextVelocity,
} from "../src/movement-physics.js";

function advance({ velocity, input, sprinting, material, seconds }) {
  const dt = 1 / 60;
  let result = { ...velocity };
  for (let elapsed = 0; elapsed < seconds; elapsed += dt) {
    result = nextVelocity({ velocity: result, input, sprinting, material, dt });
  }
  return result;
}

if (PLAYER_MASS_KG !== 25) throw new Error(`Expected a 25 kg Labrador; found ${PLAYER_MASS_KG} kg.`);

const walking = advance({ velocity: { x: 0, y: 0 }, input: { x: 1, y: 0 }, sprinting: false, material: "brick", seconds: 0.25 });
if (Math.abs(Math.hypot(walking.x, walking.y) - WALK_SPEED) > 0.01) throw new Error("Normal walking is no longer responsive.");

const walkingTurn = nextVelocity({ velocity: { x: 0, y: WALK_SPEED }, input: { x: 1, y: 0 }, sprinting: false, material: "oak", dt: 1 / 60 });
if (walkingTurn.x !== WALK_SPEED || walkingTurn.y !== 0) throw new Error("Walking still skids sideways during a direction change.");
const walkingStop = nextVelocity({ velocity: { x: WALK_SPEED, y: 0 }, input: { x: 0, y: 0 }, sprinting: false, material: "oak", dt: 1 / 60 });
if (walkingStop.x !== 0 || walkingStop.y !== 0) throw new Error("Walking still coasts after input is released.");

const fullSprint = advance({ velocity: { x: 0, y: 0 }, input: { x: 1, y: 0 }, sprinting: true, material: "brick", seconds: 1 });
if (Math.abs(Math.hypot(fullSprint.x, fullSprint.y) - SPRINT_SPEED) > 0.01) throw new Error("Broichan cannot reach sprint speed on brick.");

const woodCorner = advance({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 1 }, sprinting: true, material: "oak", seconds: 0.25 });
const brickCorner = advance({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 1 }, sprinting: true, material: "brick", seconds: 0.25 });
if (!(woodCorner.x > brickCorner.x && Math.abs(woodCorner.y - brickCorner.y) < 0.01)) throw new Error("Wood does not create a wider lateral sprinting skid while preserving longitudinal drive.");

function aboutTurnStoppingDistance(material) {
  const dt = 1 / 120;
  let velocity = { x: SPRINT_SPEED, y: 0 };
  let distance = 0;
  for (let elapsed = 0; elapsed < 1; elapsed += dt) {
    velocity = nextVelocity({ velocity, input: { x: -1, y: 0 }, sprinting: true, material, dt });
    distance += Math.max(0, velocity.x) * dt;
    if (velocity.x <= 0) return distance;
  }
  throw new Error("Broichan did not stop during an about-turn.");
}

const woodAboutTurnDistance = aboutTurnStoppingDistance("oak");
const brickAboutTurnDistance = aboutTurnStoppingDistance("brick");
if (woodAboutTurnDistance > 50 || brickAboutTurnDistance > 50) {
  throw new Error(`About-turn braking still slides too far: wood ${woodAboutTurnDistance.toFixed(1)}, brick ${brickAboutTurnDistance.toFixed(1)}.`);
}

function coastFromSprint(material) {
  return nextVelocity({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 0 }, sprinting: false, coasting: true, material, dt: 0.25 });
}
const woodCoast = coastFromSprint("herringbone-oak");
const brickCoast = coastFromSprint("brick");
if (!(woodCoast.x > brickCoast.x)) throw new Error("Wood does not preserve momentum longer than brick.");

console.log(
  `Sprint physics PASS: ${PLAYER_MASS_KG} kg mass, ${WALK_SPEED}/${SPRINT_SPEED} walk/sprint speeds, ` +
  `wood retains more lateral turning momentum than brick, and about-turn stopping distances are ` +
  `${woodAboutTurnDistance.toFixed(1)}/${brickAboutTurnDistance.toFixed(1)} world units on wood/brick.`,
);
