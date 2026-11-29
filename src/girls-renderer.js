import { drawGasTexture } from './gas-texture.js?v=1';
import { GIRLS_PROTOTYPE } from './girls-encounter.js?v=76-seat-facing';
import { circleTouchesSolid } from './collision-geometry.js?v=2-prepared-colliders';
import { isSightBlocked } from './visibility.js?v=1';
import { addFurniturePath } from './cat-renderer.js?v=14-character-fart';
import { furnitureVisualLayer } from './cat-occlusion.js?v=9-character-fart';
import { furnitureBounds } from './furniture-placements.js?v=115-character-fart';
import { elizabethFigure } from './elizabeth-renderer.js?v=4-seated';
import { lucyFigure } from './lucy-renderer.js?v=2-seated';
import { drawGirlFigure } from './girl-figure.js?v=2-seated';
import { drawSeatedGirl } from './seated-girl.js?v=1';
import { personHeadings } from './head-turn.js?v=1';

const figures = { elizabeth: elizabethFigure, lucy: lucyFigure };

export const GIRL_PALETTES = Object.freeze({
  elizabeth: Object.freeze({ clothing: '#28272e', accent: '#d9e3ff', hair: '#694c38' }),
  julia: Object.freeze({ clothing: '#d86f9b', accent: '#ffe0ec', hair: '#5d3a2e' }),
  lucy: Object.freeze({ clothing: '#eee6d5', accent: '#e0f5df', hair: '#4e382e' }),
});

function drawSpeech(context, girl) {
  const speech = girl.furnitureRebuke?.remaining > 0 ? girl.furnitureRebuke.text
    : girl.speechRemaining > 0 ? girl.speech : '';
  if (!speech) return;
  context.font = '700 9px system-ui, sans-serif';
  const width = context.measureText(speech).width + 12;
  context.fillStyle = 'rgba(14, 22, 31, 0.92)';
  context.beginPath();
  context.roundRect(-width / 2, -58, width, 18, 6);
  context.fill();
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(speech, 0, -49);
}

// Read the same countdown that releases the dog. Draw after actors so neither
// body can cover it, on the girl's side away from Broichan. Keep it legible
// while zooming by sizing the small badge in screen pixels.
export function drawCuddleCountdown(context, { encounter, player, scale = 1 } = {}) {
  const girl = encounter?.girls.find(candidate => candidate.id === encounter.cuddledBy);
  if (!girl) return false;
  const timed = Number.isFinite(encounter.cuddleRemaining) && encounter.cuddleDuration > 0;
  if (timed && encounter.cuddleRemaining <= 0) return false;
  const fraction = timed ? Math.max(0, Math.min(1, encounter.cuddleRemaining / encounter.cuddleDuration)) : null;
  const side = player && player.x >= girl.x ? -1 : 1;
  const x = girl.x + side * ((girl.radius ?? 14) + 18 / scale), y = girl.y;
  const radius = 13 / scale, start = -Math.PI / 2;
  context.save();
  context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = 'rgba(14,22,31,0.94)'; context.fill();
  context.lineWidth = 2.5 / scale;
  context.strokeStyle = 'rgba(255,255,255,0.3)'; context.stroke();
  if (timed) {
    context.beginPath(); context.arc(x, y, radius, start, start + Math.PI * 2 * fraction);
    context.strokeStyle = GIRL_PALETTES[girl.id]?.accent ?? '#fff';
    context.lineCap = 'round'; context.stroke();
  }
  context.fillStyle = '#fff'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = `800 ${11 / scale}px system-ui, sans-serif`;
  context.fillText(timed ? String(Math.ceil(Math.max(0, encounter.cuddleRemaining - 1e-8))) : 'F', x, y);
  context.font = `700 ${6 / scale}px system-ui, sans-serif`;
  context.fillText(timed ? 'RELEASE' : 'ESCAPE', x, y + 21 / scale);
  context.restore();
  return true;
}

function reachingHands(girl, time, grip) {
  if (girl.mode === 'tidying') return { reach: 11 + Math.sin(time * 5 + girl.x * 0.01) * 3, width: 11 };
  if (girl.mode === 'restraining') return { reach: grip ? Math.max(18, grip.distance - 9) : 18, width: grip ? 5 : 10 };
  return null;
}

export function drawGirl(context, { girl, time = 0, grip } = {}) {
  const palette = GIRL_PALETTES[girl.id] ?? { clothing: girl.colour, accent: '#fff', hair: '#765' };
  const figure = figures[girl.id];
  const floorSitting = girl.mode === 'playing';
  const onFurniture = ['couch-sitting', 'seated-on-furniture'].includes(girl.mode);
  const walking = ['going-to-room', 'returning-to-play', 'mischief', 'going-to-cat', 'carrying-cat', 'restraining',
    'returning-from-push', 'roaming-to-destination', 'approaching-couch', 'approaching-seat', 'going-to-lego', 'chasing-cuddle'].includes(girl.mode);
  const reacting = girl.mode === 'reacting';
  const fleeing = girl.mode === 'going-to-room' && girl.fartFleeing && !girl.carriedToRoomCatId;
  const walkBob = fleeing ? Math.sin(time * 22 + girl.x * 0.02) * 2.5
    : walking ? Math.sin(time * 12 + girl.x * 0.02) * 1.5 : 0;
  const stride = girl.stride;
  const bounce = floorSitting || onFurniture ? 0 : reacting ? Math.sin(time * 18) * 2
    : figure ? Math.sin((stride?.phase ?? 0) * 2) * (stride?.strength ?? 0) : walkBob;
  const hands = reachingHands(girl, time, grip);
  const holdingCat = girl.carriedToRoomCatId || ['collecting-cat', 'carrying-cat'].includes(girl.mode);
  const { body: angle, turn } = personHeadings(girl);
  context.save();
  context.translate(girl.x, girl.y + bounce);
  context.rotate(angle);
  if (girl.mode === 'cuddling') context.scale(1.08, 1.08);
  if (girl.mode === 'couch-flipping') {
    const progress = girl.acrobatics?.progress ?? 0;
    context.rotate(Math.sin(progress * Math.PI * 2) * 0.16);
    context.scale(0.48 + Math.abs(Math.cos(progress * Math.PI * 2)) * 0.52, 1);
  } else if (onFurniture) {
    context.scale(0.88, 0.88);
  }
  if (floorSitting || onFurniture) {
    const reading = onFurniture && girl.id === 'elizabeth' && girl.seat?.furnitureId === 'reading-chair';
    drawSeatedGirl(context, palette, figure, { floor: floorSitting, reading, headTurn: turn });
  } else if (figure) {
    drawGirlFigure(context, palette, stride, figure, holdingCat ? { width: 7.2, reach: 5.5 } : hands);
  } else {
    context.fillStyle = palette.clothing;
    context.strokeStyle = '#263544';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = '#efc6a7';
    context.beginPath();
    context.arc(11, 0, 7, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = palette.hair;
    context.beginPath();
    context.arc(10, 0, 7.3, Math.PI * 0.55, Math.PI * 1.45);
    context.fill();
  }
  context.fillStyle = palette.accent;
  if (girl.mode === 'cuddling') {
    context.strokeStyle = palette.accent;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(-3, 0, 18, -0.9, 0.9);
    context.stroke();
  } else if (hands && !figure) {
    const shoulderX = girl.mode === 'tidying' ? -3 : -2;
    const shoulderY = girl.mode === 'tidying' ? 5 : 6;
    context.strokeStyle = palette.accent;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(shoulderX, -shoulderY);
    context.lineTo(hands.reach, -hands.width);
    context.moveTo(shoulderX, shoulderY);
    context.lineTo(hands.reach, hands.width);
    context.stroke();
  } else if (girl.mode === 'couch-flipping') {
    context.strokeStyle = palette.accent;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(0, 0, 20, -2.5, 2.5);
    context.stroke();
  }
  context.rotate(-angle);
  context.font = '800 9px system-ui, sans-serif';
  context.fillStyle = palette.accent;
  context.textAlign = 'center';
  context.textBaseline = 'bottom';
  context.fillText(girl.label.toUpperCase(), 0, -25);
  context.font = '700 8px system-ui, sans-serif';
  context.fillText(girl.waitingForRoute ? 'WAITING' : floorSitting || girl.mode === 'seated-on-furniture'
    ? 'SITTING' : girl.mode.toUpperCase(), 0, -16);
  drawSpeech(context, girl);
  context.restore();
}

export function drawGirlsEncounter(context, { encounter, time = 0, solids = [], furnitureItems = [], circularFog = false } = {}) {
  if (!encounter) return;
  const tub = encounter.tub;
  context.save();
  if (tub) {
    context.fillStyle = 'rgba(100, 153, 205, 0.28)';
    context.strokeStyle = '#9fd3ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(tub.position.x, tub.position.y, tub.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.font = '800 9px system-ui, sans-serif';
    context.fillStyle = '#e4f4ff';
    context.textAlign = 'center';
    context.fillText(['packed', 'gathering'].includes(encounter.legoStage)
      ? 'LEGO TUB · PACKED' : 'PROVISIONAL LEGO TUB', tub.position.x, tub.position.y - tub.radius - 7);
  }
  for (const piece of encounter.lego) {
    if (['packed', 'gathering'].includes(encounter.legoStage)) continue;
    if (piece.tidy) continue;
    context.fillStyle = piece.colour;
    context.strokeStyle = '#24313d';
    context.lineWidth = 1.5;
    context.fillRect(piece.x - 6, piece.y - 4, 12, 8);
    context.strokeRect(piece.x - 6, piece.y - 4, 12, 8);
  }
  for (const cloud of encounter.gasClouds) {
    if (circularFog && cloud.radial) continue;
    const progress = cloud.age / cloud.duration;
    const length = Math.min(GIRLS_PROTOTYPE.fartRange, cloud.maxDistance ?? GIRLS_PROTOTYPE.fartRange)
      * Math.min(1, cloud.age / 0.45);
    const alpha = 0.65 * (1 - progress);
    const angle = Math.atan2(cloud.direction.y, cloud.direction.x);
    context.save();
    context.translate(cloud.origin.x, cloud.origin.y);
    context.rotate(angle);
    for (let index = 0; index < 7; index += 1) {
      const fraction = (index + 1) / 7;
      const wobble = Math.sin(cloud.age * 5 + index * 2.2) * 12 * fraction;
      const radius = 13 + fraction * 24;
      const centre = {
        x: cloud.origin.x + cloud.direction.x * length * fraction - cloud.direction.y * wobble,
        y: cloud.origin.y + cloud.direction.y * length * fraction + cloud.direction.x * wobble,
      };
      if (isSightBlocked(cloud.origin, centre, solids)
        || solids.some(solid => circleTouchesSolid(centre.x, centre.y, radius, solid))) continue;
      context.save(); context.translate(length * fraction, wobble);
      context.beginPath(); context.arc(0, 0, radius, 0, Math.PI * 2); context.clip();
      drawGasTexture(context, { size: radius, age: cloud.age, fade: alpha, billows: 12, seed: index * 1.7 });
      context.restore();
    }
    context.restore();
  }
  for (const girl of encounter.girls) {
    context.save();
    if (girl.mode === 'seated-on-furniture' && girl.seat) {
      const host = furnitureItems.find(item => item.id === girl.seat.furnitureId);
      const layer = furnitureVisualLayer(host);
      for (const item of furnitureItems) {
        if (item.id === girl.seat.furnitureId || furnitureVisualLayer(item) <= layer) continue;
        const bounds = furnitureBounds(item);
        if (bounds.x > girl.x + 110 || bounds.x + bounds.width < girl.x - 110
          || bounds.y > girl.y + 110 || bounds.y + bounds.height < girl.y - 110) continue;
        context.beginPath();
        context.rect(-10000, -10000, 20000, 20000);
        addFurniturePath(context, item);
        context.clip('evenodd');
      }
    }
    const push = encounter.playCirclePush;
    drawGirl(context, { girl, time,
      grip: push?.girlId === girl.id && push.phase === 'pushing' ? push.grip : null });
    context.restore();
  }
  context.restore();
}
