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
  velocity: { x: 330, y: 40 },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (!squareSprint.direct || squareSprint.velocity.x >= 0 || DIRECT_IMPACT_RECOVERY_SECONDS <= 0) {
  throw new Error("A square sprint does not produce a rebound-and-sit response.");
}

const fortyFiveDegreeImpact = collisionResponse({
  velocity: { x: 251, y: 251 },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (!fortyFiveDegreeImpact.direct) throw new Error("The inclusive 45-degree stun boundary is incorrect.");

const obliqueImpact = collisionResponse({
  velocity: { x: 250, y: 252 },
  normal: { x: -1, y: 0 },
  material: "brick",
  massKg: 25,
});
if (obliqueImpact.direct) throw new Error("An impact more than 45 degrees from the obstacle normal causes a stun.");

console.log(
  `Collision response PASS: glancing hits preserve tangent motion, wood slides farther than brick, ` +
  `square sprint impacts trigger ${DIRECT_IMPACT_RECOVERY_SECONDS.toFixed(2)} s recovery, and the stun boundary is ±45 degrees.`,
);
