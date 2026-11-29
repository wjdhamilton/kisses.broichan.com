import assert from 'node:assert/strict';
import { createNavigationQueue } from '../src/navigation-queue.js';
import { createRouteSearch } from '../src/navigation-search.js';

function complete(queue, request, limit = 10000) {
  let result = request();
  for (let frame = 0; frame < limit && result.status === 'pending'; frame += 1) {
    queue.advance(); result = request();
  }
  assert.notEqual(result.status, 'pending', 'A finite search must eventually leave the queue.');
  return result;
}

// Work from all owners shares a single clock budget, including factories.
{
  let clock = 0, factories = 0;
  const trace = [];
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 100, now: () => clock });
  const request = (owner, priority) => queue.request(owner, 'target', () => {
    factories += 1; clock += 0.5;
    return (function* () {
      for (let step = 0; step < 8; step += 1) { trace.push(owner); clock += 0.5; yield; }
      return [{ x: owner === 'urgent' ? 1 : 2, y: 0 }];
    })();
  }, { priority });
  assert.equal(request('urgent', 3).status, 'pending');
  assert.equal(request('ordinary', 0).status, 'pending');
  assert.equal(factories, 0, 'request() must not invoke an iterator factory.');
  for (let frame = 0; frame < 3; frame += 1) {
    queue.advance();
    assert.ok(queue.stats().lastAdvanceMs <= 2, 'Owners must share the same two-millisecond clock budget.');
    assert.ok(queue.stats().maxAdvanceMs <= 2);
    assert.ok(queue.stats().totalAdvanceMs >= queue.stats().lastAdvanceMs);
  }
  assert.equal(factories, 2);
  assert.ok(trace.includes('ordinary'), 'Urgent work must not starve an ordinary owner.');
  const result = complete(queue, () => request('ordinary', 0));
  assert.equal(result.status, 'found');
  const urgent = complete(queue, () => request('urgent', 3));
  assert.equal(urgent.status, 'found');
  urgent.route[0].x = 999; urgent.route.shift();
  assert.deepEqual(request('urgent', 3).route, [{ x: 1, y: 0 }], 'Route consumers must not mutate the cached result.');
}

// Constant clocks still have a global work cap and deterministic round robin.
{
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 4, now: () => 0 });
  const counts = new Map();
  for (const [owner, priority] of [['a', 3], ['b', 3], ['c', 0]]) {
    queue.request(owner, 'route', function* () {
      while (true) { counts.set(owner, (counts.get(owner) ?? 0) + 1); yield; }
    }, { priority });
  }
  for (let frame = 0; frame < 8; frame += 1) {
    queue.advance();
    assert.ok(queue.stats().lastAdvanceSteps <= 4);
    assert.ok(queue.stats().maxAdvanceSteps <= 4);
  }
  assert.ok([...['a', 'b', 'c']].every(owner => counts.get(owner) > 0));
  queue.cancel('b');
  assert.equal(queue.stats().pending, 2);
  queue.clear();
  assert.equal(queue.stats().pending, 0);
  assert.equal(queue.stats().cached, 0);
  assert.equal(queue.stats().owners, 0);
}

// Cancellation and generation changes invalidate queued, publishing and cached
// work. A previous task's success must never satisfy its replacement task.
{
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 3, now: () => 0 });
  let token = 1, factories = 0;
  const request = () => {
    const generation = token;
    return queue.request('actor', 'same-position', () => {
      factories += 1;
      return (function* () { yield; return [{ x: generation, y: 0 }]; })();
    }, { isCurrent: () => token === generation });
  };
  request(); token = 2;
  queue.advance();
  assert.equal(factories, 0, 'An obsolete request must not even construct its search.');
  assert.deepEqual(complete(queue, request).route, [{ x: 2, y: 0 }]);
  token = 3;
  assert.equal(request().status, 'pending');
  assert.deepEqual(complete(queue, request).route, [{ x: 3, y: 0 }]);
  queue.cancel('actor');
  assert.equal(request().status, 'pending');
  queue.clear();
  let current = true;
  queue.request('publishing', 'long', function* () {
    return Array.from({ length: 100 }, (_, x) => ({ x, y: 0 }));
  }, { isCurrent: () => current });
  queue.advance(); current = false; queue.advance();
  assert.equal(queue.stats().pending, 0);
  assert.equal(queue.stats().cached, 0);
}

// Alternative endpoints retain their own short-lived results rather than
// evicting the first failed approach during the next candidate cycle.
{
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 1000, now: () => 0 });
  let factories = 0;
  const request = key => queue.request('lucy', key, function* () { factories += 1; return null; });
  for (let key = 0; key < 24; key += 1) request(key);
  queue.advance();
  for (let key = 0; key < 24; key += 1) assert.equal(request(key).status, 'unreachable');
  assert.equal(factories, 24);
  for (let frame = 0; frame < 30; frame += 1) queue.advance();
  assert.equal(queue.stats().owners, 0, 'Expired results must release an owner even if it never polls again.');
  assert.equal(queue.stats().cached, 0);
  assert.equal(request(0).status, 'pending', 'Finished results must expire after bounded frames.');
  for (let key = 100; key < 140; key += 1) request(key);
  assert.equal(queue.stats().cached, 32, 'Each owner must have a bounded candidate cache.');
  queue.clear();
}

// A caller can consume a completed path so later replans start at its new
// physical origin, without losing cached failures for alternative endpoints.
{
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 100, now: () => 0 });
  const foundFactory = function* () { return [{ x: 12, y: 18 }]; };
  const failedFactory = function* () { return null; };
  queue.request('actor', 'route', foundFactory);
  queue.request('actor', 'blocked-alternative', failedFactory);
  queue.advance();
  const found = queue.request('actor', 'route', foundFactory, { consumeFound: true });
  assert.equal(found.status, 'found');
  assert.deepEqual(found.route, [{ x: 12, y: 18 }]);
  assert.equal(queue.request('actor', 'route', foundFactory).status, 'pending');
  assert.equal(queue.request('actor', 'blocked-alternative', failedFactory).status, 'unreachable');
}

const bounds = { x: 0, y: 0, width: 120, height: 120 };
const pointDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function searchResult(options, { maxSteps = 32 } = {}) {
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps, now: () => 0 });
  const request = () => queue.request('search', 'target', () => createRouteSearch(options));
  return { result: complete(queue, request), queue };
}

// Direct joins, nearest-node connectors, A* and reconstruction are all broken
// into cooperative units; no collision callback receives an unbounded segment.
{
  const calls = [];
  let walkQueries = 0;
  const options = {
    start: { x: 1, y: 1 }, target: { x: 109, y: 109 }, bounds,
    isWalkable: () => { walkQueries += 1; return true; },
    canTraverse: (from, to) => { calls.push(pointDistance(from, to)); return true; },
  };
  const iterator = createRouteSearch(options);
  assert.equal(walkQueries, 0, 'Creating a search iterator must not query geometry.');
  iterator.next(); assert.equal(walkQueries, 1);
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 4, now: () => 0 });
  const request = () => queue.request('long-connector', 'target', () => createRouteSearch(options));
  request(); queue.advance();
  assert.equal(request().status, 'pending', 'A long endpoint connector must span multiple frames.');
  const result = complete(queue, request);
  assert.equal(result.status, 'found');
  assert.ok(calls.every(length => length <= 3.000001));
  let previous = options.start;
  for (const point of result.route) {
    assert.ok(point.x === previous.x || point.y === previous.y, 'Axis joins must preserve the player movement contract.');
    previous = point;
  }
  assert.deepEqual(result.route.at(-1), options.target);
  assert.ok(queue.stats().frame > 10);
  const direct = searchResult({ ...options, connector: 'direct' }).result;
  assert.deepEqual(direct.route, [options.target]);
}

// A real detour forces endpoint admission and heap search, including a
// successful reconstruction after many budgeted turns.
{
  const wall = { x: 36, top: 0, bottom: 84 };
  const crossesWall = (from, to) => Math.min(from.x, to.x) <= wall.x && Math.max(from.x, to.x) >= wall.x
    && Math.min(from.y, to.y) < wall.bottom && Math.max(from.y, to.y) >= wall.top;
  const segments = [];
  const options = {
    start: { x: 7, y: 7 }, target: { x: 79, y: 31 }, bounds, cellSize: 12,
    isWalkable: point => point.x >= 0 && point.y >= 0 && point.x <= 120 && point.y <= 120
      && !(point.x === wall.x && point.y < wall.bottom),
    canTraverse: (from, to) => { segments.push([from, to]); return !crossesWall(from, to); },
  };
  const { result, queue } = searchResult(options, { maxSteps: 7 });
  assert.equal(result.status, 'found');
  assert.ok(result.route.some(point => point.y >= wall.bottom), 'The route must go around the wall.');
  assert.deepEqual(result.route.at(-1), options.target);
  assert.ok(segments.every(([a, b]) => pointDistance(a, b) <= 3.000001));
  assert.ok(queue.stats().frame > 3);
  const blocked = searchResult({ ...options, canTraverse: () => false }).result;
  assert.equal(blocked.status, 'unreachable');
}

// A reach goal may be beside an occupied target; only candidates with actual
// target visibility can finish the route.
{
  const target = { x: 90, y: 60 }, reach = 30;
  const result = searchResult({
    start: { x: 5, y: 60 }, target, bounds, connector: 'direct', reach,
    isWalkable: point => pointDistance(point, target) > 20,
    canTraverse: () => true,
    canReachTarget: point => point.y <= target.y,
  }).result;
  assert.equal(result.status, 'found');
  assert.ok(pointDistance(result.route.at(-1), target) <= reach);
  assert.ok(result.route.at(-1).y <= target.y);
}

console.log('Navigation queue PASS: shared clock/work budgets, lazy factories, fair owner turns, cancellation and generation validity, isolated bounded caches, budgeted connectors/A*/publication and reach goals.');
