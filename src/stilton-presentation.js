import { drawGasTexture } from './gas-texture.js?v=1';
import { STILTON_FLIGHT, stiltonTubeAt } from './stilton-challenge.js?v=2-stilton-levels';
// Placeholder chapter artwork. The simulation owns all ages, progress and
// positions, so drawing cannot advance a challenge or its automatic fart.
const clamp = (value, maximum = 1) => Math.max(0, Math.min(maximum, Number(value) || 0));
export const STILTON_SCENT_STYLE = Object.freeze({ driftSpeed: 10, spacing: 26, waftWidth: 18,
  bendSmoothing: 18, originFade: 38, approachRange: 800, sourceRange: 340, baseOpacity: 0.30, peakOpacity: 0.62 });
export const STILTON_BLAST_STYLE = Object.freeze({ riseSpeed: 18, textSeconds: 2.2,
  textGrowSeconds: 0.45, textArc: 1.7, textFont: 48, billows: 30 });

function scentNearness(distance, range) {
  const fraction = 1 - clamp(distance / range);
  return fraction * fraction * (3 - 2 * fraction);
}

function fogEnvelope(age, duration, radius) {
  const expansion = clamp(age / Math.min(1.35, duration * 0.5));
  return {
    size: Math.max(1, radius) * (0.08 + 0.92 * (1 - (1 - expansion) ** 3)),
    fade: clamp((duration - age) / Math.min(1.5, duration * 0.55)),
    rise: age * STILTON_BLAST_STYLE.riseSpeed,
  };
}

function roundedBox(context, x, y, width, height, radius = 9) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

export function drawStiltonHamper(context, { x, y, discovered = false, active = false, time = 0 }) {
  context.save();
  context.translate(x, y);
  if (active) {
    context.strokeStyle = '#caed8a'; context.lineWidth = 2;
    context.setLineDash([5, 5]);
    context.beginPath(); context.arc(0, 0, 35 + Math.sin(time * 3) * 2, 0, Math.PI * 2); context.stroke();
    context.setLineDash([]);
  }
  context.fillStyle = 'rgba(16,25,18,0.3)';
  context.beginPath(); context.ellipse(0, 10, 28, 14, 0, 0, Math.PI * 2); context.fill();
  roundedBox(context, -24, -17, 48, 36, 6);
  context.fillStyle = '#b48c54'; context.fill(); context.strokeStyle = '#5f422b'; context.lineWidth = 2; context.stroke();
  context.save(); context.clip();
  context.strokeStyle = '#80623f'; context.lineWidth = 2;
  for (let offset = -40; offset < 65; offset += 8) {
    context.beginPath(); context.moveTo(offset, -20); context.lineTo(offset + 30, 25); context.stroke();
    context.beginPath(); context.moveTo(offset, 25); context.lineTo(offset + 30, -20); context.stroke();
  }
  context.restore();
  context.fillStyle = '#a92736'; context.fillRect(-4, -17, 8, 36);
  context.fillStyle = '#e9dbad'; context.fillRect(7, -11, 14, 12);
  context.strokeStyle = '#665a37'; context.strokeRect(7, -11, 14, 12);
  context.fillStyle = discovered ? '#91b86a' : '#e6d8a8';
  context.beginPath(); context.moveTo(-17, -7); context.lineTo(2, -13); context.lineTo(0, 5); context.closePath(); context.fill();
  if (discovered) {
    context.strokeStyle = 'rgba(124,208,94,0.7)'; context.lineWidth = 2;
    for (let index = 0; index < 3; index++) {
      const lift = (time * 12 + index * 11) % 30;
      context.beginPath(); context.moveTo(-12 + index * 10, -20 - lift);
      context.quadraticCurveTo(-3 + index * 10, -27 - lift, -11 + index * 10, -34 - lift); context.stroke();
    }
  }
  context.textAlign = 'center'; context.font = '800 10px system-ui, sans-serif';
  context.lineWidth = 3; context.strokeStyle = 'rgba(18,28,27,0.9)'; context.fillStyle = '#fff0c5';
  context.strokeText("GRANDPA'S HAMPER", 0, 36); context.fillText("GRANDPA'S HAMPER", 0, 36);
  if (active) { context.fillStyle = '#d5ffb0'; context.fillText('C · SNIFF / TRY AGAIN', 0, 49); }
  context.restore();
}

export function drawStiltonFog(context, { x, y, age = 0, duration = 3.2, radius = 190 }) {
  if (age < 0 || age >= duration || duration <= 0) return;
  const { size, fade, rise } = fogEnvelope(age, duration, radius);
  context.save();
  context.translate(x, y - rise);
  drawGasTexture(context, { size, age, fade, billows: STILTON_BLAST_STYLE.billows });
  context.restore();
}

export function drawStiltonScent(context, { route = [], time = 0, from } = {}) {
  const points = route.filter(point => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  const segments = [];
  let distance = 0;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1], to = points[index];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length > 0 && Number.isFinite(length)) {
      segments.push({ from, to, length, start: distance }); distance += length;
    }
  }
  if (!segments.length) return;
  // Keep the cached geometry and hamper-anchored phases. Only show the
  // visible extent starting at the point nearest Broichan.
  let start = 0;
  if (Number.isFinite(from?.x) && Number.isFinite(from?.y)) {
    let nearest = Infinity;
    for (const segment of segments) {
      const dx = segment.to.x - segment.from.x, dy = segment.to.y - segment.from.y;
      const along = clamp(((from.x - segment.from.x) * dx + (from.y - segment.from.y) * dy)
        / (segment.length * segment.length));
      const separation = Math.hypot(segment.from.x + along * dx - from.x,
        segment.from.y + along * dy - from.y);
      if (separation < nearest) { nearest = separation; start = segment.start + along * segment.length; }
    }
  }
  const visibleDistance = distance - start;
  if (visibleDistance <= 1e-8) return;
  const age = Number.isFinite(time) ? time : 0;
  const style = STILTON_SCENT_STYLE;
  const approach = scentNearness(visibleDistance, style.approachRange);
  // Sample by distance from the hamper, without restarting a wave at each
  // navigation waypoint. The checked route itself remains unchanged.
  const pointAt = travel => {
    travel = clamp(travel, distance);
    const segment = segments.find(item => travel < item.start + item.length) ?? segments.at(-1);
    const along = (travel - segment.start) / segment.length;
    return { x: segment.from.x + (segment.to.x - segment.from.x) * along,
      y: segment.from.y + (segment.to.y - segment.from.y) * along };
  };
  const frameAt = travel => {
    const point = pointAt(travel), before = pointAt(travel - style.bendSmoothing),
      after = pointAt(travel + style.bendSmoothing);
    const dx = after.x - before.x, dy = after.y - before.y, length = Math.hypot(dx, dy) || 1;
    return { x: (before.x + point.x * 2 + after.x) / 4,
      y: (before.y + point.y * 2 + after.y) / 4, dx: dx / length, dy: dy / length };
  };
  const origin = pointAt(start), heading = frameAt(start);
  const motion = age * style.driftSpeed;
  const first = Math.floor(-motion / style.spacing);
  const count = Math.min(256, Math.ceil(visibleDistance / style.spacing) + 2);
  context.save();
  // Spread feathered, stretched wisps across the route. Irregular spacing,
  // curls and lighter gaps keep the scent from reading as a line on the floor.
  for (let index = first; index < first + count; index++) {
    const phase = index * 2.39996;
    const remaining = index * style.spacing + motion + 7 * Math.sin(phase);
    const ahead = visibleDistance - remaining;
    if (remaining <= 0 || ahead <= 0) continue;
    const { x, y, dx, dy } = frameAt(distance - remaining);
    const drift = style.waftWidth * (0.8 * Math.sin(remaining * 0.039 - age * 0.8)
      + 0.45 * Math.sin(phase + age * 0.55));
    const centreX = x - dy * drift, centreY = y + dx * drift;
    const angle = Math.atan2(dy, dx) + 0.36 * Math.sin(phase + age * 0.45);
    const length = 44 + 13 * Math.sin(phase - age * 0.46);
    const width = 23 + 7 * Math.cos(phase * 1.3 + age * 0.7);
    const curl = 0.5 + 0.5 * Math.sin(remaining * 0.033 - age * 0.62);
    // Strengthen the whole visible trail as Broichan approaches, with the
    // most saturated blue around the source.
    const vividness = 0.65 * approach + 0.35 * scentNearness(remaining, style.sourceRange);
    const strength = style.baseOpacity + (style.peakOpacity - style.baseOpacity) * vividness;
    const opacity = strength * (0.50 + 0.50 * curl ** 2)
      * clamp(remaining / 24) * clamp(ahead / style.originFade);
    const blue = (red, green, alpha) =>
      `rgba(${Math.round(red - 68 * vividness)},${Math.round(green - 12 * vividness)},255,${alpha * opacity})`;

    // Taper a wisp near Broichan to keep its feathered edge clear of the
    // stretch of route he has passed. The distant wisps keep their shape.
    let taper = 1;
    if (ahead < length + style.originFade) {
      const clearance = (centreX - origin.x) * heading.dx + (centreY - origin.y) * heading.dy;
      const along = Math.cos(angle) * heading.dx + Math.sin(angle) * heading.dy;
      const across = Math.cos(angle) * heading.dy - Math.sin(angle) * heading.dx;
      taper = clamp(clearance / (Math.hypot(length * along, width * across) || 1));
    }
    if (!taper) continue;
    context.save(); context.translate(centreX, centreY); context.rotate(angle);
    context.scale(length * taper, width * taper);
    const waft = context.createRadialGradient(-0.16, 0.08, 0, 0, 0, 1);
    waft.addColorStop(0, blue(154, 218, 1));
    waft.addColorStop(0.43, blue(112, 197, 0.66));
    waft.addColorStop(0.77, blue(87, 173, 0.23));
    waft.addColorStop(1, blue(87, 173, 0));
    context.fillStyle = waft;
    context.beginPath(); context.arc(0, 0, 1, 0, Math.PI * 2); context.fill();
    context.restore();
  }
  context.restore();
}

export function drawStiltonSpill(context, { x, y, progress, retchProgress, mouth, controller = false }) {
  if (mouth && retchProgress < 1) {
    context.save();
    for (let index = 0; index < 5; index++) {
      const travel = retchProgress * 5 - index * 0.33;
      if (travel <= 0 || travel >= 1) continue;
      const height = Math.sin(travel * Math.PI) * (5 + index);
      context.fillStyle = index % 2 ? '#a8a64c' : '#787d3c';
      context.beginPath();
      context.arc(mouth.x + (x - mouth.x) * travel, mouth.y + (y - mouth.y) * travel - height,
        2.8 - travel, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }
  context.save();
  context.translate(x, y);

  const size = (0.55 + 0.45 * clamp(retchProgress)) * Math.sqrt(1 - clamp(progress));
  const contents = [
    [-5, 1, 12, 7, '#555027'], [7, -2, 12, 8, '#676130'],
    [0, 2, 15, 7, '#6f7034'], [-8, 1, 4, 3, '#a8a64c'],
    [5, 0, 5, 3, '#9fa348'], [9, -4, 3, 2, '#c2b95f'],
  ];
  context.scale(size, size);
  for (const [offsetX, offsetY, rx, ry, colour] of contents) {
    context.fillStyle = colour;
    context.beginPath(); context.ellipse(offsetX, offsetY, rx, ry, 0, 0, Math.PI * 2); context.fill();
  }
  context.restore();

  context.save();
  context.textAlign = 'center'; context.textBaseline = 'alphabetic';
  context.font = '800 10px system-ui, sans-serif'; context.lineWidth = 3;
  context.strokeStyle = 'rgba(35,30,18,0.95)'; context.fillStyle = '#fff0b0';
  const lickKey = controller ? '□' : 'C';
  const label = retchProgress < 1 ? 'STILTON PUDDLE' : `HOLD ${lickKey} · LICK UP`;
  context.strokeText(label, x, y - 13); context.fillText(label, x, y - 13);
  if (progress > 0) {
    context.fillStyle = '#493f21'; context.fillRect(x - 17, y + 12, 34, 4);
    context.fillStyle = '#dfcd80'; context.fillRect(x - 17, y + 12, 34 * clamp(progress), 4);
  }
  context.restore();
}

export function drawStiltonFinalCountdown(context, { width, height, remaining }) {
  const digit = Math.ceil(remaining - 1e-8);
  if (!Number.isFinite(digit) || digit < 1 || digit > 3 || remaining > 3 + 1e-8) return;
  const x = width / 2, y = height / 2;
  const size = Math.min(124, Math.min(width, height) * 0.29);
  context.save();
  context.font = `900 ${size}px system-ui, sans-serif`;
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.lineJoin = 'round'; context.lineWidth = size * 0.095;
  context.strokeStyle = '#202a22'; context.fillStyle = '#ffdc8c';
  context.strokeText(String(digit), x, y); context.fillText(String(digit), x, y);
  context.restore();
}

export function drawStiltonKaboom(context, { x, y, age = 0, duration = 3.2, radius = 190 }) {
  const style = STILTON_BLAST_STYLE;
  const seconds = Math.min(style.textSeconds, duration);
  if (age < 0 || age >= seconds || seconds <= 0) return;
  const { size, fade, rise } = fogEnvelope(age, duration, radius);
  const growth = 1 - (1 - clamp(age / style.textGrowSeconds)) ** 3;
  const font = 14 + growth * (style.textFont - 14);
  const rim = size + font * 0.6 + 6;
  const letters = [...'KABOOM!'];
  context.save();
  context.translate(x, y - rise);
  context.globalAlpha = Math.min(fade, clamp((seconds - age) / 0.45));
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = `italic 900 ${font}px system-ui, sans-serif`;
  const widths = letters.map(letter => context.measureText(letter).width);
  const length = widths.reduce((sum, width) => sum + width, 0);
  const fit = Math.min(1, rim * style.textArc / Math.max(1, length));
  const spacing = Math.max(0, (rim * style.textArc - length * fit) / (letters.length - 1));
  context.font = `italic 900 ${font * fit}px system-ui, sans-serif`;
  context.strokeStyle = '#282334'; context.lineWidth = Math.max(1.2, font * fit * 0.1);
  context.fillStyle = '#fff0a5'; context.lineJoin = 'round';
  let travel = -rim * style.textArc / 2;
  // Only glyphs cover the upper rim. The central explosion remains visible,
  // and every letter tracks the same expansion and ascent as the green fog.
  letters.forEach((letter, index) => {
    const width = widths[index] * fit;
    const angle = (travel + width / 2) / rim;
    context.save(); context.translate(Math.sin(angle) * rim, -Math.cos(angle) * rim);
    context.rotate(angle);
    context.strokeText(letter, 0, 0); context.fillText(letter, 0, 0);
    context.restore();
    travel += width + spacing;
  });
  context.restore();
}

function stomachPath(context, x, y) {
  context.beginPath(); context.moveTo(x + 25, y);
  context.lineTo(x + 36, y); context.lineTo(x + 36, y + 18);
  context.bezierCurveTo(x + 50, y + 6, x + 66, y + 20, x + 62, y + 40);
  context.bezierCurveTo(x + 60, y + 62, x + 34, y + 71, x + 18, y + 58);
  context.bezierCurveTo(x + 8, y + 50, x + 10, y + 42, x + 2, y + 44);
  context.lineTo(x, y + 34);
  context.bezierCurveTo(x + 15, y + 27, x + 19, y + 40, x + 26, y + 39);
  context.bezierCurveTo(x + 34, y + 38, x + 25, y + 22, x + 25, y);
  context.closePath();
}

function drawStiltonStomach(context, x, y, progress, time, size = 1) {
  context.save(); context.translate(x, y); context.scale(size, size);
  const sx = 0, sy = 0;
  stomachPath(context, sx, sy); context.fillStyle = '#314340'; context.fill();
  context.save(); context.clip();
  const level = sy + 66 * (1 - clamp(progress));
  const liquid = context.createLinearGradient(0, sy, 0, sy + 66);
  liquid.addColorStop(0, '#90dc70'); liquid.addColorStop(1, '#278e9b');
  context.fillStyle = liquid;
  context.beginPath(); context.moveTo(sx - 2, level);
  for (let offset = 0; offset <= 70; offset += 5) {
    context.lineTo(sx + offset, level + Math.sin(offset * 0.16 + time * 5) * 2);
  }
  context.lineTo(sx + 70, sy + 72); context.lineTo(sx - 2, sy + 72); context.closePath(); context.fill();
  context.fillStyle = 'rgba(202,255,192,0.65)';
  for (let index = 0; index < 4; index++) {
    const bubbleY = sy + 65 - (time * 16 + index * 13) % 60;
    if (bubbleY > level + 3) { context.beginPath(); context.arc(sx + 25 + index * 8, bubbleY, 2.2, 0, Math.PI * 2); context.fill(); }
  }
  context.restore();
  stomachPath(context, sx, sy); context.strokeStyle = '#c5e4ce'; context.lineWidth = 2; context.stroke();
  context.restore();
}

function drawStiltonLump(context, x, y, radius, velocity, hurt) {
  context.save();
  context.translate(x, y);
  context.rotate(Math.atan(velocity * 0.25));
  context.scale(radius, radius);
  context.beginPath();
  context.moveTo(-0.98, -0.55); context.lineTo(0.25, -0.94);
  context.lineTo(0.98, -0.36); context.lineTo(0.73, 0.73);
  context.lineTo(-0.44, 0.9); context.lineTo(-0.94, 0.36); context.closePath();
  context.fillStyle = hurt ? '#ffd4a6' : '#f5dfa4'; context.fill();
  context.strokeStyle = hurt ? '#ff976a' : '#fff0bb'; context.lineWidth = 0.16; context.stroke();
  context.beginPath();
  context.moveTo(-0.62, -0.26); context.lineTo(-0.07, 0.23); context.lineTo(-0.2, 0.62);
  context.moveTo(0.14, -0.46); context.lineTo(0.53, -0.16); context.lineTo(0.41, 0.23);
  context.strokeStyle = '#527879'; context.lineWidth = 0.18; context.stroke();
  context.restore();
}

function drawStiltonPipe(context, field, flight) {
  const behind = 135, ahead = 465;
  const leftDistance = flight.distance - behind;
  const distancePerPixel = (behind + ahead) / field.width;
  const scale = field.height / 2.75;
  const centreY = field.y + field.height / 2;
  const chipX = field.x + behind / distancePerPixel;
  const chipY = centreY + flight.y * scale;
  const hurt = flight.hitFlash > 0;
  const samples = Array.from({ length: 65 }, (_, index) => {
    const offset = field.width * index / 64;
    const { centre, halfWidth } = stiltonTubeAt(flight.lump, leftDistance + offset * distancePerPixel);
    return { x: field.x + offset, top: centreY + (centre - halfWidth) * scale,
      bottom: centreY + (centre + halfWidth) * scale };
  });

  context.save();
  roundedBox(context, field.x, field.y, field.width, field.height, 6);
  context.clip();
  const tissue = context.createLinearGradient(0, field.y, 0, field.y + field.height);
  tissue.addColorStop(0, '#49303e'); tissue.addColorStop(0.5, '#9c5866');
  tissue.addColorStop(1, '#49303e');
  context.fillStyle = tissue; context.fillRect(field.x, field.y, field.width, field.height);

  // The folds scroll with the sampled world coordinate of the tunnel walls.
  context.strokeStyle = '#ca818a3a'; context.lineWidth = 1;
  for (let distance = Math.ceil(leftDistance / 32) * 32; distance < flight.distance + ahead; distance += 32) {
    const foldX = field.x + (distance - leftDistance) / distancePerPixel;
    context.beginPath(); context.moveTo(foldX, field.y);
    context.quadraticCurveTo(foldX + 20, centreY, foldX - 6, field.y + field.height); context.stroke();
  }

  context.beginPath(); context.moveTo(samples[0].x, samples[0].top);
  for (const point of samples.slice(1)) context.lineTo(point.x, point.top);
  for (const point of samples.slice().reverse()) context.lineTo(point.x, point.bottom);
  context.closePath();
  context.fillStyle = '#281d29'; context.fill();
  context.strokeStyle = hurt ? '#ff936d' : '#d38c94'; context.lineWidth = hurt ? 3 : 2; context.stroke();
  context.save(); context.clip();

  const exitX = field.x + (STILTON_FLIGHT.length - leftDistance) / distancePerPixel;
  if (exitX < field.x + field.width) {
    const exitGlow = context.createLinearGradient(exitX - 24, 0, exitX + 32, 0);
    exitGlow.addColorStop(0, '#7cbb8100'); exitGlow.addColorStop(0.44, '#aadd94a0');
    exitGlow.addColorStop(1, '#aadd9420');
    context.fillStyle = exitGlow; context.fillRect(exitX - 24, field.y, 56, field.height);
    context.strokeStyle = '#d1f2ae'; context.lineWidth = 2;
    context.beginPath(); context.moveTo(exitX, field.y); context.lineTo(exitX, field.y + field.height); context.stroke();
  }
  context.restore();

  if (flight.started) {
    const radius = STILTON_FLIGHT.chipRadius * scale;
    const wake = context.createLinearGradient(chipX - radius * 4, 0, chipX, 0);
    wake.addColorStop(0, '#ddc78000'); wake.addColorStop(1, '#ddc7809c');
    context.strokeStyle = wake; context.lineWidth = 2;
    context.beginPath(); context.moveTo(chipX - radius * 4, chipY - flight.velocity * radius);
    context.lineTo(chipX, chipY); context.stroke();
  }
  drawStiltonLump(context, chipX, chipY, STILTON_FLIGHT.chipRadius * scale, flight.velocity, hurt);
  context.restore();
}

export function drawStiltonFlight(context, { width, height, progress = 0, time = 0, flight, controller = false }) {
  if (!flight || width < 80 || height < 208) return;
  const boxWidth = Math.min(780, width - 20), boxHeight = Math.min(430, height - 80);
  const x = (width - boxWidth) / 2, y = Math.max(51, (height - boxHeight) / 2);
  const field = { x: x + 12, y: y + 61, width: boxWidth - 24, height: boxHeight - 115 };
  const hurt = flight.hitFlash > 0;
  context.save();
  context.fillStyle = 'rgba(14,13,20,0.62)'; context.fillRect(0, 0, width, height);
  roundedBox(context, x, y, boxWidth, boxHeight);
  context.fillStyle = '#1f1b27'; context.fill();
  context.strokeStyle = hurt ? '#ff936d' : '#ad888e'; context.lineWidth = 1.5; context.stroke();
  drawStiltonPipe(context, field, flight);

  context.textBaseline = 'alphabetic'; context.textAlign = 'left';
  context.fillStyle = '#f6e7c8'; context.font = '800 18px system-ui, sans-serif';
  context.fillText('Stinky Stilton', x + 14, y + 25, boxWidth - 72);
  context.fillStyle = '#dcbdc0'; context.font = '700 12px system-ui, sans-serif';
  context.fillText(`Level ${flight.lump + 1} / ${STILTON_FLIGHT.lumps}`, x + 14, y + 45, boxWidth * 0.36);
  context.textAlign = 'right'; context.fillStyle = hurt ? '#ffab87' : '#f1c3bd';
  context.fillText(`Wall hits ${flight.wallHits} / ${STILTON_FLIGHT.hitLimit}`, x + boxWidth - 58, y + 45, boxWidth * 0.47);
  drawStiltonStomach(context, x + boxWidth - 48, y + 8, progress, time, 0.53);

  const barY = field.y + field.height + 8;
  context.fillStyle = '#402f3d'; context.fillRect(field.x, barY, field.width, 3);
  context.fillStyle = '#abd296'; context.fillRect(field.x, barY, field.width * clamp(flight.distance / STILTON_FLIGHT.length), 3);
  context.textAlign = 'left'; context.font = '700 12px system-ui, sans-serif';
  context.fillStyle = hurt ? '#ffd0a7' : '#f3e5d9';
  const launch = controller ? 'Press ✕ to start the level.' : 'Press Space to start the level.';
  const prompt = !flight.started ? launch
    : hurt ? 'Wall hit. Steer back toward the middle.' : 'Guide the Stilton to the stomach.';
  context.fillText(prompt, field.x, barY + 20, field.width);
  context.fillStyle = '#c6b5c2'; context.font = '600 11px system-ui, sans-serif';
  context.fillText(controller ? 'Left stick or D-pad ↑ / ↓ · Steer' : 'W / ↑   Steer up     S / ↓   Steer down', field.x, barY + 36, field.width);
  context.restore();
}

export function drawStiltonMeter(context, { width, height, progress = 0,
  remaining = null, message = '', controls = '', time = 0, visible = true }) {
  if (!visible) return;
  const boxWidth = Math.min(280, width - 20), boxHeight = 144;
  const x = width - boxWidth - 10, y = Math.max(10, Math.min(58, height - boxHeight - 10));
  context.save();
  roundedBox(context, x, y, boxWidth, boxHeight);
  context.fillStyle = 'rgba(16,33,31,0.94)'; context.fill();
  context.strokeStyle = '#739d7f'; context.lineWidth = 1.5; context.stroke();
  drawStiltonStomach(context, x + 10, y + 31, progress, time);
  context.textBaseline = 'alphabetic'; context.textAlign = 'left';
  context.fillStyle = '#e4f1d0'; context.font = '800 13px system-ui, sans-serif';
  context.fillText('STINKY STILTON', x + 12, y + 20, boxWidth - 24);
  const tx = x + 85, tw = boxWidth - 97;
  if (remaining !== null && Number.isFinite(remaining)) {
    // Keep the deadline readable while running back, without hiding the full
    // stomach or implying that zero has arrived before the simulation expires.
    context.textAlign = 'center';
    context.fillStyle = remaining <= 5 ? '#ffd38c' : '#f2ffd9';
    context.font = '800 11px system-ui, sans-serif';
    context.fillText('Farting in…', tx + tw / 2, y + 37, tw);
    context.font = '900 52px system-ui, sans-serif';
    context.fillText(String(Math.ceil(Math.max(0, remaining))), tx + tw / 2, y + 85, tw);
    context.font = '800 10px system-ui, sans-serif';
    context.fillText('SECONDS', tx + tw / 2, y + 99, tw);
    context.textAlign = 'left';
  } else {
    context.fillStyle = '#b9ebd6'; context.font = '700 12px system-ui, sans-serif';
    context.fillText(`Stomach ${Math.round(clamp(progress) * 100)}%`, tx, y + 43, tw);
  }
  context.fillStyle = '#e9eddf'; context.font = '700 11px system-ui, sans-serif';
  context.fillText(message || 'Get back to the Reading Room!',
    x + 12, y + 112, boxWidth - 24);
  context.fillStyle = '#b8d8c9'; context.font = '600 10px system-ui, sans-serif';
  context.fillText(controls, x + 12, y + 131, boxWidth - 24);
  context.restore();
}
