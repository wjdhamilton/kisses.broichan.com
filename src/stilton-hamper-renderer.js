import { STILTON_FOODS } from './stilton-challenge.js?v=2-stilton-levels';

function box(context, x, y, width, height, radius, fill, outline) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
  if (outline) { context.strokeStyle = outline; context.stroke(); }
}

function ellipse(context, x, y, rx, ry, fill) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

function wicker(context, x, y, width, height, fill) {
  context.save();
  box(context, x, y, width, height, 10, fill, '#e4ad69');
  context.clip();
  context.strokeStyle = 'rgba(238,190,123,0.22)';
  context.lineWidth = 1.5;
  context.beginPath();
  for (let offset = -height; offset < width + height; offset += 12) {
    context.moveTo(x + offset, y);
    context.lineTo(x + offset + height, y + height);
    context.moveTo(x + offset, y);
    context.lineTo(x + offset - height, y + height);
  }
  context.stroke();
  context.restore();
}

function drawFood(context, id, x, y, size) {
  context.save();
  context.translate(x, y);
  context.scale(size, size);
  ellipse(context, 2, 18, 32, 9, 'rgba(27,16,17,0.46)');
  context.rotate(id === 'chutney' ? 0.1 : -0.12);
  context.lineWidth = 2;
  switch (id) {
    case 'shortbread':
      box(context, -32, -20, 64, 40, 6, '#e2c18b', '#392c2a');
      box(context, -27, -15, 53, 30, 4, '#efd4a4');
      context.fillStyle = '#9c6d46';
      for (const offset of [-18, -8, 6, 16]) {
        context.fillRect(offset, -8, 2, 2);
        context.fillRect(offset + 3, 5, 2, 2);
      }
      context.fillStyle = '#6b7856';
      context.fillRect(-4, -19, 9, 38);
      break;
    case 'chutney':
      box(context, -23, -17, 46, 39, 7, '#916052', '#34252a');
      box(context, -26, -25, 52, 14, 4, '#8f4d48', '#34252a');
      box(context, -20, -4, 40, 17, 2, '#dcb988');
      ellipse(context, 0, 4, 6, 4, '#a57852');
      break;
    case 'clementine':
      ellipse(context, 0, 1, 26, 22, '#a75b38');
      ellipse(context, -3, -1, 23, 20, '#e8924f');
      ellipse(context, -9, -6, 11, 8, '#eda75c');
      for (const [sx, sy] of [[-15, 3], [-5, 11], [4, 4], [12, 1], [13, 8]]) {
        ellipse(context, sx, sy, 1.2, 1.2, '#c57445');
      }
      context.rotate(-0.5);
      ellipse(context, 9, -15, 12, 4, '#60835e');
      break;
    case 'stilton':
      context.beginPath();
      context.moveTo(-29, 2);
      context.lineTo(19, -23);
      context.lineTo(32, 13);
      context.lineTo(-24, 24);
      context.closePath();
      context.fillStyle = '#e4d1a2';
      context.fill();
      context.strokeStyle = '#544737';
      context.stroke();
      context.fillStyle = '#b6986e';
      context.beginPath();
      context.moveTo(19, -23); context.lineTo(32, 13); context.lineTo(25, 20); context.lineTo(13, -14);
      context.closePath(); context.fill();
      for (const [sx, sy, r] of [[-16, 6, 3], [-7, 13, 3.5], [0, -4, 2.5], [10, 5, 4], [14, -8, 2]]) {
        ellipse(context, sx, sy, r, r * 0.7, '#77998a');
      }
      break;
  }
  context.restore();
}

function drawScent(context, x, y, time, pungent) {
  context.lineWidth = 1.5;
  context.strokeStyle = pungent ? '#c0dba0' : '#e9d3af';
  for (let index = 0; index < 3; index++) {
    const drift = (time * 12 + index * 8) % 20;
    const left = x + index * 8 - 8;
    context.globalAlpha = 0.75 * (1 - drift / 20);
    context.beginPath();
    context.moveTo(left, y - drift);
    context.quadraticCurveTo(left + 7, y - 5 - drift, left, y - 11 - drift);
    context.stroke();
  }
  context.globalAlpha = 1;
}

export function drawStiltonHamperChoice(context, { width, height, choice, time = 0, controller = false }) {
  if (!choice || width < 120 || height < 160) return;

  const panelWidth = Math.min(620, width - 24);
  const panelHeight = Math.min(478, height - 24);
  const x = (width - panelWidth) / 2;
  const y = Math.min(58, (height - panelHeight) / 2);
  const scale = panelHeight / 478;
  const innerWidth = panelWidth - 36;
  const trayWidth = innerWidth - 18;
  const cellWidth = (trayWidth - 9) / 2;
  const selected = STILTON_FOODS[choice.selected];
  const sniffed = choice.sniffed.includes(choice.selected);

  context.save();
  context.fillStyle = 'rgba(11,18,24,0.68)';
  context.fillRect(0, 0, width, height);
  context.translate(x, y);
  context.scale(1, scale);
  context.lineWidth = 1.5;
  box(context, 0, 0, panelWidth, 478, 14, '#18242c', '#a7855f');
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.fillStyle = '#fae2b6';
  context.font = '800 22px system-ui, sans-serif';
  context.fillText('Grandpa’s Christmas hamper', 18, 34, innerWidth);

  // Show the lid tipped back behind the four compartments.
  wicker(context, 24, 53, innerWidth - 12, 67, '#74543f');
  box(context, 35, 62, innerWidth - 34, 46, 7, '#a17957', '#6d4f3f');
  context.fillStyle = '#8c5552';
  context.fillRect(panelWidth / 2 - 8, 63, 16, 55);
  wicker(context, 18, 111, innerWidth, 252, '#927055');
  box(context, 26, 119, innerWidth - 16, 235, 8, '#4f4038', '#604337');

  for (const [index, item] of STILTON_FOODS.entries()) {
    const cx = 27 + (index % 2) * (cellWidth + 9);
    const cy = 121 + Math.floor(index / 2) * 116;
    const active = choice.selected === index;
    const known = choice.sniffed.includes(index);
    const cheese = item.id === 'stilton';
    context.lineWidth = active ? 2.5 : 1.5;
    box(context, cx, cy, cellWidth, 108, 7,
      active ? '#635041' : '#554139', active ? '#ffe2ab' : '#896b53');
    drawFood(context, item.id, cx + cellWidth / 2, cy + 45, Math.min(1.14, (cellWidth - 7) / 86));
    if (active && known) drawScent(context, cx + cellWidth / 2, cy + 38, time, cheese);
    context.fillStyle = active ? '#fff0ca' : '#e0c6a5';
    context.font = '750 14px system-ui, sans-serif';
    context.textAlign = 'center';
    context.fillText(known ? item.name : item.label, cx + cellWidth / 2, cy + 94, cellWidth - 10);
  }

  context.textAlign = 'left';
  context.fillStyle = sniffed && selected?.id === 'stilton' ? '#c8e4a5' : '#f5dfbd';
  context.font = '700 15px system-ui, sans-serif';
  context.fillText(choice.note || (sniffed ? selected?.scent : 'Choose something to sniff.'), 18, 397, innerWidth);
  context.strokeStyle = '#554d47';
  context.lineWidth = 1;
  context.beginPath(); context.moveTo(18, 416); context.lineTo(panelWidth - 18, 416); context.stroke();
  context.fillStyle = '#bcd1d4';
  context.font = '650 13px system-ui, sans-serif';
  context.fillText(controller ? 'Left stick / D-pad · Browse' : 'WASD / arrows · Browse', 18, 448, innerWidth * 0.48 - 4);
  context.fillText(controller ? '□ · Sniff' : 'C · Sniff', 18 + innerWidth * 0.5, 448, innerWidth * 0.25 - 4);
  context.fillStyle = sniffed && selected?.id === 'stilton' ? '#c8e4a5' : '#bcd1d4';
  context.textAlign = 'right';
  context.fillText(controller ? '✕ · Eat' : 'E · Eat', panelWidth - 18, 448, innerWidth * 0.22);
  context.restore();
}
