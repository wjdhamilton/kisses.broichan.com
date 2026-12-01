// Paint recipes for furniture and decorations. Stable IDs keep the finishes
// on their pieces when the editor moves, resizes, or rotates them.
const WORKTOP = { tone: '#d4d1cb', texture: 'stone', detail: 'worktop', edge: '#625e57' };
const PALE_WOOD = { tone: '#b9a99a', texture: 'grain', detail: 'cabinet', edge: '#60574f' };
const WALNUT = { tone: '#806048', texture: 'grain', detail: 'woodEdge', edge: '#4c3b30' };
const WHITE_WOOD = { tone: '#e2ded1', detail: 'woodEdge', edge: '#817a70' };
const SHELF = { tone: '#ad895f', texture: 'grain', detail: 'books', edge: '#6c533e' };
const RED_SEAT = { tone: '#8c3539', texture: 'cloth', detail: 'seat', cushion: '#a54b4f', trim: '#ccab80' };
const FLORAL_SEAT = { tone: '#bca995', texture: 'floral', detail: 'seat', cushion: '#c9b4a2' };
const BLACK_CHEST = { tone: '#242422', detail: 'upholstered', edge: '#201f1e' };

const ITEMS = {
  'kitchen-island': WORKTOP,
  'kitchen-sink-run': WORKTOP,
  'kitchen-west-hob-run': WORKTOP,
  'kitchen-east-cupboards': PALE_WOOD,
  'utility-sink-run': { ...WORKTOP, tone: '#c4c5c0' },
  'utility-cupboard': { tone: '#45494b', detail: 'cabinet', edge: '#303536' },
  'bathroom-toilet-bowl': { tone: '#e7e3da', edge: '#5d605b' },
  'bathroom-sink': { tone: '#8a7358', texture: 'grain', edge: '#51473a' },
  'bathroom-shower': { tone: '#535958', edge: '#87938f' },
  'living-rug': { tone: '#694858', texture: 'rug', edge: 'rgba(47,36,45,.64)' },
  'living-grey-sofa': { tone: '#545451', texture: 'cloth', detail: 'seat', cushion: '#747574', cushions: 3 },
  'living-red-recliner': RED_SEAT,
  'living-green-loveseat': { tone: '#495449', texture: 'cloth', detail: 'seat', cushion: '#657063', cushions: 2, turn: 2 },
  'living-black-recliner': { tone: '#323735', texture: 'cloth', detail: 'seat', cushion: '#444b48', turn: 2 },
  'living-ottoman': { tone: '#3e423f', texture: 'cloth', detail: 'upholstered' },
  'living-floral-chair-a': { ...FLORAL_SEAT, turn: 2 },
  'living-floral-chair-b': { ...FLORAL_SEAT, turn: 2 },
  'living-media-sideboard': WALNUT,
  'living-corner-storage': { ...SHELF, detail: 'woodEdge' },
  'living-stove': { tone: '#393a37', detail: 'metal', edge: '#222727' },
  'living-nesting-table-large': { tone: '#746e61', detail: 'woodEdge', edge: '#393732' },
  'living-nesting-table-small': { tone: '#746e61', detail: 'woodEdge', edge: '#393732' },
  'dining-table': { tone: '#a89c8d', texture: 'tablecloth', detail: 'binding', edge: '#675649' },
  'dining-display-cabinet': WALNUT,
  'dining-extra-display-cabinet': { ...WALNUT, tone: '#725744' },
  'library-bookcase': SHELF,
  'library-north-shelving': SHELF,
  'library-south-shelving': SHELF,
  'reading-keyboard': { tone: '#343635', detail: 'keys', edge: '#212827' },
  'reading-stool': { tone: '#414541', detail: 'upholstered' },
  'reading-chair': { ...RED_SEAT, turn: 2 }, // Back against the library corner.
  stairs: { tone: '#b28d62', texture: 'grain', edge: '#65513c' },
  'master-bed': { tone: '#54514f', texture: 'cloth', detail: 'bed', bedding: '#cec3b1', pillow: '#e2d9c8', turn: 2 },
  'master-bedside-west': WALNUT,
  'master-bedside-east': WALNUT,
  'master-cupboard-divider': WHITE_WOOD,
  'master-west-storage': { ...WALNUT, tone: '#664a33', edge: '#443226' },
  'master-changing-chest': BLACK_CHEST,
  'back-corridor-chest-a': BLACK_CHEST,
  'back-corridor-chest-b': BLACK_CHEST,
  'master-ensuite-basin': { tone: '#eee9de', edge: '#81796d' },
  'master-ensuite-toilet': { tone: '#e5ded1', edge: '#8f8374' },
  'master-ensuite-shower': { tone: '#eee9df', edge: '#9a9386' },
  'master-ensuite-bath': { tone: '#d6c9b8', edge: '#8f8374' },
  'elizabeth-bunk': { ...WHITE_WOOD, detail: 'bed', bedding: '#b3a59e', pillow: '#ddd3c8', turn: 3, ladder: true },
  'julia-bunk': { ...WHITE_WOOD, detail: 'bed', bedding: '#a8ada4', pillow: '#d9d8cb', turn: 1, ladder: true },
  'lucy-daybed': { ...WHITE_WOOD, detail: 'bed', bedding: '#baa59f', pillow: '#dfd3c7', turn: 1 },
  'elizabeth-bunk-desk': WHITE_WOOD,
  'julia-bunk-desk': WHITE_WOOD,
  'lucy-pull-out-desk': WHITE_WOOD,
  'elizabeth-shelf': WHITE_WOOD,
  'julia-shelf': WHITE_WOOD,
  'lucy-shelf': WHITE_WOOD,
  'boot-lobby-bench': { tone: '#b39868', texture: 'grain', detail: 'bench', edge: '#6e5941' },
  'boot-lobby-shoe-shelf': { tone: '#4c4b43', detail: 'woodEdge', edge: '#333734' },
};
const DINING_CHAIR = { ...WALNUT, detail: 'diningSeat' };
const KITCHEN_STOOL = { tone: '#525457', detail: 'stool', edge: '#424447', cornerRadius: 2 };

function finishFor(item) {
  if (item.id.startsWith('dining-chair-')) return DINING_CHAIR;
  if (item.id.startsWith('kitchen-stool-')) return KITCHEN_STOOL;
  return ITEMS[item.id];
}

// In the upholstery drawing the backrest is at the top before its local turn.
// Beds have no single sitting direction; a sitter faces her clear floor access.
export function localSeatFront(item) {
  const finish = finishFor(item);
  if (finish?.detail === 'seat') {
    const angle = (finish.turn ?? 0) * Math.PI / 2;
    return { x: -Math.sin(angle), y: Math.cos(angle) };
  }
  if (finish?.detail === 'diningSeat') {
    const side = item.id.split('-')[2];
    return { x: Number(side === 'west') - Number(side === 'east'),
      y: Number(side === 'north') - Number(side === 'south') };
  }
  return null;
}

const PIXEL_SCALE = 4;

function makeTexture(context, tone, texture, vertical) {
  const owner = context.canvas?.ownerDocument;
  if (!owner) return tone;
  const tile = owner.createElement('canvas');
  tile.width = tile.height = 288;
  const brush = tile.getContext('2d');
  brush.fillStyle = tone;
  brush.fillRect(0, 0, tile.width, tile.height);
  let seed = 2924159;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (texture === 'floral') {
    for (let i = 0; i < 47; i++) {
      const x = 8 + random() * 270, y = 9 + random() * 265;
      brush.fillStyle = i % 2 ? 'rgba(127,69,66,.27)' : 'rgba(88,99,69,.29)';
      brush.beginPath();
      brush.ellipse(x, y, 4 + random() * 6, 2 + random() * 3, i, 0, Math.PI * 2);
      brush.ellipse(x + 5, y + 4, 4, 3, 0, 0, Math.PI * 2);
      brush.fill();
    }
  } else if (texture === 'tablecloth') {
    brush.fillStyle = 'rgba(244,239,222,.7)';
    for (let row = 0; row < 16; row++) {
      for (let column = 0; column < 16; column++) {
        brush.beginPath();
        brush.arc(column * 18 + (row % 2 ? 13 : 4), row * 18 + 8, 2.7, 0, Math.PI * 2);
        brush.fill();
      }
    }
  } else {
    const grain = texture === 'grain';
    const stone = texture === 'stone';
    const light = grain ? 'rgba(253,245,229,.19)' : 'rgba(253,245,229,.12)';
    const dark = stone ? 'rgba(87,82,81,.15)' : 'rgba(57,43,40,.12)';
    for (let i = 0; i < (grain ? 210 : 7100); i++) {
      const x = random() * tile.width, y = random() * tile.height;
      brush.fillStyle = i % 2 ? light : dark;
      const width = grain ? 16 + random() * 111 : 1 + random() * 3;
      const height = grain ? 1 + random() * 2 : 1 + random() * 2.4;
      brush.fillRect(x, y, width, height);
      if (x + width > tile.width) brush.fillRect(x - tile.width, y, width, height);
      if (y + height > tile.height) brush.fillRect(x, y - tile.height, width, height);
    }
  }
  const repeat = context.createPattern(tile, 'repeat');
  const scale = 1 / PIXEL_SCALE;
  repeat?.setTransform(vertical ? { a: 0, b: scale, c: -scale, d: 0 } : { a: scale, d: scale });
  return repeat ?? tone;
}

export function createHouseFinishes(context) {
  const rugImage = context.canvas?.ownerDocument?.createElement('img');
  // The overhead texture has the rug's photographed east edge on the right.
  if (rugImage) rugImage.src = new URL('../assets/living-room-rug.webp', import.meta.url).href;

  const textures = new Map();
  function texturePaint(tone, texture, vertical = false) {
    if (!texture) return tone;
    const key = `${tone}/${texture}/${vertical}`;
    if (!textures.has(key)) textures.set(key, makeTexture(context, tone, texture, vertical));
    return textures.get(key);
  }

  function rect(tone, x, y, width, height) {
    context.fillStyle = tone;
    context.fillRect(x, y, width, height);
  }

  function rounded(tone, x, y, width, height, radius = 3) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fillStyle = tone;
    context.fill();
  }

  function drawJoinedKitchenWorktops(fixtures) {
    const tops = fixtures.filter(item => item.visible !== false && item.rect && !item.rotationDegrees
      && finishFor(item) === WORKTOP).sort((a, b) => a.rect.y - b.rect.y);
    const runs = [];
    for (const top of tops) {
      const run = runs.at(-1);
      const previous = run?.at(-1).rect;
      const { x, y, width } = top.rect;
      if (previous && Math.abs(previous.y + previous.height - y) < 1e-6
        && Math.min(previous.x + previous.width, x + width) > Math.max(previous.x, x)) {
        run.push(top);
      } else {
        runs.push([top]);
      }
    }

    const joined = new Set();
    for (const run of runs) {
      if (run.length < 2) continue;
      // Trace only the perimeter and use one stone pattern across the run.
      const first = run[0].rect;
      context.save();
      context.beginPath();
      context.moveTo(first.x, first.y);
      for (const top of run) {
        const { x, y, width, height } = top.rect;
        context.lineTo(x + width, y);
        context.lineTo(x + width, y + height);
        joined.add(top);
      }
      for (let index = run.length - 1; index >= 0; index--) {
        const { x, y, height } = run[index].rect;
        context.lineTo(x, y + height);
        context.lineTo(x, y);
      }
      context.closePath();
      context.strokeStyle = WORKTOP.edge;
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = texturePaint(WORKTOP.tone, WORKTOP.texture);
      context.fill();
      context.restore();
    }
    return joined;
  }

  function drawItem(item, finish, { x, y, width: w, height: h }) {
    // The caller has already clipped to the accepted outline and rotated
    // furniture with its footprint. All seams and insets live in that space.
    context.translate(x, y);
    if (finish.texture === 'rug') {
      if (rugImage?.naturalWidth) context.drawImage(rugImage, 0, 0, w, h);
      else rect(finish.tone, 0, 0, w, h);
      return;
    }
    rect(texturePaint(finish.tone, finish.texture, h > w && finish.texture === 'grain'), 0, 0, w, h);
    const trim = Math.min(w, h);
    if (trim < 6) return;
    if (finish.detail === 'worktop') {
      rect('rgba(255,251,243,.66)', 1, 1, w - 2, 1.5);
      rect('rgba(73,66,58,.28)', 1, h - 2.5, w - 2, 1.5);
    } else if (finish.detail === 'seat' || finish.detail === 'bed') {
      const turn = finish.turn ?? 0;
      context.translate(w / 2, h / 2);
      context.rotate(turn * Math.PI / 2);
      if (turn % 2) [w, h] = [h, w];
      context.translate(-w / 2, -h / 2);
      if (finish.detail === 'seat') {
        const arm = Math.min(w * .11, h * .19);
        const count = finish.cushions ?? 1;
        const span = (w - arm * 2) / count;
        rounded('rgba(28,23,22,.23)', arm, h * .22, w - arm * 2, h * .67);
        for (let i = 0; i < count; i++) {
          const left = arm + i * span + 1;
          rounded(texturePaint(finish.cushion, finish.texture), left, h * .24, span - 2, h * .61, trim * .12);
          rounded('rgba(246,227,210,.12)', left + 2, h * .27, span - 6, 1.4, .7);
        }
        rounded('rgba(255,242,224,.11)', arm, h * .035, w - arm * 2, h * .16);
        if (finish.trim) {
          rounded(finish.trim, 1, h * .19, 2.5, h * .69, 1);
          rounded(finish.trim, w - 3.5, h * .19, 2.5, h * .69, 1);
        }
      } else {
        const inset = trim * .09, bottom = h * .95;
        rounded(texturePaint(finish.bedding, 'cloth'), inset, h * .11, w - inset * 2, bottom - h * .11, 5);
        const count = item.id === 'master-bed' ? 2 : 1;
        const span = (w - inset * 3) / count;
        for (let i = 0; i < count; i++) {
          rounded('rgba(69,55,51,.22)', inset * 1.5 + i * span, h * .16 + 1, span - 2, h * .18, 4);
          rounded(finish.pillow, inset * 1.5 + i * span, h * .16, span - 2, h * .18, 4);
        }
        rect('rgba(247,238,223,.34)', inset, h * .39, w - inset * 2, 3);
        rect('rgba(58,48,43,.14)', inset, bottom - 4, w - inset * 2, 1.5);
        if (finish.ladder) {
          for (let i = 0; i < 3; i++) rect('#c6c0b2', w * .08, h * .83 + 2 + i * h * .03, w * .26, 1.5);
        }
      }
    } else if (finish.detail === 'cabinet') {
      const length = Math.max(w, h), count = Math.max(1, Math.round(length / 44));
      for (let i = 1; i < count; i++) {
        if (w > h) rect('#8e7e70', i * length / count, 1, 1.1, h - 2);
        else rect('#8e7e70', 1, i * length / count, w - 2, 1.1);
      }
    } else if (finish.detail === 'books') {
      rect('#765c45', 3, h * .18, w - 6, h * .52);
      const books = ['#5d675a', '#a89070', '#5b5659', '#81705b', '#776759', '#545d62'];
      for (let i = 5, index = 0; i < w - 10; index++) {
        const size = 3 + (index * 11 % 7);
        rect(books[index % books.length], i, h * .22, Math.min(size, w - 5 - i), h * .43);
        i += size + (index % 6 === 5 ? 7 : 1);
      }
      rect('#c3a37e', 1, h * .75, w - 2, h * .08);
    } else if (finish.detail === 'keys') {
      const keys = 41, stride = h * .92 / keys;
      rect('#ddd9ce', w * .46, h * .04, w * .48, h * .92);
      for (let i = 1; i < keys; i++) {
        rect('#92948d', w * .46, h * .04 + i * stride, w * .48, .55);
        if (i % 7 !== 0 && i % 7 !== 3) rect('#333635', w * .46, h * .04 + i * stride - .5, w * .24, 1);
      }
    } else if (finish.detail === 'bench') {
      for (const fraction of [.33, .66]) rect('#6c583b', 1, h * fraction, w - 2, 1.7);
      rect('#d4b782', 1, 1, w - 2, 1.5);
    } else if (finish.detail === 'stool') {
      // Both rows face the island, with grey upholstery over the oak frame.
      if (item.id.startsWith('kitchen-stool-east-')) {
        context.translate(w, 0);
        context.rotate(Math.PI / 2);
        [w, h] = [h, w];
      }
      const seatSize = Math.min(w * .88, h * .80);
      const seatLeft = (w - seatSize) / 2, seatTop = h * .15;
      rounded('#a57d4d', w * .13, h * .29, w * .74, h * .69, 1.4);
      rounded('#626468', seatLeft, seatTop, seatSize, seatSize, 2);
      rounded('#555657', w * .08, h * .035, w * .84, h * .21, 1.4);
      rounded('#7b7e81', seatLeft + seatSize * .12, h * .26, seatSize * .76, .8, .4);
    } else if (finish.detail === 'metal' || finish.detail === 'upholstered') {
      const inset = trim * .14;
      rounded('rgba(225,223,204,.13)', inset, inset, w - inset * 2, h - inset * 2, trim * .26);
    } else if (finish.detail === 'diningSeat') {
      const side = item.id.split('-')[2];
      const vertical = side === 'west' || side === 'east';
      const farEdge = side === 'east' || side === 'south';
      const edge = (vertical ? w : h) * (farEdge ? .85 : .03);
      rect('#584334', vertical ? edge : 1, vertical ? 1 : edge,
        vertical ? w * .12 : w - 2, vertical ? h - 2 : h * .12);
      rounded('rgba(232,194,145,.15)', w * .18, h * .18, w * .64, h * .64);
    } else if (finish.detail) {
      context.strokeStyle = finish.detail === 'binding' ? 'rgba(54,44,39,.5)' : 'rgba(251,236,212,.30)';
      context.lineWidth = finish.detail === 'binding' ? 2.1 : 1.25;
      context.strokeRect(2, 2, w - 4, h - 4);
    }
  }

  function drawWall({ id, axis, rect: r }, lobby) {
    rect('#e2ded4', r.x, r.y, r.width, r.height);
    const horizontal = axis === 'x';
    const depth = horizontal ? r.height : r.width;
    const line = Math.min(1.5, depth / 4);
    if (horizontal) {
      rect('#f0ebe2', r.x, r.y + 1, r.width, line);
      rect('#b9b2a7', r.x, r.y + r.height - line, r.width, line);
    } else {
      rect('#f0ebe2', r.x + 1, r.y, line, r.height);
      rect('#b9b2a7', r.x + r.width - line, r.y, line, r.height);
    }
    if (id.startsWith('main-north') || id.startsWith('service-north') || id.startsWith('service-east')) {
      // The lobby's dark boarding occupies only the lobby side of the wall.
      if (horizontal) {
        const x = Math.max(r.x, lobby.x), end = Math.min(r.x + r.width, lobby.x + lobby.width + 2);
        if (end > x) {
          const y = id.startsWith('service-north') ? r.y : r.y + r.height - 5;
          rect('#584648', x, y, end - x, 5);
          for (let seam = Math.ceil(x / 7) * 7; seam < end; seam += 7) rect('#796266', seam, y + 1, .7, 4);
        }
      } else {
        const end = Math.min(r.y + r.height, lobby.y + lobby.height);
        if (end > r.y) {
          rect('#584648', r.x, r.y, 5, end - r.y);
          for (let seam = Math.ceil(r.y / 7) * 7; seam < end; seam += 7) rect('#796266', r.x + 1, seam, 4, .7);
        }
      }
    }
    if (id === 'kitchen-service-divider') {
      const end = Math.min(r.y + r.height, lobby.y + lobby.height);
      const x = r.x + r.width - 4;
      if (end > r.y) {
        rect('#584648', x, r.y, 4, end - r.y);
        for (let seam = Math.ceil(r.y / 7) * 7; seam < end; seam += 7) rect('#796266', x, seam, 3, .7);
      }
    }
    if (id === 'bathroom-west' || id === 'kitchen-service-divider') {
      // Photo 12 shows the mint wall behind the towel radiator.
      const y = Math.max(r.y, lobby.y + lobby.height);
      if (y < r.y + r.height) rect('#87aa9b', r.x + r.width - 4, y, 4, r.y + r.height - y);
    }
    if (id === 'master-store-ensuite') rect('#cabfb0', r.x + r.width - 3, r.y, 3, r.height);
    if (id === 'master-bath-south') rect('#cabfb0', r.x, r.y, r.width, 3);
  }

  function drawMasterEnsuiteLedge({ x, y, width, height }) {
    // MES-3 shows the tiled ledge on the fixture wall, below the mirror.
    const depth = 13, front = x + width - depth;
    rect('#e9e0d1', front, y, depth, height);
    rect('#a89b8b', front, y, 1.6, height);
    rect('#f5ede0', front + 1.6, y, 1.3, height);
    rect('#afb9b5', x + width - 2, y, 2, height);
    rect('#d0c4b4', front + 2.9, y + height * .53, depth - 4.9, 1);
  }

  function drawChristmasTree({ circle: { x, y, radius }, rotationDegrees = 0 }) {
    context.save();
    context.translate(x, y);
    context.rotate(rotationDegrees * Math.PI / 180);
    context.scale(radius, radius);

    // Three tiers of branches viewed from above, with the topper at the centre.
    for (const [reach, tips, turn, color] of [
      [1, 13, .13, '#253d30'], [.82, 11, .37, '#325740'], [.60, 9, .16, '#456b4c'],
    ]) {
      context.beginPath();
      for (let point = 0; point < tips * 2; point++) {
        const angle = turn + point * Math.PI / tips;
        const length = reach * (point % 2 ? .69 : .89 + .10 * Math.cos(point * 2));
        context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
      }
      context.closePath();
      context.fillStyle = color;
      context.fill();
    }
    for (const [bx, by, color] of [
      [-.62, -.17, '#bd6557'], [-.24, -.61, '#e1be75'], [.37, -.53, '#bd6557'],
      [.61, -.08, '#e1be75'], [.42, .38, '#bd6557'], [.03, .72, '#e1be75'], [-.43, .43, '#e1be75'],
    ]) {
      context.beginPath();
      context.arc(bx, by, .065, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    }
    context.beginPath();
    for (let point = 0; point < 10; point++) {
      const angle = point * Math.PI / 5 - Math.PI / 2;
      const length = point % 2 ? .095 : .22;
      context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
    }
    context.closePath();
    context.fillStyle = '#f1d28b';
    context.fill();
    context.restore();
  }

  return { finishFor, drawItem, drawWall, drawMasterEnsuiteLedge, drawChristmasTree, drawJoinedKitchenWorktops };
}
