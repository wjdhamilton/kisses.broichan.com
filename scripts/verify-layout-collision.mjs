import assert from "node:assert/strict";
import {
  circleTouchesSolid,
  contactNormal,
  entityCollider,
  localPoint,
  worldVector,
} from "../src/collision-geometry.js";

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, message);
const samePoint = (actual, expected, message) => {
  close(actual.x, expected.x, `${message}: x`);
  close(actual.y, expected.y, `${message}: y`);
};

const rect = entityCollider({ rect: { x: 10, y: 20, width: 30, height: 40 } });
assert.equal(rect.type, "rect");
assert.equal(circleTouchesSolid(5, 40, 5, rect), false, "Existing exact tangency remains passable.");
assert.equal(circleTouchesSolid(5.1, 40, 5, rect), true);
assert.equal(circleTouchesSolid(20, 30, 5, rect), true);
samePoint(contactNormal(5.1, 40, rect), { x: -1, y: 0 }, "Rect face normal");
samePoint(contactNormal(7, 16, rect), { x: -0.6, y: -0.8 }, "Rect corner normal");
assert.equal(contactNormal(20, 30, rect), null, "Interior collision retains movement fallback.");

const circle = entityCollider({ circle: { x: 30, y: 40, radius: 10 } });
assert.equal(circleTouchesSolid(45, 40, 5, circle), false);
assert.equal(circleTouchesSolid(44.9, 40, 5, circle), true);
samePoint(contactNormal(36, 48, circle), { x: 0.6, y: 0.8 }, "Circle normal");
assert.equal(contactNormal(30, 40, circle), null);
assert.deepEqual(entityCollider({ ellipse: { x: 30, y: 40, radiusX: 12, radiusY: 19 } }), {
  type: "circle", x: 30, y: 40, radius: 19,
}, "Existing conservative ellipse collision stays unchanged.");

// Historical rotated-chair regression fixture: SVG rect(118,1765,54,70), rotate(45 145 1800).
const chair = entityCollider({ rect: { x: 118, y: 1765, width: 54, height: 70 }, rotationDegrees: 45 });
assert.equal(chair.type, "rotated-rect");
samePoint(localPoint({ x: 145, y: 1800 }, chair), { x: 145, y: 1800 }, "Fixed drawing centre");

// These are the independently calculated SVG corner coordinates. Querying
// just inside and just outside each diagonal edge verifies the drawn edges,
// while the AABB corner case protects the passage beside the rotated chair.
const corners = [
  { x: 150.65685424949237, y: 1756.159379566434 },
  { x: 188.84062043356596, y: 1794.3431457505076 },
  { x: 139.34314575050763, y: 1843.840620433566 },
  { x: 101.15937956643404, y: 1805.6568542494924 },
];
const unrotatedCorners = [
  { x: 118, y: 1765 }, { x: 172, y: 1765 },
  { x: 172, y: 1835 }, { x: 118, y: 1835 },
];
corners.forEach((point, index) => samePoint(localPoint(point, chair), unrotatedCorners[index], `SVG corner ${index}`));

const aabb = {
  type: "rect", x: corners[3].x, y: corners[0].y,
  width: corners[1].x - corners[3].x, height: corners[2].y - corners[0].y,
};
assert.equal(circleTouchesSolid(104, 1760, 9, aabb), true);
assert.equal(circleTouchesSolid(104, 1760, 9, chair), false, "Rotated bounding-box corners stay open.");

for (let index = 0; index < corners.length; index += 1) {
  const start = corners[index];
  const end = corners[(index + 1) % corners.length];
  const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const edgeLength = Math.hypot(end.x - start.x, end.y - start.y);
  const outward = { x: (end.y - start.y) / edgeLength, y: -(end.x - start.x) / edgeLength };
  const pointAt = (distance) => ({ x: midpoint.x + outward.x * distance, y: midpoint.y + outward.y * distance });
  const touching = pointAt(8.9);
  const clear = pointAt(9.1);
  assert.equal(circleTouchesSolid(touching.x, touching.y, 9, chair), true, `Drawn edge ${index} blocks overlapping player.`);
  assert.equal(circleTouchesSolid(clear.x, clear.y, 9, chair), false, `Drawn edge ${index} allows clearance.`);
  samePoint(contactNormal(touching.x, touching.y, chair), outward, `Actual diagonal edge ${index} normal`);
}

samePoint(worldVector({ x: 0, y: -1 }, chair), { x: Math.SQRT1_2, y: -Math.SQRT1_2 }, "Canvas/SVG positive rotation normal");
assert.equal(contactNormal(145, 1800, chair), null);

console.log("Layout collision PASS: legacy rectangle/circle/ellipse behavior, historical rotated-chair fixture corners and all four rotated edges, diagonal contact normals, and open AABB corners.");
