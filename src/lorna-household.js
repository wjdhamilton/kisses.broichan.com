import { COTTAGE_CHEESE } from './cottage-cheese.js?v=3-heaped-pot';
import { LEVEL_DATA } from './level-data.js?v=127-f05-collision';

// Provisional, grounded in the design's cooking/preparing-for-visitors activity.
// The saucepan decorates the applied hob; this module adds no furniture or walls.
export const LORNA_HOUSEHOLD_TASK = Object.freeze({
  id: 'stirring-soup-for-visitors',
  label: 'Cooking',
  description: 'Mistress is stirring a saucepan of soup for the arriving visitors.',
  provisional: true,
});

export function createLornaHousehold({ fixedFixtures = LEVEL_DATA.layers.fixedFixtures, position, facing } = {}) {
  const hob = fixedFixtures.find(fixture => fixture.id === 'kitchen-west-hob-run')
    ?? fixedFixtures.find(fixture => fixture.worktopFeature === 'hob');
  if (!hob?.rect) return null;
  const rect = hob.rect;
  const angle = (hob.rotationDegrees ?? 0) * Math.PI / 180;
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  const centre = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const offset = rect.width / 2 + 22;
  const preferredPosition = { x: centre.x + cosine * offset, y: centre.y + sine * offset };
  const saucepanOffset = Math.min(rect.width * 0.22, 8);
  const potOffset = Math.min(24, rect.height * 0.3);
  return {
    id: 'lorna-household', label: 'Mistress', radius: 16,
    ...preferredPosition, ...position,
    facing: facing ?? { x: -cosine, y: -sine },
    preferredPosition,
    saucepan: { x: centre.x + cosine * saucepanOffset, y: centre.y + sine * saucepanOffset },
    potCounter: { x: centre.x + cosine * saucepanOffset + sine * potOffset,
      y: centre.y + sine * saucepanOffset - cosine * potOffset },
    fixtureId: hob.id,
    task: LORNA_HOUSEHOLD_TASK,
    mode: 'cooking', moving: false,
  };
}

function ellipse(context, x, y, rx, ry, fill, stroke = '#3a3540') {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  if (stroke) { context.strokeStyle = stroke; context.stroke(); }
}

function line(context, points, color, width) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function drawMistressSpeech(context, lorna) {
  const speech = lorna.kitchenSpeech ?? (lorna.fartReaction?.remaining > 0 ? lorna.fartReaction : lorna.furnitureRebuke);
  if (!(speech?.remaining > 0) || !speech.text) return;
  context.font = '700 10px system-ui, sans-serif';
  const lines = [];
  let current = '';
  for (const word of speech.text.split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (current && context.measureText(next).width > 155) {
      lines.push(current); current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  const width = Math.max(30, ...lines.map(text => context.measureText(text).width)) + 14;
  const height = lines.length * 13 + 9;
  const bottom = lorna.y - 31;
  // Master stands above Mistress at the hob. Point her kitchen lines to her
  // face from the side so the bubble never makes him appear to be speaking.
  const centreX = lorna.kitchenSpeech ? lorna.x - 25 - width / 2 : lorna.x;
  const tailX = lorna.kitchenSpeech ? centreX + width / 2 - 10 : centreX;
  context.fillStyle = '#fff9ef';
  context.strokeStyle = '#293644';
  context.lineWidth = 1.3;
  context.beginPath();
  context.roundRect(centreX - width / 2, bottom - height, width, height, 5);
  context.fill(); context.stroke();
  context.beginPath();
  context.moveTo(tailX - 4, bottom);
  context.lineTo(lorna.kitchenSpeech ? lorna.x - 9 : lorna.x, bottom + (lorna.kitchenSpeech ? 19 : 5));
  context.lineTo(tailX + 4, bottom);
  context.fill(); context.stroke();
  context.fillStyle = '#273444';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  lines.forEach((text, index) => context.fillText(text, centreX, bottom - height + 11 + 13 * index));
}

export function drawLornaHousehold(context, { lorna, time = 0, spill } = {}) {
  if (!lorna) return;
  const angle = Math.atan2(lorna.facing.y, lorna.facing.x);
  const saucepan = lorna.saucepan;
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 1.5;
  ellipse(context, lorna.x, lorna.y + 4, 19, 14, 'rgba(26,34,44,0.2)', null);
  context.save();
  context.translate(lorna.x, lorna.y);
  context.rotate(angle);
  ellipse(context, -10, -7, 5, 3.5, '#493e50');
  ellipse(context, -10, 7, 5, 3.5, '#493e50');
  ellipse(context, -1, 0, 12, 14, '#cc9563');
  // A cream apron reads at the overhead scale, separate from Grandma's skirt.
  context.fillStyle = '#f8e6c7';
  context.beginPath();
  context.moveTo(3, -9); context.lineTo(3, 9);
  context.lineTo(-9, 11); context.lineTo(-9, -11);
  context.closePath(); context.fill(); context.stroke();
  line(context, [[-2, -11], [12, -15], [22, -8]], '#cc9563', 5);
  const bump = spill?.phase === 'spilled' && spill.age < COTTAGE_CHEESE.tipSeconds
    ? Math.sin(Math.PI * spill.age / COTTAGE_CHEESE.tipSeconds) : 0;
  const handX = 22 - 17 * bump, handY = 7 + 16 * bump;
  line(context, [[-2, 11], [12, 15], [handX, handY]], '#cc9563', 5);
  ellipse(context, 22, -8, 3, 3, '#efc6a7');
  ellipse(context, handX, handY, 3, 3, '#efc6a7');
  ellipse(context, 7, 0, 8, 7, '#efc6a7');
  ellipse(context, 3, 0, 6, 7.5, '#754c37');
  ellipse(context, -3, 0, 4.5, 5.5, '#754c37');
  ellipse(context, 14, 0, 2.3, 2.5, '#efc6a7');
  context.restore();

  // The pot stays on the applied worktop, even after furniture is moved/rotated.
  const panAngle = angle + Math.PI / 2;
  line(context, [[saucepan.x, saucepan.y],
    [saucepan.x + Math.cos(panAngle) * 21, saucepan.y + Math.sin(panAngle) * 21]], '#273540', 5);
  context.lineWidth = 2;
  ellipse(context, saucepan.x, saucepan.y, 11, 11, '#a6b5c0', '#273540');
  ellipse(context, saucepan.x, saucepan.y, 8, 8, '#d8a364', '#845f39');
  const stir = time * 2.8;
  const spoon = { x: saucepan.x + Math.cos(stir) * 5, y: saucepan.y + Math.sin(stir) * 5 };
  const hand = { x: lorna.x + Math.cos(angle) * 22 + Math.sin(angle) * 8,
    y: lorna.y + Math.sin(angle) * 22 - Math.cos(angle) * 8 };
  line(context, [[hand.x, hand.y], [spoon.x, spoon.y]], '#b88550', 2.5);
  ellipse(context, spoon.x, spoon.y, 2, 2, '#ead6a9', null);
  for (let plume = 0; plume < 2; plume += 1) {
    const lift = (time * 8 + plume * 10) % 20;
    context.globalAlpha = (1 - lift / 20) * 0.7;
    line(context, [[saucepan.x - 4 + plume * 8, saucepan.y - 10 - lift],
      [saucepan.x - 2 + plume * 8, saucepan.y - 15 - lift]], '#faf1de', 2);
  }
  context.globalAlpha = 1;
  context.font = '800 10px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const spilled = spill?.phase === 'spilled' || spill?.phase === 'clean';
  const label = spilled ? spill.age < 3 ? 'OH! HIS SUPPER!' : 'MISTRESS' : 'MISTRESS · COOKING';
  const labelY = lorna.y + (spilled ? -39 : 25);
  const width = context.measureText(label).width + 12;
  context.fillStyle = '#6c452e';
  context.beginPath();
  context.roundRect(lorna.x - width / 2, labelY, width, 18, 4);
  context.fill();
  context.fillStyle = '#fff5df';
  context.fillText(label, lorna.x, labelY + 9);
  context.font = '700 9px system-ui, sans-serif';
  if (!spilled) context.fillText('Soup for the visitors', lorna.x, lorna.y + 51);
  drawMistressSpeech(context, lorna);
  context.restore();
}
