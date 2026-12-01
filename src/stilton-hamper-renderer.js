import { STILTON_FOODS } from './stilton-challenge.js?v=4-hamper';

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

// Food positions in the overhead photograph, in the same order as the controls.
const spots = [[0.296, 0.31], [0.695, 0.28], [0.269, 0.69], [0.69, 0.69]];
let photograph;

function hamperPhoto() {
  if (!photograph && typeof Image !== 'undefined') {
    photograph = new Image();
    photograph.src = new URL('../assets/stilton-hamper.webp', import.meta.url).href;
  }
  return photograph?.naturalWidth ? photograph : null;
}

function drawFocus(ctx, x, y, rx, ry) {
  ctx.beginPath();
  for (const [dx, dy] of [[-1,-1], [1,-1], [-1,1], [1,1]]) {
    const ax = x + dx * rx, ay = y + dy * ry;
    ctx.moveTo(ax - dx * 11, ay);
    ctx.quadraticCurveTo(ax, ay, ax, ay + dy * 9);
  }
  ctx.lineWidth = 4; ctx.strokeStyle = '#382b1eaa'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#fff6d8'; ctx.stroke();
}

export function drawStiltonHamperChoice(ctx, { width, height, choice, time = 0, controller = false }) {
  if (!choice || width < 120 || height < 160) return;
  const w = Math.min(760, width - 20);
  const header = 43, footer = 90;
  const photoH = Math.min(w * 2 / 3, height - header - footer - (height > 320 ? 96 : 12));
  const h = photoH + header + footer;
  const left = (width - w) / 2, top = (height - h) / 2;
  const selected = STILTON_FOODS[choice.selected];
  const known = choice.sniffed.includes(choice.selected);
  const [fx, fy] = spots[choice.selected];
  const photo = hamperPhoto();

  ctx.save();
  ctx.fillStyle = 'rgba(14,19,18,0.52)'; ctx.fillRect(0, 0, width, height);
  ctx.translate(left, top);
  box(ctx, 0, 0, w, h, 10, '#202a28', '#978970');
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#fff2d5';
  ctx.fillText('Grandpa’s Christmas hamper', 12, 29, w - 111);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#cccfb7';
  ctx.fillText(choice.sniffed.length + ' / 4 sniffed', w - 12, 27);

  // Preserve the food proportions in shallow windows by extending the mat
  // either side of the basket. A sniff leans in towards its selected item.
  const photoW = Math.min(w, photoH * 1.5), padX = (w - photoW) / 2;
  const age = choice.sniffAt == null ? Infinity : time - choice.sniffAt;
  const zoom = age >= 0 && age < 0.72 ? 1 + 0.13 * Math.sin(Math.PI * age / 0.72) ** 2 : 1;
  ctx.save(); ctx.translate(padX, header);
  ctx.beginPath(); ctx.rect(0, 0, photoW, photoH); ctx.clip();
  ctx.translate(fx * photoW, fy * photoH); ctx.scale(zoom, zoom);
  ctx.translate(-fx * photoW, -fy * photoH);
  if (photo) ctx.drawImage(photo, 0, 0, photoW, photoH);
  else {
    ctx.fillStyle = '#69563c'; ctx.fillRect(0, 0, photoW, photoH);
    spots.forEach(([x, y], i) => drawFood(ctx, STILTON_FOODS[i].id, x * photoW, y * photoH, photoW / 300));
  }
  drawFocus(ctx, fx * photoW, fy * photoH, photoW * 0.14, photoH * 0.15);
  ctx.restore();

  const y = header + photoH;
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9b9'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(known ? selected.name : selected.label, 12, y + 23, w - 24);
  const note = choice.note === 'Sniff it with C first.' && controller ? 'Sniff it with □ first.' : choice.note;
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#f0ecda';
  ctx.fillText(note || 'Find out what Broichan can smell.', 12, y + 45, w - 24);
  ctx.fillStyle = '#bdc8bc'; ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(controller ? 'Stick / D-pad · Browse     □ · Sniff' : 'WASD / arrows · Browse     C · Sniff', 12, y + 73, w * 0.68);
  if (known && selected.id === 'stilton' && choice.sniffed.length === 4) {
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffe8a9';
    ctx.fillText(controller ? '✕ · Eat Stilton' : 'E · Eat Stilton', w - 12, y + 73, w * 0.28);
  }
  ctx.restore();
}
