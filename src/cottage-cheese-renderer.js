import { COTTAGE_CHEESE, cottageLickWave } from './cottage-cheese.js?v=3-heaped-pot';

function oval(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

// The same green-banded pot travels from Master's hands to the counter to the floor.
export function drawCheesePot(ctx, x, y, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#e9ece3'; ctx.strokeStyle = '#334b44'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(13, -8);
  ctx.lineTo(10, 9); ctx.quadraticCurveTo(0, 15, -10, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4c8265'; ctx.fillRect(-10, -2, 20, 5);
  oval(ctx, 0, -8, 14.5, 5, '#334b44');
  oval(ctx, 0, -8, 12, 3.4, '#fbf0cb');
  oval(ctx, -5, -9, 3, 1.8, '#fffbed', -0.2);
  oval(ctx, 4, -8, 3.2, 1.8, '#fffbed', 0.3);
  ctx.strokeStyle = '#b49c51'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-1, -7); ctx.quadraticCurveTo(0, -10, 3, -9);
  ctx.quadraticCurveTo(6, -7, 7, -10); ctx.stroke();
  ctx.restore();
}

export function drawKitchenSpill(ctx, spill, mistress) {
  const first = spill?.patches[0];
  if (!first) return;
  const tip = Math.min(1, spill.age / COTTAGE_CHEESE.tipSeconds);
  ctx.save();
  for (const [i, patch] of spill.patches.entries()) {
    const spread = Math.min(1, Math.max(0, (tip - 0.16 - i * 0.09) * 3));
    if (!patch.remaining || !spread) continue;
    ctx.save();
    ctx.translate(first.x + (patch.x - first.x) * spread, first.y + (patch.y - first.y) * spread);
    ctx.rotate(i * 1.9);
    // Limit the footprint on cramped edited floors where several portions share a spot.
    const fullSize = Math.min(1.55, Math.sqrt(patch.amount / 1.65));
    const size = spread * fullSize * (0.25 + 0.75 * Math.sqrt(patch.remaining / patch.amount));
    ctx.scale(size, size);
    ctx.fillStyle = '#e6d9aa'; ctx.strokeStyle = '#a08e69'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-18, -3);
    ctx.bezierCurveTo(-21, -12, -8, -7, -3, -10);
    ctx.bezierCurveTo(7, -15, 7, -7, 15, -7);
    ctx.bezierCurveTo(25, -6, 13, -1, 19, 3);
    ctx.bezierCurveTo(24, 10, 7, 6, 3, 10);
    ctx.bezierCurveTo(-4, 15, -6, 6, -15, 8);
    ctx.bezierCurveTo(-24, 8, -14, 1, -18, -3);
    ctx.fill(); ctx.stroke();
    oval(ctx, 23, -8, 2.8, 1.6, '#eee2b8', 0.3);
    oval(ctx, -23, 4, 3.2, 2, '#f3e8c7', -0.6);
    for (let n = 0; n < 14; n++) {
      const a = n * 2.4 + i, r = Math.sqrt(n) * 3.7;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.63;
      oval(ctx, x, y + 0.8, 3.2, 2.2, '#c8b995', a);
      oval(ctx, x, y, 3.1, 2.1, '#fff9df', a);
      if (n % 2) {
        ctx.strokeStyle = '#aa974b';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x - 5, y + 3);
        ctx.bezierCurveTo(x - 1, y + 3, x - 2, y - 5, x + 3, y - 2);
        ctx.quadraticCurveTo(x + 6, y + 1, x + 8, y - 3); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Mistress knocks the pot off the counter. The soup stays on the hob.
  const end = { x: first.x - 14, y: first.y - 8 };
  const from = mistress.potCounter;
  drawCheesePot(ctx, from.x + (end.x - from.x) * tip,
    from.y + (end.y - from.y) * tip - Math.sin(tip * Math.PI) * 16, tip * 1.75);
  ctx.restore();
}

export function drawCheeseMouthful(ctx, spill, player, mouth) {
  if (spill?.phase !== 'spilled' || (!spill.licking && !spill.retchRemaining && spill.queasiness < 0.02)) return;
  ctx.save();
  ctx.lineCap = 'round';
  if (spill.retchRemaining > 0) {
    const t = 1 - spill.retchRemaining / COTTAGE_CHEESE.retchSeconds;
    for (let i = 0; i < 5; i++) {
      const f = (t * 2.5 + i / 5) % 1;
      oval(ctx, mouth.x + (spill.sickPatch.x - mouth.x) * f,
        mouth.y + (spill.sickPatch.y - mouth.y) * f - Math.sin(f * Math.PI) * 10,
        2.5, 1.8, i % 2 ? '#fff5d4' : '#b3a35a');
    }
  } else if (spill.licking) {
    const t = (1 + cottageLickWave(spill)) / 2;
    const dx = spill.licking.x - mouth.x, dy = spill.licking.y - mouth.y;
    const f = Math.min(1, (4 + 10 * t) / (Math.hypot(dx, dy) || 1));
    ctx.strokeStyle = '#ef8f9f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(mouth.x, mouth.y);
    ctx.lineTo(mouth.x + dx * f, mouth.y + dy * f); ctx.stroke();
  }
  ctx.fillStyle = '#372d27'; ctx.fillRect(player.x - 21, player.y + 26, 42, 7);
  ctx.fillStyle = spill.warned ? '#ffab65' : '#bad88a';
  ctx.fillRect(player.x - 20, player.y + 27, 40 * spill.queasiness, 5);
  ctx.restore();
}
