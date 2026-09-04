import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LEVEL_DATA } from '../src/level-data.js';

// Offline provenance check only: the game never reads the drawing. A changed
// master requires a fresh source audit, not silently accepting a new hash.
const master = readFileSync(new URL('../level_layout_draft.svg', import.meta.url));
assert.equal(createHash('sha256').update(master).digest('hex'), LEVEL_DATA.sourceSha256);
const svg = master.toString();
assert.match(svg, /Level Layout Draft v66/);
assert.match(svg, /rotate\(45 145 1800\)/);
assert.match(svg, /<rect x="118" y="1765" width="54" height="70"/);
const chair = LEVEL_DATA.layers.furniture.find(entity => entity.id === 'reading-chair');
assert.deepEqual(chair.rect, {x:118,y:1765,width:54,height:70});
assert.equal(chair.rotationDegrees, 45);

const { architecture, collisionGeometry } = LEVEL_DATA.layers;
const transitions = new Map(architecture.floorTransitions.map(zone => [zone.id,zone]));
assert.equal(transitions.get('kitchen-service-north-floor-east').material, 'brick');
assert.equal(architecture.floorZones.find(zone => zone.id === 'boot-lobby').rect.x, 1205);
for (const door of architecture.doors.filter(door => ['master', 'elizabeth', 'julia', 'lucy'].some(prefix => door.id.startsWith(prefix)))) {
  const threshold = transitions.get(door.id.replace(/-door$/, '-threshold'));
  assert.equal(threshold.material, 'carpet');
  assert.deepEqual(threshold.rect, door.portal);
}
assert.equal(transitions.get('corridor-reading-threshold').material, 'oak');
assert.deepEqual(transitions.get('corridor-reading-threshold').rect, {x:100,y:1491,width:90,height:8});
for (const id of ['bathroom-threshold','utility-threshold']) assert.equal(transitions.get(id).material,'slate');
// Rendering and collision keep separate arrays, but structural footprints agree.
assert.deepEqual(collisionGeometry.structuralSolids, architecture.wallSegments.map(wall => wall.rect));
assert.match(LEVEL_DATA.name, /^Kisses/);
console.log('Master layout PASS: accepted v66 SHA-256 unchanged; chair orientation, floor boundary, threshold finishes and structural footprints agree.');
