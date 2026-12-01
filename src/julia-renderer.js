import { oval } from './girl-figure.js?v=3-julia';

const trousers = '#393640';
const socks = '#17181d';

function drawLegs(ctx, step) {
  for (const side of [-1, 1]) {
    const footY = -13.3 - side * step * 5;
    ctx.beginPath();
    ctx.moveTo(side * 4.7, -7);
    ctx.quadraticCurveTo(side * (5.9 + 0.45 * step), footY + 3, side * 5.2, footY);
    ctx.strokeStyle = trousers;
    ctx.lineWidth = 5.1;
    ctx.stroke();
    oval(ctx, side * 5.2, footY + 0.4, 2.65, 3.7, socks);
  }
}

function drawTopDetail(ctx, seated) {
  ctx.beginPath();
  for (const x of [-7, -5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25, 7]) {
    ctx.moveTo(x, seated ? -6 + Math.abs(x) * 0.22 : -9.6);
    ctx.quadraticCurveTo(x * 0.92, -2, x * 0.96, seated ? 3.2 : 4.45);
  }
  ctx.strokeStyle = '#45434b';
  ctx.lineWidth = 0.55;
  ctx.stroke();
}

function drawBackHair(ctx, phase, strength) {
  // The plait stays attached at the nape and swings further at its tip.
  const sway = Math.sin(phase - 0.7) * strength;
  const lift = Math.sin(phase * 2 - 0.9) * strength;
  ctx.save();
  ctx.transform(1, 0, -0.23 * sway, 1 + 0.1 * lift, 0, 0);
  const tieY = -11.8;
  ctx.beginPath();
  ctx.moveTo(-1, tieY);
  ctx.bezierCurveTo(-1.8, -13.7, 0.1, -15.8, 1.55, -16.8);
  ctx.quadraticCurveTo(2.75, -14.5, 0.9, tieY);
  ctx.closePath();
  ctx.fillStyle = '#a57849';
  ctx.fill();
  for (let section = 4; section >= 0; section -= 1) {
    const y = 0.3 - section * 2.65;
    const scale = 1 - section * 0.115;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * scale * 0.95, y - (side === 1 ? 0.75 : 0));
      ctx.rotate(side * 0.54);
      oval(ctx, 0, 0, 1.85 * scale, 2.7 * scale, side === -1 ? '#735035' : '#93683f');
      ctx.restore();
    }
  }
  oval(ctx, 0.1, tieY, 1.55, 0.55, '#27232a');
  ctx.restore();
}

function drawLooseLocks(ctx) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6.5, 4.8);
    ctx.bezierCurveTo(side * 8.9, 8.2, side * 5.7, 9.5, side * 7.5, 11.7);
    ctx.quadraticCurveTo(side * 9, 13.2, side * 7.9, side === -1 ? 14.15 : 15.5);
    ctx.strokeStyle = '#ad8053';
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }
}

function drawFringe(ctx, palette) {
  ctx.beginPath();
  ctx.moveTo(-6.9, 10.3);
  ctx.bezierCurveTo(-9.4, 7.6, -8, 0.25, -4.1, -2.1);
  ctx.bezierCurveTo(-0.85, -4.3, 4, -3.7, 6.75, -0.75);
  ctx.quadraticCurveTo(9.8, 2.9, 7.05, 10.2);
  ctx.quadraticCurveTo(5.7, 11.15, 4.3, 9.55);
  ctx.quadraticCurveTo(2.7, 10.65, 0.85, 9.05);
  ctx.quadraticCurveTo(-0.7, 10.6, -2.2, 9.2);
  ctx.quadraticCurveTo(-4.65, 11.1, -6.9, 10.3);
  ctx.closePath();
  ctx.fillStyle = palette.hair;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.7, -1.6);
  ctx.quadraticCurveTo(-5.8, 1.55, -5.25, 7.8);
  ctx.moveTo(0.65, -1.2);
  ctx.bezierCurveTo(4.5, 0.15, 3.7, 5.75, 5.45, 8.15);
  ctx.moveTo(-0.85, 1.5);
  ctx.quadraticCurveTo(-2.65, 4.35, -2.4, 7.4);
  ctx.strokeStyle = '#a4774b';
  ctx.lineWidth = 0.66;
  ctx.stroke();
}

function drawCrown(ctx, palette) {
  drawFringe(ctx, palette);
  drawLooseLocks(ctx);
}

function drawSeatedHead(ctx, palette) {
  ctx.save();
  ctx.translate(0, -1.2);
  ctx.scale(1, 0.8);
  drawBackHair(ctx, 0, 0);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-6.55, -3.4);
  ctx.bezierCurveTo(-7.85, 1.2, -6.05, 6.75, -2.45, 8.2);
  ctx.quadraticCurveTo(0, 9.35, 2.6, 8.05);
  ctx.bezierCurveTo(6.35, 6.2, 7.55, 0.75, 6.4, -3.45);
  ctx.quadraticCurveTo(0, -8.35, -6.55, -3.4);
  ctx.fillStyle = '#efc6a7';
  ctx.fill();
  ctx.save();
  ctx.translate(0, -8.35);
  ctx.scale(1, 0.76);
  drawFringe(ctx, palette);
  ctx.restore();
  ctx.save();
  ctx.translate(0, -5.5);
  drawLooseLocks(ctx);
  ctx.restore();
  for (const side of [-1, 1]) {
    oval(ctx, side * 2.85, 2.45, 1.35, 0.74, '#fff3df');
    oval(ctx, side * 2.75, 2.5, 0.7, 0.72, '#4b565e');
  }
  ctx.beginPath();
  ctx.moveTo(0.35, 3.15);
  ctx.quadraticCurveTo(1.6, 4.95, -0.25, 4.75);
  ctx.strokeStyle = '#bc8c70';
  ctx.lineWidth = 0.58;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2.55, 5.75);
  ctx.quadraticCurveTo(0, 6.4, 2.6, 5.55);
  ctx.quadraticCurveTo(0.35, 8.35, -2.55, 5.75);
  ctx.fillStyle = '#9e5f56';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.55, 6.1);
  ctx.quadraticCurveTo(0.15, 6.5, 1.8, 6);
  ctx.quadraticCurveTo(0.25, 7.35, -1.55, 6.1);
  ctx.fillStyle = '#fff1de';
  ctx.fill();
}

export const juliaFigure = {
  drawLegs, drawBackHair, drawCrown, drawSeatedHead, drawTopDetail, trousers, socks,
  hem: -10.8, seam: '#494650', sleeveEdge: '#3c3940',
};
