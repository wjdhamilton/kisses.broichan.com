const skin = '#efc6a7';

export function oval(ctx, x, y, rx, ry, colour) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawArm(ctx, side, step, strength, sleeveEdge, clothing, hands) {
  const swing = side * step;
  const elbowX = side * (13.2 + 0.7 * strength);
  const elbowY = 2 + strength + 8.7 * Math.sin(swing);
  const handX = side * (hands?.width ?? (12.2 - 1.2 * strength - 1.8 * swing));
  // Project the upper arm and bent forearm separately onto the floor plane.
  // The leading hand comes inward beside her head as the opposite foot leads.
  const forearmPitch = 0.65 + 0.53 * strength + 0.6 * swing;
  const handY = hands?.reach ?? (elbowY + 8.7 * Math.sin(forearmPitch));
  // Leave the hand showing beyond the cuff of a long sleeve.
  const cuff = sleeveEdge ? Math.min(1, 1.5 / (Math.hypot(handX - elbowX, handY - elbowY) || 1)) : 0;
  ctx.beginPath();
  ctx.moveTo(side * 10.2, 2);
  ctx.lineTo(elbowX - side * 0.45, elbowY + (2 - elbowY) * 0.13);
  ctx.quadraticCurveTo(elbowX, elbowY, elbowX + (handX - elbowX) * 0.14, elbowY + (handY - elbowY) * 0.14);
  ctx.lineTo(handX + (elbowX - handX) * cuff, handY + (elbowY - handY) * cuff);
  ctx.strokeStyle = sleeveEdge || '#bc8f75';
  ctx.lineWidth = sleeveEdge ? 4.6 : 4;
  ctx.stroke();
  ctx.strokeStyle = sleeveEdge ? clothing : skin;
  ctx.lineWidth = sleeveEdge ? 3.8 : 3.3;
  ctx.stroke();
  oval(ctx, side * 10.3, 1.3, 2.7, 3.7, sleeveEdge ? clothing : skin);
  oval(ctx, handX, handY, 1.7, 2, skin);
}

function drawTop(ctx, palette, hem, seam) {
  ctx.beginPath();
  ctx.moveTo(-9.6, 4.8);
  ctx.quadraticCurveTo(0, 7.7, 9.6, 4.8);
  ctx.bezierCurveTo(8.7, 1.1, 11.8, -0.7, 10.7, -4.9);
  ctx.quadraticCurveTo(9.8, -7.2, 8, hem);
  ctx.quadraticCurveTo(0, hem - 1.6, -8, hem);
  ctx.quadraticCurveTo(-9.8, -7.2, -10.7, -4.9);
  ctx.bezierCurveTo(-11.8, -0.7, -8.7, 1.1, -9.6, 4.8);
  ctx.fillStyle = palette.clothing;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7.8, hem + 1.1);
  ctx.quadraticCurveTo(0, hem - 0.5, 7.8, hem + 1.1);
  ctx.strokeStyle = seam;
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

// In figure space positive y is forward. The caller supplies the world heading.
export function drawGirlFigure(ctx, palette, stride, figure, hands) {
  const phase = stride?.phase ?? 0;
  const strength = stride?.strength ?? 0;
  const step = Math.sin(phase) * strength;
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  figure.drawLegs(ctx, step);
  drawTop(ctx, palette, figure.hem, figure.seam);
  figure.drawTopDetail?.(ctx, false);
  for (const side of [-1, 1]) {
    drawArm(ctx, side, hands ? 0 : step, strength, figure.sleeveEdge, palette.clothing, hands);
  }
  ctx.save();
  ctx.translate(0, strength * 1.2);
  figure.drawBackHair(ctx, phase, strength);
  // From directly overhead the brow and nose project beyond the hairline.
  ctx.beginPath();
  ctx.moveTo(-6.8, 6.7);
  ctx.bezierCurveTo(-7.4, 10.7, -5.8, 13.7, -2.2, 14.3);
  ctx.bezierCurveTo(-1.4, 14.6, -1.4, 16, -0.1, 16.2);
  ctx.bezierCurveTo(1.1, 16.3, 1.4, 14.6, 2.1, 14.3);
  ctx.bezierCurveTo(5.6, 13.7, 7.4, 10.7, 6.9, 6.7);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  figure.drawCrown(ctx, palette);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 5, 12);
    ctx.quadraticCurveTo(side * 3.2, 12.4, side * 2.1, 13);
    ctx.quadraticCurveTo(side * 3.9, 13, side * 5, 12);
    ctx.fillStyle = '#a88067';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0.45, 13.2);
  ctx.quadraticCurveTo(1.45, 14.7, 1.16, 15.8);
  ctx.quadraticCurveTo(2, 15.2, 1.95, 14.1);
  ctx.fillStyle = '#d5a486';
  ctx.fill();
  ctx.restore();
  ctx.restore();
}
