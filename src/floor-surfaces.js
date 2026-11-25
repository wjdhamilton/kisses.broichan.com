// Materials follow the numbered house photos. The painted repeats are cached
// and anchored in world coordinates so adjoining floor rectangles line up.
const PIXELS_PER_UNIT = 4;
const BRICK = { width: 6.5, length: 3, columns: 24, rows: 24, joint: '#a58a75',
  colours: ['#8d604d', '#9a6853', '#9a715b', '#865e50', '#a47459', '#8e6859', '#7b584e', '#a47b63'] };
const LOBBY_BRICK = { width: 8, length: 2, columns: 24, rows: 24, joint: '#a18f76',
  colours: ['#554941', '#614f46', '#706053', '#8c6c51', '#796255', '#594c45', '#785e4d'] };
const OAK_COLOURS = ['#b9956e', '#c6a27b', '#c09a70', '#caa681', '#b38e68', '#c39f73'];
const PARQUET = { width: 9, length: 5, columns: 20, rows: 20, joint: '#a58766', colours: OAK_COLOURS };
const PLANK = { width: 13, columns: 40, rows: 12, joint: '#a58766', colours: OAK_COLOURS };
const LIBRARY_PASSAGES = [
  { id: 'reading-living-north-passage', flank: 'library-f01-west-flank' },
  { id: 'reading-living-south-passage', flank: 'library-f02-west-flank' },
];
const PARQUET_INFILL = new Set(LIBRARY_PASSAGES.map(({ id }) => id + '-floor'));

// Bedroom photos 05–09 show closely related greige short-pile carpets.
// Keep just the room-to-room colour differences visible in the wider views.
const CARPETS = {
  master: '#b6a79e',
  elizabeth: '#ada29f',
  julia: '#a99d98',
  lucy: '#b7a89e',
};
const SLATE = { width: 37, columns: 4, rows: 4, joint: '#5d5d5c',
  colours: ['#454748', '#494b4b', '#4d4e4d', '#484a48', '#50504e'] };
const UTILITY_TILE = { width: 37, columns: 4, rows: 4, joint: '#82817a',
  colours: ['#696b65', '#716f65', '#74736b', '#6b6d66', '#777568'] };
const MASTER_TILE = { width: 44, columns: 5, rows: 4, joint: '#b9afa1',
  colours: ['#e1d9cc', '#e7ded0', '#e4dcd0', '#e9e0d2', '#ddd5c8'] };
const MASTER_WET_FLOORS = new Set(['master-ensuite', 'master-shower', 'master-shower-access-floor']);
const LINEN_OAK_FLOORS = new Set(['master-store', 'master-store-door-floor-infill', 'master-store-threshold']);

const wrap = (value, period) => (value % period + period) % period;

function surfaceRandom(material, column, row) {
  // Pieces that cross an edge of the tile need the same marks on both sides.
  const stride = Math.max(31, material.columns + 1);
  let seed = Math.imul(1 + wrap(column, material.columns) + stride * wrap(row, material.rows), 2246822519);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function paintBrick(context, material, column, row, across, down) {
  const random = surfaceRandom(material, column, row);
  const cell = material.width * PIXELS_PER_UNIT;
  const x = column * cell + 2, y = row * cell + 2;
  const width = across * cell - 4, height = down * cell - 4;
  context.beginPath();
  context.roundRect(x, y, width, height, 2);
  context.fillStyle = material.colours[Math.floor(random() * material.colours.length)];
  context.fill();

  // Broad washes and faint pitting give the clay some wear without competing
  // with Broichan or small props at play zoom.
  const wash = context.createLinearGradient(x, y, x + width, y + height);
  wash.addColorStop(0, 'rgba(245,216,178,.14)');
  wash.addColorStop(.3 + random() * .4, 'rgba(245,216,178,0)');
  wash.addColorStop(1, 'rgba(41,24,20,.19)');
  context.fillStyle = wash;
  context.fill();
  for (let i = 0; i < 24; i++) {
    context.fillStyle = i % 2 ? 'rgba(246,218,179,.16)' : 'rgba(43,28,22,.20)';
    context.fillRect(x + 1 + random() * (width - 5), y + 1 + random() * (height - 4),
      1 + random() * 3, 1 + random() * 2);
  }
}

function paintOak(context, material, column, row, across, down) {
  const random = surfaceRandom(material, column, row);
  const cell = material.width * PIXELS_PER_UNIT;
  const vertical = down > across;
  const length = Math.max(across, down) * cell, width = cell;
  context.save();
  context.translate(column * cell + (vertical ? cell : 0), row * cell);
  if (vertical) context.rotate(Math.PI / 2);
  context.fillStyle = material.colours[Math.floor(random() * material.colours.length)];
  context.fillRect(1, 1, length - 2, width - 2);
  const wash = context.createLinearGradient(0, 0, 0, width);
  wash.addColorStop(0, 'rgba(255,230,185,.13)');
  wash.addColorStop(1, 'rgba(78,49,29,.11)');
  context.fillStyle = wash;
  context.fillRect(1, 1, length - 2, width - 2);
  context.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const x = 2 + random() * length * .72, y = 4 + random() * (width - 8);
    const span = Math.min(length - x - 2, length * (.1 + random() * .44));
    const bend = (random() - .5) * 7;
    context.strokeStyle = i % 2 ? 'rgba(98,66,40,.19)' : 'rgba(249,218,162,.24)';
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(x + span * .33, y + bend, x + span * .66, y - bend, x + span, y + bend * .25);
    context.stroke();
  }
  if (random() > .67) {
    const x = length * (.22 + random() * .55), y = width * (.28 + random() * .44);
    context.beginPath();
    context.ellipse(x, y, 5, 2, -.12, 0, 2 * Math.PI);
    context.fillStyle = 'rgba(101,63,36,.29)';
    context.fill();
  }
  context.restore();
}

function paintHerringbone(surface, material, paintPiece) {
  const { length, columns, rows } = material;
  // Horizontal pieces occupy half the diagonal bands of the unrotated grid.
  // Vertical pieces fill the other half, including across the tile edges.
  for (let row = 1 - length; row < rows; row++) {
    for (let column = 1 - length; column < columns; column++) {
      const band = wrap(column - row, 2 * length);
      if (band === 0) paintPiece(surface, material, column, row, length, 1);
      if (band === 2 * length - 1) paintPiece(surface, material, column, row, 1, length);
    }
  }
}

function paintLobby(surface, material) {
  for (let row = 0; row < material.rows; row++) {
    for (let column = -(row % 2); column < material.columns; column += material.length) {
      paintBrick(surface, material, column, row, material.length, 1);
    }
  }
}

function paintPlanks(surface, material) {
  // Each row fills the 40-cell repeat with staggered, different-length boards.
  const lengths = [8, 11, 9, 12];
  for (let row = 0; row < material.rows; row++) {
    let start = row * 3 + (row % 3) * 7;
    for (let i = 0; i < lengths.length; i++) {
      const length = lengths[(i + row) % lengths.length];
      const column = wrap(start, material.columns);
      paintOak(surface, material, column, row, length, 1);
      if (column + length > material.columns) paintOak(surface, material, column - material.columns, row, length, 1);
      start += length;
    }
  }
}

function paintCarpet(surface, material) {
  const random = surfaceRandom(material, 0, 0);
  for (let i = 0; i < 7300; i++) {
    const x = random() * surface.canvas.width;
    const y = random() * surface.canvas.height;
    surface.fillStyle = i % 2 ? 'rgba(249,233,222,.18)' : 'rgba(73,56,49,.15)';
    surface.fillRect(x, y, 1.3 + random() * 2.6, 1.2 + random() * 3);
  }
}

function paintSlate(surface, material) {
  const cell = material.width * PIXELS_PER_UNIT;
  for (let row = 0; row < material.rows; row++) {
    for (let column = 0; column < material.columns; column++) {
      const random = surfaceRandom(material, column, row);
      const x = column * cell, y = row * cell;
      surface.fillStyle = material.colours[Math.floor(random() * material.colours.length)];
      surface.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      const cleft = surface.createLinearGradient(x, y, x + cell, y + cell * .64);
      cleft.addColorStop(0, 'rgba(224,217,198,.11)');
      cleft.addColorStop(.4, 'rgba(224,217,198,0)');
      cleft.addColorStop(.66, 'rgba(23,24,25,.08)');
      cleft.addColorStop(1, 'rgba(23,24,25,.19)');
      surface.fillStyle = cleft;
      surface.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      for (let i = 0; i < 20; i++) {
        const px = x + 4 + random() * (cell - 31), py = y + 4 + random() * (cell - 11);
        surface.fillStyle = i % 2 ? 'rgba(218,213,194,.07)' : 'rgba(20,23,25,.12)';
        surface.fillRect(px, py, 5 + random() * 22, 1 + random() * 3);
      }
    }
  }
}

function paintMasterTile(surface, material) {
  const cell = material.width * PIXELS_PER_UNIT;
  for (let row = 0; row < material.rows; row++) {
    for (let column = 0; column < material.columns; column++) {
      const random = surfaceRandom(material, column, row);
      const x = column * cell, y = row * cell;
      surface.save();
      surface.translate(x, y);
      surface.beginPath();
      surface.rect(2, 2, cell - 3, cell - 3);
      surface.clip();
      surface.fillStyle = material.colours[Math.floor(random() * material.colours.length)];
      surface.fillRect(0, 0, cell, cell);
      const wash = surface.createLinearGradient(0, 0, cell, cell);
      wash.addColorStop(0, 'rgba(253,247,233,.38)');
      wash.addColorStop(.59, 'rgba(253,247,233,0)');
      wash.addColorStop(1, 'rgba(138,114,90,.12)');
      surface.fillStyle = wash;
      surface.fillRect(0, 0, cell, cell);
      // Pale diagonal calcite-like veins, scaled to the large tiles in MES-2.
      for (let vein = 0; vein < 3; vein++) {
        const start = random() * cell, depth = random() * cell * .8;
        const across = cell * (.28 + random() * .45);
        const down = (random() - .25) * cell * .53;
        surface.beginPath();
        surface.moveTo(start, depth);
        surface.lineTo(start + across * .33, depth + down * .42);
        surface.lineTo(start + across * .51, depth + down * .37);
        surface.quadraticCurveTo(start + across * .68, depth + down * .79, start + across, depth + down);
        surface.lineWidth = vein === 0 ? 3.3 : 1.45;
        surface.strokeStyle = vein === 0 ? 'rgba(169,123,91,.19)' : 'rgba(153,114,87,.13)';
        surface.stroke();
      }
      surface.restore();
    }
  }
}

export function createFloorSurfaceRenderer(context, architecture) {
  const owner = context.canvas?.ownerDocument;
  if (!owner) return null;
  function makeTile(material, paint) {
    const tile = owner.createElement('canvas');
    tile.width = material.columns * material.width * PIXELS_PER_UNIT;
    tile.height = material.rows * material.width * PIXELS_PER_UNIT;
    const surface = tile.getContext('2d');
    if (!surface) return null;
    surface.fillStyle = material.joint;
    surface.fillRect(0, 0, tile.width, tile.height);
    paint(surface, material);
    return tile;
  }
  function pattern(tile, transform) {
    const repeat = tile && context.createPattern(tile, 'repeat');
    repeat?.setTransform(transform);
    return repeat;
  }

  const scale = 1 / PIXELS_PER_UNIT, diagonal = Math.SQRT1_2 * scale;
  const diagonalAcrossHouse = { a: diagonal, b: -diagonal, c: diagonal, d: diagonal };
  const alongCorridor = { a: 0, b: scale, c: -scale, d: 0 };
  const mainBrick = pattern(makeTile(BRICK, (surface, material) => paintHerringbone(surface, material, paintBrick)), diagonalAcrossHouse);
  const lobbyBrick = pattern(makeTile(LOBBY_BRICK, paintLobby), alongCorridor);
  const parquet = pattern(makeTile(PARQUET, (surface, material) => paintHerringbone(surface, material, paintOak)), diagonalAcrossHouse);
  const oakTile = makeTile(PLANK, paintPlanks);
  const corridorOak = pattern(oakTile, alongCorridor);
  const patterns = { brick: mainBrick, 'dark-brick': lobbyBrick, 'herringbone-oak': parquet, oak: corridorOak };
  const worldScale = { a: scale, d: scale };
  const carpetPatterns = Object.fromEntries(Object.entries(CARPETS).map(([room, joint]) => [
    room, pattern(makeTile({ width: 8, columns: 12, rows: 12, joint }, paintCarpet), worldScale),
  ]));
  const bathroom = architecture.floorZones.find(floor => floor.id === 'bathroom').rect;
  const utility = architecture.floorZones.find(floor => floor.id === 'utility').rect;
  const master = architecture.floorZones.find(floor => floor.id === 'master-ensuite').rect;
  // The two service thresholds carry their own room finish right to the lobby.
  const bathroomSlate = pattern(makeTile(SLATE, paintSlate), { ...worldScale, e: bathroom.x, f: bathroom.y });
  const utilityTile = pattern(makeTile(UTILITY_TILE, paintSlate), { ...worldScale, e: utility.x, f: utility.y });
  const masterTile = pattern(makeTile(MASTER_TILE, paintMasterTile), { ...worldScale, e: master.x, f: master.y });

  const mainRoom = architecture.floorZones.find(floor => floor.id === 'kitchen').rect;
  const north = mainRoom.y, south = mainRoom.y + mainRoom.height;
  const courseDepth = BRICK.length * BRICK.width;
  const courseTile = makeTile({ ...BRICK, rows: BRICK.length }, (surface, material) => {
    for (let column = 0; column < material.columns; column++) paintBrick(surface, material, column, 0, 1, material.length);
  });
  const northCourse = pattern(courseTile, { a: scale, d: scale, f: north });
  const southCourse = pattern(courseTile, { a: scale, d: scale, f: south - courseDepth });

  const divider = architecture.wallSegments.find(wall => wall.id === 'reading-living-divider').rect;
  const libraryEdge = divider.x + divider.width;
  const libraryTrim = LIBRARY_PASSAGES.flatMap(({ id, flank }) => {
    const { rect: opening } = architecture.passages.find(passage => passage.id === id);
    const { rect: jamb } = architecture.wallSegments.find(wall => wall.id === flank);
    const x = jamb.x + jamb.width, width = Math.min(libraryEdge, opening.x + opening.width) - x;
    // The photos show a straight board at each edge of the shelved passages.
    return [opening.y, opening.y + opening.height - PARQUET.width].map(y => ({
      rect: { x, y, width, height: PARQUET.width },
      boards: pattern(oakTile, { a: scale, d: scale, f: y }),
    }));
  });

  function fill(paint, { x, y, width, height }) {
    if (!paint) return;
    context.fillStyle = paint;
    context.fillRect(x, y, width, height);
  }

  return {
    draw(zone) {
      const { material } = zone;
      if (MASTER_WET_FLOORS.has(zone.id)) {
        fill(masterTile, zone.rect);
        return true;
      }
      if (LINEN_OAK_FLOORS.has(zone.id)) {
        fill(corridorOak, zone.rect);
        return true;
      }
      if (zone.id === 'master-ensuite-threshold') {
        const { x, y, width, height } = zone.rect;
        fill(carpetPatterns.master, { x, y, width, height: height / 2 });
        fill(masterTile, { x, y: y + height / 2, width, height: height / 2 });
        return true;
      }
      if (material === 'carpet') {
        const room = zone.id === 'wing-south-floor-infill' ? 'lucy' : zone.id.split('-')[0];
        fill(carpetPatterns[room] ?? carpetPatterns.master, zone.rect);
        return true;
      }
      if (material === 'slate') {
        fill(zone.id.startsWith('utility') || zone.rect.x >= utility.x ? utilityTile : bathroomSlate, zone.rect);
        return true;
      }
      if (!patterns[material]) return false;
      fill(patterns[material], zone.rect);
      if (material === 'brick') {
        const { x, y, width, height } = zone.rect;
        const courseHeight = Math.min(height, courseDepth);
        if (Math.abs(y - north) < .01) fill(northCourse, { x, y, width, height: courseHeight });
        if (Math.abs(y + height - south) < .01) fill(southCourse,
          { x, y: south - courseHeight, width, height: courseHeight });
        // The floor rectangles bridge the whole opening to the living room.
        // The timber ends against the divider face and brick fills the rest.
        if (PARQUET_INFILL.has(zone.id)) fill(parquet,
          { x, y, width: Math.max(0, Math.min(width, libraryEdge - x)), height });
      }
      return true;
    },
    drawLibraryTrim() {
      for (const { rect, boards } of libraryTrim) fill(boards, rect);
    },
  };
}
