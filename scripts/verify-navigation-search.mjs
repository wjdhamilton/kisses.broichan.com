import assert from 'node:assert/strict';
import { sweptCircleTouchesSolid } from '../src/collision-geometry.js';
import { createRouteSearch } from '../src/navigation-search.js';

function findRoute(options) {
  const search = createRouteSearch(options);
  for (let steps = 0; steps < 10000; steps++) {
    const result = search.next();
    if (result.done) return result.value;
  }
  assert.fail('A small finite search exceeded 10,000 cooperative steps.');
}

function checkedAxisLength(start, route, clear) {
  let previous = start, length = 0;
  for (const next of route) {
    assert.ok(next.x === previous.x || next.y === previous.y, 'Axis route must respect physical movement.');
    assert.ok(clear(previous, next), 'Every complete route segment must clear the obstacles.');
    length += Math.abs(previous.x - next.x) + Math.abs(previous.y - next.y);
    previous = next;
  }
  return length;
}

// Exercise each of the 1,024 obstacle patterns on a 4 × 3 grid with the two
// top corners fixed as endpoints. Uniform-cost BFS independently determines
// both reachability and the shortest distance, including detours and dead ends.
const width = 4, height = 3, cellSize = 12;
const start = { x: 6, y: 6 }, target = { x: 42, y: 6 };
function shortestGridDistance(open) {
  const queue = [[0, 0]], visited = new Set([0]);
  for (const [id, steps] of queue) {
    if (id === width - 1) return steps * cellSize;
    const column = id % width, row = Math.floor(id / width);
    for (const [x, y] of [[column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]]) {
      const next = y * width + x;
      if (x < 0 || x >= width || y < 0 || y >= height || !open[next] || visited.has(next)) continue;
      visited.add(next);
      queue.push([next, steps + 1]);
    }
  }
  return Infinity;
}

for (let mask = 0; mask < 1024; mask++) {
  let bit = 0;
  const open = Array.from({ length: width * height }, (_, index) =>
    index === 0 || index === width - 1 || (mask & (1 << bit++)) !== 0);
  const cell = p => ({ x: Math.floor(p.x / cellSize), y: Math.floor(p.y / cellSize) });
  const clear = (from, to) => {
    const a = cell(from), b = cell(to);
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) {
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) if (!open[y * width + x]) return false;
    }
    return true;
  };
  const expected = shortestGridDistance(open);
  const route = findRoute({ start, target, cellSize, bounds: { x: 0, y: 0, width: 48, height: 36 },
    isWalkable: p => clear(p, p), canTraverse: clear });
  assert.equal(route === null ? Infinity : checkedAxisLength(start, route, clear), expected, 'Obstacle mask ' + mask);
  if (route) assert.deepEqual(route.at(-1), target);
}

// Both cardinal exits from the grid centre at (6,6) are blocked. The off-grid
// point (9,9) can join it or a different centre with an open exit. Test both
// directions so neither end of a detour can be stranded by the nearest centre.
{
  const obstacles = [[12, 6], [6, 12], [42, 18], [9, 18]].map(([x, y]) => ({ type: 'circle', x, y, radius: 1 }));
  const clear = (a, b) => obstacles.every(solid => !sweptCircleTouchesSolid(a, b, 0.5, solid));
  const endpoints = [{ x: 9, y: 9 }, { x: 42, y: 30 }];
  for (const [index, start] of endpoints.entries()) {
    const target = endpoints[1 - index];
    const route = findRoute({ start, target, bounds: { x: 0, y: 0, width: 48, height: 48 },
      isWalkable: p => clear(p, p), canTraverse: clear });
    assert.ok(route);
    assert.equal(checkedAxisLength(start, route, clear), 54, 'A clear shortest axis path exists past the dead end.');
    assert.deepEqual(route.at(-1), target);
  }
}

// For axis movement the least walking distance to the reach ring is attained
// at its southwest 45-degree sample, while the closest Euclidean sample differs.
{
  const start = { x: 5, y: 24 }, target = { x: 60, y: 60 };
  const route = findRoute({ start, target, bounds: { x: 0, y: 0, width: 120, height: 120 },
    reach: 26, isWalkable: () => true, canTraverse: () => true });
  const expected = (target.x - start.x) + (target.y - start.y) - 24 * Math.SQRT2;
  assert.ok(Math.abs(checkedAxisLength(start, route, () => true) - expected) < 1e-8);
}

// A clear connector to a farther part of the ring must not hide a shorter
// detour to another permitted endpoint behind the first rectangle.
{
  const start = { x: 42, y: 30 }, target = { x: 90, y: 66 };
  const obstacles = [[44, 26, 6, 29], [52, 52, 22, 29], [84, 62, 22, 25]]
    .map(([x, y, width, height]) => ({ type: 'rect', x, y, width, height }));
  const clear = (a, b) => obstacles.every(solid => !sweptCircleTouchesSolid(a, b, 1, solid));
  const options = { start, bounds: { x: 0, y: 0, width: 144, height: 120 }, isWalkable: p => clear(p, p), canTraverse: clear };
  const near = { x: target.x - 36 * Math.SQRT1_2, y: target.y - 36 * Math.SQRT1_2 };
  const witness = checkedAxisLength(start, findRoute({ ...options, target: near }), clear);
  const route = findRoute({ ...options, target, reach: 38 });
  assert.ok(checkedAxisLength(start, route, clear) <= witness + 1e-8);
  assert.ok(Math.hypot(route.at(-1).x - target.x, route.at(-1).y - target.y) <= 38);
}

console.log('Navigation search PASS: BFS agreement on 1,024 grids, off-grid detours in both directions and axis reach distance.');
