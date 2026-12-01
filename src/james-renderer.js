// Master's Christmas outfit and overhead likeness share the encounter's pose.
import { JAMES_BODY, jamesBodyPose } from './james-pose.js?v=1';

const TAU = Math.PI * 2;
export const JAMES_PALETTE = Object.freeze({
  skin: '#e6b99d',
  skinOutline: '#ac785e',
});

function ellipse(ctx, x, y, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function skinEllipse(ctx, x, y, rx, ry) {
  ctx.lineWidth = 0.7;
  ellipse(ctx, x, y, rx, ry, JAMES_PALETTE.skin, JAMES_PALETTE.skinOutline);
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Hamilton Green Hunting, Scottish Register of Tartans ref 1577.
// Relative widths measured between colour changes on the Register's swatch.
// The same complete repeat runs through both the warp and the weft.
const GREEN = '#245638', NAVY = '#202047', WHITE = '#eeede5';
const HAMILTON_HUNTING = [
  [WHITE, 2], [GREEN, 15], [NAVY, 8], [GREEN, 2],
  [NAVY, 8], [GREEN, 2], [NAVY, 8], [GREEN, 15],
];

function drawKilt(ctx, waist, hem, halfWidth) {
  const length = Math.abs(hem - waist);
  const threadUnit = 0.173;
  ctx.save();
  ctx.translate(waist, 0);
  ctx.scale(Math.sign(hem - waist), 1);
  ctx.beginPath();
  ctx.moveTo(0, -halfWidth + 2.9);
  ctx.quadraticCurveTo(length * 0.6, -halfWidth + 1.6, length, -halfWidth);
  ctx.quadraticCurveTo(length + 2, 0, length, halfWidth);
  ctx.quadraticCurveTo(length * 0.45, halfWidth - 1.7, 0, halfWidth - 2.9);
  ctx.closePath();
  ctx.clip();
  for (let axis = 0; axis < 2; axis++) {
    ctx.globalAlpha = axis === 0 ? 1 : 0.5;
    const end = axis === 0 ? length + 2 : halfWidth;
    let pos = axis === 0 ? -1.6 : -14.1;
    while (pos < end) {
      for (const [colour, units] of HAMILTON_HUNTING) {
        const width = units * threadUnit;
        ctx.fillStyle = colour;
        if (axis === 0) ctx.fillRect(pos, -halfWidth, width + 0.04, 2 * halfWidth);
        else ctx.fillRect(0, pos, length + 2, width + 0.04);
        pos += width;
      }
    }
  }
  // The front apron lies flat. Only the outer pleats interrupt the sett.
  ctx.globalAlpha = 1;
  for (const side of [-1, 1]) {
    for (const inset of [1.4, 3.05]) {
      line(ctx, [[0.7, side * (halfWidth - inset - 2.9)], [length + 0.5, side * (halfWidth - inset)]],
        'rgba(7,20,25,.36)', 0.65);
    }
  }
  ctx.restore();
}

const WOOL = '#963d4b', RIB = '#6d2c3b', KNIT = '#f3e4ca';

function knitStar(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let point = 0; point < 16; point++) {
    const a = point * Math.PI / 8;
    const radius = point % 2 === 0 ? r : r * 0.36;
    if (point === 0) ctx.moveTo(radius, 0);
    else ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.closePath();
  ctx.fillStyle = KNIT;
  ctx.fill();
  ctx.restore();
}

function drawJumper(ctx, neck, waist, shoulder) {
  const length = Math.abs(waist - neck);
  ctx.save();
  ctx.translate(neck, 0);
  ctx.scale(Math.sign(waist - neck), 1);
  ctx.beginPath();
  ctx.moveTo(-1.8, -5.4);
  ctx.quadraticCurveTo(-3, -shoulder, 2.8, -shoulder);
  ctx.quadraticCurveTo(6, -shoulder - 0.3, length, -shoulder + 2.4);
  ctx.quadraticCurveTo(length + 2, 0, length, shoulder - 2.4);
  ctx.quadraticCurveTo(6, shoulder + 0.3, 2.8, shoulder);
  ctx.quadraticCurveTo(-3, shoulder, -1.8, 5.4);
  ctx.closePath();
  ctx.fillStyle = WOOL;
  ctx.fill();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = '#622b36';
  ctx.stroke();
  line(ctx, [[length - 0.65, -shoulder + 2.8], [length, 0], [length - 0.65, shoulder - 2.8]], RIB, 1.2);
  const band = length * 0.57;
  const half = shoulder - 2;
  for (const side of [-1, 1]) {
    line(ctx, [[band + side * 3, -half], [band + side * 3.4, 0], [band + side * 3, half]], '#d39880', 0.57);
  }
  for (const across of [-6.8, 0, 6.8]) knitStar(ctx, band, across, 2.6);
  ctx.restore();
}

function drawSleeve(ctx, points) {
  line(ctx, points, RIB, 5.9);
  line(ctx, points, WOOL, 4.85);
  const [[x, y], [elbowX, elbowY]] = points;
  const dx = elbowX - x, dy = elbowY - y;
  const length = Math.hypot(dx, dy) || 1;
  knitStar(ctx, x + dx * 0.5, y + dy * 0.5, 2.15);
  const cx = x + dx * 0.86, cy = y + dy * 0.86;
  line(ctx, [[cx - dy / length * 1.95, cy + dx / length * 1.95],
    [cx + dy / length * 1.95, cy - dx / length * 1.95]], '#d39880', 0.64);
}

function drawArm(ctx, points, handWidth = 3, handLength = 3) {
  drawSleeve(ctx, points);
  const [x, y] = points.at(-1);
  skinEllipse(ctx, x, y, handWidth, handLength);
}

function drawPhone(ctx, x) {
  ctx.lineWidth = 1;
  ctx.fillStyle = '#17232d';
  ctx.strokeStyle = '#0d151b';
  ctx.beginPath();
  ctx.roundRect(x, -3.8, 9.1, 7.6, 1.35);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#89bac8';
  ctx.fillRect(x + 1.1, -2.95, 6.7, 5.9);
  ctx.fillStyle = '#577f8d';
  ctx.fillRect(x + 3, -1.9, 0.5, 3.8);
  ctx.fillRect(x + 4.6, -1.9, 0.5, 2.6);
  skinEllipse(ctx, x + 2.1, -3.55, 1.65, 0.9);
  skinEllipse(ctx, x + 5.1, 3.15, 1.6, 0.85);
}

function drawShoe(ctx, x, y) {
  ctx.lineWidth = 0.8;
  ellipse(ctx, x, y, JAMES_BODY.shoeHalfLength, JAMES_BODY.shoeHalfWidth, '#383537', '#242326');
  line(ctx, [[x + 1.1, y - 1.6], [x + 1.65, y - 0.1]], '#625b58', 0.58);
}

function drawHose(ctx, kneeX, kneeY, ankleX, ankleY) {
  const calf = kneeX + (ankleX - kneeX) * 0.35;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY - 3.5);
  ctx.quadraticCurveTo(calf, kneeY - 4.8, ankleX, ankleY - 2.4);
  ctx.lineTo(ankleX, ankleY + 2.4);
  ctx.quadraticCurveTo(calf, kneeY + 4.8, kneeX, kneeY + 3.5);
  ctx.closePath();
  ctx.fillStyle = '#57564e';
  ctx.fill();
  line(ctx, [[kneeX, kneeY - 3], [kneeX, kneeY + 3]], '#757469', 1.15);
}

// The crown is fullest at the front. Shorter curls above the ears catch more grey.
const CURLS = [
  [-4.8, -3.1, 2.15, -0.6], [-1.5, -5.1, 2.35, 0.25], [2.2, -4.9, 2.2, 0.6],
  [5.3, -2.8, 1.95, 1.05], [-2, -1.9, 2.5, -0.9], [1.5, -1.5, 2.45, -0.25],
  [-3.9, 1.55, 2.05, -0.95], [-0.85, 2.6, 2.2, 0.2], [2.55, 2.1, 2.15, -0.6],
  [-6.05, 0.2, 1.5, -0.8], [5.9, 0.85, 1.55, 0.9], [0.55, 3.95, 1.6, -0.25],
];

function drawCurls(ctx, faceRaised, bounce) {
  ctx.save();
  ctx.translate(0, faceRaised ? -4.85 : -1.05);
  ctx.scale(1, (faceRaised ? 0.75 : 1) + bounce);
  ctx.beginPath();
  ctx.moveTo(-6.5, 2.7);
  ctx.bezierCurveTo(-8.4, 1, -8.1, -0.7, -7.3, -2);
  ctx.bezierCurveTo(-8.1, -4.4, -6.7, -6, -5.35, -6.2);
  ctx.bezierCurveTo(-5.1, -8, -2.9, -8.5, -1.55, -7.95);
  ctx.bezierCurveTo(0, -9.1, 2.05, -8.7, 3.3, -7.8);
  ctx.bezierCurveTo(6.25, -8.1, 7.45, -6.3, 7.15, -4.8);
  ctx.bezierCurveTo(8.85, -3.1, 8, -1.55, 7.75, -0.25);
  ctx.bezierCurveTo(8.5, 2.15, 6.75, 4.55, 4.9, 4.45);
  ctx.bezierCurveTo(3.9, 6.15, 2.15, 5.15, 1.45, 5.2);
  ctx.bezierCurveTo(-0.3, 6.65, -2.3, 5.55, -2.9, 4.85);
  ctx.bezierCurveTo(-5, 5.6, -6.9, 4.45, -6.5, 2.7);
  ctx.fillStyle = '#443b37';
  ctx.fill();
  for (const [x, y, radius, slant] of CURLS) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(slant);
    ctx.scale(radius, radius);
    // Each lock thickens at the bend and tapers at both ends.
    ctx.beginPath();
    ctx.moveTo(-1, 0.35);
    ctx.bezierCurveTo(-0.89, -0.7, 0.04, -0.97, 0.65, -0.55);
    ctx.bezierCurveTo(1.02, -0.27, 0.8, 0.28, 0.39, 0.46);
    ctx.bezierCurveTo(0.73, -0.1, 0.33, -0.5, -0.16, -0.42);
    ctx.quadraticCurveTo(-0.66, -0.35, -1, 0.35);
    ctx.fillStyle = Math.abs(x) > 5.7 ? '#a49b90' : y > 2 ? '#918378' : '#71655b';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawHead(ctx, x, { turn = 0, faceRaised = false, readingPhone = false, reacting = false, bounce = 0 } = {}) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(turn - Math.PI / 2);
  for (const side of [-1, 1]) skinEllipse(ctx, side * 7.1, -0.25, 1.2, 2.1);
  skinEllipse(ctx, 0, 0, 7.8, 7);
  if (readingPhone) {
    // From above, the brow hides the eyes and the nose hides the mouth.
    // The narrow visible edge of the face points down the lap to the screen.
    for (const side of [-1, 1]) {
      line(ctx, [[side * 1.95, 5.65], [side * 3.1, 6.05], [side * 4.4, 5.45]], '#7b6050', 0.55);
    }
    ctx.beginPath();
    ctx.moveTo(-1.65, 5.1);
    ctx.quadraticCurveTo(-1.5, 7.8, -0.65, 8.35);
    ctx.quadraticCurveTo(0.25, 8.75, 1.45, 7.8);
    ctx.lineTo(1.65, 5.05);
    ctx.fillStyle = JAMES_PALETTE.skin;
    ctx.fill();
    line(ctx, [[0.35, 8.38], [1.41, 7.86], [1.54, 7.25]], JAMES_PALETTE.skinOutline, 0.5);
  } else if (faceRaised) {
    ctx.beginPath();
    ctx.moveTo(-6.8, 1.9);
    ctx.quadraticCurveTo(-6, 7.8, -2.9, 8.55);
    ctx.quadraticCurveTo(0.1, 9.35, 3.2, 8.3);
    ctx.quadraticCurveTo(6, 7.2, 6.8, 1.9);
    ctx.fillStyle = JAMES_PALETTE.skin;
    ctx.fill();
    for (const side of [-1, 1]) {
      line(ctx, [[side * 1.8, 0.04], [side * 3.35, -0.4], [side * 4.9, -0.2]], '#987761', 0.63);
      ellipse(ctx, side * 3.3, 1.1, 1.3, 0.53, '#f6e1cd');
      ellipse(ctx, side * 3.12, 1.25, 0.57, 0.56, '#565955');
      ctx.beginPath();
      ctx.moveTo(side * 1.92, 1.02);
      ctx.quadraticCurveTo(side * 3.32, 0.28, side * 4.57, 0.98);
      ctx.strokeStyle = '#95745f';
      ctx.lineWidth = 0.42;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0.65, 1.8);
    ctx.quadraticCurveTo(0.8, 2.7, 1.28, 3.64);
    ctx.quadraticCurveTo(1.45, 4.28, 0, 4.21);
    ctx.strokeStyle = '#bf8b71';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ellipse(ctx, -0.88, 4.03, 0.43, 0.23, '#ac7965');
    ellipse(ctx, 0, 6.6, 1.55, 0.38, '#cf9985');
    line(ctx, [[-2.05, 6.28], [-0.55, 6.03], [0.23, 6.14], [0.9, 6.03], [2.05, 6.23]], '#9e6d60', 0.45);
  } else {
    skinEllipse(ctx, 0, 6.35, 1.72, 1.92);
    for (const side of [-1, 1]) ellipse(ctx, side * 3.3, 4.3, 1, reacting ? 0.67 : 0.4, '#685850');
  }
  if (readingPhone) ctx.scale(1, 1.16);
  drawCurls(ctx, faceRaised, bounce);
  ctx.restore();
}

function speechBubble(ctx, text, x, y, reacting) {
  if (!text) return;
  ctx.font = "700 11px system-ui, sans-serif";
  const lines = [];
  let current = "";
  for (const word of text.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(candidate).width > 162) {
      lines.push(current);
      current = word;
    } else current = candidate;
  }
  if (current) lines.push(current);
  const width = Math.max(35, ...lines.map((value) => ctx.measureText(value).width)) + 16;
  const height = lines.length * 14 + 10;
  ctx.fillStyle = reacting ? "#fff0ad" : "#f9f8ee";
  ctx.strokeStyle = reacting ? "#947021" : "#384859";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height, width, height, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 0.5);
  ctx.lineTo(x, y + 5);
  ctx.lineTo(x + 4, y - 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#263444";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((value, index) => ctx.fillText(value, x, y - height + 12 + index * 14));
}

export function drawJames(ctx, { james, items = [], time = 0, drawItem, carryingPot = false, trip = 0 }) {
  if (!james) return;
  const reacting = james.reactionRemaining > 0;
  const pondering = james.mode === "pondering";
  const distracted = james.mode === "distracted";
  const restoring = james.mode === "restoring" || james.opening?.phase === 'righting-sofa';
  const carried = items.find((item) => item.id === james.carryingId);
  const phase = TAU * (james.travelledDistance ?? 0) / JAMES_BODY.stride;
  const walk = james.moving ? Math.sin(phase) : 0;
  const pose = jamesBodyPose(james);
  const { body: angle, turn, head: headX } = pose;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const seated = pose.posture === 'seated';
  const lying = pose.posture === 'reclining';
  if (!seated) {
    ctx.save();
    ctx.translate(james.x, james.y + 3);
    ctx.rotate(angle);
    ellipse(ctx, (headX + pose.foot) / 2, 0, Math.abs(pose.foot - headX) / 2 + 6,
      17, "rgba(26,34,44,0.22)");
    ctx.restore();
  }

  if (reacting) {
    ctx.strokeStyle = "#ffdf68";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(james.x, james.y, 23 + Math.sin(time * 14) * 2, 0, TAU);
    ctx.stroke();
    for (let ray = 0; ray < 8; ray += 1) {
      const a = ray * TAU / 8;
      line(ctx, [
        [james.x + Math.cos(a) * 27, james.y + Math.sin(a) * 27],
        [james.x + Math.cos(a) * 31, james.y + Math.sin(a) * 31],
      ], "#ffe59a", 2);
    }
  }

  ctx.save();
  ctx.translate(james.x, james.y);
  ctx.rotate(angle);
  ctx.lineWidth = 1.4;
  if (lying) {
    for (const side of [-1, 1]) {
      const kneeY = side * 8.1, ankleY = side * 8.7;
      skinEllipse(ctx, pose.hem + 1, kneeY, 5.4, 4.1);
      drawHose(ctx, pose.hem + 4.2, kneeY, pose.foot, ankleY);
      drawShoe(ctx, pose.foot, ankleY);
    }
    drawKilt(ctx, pose.waist - 2, pose.hem, JAMES_BODY.kiltHalfWidth);
    drawJumper(ctx, pose.neck, pose.waist, JAMES_BODY.shoulderHalfWidth);
    const shoulder = pose.neck + 4.5;
    const upperArm = 8 + pose.extension * 15;
    drawArm(ctx, [[shoulder, -12.8], [shoulder + upperArm, -20], [shoulder + upperArm + 9, -4.7]]);
    drawArm(ctx, [[shoulder, 12.8], [shoulder + upperArm, 17.5], [shoulder + upperArm * 1.8, 10.5]]);
    drawHead(ctx, headX, { faceRaised: true });
  } else if (seated) {
    // On F26 the back and front edges are 33.75 units either side of the
    // seat centre. Sit against the back cushion with knees bent and feet on the floor.
    ellipse(ctx, 3, 0, 28, 16.8, "rgba(26,34,44,0.22)");
    for (const side of [-1, 1]) {
      const ankle = side < 0 ? 31 : 34;
      skinEllipse(ctx, 20.8, side * 8.5, 4.7, 3.9);
      line(ctx, [[25, side * 8.5], [ankle, side * 10]], '#57564e', 5.8);
      line(ctx, [[25.2, side * 8.5 - 2.2], [25.2, side * 8.5 + 2.2]], '#757469', 1.15);
      ctx.save();
      ctx.translate(ankle, side * 10);
      ctx.rotate(side * 0.14);
      drawShoe(ctx, 4.8, 0);
      ctx.restore();
    }
    drawKilt(ctx, pose.waist - 5, pose.hem, JAMES_BODY.kiltHalfWidth);
    drawJumper(ctx, pose.neck, pose.waist, JAMES_BODY.shoulderHalfWidth);
    for (const side of [-1, 1]) {
      drawArm(ctx, [[-14.5, side * 12.8], [0.4, side * 16.1], [10.4, side * 5.1]]);
    }
    const reading = distracted && !james.opening?.greetingAttention;
    drawHead(ctx, headX, { turn: reading ? 0 : turn, faceRaised: !reading, readingPhone: reading });
    if (distracted) drawPhone(ctx, 8);
  } else {
    const footSpread = (restoring ? 12.5 : 8.7) + trip * 5;
    const step = walk * JAMES_BODY.stepSwing;
    for (const side of [-1, 1]) {
      const swing = -side * step;
      const foot = pose.foot + swing + trip * (side < 0 ? 24 : -16);
      const knee = pose.hem + swing * 0.45;
      line(ctx, [[pose.hem + 3, side * 8.1], [knee, side * 8.1]], JAMES_PALETTE.skin, 7.8);
      skinEllipse(ctx, knee, side * 8.1, 4.6, 3.9);
      drawHose(ctx, knee, side * 8.1, foot, side * footSpread);
      drawShoe(ctx, foot, side * footSpread);
    }
    drawKilt(ctx, pose.waist + 2, pose.hem, JAMES_BODY.kiltHalfWidth);
    ctx.translate(JAMES_BODY.tripShift * trip, 0);
    ctx.rotate(JAMES_BODY.tripTurn * trip);
    drawJumper(ctx, pose.neck, pose.waist, JAMES_BODY.shoulderHalfWidth);
    const shoulder = pose.neck - 4.5;
    const left = [shoulder, -12.8], right = [shoulder, 12.8];

    if (distracted) {
      drawArm(ctx, [left, [14, -16], [25, -5.1]]);
      drawArm(ctx, [right, [14, 16], [26, 5.1]]);
      drawPhone(ctx, 22);
    } else if (james.mode === 'intervening-bedroom-wing') {
      drawArm(ctx, [left, [19, -16], [32, -11]], 4, 5);
      drawArm(ctx, [right, [5 - walk * 5, 17]]);
    } else if (james.mode === 'household-task') {
      const reach = Math.sin(time * 5) * 3;
      drawArm(ctx, [left, [17, -15], [28 + reach, -9]]);
      drawArm(ctx, [right, [17, 15], [28 - reach, 9]]);
    } else if (restoring) {
      const brace = Math.sin(time * 8) * 1.5;
      drawArm(ctx, [left, [17 + brace, -16], [31 + brace, -11]]);
      drawArm(ctx, [right, [17 + brace, 16], [31 + brace, 11]]);
    } else if (pondering) {
      drawArm(ctx, [left, [15, -16], [18, -4.5]]);
      drawArm(ctx, [right, [14, 15], [20, 4.5]]);
    } else if (trip > 0 && !carryingPot) {
      drawArm(ctx, [left, [14, -22], [25, -25]]);
      drawArm(ctx, [right, [14, 22], [25, 25]]);
    } else if (carried || carryingPot) {
      const halfGrip = carryingPot ? 12.5 : 5;
      const reach = carryingPot ? JAMES_BODY.potReach : JAMES_BODY.carryReach;
      drawArm(ctx, [left, [14, -15], [reach, -halfGrip]]);
      drawArm(ctx, [right, [14, 15], [reach, halfGrip]]);
    } else {
      const lift = reacting ? 8 : 0;
      for (const side of [-1, 1]) {
        const swing = side * walk;
        drawArm(ctx, [[shoulder, side * 12.8], [3 + swing * 7.2, side * 17.1],
          [8 + swing * 12.5 + lift, side * 17.5]]);
      }
    }
    const bounce = james.moving ? 0.035 * Math.sin(2 * phase - 0.4) : 0;
    drawHead(ctx, headX, { readingPhone: distracted, reacting, bounce });
    if (carried && drawItem) {
      ctx.save();
      ctx.translate(JAMES_BODY.carryReach, 0);
      drawItem(carried, ctx);
      ctx.restore();
    }
  }
  ctx.restore();

  if (pondering) {
    ctx.font = "900 21px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe296";
    ctx.strokeStyle = "#5d513d";
    ctx.lineWidth = 2;
    const questionY = james.y - 20 + Math.sin(time * 2) * 1.5;
    ctx.strokeText("?", james.x + 25, questionY);
    ctx.fillText("?", james.x + 25, questionY);
  }
  const rebuke = james.furnitureRebuke;
  const speechX = lying ? james.x + Math.cos(angle) * headX : james.x;
  const speechY = lying ? james.y + Math.min(-24, Math.sin(angle) * headX - 18, Math.sin(angle) * pose.foot - 14)
    : james.y - 32;
  speechBubble(ctx, james.fartReaction?.remaining > 0 ? james.fartReaction.text
    : rebuke?.remaining > 0 ? rebuke.text : james.speechRemaining > 0 ? james.speech : "",
    speechX, speechY, reacting);
  ctx.restore();
}
