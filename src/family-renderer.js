import { hooverCue } from './hoover-attack.js?v=4-circle-bark';

// Pure greybox drawing. Arrival, ownership, navigation and pressure belong to
// the shared family system, never to the renderer or an inspection route.
const TAU = Math.PI * 2;
const SKIN = '#f0cdb1';
const OUTLINE = '#293644';

export const FAMILY_VISUAL_SIGNATURES = Object.freeze({
  pa: Object.freeze({ clothing: '#338b8d', accent: '#a5ddd1', hair: '#cad1d0',
    silhouette: 'broad-work-waistcoat', feature: 'bald-patch-grey-moustache' }),
  grandma: Object.freeze({ clothing: '#955e9a', accent: '#efc2df', hair: '#f1eeeb',
    silhouette: 'flared-plum-skirt', feature: 'white-bun-round-glasses' }),
  granny: Object.freeze({ clothing: '#c39a49', accent: '#f4dfaa', hair: '#cfc2b5',
    silhouette: 'gold-coat', feature: 'silver-bob-scarf' }),
  grandpa: Object.freeze({ clothing: '#66779b', accent: '#c7d9e9', hair: '#bbc5d0',
    silhouette: 'navy-jacket', feature: 'flat-cap' }),
});

export function familyVisualSignature(actor) {
  const identity = typeof actor === 'string' ? actor : actor.id;
  const palette = FAMILY_VISUAL_SIGNATURES[identity];
  return palette ? Object.values(palette).join('|') : '';
}

function ellipse(context, x, y, rx, ry, fill, stroke = OUTLINE) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, TAU);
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

function label(context, text, x, y, fill, size = 10) {
  context.font = `800 ${size}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const width = context.measureText(text).width + 12;
  context.fillStyle = fill;
  context.beginPath();
  context.roundRect(x - width / 2, y - 9, width, 18, 4);
  context.fill();
  context.fillStyle = '#fff9ef';
  context.fillText(text, x, y);
}

function speech(context, actor) {
  const text = actor.fartReaction?.remaining > 0 ? actor.fartReaction.text
    : actor.furnitureRebuke?.remaining > 0 ? actor.furnitureRebuke.text
    : actor.speechRemaining > 0 ? actor.speech : '';
  if (!text) return;
  context.font = '700 10px system-ui, sans-serif';
  const lines = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (current && context.measureText(next).width > 155) {
      lines.push(current); current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  const width = Math.max(30, ...lines.map(text => context.measureText(text).width)) + 14;
  const height = lines.length * 13 + 9;
  const bottom = actor.y - 31;
  context.fillStyle = actor.mode === 'reaction' ? '#fff0a6' : '#fff9ef';
  context.strokeStyle = OUTLINE;
  context.lineWidth = 1.3;
  context.beginPath();
  context.roundRect(actor.x - width / 2, bottom - height, width, height, 5);
  context.fill(); context.stroke();
  context.beginPath();
  context.moveTo(actor.x - 4, bottom);
  context.lineTo(actor.x, bottom + 5);
  context.lineTo(actor.x + 4, bottom);
  context.fill(); context.stroke();
  context.fillStyle = '#273444';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  lines.forEach((text, index) => context.fillText(text, actor.x, bottom - height + 11 + 13 * index));
}

const PA_LABELS = {
  arriving: 'ARRIVING', waiting: 'B TO GET ATTENTION', reaction: 'RIGHT, I CAN HELP',
  'waiting-for-object': 'WAITING FOR THE OBJECT', seeking: 'CLEARING THE RUG', storing: 'PUTTING AWAY', 'after-store': 'ITEM AWAY',
  'moving-furniture': 'MOVING FURNITURE',
  warning: 'HOOVER STARTING', hoovering: 'HOOVERING', finished: 'RUG FINISHED',
};

function drawPerson(context, actor, { time, items, drawItem }) {
  if (!actor?.arrived) return;
  const palette = FAMILY_VISUAL_SIGNATURES[actor.id];
  if (!palette) return;
  const pa = actor.id === 'pa';
  const grandma = actor.id === 'grandma';
  const granny = actor.id === 'granny';
  const carried = items.find(item => item.id === actor.carryingId);
  const walking = actor.moving ? Math.sin((actor.travelledDistance ?? time * 45) / 6) : 0;
  const chatting = actor.mode === 'chatting';
  const running = grandma && actor.mode === 'to-guests';
  const gesture = running ? Math.sin(time * 15) * 9 : chatting ? Math.sin(time * 4 + (grandma ? 0 : 2)) * 4
    : grandma && actor.mode === 'helping-lorna' ? Math.sin(time * 5) * 4 : walking * 3;
  const angle = Math.atan2(actor.facing?.y ?? 0, actor.facing?.x ?? 1);
  context.save();
  context.lineWidth = 1.5;
  ellipse(context, actor.x, actor.y + 4, pa ? 21 : 18, 14, 'rgba(26,34,44,0.2)', null);
  if (actor.mode === 'reaction') {
    context.strokeStyle = '#ffe478';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(actor.x, actor.y, 25 + Math.sin(time * 12) * 2, 0, TAU);
    context.stroke();
  }
  context.save();
  context.translate(actor.x, actor.y);
  context.rotate(angle);
  context.lineWidth = 1.5;
  ellipse(context, -12 + walking * 3, -7, 5, 3.5, '#39434a');
  ellipse(context, -12 - walking * 3, 7, 5, 3.5, '#39434a');
  if (grandma) {
    // A wide, flared skirt and back-of-head bun survive normal camera scaling.
    context.fillStyle = '#69456f';
    context.strokeStyle = OUTLINE;
    context.beginPath();
    context.moveTo(3, -9); context.lineTo(-15, -14);
    context.quadraticCurveTo(-20, 0, -15, 14);
    context.lineTo(3, 9); context.closePath(); context.fill(); context.stroke();
  }
  ellipse(context, -1, 0, grandma ? 10 : pa ? 12 : 10.5, pa ? 15 : 12.5, palette.clothing);
  if (pa) {
    line(context, [[5, -9], [-6, -5], [-6, 5], [5, 9]], palette.accent, 2.2);
    context.fillStyle = '#225b64';
    context.fillRect(-6, -12, 5, 4); context.fillRect(-6, 8, 5, 4);
  } else if (granny) {
    line(context, [[4, -11], [6, 8], [-3, 12]], palette.accent, 4);
  } else {
    line(context, [[-5, -7], [-5, 7]], palette.accent, 1.8);
  }

  const reaching = carried || (pa && (actor.furnitureJob?.started || ['warning', 'hoovering'].includes(actor.mode)));
  const handX = reaching ? 20 : (running ? 12 : 7) + gesture;
  const handY = reaching ? 7 : running ? 23 : 16;
  line(context, [[1, -12], [handX, -handY]], palette.clothing, 5);
  line(context, [[1, 12], [handX - (chatting || running ? gesture * 2 : 0), handY]], palette.clothing, 5);
  ellipse(context, handX, -handY, 3.2, 3.2, SKIN);
  ellipse(context, handX - (chatting || running ? gesture * 2 : 0), handY, 3.2, 3.2, SKIN);
  context.lineWidth = 1.3;
  ellipse(context, 8, 0, 8, 7.5, SKIN);
  if (grandma) {
    ellipse(context, 4, 0, 6.8, 7.7, palette.hair);
    ellipse(context, -2, 0, 5.3, 5.7, '#fffaf1');
    ellipse(context, 12, -4.1, 2.7, 2.4, '#f5deca');
    ellipse(context, 12, 4.1, 2.7, 2.4, '#f5deca');
    line(context, [[12.5, -1.7], [12.5, 1.7]], OUTLINE, 1.2);
  } else if (pa) {
    ellipse(context, 5, 0, 6.3, 7.3, palette.hair);
    ellipse(context, 6, 0, 4.5, 5.2, SKIN, null);
    ellipse(context, 14, 0, 2.5, 2.8, SKIN);
    // Broad grey moustache remains visible beside the nose in plan view.
    line(context, [[14.5, -5], [16, -1], [15, 0], [16, 1], [14.5, 5]], '#7b8585', 2.6);
  } else if (granny) {
    ellipse(context, 4, 0, 6.5, 8.5, palette.hair);
    ellipse(context, 12, 0, 2.5, 2.4, SKIN);
  } else {
    ellipse(context, 7, 0, 8, 8.3, palette.hair);
    line(context, [[12, -7], [15, 0], [12, 7]], '#768694', 3.2);
  }
  if (!grandma) {
    ellipse(context, 12.5, -4.2, 0.9, 0.9, OUTLINE, null);
    ellipse(context, 12.5, 4.2, 0.9, 0.9, OUTLINE, null);
  }
  if (carried && drawItem) {
    context.save(); context.translate(23, 0); drawItem(carried, context); context.restore();
  }
  context.restore();
  const suffix = pa ? PA_LABELS[actor.mode] ?? 'HELPING'
    : grandma ? ({ waiting: 'IN THE LOBBY', 'to-kitchen': 'TO MISTRESS',
      'helping-lorna': 'HELPING MISTRESS', 'to-guests': 'WAVING TO THE TAXI',
      chatting: 'BUYING TIME', finished: 'GUESTS WELCOMED' }[actor.mode] ?? 'AT THE ENTRANCE')
      : chatting ? 'CHATTING AT THE DOOR' : ['visiting', 'entering'].includes(actor.mode) ? 'COMING INSIDE' : 'AT THE ENTRANCE';
  label(context, `${(actor.label ?? actor.id).toUpperCase()}${suffix ? ` · ${suffix}` : ''}`,
    actor.x, actor.y + 34, pa ? '#245d62' : grandma ? '#633a68' : '#374351', pa || grandma ? 10 : 9);
  speech(context, actor);
  context.restore();
}

function drawHoover(context, family, time, drawItem, controller) {
  const hoover = family.hoover;
  if (!family.pa?.arrived || !['warning', 'operating'].includes(hoover?.mode)) return;
  const pa = family.pa;
  const point = hoover.position ?? { x: pa.x + pa.facing.x * 24, y: pa.y + pa.facing.y * 24 };
  const operating = hoover.mode === 'operating';
  const { radius, windupSeconds, barkWindow, dodgeSeconds } = family.config.hooverChallenge;
  const { phase, remaining } = hoover.challenge;
  const ink = { idle: '#ece2b8', windup: '#ffcf77', bark: '#8affb8', dodge: '#fff4ca',
    boost: '#8affb8', recover: '#ffb299', rest: '#d9cbb4' }[phase];
  context.save();
  context.strokeStyle = ink;
  context.fillStyle = phase === 'bark' || phase === 'boost' ? 'rgba(56,177,114,.13)' : 'rgba(228,169,76,.09)';
  context.lineWidth = phase === 'bark' ? 3.5 : 1.5;
  context.beginPath(); context.arc(point.x, point.y, radius, 0, TAU);
  context.fill(); context.stroke();
  const duration = { windup: windupSeconds, bark: barkWindow, dodge: dodgeSeconds }[phase];
  if (duration) {
    context.lineWidth = 4;
    context.beginPath(); context.arc(point.x, point.y, radius - 5, -Math.PI / 2,
      -Math.PI / 2 + TAU * Math.min(1, remaining / duration));
    context.stroke();
  }
  line(context, [[pa.x, pa.y], [point.x, point.y]], '#263744', 4);
  context.translate(point.x, point.y);
  context.rotate(Math.atan2(pa.facing.y, pa.facing.x));
  const rumble = operating ? Math.sin(time * 70) * 0.7 : 0;
  context.translate(0, rumble);
  const retrievalHoover = family.config.retrieval?.hooverItem;
  if (retrievalHoover && drawItem) {
    context.save(); context.scale(1.6, 1.6); drawItem(retrievalHoover, context); context.restore();
  } else {
    context.fillStyle = operating ? '#bc554c' : '#d0a54e';
    context.strokeStyle = OUTLINE; context.lineWidth = 2;
    context.beginPath(); context.roundRect(-9, -13, 18, 26, 5); context.fill(); context.stroke();
    context.fillStyle = '#334958';
    context.fillRect(5, -15, 6, 30);
    context.fillStyle = '#eff1db'; context.fillRect(-4, -7, 4, 14);
  }
  if (operating) for (const side of [-1, 1]) {
    for (let wave = 0; wave < 3; wave += 1) {
      const y = side * (20 + wave * 7);
      line(context, [[-6, y], [0, y + side * 2], [6, y]], '#f3c092', 1.8);
    }
  }
  context.restore();
  const background = phase === 'bark' || phase === 'boost' ? '#205c40' : phase === 'recover' ? '#7b392e' : '#4c4030';
  label(context, hooverCue(family, controller).toUpperCase(), point.x, point.y - radius - 13, background, 12);
}

export function drawFamily(context, { family, time = 0, items = [], drawItem, controller = false } = {}) {
  if (!family) return;
  context.save();
  context.globalAlpha = 1;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  drawHoover(context, family, time, drawItem, controller);
  for (const actor of [family.granny, family.grandpa, family.grandma, family.pa]) {
    drawPerson(context, actor, { time, items, drawItem });
  }
  context.restore();
}
