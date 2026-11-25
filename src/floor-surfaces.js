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
