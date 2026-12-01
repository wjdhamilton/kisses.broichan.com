// Household artwork is centred on the pickup point, in a 24-unit drawing space.
const INK = '#393237';
const PAPER = '#fff0cf';
const SHADE = 'rgba(54, 35, 44, .29)';
const LIGHT = 'rgba(255, 249, 224, .66)';

function stroke(ctx, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
}

function paint(ctx, fill, edge, width = 1.2) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) stroke(ctx, edge, width);
}

function shadedFace(ctx, colour, edge = INK, width = 1.2) {
  paint(ctx, colour);
  const light = ctx.createLinearGradient?.(-8, -7, 8, 8);
  if (light) {
    light.addColorStop(0, 'rgba(255, 245, 218, .4)');
    light.addColorStop(0.46, 'rgba(255, 245, 218, 0)');
    light.addColorStop(1, 'rgba(73, 43, 52, .26)');
    paint(ctx, light);
  }
  stroke(ctx, edge, width);
}

function oval(ctx, x, y, rx, ry, fill, edge, width) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paint(ctx, fill, edge, width);
}

function rounded(ctx, x, y, w, h, r, fill, edge, width) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  paint(ctx, fill, edge, width);
}

function polygon(ctx, points, fill, edge, width) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  paint(ctx, fill, edge, width);
}

function landscapeCover(ctx) {
  rounded(ctx, -3.8, -7.8, 9.6, 8.9, 0.45, '#344b60');
  oval(ctx, 2.8, -5.5, 1.4, 1.4, '#ffda88');
  polygon(ctx, [[-3.8, 0.8], [-3.8, -2.3], [-1.3, -5.1], [3.1, 0.8]], '#aed6c9');
  polygon(ctx, [[-2.8, 0.8], [2.5, -3.7], [5.8, -1.1], [5.8, 0.8]], '#de8867');
  rounded(ctx, -3.8, 2.6, 9.5, 1.15, 0.45, '#fff1ce');
  rounded(ctx, -3.8, 4.6, 5.8, 0.65, 0.3, INK);
}

function atlasCover(ctx) {
  oval(ctx, 0.8, -1.8, 4.75, 4.75, '#366a78', '#ffe3aa', 0.7);
  polygon(ctx, [[-3.2, -3.6], [-1.1, -5.6], [0.6, -5.3], [0.2, -3.6], [1.6, -2.9], [0.1, -1.6], [-0.4, -0.3], [-1.8, -1.2]], '#d9d7a0');
  polygon(ctx, [[1.1, -1.2], [3.8, -0.8], [2.5, 1.2], [1.4, 2.3], [0.7, 0.7]], '#d9d7a0');
  ctx.beginPath();
  ctx.moveTo(-3.7, -1.4); ctx.quadraticCurveTo(0.5, 0.15, 5.3, -2);
  stroke(ctx, 'rgba(255,236,190,.67)', 0.55);
  rounded(ctx, -2.6, 4.2, 6.7, 1, 0.4, '#fff1ce');
  polygon(ctx, [[4.5, -10.1], [7.6, -7], [4.5, -7]], '#f8db9d', '#926444', 0.45);
}

function notebookCover(ctx) {
  rounded(ctx, -3.5, -6.7, 7.9, 4.7, 0.6, PAPER);
  ctx.fillStyle = '#849b9b'; ctx.fillRect(-2.3, -4.6, 5.3, 0.7);
  ctx.fillStyle = '#59424b'; ctx.fillRect(4.9, -10.1, 1.5, 17);
}

function hymnalCover(ctx) {
  ctx.beginPath();
  ctx.moveTo(-1.2, 1.5); ctx.lineTo(-1.2, -4.5); ctx.lineTo(4.1, -6); ctx.lineTo(4.1, 0.1);
  stroke(ctx, '#fff0bc', 1.2);
  oval(ctx, -2.2, 1.6, 1.8, 1.15, '#fff0bc');
  oval(ctx, 3.1, 0.2, 1.8, 1.15, '#fff0bc');
  rounded(ctx, -2.8, 4.3, 7, 0.75, 0.35, '#fff0bc');
}

function sketchbookCover(ctx) {
  rounded(ctx, -3.2, -7.2, 8.6, 11.4, 0.65, PAPER);
  polygon(ctx, [[-2.4, 2.7], [-1.9, 0.1], [3.4, -6], [4.9, -4.7], [-0.4, 1.5]], '#bf7553', '#684b45', 0.55);
  ctx.beginPath();
  for (const y of [-7.6, -3.3, 1, 5.3]) {
    ctx.moveTo(-8.8, y); ctx.quadraticCurveTo(-7.7, y - 1.4, -6, y);
  }
  stroke(ctx, '#e8e5d8', 1);
}

function cookbookCover(ctx) {
  oval(ctx, 1.2, -2, 4.7, 4.7, '#fff1d1', '#b78a72', 0.65);
  oval(ctx, 1.2, -2.1, 3.1, 3.1, '#f0cf9d');
  ctx.beginPath(); ctx.moveTo(-1.3, 1.8); ctx.lineTo(2.7, -3.3); stroke(ctx, '#815955', 1.05);
  oval(ctx, 2.8, -3.5, 1.4, 1.65, '#885e58');
}

function manualCover(ctx) {
  rounded(ctx, -3.5, -6.7, 8.9, 8.9, 1, '#36515a');
  ctx.beginPath(); ctx.moveTo(-1.6, 0.2); ctx.lineTo(2.2, -3.9); stroke(ctx, PAPER, 1.65);
  ctx.beginPath(); ctx.arc(2.3, -4, 1.6, -0.05, Math.PI * 1.4); stroke(ctx, PAPER, 1.3);
  rounded(ctx, -3.5, 4, 6.8, 0.9, 0.35, '#f9e5b9');
}

const BOOK_COVERS = {
  atlas: atlasCover, notebook: notebookCover, hymnal: hymnalCover,
  sketchbook: sketchbookCover, cookbook: cookbookCover, manual: manualCover,
};

function drawBook(ctx, item) {
  ctx.rotate(-0.07);
  // The page block peeks out between the covers at the fore edge and foot.
  rounded(ctx, -8.1, -8.8, 17, 19.5, 1.7, item.color, INK);
  rounded(ctx, -7.7, -8.8, 16, 18.4, 1.45, PAPER, '#786457', 0.55);
  ctx.beginPath(); ctx.moveTo(-5.6, 8.65); ctx.lineTo(6.7, 8.65); stroke(ctx, '#b7a282', 0.55);
  polygon(ctx, [[2.4, 7.7], [4.6, 7.7], [4.6, 11.7], [3.5, 10.8], [2.4, 11.5]], '#b95348');
  ctx.beginPath(); ctx.roundRect(-8.85, -10.5, 16.8, 18.1, 1.1);
  shadedFace(ctx, item.color);
  ctx.fillStyle = SHADE; ctx.fillRect(-8.35, -9.8, 2.65, 16.7);
  ctx.beginPath(); ctx.moveTo(-5.6, -9.55); ctx.lineTo(-5.6, 6.6); stroke(ctx, LIGHT, 0.75);
  (BOOK_COVERS[item.appearance?.cover] ?? landscapeCover)(ctx);
}

function drawMagazine(ctx, item) {
  ctx.rotate(0.08);
  polygon(ctx, [[-8, -10], [8.8, -9.4], [7.4, 10.7], [-9, 9.6]], PAPER, INK);
  polygon(ctx, [[-8.5, -10.7], [8.3, -10], [6.8, 9.4], [-9.3, 8.7]], item.color, INK, 0.8);
  rounded(ctx, -6.3, -8.5, 12.4, 2.5, 0.3, '#fff1d8');
  polygon(ctx, [[-6, -4.2], [5.5, -3.8], [4.8, 4.7], [-6.6, 4.2]], '#315963');
  oval(ctx, 2, -1.2, 1.8, 1.8, '#e7a16c');
  polygon(ctx, [[-6.5, 4.1], [-2.2, -0.8], [1.3, 3], [3.9, 0.9], [4.8, 4.7]], '#9cc5ad');
  ctx.fillStyle = INK; ctx.fillRect(-6.3, 5.9, 7.4, 0.8);
}

function drawStorybook(ctx, item) {
  // The two leaves bow in opposite directions into the gutter.
  polygon(ctx, [[-11.2, -8], [0, -6.8], [10.8, -8.2], [11.7, 6.9], [1, 9.5], [-11.4, 7.1]], item.color, INK);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1);
    ctx.beginPath(); ctx.moveTo(0, -6.4);
    ctx.quadraticCurveTo(4.1, -9.5, 10.1, -8.8); ctx.lineTo(10.6, 5.6);
    ctx.quadraticCurveTo(4.4, 5.1, 0, 8); ctx.closePath();
    paint(ctx, side === -1 ? '#fff3d4' : '#f2e0bb', '#9c8364', 0.65);
    ctx.restore();
  }
  ctx.beginPath();
  for (const [y, end] of [[-4, -1.8], [-1.5, -2.1], [1, -3.1], [3.5, -2.4]]) {
    ctx.moveTo(-8.3, y - 0.6); ctx.quadraticCurveTo(-5.8, y - 0.8, end, y + 0.8);
  }
  stroke(ctx, '#987559', 0.85);
  polygon(ctx, [[1.7, -5.2], [8.8, -6.8], [9, 1.2], [1.9, 3]], '#384e69');
  oval(ctx, 6.4, -4, 1.55, 1.55,'#ffe19a');
  oval(ctx, 7.2, -4.8, 1.45, 1.45,'#384e69');
  polygon(ctx, [[1.9, 3], [1.9, 0.7], [4.2, -1.1], [5.4, 0.1], [7.3, -2], [9, 0.2], [9, 1.2]], '#7da69b');
  polygon(ctx, [[-0.65, 4.2], [0.65, 3.7], [1, 10.6], [-0.05, 9.85], [-1, 10.5]], '#b95850');
}

function drawCup(ctx, item) {
  const china = item.appearance?.shape === 'teacup';
  const glaze = china ? '#fbefd5' : item.color;
  ctx.translate(-1.4, 0);
  // Stroke the handle first so the hole stays open against any floor or carrier.
  ctx.beginPath(); ctx.moveTo(4.8, -4.2);
  ctx.bezierCurveTo(12, -7.3, 13.6, -2.4, 9.8, 1.5);
  ctx.quadraticCurveTo(7.4, 4.2, 4.3, 3.2);
  stroke(ctx, INK, china ? 3.65 : 4.6);
  stroke(ctx, glaze, china ? 1.9 : 2.65);
  if (china) oval(ctx, -1.6, 7.35, 4.45, 1.7, item.color, INK, 0.95);
  ctx.beginPath(); ctx.moveTo(-9.7, -4.6);
  if (china) {
    ctx.bezierCurveTo(-9.5, 0.1, -7.8, 5.5, -3.7, 6.8);
    ctx.bezierCurveTo(2.1, 8.7, 5.8, 3.2, 6.7, -4.6);
  } else {
    ctx.lineTo(-8.75, 4); ctx.bezierCurveTo(-8.2, 9.5, 4.5, 10.4, 5.6, 4.6); ctx.lineTo(6.25, -4.6);
  }
  ctx.closePath(); shadedFace(ctx, glaze);
  ctx.beginPath(); ctx.moveTo(3, -1.9); ctx.quadraticCurveTo(4, 3.8, 0.2, 6.9);
  ctx.quadraticCurveTo(5, 6.8, 5.8, -2.4); ctx.closePath(); paint(ctx, SHADE);
  if (china) {
    ctx.beginPath(); ctx.moveTo(-5.5, 1.1); ctx.quadraticCurveTo(-2.8, 4.9, 2.6, 2.3); stroke(ctx,'#49677c', 0.85);
    oval(ctx, -4.2, 1.6, 1.35, 0.77,'#527a8a');
    oval(ctx, -1.25, 3, 1, 1.25,'#54768a');
    oval(ctx, 1.1, 1.95, 1.35, 0.8,'#54768a');
  } else {
    ctx.beginPath(); ctx.moveTo(-8, 3.4); ctx.quadraticCurveTo(-2.9, 6.7, 3.9, 4.5);
    stroke(ctx,'#fbefd2', 1.55);
    ctx.beginPath(); ctx.moveTo(-7.4, -0.6); ctx.lineTo(-7, 1.45); stroke(ctx, LIGHT, 1.4);
  }
  const rim = china ? 8.55 : 8.05;
  oval(ctx, -1.65, -4.6, rim, 4.75, china ? item.color : '#fff0cd', INK, 1.15);
  oval(ctx, -1.65, -4.65, rim - 1.4, 3.25,'#775a4d');
  ctx.beginPath(); ctx.moveTo(-7.65, -4.35);
  ctx.bezierCurveTo(-5.5, -1.4, 1.65, -1.1, 4.35, -4.55);
  ctx.bezierCurveTo(1.25, -3.5, -3.45, -6, -7.65, -4.35); ctx.closePath();
  paint(ctx, china ? '#dcc099' : '#c5a681');
}

function drawShoe(ctx, item) {
  ctx.beginPath(); ctx.moveTo(-10.4, -2.9);
  ctx.bezierCurveTo(-12.6, -0.8, -12, 3.8, -9.6, 5.1);
  ctx.bezierCurveTo(-3.5, 8, 7.2, 9.3, 11.2, 5.4);
  ctx.quadraticCurveTo(13, 3, 10.5, 1.25); ctx.closePath(); paint(ctx,'#eee3c9', INK, 1.35);
  ctx.beginPath(); ctx.moveTo(-11, 1.3); ctx.quadraticCurveTo(-11.7, -4.8, -9.45, -6.15);
  ctx.quadraticCurveTo(-6.3, -3.8, -4.6, -4.4); ctx.lineTo(-3.5, -7.15);
  ctx.quadraticCurveTo(-1.5, -8.25, 0.25, -5.5); ctx.lineTo(3.35, -2.9);
  ctx.bezierCurveTo(5.5, -0.7, 10.4, -1.2, 11.4, 2.1);
  ctx.bezierCurveTo(12, 6.6, 2.6, 6.3, -3.1, 4.7);
  ctx.quadraticCurveTo(-8.1, 3.8, -11, 1.3); ctx.closePath(); shadedFace(ctx, item.color, INK, 1.15);
  ctx.beginPath(); ctx.moveTo(-9.5, -5.1); ctx.quadraticCurveTo(-6.9, -2.8, -3.2, -5.6);
  ctx.quadraticCurveTo(-4.6, -0.5, -7.7, -1.8); ctx.quadraticCurveTo(-9.4, -2.5, -9.5, -5.1);
  paint(ctx,'#51454a');
  ctx.beginPath(); ctx.moveTo(-9.1, 0.5); ctx.quadraticCurveTo(-6.9, 2.9, -4.8, 2.9);
  ctx.lineTo(0.1, 0.8); ctx.lineTo(2.4, 1.6); ctx.lineTo(-3.3, 4.1); ctx.quadraticCurveTo(-8.8, 3.4, -9.1, 0.5); paint(ctx, SHADE);
  ctx.beginPath(); ctx.moveTo(4.5, -1.4); ctx.quadraticCurveTo(7.3, 1.3, 5.6, 4.6); stroke(ctx,'#83674d', 0.75);
  ctx.beginPath();
  for (const [x, y] of [[-2.45, -4.75], [-0.55, -3.05], [1.45, -1.65]]) {
    ctx.moveTo(x, y); ctx.lineTo(x - 1.9, y + 2.25);
  }
  stroke(ctx,'#694e46', 2.2); stroke(ctx,'#fff1d6', 1.3);
  ctx.beginPath(); ctx.moveTo(6.7, 0.05); ctx.quadraticCurveTo(9.2, 0.15, 10, 1.65); stroke(ctx, LIGHT, 0.9);
}

function drawOxford(ctx, item) {
  ctx.rotate(0.18);
  // The stacked heel and the gap beneath the instep give the sole its profile.
  ctx.beginPath();
  ctx.moveTo(-11.5, 0.1); ctx.lineTo(-11, 4.4); ctx.lineTo(-6.4, 5.5);
  ctx.lineTo(-5.6, 3.55); ctx.quadraticCurveTo(-3.4, 3.1, 0.7, 5.25);
  ctx.bezierCurveTo(5.1, 7.25, 11.8, 5.95, 12.25, 2.65);
  ctx.quadraticCurveTo(12.5, 1.6, 10.5, 0.65); ctx.closePath();
  paint(ctx, '#493632', INK, 1.15);
  ctx.beginPath(); ctx.moveTo(-10.6, 2.8); ctx.lineTo(-6.9, 3.7);
  stroke(ctx, '#b48a65', 0.7);

  ctx.beginPath(); ctx.moveTo(-11.25, 1);
  ctx.bezierCurveTo(-11.75, -1.7, -11.25, -5.9, -9.5, -6.1);
  ctx.bezierCurveTo(-7.1, -5.05, -5, -4.75, -3.1, -7.15);
  ctx.quadraticCurveTo(-1.7, -8.15, -0.45, -6.35);
  ctx.bezierCurveTo(1.9, -2.95, 4.2, -2.4, 7.1, -1.85);
  ctx.bezierCurveTo(13.6, -0.7, 13.35, 3.5, 8.55, 4.95);
  ctx.bezierCurveTo(2.3, 6.65, -1.15, 2.25, -6.5, 2.45);
  ctx.quadraticCurveTo(-9.2, 2.7, -11.25, 1); ctx.closePath();
  shadedFace(ctx, item.color);

  // The cream leather meets the oxblood toe in the W-shaped wingtip seam.
  ctx.beginPath(); ctx.moveTo(-8.5, -3.95);
  ctx.quadraticCurveTo(-5.3, -3.35, -2.6, -6.9);
  ctx.quadraticCurveTo(-1.65, -7.5, -0.6, -5.9);
  ctx.quadraticCurveTo(1.2, -3.25, 4.15, -2.15);
  ctx.lineTo(2.1, -1.6); ctx.quadraticCurveTo(4.15, -0.7, 5.6, 0.65);
  ctx.quadraticCurveTo(3.15, 1.05, 1.95, 2.55); ctx.lineTo(3.3, 4.65);
  ctx.quadraticCurveTo(-1.15, 2.4, -5.1, 2.05);
  ctx.quadraticCurveTo(-5.5, -1.15, -8.5, -3.95); ctx.closePath();
  shadedFace(ctx, '#e9cba6', '#6a4141', 0.65);
  ctx.beginPath(); ctx.moveTo(-10, -4.65);
  ctx.quadraticCurveTo(-9.3, -5.55, -7.5, -4.95);
  ctx.quadraticCurveTo(-5.7, -4.1, -3.85, -5.65);
  ctx.bezierCurveTo(-4.65, -2.95, -8.55, -1.6, -10, -4.65); ctx.closePath();
  paint(ctx, '#513438', '#d3a67e', 0.7);
  ctx.beginPath();
  for (const [x, y] of [[-3.2, -5.2], [-1.85, -3.95], [-0.45, -2.7]]) {
    ctx.moveTo(x - 0.45, y + 0.65); ctx.lineTo(x + 1.25, y - 0.45);
  }
  stroke(ctx, '#443238', 0.95);
  for (const [x, y] of [[3.7, -1.55], [4.85, -0.75], [6.35, 0.65], [4.75, 1.6], [3.2, 2.6]]) {
    oval(ctx, x, y, 0.28, 0.28, '#f3c399');
  }
  ctx.beginPath(); ctx.moveTo(7.05, -0.65); ctx.quadraticCurveTo(9.5, -0.45, 10.2, 0.7);
  stroke(ctx, '#e5aaa0', 0.9);
}

function drawTowel(ctx, item) {
  ctx.beginPath(); ctx.moveTo(-8.4, -8.8); ctx.quadraticCurveTo(-2, -10.4, 8.6, -8);
  ctx.lineTo(10.15, 7.6); ctx.quadraticCurveTo(8.8, 10.45, 4.5, 9.25);
  ctx.quadraticCurveTo(-1, 8, -5.8, 10); ctx.quadraticCurveTo(-8.6, 10.8, -9.4, 8);
  ctx.closePath(); paint(ctx, item.color, INK); paint(ctx, SHADE);
  ctx.beginPath(); ctx.moveTo(-8.5, -8.9); ctx.quadraticCurveTo(-6.4, -11.25, -2.9, -10.25);
  ctx.quadraticCurveTo(2.55, -8.65, 7.4, -10.1); ctx.quadraticCurveTo(9.2, -10.4, 8.6, -8.1);
  ctx.lineTo(6.7, 5.9); ctx.quadraticCurveTo(5.8, 8.6, 2.7, 7.8);
  ctx.quadraticCurveTo(-3, 6, -7.4, 8.55); ctx.quadraticCurveTo(-10.2, 10.1, -10, 7.4);
  ctx.closePath(); shadedFace(ctx, item.color, INK, 1.1);
  ctx.beginPath(); ctx.moveTo(-9.45, 3.55); ctx.quadraticCurveTo(-5.1, 0.9, 0.9, 3);
  ctx.quadraticCurveTo(4.45, 4.15, 6.9, 2.7); stroke(ctx,'#fff0d8', 1.8);
  ctx.beginPath(); ctx.moveTo(-9.5, 6); ctx.quadraticCurveTo(-4.85, 3.25, 0.65, 5.25);
  ctx.quadraticCurveTo(4, 6.35, 6.5, 5); stroke(ctx,'#995f75', 0.8);
  ctx.beginPath(); ctx.moveTo(-6.5, -7.9); ctx.quadraticCurveTo(-4.2, -5.5, -5.7, -1.1);
  ctx.moveTo(6.15, -7.4); ctx.quadraticCurveTo(4.2, -5.8, 4, -3.25); stroke(ctx, LIGHT, 1.15);
  ctx.beginPath();
  for (const [x, y] of [[-7.6, 8.7], [-5.5, 8], [-3.2, 7.7], [0.6, 7.6], [2.9, 8.2]]) {
    ctx.moveTo(x, y); ctx.lineTo(x - 0.35, y + 1.15);
  }
  stroke(ctx,'#f6c9c9', 0.85);
}

function drawVacuum(ctx, item) {
  // Copper wand, clear bin and purple filter/head on Pa's cordless hoover.
  ctx.beginPath(); ctx.moveTo(-2.1, 7.7); ctx.lineTo(0.75, -4.95);
  stroke(ctx, INK, 2.9); stroke(ctx,'#ce8051', 1.7);
  rounded(ctx, -8.4, 6.9, 13.9, 4.15, 1.3,'#816393', INK, 1);
  rounded(ctx, -7.55, 8.3, 11.6, 1.55, 0.65,'#5596a4');
  ctx.beginPath(); ctx.moveTo(-5.4, 8.45); ctx.lineTo(-3.5, 9.65);
  ctx.moveTo(-0.8, 8.45); ctx.lineTo(1.1, 9.65); stroke(ctx,'#dfb298', 0.85);
  rounded(ctx, -3.4, 5.8, 3.35, 2.35, 0.8,'#66737a', INK, 0.7);
  polygon(ctx, [[2.2, -6], [6.45, -4.4], [5.7, -0.6], [3.9, -0.8], [4.6, -3.4], [1.8, -3.9]], '#59646c', INK, 0.8);
  polygon(ctx, [[-3.1, -5.7], [2.5, -5], [1.45, -0.7], [-3.5, -1.85]], '#c2d2cd', INK, 0.85);
  ctx.beginPath(); ctx.moveTo(-2.25, -4.3); ctx.lineTo(-2.55, -2.45); stroke(ctx,'#fcf5de', 1);
  ctx.beginPath(); ctx.arc(0.6, -5.55, 2.95, 0, Math.PI * 2); paint(ctx, item.color, INK, 0.95);
  ctx.beginPath(); ctx.arc(-3.15, -5.8, 2.2, 0, Math.PI * 2); paint(ctx,'#8f68a9', INK, 0.85);
  ctx.beginPath(); ctx.moveTo(-4.05, -6.15); ctx.lineTo(-2.6, -7); stroke(ctx,'#d6b5df', 0.8);
  rounded(ctx, 1.8, -7.7, 2.7, 1.35, 0.5,'#da735e');
}

const ARTWORK = {
  book: drawBook, storybook: drawStorybook, magazine: drawMagazine,
  shoe: drawShoe, oxford: drawOxford, mug: drawCup, teacup: drawCup,
  towel: drawTowel, 'cordless-vacuum': drawVacuum,
};

export function drawTidyItem(ctx, item, size) {
  const appearance = item.appearance;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (appearance?.shape === 'parts') {
    for (const part of appearance.parts) {
      ctx.beginPath();
      if (part.shape === 'circle') ctx.arc(part.x * size, part.y * size, part.radius * size, 0, Math.PI * 2);
      else ctx.rect(part.x * size, part.y * size, part.width * size, part.height * size);
      paint(ctx, part.color ?? item.color, appearance.outline ?? '#1b607f', 2);
    }
  } else if (appearance?.shape === 'box') {
    const w = size * appearance.width, h = size * appearance.height;
    ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h);
    paint(ctx, item.color, appearance.outline ?? '#1b607f', 2);
  } else {
    ctx.scale(size / 12, size / 12);
    const draw = ARTWORK[appearance?.shape] ?? ARTWORK[item.type];
    if (draw) draw(ctx, item);
    else rounded(ctx, -12, -6.9, 24, 13.8, 1, item.color, appearance?.outline ?? INK, 1.5);
  }
  ctx.restore();
}

const BRICK_ANGLES = [-0.27, 0.23, -0.05, 0.68, -0.61, 0.39];

export function drawLegoBrick(ctx, piece, index) {
  ctx.save();
  ctx.translate(piece.x, piece.y);
  ctx.rotate(BRICK_ANGLES[index % BRICK_ANGLES.length]);
  ctx.lineJoin = 'round';
  ctx.fillStyle = piece.colour; ctx.fillRect(-6, -3.1, 12, 8);
  ctx.fillStyle = SHADE; ctx.fillRect(-6, 1.55, 12, 3.35);
  polygon(ctx, [[4.65, -2.9], [6, -3.1], [6, 4.9], [4.65, 1.55]], 'rgba(38,36,51,.19)');
  ctx.strokeStyle = '#3e3540'; ctx.lineWidth = 0.85; ctx.strokeRect(-6, -3.1, 12, 8);
  ctx.beginPath(); ctx.moveTo(-5.3, 1.25); ctx.lineTo(4.55, 1.25); stroke(ctx, LIGHT, 0.55);
  for (const x of [-2.9, 2.45]) {
    ctx.beginPath(); ctx.moveTo(x - 1.95, -2.75); ctx.lineTo(x - 1.95, -1.25);
    ctx.bezierCurveTo(x - 1.95, 0.45, x + 1.95, 0.45, x + 1.95, -1.25);
    ctx.lineTo(x + 1.95, -2.75); ctx.closePath(); paint(ctx, piece.colour, '#55434b', 0.6); paint(ctx, SHADE);
    oval(ctx, x, -2.75, 1.95, 1.25, piece.colour, '#594850', 0.5);
    ctx.beginPath(); ctx.moveTo(x - 1.1, -2.9); ctx.quadraticCurveTo(x - 0.65, -3.55, x + 0.35, -3.5);
    stroke(ctx, LIGHT, 0.7);
  }
  ctx.restore();
}
