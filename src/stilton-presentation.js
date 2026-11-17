// Placeholder chapter artwork. The simulation owns all ages, progress and
// positions, so drawing cannot advance a challenge or its automatic fart.
const clamp = (value, maximum = 1) => Math.max(0, Math.min(maximum, Number(value) || 0));
export const STILTON_SCENT_STYLE = Object.freeze({ speed: 32, spacing: 68, waftWidth: 12, puffRadius: 20 });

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
  const expansion = clamp(age / Math.min(1.35, duration * 0.5));
  const size = Math.max(1, radius) * (0.08 + 0.92 * (1 - (1 - expansion) ** 3));
  const fade = clamp((duration - age) / Math.min(1.5, duration * 0.55));
  context.save();
  context.translate(x, y);
  const fog = context.createRadialGradient(0, 0, 0, 0, 0, size);
  fog.addColorStop(0, `rgba(107,190,36,${0.48 * fade})`);
  fog.addColorStop(0.55, `rgba(96,180,43,${0.4 * fade})`);
  fog.addColorStop(0.86, `rgba(95,163,48,${0.24 * fade})`);
  fog.addColorStop(1, 'rgba(73,146,53,0)');
  context.fillStyle = fog;
  context.beginPath(); context.arc(0, 0, size, 0, Math.PI * 2); context.fill();
  // Round puffs keep the footprint circular, with a moving smoke-bomb edge.
  for (let index = 0; index < 12; index++) {
    const angle = index * Math.PI / 6 + age * 0.12;
    const puffSize = size * (0.2 + Math.sin(index * 2.3 + age) * 0.025);
    context.fillStyle = `rgba(130,198,64,${0.11 * fade})`;
    context.beginPath(); context.arc(Math.cos(angle) * size * 0.7, Math.sin(angle) * size * 0.7,
      puffSize, 0, Math.PI * 2); context.fill();
  }
  context.restore();
}

export function drawStiltonScent(context, { route = [], time = 0 }) {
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
  const age = Number.isFinite(time) ? time : 0;
  const style = STILTON_SCENT_STYLE;
  // Both the waves and arrow spacing are anchored to the hamper end. The
  // player end shortens while running, so it cannot be the animation origin.
  const curlAt = remaining => (Math.sin(remaining * 0.045 + age * 1.7)
    + Math.sin(remaining * 0.083 - age * 1.1) * 0.45) * style.waftWidth;
  context.save();
  context.lineCap = 'round'; context.lineJoin = 'round';
  context.beginPath(); context.moveTo(segments[0].from.x, segments[0].from.y);
  for (const { from, to, length, start } of segments) {
    const steps = Math.max(2, Math.ceil(length / 12));
    for (let step = 1; step <= steps; step++) {
      const along = step / steps;
      const curl = curlAt(distance - start - length * along) * Math.sin(along * Math.PI);
      context.lineTo(from.x + (to.x - from.x) * along - (to.y - from.y) / length * curl,
        from.y + (to.y - from.y) * along + (to.x - from.x) / length * curl);
    }
  }
  context.strokeStyle = 'rgba(67,155,255,0.12)'; context.lineWidth = 16; context.stroke();
  context.strokeStyle = 'rgba(119,210,255,0.45)'; context.lineWidth = 2; context.stroke();
  const phase = ((-age * style.speed % style.spacing) + style.spacing) % style.spacing;
  for (let remaining = phase, count = 0; remaining < distance && count < 80; remaining += style.spacing, count++) {
    const travel = distance - remaining;
    const segment = segments.find(item => travel < item.start + item.length) ?? segments.at(-1);
    const along = (travel - segment.start) / segment.length;
    context.save();
    context.translate(segment.from.x + (segment.to.x - segment.from.x) * along,
      segment.from.y + (segment.to.y - segment.from.y) * along);
    context.rotate(Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x));
    const curl = curlAt(remaining);
    const size = style.puffRadius * (1 + Math.sin(remaining * 0.06 + age * 1.2) * 0.2);
    const waft = context.createRadialGradient(-5, curl, 0, -5, curl, size);
    waft.addColorStop(0, 'rgba(135,218,255,0.45)'); waft.addColorStop(1, 'rgba(65,149,255,0)');
    context.fillStyle = waft; context.beginPath(); context.arc(-5, curl, size, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.ellipse(-13, curl * 0.65, size * 0.9, size * 0.55,
      Math.sin(age + remaining * 0.025) * 0.6, 0, Math.PI * 2); context.fill();
    context.fillStyle = 'rgba(168,230,255,0.7)';
    context.beginPath(); context.moveTo(6, 0); context.lineTo(-2, -3); context.lineTo(-2, 3); context.closePath(); context.fill();
    context.restore();
  }
  context.restore();
}

export function drawStiltonKaboom(context, { x, y, age = 0, duration = 3.2 }) {
  const seconds = Math.min(1.2, duration);
  if (age < 0 || age >= seconds || seconds <= 0) return;
  const growth = 1 - (1 - clamp(age / 0.45)) ** 3;
  const scale = 0.25 + growth * 1.05;
  context.save();
  context.translate(x, y - 48 - growth * 12);
  context.rotate(-0.1); context.scale(scale, scale);
  context.globalAlpha = clamp((seconds - age) / 0.35);
  context.beginPath();
  for (let index = 0; index < 24; index++) {
    const angle = index * Math.PI / 12, reach = index % 2 ? 0.73 : 1;
    const px = Math.cos(angle) * 142 * reach, py = Math.sin(angle) * 58 * reach;
    if (index === 0) context.moveTo(px, py); else context.lineTo(px, py);
  }
  context.closePath(); context.fillStyle = '#ffcb35'; context.fill();
  context.strokeStyle = '#e26b21'; context.lineWidth = 5; context.stroke();
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = 'italic 900 42px system-ui, sans-serif';
  context.strokeStyle = '#282334'; context.lineWidth = 7; context.lineJoin = 'round';
  context.strokeText('KABOOM', 0, 1, 244);
  context.fillStyle = '#fff8df'; context.fillText('KABOOM', 0, 1, 244);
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

export function drawStiltonMeter(context, { width, height, phase = 'eating', progress = 0, strain = 0,
  remaining = null, message = '', controls = '', time = 0, visible = true }) {
  if (!visible) return;
  const boxWidth = Math.min(280, width - 20), boxHeight = 144;
  const x = width - boxWidth - 10, y = Math.max(10, Math.min(58, height - boxHeight - 10));
  context.save();
  roundedBox(context, x, y, boxWidth, boxHeight);
  context.fillStyle = 'rgba(16,33,31,0.94)'; context.fill();
  context.strokeStyle = '#739d7f'; context.lineWidth = 1.5; context.stroke();
  const sx = x + 10, sy = y + 31;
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
    context.fillStyle = '#c4d6ce'; context.fillText('Queasiness', tx, y + 63, tw);
    context.fillStyle = '#354c45'; context.fillRect(tx, y + 70, tw, 9);
    context.fillStyle = strain >= 0.75 ? '#eea45b' : '#8fc79c';
    context.fillRect(tx, y + 70, tw * clamp(strain), 9);
  }
  context.fillStyle = '#e9eddf'; context.font = '700 11px system-ui, sans-serif';
  context.fillText(message || (phase === 'eating' ? 'Eat slowly. Keep it down!' : 'Get back to the Reading Room!'),
    x + 12, y + 112, boxWidth - 24);
  context.fillStyle = '#b8d8c9'; context.font = '600 10px system-ui, sans-serif';
  context.fillText(controls, x + 12, y + 131, boxWidth - 24);
  context.restore();
}
