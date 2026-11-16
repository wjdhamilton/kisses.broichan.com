import { activeCatFurnitureSpot, catRenderPoint, isCatBusyInBedroom } from './cat-system.js?v=17-busy-bedroom';
import { catOccludingFurniture } from './cat-occlusion.js?v=6-busy-bedroom';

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

function drawMarkings(context, cat) {
  context.fillStyle = cat.marking;
  context.strokeStyle = cat.marking;
  if (cat.markingStyle === 'tabby') {
    context.lineWidth = 2;
    for (const x of [-7, -2, 3]) {
      context.beginPath();
      context.moveTo(x, -7);
      context.lineTo(x + 2, -2);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(10, -5); context.lineTo(13, -1);
    context.moveTo(10, 3); context.lineTo(13, 1);
    context.stroke();
  } else if (cat.markingStyle === 'ginger-rings') {
    context.lineWidth = 2.2;
    for (const x of [-6, 0, 6]) {
      context.beginPath();
      context.arc(x, 0, 5.5, -0.95, 0.95);
      context.stroke();
    }
    context.fillStyle = cat.secondaryCoat;
    context.beginPath();
    context.ellipse(10.5, 1.5, 4.8, 3.4, 0, 0, Math.PI * 2);
    context.fill();
  } else if (cat.markingStyle === 'tuxedo') {
    context.fillStyle = cat.secondaryCoat;
    context.beginPath();
    context.ellipse(4, 0, 7.5, 5.5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(12, 0, 4.2, 5.2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-10, -7, 4, 3);
    context.fillRect(-10, 4, 4, 3);
  }
}

export function drawCat(context, { cat, time = 0 } = {}) {
  if (!cat) return;
  const renderPoint = catRenderPoint(cat);
  const angle = Math.atan2(cat.facing?.y ?? 0, cat.facing?.x ?? 1);
  const moving = cat.surface === 'floor'
    && ['wandering', 'socialising', 'returning-to-furniture'].includes(cat.mode) && !cat.waitingForRoute;
  const bounce = moving ? Math.sin(time * 13 + cat.x * 0.03) * 1.2 : 0;
  const resting = cat.surface === 'furniture' || cat.mode === 'resting'
    || cat.mode === 'cuddling-in-room' || isCatBusyInBedroom(cat);
  const restingScale = resting ? 0.9 : 1;
  const warningScale = cat.warningRemaining > 0 || cat.reactionRemaining > 0
    ? 1 + Math.sin(time * 20) * 0.05 : 1;
  context.save();
  context.translate(renderPoint.x, renderPoint.y + bounce);
  context.rotate(angle);
  context.scale(warningScale, restingScale);

  context.strokeStyle = '#20262e';
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(-11, 0);
  if (resting) {
    context.quadraticCurveTo(-19, -11, -9, -15);
  } else if (cat.reactionStyle === 'greet' && cat.reactionRemaining > 0) {
    context.quadraticCurveTo(-17, -13, -14, -23);
  } else {
    context.quadraticCurveTo(-23, -11, -18, -21);
  }
  context.strokeStyle = cat.coat;
  context.lineWidth = 5;
  context.stroke();
  context.strokeStyle = '#20262e';
  context.lineWidth = 1.4;
  context.stroke();

  context.fillStyle = cat.coat;
  context.strokeStyle = '#20262e';
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.beginPath();
  context.arc(11, 0, 7, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.beginPath();
  context.moveTo(8, -5); context.lineTo(9, -12); context.lineTo(13, -6);
  context.moveTo(13, -6); context.lineTo(17, -12); context.lineTo(18, -4);
  context.fill();
  context.stroke();
  drawMarkings(context, cat);

  context.fillStyle = cat.secondaryCoat;
  context.beginPath();
  context.ellipse(15, 0, 2.8, 3.4, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#f0d96b';
  context.beginPath();
  context.arc(12.5, -2.4, 1.25, 0, Math.PI * 2);
  context.arc(12.5, 2.4, 1.25, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#171b20';
  context.beginPath();
  context.arc(12.8, -2.4, 0.55, 0, Math.PI * 2);
  context.arc(12.8, 2.4, 0.55, 0, Math.PI * 2);
  context.fill();

  context.rotate(-angle);
  context.scale(1 / warningScale, 1 / restingScale);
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
