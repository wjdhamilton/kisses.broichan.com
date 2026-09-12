import assert from 'node:assert/strict';
import { moveFurnitureAgainstWalls, resizeFurnitureAgainstWalls, resizeFurnitureFromHandle,
  furnitureResizeHandles, canRotateFurnitureAgainstWalls } from '../src/furniture-wall-collision.js';
import { furnitureBounds, positionedFurniture } from '../src/furniture-placements.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const piece = { rect: { x: 10, y: 20, width: 20, height: 10 } };
const wall = { rect: { x: 50, y: -100, width: 2, height: 300 } };
let position = moveFurnitureAgainstWalls(piece, { x: 300, y: 40 }, [wall]);
near(position.x, 30); near(position.y, 40);
position = moveFurnitureAgainstWalls(positionedFurniture(piece, position), { x: 300, y: 50 }, [wall]);
near(position.x, 30); near(position.y, 50);
position = moveFurnitureAgainstWalls(positionedFurniture(piece, position), { x: 10, y: 50 }, [wall]);
near(position.x, 10);
const horizontal = { rect: { x: -100, y: 60, width: 400, height: 2 } };
position = moveFurnitureAgainstWalls(piece, { x: 300, y: 200 }, [wall, horizontal]);
near(position.x, 30); near(position.y, 50);
const doorway = [{ rect: { x: 50, y: -100, width: 2, height: 115 } }, { rect: { x: 50, y: 35, width: 2, height: 100 } }];
near(moveFurnitureAgainstWalls(piece, { x: 100, y: 20 }, doorway).x, 100);
near(moveFurnitureAgainstWalls({ rect: { ...piece.rect, height: 30 } }, { x: 100, y: 20 }, doorway).x, 30);
for (const item of [
  { ...piece, rotationDegrees: 37 },
  { ...piece, outline: 'triangle', rotationDegrees: 45 },
  { circle: { x: 20, y: 25, radius: 8 } },
  { ellipse: { x: 20, y: 25, radiusX: 10, radiusY: 5 } },
  { ellipse: { x: 20, y: 25, radiusX: 10, radiusY: 5 }, rotationDegrees: 37 },
]) {
  const stopped = moveFurnitureAgainstWalls(item, { x: 100, y: 25 }, [wall]);
  const bounds = furnitureBounds(positionedFurniture(item, stopped));
  assert.ok(bounds.x + bounds.width <= wall.rect.x + 1e-7, 'Full oriented/curved footprint stops before the wall');
}
const recessed = { rect: { x: 45, y: 20, width: 10, height: 10 } };
near(moveFurnitureAgainstWalls(recessed, { x: 46, y: 20 }, [wall]).x, 45);
near(moveFurnitureAgainstWalls(recessed, { x: 30, y: 20 }, [wall]).x, 30);
near(moveFurnitureAgainstWalls(recessed, { x: 45, y: 40 }, [wall]).y, 40);
const stretched = resizeFurnitureAgainstWalls(piece, resizeFurnitureFromHandle(piece, 'east', { x: 100, y: 0 }), [wall]);
near(stretched.x, 10); near(stretched.width, 40);
const shrunk = resizeFurnitureAgainstWalls(piece, resizeFurnitureFromHandle(piece, 'west', { x: 100, y: 0 }), [wall]);
near(shrunk.width, 0.75); near(shrunk.x + shrunk.width, 30);
const rotated = { ...piece, rotationDegrees: 37 };
const eastDelta = { x: 12 * Math.cos(37 * Math.PI / 180), y: 12 * Math.sin(37 * Math.PI / 180) };
const resizedRotated = positionedFurniture(rotated, resizeFurnitureFromHandle(rotated, 'east', eastDelta));
const oldWest = furnitureResizeHandles(rotated).find(h => h.edge === 'west');
const newWest = furnitureResizeHandles(resizedRotated).find(h => h.edge === 'west');
near(oldWest.x, newWest.x); near(oldWest.y, newWest.y); near(resizedRotated.rect.width, 32);
const touching = { rect: { x: 10, y: 20, width: 40, height: 10 } };
assert.equal(canRotateFurnitureAgainstWalls(touching, 13, [wall]), false);
assert.equal(canRotateFurnitureAgainstWalls(piece, 13, [wall]), true);
assert.equal(canRotateFurnitureAgainstWalls({ circle: { x: 42, y: 30, radius: 8 } }, 90, [wall]), true);
assert.equal(canRotateFurnitureAgainstWalls({ ellipse: { x: 40, y: 30, radiusX: 4, radiusY: 15 } }, 90, [wall]), false);
console.log('Furniture wall PASS: swept fast drags, sliding/corners, openings, rotated rectangles/triangles/ellipses, round pieces, recessed baseline escape, stretch limits, anchored rotated handles and rotation clearance.');
