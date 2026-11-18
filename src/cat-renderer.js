import { activeCatFurnitureSpot, catRenderPoint, isCatBusyInBedroom } from './cat-system.js?v=20-character-fart';
import { catOccludingFurniture } from './cat-occlusion.js?v=9-character-fart';

export function catVisualSignature(cat) {
  return `${cat.coat}|${cat.secondaryCoat}|${cat.marking}|${cat.markingStyle}`;
}

function drawCatSpeech(context, cat) {
  if (!(cat.speechRemaining > 0) || !cat.speech) return;
  context.font = '700 8px system-ui, sans-serif';
  const width = context.measureText(cat.speech).width + 10;
  context.fillStyle = 'rgba(14, 22, 31, 0.92)';
  context.beginPath();
  context.roundRect(-width / 2, -43, width, 16, 5);
  context.fill();
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(cat.speech, 0, -35);
}

function ellipse(context, x, y, rx, ry, fill, angle = 0) {
  context.fillStyle = fill;
  context.beginPath();
  context.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  context.fill();
}

function drawCatBody(context, cat, { resting, moving, time }) {
  const outline = '#0e1318';
  const tuxedo = cat.markingStyle === 'tuxedo';
  const stride = moving ? Math.sin(time * 12 + cat.x * 0.03) * 2 : 0;
  const tailSway = moving ? Math.sin(time * 6) * 2 : 0;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  // The tail grows from the haunches and curls beside a resting cat.
  context.beginPath(); context.moveTo(-10, 1);
  if (resting) {
    context.bezierCurveTo(-21, 2, -20, 13, -7, 11);
    context.quadraticCurveTo(-2, 10, -1, 8);
  } else {
    context.bezierCurveTo(-19, 1, -21, -8 + tailSway, -24, -7 + tailSway);
  }
  context.strokeStyle = outline; context.lineWidth = 4.5; context.stroke();
  context.strokeStyle = cat.coat; context.lineWidth = 3.2; context.stroke();

  // Small lateral paws tuck under the chest when resting.
  for (const side of [-1, 1]) {
    const foot = tuxedo ? cat.secondaryCoat : cat.coat;
    ellipse(context, -7 - side * stride, side * 6, 3.3, 2.3, cat.coat);
    ellipse(context, resting ? 7 : 8 + side * stride, side * 6.2,
      resting ? 3 : 3.8, 2, foot);
  }

  // Rounded haunches, a narrower waist and tapered shoulders. These are
  // visual changes only; the physical cat and its perch do not move.
  context.fillStyle = cat.coat; context.strokeStyle = outline; context.lineWidth = 0.85;
  context.beginPath(); context.moveTo(-12, -3);
  context.bezierCurveTo(-13, -8, -6, -9.5, -1, -7);
  context.bezierCurveTo(3, -5.5, 7, -7.5, 10, -4.5);
  context.quadraticCurveTo(13, 0, 10, 4.5);
  context.bezierCurveTo(7, 7.5, 3, 5.5, -1, 7);
  context.bezierCurveTo(-6, 9.5, -13, 8, -12, -3);
  context.closePath(); context.fill(); context.stroke();
  ellipse(context, -3, -1, 8.8, 5.4, '#ffffff0c', -0.05);
  ellipse(context, -7, 0.5, 4.7, 5.7, '#00000012');
  if (tuxedo) ellipse(context, 6, 0, 5.5, 5.3, cat.secondaryCoat);

  // Overhead ears attach to opposite sides of the back of the skull.
  // Previously both ears were on the same side of the head.
  for (const side of [-1, 1]) {
    context.fillStyle = cat.coat; context.strokeStyle = outline;
    context.beginPath(); context.moveTo(4.6, side * 4);
    context.lineTo(5.8, side * 10.5);
    context.quadraticCurveTo(6.1, side * 11, 6.8, side * 10.3);
    context.lineTo(11.4, side * 5.4);
    context.closePath(); context.fill(); context.stroke();
    context.fillStyle = '#5c4248';
    context.beginPath(); context.moveTo(6.2, side * 5.6);
    context.lineTo(6.5, side * 8.8); context.lineTo(9.2, side * 6);
    context.closePath(); context.fill();
  }
  context.fillStyle = cat.coat;
  context.beginPath(); context.moveTo(5.4, -4.2);
  context.quadraticCurveTo(7.5, -7.4, 12, -6.3);
  context.quadraticCurveTo(16, -5.7, 18, -2.7);
  context.quadraticCurveTo(20, 0, 18, 2.7);
  context.quadraticCurveTo(16, 5.7, 12, 6.3);
  context.quadraticCurveTo(7.5, 7.4, 5.4, 4.2);
  context.quadraticCurveTo(3.7, 0, 5.4, -4.2);
  context.closePath(); context.fill(); context.stroke();
  ellipse(context, 9.8, -0.7, 4.5, 4.1, '#ffffff09');

  const muzzle = tuxedo ? cat.secondaryCoat : '#22272c';
  ellipse(context, 16.6, -1.35, 2.5, 2.1, muzzle);
  ellipse(context, 16.6, 1.35, 2.5, 2.1, muzzle);
  for (const side of [-1, 1]) {
    ellipse(context, 13.4, side * 3.35, 1.55, 0.95, '#bac77a', side * -0.3);
    ellipse(context, 13.7, side * 3.35, 0.35, 0.85, '#0b1012');
    context.strokeStyle = '#c3bcb27d'; context.lineWidth = 0.42;
    context.beginPath(); context.moveTo(17, side * 2.3); context.lineTo(21, side * 5.1);
    context.moveTo(17.5, side * 1.8); context.lineTo(22, side * 2.5); context.stroke();
  }
  context.fillStyle = '#a37479'; context.beginPath();
  context.moveTo(18.2, -1.1); context.lineTo(19.6, 0);
  context.lineTo(18.2, 1.1); context.closePath(); context.fill();
}

export function drawCat(context, { cat, time = 0, labels = true } = {}) {
  if (!cat) return;
  const renderPoint = catRenderPoint(cat);
  const angle = Math.atan2(cat.facing?.y ?? 0, cat.facing?.x ?? 1);
  const moving = cat.surface === 'floor'
    && ['wandering', 'socialising', 'returning-to-furniture'].includes(cat.mode) && !cat.waitingForRoute;
  const bounce = moving ? Math.sin(time * 13 + cat.x * 0.03) * 0.45 : 0;
  const resting = cat.surface === 'furniture' || cat.mode === 'resting'
    || cat.mode === 'cuddling-in-room' || isCatBusyInBedroom(cat);
  const warningScale = cat.warningRemaining > 0 || cat.reactionRemaining > 0
    ? 1 + Math.sin(time * 20) * 0.035 : 1;
  context.save(); context.translate(renderPoint.x, renderPoint.y + bounce);
  context.save(); context.rotate(angle); context.scale(warningScale, resting ? 0.94 : 1);
  drawCatBody(context, cat, { resting, moving, time });
  context.restore();
  if (!labels) { context.restore(); return; }
  context.font = '800 8px system-ui, sans-serif';
  context.fillStyle = '#f0f2f6';
  context.textAlign = 'center';
  context.textBaseline = 'bottom';
  context.fillText(cat.label.toUpperCase(), 0, -21);
  context.font = '700 7px system-ui, sans-serif';
  const furnitureSpot = activeCatFurnitureSpot(cat);
  const activity = cat.warningRemaining > 0
    ? 'CALL LUCY'
    : cat.waitingForRoute ? `WAITING · ${cat.blockedById ?? 'ROUTE'}`
      : cat.mode === 'cuddling-in-room' ? 'CUDDLING'
        : isCatBusyInBedroom(cat) ? 'BUSY IN LUCY’S ROOM'
          : cat.surface === 'furniture' ? `ON ${furnitureSpot?.label?.toUpperCase() ?? 'FURNITURE'}`
          : cat.mode === 'returning-to-furniture' ? 'FINDING A PERCH' : cat.mode.toUpperCase();
  context.fillText(activity, 0, -13);
  drawCatSpeech(context, cat);
  context.restore();
}

export function addFurniturePath(context, item) {
  const shape = item.rect ?? item.circle ?? item.ellipse;
  if (!shape) return;
  context.save();
  if (item.rotationDegrees) {
    const x = item.rect ? shape.x + shape.width / 2 : shape.x;
    const y = item.rect ? shape.y + shape.height / 2 : shape.y;
    context.translate(x, y);
    context.rotate(item.rotationDegrees * Math.PI / 180);
    context.translate(-x, -y);
  }
  if (item.rect && item.outline === 'triangle') {
    context.moveTo(shape.x, shape.y);
    context.lineTo(shape.x + shape.width, shape.y);
    context.lineTo(shape.x + shape.width / 2, shape.y + shape.height);
    context.closePath();
  } else if (item.rect) context.rect(shape.x, shape.y, shape.width, shape.height);
  else if (item.circle) context.arc(shape.x, shape.y, shape.radius, 0, Math.PI * 2);
  else context.ellipse(shape.x, shape.y, shape.radiusX, shape.radiusY, 0, 0, Math.PI * 2);
  context.restore();
}

export function drawCats(context, { system, time = 0, furnitureItems = [] } = {}) {
  if (!system) return;
  for (const cat of system.cats) {
    const occluders = catOccludingFurniture(cat, furnitureItems);
    context.save();
    for (const item of occluders) {
      // Intersect each complement separately. One even-odd path for every
      // piece would expose places where two higher surfaces overlap.
      context.beginPath();
      context.rect(-10000, -10000, 20000, 20000);
      addFurniturePath(context, item);
      context.clip('evenodd');
    }
    drawCat(context, { cat, time });
    context.restore();
  }
}
