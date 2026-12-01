import assert from 'node:assert/strict';
import { isSightBlocked, sightRayDistance, sightFieldPolygon } from '../src/visibility.js';
import { pointInsideShape } from '../src/restricted-wing.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { gameHarness } from './lib/game-harness.mjs';

const origin = { x: 0, y: 0 }, facing = { x: 1, y: 0 };
const sight = { range: 300, fieldOfViewRadians: 1.75 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} versus ${expected}`);
const field = solids => sightFieldPolygon({ origin, facing, sight, occluders: solids });

for (const point of field([])) {
  close(Math.hypot(point.x, point.y), sight.range);
  assert.ok(Math.abs(Math.atan2(point.y, point.x)) <= sight.fieldOfViewRadians / 2 + 1e-8);
}
const thinWall = { type: 'rect', x: 80, y: -400, width: 0.25, height: 800 };
for (const point of field([thinWall])) close(point.x, 80);
close(sightRayDistance(origin, facing, 300, [{ type: 'circle', x: 100, y: 0, radius: 20 }]), 80);
close(sightRayDistance(origin, facing, 300, [{ type: 'circle', x: -100, y: 0, radius: 20 }]), 300);
close(sightRayDistance(origin, facing, 300, [{ type: 'circle', x: 0, y: 0, radius: 20 }]), 0);

let probes = 0;
for (const solids of [
  [thinWall],
  [{ type: 'rect', x: 80, y: -200, width: 2, height: 190 },
    { type: 'rect', x: 80, y: 10, width: 2, height: 190 }],
  [{ type: 'rotated-rect', x: 90, y: -30, width: 18, height: 110, rotationDegrees: 37 }],
  [{ type: 'circle', x: 120, y: -12, radius: 27 }],
]) {
  const polygon = { type: 'polygon', points: [origin, ...field(solids)] };
  for (let x = 5; x < 290; x += 3) for (let y = -190; y <= 190; y += 3) {
    const point = { x, y };
    if (Math.hypot(x, y) > sight.range - 2 || Math.abs(Math.atan2(y, x)) > sight.fieldOfViewRadians / 2 - 0.02
        || solids.some(solid => circleTouchesSolid(x, y, 0.2, solid))) continue;
    assert.equal(pointInsideShape(point, polygon), !isSightBlocked(origin, point, solids),
      `Painted field must agree with solid sight at ${x},${y}: ${JSON.stringify(solids)}`);
    probes += 1;
  }
}
const movingWall = { ...thinWall };
close(Math.max(...field([movingWall]).map(point => point.x)), 80);
movingWall.x = 160;
close(Math.max(...field([movingWall]).map(point => point.x)), 160);
const north = sightFieldPolygon({ origin, facing: { x: 0, y: -1 }, sight, occluders: [] });
assert.ok(north.every(point => point.y < 0), 'The field must turn with actual gaze.');

// The actual renderer shows the cone in pressure-free play, clips its extent
// to the restricted wing and leaves it off while James is on his phone.
const operations = [];
const drawing = new Proxy({}, { get: (_, key) => (...args) => operations.push([key, ...args]),
  set: (_, key, value) => { operations.push(['set', key, value]); return true; } });
const game = await gameHarness('?scenario=stealth', { drawing });
operations.length = 0;
game.run('drawJamesSight()');
assert.equal(operations.length, 0);
game.run(`state.family.pa.recruited=true; updateBedroomMission();
  state.james.bedroomWatch.started=true; state.james.onSofaPhone=false;
  state.james.mode='watching-bedroom-wing';
  Object.assign(state.james,state.bedroomStealth.config.watch.waypoints[0].position,
    {facing:{...state.bedroomStealth.config.watch.waypoints[0].facing}});
  tuning.lornaEnabled=false;drawJamesSight();`);
assert.ok(operations.some(([key]) => key === 'clip'), 'Limit the overlay to the same restricted area as detection.');
assert.ok(operations.some(([key]) => key === 'fill'), 'Practice must retain the sight display.');
assert.ok(operations.filter(([key]) => key === 'lineTo').length > 50, 'Render the occluded polygon, not an unrestricted wedge.');
assert.equal(game.run('state.lorna.mode'), 'cooking');
function renderedField(change = '') {
  operations.length = 0;
  game.run(change + '\ndrawJamesSight()');
  return operations.filter(([name]) => name === 'lineTo').map(([, x, y]) => ({ x, y }));
}
const first = renderedField(`Object.assign(state.james,{x:0,y:0,facing:{x:1,y:0}});
  solids=[{ type:'rect', x:80, y:-1000, width:1, height:2000 }];`);
assert.deepEqual(renderedField(), first, 'A stationary watcher paints the same clipped field each frame.');
close(Math.max(...first.map(p => p.x)), 80);
const movedWall = renderedField('solids[0].x=100; runtimeWorld.syncSolids(solids).rebuild(solids);');
close(Math.max(...movedWall.map(p => p.x)), 100);
const turned = renderedField('state.james.facing={x:-1,y:0};');
assert.ok(turned.every(point => point.x < 0), 'Turning in place refreshes the field.');
const movedWatcher = renderedField('state.james.x=12;');
for (let i = 0; i < turned.length; i++) close(movedWatcher[i].x, turned[i].x + 12);
console.log(`Sight field PASS: ${probes} display/detection comparisons, thin/rotated walls, doorway gaps, circles, live geometry, actual facing, restricted clipping and pressure-free rendering.`);
