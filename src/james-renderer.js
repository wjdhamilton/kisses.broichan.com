// James is deliberately a simple overhead greybox human. These drawings never
// move props, change ownership or award progress; the encounter owns all state.
const TAU = Math.PI * 2;
const JAMES_SKIN = "#f3c9aa";
const JAMES_SKIN_OUTLINE = "#9b6b50";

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

function line(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function facingAngle(james) {
  return Math.atan2(james.facing?.y ?? 0, james.facing?.x ?? 1);
}

function hooverHand(james) {
  const angle = facingAngle(james);
  return {
    x: james.x + Math.cos(angle) * 16 - Math.sin(angle) * 11,
    y: james.y + Math.sin(angle) * 16 + Math.cos(angle) * 11,
  };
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

const LABELS = {
  lounging: "ON THE SOFA",
  "getting-up": "GETTING UP",
  obstruct: "IN THE WAY",
  reaction: "OH! RIGHT!",
  seeking: "HELPING",
  "to-ponder": "CARRYING",
  pondering: "PONDERING…",
  storing: "PUTTING AWAY",
  "after-store": "ITEM AWAY",
  "to-distraction": "SPOTTED SOMETHING",
  distracted: "DISTRACTED",
  idle: "HELPED!",
};

export function drawJames(ctx, { james, items = [], time = 0, drawItem }) {
  if (!james) return;
  const reacting = james.reactionRemaining > 0;
  const pondering = james.mode === "pondering";
  const distracted = james.mode === "distracted";
  const carried = items.find((item) => item.id === james.carryingId);
  const walk = james.moving ? Math.sin((james.travelledDistance ?? 0) / 6) : 0;
  const angle = facingAngle(james);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const lying = (james.lyingAmount ?? 0) > 0.45;
  ellipse(ctx, james.x, james.y + 4, lying ? 26 : 19, lying ? 10 : 14, "rgba(26,34,44,0.22)");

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
    // His head rests at the east end, while his face turns back west towards
    // his feet instead of staring upwards or away from Broichan.
    line(ctx, [[-4, -5], [-21, -6]], "#485360", 7);
    line(ctx, [[-4, 5], [-21, 6]], "#485360", 7);
    ellipse(ctx, -24, -6, 5, 3, "#27313c", "#18242d");
    ellipse(ctx, -24, 6, 5, 3, "#27313c", "#18242d");
    ellipse(ctx, -1, 0, 13, 9, "#6a91b0", "#334e68");
    line(ctx, [[-2, -8], [9, -11]], "#496f8d", 5);
    line(ctx, [[-2, 8], [9, 11]], "#496f8d", 5);
    ellipse(ctx, 10, -11, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 10, 11, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 14, 0, 8, 7, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 17, 0, 5.6, 6.5, "#66564b");
    ellipse(ctx, 7, 0, 2.2, 2.4, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 9.5, -4, 0.8, 0.9, "#29323a");
    ellipse(ctx, 9.5, 4, 0.8, 0.9, "#29323a");
    ctx.restore();
  } else {
  // Shoes and trouser legs advance out of phase, underneath a blue shirt.
  line(ctx, [[-5, -6], [-12 + walk * 4, -7]], "#485360", 6);
  line(ctx, [[-5, 6], [-12 - walk * 4, 7]], "#485360", 6);
  ellipse(ctx, -12 + walk * 4, -7, 4.5, 3, "#27313c", "#18242d");
  ellipse(ctx, -12 - walk * 4, 7, 4.5, 3, "#27313c", "#18242d");
  ellipse(ctx, -1, 0, 10.5, 12, "#6a91b0", "#334e68");
  line(ctx, [[-7, -7], [-7, 7]], "#85a5be", 1.3);

  if (distracted) {
    line(ctx, [[1, -10], [10, -9], [16, 3]], "#496f8d", 5);
    line(ctx, [[1, 10], [8, 14], [16, 11]], "#496f8d", 5);
    ellipse(ctx, 16, 11, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 16, 3, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  } else if (pondering) {
    // A hand held to his chin and a still stance distinguish pondering from
    // locomotion; the other hand keeps hold of the same actual item.
    line(ctx, [[1, -10], [12, -13], [15, -4]], "#496f8d", 5);
    ellipse(ctx, 15, -4, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    line(ctx, [[1, 10], [11, 12], [17, 4]], "#496f8d", 5);
    ellipse(ctx, 17, 4, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  } else if (carried) {
    line(ctx, [[1, -10], [12, -10], [18, -4]], "#496f8d", 5);
    line(ctx, [[1, 10], [12, 10], [18, 4]], "#496f8d", 5);
    ellipse(ctx, 18, -4, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 18, 4, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  } else {
    const lift = reacting ? 8 : 0;
    line(ctx, [[1, -10], [4 + walk * 3 + lift, -15]], "#496f8d", 5);
    line(ctx, [[1, 10], [4 - walk * 3 + lift, 15]], "#496f8d", 5);
    ellipse(ctx, 4 + walk * 3 + lift, -15, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
    ellipse(ctx, 4 - walk * 3 + lift, 15, 3, 3, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  }

  // A rounded human head, close hair cap and small forward nose distinguish
  // James from Broichan without suggesting a finished likeness.
  ellipse(ctx, 7, 0, 7.8, 7, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  ellipse(ctx, 4, 0, 5.6, 6.5, "#66564b");
  ellipse(ctx, 14, 0, 2.2, 2.4, JAMES_SKIN, JAMES_SKIN_OUTLINE);
  ellipse(ctx, 11.5, -4, reacting ? 1.2 : 0.8, 0.9, "#29323a");
  ellipse(ctx, 11.5, 4, reacting ? 1.2 : 0.8, 0.9, "#29323a");
  if (carried && drawItem) {
    ctx.save();
    ctx.translate(20, 0);
    drawItem(carried, ctx);
    ctx.restore();
  }
  ctx.restore();
  }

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
  const label = `JAMES · ${LABELS[james.mode] ?? "HELPING"}`;
  ctx.font = "800 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(label).width + 12;
  ctx.fillStyle = distracted ? "#754626" : reacting ? "#725621" : "#273c50";
  ctx.beginPath();
  ctx.roundRect(james.x - width / 2, james.y + 26, width, 17, 4);
  ctx.fill();
  ctx.fillStyle = distracted ? "#ffe4b0" : "#f6f9fa";
  ctx.fillText(label, james.x, james.y + 34.5);
  speechBubble(ctx, james.speechRemaining > 0 ? james.speech : "", james.x, james.y - 32, reacting);
  ctx.restore();
}

export function drawJamesDistraction(ctx, { config, james, time = 0 }) {
  const point = config?.distractionPoint;
  if (!point || !james) return;
  const active = james.mode === "distracted";
  const cushion = { x: point.x + 40, y: point.y + 4 };
  const hoover = { x: point.x - 13, y: point.y + 26 };
  const nozzle = { x: point.x + 24, y: point.y + 9 };
  const tug = active ? (Math.sin(time * 19) + 1) * 2 : 0;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.5;
  // This clean cushion is a noncollectible encounter prop; only its tassel
  // twitches under suction. It never disappears or produces tidy progress.
  ellipse(ctx, cushion.x, cushion.y + 3, 16, 11, "rgba(26,34,44,0.18)");
  ctx.fillStyle = "#c9bccb";
  ctx.strokeStyle = "#796a7e";
  ctx.beginPath();
  ctx.roundRect(cushion.x - 14, cushion.y - 10, 28, 20, 5);
  ctx.fill();
  ctx.stroke();
  line(ctx, [[cushion.x - 9, cushion.y - 6], [cushion.x + 9, cushion.y - 6]], "#ede4ed", 1.5);
  const tasselX = cushion.x - 15 - tug;
  line(ctx, [[cushion.x - 12, cushion.y + 5], [tasselX, cushion.y + 7]], "#795d82", 2);
  for (let thread = 0; thread < 3; thread += 1) {
    line(ctx, [[tasselX, cushion.y + 7], [tasselX - 4, cushion.y + 5 + thread * 2]], "#795d82", 1.3);
  }

  // Parked canister hoover. Its hose and head visibly connect to the tassel.
  ellipse(ctx, hoover.x, hoover.y + 4, 11, 13, "rgba(26,34,44,0.2)");
  ctx.fillStyle = active ? "#b17b49" : "#78828a";
  ctx.strokeStyle = "#35434f";
  ctx.beginPath();
  ctx.roundRect(hoover.x - 8, hoover.y - 11, 16, 22, 5);
  ctx.fill();
  ctx.stroke();
  line(ctx, [[hoover.x - 3, hoover.y - 4], [hoover.x + 3, hoover.y - 4]], "#d7e0e5", 3);
  line(ctx, [[hoover.x - 9, hoover.y + 4], [hoover.x - 9, hoover.y + 8]], "#253640", 4);
  line(ctx, [[hoover.x + 9, hoover.y + 4], [hoover.x + 9, hoover.y + 8]], "#253640", 4);
  const hand = active ? hooverHand(james) : { x: point.x + 7, y: point.y + 20 };
  ctx.beginPath();
  ctx.moveTo(hoover.x, hoover.y - 9);
  ctx.bezierCurveTo(hoover.x - 13, hoover.y - 33, hand.x - 8, hand.y - 9, hand.x, hand.y);
  ctx.strokeStyle = "#394953";
  ctx.lineWidth = 4;
  ctx.stroke();
  line(ctx, [[hand.x, hand.y], [nozzle.x, nozzle.y]], "#657681", 3);
  line(ctx, [[nozzle.x, nozzle.y - 4], [nozzle.x, nozzle.y + 4]], "#2c404a", 5);
  if (active) {
    ctx.strokeStyle = "#f9d78c";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < 3; index += 1) {
      const offset = (time * 18 + index * 4) % 12;
      line(ctx, [[nozzle.x + offset + 4, nozzle.y - 6 + index * 5], [nozzle.x + offset, nozzle.y - 6 + index * 5]], "#f9d78c", 1.5);
    }
  }
  ctx.font = "800 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = active ? "HOOVERING THE TASSEL!" : "CLEAN CUSHION";
  const width = ctx.measureText(label).width + 10;
  const labelX = point.x + 21;
  ctx.fillStyle = active ? "#754626" : "#4f4859";
  ctx.beginPath();
  ctx.roundRect(labelX - width / 2, point.y + 48, width, 15, 3);
  ctx.fill();
  ctx.fillStyle = "#fff4df";
  ctx.fillText(label, labelX, point.y + 55.5);
  ctx.restore();
}
