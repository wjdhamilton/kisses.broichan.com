import { STILTON_FLIGHT as course, stiltonTubeAt } from './stilton-challenge.js?v=3-single-wedge';

const TAU = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const ink = '#321e31';
const cream = '#fff0cb';
const acidLevel = 0.735;
const landingX = 0.45;

function wash(ctx, y, height, stops) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
}

function oval(ctx, x, y, rx, ry, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function plate(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawWedge(ctx, x, y, r, angle, hurt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(r, r);
  ctx.lineJoin = 'round';
  // The pointed heel, rind and branching mould stay recognisable as it turns.
  ctx.beginPath();
  ctx.moveTo(-1.13, -0.60); ctx.quadraticCurveTo(-0.96, -1.03, -0.58, -1.02);
  ctx.lineTo(1.20, -0.02); ctx.lineTo(1.12, 0.43); ctx.lineTo(-0.91, 0.91);
  ctx.quadraticCurveTo(-1.14, 0.55, -1.13, -0.60); ctx.closePath();
  ctx.fillStyle = hurt ? '#ffc38a' : '#ffdf87'; ctx.fill();
  ctx.lineWidth = 0.16; ctx.strokeStyle = '#3b2733'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1.09, -0.59); ctx.lineTo(-0.59, -0.96);
  ctx.lineTo(1.12, -0.02); ctx.lineTo(-0.85, 0.18); ctx.closePath();
  ctx.fillStyle = '#fff3be'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-1.09, -0.59); ctx.lineTo(-0.85, 0.18);
  ctx.lineTo(-0.91, 0.84); ctx.quadraticCurveTo(-1.24, 0.58, -1.09, -0.59);
  ctx.fillStyle = '#b88251'; ctx.fill();
  ctx.strokeStyle = '#427c79'; ctx.lineWidth = 0.12;
  ctx.beginPath(); ctx.moveTo(-0.69, -0.66); ctx.lineTo(-0.34, -0.29);
  ctx.lineTo(0.04, -0.37); ctx.lineTo(0.26, -0.17);
  ctx.moveTo(-0.34, -0.29); ctx.lineTo(-0.49, -0.08);
  ctx.moveTo(-0.62, 0.35); ctx.lineTo(-0.29, 0.48); ctx.lineTo(0.10, 0.26);
  ctx.moveTo(-0.29, 0.48); ctx.lineTo(-0.31, 0.69); ctx.stroke();
  oval(ctx, 0.49, 0.12, 0.13, 0.06, '#618b82', -0.25);
  ctx.restore();
}

// The gullet and stomach share an inlet, lighting and camera. The last bend
// scrolls the chamber into view before the player lets go of the wedge.
function drawCutaway(ctx, width, height, flight) {
  const span = Math.max(440, Math.min(670, width * 0.87));
  const distancePerPixel = span / width;
  const chipX = width * 0.205;
  const xAt = distance => chipX + (distance - flight.distance) / distancePerPixel;
  const scale = height / 2.75;
  const yAt = y => height / 2 + y * scale;
  const radius = course.chipRadius * scale;
  const atLeft = flight.distance - chipX * distancePerPixel;
  const exitX = xAt(course.length);
  const chamberWidth = width * 0.765;
  const aperture = stiltonTubeAt(course.length);
  const top = yAt(aperture.centre - aperture.halfWidth);
  const bottom = yAt(aperture.centre + aperture.halfWidth);
  const chamberVisible = exitX < width;
  const points = [];
  const tubeRight = Math.min(width, exitX);
  const wallAt = (x, side) => {
    const { centre, halfWidth } = stiltonTubeAt(atLeft + x * distancePerPixel);
    return yAt(centre + side * halfWidth);
  };
  for (let i = 0; i <= 90; i++) {
    const x = tubeRight * i / 90;
    points.push({ x, top: wallAt(x, -1), bottom: wallAt(x, 1) });
  }

  ctx.fillStyle = wash(ctx, 0, height, [[0, '#652f48'], [0.28, '#c16a70'], [0.58, '#ef997d'], [1, '#783c56']]);
  ctx.fillRect(0, 0, width, height);
  // Oblique muscle fibres scroll at the same speed as the lining.
  for (let d = Math.floor((atLeft - 80) / 24) * 24; xAt(d) < width + 55; d += 24) {
    const x = xAt(d), sway = 9 * Math.sin(d * 0.032);
    ctx.beginPath(); ctx.moveTo(x - 26, -3);
    ctx.bezierCurveTo(x + 68 + sway, height * 0.25, x - 41, height * 0.63, x + 14, height + 5);
    ctx.strokeStyle = '#50233a42'; ctx.lineWidth = 7 + 2 * Math.sin(d); ctx.stroke();
    ctx.strokeStyle = '#ffbf996b'; ctx.lineWidth = 1.2; ctx.stroke();
  }

  // Short fascicles pick up the light irregularly across the outer muscle.
  ctx.lineCap = 'round';
  for (let d = Math.floor((atLeft - 50) / 17) * 17; xAt(d) < width; d += 17) {
    const x = xAt(d), phase = d * 0.783;
    for (let row = 0; row < 5; row++) {
      const y = height * (row + 0.5 + 0.43 * Math.sin(phase + row * 7)) / 5;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y + 3, x + 2.8, y + 7 + 3 * Math.sin(phase));
      ctx.lineWidth = row % 2 ? 1.5 : 0.9; ctx.strokeStyle = '#ffdcad47'; ctx.stroke();
    }
  }

  ctx.beginPath();
  ctx.moveTo(0, points[0].top);
  for (const p of points) ctx.lineTo(p.x, p.top);
  if (chamberVisible) {
    const xx = f => exitX + f * chamberWidth;
    ctx.bezierCurveTo(xx(0.13), top, xx(0.24), height * 0.046, xx(0.48), height * 0.07);
    ctx.bezierCurveTo(xx(0.83), height * 0.075, xx(1.02), height * 0.23, xx(0.98), height * 0.56);
    ctx.bezierCurveTo(xx(0.96), height * 0.88, xx(0.73), height * 0.98, xx(0.45), height * 0.955);
    ctx.bezierCurveTo(xx(0.17), height * 0.94, xx(0.14), bottom, xx(0), bottom);
  }
  for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(points[i].x, points[i].bottom);
  ctx.closePath();
  // Stroke beneath the cavity fill to keep every highlight outside the
  // physical boundary the wedge will touch.
  ctx.lineJoin = 'round';
  for (const [weight, colour] of [[23, '#713949'], [16, '#ce7977'], [8, '#ffba9d']]) {
    ctx.lineWidth = weight; ctx.strokeStyle = colour; ctx.stroke();
  }
  ctx.fillStyle = wash(ctx, 0, height, [[0, '#431d36'], [0.46, '#2e1b30'], [0.78, '#50283c'], [1, '#6c3a4e']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const [weight, colour] of [[30, '#944f6521'], [12, '#d0888526']]) {
    ctx.lineWidth = weight; ctx.strokeStyle = colour; ctx.stroke();
  }

  // Faint folds on the far wall give the opening depth without suggesting
  // extra obstacles in the steering lane.
  for (const side of [-1, 1]) {
    for (let d = Math.floor(atLeft / 44) * 44; xAt(d) < tubeRight; d += 44) {
      const x = xAt(d), yy = wallAt(x, side), into = -side;
      ctx.beginPath(); ctx.moveTo(x - 7, yy - into * 4);
      ctx.quadraticCurveTo(x - 4, yy + into * 13, x + 12, yy + into * 19);
      ctx.quadraticCurveTo(x + 1, yy + into * 3, x + 12, yy - into * 2);
      ctx.fillStyle = '#c7787d26'; ctx.fill();
    }
  }
  if (chamberVisible) {
    drawStomachContents(ctx, exitX, chamberWidth, height, flight, radius, yAt(flight.y));
  }
  ctx.restore();

  for (const [index, gate] of course.gates.entries()) {
    const gx = xAt(gate);
    if (gx < -100 || gx > width + 100) continue;
    // Each cuff follows the same two lips that constrain the moving wedge.
    const half = course.gateRadius * 0.84 / distancePerPixel;
    for (const side of [-1, 1]) {
      const lip = wallAt(gx, side);
      const outer = side < 0 ? -9 : height + 9;
      ctx.beginPath(); ctx.moveTo(gx - half * 0.62, outer);
      ctx.quadraticCurveTo(gx - half * 0.72, lip + side * height * 0.13, gx - half, wallAt(gx - half, side));
      for (let i = -12; i <= 12; i++) {
        const x = gx + i * half / 12;
        ctx.lineTo(x, wallAt(x, side) + side * 1.2);
      }
      ctx.quadraticCurveTo(gx + half * 0.63, lip + side * height * 0.15, gx + half * 0.64, outer);
      ctx.closePath();
      const flesh = ctx.createLinearGradient(gx - half, 0, gx + half, 0);
      flesh.addColorStop(0, '#8e4659'); flesh.addColorStop(0.25, '#ce797b');
      flesh.addColorStop(0.48, '#ffc5a0'); flesh.addColorStop(0.66, '#e59085'); flesh.addColorStop(1, '#8f475a');
      ctx.fillStyle = flesh; ctx.fill(); ctx.strokeStyle = '#6c384b'; ctx.lineWidth = 1.6; ctx.stroke();
      for (let k = -3; k <= 3; k++) {
        const x = gx + k * half * 0.175, tip = wallAt(x, side);
        ctx.beginPath(); ctx.moveTo(gx + k * half * 0.115, outer);
        ctx.quadraticCurveTo(gx + k * half * 0.08, (outer + tip) * 0.5, x, tip + side * 5);
        ctx.strokeStyle = k % 2 ? '#7a41594a' : '#fff1bc6b'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    // A small label identifies each actual constriction as it approaches.
    if (gx > 36 && gx < width - 36) {
      const ty = Math.max(15, wallAt(gx, -1) - 18);
      ctx.textAlign = 'center'; ctx.font = 'bold 12px Georgia, serif';
      oval(ctx, gx, ty - 3, 12, 10, '#66374c');
      ctx.fillStyle = '#ffeac0'; ctx.fillText(['I', 'II', 'III'][index], gx, ty + 1);
    }
  }

  if (flight.stomachTime == null) {
    const y = yAt(flight.y);
    if (flight.started) {
      const flow = ctx.createLinearGradient(chipX - radius * 4, 0, chipX, 0);
      flow.addColorStop(0, '#fbd89700'); flow.addColorStop(1, '#fbd897ae');
      for (const offset of [-0.42, 0.34]) {
        ctx.beginPath(); ctx.moveTo(chipX - radius * 3.8, y - radius * flight.velocity + offset * radius);
        ctx.quadraticCurveTo(chipX - radius * 2, y + offset * radius, chipX - radius, y + offset * radius);
        ctx.strokeStyle = flow; ctx.lineWidth = 1.8; ctx.stroke();
      }
    }
    drawWedge(ctx, chipX, y, radius, -0.12 + flight.velocity * 0.19, flight.hitFlash > 0);
  }
}

function drawPants(ctx) {
  // Broad waistband, two cut-away leg openings and stitched Y-front.
  ctx.beginPath(); ctx.moveTo(-28, -17); ctx.quadraticCurveTo(0, -12, 29, -18);
  ctx.lineTo(27, -4); ctx.quadraticCurveTo(15, -2, 9, 17);
  ctx.quadraticCurveTo(0, 22, -8, 17); ctx.quadraticCurveTo(-13, 0, -26, -2); ctx.closePath();
  ctx.fillStyle = wash(ctx, -15, 34, [[0, '#d49bef'], [0.28, '#a966d5'], [0.68, '#9152ce'], [1, '#623189']]);
  ctx.fill(); ctx.strokeStyle = '#412848'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-27, -17); ctx.quadraticCurveTo(0, -12, 28, -18);
  ctx.lineTo(27, -11); ctx.quadraticCurveTo(0, -5, -27, -10); ctx.closePath();
  ctx.fillStyle = '#e3b5fa'; ctx.fill();
  for (const [x, y] of [[-19,-6], [-14,-2], [-5,-3], [7,1], [16,-6], [2,10]]) {
    oval(ctx, x, y, 1.2, 1.2, '#e7c7ed');
  }
  ctx.beginPath();
  for (let x = -23; x <= 24; x += 4) {
    const y = -13.5 - (x / 25) ** 2 * 2.5;
    ctx.moveTo(x, y); ctx.lineTo(x + 0.5, y + 2.8);
  }
  ctx.strokeStyle = '#b182c5'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-24, -2); ctx.quadraticCurveTo(-12, 1, -8, 16);
  ctx.moveTo(25, -4); ctx.quadraticCurveTo(13, 1, 9, 16);
  ctx.moveTo(-9, -7); ctx.quadraticCurveTo(-7, 3, 0, 5); ctx.lineTo(9, -7);
  ctx.moveTo(0, 5); ctx.lineTo(1, 15);
  ctx.strokeStyle = '#d5a0f0'; ctx.lineWidth = 2; ctx.stroke();
}

function drawFish(ctx) {
  ctx.strokeStyle = '#f1d9ae'; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(0, 6, 17, -1);
  for (let i = -12; i <= 7; i += 6) {
    ctx.moveTo(i - 2, -4); ctx.lineTo(i + 2, 2); ctx.lineTo(i, 7);
  }
  ctx.stroke();
  ctx.fillStyle = '#eed5ae';
  ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-25, -6); ctx.lineTo(-23, 8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(11, -2); ctx.quadraticCurveTo(15, -13, 23, -4);
  ctx.lineTo(25, 0); ctx.quadraticCurveTo(16, 7, 12, 3); ctx.closePath(); ctx.fill();
  oval(ctx, 18, -3, 1.8, 1.8, ink);
}

function drawAppleCore(ctx) {
  ctx.beginPath(); ctx.moveTo(-9, -12); ctx.quadraticCurveTo(-1, -8, 10, -12);
  ctx.quadraticCurveTo(0, 0, 9, 10); ctx.quadraticCurveTo(0, 14, -10, 10);
  ctx.quadraticCurveTo(0, 1, -9, -12); ctx.fillStyle = '#f6d392'; ctx.fill();
  oval(ctx, 0, -12, 12, 4, '#e16d62'); oval(ctx, 0, 10, 11, 3.5, '#cf6656');
  oval(ctx, 1, 0, 1.8, 3.6, '#80472e', 0.4);
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(-1, -18, 6, -20);
  ctx.strokeStyle = '#c69d69'; ctx.lineWidth = 2.5; ctx.stroke();
}

function drawStomachContents(ctx, start, width, height, flight, radius, exitY) {
  const elapsed = flight.stomachTime;
  const boil = Math.max(0, (elapsed ?? 0) - course.fallSeconds);
  const boiling = elapsed != null && elapsed >= course.fallSeconds;
  const liquid = height * acidLevel;
  ctx.save();
  ctx.translate(start, 0);

  // Interior rugae curve around the pouch, vanishing into the darker lumen.
  for (let i = 0; i < 7; i++) {
    const x = width * (0.15 + i * 0.128), y = height * (0.075 + (i - 2) ** 2 * 0.008);
    const depth = height * (0.22 + 0.06 * Math.sin(i * 2.35));
    const furrow = wash(ctx, y, depth, [[0, '#c8777460'], [0.62, '#a4586a37'], [1, '#80445b04']]);
    ctx.beginPath(); ctx.moveTo(x, y - height * 0.09);
    ctx.bezierCurveTo(x - width * 0.08, y + depth * 0.5, x + width * 0.08, y + depth * 0.7, x + width * 0.025, y + depth);
    ctx.bezierCurveTo(x + width * 0.13, y + depth * 0.66, x + width * 0.03, y + depth * 0.48, x + width * 0.06, y - height * 0.07);
    ctx.fillStyle = furrow; ctx.fill();
  }
  const surface = x => liquid + height * (0.004 * Math.sin(x / width * 22)
    + Math.min(1, boil * 4) * 0.012 * Math.sin(x / width * 35 - boil * 10));
  ctx.beginPath(); ctx.moveTo(0, surface(0));
  for (let i = 1; i <= 96; i++) ctx.lineTo(width * i / 96, surface(width * i / 96));
  ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.closePath();
  ctx.fillStyle = wash(ctx, liquid - 3, height - liquid,
    [[0, '#d3df77'], [0.09, '#9fca72'], [0.4, '#55a67e'], [1, '#216478']]); ctx.fill();
  ctx.strokeStyle = '#dfec9d'; ctx.lineWidth = 2.5; ctx.stroke();

  const itemScale = Math.min(height / 224, width / 270);
  const objects = [
    { at: 0.26, angle: 0.18, size: 0.83, draw: drawAppleCore },
    { at: 0.69, angle: -0.21, size: 1.13, draw: drawPants },
    { at: 0.88, angle: -0.37, size: 0.82, draw: drawFish },
  ];
  for (const item of objects) {
    const x = item.at * width;
    const rock = Math.sin(boil * 7 + item.at * 11) * Math.min(1, boil * 4);
    const y = surface(x) - itemScale * 1.5 + rock * 3;
    oval(ctx, x, y + 7 * itemScale, 16 * itemScale * item.size, 3 * itemScale, '#38777466');
    ctx.save(); ctx.translate(x, y); ctx.rotate(item.angle + rock * 0.14);
    ctx.scale(itemScale * item.size, itemScale * item.size); item.draw(ctx); ctx.restore();
    // A glint crossing the underside places each object partly in the pool.
    ctx.beginPath(); ctx.ellipse(x, y + 7 * itemScale, 19 * itemScale * item.size, 2.4 * itemScale, -0.04, 0.08, 2.7);
    ctx.strokeStyle = '#d0dfabaf'; ctx.lineWidth = itemScale; ctx.stroke();
  }

  if (boiling) {
    ctx.save(); ctx.lineWidth = 1.5;
    const strength = Math.min(1, boil * 2.8);
    for (let i = 0; i < 27; i++) {
      const t = (boil * (0.57 + (i % 5) * 0.09) + i * 0.38197) % 1;
      const x = width * (0.17 + 0.78 * ((i * 0.61803) % 1));
      const r = (2 + 5 * (0.5 + 0.5 * Math.sin(i * 2.7))) * itemScale * strength;
      const y = surface(x) + (1 - t) * height * 0.24;
      oval(ctx, x, y, r, r, '#e7f3a08f'); oval(ctx, x - r * 0.25, y - r * 0.3, r * 0.26, r * 0.26, '#f6ffc5');
      if (t > 0.73) {
        const pop = (t - 0.73) / 0.27;
        ctx.beginPath(); ctx.ellipse(x, surface(x), r * (1 + pop), Math.max(0.01, r * Math.sin(pop * Math.PI)), 0, Math.PI, TAU);
        ctx.strokeStyle = '#edf5a6'; ctx.stroke();
      }
    }
    // Vapour swells from the boiling surface, uncurls, and disappears.
    for (let i = 0; i < 5; i++) {
      const rise = (boil * 0.7 + i * 0.38) % 1;
      const x = width * (0.28 + i * 0.13), y = surface(x) - height * rise * 0.13;
      ctx.save(); ctx.globalAlpha = strength * Math.sin(Math.PI * rise) * 0.53;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 12 * itemScale, y - 6 * itemScale, x - 12 * itemScale,
        y - 12 * itemScale, x + 3 * itemScale, y - 22 * itemScale);
      ctx.lineWidth = 2 * itemScale; ctx.strokeStyle = '#dce8af'; ctx.stroke(); ctx.restore();
    }
    // A single crown of droplets marks the actual contact, before the simmer.
    const splash = clamp(boil / 0.65);
    if (splash < 1) {
      for (let i = -4; i <= 4; i++) {
        const x = width * landingX + i * splash * 10 * itemScale;
        const y = liquid - height * (0.16 - 0.014 * Math.abs(i)) * Math.sin(Math.PI * splash);
        oval(ctx, x, y, 2.6 * itemScale * (1 - splash), 4.5 * itemScale * (1 - splash), '#ecf6a0', i * 0.16);
      }
    }
    ctx.restore();
  }

  if (elapsed != null) {
    const t = clamp(elapsed / course.fallSeconds);
    const x = width * landingX * (1 - (1 - t) ** 1.45);
    // At impact the rotated wedge's lower tip is 1.2 radii below its
    // centre. Match it to the same quiet surface that begins the splash.
    const impactY = liquid + height * 0.004 * Math.sin(landingX * 22) - radius * 1.2;
    const y = exitY + (impactY - exitY) * t * t;
    const sink = Math.min(1, boil * 2.4);
    ctx.save();
    // Only the part above the surface is visible after impact.
    if (boiling) { ctx.beginPath(); ctx.rect(-width, 0, width * 2, surface(x)); ctx.clip(); }
    drawWedge(ctx, x, y + sink * radius * 1.76, radius, -0.12 + t * 1.35 + sink * 0.24, false);
    ctx.restore();
  }
  ctx.restore();
}

export function drawStiltonFlight(ctx, { width, height, flight, controller = false }) {
  if (!flight || width < 120 || height < 166) return;
  const w = Math.min(1030, width - 20);
  const h = Math.min(570, height - (height < 260 ? 60 : 100), w * 0.9 + 122);
  const left = (width - w) / 2, top = (height - h) / 2;
  const inset = w < 440 ? 10 : 18, fieldW = w - inset * 2;
  const header = h < 260 ? 41 : 64, footer = h < 260 ? 43 : 59;
  const fieldH = h - header - footer;
  const inStomach = flight.stomachTime != null;
  const boiling = inStomach && flight.stomachTime >= course.fallSeconds;
  const passed = flight.gatesPassed;
  ctx.save();
  ctx.fillStyle = wash(ctx, 0, height, [[0, '#1e1b29'], [0.5, '#352435'], [1, '#1a1927']]);
  ctx.fillRect(0, 0, width, height);
  ctx.translate(left, top);
  plate(ctx, 0, 0, w, h, 15, '#27202d');
  ctx.strokeStyle = flight.hitFlash > 0 ? '#ff936d' : '#8d646e'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#dfb3ac'; ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('STINKY STILTON', inset, header * 0.32, w * 0.45);
  ctx.font = 'bold ' + (h < 260 || w < 400 ? 21 : 28) + 'px Georgia, serif';
  ctx.fillStyle = cream;
  ctx.fillText(inStomach ? 'Broichan’s stomach' : 'Down the gullet', inset, header * 0.81, fieldW * 0.64);
  ctx.textAlign = 'right'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#e9c9b8';
  ctx.fillText('Sphincters ' + passed + ' / ' + course.gates.length, w - inset, header * 0.46, fieldW * 0.38);
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = flight.hitFlash > 0 ? '#ffac91' : '#cfabb3';
  if (!inStomach) ctx.fillText('Wall hits ' + flight.wallHits + ' / ' + course.hitLimit, w - inset, header * 0.79, fieldW * 0.36);

  ctx.save(); ctx.translate(inset, header);
  ctx.beginPath(); ctx.roundRect(0, 0, fieldW, fieldH, 8); ctx.clip();
  drawCutaway(ctx, fieldW, fieldH, flight);
  ctx.restore();

  const barY = header + fieldH + 7;
  ctx.fillStyle = '#59404e'; ctx.fillRect(inset, barY, fieldW, 3);
  const along = flight.distance / course.length;
  ctx.fillStyle = '#e4b37e'; ctx.fillRect(inset, barY, fieldW * clamp(along), 3);
  for (const [i, gate] of course.gates.entries()) {
    const x = inset + fieldW * gate / course.length;
    oval(ctx, x, barY + 1, 3.5, 3.5, i < passed ? '#ffdb97' : '#8f6a78');
  }
  const prompt = boiling ? 'That did it. The acid is boiling!'
    : inStomach ? 'Whose purple pants are those?'
    : !flight.started ? (controller ? 'Press ✕' : 'Press Space') + (passed ? ' to try again.' : ' to swallow the wedge.')
    : flight.hitFlash > 0 ? 'Wall hit! Steer back into the opening.'
    : passed === 3 ? 'Straight on. There’s his stomach!'
    : passed && flight.distance - course.gates[passed - 1] < course.gateRadius + 160 ? 'Sphincter cleared!'
    : 'Guide the wedge through the opening.';
  ctx.textAlign = 'left'; ctx.fillStyle = cream; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(prompt, inset, barY + (h < 260 ? 16 : 24), fieldW);
  if (!inStomach) {
    ctx.fillStyle = '#d0b4be'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(controller ? 'Steer up or down with the left stick or D-pad' : 'W / ↑  Steer up     S / ↓  Steer down',
      inset, barY + (h < 260 ? 31 : 42), fieldW);
  }
  ctx.restore();
}
