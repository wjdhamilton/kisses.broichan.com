import assert from 'node:assert/strict';
import { createNavigationPortals, createGapRefinementRegions } from '../src/navigation-portals.js';
import { DEFAULT_LEVEL_DATA } from '../src/furniture-defaults.js';
import { createRuntimeWorld } from '../src/runtime-world.js';
import { circleTouchesSolid, sweptCircleTouchesSolid } from '../src/collision-geometry.js';

const layers = DEFAULT_LEVEL_DATA.layers;
const bounds = { x: 0, y: 0, ...DEFAULT_LEVEL_DATA.world };
const original = JSON.stringify(layers);
const solids = createRuntimeWorld(layers).geometry.solids;
const floors = [...layers.collisionGeometry.walkableRegions, ...layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect)];
const factory = createNavigationPortals({ architecture: layers.architecture, collisionGeometry: layers.collisionGeometry, bounds });
const internalIds = [
  ...layers.architecture.doors.filter(door => !door.exterior && !door.closed).map(door => door.id),
  ...layers.architecture.passages.filter(passage => passage.traversable).map(passage => passage.id),
];
assert.equal(internalIds.length, 18, 'Exercise every open internal passage and door in the accepted house.');

function clearChain(points, radius, testSolids = solids, testFloors = floors) {
  const floorRadius = Math.min(radius, layers.collisionGeometry.playerRadius);
  const walkable = p => testFloors.some(rect => p.x >= rect.x + floorRadius && p.x <= rect.x + rect.width - floorRadius
    && p.y >= rect.y + floorRadius && p.y <= rect.y + rect.height - floorRadius)
    && !testSolids.some(solid => circleTouchesSolid(p.x, p.y, radius, solid));
  if (!points.every(walkable)) return false;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1], b = points[index];
    if (testSolids.some(solid => sweptCircleTouchesSolid(a, b, radius, solid))) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
    for (let step = 1; step < steps; step += 1) {
      if (!walkable({ x: a.x + (b.x - a.x) * step / steps, y: a.y + (b.y - a.y) * step / steps })) return false;
    }
  }
  return true;
}

for (const radius of [12, 13, 14, 17]) {
  const hints = factory.forRadius(radius);
  assert.strictEqual(factory.forRadius(radius), hints, 'Reuse immutable metadata for the same actor radius.');
  assert.ok(Object.isFrozen(hints) && Object.isFrozen(hints.portals) && Object.isFrozen(hints.refineRegions));
  assert.equal(hints.refineRegions.length, internalIds.length);
  for (const id of internalIds) {
    const chains = hints.portals.filter(portal => portal.id.startsWith(`${id}:`));
    assert.equal(chains.length, 5, `${id}: deterministic centre and lateral chains exist at radius ${radius}.`);
    assert.ok(chains.some(chain => clearChain(chain.points, radius)), `${id}: an actual full-circle crossing remains clear at radius ${radius}.`);
    assert.ok(chains.every(chain => Object.isFrozen(chain) && Object.isFrozen(chain.points) && chain.points.every(Object.isFrozen)));
  }
  for (const door of layers.architecture.doors.filter(door => door.exterior || door.closed)) {
    assert.ok(!hints.portals.some(portal => portal.id.startsWith(`${door.id}:`)), `${door.id}: never offer a closed door as a crossing.`);
    assert.ok(!hints.refineRegions.some(region => region.id === door.id));
  }
}

// Portal positions follow authored geometry rather than the global grid phase.
for (const shift of [{ x: 1.25, y: 5.5 }, { x: -3.125, y: 2.75 }]) {
  const translateRect = rect => ({ ...rect, x: rect.x + shift.x, y: rect.y + shift.y });
  const architecture = {
    doors: layers.architecture.doors.map(door => ({ ...door, portal: translateRect(door.portal) })),
    passages: layers.architecture.passages.map(passage => ({ ...passage, rect: translateRect(passage.rect) })),
  };
  const collisionGeometry = { doorwayBridges: layers.collisionGeometry.doorwayBridges
    .map(bridge => ({ ...bridge, rect: translateRect(bridge.rect) })) };
  const shifted = createNavigationPortals({ architecture, collisionGeometry,
    bounds: translateRect(bounds) });
  const shiftedSolids = solids.map(solid => ({ ...solid, x: solid.x + shift.x, y: solid.y + shift.y }));
  for (const radius of [12, 13, 14, 17]) {
    const hints = shifted.forRadius(radius), baseline = factory.forRadius(radius);
    for (let index = 0; index < baseline.portals.length; index += 1) {
      assert.equal(hints.portals[index].id, baseline.portals[index].id);
      for (let side = 0; side < 3; side += 1) {
        assert.ok(Math.abs(hints.portals[index].points[side].x - baseline.portals[index].points[side].x - shift.x) < 1e-8);
        assert.ok(Math.abs(hints.portals[index].points[side].y - baseline.portals[index].points[side].y - shift.y) < 1e-8);
      }
    }
    for (const id of internalIds) assert.ok(hints.portals.some(chain => chain.id.startsWith(`${id}:`)
      && clearChain(chain.points, radius, shiftedSolids, floors.map(translateRect))), `${id}: shifted crossing remains full-body clear.`);
  }
}

const closed = createNavigationPortals({ architecture: {
  doors: [
    { id: 'closed', portal: { x: 30, y: 45, width: 65, height: 10 }, closed: true },
    { id: 'not-open', portal: { x: 30, y: 45, width: 65, height: 10 }, open: false },
    { id: 'exterior', portal: { x: 30, y: 45, width: 65, height: 10 }, exterior: true },
  ], passages: [{ id: 'blocked', rect: { x: 30, y: 45, width: 65, height: 10 }, traversable: false }],
}, collisionGeometry: { doorwayBridges: [{ id: 'closed-bridge', rect: { x: 0, y: 0, width: 100, height: 100 } }] },
bounds: { x: 0, y: 0, width: 130, height: 130 } }).forRadius(14);
assert.deepEqual(closed, { portals: [], refineRegions: [] }, 'A bridge never reopens an explicitly closed opening.');
assert.equal(factory.forRadius(100).portals.length, 0, 'An oversized body receives no doorway crossing anchors.');
assert.throws(() => factory.forRadius(-1), RangeError);
assert.throws(() => createNavigationPortals({ bounds, cellSize: 0 }), RangeError);

function finish(generator) {
  let yields = 0;
  while (true) {
    const result = generator.next();
    if (result.done) return { regions: result.value, yields };
    yields += 1;
    assert.ok(yields < 100000, 'Hint generation terminates with finite input.');
  }
}
const testBounds = { x: -200, y: -200, width: 600, height: 600 };
const gapPair = width => [
  { id: 'left', type: 'rect', x: 20, y: 40, width: 20, height: 84 },
  { id: 'right', type: 'rect', x: 40 + width, y: 40, width: 20, height: 84 },
];
for (const radius of [12, 13, 14, 17]) {
  const input = gapPair(2 * radius + 3), before = JSON.stringify(input);
  const { regions, yields } = finish(createGapRefinementRegions({ solids: input, radius, bounds: testBounds }));
  assert.equal(regions.length, 1);
  assert.equal(yields, 3, 'Each solid preprocessing step and each pair examination yields.');
  const rect = regions[0].rect;
  assert.ok(rect.y < 40 - radius && rect.y + rect.height > 124 + radius, 'The whole 84-unit throat and both approach ends are refined.');
  assert.ok(rect.x <= 40 && rect.x + rect.width >= 40 + 2 * radius + 3);
  assert.equal(JSON.stringify(input), before, 'Refinement never edits colliders.');
  assert.equal(finish(createGapRefinementRegions({ solids: gapPair(2 * radius), radius, bounds: testBounds })).regions.length, 0,
    'A gap without positive full-circle clearance receives no refinement hint.');
  assert.equal(finish(createGapRefinementRegions({ solids: gapPair(2 * radius + 25), radius, bounds: testBounds })).regions.length, 0,
    'A broad opening does not trigger narrow-gap refinement.');
}

const angle = 30 * Math.PI / 180, normal = { x: Math.cos(angle), y: Math.sin(angle) };
const rotated = (cx, cy) => ({ type: 'rotated-rect', x: cx - 10, y: cy - 42, width: 20, height: 84, rotationDegrees: 30 });
const rotatedPair = [rotated(0, 0), rotated(normal.x * 51, normal.y * 51)];
const rotatedBefore = JSON.stringify(rotatedPair);
const rotatedRegions = finish(createGapRefinementRegions({ solids: rotatedPair, radius: 14, bounds: testBounds })).regions;
assert.equal(rotatedRegions.length, 1, 'Parallel rotated furniture gets an oriented-clearance refinement hint.');
const centreGap = { x: normal.x * 25.5, y: normal.y * 25.5 }, rotatedRect = rotatedRegions[0].rect;
assert.ok(centreGap.x >= rotatedRect.x && centreGap.x <= rotatedRect.x + rotatedRect.width
  && centreGap.y >= rotatedRect.y && centreGap.y <= rotatedRect.y + rotatedRect.height);
assert.equal(JSON.stringify(rotatedPair), rotatedBefore);
assert.equal(finish(createGapRefinementRegions({ solids: [rotatedPair[0], { ...rotatedPair[1], rotationDegrees: 60 }],
  radius: 14, bounds: testBounds })).regions.length, 0, 'Nonparallel projections do not invent a parallel throat.');
assert.equal(finish(createGapRefinementRegions({ solids: [{ type: 'circle', x: 0, y: 0, radius: 10 }, gapPair(31)[0]],
  radius: 14, bounds: testBounds })).regions.length, 0);

let reads = 0;
const lazySolid = { type: 'rect', get x() { reads += 1; return 0; }, y: 0, width: 20, height: 84 };
const lazy = createGapRefinementRegions({ solids: [lazySolid, ...gapPair(31)], radius: 14, bounds: testBounds });
assert.equal(reads, 0, 'Constructing a fallback generator does no geometry work.');
lazy.next();
assert.ok(reads > 0, 'Fallback preprocessing starts only when the queue advances it.');
finish(lazy);
const actualGapHints = finish(createGapRefinementRegions({ solids, radius: 13, bounds }));
assert.ok(actualGapHints.regions.length > 0, 'Actual accepted furniture contributes bounded clearance hints.');
for (const { rect } of actualGapHints.regions) {
  assert.ok(rect.x >= bounds.x && rect.y >= bounds.y && rect.x + rect.width <= bounds.x + bounds.width
    && rect.y + rect.height <= bounds.y + bounds.height, 'Every fallback region is world-clipped.');
}
assert.equal(JSON.stringify(layers), original, 'Accepted architecture and furniture remain unchanged.');
console.log('Navigation portals: PASS (19 accepted openings, radii 12/13/14/17, shifted phases, lazy full-body gap hints).');
