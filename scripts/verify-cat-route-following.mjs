import assert from 'node:assert/strict';
import { createCatSystem, updateCats, catRenderPoint } from '../src/cat-system.js';
import { circleTouchesSolid, sweptCircleTouchesSolid } from '../src/collision-geometry.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function fixture(route, { solids = [], actors = [], canTraverse, speed = 88 } = {}) {
  const system = createCatSystem({ cats: [{
    id: 'route-cat', label: 'Route cat', spawn: { x: 0, y: 0 },
    initialSurface: 'floor', initialMode: 'wandering', speed,
    preferredLocations: [], furnitureRestSpots: [], cuddleSpot: { x: 0, y: 0 },
    floorSeconds: [10, 10], restSeconds: [10, 10],
  }] }, { random: () => 0.5 });
  const cat = system.cats[0];
  Object.assign(cat, {
    route: route.map(point => ({ ...point })), routeIndex: 0,
    routeTarget: { ...route.at(-1), kind: 'outing' },
  });
  const blockerAt = (actor, point) => actors.find(other =>
    distance(point, other) < actor.radius + other.radius - 0.001) ?? null;
  const context = {
    solids, blockerAt,
    canStand: (actor, point) => !solids.some(solid => circleTouchesSolid(point.x, point.y, actor.radius, solid))
      && !blockerAt(actor, point),
    canTraverse: canTraverse ?? ((actor, from, to) => !solids.some(solid =>
      sweptCircleTouchesSolid(from, to, actor.radius, solid))
      && !actors.some(other => sweptCircleTouchesSolid(from, to, actor.radius,
        { type: 'circle', x: other.x, y: other.y, radius: other.radius }))),
  };
  const step = dt => {
    const before = { x: cat.x, y: cat.y };
    const speedBefore = cat.fleeingFromPlayer ? Math.max(speed, 360) : speed;
    updateCats(system, dt, context);
    // Independently inspect the actual movement, including body clearance
    // between frame endpoints rather than only the smoother's chosen goals.
    const samples = Math.max(1, Math.ceil(distance(before, cat) / 0.1));
    for (let index = 0; index <= samples; index += 1) {
      const fraction = index / samples;
      const point = { x: before.x + (cat.x - before.x) * fraction,
        y: before.y + (cat.y - before.y) * fraction };
      assert.ok(context.canStand(cat, point), 'The full cat body must clear solids and actors throughout a frame.');
    }
    assert.ok(distance(before, cat) <= speedBefore * dt + 0.001,
      'Route following must not teleport the cat.');
  };
  return { system, cat, context, step };
}

for (const fps of [30, 60, 120]) {
  // A conservative traversal provider can reject long shortcuts. Original
  // short route points must still consume the complete frame's movement.
  const dense = fixture(Array.from({ length: 40 }, (_, index) => ({ x: (index + 1) * 3, y: 0 })), {
    canTraverse: (_cat, from, to) => distance(from, to) <= 3.001,
  });
  let frames = 0;
  while (dense.cat.routeTarget && frames < 3 * fps) { dense.step(1 / fps); frames += 1; }
  assert.equal(dense.cat.x, 120);
  assert.equal(dense.cat.mode, 'resting');
  assert.ok(frames / fps <= 120 / 88 + 1 / fps + 0.00001,
    `${fps} fps: dense route points must not discard movement time (arrival ${frames / fps}s).`);

  const open = fixture([{ x: 0, y: 45 }, { x: 80, y: 45 }, { x: 80, y: 0 }]);
  open.step(1 / fps);
  assert.ok(open.cat.x > 0 && open.cat.y === 0,
    'An unobstructed route should shed unnecessary orthogonal corners.');

  const rotated = { id: 'rotated-obstacle', type: 'rotated-rect', x: 30, y: -10,
    width: 20, height: 20, rotationDegrees: 45 };
  const obstacle = fixture([{ x: 0, y: 45 }, { x: 80, y: 45 }, { x: 80, y: 0 }], { solids: [rotated] });
  for (let frame = 0; obstacle.cat.routeTarget && frame < 4 * fps; frame += 1) obstacle.step(1 / fps);
  assert.equal(obstacle.cat.routeTarget, null, `${fps} fps: the body-safe route must still reach its destination.`);
  assert.equal(obstacle.cat.x, 80);
  assert.equal(obstacle.cat.y, 0);

  const occupied = fixture([{ x: 0, y: 45 }, { x: 80, y: 45 }, { x: 80, y: 0 }], {
    actors: [{ id: 'standing-actor', x: 40, y: 0, radius: 14 }],
  });
  for (let frame = 0; occupied.cat.routeTarget && frame < 4 * fps; frame += 1) occupied.step(1 / fps);
  assert.equal(occupied.cat.routeTarget, null, `${fps} fps: a shortcut must go around a living actor.`);
}

// Landing completes this route exactly once. Unused movement time must not
// start another outing or spend the new furniture-rest timer in that frame.
{
  const f = fixture([{ x: 3, y: 0 }, { x: 6, y: 0 }, { x: 12, y: 0 }]);
  f.cat.furnitureRestSpots = [{ id: 'perch', furnitureId: 'sofa',
    perch: { x: 12, y: 8 }, accessPoints: [{ x: 12, y: 0 }], facing: { x: 0, y: 1 } }];
  Object.assign(f.cat, { mode: 'returning-to-furniture', fleeingFromPlayer: true,
    routeTarget: { x: 12, y: 0, kind: 'furniture-return', furnitureSpotIndex: 0, accessIndex: 0 } });
  updateCats(f.system, 0.5, f.context);
  assert.equal(f.cat.mode, 'resting');
  assert.equal(f.cat.surface, 'furniture');
  assert.equal(f.cat.fleeingFromPlayer, false);
  assert.equal(f.cat.activityTimer, 10);
  assert.deepEqual({ x: f.cat.x, y: f.cat.y }, { x: 12, y: 0 });
  assert.deepEqual(catRenderPoint(f.cat), { x: 12, y: 8 });
  assert.equal(f.cat.carriedBy, null);
  assert.deepEqual(f.system.handledCatIds, [], 'A furniture return must not claim Lucy collection credit.');
}

console.log('Cat route following PASS: consistent dense-route pace at 30/60/120 fps, full-body smoothing around rotated furniture and actors, and one-time furniture landing without spending its rest timer.');
