// Provisional greybox close-up. The simulation has ended; this is a comic
// overlay, so no actor is teleported through the house to stage the kiss.
export function drawKissesEnding(ctx, width, height, elapsed = 0) {
  const x = width / 2, y = height / 2;
  const sway = Math.sin(elapsed * 12) * 5;
  const tongue = 14 + (Math.sin(elapsed * 17) + 1) * 5;
  ctx.save();
  ctx.fillStyle = 'rgba(13, 16, 30, 0.84)';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(x, y);
  ctx.fillStyle = '#f4dcdf';
  ctx.beginPath(); ctx.roundRect(-170, -145, 340, 270, 20); ctx.fill();
  ctx.fillStyle = '#d6a981';
  ctx.beginPath(); ctx.ellipse(-53 + sway, -6, 48, 57, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#754c37';
  ctx.beginPath(); ctx.arc(-56 + sway, -22, 47, Math.PI, Math.PI * 1.94); ctx.lineTo(-8 + sway, -17); ctx.fill();
  ctx.fillStyle = '#f8e6c7';
  ctx.beginPath(); ctx.ellipse(-67 + sway, 70, 55, 37, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b77537';
  ctx.beginPath(); ctx.ellipse(62 - sway, 9, 51, 48, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#95572d';
  ctx.beginPath(); ctx.ellipse(94 - sway, 28, 18, 29, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dca85e';
  ctx.beginPath(); ctx.ellipse(16 - sway, 21, 33, 20, -0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#47372b';
  ctx.beginPath(); ctx.ellipse(-9 - sway, 13, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Several alternating, conspicuously pink tongues make the frantic kiss
  // legible even from the normal overhead game viewport.
  ctx.lineCap = 'round';
  for (let index = 0; index < 4; index += 1) {
    const fromLorna = index % 2 === 0;
    const y = 14 + index * 10;
    ctx.strokeStyle = fromLorna ? '#e64f7e' : '#f39bac';
    ctx.lineWidth = index < 2 ? 8 : 6;
    ctx.beginPath();
    ctx.moveTo((fromLorna ? -18 + sway : 18 - sway), y);
    ctx.quadraticCurveTo(Math.sin(elapsed * 13 + index) * 6, y + (fromLorna ? -9 : 9),
      fromLorna ? tongue : -tongue, y + (fromLorna ? 3 : -3));
    ctx.stroke();
  }
  ctx.fillStyle = '#d34e75';
  for (let i = 0; i < 3; i += 1) {
    const heartX = -45 + i * 44 + Math.sin(elapsed * 4 + i) * 4;
    const heartY = -78 - ((elapsed * 26 + i * 20) % 38);
    ctx.font = `${18 + i * 2}px system-ui, sans-serif`;
    ctx.fillText('♥', heartX, heartY);
  }
  ctx.fillStyle = '#503640'; ctx.textAlign = 'center';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText('HOUSE TIDY — KISSES!', 0, -111);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Mistress and Broichan cannot stop kissing.', 0, 95);
  ctx.fillText('Press Shift+R to play again.', 0, 116);
  ctx.restore();
}
