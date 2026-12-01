import assert from 'node:assert/strict';
import { circleTouchesSolid, circleTouchesPreparedSolid, prepareCollider, entityCollider, sweptCircleTouchesSolid } from '../../src/collision-geometry.js';
import { createCollisionWorld } from '../../src/collision-world.js';
import { createRuntimeWorld } from '../../src/runtime-world.js';
import { DEFAULT_LEVEL_DATA } from '../../src/furniture-defaults.js';

// Independent copy of the pre-index collision calculation. Keep its original
// arithmetic and strict comparisons as the oracle, including rotated rounding.
function originalCircleTouchesSolid(x, y, radius, solid) {
  if (solid.type === 'rect' || solid.type === 'rotated-rect') {
    let point = { x, y };
    if (solid.type === 'rotated-rect') {
      const angle = solid.rotationDegrees * Math.PI / 180;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const centreX = solid.x + solid.width / 2;
      const centreY = solid.y + solid.height / 2;
      const deltaX = point.x - centreX;
      const deltaY = point.y - centreY;
      point = {
        x: centreX + cosine * deltaX + sine * deltaY,
        y: centreY - sine * deltaX + cosine * deltaY,
      };
    }
    const offset = {
      x: point.x - Math.max(solid.x, Math.min(point.x, solid.x + solid.width)),
      y: point.y - Math.max(solid.y, Math.min(point.y, solid.y + solid.height)),
    };
    return offset.x ** 2 + offset.y ** 2 < radius ** 2;
  }
  if (solid.type === 'circle') return Math.hypot(x - solid.x, y - solid.y) < radius + solid.radius;
  throw new Error(`Unsupported collision shape: ${solid.type}`);
}

const bits = new DataView(new ArrayBuffer(8));
function adjacent(value, direction) {
  if (value === 0) return direction * Number.MIN_VALUE;
  bits.setFloat64(0, value);
  bits.setBigUint64(0, bits.getBigUint64(0) + ((value > 0) === (direction > 0) ? 1n : -1n));
  return bits.getFloat64(0);
}

let seed = 1;
function random() {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 0x100000000;
}

const solids = [
  { id: 'rect', type: 'rect', x: -96, y: 0, width: 96, height: 120 },
  { id: 'circle', type: 'circle', x: 192, y: 96, radius: 28 },
  { id: 'zero', type: 'rect', x: 96, y: 96, width: 0, height: 0 },
  { id: 'large', type: 'rect', x: -5000, y: -5000, width: 4000, height: 4000 },
  { id: 'duplicate', type: 'circle', x: 144, y: -120, radius: 9 },
  { id: 'duplicate', type: 'rect', x: 70, y: -50, width: 31, height: 23 },
  ...[0, 37, 90, 137, 180, 270, 360, -90, 451].map((rotationDegrees, index) => ({
    id: `rotated-${index}`, type: 'rotated-rect', x: index * 173 - 640, y: index * 67 - 500,
    width: 77.5, height: 41.25, rotationDegrees,
  })),
  { id: 'ellipse', ...entityCollider({ ellipse: { x: 330, y: -170, radiusX: 42, radiusY: 17 } }) },
];

const prepared = solids.map(prepareCollider);
const worlds = [3, 48, 96, 200].map(cellSize => createCollisionWorld(solids, { cellSize }));
const radii = [0, 0.1, 1, 8, 12, 14, 17, 28, 64, 200, -12];
let comparisons = 0;

function compare(x, y, radius, ignored = new Set()) {
  const expected = solids.some(solid => !ignored.has(solid.id) && originalCircleTouchesSolid(x, y, radius, solid));
  for (let index = 0; index < solids.length; index += 1) {
    const original = originalCircleTouchesSolid(x, y, radius, solids[index]);
    assert.equal(circleTouchesSolid(x, y, radius, solids[index]), original, `Public collider ${index} at ${x},${y},r=${radius}`);
    assert.equal(circleTouchesPreparedSolid(x, y, radius, prepared[index]), original, `Prepared collider ${index} at ${x},${y},r=${radius}`);
    comparisons += 2;
  }
  for (const world of worlds) {
    assert.equal(world.hitsSolid(x, y, radius, ignored), expected, `Indexed query at ${x},${y},r=${radius}`);
    const candidates = world.candidatesForCircle(x, y, radius);
    assert.deepEqual(candidates, solids.filter(solid => candidates.includes(solid)), 'Candidates retain source order.');
    for (const solid of solids) {
      if (originalCircleTouchesSolid(x, y, radius, solid)) assert.ok(candidates.includes(solid), 'Broad phase cannot omit an exact collision.');
    }
    comparisons += 1;
  }
}

// Cell edges, exact tangencies, corner offsets and their adjacent representable
// coordinates prevent broad-phase padding from changing narrow-phase rules.
for (const radius of radii) {
  for (const x of [-192, -96, -12, 0, 12, 96, 192, 288]) {
    for (const y of [-96, 0, 96, 120, 192]) compare(x, y, radius);
  }
  for (const solid of solids) {
    const centre = solid.type === 'circle' ? { x: solid.x, y: solid.y }
      : { x: solid.x + solid.width / 2, y: solid.y + solid.height / 2 };
    const angle = solid.type === 'rotated-rect' ? solid.rotationDegrees * Math.PI / 180 : 0;
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const localX = solid.type === 'circle' ? solid.radius + radius : solid.width / 2 + radius;
    const localY = solid.type === 'circle' ? 0 : solid.height / 2;
    const x = centre.x + cosine * localX - sine * localY;
    const y = centre.y + sine * localX + cosine * localY;
    for (const nearX of [adjacent(x, -1), x, adjacent(x, 1)]) {
      for (const nearY of [adjacent(y, -1), y, adjacent(y, 1)]) compare(nearX, nearY, radius);
    }
  }
}

for (let query = 0; query < 1800; query += 1) {
  compare(random() * 2400 - 1000, random() * 1600 - 800, radii[query % radii.length],
    new Set(query % 3 === 0 ? ['duplicate', `rotated-${query % 9}`] : []));
}
for (const x of [NaN, Infinity, -Infinity, 1e100]) compare(x, 96, 12);
for (const radius of [NaN, Infinity, -Infinity, 1e100]) compare(96, 96, radius);

// Sweeps can cross a wall even when both endpoints are clear. Compare all
// broad-phase candidates as well as the first hit, including ignored parts.
const compareSweep = (from, to, radius, ignored = new Set()) => {
  const hits = solids.filter(solid => sweptCircleTouchesSolid(from, to, radius, solid));
  for (const world of worlds) {
    const candidates = world.candidatesForSweep(from, to, radius);
    assert.deepEqual(candidates.filter(solid => sweptCircleTouchesSolid(from, to, radius, solid)), hits);
    assert.equal(world.sweepHitsSolid(from, to, radius, ignored), hits.some(solid => !ignored.has(solid.id)));
    comparisons += 2;
  }
};
for (const x of [0, 95, 96, 97, 192, 220]) for (const radius of [0, 1, 12]) {
  compareSweep({ x, y: -180 }, { x, y: 192 }, radius, new Set(['duplicate']));
  compareSweep({ x, y: 96 }, { x, y: 96 }, radius);
}
for (let query = 0; query < 500; query += 1) {
  const point = () => ({ x: random() * 1500 - 750, y: random() * 900 - 450 });
  compareSweep(point(), point(), radii[query % radii.length], new Set(['duplicate']));
}
assert.equal(circleTouchesSolid(10, 5, 1, { type: 'rect', x: 0, y: 0, width: 9, height: 10 }), false);
assert.equal(circleTouchesSolid(adjacent(10, -1), 5, 1, { type: 'rect', x: 0, y: 0, width: 9, height: 10 }), true);
assert.equal(circleTouchesSolid(10, 0, 1, { type: 'circle', x: 0, y: 0, radius: 9 }), false);
assert.equal(circleTouchesSolid(adjacent(10, -1), 0, 1, { type: 'circle', x: 0, y: 0, radius: 9 }), true);

// Public queries read mutable raw geometry immediately. Prepared snapshots are
// refreshed explicitly after movement; source array push/pop is automatic.
const mutable = { id: 'moving', type: 'rotated-rect', x: 0, y: 0, width: 20, height: 40, rotationDegrees: 37 };
const movingSolids = [mutable];
const world = createCollisionWorld(movingSolids);
const oldLayout = world.snapshot;
assert.equal(world.snapshot, oldLayout, 'Searches started on the same geometry reuse its prepared index.');
const firstRevision = world.revision;
assert.equal(world.syncSolids(movingSolids), false);
assert.equal(world.revision, firstRevision);
const snapshot = prepareCollider(mutable);
mutable.x = 500;
mutable.y = 200;
mutable.width = 60;
mutable.height = 30;
mutable.rotationDegrees = 137;
assert.equal(circleTouchesSolid(530, 215, 12, mutable), originalCircleTouchesSolid(530, 215, 12, mutable));
assert.equal(circleTouchesPreparedSolid(530, 215, 12, snapshot), false, 'A prepared collider retains its original snapshot.');
assert.ok(Object.isFrozen(snapshot));
world.rebuild();
assert.equal(world.revision, firstRevision + 1);
assert.notEqual(world.snapshot, oldLayout);
assert.equal(oldLayout.hitsSolid(10, 20, 1), true);
assert.equal(oldLayout.sweepHitsSolid({ x: -30, y: 20 }, { x: 40, y: 20 }, 1), true);
assert.equal(oldLayout.hitsSolid(530, 215, 1), false, 'An in-flight route retains the original layout after furniture moves.');
assert.equal(world.snapshot.hitsSolid(10, 20, 1), false);
assert.equal(world.snapshot.hitsSolid(530, 215, 1), true);
assert.equal(world.hitsSolid(530, 215, 12), true, 'Explicit rebuild refreshes moved and rotated furniture.');
const acrossBlocker = [{ x: 70, y: 100 }, { x: 130, y: 100 }, 1];
assert.equal(world.sweepHitsSolid(...acrossBlocker), false);
movingSolids.push({ id: 'blocker', type: 'circle', x: 100, y: 100, radius: 20 });
assert.equal(world.sweepHitsSolid(...acrossBlocker), true);
assert.equal(world.hitsSolid(100, 100, 12), true, 'Push invalidates an already populated candidate cache.');
assert.equal(world.revision, firstRevision + 2);
assert.equal(world.hitsSolid(100, 100, 12, new Set(['blocker'])), false);
movingSolids.pop();
assert.equal(world.sweepHitsSolid(...acrossBlocker), false);
assert.equal(world.hitsSolid(100, 100, 12), false, 'Pop invalidates the prepared geometry and candidate cache.');
const replacement = [{ id: 'new', type: 'rect', x: -200, y: -200, width: 20, height: 20 }];
assert.equal(world.syncSolids(replacement), true, 'Array identity matters even when lengths match.');
assert.equal(world.hitsSolid(-190, -190, 12), true);
replacement[0] = { id: 'same-length', type: 'circle', x: 700, y: 700, radius: 20 };
world.rebuild();
assert.equal(world.hitsSolid(-190, -190, 12), false);
assert.equal(world.hitsSolid(700, 700, 12), true);

const duplicate = { id: 'same', type: 'circle', x: 0, y: 0, radius: 20 };
const ordered = [duplicate, { id: 'between', type: 'rect', x: 0, y: 0, width: 10, height: 10 }, duplicate];
const orderWorld = createCollisionWorld(ordered);
assert.deepEqual(orderWorld.candidatesForCircle(0, 0, 12), ordered, 'Repeated objects keep both original array positions.');
ordered.reverse();
orderWorld.rebuild();
assert.deepEqual(orderWorld.candidatesForCircle(0, 0, 12), ordered, 'Explicit rebuild retains changed source order.');
const invalid = { id: 'invalid', type: 'unsupported' };
const withInvalid = createCollisionWorld([duplicate, invalid]);
assert.equal(withInvalid.hitsSolid(0, 0, 12), true, 'A later unsupported shape cannot pre-empt an earlier hit.');
assert.throws(() => withInvalid.hitsSolid(1000, 1000, 12), /Unsupported collision shape: unsupported/);
assert.equal(withInvalid.hitsSolid(1000, 1000, 12, new Set(['invalid'])), false);
for (const unusual of [
  { type: 'rect', x: 0, y: 0, width: -20, height: 30 },
  { type: 'rotated-rect', x: 0, y: 0, width: 30, height: 20, rotationDegrees: Infinity },
  { type: 'circle', x: 0, y: 0, radius: -4 },
  { type: 'rect', x: 1e100, y: 1e100, width: 1e90, height: 1e90 },
]) {
  const unusualWorld = createCollisionWorld([unusual]);
  for (const [x, y, radius] of [[0, 0, 12], [100, 100, 200], [1e100, 1e100, 1e95]]) {
    assert.equal(unusualWorld.hitsSolid(x, y, radius), originalCircleTouchesSolid(x, y, radius, unusual));
  }
}
for (const cellSize of [0, -1, NaN, Infinity]) assert.throws(() => createCollisionWorld([], { cellSize }), RangeError);

// The world rebuild retains the former makeSolids ordering and exact accepted
// geometry, and clears navigation results whenever static geometry changes.
const layers = DEFAULT_LEVEL_DATA.layers;
const runtime = createRuntimeWorld(layers);
const fixturesById = new Map(layers.fixedFixtures.map(item => [item.id, item]));
const originalSolids = layers.collisionGeometry.structuralSolids.map((shape, index) => ({ id: `wall-${index}`, type: 'rect', ...shape }));
for (const door of layers.architecture.doors.filter(door => door.exterior || door.closed)) {
  originalSolids.push({ id: door.id, type: 'rect', ...door.portal });
}
for (const id of layers.collisionGeometry.closedFixtureIds) {
  const shape = entityCollider(fixturesById.get(id));
  if (shape) originalSolids.push({ id, ...shape });
}
for (const item of layers.furniture.filter(entity => entity.collides)) {
  // Deployed curved desks were added after the original rectangle fixture.
  // Scan every authored part independently; keep the strict full-scan oracle
  // and source-order assertions rather than replacing them with runtime data.
  const shapes = item.collisionParts
    ? item.collisionParts.map(part => entityCollider({ rect: part, rotationDegrees: part.rotationDegrees }))
    : [entityCollider(item)];
  for (const shape of shapes) if (shape) originalSolids.push({ id: item.id, ...shape });
}
assert.deepEqual(runtime.geometry.solids, originalSolids, 'Rebuilding the accepted layout preserves all collider shapes and source order.');
for (let query = 0; query < 1200; query += 1) {
  const x = random() * DEFAULT_LEVEL_DATA.world.width;
  const y = random() * DEFAULT_LEVEL_DATA.world.height;
  const radius = [8, 12, 14, 17, 28, 64][query % 6];
  assert.equal(runtime.hitsSolid(runtime.geometry.solids, x, y, radius),
    originalSolids.some(solid => originalCircleTouchesSolid(x, y, radius, solid)), 'Real accepted-layout query matches the original full scan.');
  const collision = runtime.syncSolids(runtime.geometry.solids);
  assert.deepEqual(collision.touchingSolids(x, y, radius).map(solid => solid.id),
    originalSolids.filter(solid => originalCircleTouchesSolid(x, y, radius, solid)).map(solid => solid.id));
  const to = { x: x + 160 * random() - 80, y: y + 160 * random() - 80 };
  assert.equal(collision.sweepHitsSolid({ x, y }, to, radius),
    originalSolids.some(solid => sweptCircleTouchesSolid({ x, y }, to, radius, solid)));
}
const runtimeSolids = runtime.geometry.solids;
runtime.navigationStaticCache.set('sentinel', true);
runtime.syncSolids(runtimeSolids);
assert.equal(runtime.navigationStaticCache.has('sentinel'), true, 'Unchanged geometry retains static navigation results.');
runtimeSolids.push({ id: 'test-push', type: 'circle', x: -100, y: -100, radius: 20 });
runtime.syncSolids(runtimeSolids);
assert.equal(runtime.navigationStaticCache.size, 0, 'A pushed blocker invalidates static navigation.');
assert.equal(runtime.hitsSolid(runtimeSolids, -100, -100, 12), true);
runtime.navigationStaticCache.set('sentinel', true);
runtimeSolids.pop();
runtime.syncSolids(runtimeSolids);
assert.equal(runtime.navigationStaticCache.size, 0, 'Removing a blocker invalidates static navigation.');
assert.equal(runtime.hitsSolid(runtimeSolids, -100, -100, 12), false);
runtime.navigationStaticCache.set('sentinel', true);
const replacedRuntimeSolids = runtimeSolids.map(solid => ({ ...solid }));
runtime.syncSolids(replacedRuntimeSolids);
assert.equal(runtime.navigationStaticCache.size, 0, 'Same-length array replacement invalidates static navigation.');
runtime.navigationStaticCache.set('sentinel', true);
runtime.rebuild(layers);
assert.equal(runtime.navigationStaticCache.size, 0, 'Layout/restart/repair rebuild invalidates static navigation.');
assert.notEqual(runtime.geometry.solids, runtimeSolids);
assert.deepEqual(runtime.geometry.solids, originalSolids);
console.log(`Collision world PASS: ${comparisons} exact-oracle comparisons, strict boundaries, conservative indexing, ignored IDs, source order and explicit geometry invalidation.`);
