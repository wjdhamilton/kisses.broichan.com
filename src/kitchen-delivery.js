import { drawJames } from './james-renderer.js?v=16-kitchen-delivery';
import { drawLornaHousehold } from './lorna-household.js?v=7-counter-pot';
import { drawCheesePot } from './cottage-cheese-renderer.js?v=3-heaped-pot';

export const MASTER_DINNER_LINE = "I've made us a big pot of cottage cheese and saurkraut to go with dinner!";
export const KITCHEN_DELIVERY = Object.freeze({
  announce: 1.25, atCounter: 2.15, lower: 4.9, placed: 5.6, leave: 6.15, end: 7.9,
});

// An overhead story close-up. These are picture coordinates, independent of the
// live household's furniture placements, carried items and navigation routes.
const counterPot = { x: 73, y: 103 };
const mistress = { x: 106, y: 156, facing: { x: -1, y: 0 }, saucepan: { x: 72, y: 157 } };
const dinner = [{ id: 'dinner-pot' }];
const fraction = (t, start, end) => Math.max(0, Math.min(1, (t - start) / (end - start)));

export function kitchenDeliveryPose(time) {
  const { atCounter, lower, placed, leave, end } = KITCHEN_DELIVERY;
  const departing = time >= leave;
  const progress = departing ? 1 - fraction(time, leave, end) : fraction(time, 0, atCounter);
  const x = 390 - 280 * progress, y = 103;
  const carrying = time < placed;
  const lowering = fraction(time, lower, placed);
  return {
    master: { x, y, mode: 'kitchen-delivery', facing: { x: departing ? 1 : -1, y: 0 },
      travelledDistance: 280 * progress, moving: time < atCounter || departing,
      carryingId: carrying ? dinner[0].id : null,
      speech: MASTER_DINNER_LINE, speechRemaining: time >= KITCHEN_DELIVERY.announce && time < placed ? 1 : 0 },
    pot: carrying ? { x: x - 20 + (counterPot.x - x + 20) * lowering,
      y: y - 4 * Math.sin(Math.PI * lowering) } : counterPot,
  };
}

export function drawKitchenDelivery(ctx, { width, height, ratio }, time) {
  const w = 360, h = 218;
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#17232c'; ctx.fillRect(0, 0, width, height);
  const scale = Math.min((width - 24) / w, height * 0.66 / h, 2.65);
  ctx.translate((width - w * scale) / 2, (height - h * scale) / 2);
  ctx.scale(scale, scale);
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.fillStyle = '#ac7b62'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#bd9076'; ctx.lineWidth = 0.8;
  for (let y = 0; y < h; y += 20) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y);
    for (let x = y % 40 ? 20 : 0; x < w; x += 40) { ctx.moveTo(x, y); ctx.lineTo(x, y + 20); }
    ctx.stroke();
  }
  // The east doorway stays open as he enters and leaves. The worktop occupies
  // the west wall, with the cheese pot and Mistress's saucepan side by side.
  ctx.fillStyle = '#393f40'; ctx.fillRect(0, 0, w, 6); ctx.fillRect(0, h - 6, w, 6);
  ctx.fillRect(0, 0, 7, h); ctx.fillRect(w - 8, 0, 8, 72); ctx.fillRect(w - 8, 136, 8, h - 136);
  ctx.fillStyle = '#d8caba'; ctx.strokeStyle = '#494849'; ctx.lineWidth = 2;
  ctx.fillRect(7, 31, 80, 158); ctx.strokeRect(7, 31, 80, 158);
  ctx.fillStyle = '#45494a'; ctx.fillRect(21, 138, 60, 41);
  ctx.strokeStyle = '#bbb5a9'; ctx.lineWidth = 1.6;
  for (const y of [149, 168]) {
    ctx.beginPath(); ctx.arc(35, y, 7, 0, 2 * Math.PI); ctx.stroke();
  }
  const { master, pot } = kitchenDeliveryPose(time);
  drawLornaHousehold(ctx, { lorna: mistress, time });
  drawJames(ctx, { james: master, items: dinner, time });
  drawCheesePot(ctx, pot.x, pot.y);
  ctx.restore();
}
