import assert from "node:assert/strict";
import { LEVEL_DATA } from "../src/level-data.js";
import { entityCollider } from "../src/collision-geometry.js";
import { FURNITURE_PLAYABILITY_OVERRIDES, furnitureWithPlayabilityOverrides } from "../src/playability-overrides.js";

const accepted = LEVEL_DATA.layers.furniture.find((item) => item.id === "reading-chair");
assert.deepEqual(accepted.rect, { x: 118, y: 1765, width: 54, height: 70 },
  "The accepted master-layout chair record must remain unchanged.");

const furniture = furnitureWithPlayabilityOverrides(LEVEL_DATA.layers.furniture);
const chair = furniture.find((item) => item.id === "reading-chair");
assert.deepEqual(chair.rect, FURNITURE_PLAYABILITY_OVERRIDES["reading-chair"].rect);
assert.equal(chair.rotationDegrees, 45, "The provisional move must retain the chair's orientation.");
assert.ok(chair.rect.width < accepted.rect.width && chair.rect.height < accepted.rect.height,
  "The marked chair should be slightly smaller.");

const collider = entityCollider(chair);
const radians = collider.rotationDegrees * Math.PI / 180;
const extentX = Math.abs(Math.cos(radians)) * collider.width / 2 + Math.abs(Math.sin(radians)) * collider.height / 2;
const extentY = Math.abs(Math.sin(radians)) * collider.width / 2 + Math.abs(Math.cos(radians)) * collider.height / 2;
const bounds = {
  left: collider.x + collider.width / 2 - extentX,
  top: collider.y + collider.height / 2 - extentY,
  right: collider.x + collider.width / 2 + extentX,
  bottom: collider.y + collider.height / 2 + extentY,
};
assert.ok(bounds.left >= 100 && bounds.bottom <= 1865,
  "The adjusted chair must fit inside the south-west reading-room corner.");
assert.ok(bounds.top - 1729 > LEVEL_DATA.layers.collisionGeometry.playerRadius * 2,
  "The adjusted chair must leave a full Broichan-width route below the stairs.");

console.log("Playability overrides PASS: accepted chair preserved, provisional chair tucked into the corner with Broichan clearance.");
