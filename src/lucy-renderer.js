import { oval } from './girl-figure.js?v=2-seated';

function drawSock(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  oval(ctx, 0, 0, 2.6, 4, '#f3ede4');
  ctx.beginPath();
  ctx.moveTo(-2.5, 1);
  ctx.quadraticCurveTo(0, 2.3, 2.5, 1);
  ctx.bezierCurveTo(2.1, 4.9, -2.1, 4.9, -2.5, 1);
  ctx.fillStyle = '#312d30';
  ctx.fill();
  oval(ctx, -0.85, -1.65, 0.48, 0.6, '#aa5962');
  oval(ctx, 0.9, -0.3, 0.48, 0.6, '#aa5962');
  ctx.restore();
}

function drawLegs(ctx, step) {
  for (const side of [-1, 1]) {
    const footY = -14.5 - side * step * 5.5;
    ctx.beginPath();
    ctx.moveTo(side * 5, -9.5);
    ctx.lineTo(side * 5.5, footY);
    ctx.strokeStyle = '#e6b99a';
    ctx.lineWidth = 4.3;
    ctx.stroke();
    drawSock(ctx, side * 5.5, footY, side * 0.08);
  }
  ctx.beginPath();
  ctx.moveTo(-8.4, -4.8);
  ctx.quadraticCurveTo(0, -6.8, 8.4, -4.8);
  ctx.lineTo(8.2, -11.7);
  ctx.quadraticCurveTo(5.2, -13.2, 1.35, -12.2);
  ctx.lineTo(0, -9.9);
  ctx.lineTo(-1.35, -12.2);
  ctx.quadraticCurveTo(-5.4, -13.2, -8.2, -11.7);
  ctx.closePath();
  ctx.fillStyle = '#2b292c';
  ctx.fill();
}

// A lock doubles back on itself. The narrow, lit edge breaks at the turn.
function ringlet(ctx, x, y, angle, width, length, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(width, length);
  ctx.beginPath();
  ctx.moveTo(-1.5, 0.7);
  ctx.bezierCurveTo(-2.1, -1.7, 1.3, -2.1, 1.3, -3.6);
  ctx.bezierCurveTo(1.3, -4.9, -0.9, -5.3, -1.25, -4.1);
  ctx.quadraticCurveTo(-1.5, -3.2, -0.3, -3.55);
  ctx.bezierCurveTo(-1.7, -2.1, -2.5, -3.8, -1.8, -5);
  ctx.bezierCurveTo(-0.4, -7, 2.7, -5.6, 2.45, -3.45);
  ctx.bezierCurveTo(2.4, -1.5, -0.9, -1.2, -1.5, 0.7);
  ctx.fillStyle = '#694936';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.25, -0.7);
  ctx.bezierCurveTo(-0.4, -2.3, 2.65, -2.2, 1.85, -4.55);
  ctx.bezierCurveTo(3, -2.6, 0.9, -1.8, -0.25, -1.15);
  ctx.quadraticCurveTo(-0.85, -0.9, -1.25, -0.7);
  ctx.moveTo(-1.55, -4.6);
  ctx.quadraticCurveTo(-1.1, -5.95, 0.65, -5.3);
  ctx.quadraticCurveTo(-0.65, -5.55, -1.55, -4.6);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.restore();
}

function drawBackHair(ctx, phase, strength) {
  const sway = Math.sin(phase - 0.55) * strength;
  const lift = Math.sin(2 * phase - 0.95) * strength;
  const tips = Math.sin(2 * phase - 1.5) * strength;
  ctx.save();
  ctx.translate(0, 4);
  ctx.transform(1 - 0.055 * lift, 0, -0.19 * sway, 1 + 0.08 * strength + 0.22 * lift, 0, 0);
  // The dense underlayer ends at the nape. The last turns of the ringlets
  // hang free past that edge and rebound a little later.
  ctx.beginPath();
  ctx.moveTo(-6.5, 4.3);
  ctx.bezierCurveTo(-9.1, 5.4, -10.2, 2.9, -9.35, 1.05);
  ctx.bezierCurveTo(-11.9, 0.7, -11.8, -2.65, -10.2, -3.3);
  ctx.bezierCurveTo(-12.3, -5.2, -10.4, -7.8, -8.3, -7.1);
  ctx.bezierCurveTo(-9.2, -9.4, -6.15, -11, -4.7, -9);
  ctx.bezierCurveTo(-4.5, -10.8, -2.3, -11.1, -0.7, -9.75);
  ctx.bezierCurveTo(0.6, -11.65, 3.1, -10.7, 3.5, -9.3);
  ctx.bezierCurveTo(5.5, -11.1, 7.9, -9.3, 7.9, -7.4);
  ctx.bezierCurveTo(10.2, -8.3, 11.5, -6.15, 10, -4.7);
  ctx.bezierCurveTo(12.1, -4, 11.55, -1.8, 10.5, -1.1);
  ctx.bezierCurveTo(11.85, 0.5, 10.4, 3.05, 8.5, 2.8);
  ctx.quadraticCurveTo(8.9, 4.8, 6.35, 4.55);
  ctx.closePath();
  ctx.fillStyle = '#553c30';
  ctx.fill();
  ringlet(ctx, -8.2, 2.7, -1.25 - 0.12 * sway, -0.83, 0.8, '#a97d55');
  ringlet(ctx, -8.15, -1.7, -0.44 - 0.12 * tips, 1.05, 1.18, '#966947');
  ringlet(ctx, -5.65, -4.1, -0.25 + 0.16 * sway, -1.14, 1.04 + 0.12 * tips, '#bb9066');
  ringlet(ctx, -1.15, -4.9, 0.28 + 0.12 * sway, 0.91, 1.17 + 0.16 * tips, '#916345');
  ringlet(ctx, 3.7, -4.2, 0.12 - 0.11 * tips, -1.07, 1.08, '#a97d55');
  ringlet(ctx, 7.15, -2.3, 0.65 + 0.15 * sway, 1.08, 1.1 + 0.12 * tips, '#ad8057');
  ringlet(ctx, 8.15, 2.2, 1.18 + 0.13 * tips, 0.83, 0.88, '#926747');
  ctx.restore();
}

function drawCrown(ctx, palette) {
  ctx.beginPath();
  ctx.moveTo(-6.75, 10.4);
  ctx.bezierCurveTo(-9.25, 10.9, -10.1, 8.7, -8.8, 7.1);
  ctx.bezierCurveTo(-11.3, 6.15, -10.4, 2.4, -8.5, 1.95);
  ctx.bezierCurveTo(-9.1, -0.8, -7.2, -2.65, -4.85, -2.45);
  ctx.bezierCurveTo(-3.65, -4.75, -0.9, -4.3, 0.1, -3.45);
  ctx.bezierCurveTo(2.6, -5, 5.5, -3.5, 5.9, -1.9);
  ctx.bezierCurveTo(8.1, -2.15, 10.2, 0.45, 8.85, 2.6);
  ctx.bezierCurveTo(11.3, 3.35, 10.5, 6.8, 8.95, 7.15);
  ctx.bezierCurveTo(10.15, 9.7, 8.75, 11.3, 6.65, 11.45);
  ctx.quadraticCurveTo(7.7, 9.5, 5.65, 8.7);
  ctx.bezierCurveTo(4.5, 7.8, 3.65, 9, 2.45, 8.35);
  ctx.bezierCurveTo(0.8, 9.8, -0.7, 9.3, -1.5, 8.85);
  ctx.bezierCurveTo(-3.8, 10, -5.45, 8.3, -6.75, 10.4);
  ctx.fillStyle = palette.hair;
  ctx.fill();
  // The overhead reference has a cowlick left of centre. Its gathered
  // locks make a lighter ridge on one side and a deep fold on the other.
  ctx.beginPath();
  ctx.moveTo(-8.7, 3.3);
  ctx.bezierCurveTo(-9.6, 0.7, -7.7, -2.8, -4.8, -2.6);
  ctx.bezierCurveTo(-2.1, -2.45, -2.8, -0.1, -0.95, 0.4);
  ctx.bezierCurveTo(-3.65, 0.5, -4.2, -2, -6.15, -0.8);
  ctx.bezierCurveTo(-8.1, 0.45, -7.05, 2.2, -8.7, 3.3);
  ctx.moveTo(-2.45, 5.45);
  ctx.bezierCurveTo(-2.2, 2.9, 1.65, 3.5, 1.5, 1.1);
  ctx.bezierCurveTo(1.4, -0.4, -0.7, -1.5, -0.45, -3.15);
  ctx.bezierCurveTo(0.4, -1.65, 3.3, -0.85, 2.9, 1.7);
  ctx.bezierCurveTo(2.6, 4.1, -1.1, 3.65, -2.45, 5.45);
  ctx.moveTo(5, -0.8);
  ctx.bezierCurveTo(7.3, -1.9, 9.9, 0.15, 8.6, 2.3);
  ctx.bezierCurveTo(8.95, 0.15, 6.9, -0.55, 5, -0.8);
  ctx.fillStyle = '#72503a';
  ctx.fill();
  // Uneven ridges sweep out from the crown and roll up off her forehead.
  ctx.beginPath();
  ctx.moveTo(-7.65, 4.15);
  ctx.bezierCurveTo(-7.8, 1.85, -6.4, -0.85, -3.25, -0.7);
  ctx.bezierCurveTo(-0.95, -0.55, -1.55, 1.45, 0.3, 1.7);
  ctx.bezierCurveTo(-2, 2.1, -2.55, -0.55, -4.55, 0.65);
  ctx.quadraticCurveTo(-6.35, 1.3, -7.65, 4.15);
  ctx.moveTo(0.1, 5.2);
  ctx.bezierCurveTo(2.6, 5.35, 2.6, 2.05, 5.35, 2.05);
  ctx.quadraticCurveTo(7.25, 2.05, 7.8, 3.65);
  ctx.bezierCurveTo(4.85, 0.65, 3.95, 6.9, 0.1, 5.2);
  ctx.fillStyle = '#79563e';
  ctx.fill();
  ringlet(ctx, -2.5, 5.8, -1.85, -1.01, 0.89, '#a77952');
  ringlet(ctx, 0.6, 6.2, 2.2, 0.74, 0.65, '#ba8b60');
  ringlet(ctx, 7, 5.7, 2.85, -0.7, 0.93, '#986b49');
}

export const lucyFigure = {
  drawLegs, drawSock, drawBackHair, drawCrown, hem: -7.4, seam: '#c9bda7', sleeveEdge: '#c4b49d',
};
