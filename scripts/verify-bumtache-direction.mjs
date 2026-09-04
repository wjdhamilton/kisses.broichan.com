import assert from "node:assert/strict";
import { broichanAnchors, drawBroichanGlory, raisedTailGeometry, projectedRaisedTail } from "../src/broichan-renderer.js";

const dot = (a, b) => a.x * b.x + a.y * b.y;
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8, message);
const directionFields = ["bodyDirection", "noseDirection", "bumDirection"];

function checkFiniteAnchors(anchors) {
  for (const field of ["mouth", "bum", ...directionFields]) {
    assert.ok(Number.isFinite(anchors[field].x) && Number.isFinite(anchors[field].y), `${field} must stay finite while posing.`);
  }
  for (const field of directionFields) near(Math.hypot(anchors[field].x, anchors[field].y), 1, `${field} must be a unit direction.`);
}

// This recorder uses Canvas's affine-transform rules. It checks the emitted
// geometry, rather than assuming which local origin or rotation the rig uses.
class CanvasRecorder {
  constructor() {
    this.matrix = [1, 0, 0, 1, 0, 0];
    this.globalAlpha = 1;
    this.stack = [];
    this.fills = [];
  }
  point(x, y) {
    const [a, b, c, d, e, f] = this.matrix;
    return { x: a * x + c * y + e, y: b * x + d * y + f };
  }
  transform(a, b, c, d, e, f) {
    const [aa, bb, cc, dd, ee, ff] = this.matrix;
    this.matrix = [aa * a + cc * b, bb * a + dd * b, aa * c + cc * d, bb * c + dd * d, aa * e + cc * f + ee, bb * e + dd * f + ff];
  }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  rotate(angle) { this.transform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  save() { this.stack.push({ matrix: [...this.matrix], globalAlpha: this.globalAlpha, fillStyle: this.fillStyle }); }
  restore() { Object.assign(this, this.stack.pop()); }
  beginPath() { this.path = []; }
  moveTo(x, y) { this.path.push(this.point(x, y)); }
  lineTo(x, y) { this.path.push(this.point(x, y)); }
  quadraticCurveTo(cx, cy, x, y) { this.path.push(this.point(cx, cy), this.point(x, y)); }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { this.path.push(this.point(c1x, c1y), this.point(c2x, c2y), this.point(x, y)); }
  ellipse(x, y) { this.path.push(this.point(x, y)); }
  arc(x, y) { this.path.push(this.point(x, y)); }
  closePath() {}
  stroke() {}
  fill() { this.fills.push({ points: [...this.path], style: this.fillStyle, alpha: this.globalAlpha }); }
  createLinearGradient(x0, y0, x1, y1) {
    return { type: "linear", start: this.point(x0, y0), end: this.point(x1, y1), stops: [], addColorStop(offset, color) { this.stops.push({ offset, color }); } };
  }
  createRadialGradient() { return { type: "radial", addColorStop() {} }; }
}

function alpha(color) {
  const match = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(color);
  assert.ok(match, `The beam's transparency must be inspectable: ${color}`);
  return Number(match[1]);
}

for (let direction = 0; direction < 8; direction += 1) {
  const angle = direction * Math.PI / 4;
  const target = Object.freeze({ x: Math.cos(angle), y: Math.sin(angle) });
  const lateral = { x: -target.y, y: target.x };
  for (const radius of [12, 18]) {
    // A later movement-facing change must not redirect a fully presented pose.
    for (const facing of [target, { x: -target.x, y: -target.y }]) {
      const player = Object.freeze({
        x: 123, y: -47, radius,
        facing: Object.freeze({ ...facing }),
        velocity: Object.freeze({ x: 0, y: 0 }),
        crawlSpaceId: null, impactRecovery: 0,
      });
      const original = structuredClone(player);
      const pose = Object.freeze({ kind: "bumtache", amount: 1, glory: 1, targetFacing: target });
      const anchors = broichanAnchors(player, pose, 0.8);
      checkFiniteAnchors(anchors);
      near(dot(anchors.bodyDirection, target), 0, "At full presentation the body must be broadside to the audience.");
      near(dot(anchors.noseDirection, target), 1, "The nose must point towards the audience.");
      near(dot(anchors.bumDirection, target), 1, "The bum must point towards the same audience.");
      assert.ok(Math.abs(dot(minus(anchors.mouth, anchors.bum), lateral)) > radius, "The face and bum must remain visibly separated across the audience's view.");

      for (let step = 0; step <= 40; step += 1) {
        const amount = step / 40;
        checkFiniteAnchors(broichanAnchors(player, { ...pose, amount, glory: amount }, step / 60));
      }
      const tail = raisedTailGeometry(player, pose);
      const tip = tail.at(-1);
      const beforeTip = tail.at(-2);
      near(distance(tip, beforeTip), 0, "The lifted tail's terminal direction must be vertical, not along the floor.");
      assert.ok(tip.z > beforeTip.z && beforeTip.z > tail[0].z, "The tip must point towards the ceiling.");
      const tailBase = minus(tail[1], tail[0]);
      assert.ok(dot(tailBase, target) < 0, "The base of the upright tail must fold away from the audience.");
      near(dot(tailBase, lateral), 0, "The tail must not swing sideways across the audience.");
      const visibleTail = projectedRaisedTail(player, pose);
      for (let i = 0; i < visibleTail.length; i++) {
        assert.ok(dot(minus(visibleTail[i], anchors.bum), target) < 0,
          "The visible tail must stay behind the tache, away from the audience in every facing.");
        if (i > 0) assert.ok(dot(minus(visibleTail[i], visibleTail[i-1]), target) < 0,
          "The visible tail must point away throughout its curve, including its tip.");
      }
      const neutral = broichanAnchors(player, { ...pose, amount: 0, glory: 0 });
      const idle = broichanAnchors(player);
      near(dot(neutral.bodyDirection, facing), 1, "A cancelled pose must return to the current movement direction.");
      near(dot(neutral.noseDirection, facing), 1, "The nose must face normally after cancellation.");
      near(distance(neutral.mouth, idle.mouth), 0, "Cancellation must restore the ordinary mouth attachment.");
      assert.ok(dot(minus(neutral.mouth, player), facing) > 0, "The neutral mouth must be ahead of the body.");

      const canvas = new CanvasRecorder();
      drawBroichanGlory(canvas, { player, pose, time: 0.8 });
      const beams = canvas.fills.filter(({ style }) => style?.type === "linear");
      assert.ok(beams.length > 0, "The glorious reveal must draw an outgoing beam.");
      // Pick the most extended beam, allowing additional decorative light.
      const beam = beams.sort((a, b) => distance(b.style.start, b.style.end) - distance(a.style.start, a.style.end))[0];
      const gradient = beam.style;
      assert.ok(distance(gradient.start, anchors.bum) < radius / 2, "Light must originate at the bum, not above or in front of the dog.");
      const beamVector = minus(gradient.end, gradient.start);
      assert.ok(dot(beamVector, target) > radius * 3, "Light must project towards the intended audience.");
      near(dot(beamVector, lateral), 0, "The main beam must share the nose/bum direction.");
      const stops = [...gradient.stops].sort((a, b) => a.offset - b.offset);
      assert.ok(stops.length >= 2 && alpha(stops[0].color) > alpha(stops.at(-1).color), "The beam must be bright at its source and fade outwards.");
      assert.ok(beam.points.some((point) => distance(point, anchors.bum) < radius / 2), "The cone must visibly begin at the bum.");
      assert.ok(beam.points.every((point) => dot(minus(point, anchors.bum), target) >= -radius / 2), "The cone must extend outwards rather than backwards through the dog.");
      assert.ok(beam.points.some((point) => dot(minus(point, anchors.bum), target) > radius * 3), "The cone must extend far enough to show its aim.");
      assert.equal(canvas.stack.length, 0, "Drawing glory must restore the caller's Canvas state.");
      assert.deepEqual(player, original, "Presentation and light must never mutate movement-facing or player geometry.");
    }
  }
}

console.log("Bum-tache direction PASS: eight audience directions, broadside body, aligned nose/bum, separated anchors, finite transitions, neutral cancellation, outgoing light and preserved player state.");
