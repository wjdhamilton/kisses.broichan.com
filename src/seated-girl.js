import { oval } from './girl-figure.js?v=3-julia';

function drawBook(ctx) {
  // The near ends of the pages curve into the binding on her lap.
  ctx.beginPath();
  ctx.moveTo(-8.1, 4.6);
  ctx.lineTo(0, 5.9);
  ctx.lineTo(8.1, 4.6);
  ctx.lineTo(8.5, 12.5);
  ctx.lineTo(0, 14.1);
  ctx.lineTo(-8.5, 12.5);
  ctx.closePath();
  ctx.fillStyle = '#3e616d';
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(3.8, 3.5, 7.4, 4.7);
    ctx.lineTo(7.75, 11.7);
    ctx.quadraticCurveTo(4.5, 10.8, 0, 13.15);
    ctx.closePath();
    ctx.fillStyle = side === -1 ? '#fcf2d4' : '#e6d7af';
    ctx.fill();
    ctx.strokeStyle = '#9e8a66';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (const y of [7.1, 8.8, 10.5]) {
      ctx.moveTo(1.25, y);
      ctx.quadraticCurveTo(3.9, y - 1.25, y === 10.5 ? 4.8 : 6.15, y - 1.1);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawFace(ctx, palette, figure) {
  if (figure?.drawSeatedHead) {
    figure.drawSeatedHead(ctx, palette);
    return;
  }
  // She is leaning back slightly. The hairline, eyes, nose and chin run
  // in order towards her lap, so the face reads along the seated body.
  if (figure) figure.drawBackHair(ctx, 0, 0);
  ctx.beginPath();
  ctx.moveTo(-6.7, -2.3);
  ctx.bezierCurveTo(-7.8, 1.6, -6.6, 6.3, -3.6, 8);
  ctx.quadraticCurveTo(0, 10.2, 3.6, 8);
  ctx.bezierCurveTo(6.8, 6.1, 7.8, 1.5, 6.6, -2.5);
  ctx.quadraticCurveTo(0, -7.4, -6.7, -2.3);
  ctx.fillStyle = '#efc6a7';
  ctx.fill();
  if (figure) {
    ctx.save();
    ctx.translate(0, -8.8);
    ctx.scale(1, 0.78);
    figure.drawCrown(ctx, palette);
    ctx.restore();
  } else {
    oval(ctx, 0, -4.4, 7.4, 4.8, palette.hair);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.strokeStyle = '#785844';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(1.5, 1.5);
    ctx.quadraticCurveTo(3, 0.6, 4.65, 1.45);
    ctx.stroke();
    oval(ctx, 3.05, 3.15, 1.45, 0.7, '#fff0d9');
    oval(ctx, 2.9, 3.4, 0.65, 0.7, '#493b31');
    ctx.beginPath();
    ctx.moveTo(1.6, 3.05);
    ctx.quadraticCurveTo(2.9, 2.05, 4.45, 3.05);
    ctx.lineWidth = 0.48;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(0.35, 3.7);
  ctx.quadraticCurveTo(1.75, 5.8, 0, 5.65);
  ctx.strokeStyle = '#c39477';
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1.9, 6.85);
  ctx.quadraticCurveTo(0.25, 8.15, 2, 6.55);
  ctx.strokeStyle = '#a96761';
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

export function drawSeatedGirl(ctx, palette, figure, { floor, reading, headTurn }) {
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const kneeX = floor ? 10.7 : 6.7;
  const kneeY = floor ? 5.7 : 8;
  for (const side of [-1, 1]) {
    const footX = side * (floor ? 4.4 : 6.9);
    const footY = floor ? 8.9 : 15.4;
    ctx.beginPath();
    ctx.moveTo(side * 4.6, -0.8);
    ctx.lineTo(side * kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.strokeStyle = figure?.drawSock ? '#e6b99a' : figure?.trousers ?? '#403a42';
    ctx.lineWidth = 5.4;
    ctx.stroke();
    if (figure?.drawSock) {
      ctx.beginPath();
      ctx.moveTo(side * 4.6, -0.8);
      ctx.lineTo(side * (kneeX - 0.65), kneeY - 2.9);
      ctx.strokeStyle = '#2b292c';
      ctx.lineWidth = 6.1;
      ctx.stroke();
      figure.drawSock(ctx, footX, footY, side * (floor ? 1.15 : 0.12));
    } else {
      oval(ctx, footX, footY, 3.2, floor ? 3.2 : 4.2, figure?.socks ?? '#302e34');
    }
  }
  ctx.beginPath();
  ctx.moveTo(-9.8, -5.15);
  ctx.quadraticCurveTo(0, -11.4, 9.8, -5.15);
  ctx.quadraticCurveTo(11.3, -2.25, 7.6, 3.9);
  ctx.quadraticCurveTo(0, 6.2, -7.6, 3.9);
  ctx.quadraticCurveTo(-11.3, -2.25, -9.8, -5.15);
  ctx.fillStyle = palette.clothing;
  ctx.fill();
  figure?.drawTopDetail?.(ctx, true);
  const handX = reading ? 7.95 : floor ? 7.5 : 5.9;
  const handY = reading ? 9.45 : floor ? 8 : 7.55;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 9, -4.25);
    ctx.quadraticCurveTo(side * 12, 0.8, side * 11.6, 4.05);
    ctx.quadraticCurveTo(side * 11.5, 5.7, side * handX, handY);
    ctx.strokeStyle = figure?.sleeveEdge ?? '#bf9076';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = figure?.sleeveEdge ? palette.clothing : '#efc6a7';
    ctx.lineWidth = 3.7;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, -7.45);
  ctx.rotate(headTurn);
  drawFace(ctx, palette, figure);
  ctx.restore();
  if (reading) drawBook(ctx);
  if (floor) {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(4.4, 7.5, 4.2, 2.5);
  }
  for (const side of [-1, 1]) oval(ctx, side * handX, handY, 1.6, 1.95, '#efc6a7');
  ctx.restore();
}
