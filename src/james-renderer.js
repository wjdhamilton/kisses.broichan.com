// Master is deliberately a simple overhead greybox human. These drawings never
// move props, change ownership or award progress; the encounter owns all state.
const TAU = Math.PI * 2;
export const JAMES_PALETTE = Object.freeze({
  skin: "#f4d2ba",
  skinOutline: "#b98569",
  label: "#273c50",
  labelText: "#f6f9fa",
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

function facingAngle(james) {
  return Math.atan2(james.facing?.y ?? 0, james.facing?.x ?? 1);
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
  restoring: "RIGHTING FURNITURE",
  pondering: "PONDERING…",
  storing: "PUTTING AWAY",
  "after-store": "ITEM AWAY",
  distracted: "ON HIS PHONE",
  idle: "HELPED!",
  'to-bedroom-wing': 'HOUSEHOLD JOBS',
  'watching-bedroom-wing': 'HOUSEHOLD JOBS',
  'household-roaming': 'HOUSEHOLD JOBS',
  'household-task': 'HOUSEHOLD JOBS',
  'hearing-girl-call': 'HEARD THE CALL',
  'answering-girl-call': 'ANSWERING THE CALL',
  'checking-girl-report': 'WHERE WAS HE?',
  'intervening-bedroom-wing': 'OUT OF THE BEDROOMS!',
};

export function drawJames(ctx, { james, items = [], time = 0, drawItem, carryingPot = false, trip = 0 }) {
  if (!james) return;
  const reacting = james.reactionRemaining > 0;
  const pondering = james.mode === "pondering";
  const distracted = james.mode === "distracted";
  const restoring = james.mode === "restoring" || james.opening?.phase === 'righting-sofa';
  const carried = items.find((item) => item.id === james.carryingId);
  const walk = james.moving ? Math.sin((james.travelledDistance ?? 0) / 6) : 0;
  const angle = facingAngle(james);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const seated = james.onSofaPhone && (james.lyingAmount ?? 0) > 0.45;
  const lying = (james.lyingAmount ?? 0) > 0.45 && !james.onSofaPhone;
  ellipse(ctx, james.x, james.y + 4, lying ? 26 : seated ? 16 : 19,
    lying ? 10 : seated ? 12 : 14, "rgba(26,34,44,0.22)");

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
    skinEllipse(ctx, 10, -11, 3, 3);
    skinEllipse(ctx, 10, 11, 3, 3);
    skinEllipse(ctx, 14, 0, 8, 7);
    ellipse(ctx, 17, 0, 5.6, 6.5, "#66564b");
    skinEllipse(ctx, 7, 0, 2.2, 2.4);
    ellipse(ctx, 9.5, -4, 0.8, 0.9, "#29323a");
    ellipse(ctx, 9.5, 4, 0.8, 0.9, "#29323a");
    ctx.restore();
  } else if (seated) {
    // A compact seated silhouette sits visibly on top of the sofa, with the
    // phone appearing only once he has finished climbing onto it.
    line(ctx, [[-5, -6], [-9, -11], [-2, -15]], "#485360", 6);
    line(ctx, [[-5, 6], [-9, 11], [-2, 15]], "#485360", 6);
    ellipse(ctx, -2, -15, 4.5, 3, "#27313c", "#18242d");
    ellipse(ctx, -2, 15, 4.5, 3, "#27313c", "#18242d");
    ellipse(ctx, -1, 0, 10.5, 11, "#6a91b0", "#334e68");
    line(ctx, [[1, -9], [10, -10], [15, -4]], "#496f8d", 5);
    line(ctx, [[1, 9], [10, 10], [15, 4]], "#496f8d", 5);
    skinEllipse(ctx, 15, -4, 3, 3);
    skinEllipse(ctx, 15, 4, 3, 3);
    skinEllipse(ctx, 7, 0, 7.8, 7);
    ellipse(ctx, 4, 0, 5.6, 6.5, "#66564b");
    skinEllipse(ctx, 14, 0, 2.2, 2.4);
    if (distracted) {
      ctx.fillStyle = "#17232d";
      ctx.strokeStyle = "#0d151b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(12, -6, 11, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#78c7e8";
      ctx.fillRect(15, -4, 5, 8);
    }
    ctx.restore();
  } else {
  // Shoes and trouser legs advance out of phase, underneath a blue shirt.
  const footSpread = (restoring ? 11 : 7) + trip * 5;
  const leadFoot = -12 + walk * 4 + trip * 18;
  const rearFoot = -12 - walk * 4 - trip * 11;
  line(ctx, [[-5, -6], [leadFoot, -footSpread]], "#485360", 6);
  line(ctx, [[-5, 6], [rearFoot, footSpread]], "#485360", 6);
  ellipse(ctx, leadFoot, -footSpread, 4.5, 3, "#27313c", "#18242d");
  ellipse(ctx, rearFoot, footSpread, 4.5, 3, "#27313c", "#18242d");
  ctx.translate(7 * trip, 0);
  ctx.rotate(-0.22 * trip);
  ellipse(ctx, -1, 0, 10.5, 12, "#6a91b0", "#334e68");
  line(ctx, [[-7, -7], [-7, 7]], "#85a5be", 1.3);

  if (distracted) {
    line(ctx, [[1, -10], [9, -12], [17, -5]], "#496f8d", 5);
    line(ctx, [[1, 10], [9, 12], [17, 5]], "#496f8d", 5);
    ctx.fillStyle = "#17232d";
    ctx.strokeStyle = "#0d151b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(13, -6, 11, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#78c7e8";
    ctx.beginPath();
    ctx.roundRect(15, -4.5, 7, 8, 1);
    ctx.fill();
    skinEllipse(ctx, 17, -5, 3, 3);
    skinEllipse(ctx, 17, 5, 3, 3);
  } else if (james.mode === 'intervening-bedroom-wing') {
    // An open hand makes the intervention visible alongside his actual walk
    // and boundary line, without adding a separate guard or patrol graphic.
    line(ctx, [[1, -10], [13, -13], [23, -10]], "#496f8d", 5);
    line(ctx, [[1, 10], [4 - walk * 3, 15]], "#496f8d", 5);
    skinEllipse(ctx, 23, -10, 4, 5);
    skinEllipse(ctx, 4 - walk * 3, 15, 3, 3);
  } else if (james.mode === 'household-task') {
    const reach = Math.sin(time * 5) * 3;
    line(ctx, [[1, -10], [12, -12], [21 + reach, -8]], '#496f8d', 5);
    line(ctx, [[1, 10], [12, 12], [21 - reach, 8]], '#496f8d', 5);
    skinEllipse(ctx, 21 + reach, -8, 3, 3);
    skinEllipse(ctx, 21 - reach, 8, 3, 3);
  } else if (restoring) {
    // Two forward hands and planted feet read as effort at the game's
    // overhead scale; the world still owns the actual furniture movement.
    const brace = Math.sin(time * 8) * 1.5;
    line(ctx, [[1, -10], [12 + brace, -13], [23 + brace, -10]], "#496f8d", 5);
    line(ctx, [[1, 10], [12 + brace, 13], [23 + brace, 10]], "#496f8d", 5);
    skinEllipse(ctx, 23 + brace, -10, 3, 3);
    skinEllipse(ctx, 23 + brace, 10, 3, 3);
  } else if (pondering) {
    // A hand held to his chin and a still stance distinguish pondering from
    // locomotion; the other hand keeps hold of the same actual item.
    line(ctx, [[1, -10], [12, -13], [15, -4]], "#496f8d", 5);
    skinEllipse(ctx, 15, -4, 3, 3);
    line(ctx, [[1, 10], [11, 12], [17, 4]], "#496f8d", 5);
    skinEllipse(ctx, 17, 4, 3, 3);
  } else if (trip > 0 && !carryingPot) {
    line(ctx, [[1, -10], [10, -18], [18, -19]], "#496f8d", 5);
    line(ctx, [[1, 10], [10, 18], [18, 19]], "#496f8d", 5);
    skinEllipse(ctx, 18, -19, 3, 3);
    skinEllipse(ctx, 18, 19, 3, 3);
  } else if (carried || carryingPot) {
    line(ctx, [[1, -10], [12, -10], [18, -4]], "#496f8d", 5);
    line(ctx, [[1, 10], [12, 10], [18, 4]], "#496f8d", 5);
    skinEllipse(ctx, 18, -4, 3, 3);
    skinEllipse(ctx, 18, 4, 3, 3);
  } else {
    const lift = reacting ? 8 : 0;
    line(ctx, [[1, -10], [4 + walk * 3 + lift, -15]], "#496f8d", 5);
    line(ctx, [[1, 10], [4 - walk * 3 + lift, 15]], "#496f8d", 5);
    skinEllipse(ctx, 4 + walk * 3 + lift, -15, 3, 3);
    skinEllipse(ctx, 4 - walk * 3 + lift, 15, 3, 3);
  }

  // A rounded human head, close hair cap and small forward nose distinguish
  // Master from Broichan without suggesting a finished likeness.
  skinEllipse(ctx, 7, 0, 7.8, 7);
  ellipse(ctx, 4, 0, 5.6, 6.5, "#66564b");
  skinEllipse(ctx, 14, 0, 2.2, 2.4);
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
  const activity = james.opening && !james.opening.complete && james.opening.phase !== 'phone'
    ? james.opening.phase === 'righting-sofa' ? 'RIGHTING SOFA'
      : james.opening.phase === 'climbing-on-sofa' ? 'GETTING ON SOFA'
      : james.opening.phase === 'approaching-sofa' ? 'TO THE SOFA'
        : james.opening.phase === 'entering' ? 'COMING IN' : 'LOOKING AT THE MESS'
    : james.waitingToStand ? "WAITING TO GET UP" :
    james.mode === "seeking" && james.targetFurnitureId ? "TO THE FURNITURE" :
      james.mode === "after-store" && james.lastCompletedWork === "furniture" ? "FURNITURE RIGHTED" :
        james.mode === 'household-task' ? james.bedroomWatch.config.waypoints[james.bedroomWatch.waypointIndex].activity
          : LABELS[james.mode] ?? "HELPING";
  const label = james.mode === 'kitchen-delivery' ? 'MASTER' : `MASTER · ${james.mode === 'returning-to-sofa' ? 'BACK TO THE SOFA'
    : james.mode === 'climbing-onto-sofa' ? 'CLIMBING ON' : activity}`;
  ctx.font = "800 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(label).width + 12;
  ctx.fillStyle = reacting ? "#725621" : JAMES_PALETTE.label;
  ctx.beginPath();
  ctx.roundRect(james.x - width / 2, james.y + 26, width, 17, 4);
  ctx.fill();
  ctx.fillStyle = JAMES_PALETTE.labelText;
  ctx.fillText(label, james.x, james.y + 34.5);
  const rebuke = james.furnitureRebuke;
  speechBubble(ctx, james.fartReaction?.remaining > 0 ? james.fartReaction.text
    : rebuke?.remaining > 0 ? rebuke.text : james.speechRemaining > 0 ? james.speech : "",
    james.x, james.y - 32, reacting);
  ctx.restore();
}
