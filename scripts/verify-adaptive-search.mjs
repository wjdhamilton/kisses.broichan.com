import assert from 'node:assert/strict';
import { createRouteSearch } from '../src/navigation-search.js';
import { createNavigationQueue } from '../src/navigation-queue.js';
import { createGapRefinementRegions } from '../src/navigation-portals.js';
import { circleTouchesSolid, sweptCircleTouchesSolid } from '../src/collision-geometry.js';

function complete(options, limit = 1000000) {
  const iterator = createRouteSearch(options);
  for (let steps = 0; steps < limit; steps += 1) {
    const result = iterator.next();
    if (result.done) return result.value;
  }
  assert.fail('Adaptive search exceeded its finite fixture work limit.');
}

function environment(bounds, solids, radius, floor = () => true) {
  const isWalkable = p => p.x >= bounds.x + radius && p.y >= bounds.y + radius
    && p.x <= bounds.x + bounds.width - radius && p.y <= bounds.y + bounds.height - radius
    && floor(p) && !solids.some(s => circleTouchesSolid(p.x, p.y, radius, s));
  const canTraverse = (a, b) => isWalkable(a) && isWalkable(b)
    && !solids.some(s => sweptCircleTouchesSolid(a, b, radius, s));
  return { isWalkable, canTraverse };
}

function validateRoute(options, route, { exactTarget = true } = {}) {
  assert.ok(route?.length, 'A physically connected route must be found.');
  let from = options.start;
  for (const to of route) {
    assert.ok(to.x >= options.bounds.x && to.y >= options.bounds.y
      && to.x <= options.bounds.x + options.bounds.width && to.y <= options.bounds.y + options.bounds.height,
    'Every graph and portal point must remain inside the requested search bounds.');
    assert.ok(options.isWalkable(to), 'Every returned waypoint must admit the full body.');
    assert.ok(options.canTraverse(from, to), 'The complete returned segment must clear solids.');
    if (options.connector === 'axis') assert.ok(Math.abs(to.x - from.x) < 1e-6 || Math.abs(to.y - from.y) < 1e-6,
      'Forced returns need axis connectors at every coarse, fine and portal join.');
    from = to;
  }
  if (exactTarget) assert.deepEqual(from, options.target);
  return route;
}

const bounds = { x: 0, y: 0, width: 204, height: 120 };
const solids = [{ type: 'rect', x: 60, y: 0, width: 84, height: 20 },
  { type: 'rect', x: 60, y: 57, width: 84, height: 63 }];
const radius = 17;
const gap = { start: { x: 30, y: 90 }, target: { x: 174, y: 90 }, bounds,
  connector: 'axis', ...environment(bounds, solids, radius) };

// The 37-unit passage admits a radius-17 body but misses every coarse row.
// A lazily discovered whole-gap patch must repair it without refining rooms.
assert.equal(complete({ ...gap, refine: false }), null);
let gapFactoryCalls = 0;
const gapHints = function* () {
  gapFactoryCalls += 1;
  return yield* createGapRefinementRegions({ solids, radius, bounds });
};
validateRoute(gap, complete({ ...gap, getRefineRegions: gapHints }));
assert.equal(gapFactoryCalls, 1);
validateRoute(gap, complete({ ...gap, getRefineRegions: gapHints,
  refineRegions: [{ id: 'short-authored-opening', rect: { x: 31, y: 0, width: 79, height: 86 } }] }));
assert.equal(complete({ ...gap, getRefineRegions: gapHints, maxFineNodes: 1 }), null,
  'The node cap must bound all supplied and automatic fine patches.');

// A relevant frozen blocker may have moved clear while coarse work ran.
// Stop before constructing fallback metadata so its owner can request afresh.
{
  let phaseChecks = 0;
  assert.equal(complete({ ...gap,
    canContinue: () => { phaseChecks += 1; return false; },
    portals: [{ get points() { assert.fail('An obsolete coarse miss must not construct its portal graph.'); } }],
    getRefineRegions: function* () { assert.fail('An obsolete coarse miss must not invoke fine metadata.'); },
  }), null);
  assert.equal(phaseChecks, 1);
}

// Authored off-grid doorway anchors repair a coarse miss before any fine work.
{
  const b = { x: 0, y: 0, width: 144, height: 144 };
  const s = [{ type: 'rect', x: 54, y: 0, width: 12, height: 49 },
    { type: 'rect', x: 54, y: 79, width: 12, height: 65 }];
  const options = { start: { x: 20, y: 20 }, target: { x: 120, y: 20 }, bounds: b,
    connector: 'axis', ...environment(b, s, 14) };
  const portals = [{ id: 'door', points: [{ x: 39, y: 64 }, { x: 60, y: 64 }, { x: 81, y: 64 }] }];
  assert.equal(complete({ ...options, refine: false }), null);
  validateRoute(options, complete({ ...options, portals, getRefineRegions: function* () {
    assert.fail('A usable portal must not trigger fine-region metadata.');
  } }));
  const sealed = [...s, { type: 'rect', x: 54, y: 49, width: 12, height: 30 }];
  assert.equal(complete({ ...options, ...environment(b, sealed, 14), portals,
    refineRegions: [{ rect: { x: 20, y: 20, width: 100, height: 100 } }] }), null,
  'Portal metadata must never bridge a physically sealed opening.');
}

// Narrow turning passages have no coarse admission nodes. Two local patches
// connect only through the supplied bridge, requiring portal-to-fine joins.
{
  const b = { x: 0, y: 0, width: 156, height: 156 };
  const inRect = (p, x, y, width, height) => p.x >= x && p.x <= x + width && p.y >= y && p.y <= y + height;
  const clear = p => inRect(p, 24, 24, 2, 62) || inRect(p, 24, 84, 98, 2) || inRect(p, 120, 24, 2, 62);
  const canTraverse = (a, b) => {
    const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.2));
    for (let i = 0; i <= count; i += 1) if (!clear({ x: a.x + (b.x - a.x) * i / count,
      y: a.y + (b.y - a.y) * i / count })) return false;
    return true;
  };
  const options = { start: { x: 25, y: 25 }, target: { x: 121, y: 25 }, bounds: b,
    connector: 'axis', isWalkable: clear, canTraverse, maxRefineRegions: 2,
    refineRegions: [{ rect: { x: 24, y: 24, width: 38, height: 62 } },
      { rect: { x: 84, y: 24, width: 38, height: 62 } }] };
  assert.equal(complete({ ...options, refine: false }), null);
  assert.equal(complete(options), null, 'Separated fine patches alone must not invent a bridge.');
  validateRoute(options, complete({ ...options, portals: [{ id: 'bridge', points:
    [{ x: 61, y: 85 }, { x: 73, y: 85 }, { x: 85, y: 85 }] }] }));
}

// The same physical strip rotated by 22.5 degrees still needs only local fine
// work. Its rotated floor prevents an irrelevant detour around the furniture.
{
  const angle = 22.5, cosine = Math.cos(angle * Math.PI / 180), sine = Math.sin(angle * Math.PI / 180);
  const transform = p => ({ x: 150 + cosine * (p.x - 102) - sine * (p.y - 60),
    y: 150 + sine * (p.x - 102) + cosine * (p.y - 60) });
  const inverse = p => ({ x: 102 + cosine * (p.x - 150) + sine * (p.y - 150),
    y: 60 - sine * (p.x - 150) + cosine * (p.y - 150) });
  const b = { x: 0, y: 0, width: 300, height: 300 };
  const s = solids.map(r => {
    const centre = transform({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    return { type: 'rotated-rect', x: centre.x - r.width / 2, y: centre.y - r.height / 2,
      width: r.width, height: r.height, rotationDegrees: angle };
  });
  const floor = p => { const q = inverse(p); return q.x >= radius && q.x <= 204 - radius
    && q.y >= radius && q.y <= 120 - radius; };
  const options = { start: transform(gap.start), target: transform(gap.target), bounds: b,
    connector: 'direct', ...environment(b, s, radius, floor) };
  assert.equal(complete({ ...options, refine: false }), null);
  validateRoute(options, complete({ ...options,
    getRefineRegions: () => createGapRefinementRegions({ solids: s, radius, bounds: b }) }));
}

// Direct/coarse success and physically unavailable goals must keep the lazy
// fallback untouched. Reach goals retain their actual approach/LOS predicate.
{
  let factoryCalls = 0;
  const lazy = function* () { factoryCalls += 1; return []; };
  const open = { ...gap, ...environment(bounds, [], radius), getRefineRegions: lazy };
  validateRoute(open, complete(open));
  const detourSolids = [{ type: 'rect', x: 75, y: 50, width: 24, height: 70 }];
  const coarse = { ...gap, ...environment(bounds, detourSolids, 10), getRefineRegions: lazy,
    portals: [{ get points() { assert.fail('A successful ordinary grid route must not build a portal graph.'); } }] };
  validateRoute(coarse, complete(coarse));
  assert.equal(complete({ ...gap, target: { x: 80, y: 80 }, getRefineRegions: lazy }), null);
  assert.equal(factoryCalls, 0, 'Only failed coarse searches with physical goals may request refinement metadata.');
  const reachOptions = { ...gap, target: { x: 174, y: 80 }, reach: 28,
    canReachTarget: p => p.y < 75, getRefineRegions: gapHints };
  const route = validateRoute(reachOptions, complete(reachOptions), { exactTarget: false });
  assert.ok(Math.hypot(route.at(-1).x - reachOptions.target.x, route.at(-1).y - reachOptions.target.y) <= 28);
  assert.ok(reachOptions.canReachTarget(route.at(-1)));
  const goalQueries = reach => {
    let calls = 0;
    complete({ ...open, reach, isWalkable: p => { calls += 1; return open.isWalkable(p); } });
    return calls;
  };
  assert.equal(goalQueries(2), goalQueries(0), 'A zero-radius reach shell must not repeat one goal seventeen times.');
}

// A world-wide doorway cache cannot let a bounded request route outside its
// rectangle, even if the physical callback accepts points there.
{
  const b = { x: 0, y: 0, width: 120, height: 120 };
  const s = [{ type: 'rect', x: 54, y: 0, width: 12, height: 120 }];
  const clear = p => !s.some(solid => circleTouchesSolid(p.x, p.y, 1, solid));
  const options = { start: { x: 20, y: 30 }, target: { x: 100, y: 30 }, bounds: b,
    connector: 'axis', isWalkable: clear,
    canTraverse: (a, b) => !s.some(solid => sweptCircleTouchesSolid(a, b, 1, solid)), refine: false,
    portals: [{ points: [{ x: 42, y: 110 }, { x: 42, y: 126 }, { x: 78, y: 126 }, { x: 78, y: 110 }] }] };
  assert.equal(complete(options), null, 'An out-of-bounds portal chain must be severed.');
}

// Fine setup and collision work run through the existing combined queue budget.
// Invalidation during metadata creation must discard every old search result.
{
  let clock = 0, generation = 1, metadataEntered = false;
  const queue = createNavigationQueue({ budgetMs: 2, maxSteps: 40, now: () => clock });
  const request = () => {
    const token = generation;
    return queue.request('adaptive', 'same-goal', () => createRouteSearch({ ...gap,
      isWalkable: p => { clock += 0.1; return gap.isWalkable(p); },
      canTraverse: (a, b) => {
        assert.ok(Math.hypot(b.x - a.x, b.y - a.y) <= 3.000001, 'Each cooperative collision query must be short.');
        clock += 0.1; return gap.canTraverse(a, b);
      },
      getRefineRegions: function* () {
        metadataEntered = true;
        for (let i = 0; i < 100; i += 1) { clock += 0.1; yield; }
        return yield* createGapRefinementRegions({ solids, radius, bounds });
      },
    }), { isCurrent: () => generation === token });
  };
  assert.equal(request().status, 'pending');
  assert.equal(metadataEntered, false, 'Queue requests must keep search and metadata factories lazy.');
  for (let frame = 0; !metadataEntered && frame < 10000; frame += 1) queue.advance();
  assert.equal(metadataEntered, true);
  generation += 1; queue.advance();
  assert.equal(queue.stats().pending, 0);
  assert.equal(queue.stats().cached, 0, 'The cancelled local graph must never publish an old route.');
  let result = request();
  for (let frame = 0; result.status === 'pending' && frame < 10000; frame += 1) {
    queue.advance();
    assert.ok(queue.stats().lastAdvanceSteps <= 40);
    assert.ok(queue.stats().lastAdvanceMs <= 2.100001, 'Cooperative timing may overshoot by at most one bounded callback.');
    result = request();
  }
  assert.equal(result.status, 'found');
  validateRoute(gap, result.route);
  queue.clear();
  assert.equal(queue.stats().owners, 0);
}

console.log('Adaptive search PASS: physical coarse misses repaired by portals/local fine patches, rotated gaps, bounded exact joins, axis/reach contracts, sealed failures, lazy metadata, cancellation and combined budgets.');
