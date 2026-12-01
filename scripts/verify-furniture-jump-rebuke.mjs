import assert from 'node:assert/strict';
import { FURNITURE_JUMP, furnitureLandingAt, furnitureOutsideDistance, furnitureLandingWitnesses,
  rebukeFurnitureLanding } from '../src/furniture-jump-rebuke.js';

const table = { id: 'table', planId: 'F41', kind: 'table',
  rect: { x: 0, y: 0, width: 100, height: 80 } };
const chair = { ...table, id: 'chair', planId: 'F42', kind: 'chair' };
const landing = (point, radius = 12, items = [table], options) => furnitureLandingAt(point, radius, items, options);
assert.deepEqual(landing({ x: 50, y: 40 }), { id: 'table', height: FURNITURE_JUMP.surfaceHeight });
assert.equal(landing({ x: 5, y: 40 }), null, 'The centre fitting is insufficient when the body overhangs.');
assert.deepEqual(landing({ x: 12, y: 40 }), { id: 'table', height: 18 }, 'A whole body tangent to an edge fits.');
assert.deepEqual(landing({ x: 50, y: 40 }, 12, [chair, table]), { id: 'table', height: 18 });
assert.deepEqual(landing({ x: 50, y: 40 }, 12, [table, chair]), { id: 'table', height: 18 });
assert.deepEqual(landing({ x: 50, y: 40 }, 12, [table], { surfaceHeight: 24 }), { id: 'table', height: 24 });
assert.equal(landing({ x: NaN, y: 0 }), null);
assert.equal(landing({ x: 50, y: 40 }, -1), null);

for (const extra of [{ visible: false }, { blocksJump: true }, { areaOnly: true }, { planId: null },
  { kind: 'rug' }, { kind: 'dog-bed' }, { kind: 'cupboard-door' }, { kind: 'stairs' },
  { id: 'elizabeth-bunk' }, { id: 'julia-bunk' }]) {
  assert.equal(landing({ x: 50, y: 40 }, 12, [{ ...table, ...extra }]), null,
    `Unavailable/floor/protected surfaces do not accept a landing: ${JSON.stringify(extra)}.`);
}
assert.equal(landing({ x: 50, y: 40 }, 12, [table], { excludedIds: ['table'] }), null);
const rotated = { ...table, rotationDegrees: 45 };
assert.ok(landing({ x: 50, y: 40 }, 12, [rotated]));
assert.equal(landing({ x: 1, y: 1 }, 12, [rotated]), null, 'A rotated bounding-box corner is not a surface.');
const triangle = { ...table, outline: 'triangle' };
assert.ok(landing({ x: 50, y: 25 }, 10, [triangle]));
assert.equal(landing({ x: 20, y: 20 }, 10, [triangle]), null, 'The body must clear the triangular sloping edge.');
assert.ok(landing({ x: 50, y: 25 }, 16, [{ ...triangle, rotationDegrees: 180 }]) === null,
  'Triangular support follows the actual rotation.');
const circle = { id: 'stool', planId: 'F52', kind: 'stool', circle: { x: 0, y: 0, radius: 30 } };
assert.ok(landing({ x: 18, y: 0 }, 12, [circle]));
assert.equal(landing({ x: 18.1, y: 0 }, 12, [circle]), null);
const ellipse = { id: 'seat', planId: 'F53', kind: 'stool', ellipse: { x: 0, y: 0, radiusX: 40, radiusY: 20 } };
assert.ok(landing({ x: 0, y: 0 }, 12, [ellipse]));
assert.equal(landing({ x: 0, y: 12 }, 12, [ellipse]), null);
assert.ok(landing({ x: 18, y: 0 }, 8, [ellipse]));
assert.equal(landing({ x: 18, y: 0 }, 8, [{ ...ellipse, rotationDegrees: 90 }]), null,
  'Ellipse support follows its rotation.');

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8,
  `${message}: expected ${expected}, received ${actual}`);
assert.equal(furnitureOutsideDistance(table, { x: 50, y: 40 }), 0);
close(furnitureOutsideDistance(table, { x: 110, y: 40 }), 10, 'Rectangle side clearance');
close(furnitureOutsideDistance(table, { x: 110, y: 90 }), Math.hypot(10, 10), 'Rectangle corner clearance');
close(furnitureOutsideDistance({ ...table, rotationDegrees: 90 }, { x: 100, y: 40 }), 10,
  'Rotated rectangle uses its actual edge');
close(furnitureOutsideDistance(rotated, { x: 50 + 60 / Math.SQRT2, y: 40 + 60 / Math.SQRT2 }), 10,
  'Diagonal rectangle uses its actual edge');
assert.equal(furnitureOutsideDistance(triangle, { x: 50, y: 30 }), 0);
close(furnitureOutsideDistance(triangle, { x: 20, y: 70 }), 1900 / Math.hypot(50, 80),
  'Triangular sloping edge clearance');
close(furnitureOutsideDistance(triangle, { x: 50, y: 100 }), 20, 'Triangle vertex clearance');
close(furnitureOutsideDistance({ ...triangle, rotationDegrees: 180 }, { x: 80, y: 10 }),
  1900 / Math.hypot(50, 80), 'Rotated triangular edge clearance');
assert.equal(furnitureOutsideDistance(circle, { x: 0, y: 0 }), 0);
close(furnitureOutsideDistance(circle, { x: 0, y: 40 }), 10, 'Circle edge clearance');
assert.equal(furnitureOutsideDistance(ellipse, { x: 10, y: 5 }), 0);
close(furnitureOutsideDistance(ellipse, { x: 0, y: 30 }), 10, 'Ellipse short-axis clearance');
close(furnitureOutsideDistance(ellipse, { x: 50, y: 0 }), 10, 'Ellipse long-axis clearance');
close(furnitureOutsideDistance({ ...ellipse, rotationDegrees: 90 }, { x: 30, y: 0 }), 10,
  'Ellipse rotation changes the support edge');
// Construct an exterior point along the known normal at an off-axis boundary.
// Its nearest point is that boundary point on the convex ellipse.
const edge = { x: 40 * Math.cos(0.7), y: 20 * Math.sin(0.7) };
const normalLength = Math.hypot(edge.x / 1600, edge.y / 400);
close(furnitureOutsideDistance(ellipse, {
  x: edge.x + 7 * edge.x / 1600 / normalLength,
  y: edge.y + 7 * edge.y / 400 / normalLength,
}), 7, 'Off-axis ellipse clearance follows the nearest curved edge');
assert.equal(furnitureOutsideDistance(null, { x: 0, y: 0 }), Infinity);

const actor = (id, x = -100, y = 40, facing = { x: 1, y: 0 }) => ({
  id, x, y, facing, mode: 'working', speech: 'Existing task.', speechRemaining: 1,
});
const player = { x: 50, y: 40 };
// A look request behind a seated person's back cannot make the rendered face
// or their witness cone point through the backrest.
const east = { x: 1, y: 0 }, west = { x: -1, y: 0 };
for (const sitter of [
  { ...actor('lucy', 0, 0, west), mode: 'seated-on-furniture', seat: { facing: east } },
  { ...actor('james', 0, 0, west), onSofaPhone: true, lyingAmount: 1, sofaRest: { seatFacing: east } },
]) {
  assert.deepEqual(furnitureLandingWitnesses({ x: -70, y: 0 }, [sitter], [], 'table'), []);
  assert.deepEqual(furnitureLandingWitnesses({ x: 35, y: 60 }, [sitter], [], 'table'), [sitter]);
}
const human = actor('james');
const wall = { id: 'wall', type: 'rect', x: -50, y: 0, width: 4, height: 80 };
const supportingSolid = { id: 'table', type: 'rect', ...table.rect };
assert.deepEqual(furnitureLandingWitnesses(player, [human], [supportingSolid], 'table'), [human],
  'The landing surface does not hide the dog standing above it.');
assert.deepEqual(furnitureLandingWitnesses(player, [human], [wall, supportingSolid], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [actor('julia', -100, 40, { x: -1, y: 0 })], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [actor('lucy', -500)], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [{ ...human, arrived: false }], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [{ ...human, mode: 'absent' }], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [{ ...human, facing: { x: 0, y: 0 } }], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses({ ...player, crawlSpaceId: 'under-sofa' }, [human], [], 'table'), []);
assert.deepEqual(furnitureLandingWitnesses(player, [actor('james', -100, 40, { x: 4, y: 0 })], [], 'table').map(a => a.id), ['james'],
  'Current facing is normalized for the sight cone.');
assert.equal(furnitureLandingWitnesses(player, [human], [], 'table', { range: 100 }).length, 0);
assert.equal(furnitureLandingWitnesses(player, [actor('james', -100, 100)], [], 'table', { fieldOfViewRadians: 0.1 }).length, 0);
const sofa = { id: 'sofa', type: 'rect', x: -120, y: 20, width: 40, height: 40 };
assert.equal(furnitureLandingWitnesses(player, [{ ...human, seat: { furnitureId: 'sofa' } }], [sofa], 'table').length, 1,
  'A seated witness can see above their own seat.');
assert.equal(furnitureLandingWitnesses(player, [human], [sofa], 'table').length, 0,
  'Other furniture still blocks sight.');
const rotatedWall = { id: 'partition', type: 'rotated-rect', x: -55, y: 0, width: 8, height: 80, rotationDegrees: 25 };
assert.equal(furnitureLandingWitnesses(player, [human], [rotatedWall], 'table').length, 0);

const visible = ['elizabeth', 'julia', 'lucy', 'james', 'lorna-household', 'pa', 'grandma', 'granny', 'grandpa'].map(id => actor(id));
const hidden = actor('hidden', -100, 40, { x: -1, y: 0 });
const before = structuredClone(hidden);
const result = rebukeFurnitureLanding({ player, furnitureId: 'table', actors: [...visible, hidden], solids: [supportingSolid] });
assert.deepEqual(result, visible);
for (const witness of visible) {
  assert.match(witness.furnitureRebuke.text, /Broichan/);
  assert.equal(witness.furnitureRebuke.remaining, FURNITURE_JUMP.rebukeSeconds);
  assert.equal(witness.speech, 'Existing task.', 'Rebuking preserves current task speech.');
  assert.equal(witness.speechRemaining, 1);
  assert.equal(witness.mode, 'working', 'Rebuking never changes an actor task or route.');
}
assert.deepEqual(hidden, before, 'A human who did not see the landing is untouched.');
assert.deepEqual(rebukeFurnitureLanding({ player, furnitureId: null, actors: visible }), []);
console.log('Furniture jump/rebuke PASS: full-body rotated/triangular/round/elliptical support and actual-edge descent distance, protected/floor exclusions, overlapping surface height, range/facing/solid occlusion and arrived human witnesses, separate rebukes preserving task speech.');
