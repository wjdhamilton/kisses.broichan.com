import { oval } from './girl-figure.js?v=2-seated';

// Draw the loose hair behind the crown. The roots stay in place while the
// bend grows towards the ends. Each footfall lifts them a little after the body.
function drawWaves(ctx, phase, strength) {
  const sway = Math.sin(phase - 0.55) * strength;
  const lift = Math.sin(phase * 2 - 0.95) * strength;
  const curl = Math.sin(phase - 1.05) * strength;
  ctx.save();
  ctx.translate(0, 2.5);
  ctx.transform(0.89 - 0.04 * lift, 0, -0.23 * sway, 0.81 + 0.14 * strength + 0.23 * lift, 0, 0);
  ctx.beginPath();
  ctx.moveTo(-6, 3.5);
  ctx.bezierCurveTo(-6, 0.7, -10.2, -0.7, -8.8, -4.5);
  ctx.bezierCurveTo(-7.8, -6.9, -10.7, -8.5, -8, -10.7);
  ctx.quadraticCurveTo(-5.9, -11.2, -6.8 + curl, -13);
  ctx.bezierCurveTo(-4.5 + curl, -12.5, -5.7, -10.2, -3.5, -10.6);
  ctx.bezierCurveTo(-1.8, -10.9, -1.1, -13, 0.3, -12.7);
  ctx.bezierCurveTo(1.8, -12.5, 1, -10.9, 3.1, -11.1);
  ctx.quadraticCurveTo(5.8, -10.9, 6.4, -12);
  ctx.bezierCurveTo(7.7, -10.7, 6.6, -10, 8, -9.3);
  ctx.quadraticCurveTo(9.3, -8.7, 8.6, -7.7);
  ctx.bezierCurveTo(7.7, -5.3, 10.5, -4.5, 9.1, -1.4);
  ctx.quadraticCurveTo(7.8, 0.6, 6.1, 4);
  ctx.closePath();
  ctx.fillStyle = '#805b40';
  ctx.fill();

  // Chestnut at the nape shades into the warmer, exposed ends.
  ctx.beginPath();
  ctx.moveTo(-6.6, 3.1);
  ctx.bezierCurveTo(-7.8, 0.8, -5.7, -2.7, -6.6, -4.9);
  ctx.quadraticCurveTo(-4.7, -3.9, -4.6, -2.5);
  ctx.bezierCurveTo(-3.2, -3.8, -3.2, -6, -0.6, -7.2);
  ctx.bezierCurveTo(-1.9, -4.3, 0.8, -4.4, 1.8, -2.4);
  ctx.quadraticCurveTo(4.8, -6.1, 6.1, -4.3);
  ctx.quadraticCurveTo(4.7, -2.8, 6.8, 3);
  ctx.fillStyle = '#6e503a';
  ctx.fill();

  // Broken highlights follow the bends of three overlapping waves.
  ctx.beginPath();
  ctx.moveTo(-6.8, 0);
  ctx.bezierCurveTo(-10, -4.5, -5.9, -5.2, -7.3, -8.6);
  ctx.bezierCurveTo(-7.3, -6.4, -9.3, -7.7, -8.4, -4.1);
  ctx.quadraticCurveTo(-8.2, -2.3, -6.8, 0);
  ctx.moveTo(-1.9, -5.2);
  ctx.bezierCurveTo(1.9, -7, -2.8, -9.2, -0.2, -12.2);
  ctx.bezierCurveTo(-0.8, -9.3, 3.5, -6.7, -1.9, -5.2);
  ctx.moveTo(5.5, -2.9);
  ctx.bezierCurveTo(5.3, -6, 9.4, -6.4, 6.5, -9.5);
  ctx.bezierCurveTo(7.4, -6.6, 2.9, -6, 5.5, -2.9);
  ctx.fillStyle = '#aa8058';
  ctx.fill();
  ctx.restore();
}

function drawLegs(ctx, step) {
  for (const side of [-1, 1]) {
    oval(ctx, side * 5.1, -11.1 - side * step * 4.4, 2.9, 4.3, '#333038');
  }
}

function drawCrown(ctx, palette) {
  ctx.beginPath();
  ctx.moveTo(-0.35, 9.7);
  ctx.bezierCurveTo(-2.3, 10.3, -5.2, 10.4, -6.1, 12.6);
  ctx.bezierCurveTo(-9.2, 10.3, -8.5, 3.3, -6.3, 0.4);
  ctx.bezierCurveTo(-3.4, -3.3, 3.7, -3.3, 6.5, 0.9);
  ctx.bezierCurveTo(8.9, 4.3, 8.2, 10.1, 6.1, 12.4);
  ctx.bezierCurveTo(5, 10.6, 2.3, 10.5, -0.35, 9.7);
  ctx.closePath();
  ctx.fillStyle = palette.hair;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.35, 9.7);
  ctx.bezierCurveTo(-1.2, 7.4, 0.6, 3.7, 0.1, 0.8);
  ctx.strokeStyle = '#b08d70';
  ctx.lineWidth = 0.65;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1.4, 2.6);
  ctx.bezierCurveTo(-3.6, 1.1, -5.3, 1.4, -6.8, 2.7);
  ctx.quadraticCurveTo(-5.2, -0.3, -1.4, 2.6);
  ctx.moveTo(1.3, 6.9);
  ctx.quadraticCurveTo(5.6, 7.6, 6.8, 4);
  ctx.quadraticCurveTo(4.7, 6.6, 1.3, 6.9);
  ctx.fillStyle = '#906b4c';
  ctx.fill();
}

export const elizabethFigure = { drawLegs, drawBackHair: drawWaves, drawCrown, hem: -11.5, seam: '#403b40' };
