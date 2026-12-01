import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameHarness, addInspectionProp } from './lib/game-harness.mjs';
import { LEVEL_DATA } from '../src/level-data.js';
import { DEFAULT_PLACEMENTS, DEFAULT_PLACEMENT_DOCUMENT, DEFAULT_LEVEL_DATA } from '../src/furniture-defaults.js';
import { JAMES_ENCOUNTER } from '../src/james-scenario.js';
import { entityCollider, circleTouchesSolid } from '../src/collision-geometry.js';
import * as placements from '../src/furniture-placements.js';
import { editorWorldPoint, mountFurnitureEditor } from '../src/furniture-editor.js';
import { furniturePlacement, furnitureResizeHandles } from '../src/furniture-wall-collision.js';
import { furnitureDepthRange } from '../src/crawl-physics.js';
import { CAT_FURNITURE_ELIGIBLE_IDS, SHARED_CAT_FURNITURE_IDS } from '../src/cats-scenario.js';

const { createPlacementStore, furnitureCatalogue, furnitureOrigin, furnitureBounds, furnitureDimensions,
  applyFurniturePlacements, placementDocument, placeJamesEncounter, containsFurniturePoint, PLACEMENT_STORAGE_KEY } = placements;
const baselineJSON = JSON.stringify(LEVEL_DATA);
const catPreferenceOptions = {
  defaultCatFurnitureIds: SHARED_CAT_FURNITURE_IDS,
  eligibleCatFurnitureIds: CAT_FURNITURE_ELIGIBLE_IDS,
};
assert.deepEqual(DEFAULT_PLACEMENT_DOCUMENT, JSON.parse(readFileSync(new URL('../layouts/accepted-furniture.json', import.meta.url))), 'Runtime defaults must match the exact accepted export.');
const defaultStore = createPlacementStore(LEVEL_DATA, undefined, DEFAULT_PLACEMENTS);
assert.deepEqual(defaultStore.applied, DEFAULT_PLACEMENTS, 'Fresh browsers load the accepted arrangement without local storage.');
assert.equal(defaultStore.pending, false);
assert.equal(defaultStore.isDefault, true);
const existingDraft = { ...DEFAULT_PLACEMENTS, 'living-grey-sofa': { x: 520, y: 1630 } };
const existingStorage = { getItem: () => JSON.stringify({draft: placementDocument(LEVEL_DATA, existingDraft), applied: placementDocument(LEVEL_DATA, DEFAULT_PLACEMENTS)}) };
const preservedStore = createPlacementStore(LEVEL_DATA, existingStorage, DEFAULT_PLACEMENTS);
assert.deepEqual(preservedStore.draft, existingDraft, 'A repository update must not replace an existing pending draft.');
assert.deepEqual(preservedStore.applied, DEFAULT_PLACEMENTS);
assert.equal(preservedStore.pending, true);
const catalogue = furnitureCatalogue(LEVEL_DATA);
const defaultMarkers = defaultStore.items().filter(item => item.kind === 'depository');
assert.deepEqual(defaultMarkers.map(item => item.shortLabel).sort(), ['BOOKS', 'LEGO', 'MUGS', 'SHOES', 'TOWELS']);
for (const destination of [...DEFAULT_LEVEL_DATA.layers.storageDestinations, DEFAULT_LEVEL_DATA.layers.legoTub]) {
  const marker = defaultMarkers.find(item => item.id === destination.id);
  assert.deepEqual(marker.circle, { ...destination.position, radius: destination.radius });
  assert.equal(placements.canRotateFurniture(marker), false);
  assert.ok(!CAT_FURNITURE_ELIGIBLE_IDS.includes(marker.id));
}
const base = id => catalogue.find(item => item.id === id);
const moved = (id, x, y) => { const p = furnitureOrigin(base(id)); return { x: p.x + x, y: p.y + y }; };
const memory = new Map();
const storage = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) };
const store = createPlacementStore(LEVEL_DATA, storage);
assert.deepEqual(applyFurniturePlacements(LEVEL_DATA, {}), LEVEL_DATA, 'No-op application must preserve every starting coordinate exactly');
assert.equal(catalogue.filter(i => i.planId).length, 72, 'All F01–F73 except hidden F58 are selectable');
assert.equal(catalogue.filter(i => !i.planId).length, 20, 'All sanitary fixtures, shower screens and the Christmas tree are selectable');
const tree = base('living-christmas-tree');
const treeBounds = furnitureBounds(tree);
const southDoor = LEVEL_DATA.layers.architecture.doors.find(door => door.id === 'living-south-exterior-door').portal;
assert.ok(treeBounds.x > southDoor.x + southDoor.width && treeBounds.y + treeBounds.height <= southDoor.y,
  'The Christmas tree sits against the south side of the living room, clear of the southwest door.');
assert.equal(tree.collides, false);
assert.ok(catalogue.filter(i => !i.planId).every(i => placements.canRotateFurniture(i) && !placements.placementLocked(i)));
assert.ok(!catalogue.some(item => item.planId === 'F58'));
assert.deepEqual(furnitureDimensions(base('reading-keyboard')), { width: 133, depth: 23, measured: true });
assert.deepEqual(furnitureDimensions(base('dining-table')), { width: 230, depth: 109, measured: true });
assert.equal(furnitureDimensions(base('reading-stool')).diameter, 28);

const sofaMove = moved('living-grey-sofa', 40, 80);
store.begin(); store.preview('living-grey-sofa', moved('living-grey-sofa', 10, 20));
store.preview('living-grey-sofa', sofaMove); store.commit();
assert.ok(store.pending); assert.deepEqual(store.applied, {});
assert.equal(store.canUndo, true); store.undo(); assert.deepEqual(store.draft, {}); assert.equal(store.canUndo, false);
store.redo(); assert.deepEqual(store.draft, { 'living-grey-sofa': sofaMove });
const restored = createPlacementStore(LEVEL_DATA, storage);
assert.deepEqual(restored.draft, store.draft); assert.deepEqual(restored.applied, {});
assert.ok(restored.pending, 'Reload never applies a pending draft');
const exported = store.export();
const imported = createPlacementStore(LEVEL_DATA, storage);
imported.discard(); imported.import(exported); assert.deepEqual(imported.draft, store.draft);
imported.undo(); assert.deepEqual(imported.draft, {}); imported.redo();
imported.apply(); imported.begin(); imported.preview('reading-stool', moved('reading-stool', 6, 0)); imported.commit();
imported.discard(); assert.deepEqual(imported.draft, imported.applied);
const afterApply = createPlacementStore(LEVEL_DATA, storage);
assert.deepEqual(afterApply.applied, { 'living-grey-sofa': sofaMove });
assert.equal(afterApply.pending, false);
imported.begin(); imported.preview('reading-stool', moved('reading-stool', 3, 4)); imported.cancel();
assert.deepEqual(imported.draft, imported.applied, 'Cancelled gesture must not persist');
imported.undo(); imported.replace({ 'reading-stool': moved('reading-stool', 6, 0) });
assert.equal(imported.canRedo, false, 'A new edit invalidates redo');

const preferenceMemory = new Map();
const preferenceStorage = { getItem: key => preferenceMemory.get(key), setItem: (key, value) => preferenceMemory.set(key, value) };
const preferencePlacements = { 'living-grey-sofa': sofaMove };
const preferenceStore = createPlacementStore(LEVEL_DATA, preferenceStorage, preferencePlacements, catPreferenceOptions);
assert.deepEqual(preferenceStore.draftCatFurnitureIds, SHARED_CAT_FURNITURE_IDS);
assert.deepEqual(preferenceStore.appliedCatFurnitureIds, SHARED_CAT_FURNITURE_IDS);
assert.equal(preferenceStore.draftCatFurnitureIds.length, 31);
assert.ok(preferenceStore.eligibleCatFurnitureIds.includes('living-media-sideboard'));
assert.ok(!preferenceStore.draftCatFurnitureIds.includes('living-media-sideboard'));
preferenceStore.setCatFurniturePreferred('living-nesting-table-small', false);
assert.ok(preferenceStore.pending);
assert.deepEqual(preferenceStore.draft, preferencePlacements, 'A preference edit must not alter furniture geometry.');
preferenceStore.undo(); assert.deepEqual(preferenceStore.draftCatFurnitureIds, SHARED_CAT_FURNITURE_IDS);
preferenceStore.redo(); assert.ok(!preferenceStore.draftCatFurnitureIds.includes('living-nesting-table-small'));
preferenceStore.setCatFurniturePreferred('living-media-sideboard', true);
const preferenceExport = JSON.parse(preferenceStore.export());
assert.equal(preferenceExport.version, 3);
assert.deepEqual(preferenceExport.catFurnitureIds, preferenceStore.draftCatFurnitureIds);
preferenceStore.apply();
const reloadedPreferences = createPlacementStore(LEVEL_DATA, preferenceStorage, preferencePlacements, catPreferenceOptions);
assert.deepEqual(reloadedPreferences.appliedCatFurnitureIds, preferenceStore.appliedCatFurnitureIds,
  'Applied cat preferences must survive reload.');
reloadedPreferences.setCatFurniturePreferred('living-ottoman', false);
reloadedPreferences.discard();
assert.deepEqual(reloadedPreferences.draftCatFurnitureIds, reloadedPreferences.appliedCatFurnitureIds,
  'Discard must restore the applied preference pool as well as geometry.');
reloadedPreferences.restoreDefaults();
assert.deepEqual(reloadedPreferences.draftCatFurnitureIds, SHARED_CAT_FURNITURE_IDS,
  'Restore repository default must reset the preference pool too.');
reloadedPreferences.undo();
assert.deepEqual(reloadedPreferences.draftCatFurnitureIds, reloadedPreferences.appliedCatFurnitureIds,
  'Restoring the repository default must be one undoable combined edit.');
const beforeLegacyImport = reloadedPreferences.draftCatFurnitureIds;
reloadedPreferences.import(placementDocument(LEVEL_DATA, {}));
assert.deepEqual(reloadedPreferences.draftCatFurnitureIds, beforeLegacyImport,
  'Importing a legacy v2 layout must preserve the current preference pool.');
const v3Base = JSON.parse(reloadedPreferences.export());
for (const catFurnitureIds of [
  [], 'living-grey-sofa', ['living-grey-sofa', 'living-grey-sofa'], ['unknown-cat-perch'],
  ['master-cupboard-band'], ['bathroom-sink'], [7],
]) {
  const before = { placements: reloadedPreferences.draft, cats: reloadedPreferences.draftCatFurnitureIds };
  assert.throws(() => reloadedPreferences.import({ ...v3Base, catFurnitureIds }));
  assert.deepEqual({ placements: reloadedPreferences.draft, cats: reloadedPreferences.draftCatFurnitureIds }, before,
    'An invalid cat preference import must be atomic.');
}
const oldPreferenceStorage = {
  getItem: () => JSON.stringify({ draft: placementDocument(LEVEL_DATA, {}), applied: placementDocument(LEVEL_DATA, {}) }),
  setItem() {},
};
const migratedPreferences = createPlacementStore(LEVEL_DATA, oldPreferenceStorage, {}, catPreferenceOptions);
assert.deepEqual(migratedPreferences.draftCatFurnitureIds, SHARED_CAT_FURNITURE_IDS,
  'Saved v1/v2 layouts must migrate to the repository-default preference pool.');
console.log('Cat preference draft PASS: explicit eligible pool, v3 round trip, undo/redo, Apply/Discard, reload, legacy migration and atomic validation.');

// A flag alone needs no geometry edit. It belongs to the same draft and
// history as size and position, including across browser reload and export.
const cupboardsId = 'kitchen-east-cupboards';
const cupboards = base(cupboardsId);
assert.equal(cupboards.planId, 'F72');
const jumpMemory = new Map();
const jumpStorage = { getItem: key => jumpMemory.get(key), setItem: (key, value) => jumpMemory.set(key, value) };
const jumpStore = createPlacementStore(LEVEL_DATA, jumpStorage, {}, catPreferenceOptions);
assert.equal(jumpStore.setFurnitureBlocksJump(cupboardsId, true), true);
assert.deepEqual(jumpStore.draft[cupboardsId], { ...furnitureOrigin(cupboards), blocksJump: true });
assert.equal(jumpStore.applied[cupboardsId], undefined);
assert.equal(jumpStore.setFurnitureBlocksJump(cupboardsId, true), false);
jumpStore.undo(); assert.equal(jumpStore.draft[cupboardsId], undefined);
jumpStore.redo(); assert.equal(jumpStore.draft[cupboardsId].blocksJump, true);
jumpStore.begin();
jumpStore.preview(cupboardsId, moved(cupboardsId, -10, 0));
jumpStore.commit();
assert.deepEqual(jumpStore.draft[cupboardsId], { ...moved(cupboardsId, -10, 0), blocksJump: true });
jumpStore.undo();

const jumpExport = JSON.parse(jumpStore.export());
assert.equal(jumpExport.version, 4);
assert.deepEqual(jumpExport.catFurnitureIds, SHARED_CAT_FURNITURE_IDS);
assert.deepEqual(placements.parsePlacementDocument(LEVEL_DATA, jumpExport), jumpStore.draft);
const pendingJumpStore = createPlacementStore(LEVEL_DATA, jumpStorage, {}, catPreferenceOptions);
assert.equal(pendingJumpStore.pending, true);
assert.equal(pendingJumpStore.applied[cupboardsId], undefined);
assert.deepEqual(pendingJumpStore.draft[cupboardsId], jumpExport.placements[cupboardsId]);

const jumpLayout = applyFurniturePlacements(LEVEL_DATA, pendingJumpStore.apply());
const appliedCupboards = jumpLayout.layers.fixedFixtures.find(item => item.id === cupboardsId);
assert.deepEqual(appliedCupboards.rect, cupboards.rect, 'Flagging F72 cannot move or resize it.');
assert.equal(appliedCupboards.blocksJump, true);
const appliedJumpStore = createPlacementStore(LEVEL_DATA, jumpStorage, {}, catPreferenceOptions);
assert.equal(appliedJumpStore.applied[cupboardsId].blocksJump, true);
appliedJumpStore.setFurnitureBlocksJump(cupboardsId, false);
assert.equal(appliedJumpStore.draft[cupboardsId], undefined);
appliedJumpStore.discard();
assert.equal(appliedJumpStore.draft[cupboardsId].blocksJump, true);
appliedJumpStore.restoreDefaults();
assert.equal(appliedJumpStore.draft[cupboardsId], undefined);
assert.equal(appliedJumpStore.import(jumpExport), true);
assert.deepEqual(appliedJumpStore.draft, jumpStore.draft);
const withoutCats = placementDocument(LEVEL_DATA, jumpStore.draft);
assert.equal(withoutCats.version, 4);
assert.deepEqual(placements.parsePlacementDocument(LEVEL_DATA, withoutCats), jumpStore.draft);
for (const invalid of [
  { ...jumpExport, version: 3 },
  { ...jumpExport, placements: { [cupboardsId]: { ...furnitureOrigin(cupboards), blocksJump: 'yes' } } },
  { ...jumpExport, placements: { 'living-rug': { ...furnitureOrigin(base('living-rug')), blocksJump: true } } },
]) {
  assert.throws(() => appliedJumpStore.import(invalid));
  assert.deepEqual(appliedJumpStore.draft, jumpStore.draft, 'Invalid jump flags must leave the draft intact.');
}
const flagOnlyStore = createPlacementStore(LEVEL_DATA);
flagOnlyStore.setFurnitureBlocksJump('lucy-pull-out-desk', true);
flagOnlyStore.setFurnitureBlocksJump('living-grey-sofa', true);
const flagsOnly = flagOnlyStore.apply();
const flagsOnlyLevel = applyFurniturePlacements(LEVEL_DATA, flagsOnly);
assert.deepEqual(flagsOnlyLevel.layers.concealmentZones, LEVEL_DATA.layers.concealmentZones);
assert.deepEqual(flagsOnlyLevel.qaSpawns, LEVEL_DATA.qaSpawns);
assert.equal(placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, flagsOnly), JAMES_ENCOUNTER);
console.log('Jump flag draft PASS: F72 selection, v4 export/import, layout and cat defaults, atomic validation, draft/Apply, reload and history.');

{
  const collisionMemory = new Map();
  const collisionStorage = { getItem: key => collisionMemory.get(key), setItem: (key, value) => collisionMemory.set(key, value) };
  const collisionStore = createPlacementStore(LEVEL_DATA, collisionStorage, DEFAULT_PLACEMENTS, catPreferenceOptions);
  for (const [id, collides] of [[tree.id, true], ['bathroom-sink', false], ['bathroom-shower', true],
    ['living-nesting-table-small', false], ['elizabeth-bunk', false]]) {
    collisionStore.setFurnitureGroundCollision(id, collides);
  }
  const exported = JSON.parse(collisionStore.export());
  assert.equal(exported.version, 6);
  assert.equal(exported.placements['bathroom-sink'].collides, false);
  assert.equal(exported.placements[tree.id].width, DEFAULT_PLACEMENTS[tree.id].width);
  assert.deepEqual(exported.catFurnitureIds, SHARED_CAT_FURNITURE_IDS);
  const reloaded = createPlacementStore(LEVEL_DATA, collisionStorage, DEFAULT_PLACEMENTS, catPreferenceOptions);
  assert.equal(reloaded.pending, true);
  assert.deepEqual(reloaded.applied, DEFAULT_PLACEMENTS);
  assert.deepEqual(reloaded.draft, collisionStore.draft);
  assert.throws(() => reloaded.import({ ...exported, version: 5 }), /version 6/);
  assert.throws(() => reloaded.import({ ...exported, placements: {
    ...exported.placements, [tree.id]: { ...exported.placements[tree.id], collides: 'false' },
  } }), /true or false/);
  assert.throws(() => reloaded.setFurnitureGroundCollision('library-bookcase-storage', true), /not eligible/);
  assert.deepEqual(reloaded.draft, collisionStore.draft, 'Failed edits and imports preserve the draft.');
  const importedCollision = createPlacementStore(LEVEL_DATA, undefined, DEFAULT_PLACEMENTS, catPreferenceOptions);
  importedCollision.import(exported);
  assert.deepEqual(importedCollision.draft, reloaded.draft);

  const playtest = await gameHarness('?stage=rug', { storage: collisionMemory });
  const treeSolid = `solids.some(solid => solid.id === '${tree.id}')`;
  assert.equal(playtest.run(treeSolid), false, 'A pending collision edit does not affect play.');
  playtest.run('applyFurnitureLayout(placementStore.apply())');
  const colliderIds = playtest.json('solids.map(solid => solid.id)');
  assert.ok(colliderIds.includes(tree.id));
  assert.ok(colliderIds.includes('bathroom-shower'), 'A passable fixed fixture can be made solid.');
  for (const id of ['bathroom-sink', 'living-nesting-table-small', 'elizabeth-bunk', 'elizabeth-bunk-desk']) {
    assert.ok(!colliderIds.includes(id), `${id} must be passable in the first chapter after Apply.`);
  }
  assert.ok(playtest.run("state.furnitureRestoration.jobs.some(job => job.id === 'living-nesting-table-small' && !job.restored)"));
  assert.equal(playtest.run(`(() => {
    const { x, y } = furnitureById.get('${tree.id}').circle;
    return canStandAt(x, y, state.player.radius);
  })()`), false);
  const { x, y, radius } = playtest.json(`furnitureById.get('${tree.id}').circle`);
  playtest.run(`Object.assign(state.player, { x: ${x + radius + 20}, y: ${y}, facing: { x: -1, y: 0 } })`);
  playtest.key('Shift', { code: 'ShiftLeft', shiftKey: true });
  playtest.key('a', { shiftKey: true }); playtest.advance(.4, 60); playtest.keyUp('a');
  playtest.keyUp('Shift', { code: 'ShiftLeft' });
  assert.ok(playtest.run('state.player.x') < x + radius + 19, 'Broichan approaches the solid tree.');
  assert.ok(playtest.run('state.player.x') >= x + radius, 'Sprinting cannot carry Broichan through the tree.');
  playtest.key('r', { shiftKey: true }); playtest.keyUp('r');
  assert.equal(playtest.run(treeSolid), true, 'Restart retains the applied collision override.');
  const nextPlay = await gameHarness('?stage=rug', { storage: collisionMemory });
  assert.equal(nextPlay.run(treeSolid), true, 'Applied collision survives a fresh page load.');
  nextPlay.run(`placementStore.setFurnitureGroundCollision('${tree.id}', undefined); applyFurnitureLayout(placementStore.apply())`);
  assert.equal(nextPlay.run(treeSolid), false, 'Game default restores the tree’s original collision setting.');
}

for (const bad of [
  { 'boot-lobby-coat-hooks': { x: 2, y: 2 } },
  { 'master-cupboard-band': { x: 2, y: 2 } },
  { 'dining-cupboard-door': { x: 2, y: 2 } },
  { stairs: { x: 2, y: 2 } }, { unknown: { x: 2, y: 2 } },
  { 'living-grey-sofa': { x: 2, y: 2, width: 10 } },
  { 'living-grey-sofa': { ...sofaMove, rotationDegrees: '90' } },
  { 'living-grey-sofa': { ...sofaMove, rotationDegrees: Infinity } },
  { 'reading-stool': { x: 123, y: 1690, width: 20, height: 30 } },
  { 'living-grey-sofa': { x: null, y: 2 } },
  { 'living-grey-sofa': { x: '20', y: 2 } },
  { 'living-grey-sofa': { x: Infinity, y: 2 } },
  { 'living-grey-sofa': { x: -1, y: 2 } },
]) {
  const before = imported.draft;
  assert.throws(() => imported.import({ ...placementDocument(LEVEL_DATA, {}), placements: bad }));
  assert.deepEqual(imported.draft, before, 'Invalid import must be atomic');
}
assert.throws(() => imported.import('{'));
assert.throws(() => imported.import({ ...JSON.parse(exported), baseline: 'another-baseline' }));
assert.throws(() => imported.import({ ...JSON.parse(exported), architecture: {} }));
const quotaStore = createPlacementStore(LEVEL_DATA, { getItem() { return null; }, setItem() { throw Error('Quota'); } });
quotaStore.replace({ 'living-grey-sofa': sofaMove });
assert.match(quotaStore.storageError, /Export/); assert.ok(JSON.parse(quotaStore.export()).placements['living-grey-sofa']);
const corrupt = createPlacementStore(LEVEL_DATA, { getItem: () => 'corrupt' });
assert.deepEqual(corrupt.draft, {}); assert.ok(corrupt.storageError);

const overrides = { 'living-grey-sofa': sofaMove, 'lucy-daybed': moved('lucy-daybed', -20, -45),
  'boot-lobby-shoe-shelf': moved('boot-lobby-shoe-shelf', 40, 0),
  'library-bookcase': moved('library-bookcase', 0, -10),
  'bathroom-towel-rail': moved('bathroom-towel-rail', 10, 0),
  'kitchen-island': moved('kitchen-island', 0, 20), 'broichan-bed': moved('broichan-bed', -15, 0),
  'reading-chair': moved('reading-chair', 20, 0), 'boot-lobby-milk-churn': moved('boot-lobby-milk-churn', 0, 20) };
const result = applyFurniturePlacements(LEVEL_DATA, overrides);
for (const original of [...LEVEL_DATA.layers.fixedFixtures, ...LEVEL_DATA.layers.furniture]) {
  const item = [...result.layers.fixedFixtures, ...result.layers.furniture].find(i => i.id === original.id);
  if (!overrides[item.id]) assert.deepEqual(item, original, `Unselected ${item.id} must stay exactly unchanged`);
  else {
    const key = item.rect ? 'rect' : item.circle ? 'circle' : 'ellipse';
    assert.deepEqual({ ...item, [key]: { ...item[key], ...furnitureOrigin(original) } }, original, 'Only position may change');
  }
}
assert.deepEqual(result.layers.architecture, LEVEL_DATA.layers.architecture);
assert.deepEqual(result.layers.collisionGeometry, LEVEL_DATA.layers.collisionGeometry);
assert.equal(JSON.stringify(LEVEL_DATA), baselineJSON, 'The authored baseline must never mutate');
assert.deepEqual(applyFurniturePlacements(LEVEL_DATA, overrides), result, 'Repeated Apply must not accumulate drift');
for (const zone of result.layers.concealmentZones) {
  const original = LEVEL_DATA.layers.concealmentZones.find(z => z.id === zone.id);
  const old = furnitureOrigin(base(zone.furnitureId)), dest = overrides[zone.furnitureId];
  if (!dest) { assert.deepEqual(zone, original, 'An unselected bed keeps its complete crawl geometry.'); continue; }
  for (const key of zone.furnitureId === 'lucy-daybed' ? ['traversalRect'] : ['entryPoint', 'entryRegion', 'traversalRect']) if (original[key]) {
    assert.ok(Math.abs(zone[key].x - original[key].x - dest.x + old.x) < 1e-8);
    assert.ok(Math.abs(zone[key].y - original[key].y - dest.y + old.y) < 1e-8);
  }
}
for (const destination of result.layers.storageDestinations) {
  const previous = LEVEL_DATA.layers.storageDestinations.find(d => d.id === destination.id);
  const b = furnitureOrigin(base(destination.fixedFixtureId)), p = overrides[destination.fixedFixtureId];
  assert.ok(Math.abs(destination.position.x - previous.position.x - p.x + b.x) < 1e-8);
  assert.ok(Math.abs(destination.position.y - previous.position.y - p.y + b.y) < 1e-8);
  assert.deepEqual(result.layers.interactionPoints.find(i => i.id === `${destination.fixedFixtureId}-interaction`).position, destination.position);
}
const bedMoved = result.layers.concealmentZones.find(z => z.furnitureId === 'lucy-daybed');
assert.ok(bedMoved.entryRegion.width > 0);
assert.equal(circleTouchesSolid(bedMoved.entryPoint.x, bedMoved.entryPoint.y, 12, entityCollider(base('lucy-pull-out-desk'))), false, 'The moved bed entrance must clear the independently placed desk');
const deskAway = applyFurniturePlacements(LEVEL_DATA, { 'lucy-pull-out-desk': moved('lucy-pull-out-desk', 0, -120) });
assert.equal(deskAway.layers.concealmentZones[1].entryRegion.width, base('lucy-daybed').rect.width - 24, 'Moving the desk away opens the full entrance strip');
const deskOnly = applyFurniturePlacements(LEVEL_DATA, { 'lucy-pull-out-desk': moved('lucy-pull-out-desk', -45, 0) });
assert.deepEqual(deskOnly.layers.furniture.find(i => i.id === 'lucy-daybed'), base('lucy-daybed'));
assert.notEqual(deskOnly.layers.concealmentZones[1].entryPoint.x, LEVEL_DATA.layers.concealmentZones[1].entryPoint.x);
assert.equal(circleTouchesSolid(deskOnly.layers.concealmentZones[1].entryPoint.x, deskOnly.layers.concealmentZones[1].entryPoint.y, 12, entityCollider(deskOnly.layers.furniture.find(i => i.id === 'lucy-pull-out-desk'))), false);
const together = applyFurniturePlacements(LEVEL_DATA, { 'lucy-daybed': moved('lucy-daybed', 0, -45), 'lucy-pull-out-desk': moved('lucy-pull-out-desk', 0, -45) });
assert.equal(together.layers.concealmentZones[1].entryRegion.width, LEVEL_DATA.layers.concealmentZones[1].entryRegion.width);
const james = placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, overrides);
assert.equal(james.spawn.x, JAMES_ENCOUNTER.spawn.x + 40);
assert.equal(james.standPoint.y, JAMES_ENCOUNTER.standPoint.y + 80);
assert.equal(james.playerSpawn.y, JAMES_ENCOUNTER.playerSpawn.y + 80);
assert.equal(result.layers.looseObjects[0].position.y, LEVEL_DATA.layers.looseObjects[0].position.y + 80);
assert.equal(result.startingLocation.spawn.x, LEVEL_DATA.startingLocation.spawn.x - 15);
const chair = result.layers.furniture.find(i => i.id === 'reading-chair');
assert.equal(entityCollider(chair).rotationDegrees, 45);
assert.ok(containsFurniturePoint(chair, { x: chair.rect.x + chair.rect.width / 2, y: chair.rect.y + chair.rect.height / 2 }));
const chairBounds = furnitureBounds(chair);
assert.equal(containsFurniturePoint(chair, { x: chairBounds.x, y: chairBounds.y }), false);
assert.equal(containsFurniturePoint(base('living-nesting-table-small'), furnitureOrigin(base('living-nesting-table-small'))), true);
assert.equal(containsFurniturePoint(base('reading-stool'), { x: 123, y: 1690.7083333333335 }), true);
console.log('Furniture draft PASS: exact baseline, isolated moves, dimensions, undo/redo, cancellation, atomic import, export, reload, separate applied layout and storage failure recovery.');
console.log('Furniture attachment PASS: storage and interactions, hidden shoe, bed entrances, start points, James sofa references and rotated collision.');

const sizeRotationDraft = {
  'living-grey-sofa': { ...sofaMove, width: 210, height: 75, rotationDegrees: 37 },
  'bathroom-sink': { ...moved('bathroom-sink', -20, -40), width: 30, height: 45, rotationDegrees: 90 },
  'lucy-daybed': { ...moved('lucy-daybed', 0, -40), width: 110, height: 170, rotationDegrees: 90 },
  'bathroom-towel-rail': { ...moved('bathroom-towel-rail', 20, -20), width: 20, height: 30, rotationDegrees: 270 },
};
const resizedStore = createPlacementStore(LEVEL_DATA, storage);
resizedStore.replace(sizeRotationDraft);
assert.equal(JSON.parse(resizedStore.export()).version, 2);
const roundTrip = createPlacementStore(LEVEL_DATA, storage);
assert.deepEqual(roundTrip.draft, resizedStore.draft);
roundTrip.import(resizedStore.export()); roundTrip.apply();
assert.deepEqual(createPlacementStore(LEVEL_DATA, storage).applied, resizedStore.draft);
roundTrip.begin(); roundTrip.preview('bathroom-sink', moved('bathroom-sink', -10, -40)); roundTrip.commit();
assert.equal(roundTrip.draft['bathroom-sink'].width, 30, 'Moving retains stretched dimensions');
assert.equal(roundTrip.draft['bathroom-sink'].rotationDegrees, 90, 'Moving retains angle');
roundTrip.undo(); assert.deepEqual(roundTrip.draft, resizedStore.draft); roundTrip.redo(); roundTrip.discard();
assert.deepEqual(roundTrip.draft, resizedStore.draft);
assert.throws(() => roundTrip.import({ ...JSON.parse(roundTrip.export()), version: 1 }));
roundTrip.import({ ...placementDocument(LEVEL_DATA, { 'living-grey-sofa': sofaMove }), version: 1 });
assert.deepEqual(roundTrip.draft, { 'living-grey-sofa': sofaMove }, 'Existing v1 files remain compatible');
const transformed = applyFurniturePlacements(LEVEL_DATA, sizeRotationDraft);
const transformedSofa = transformed.layers.furniture.find(i => i.id === 'living-grey-sofa');
const transformedZone = transformed.layers.concealmentZones[0];
assert.equal(transformedZone.traversalRect.rotationDegrees, 37);
assert.ok(Math.abs(transformedZone.entryNormal.x + Math.sin(37 * Math.PI / 180)) < 1e-9);
const transformedJames = placeJamesEncounter(JAMES_ENCOUNTER, LEVEL_DATA, sizeRotationDraft);
assert.ok(Math.abs(transformedJames.facing.y - Math.sin(37 * Math.PI / 180)) < 1e-9);
assert.ok(circleTouchesSolid(transformedJames.spawn.x, transformedJames.spawn.y, 1, entityCollider(transformedSofa)));
assert.equal(transformed.layers.fixedFixtures.find(i => i.id === 'bathroom-sink').rotationDegrees, 90);
const towelStorage = transformed.layers.storageDestinations.find(i => i.fixedFixtureId === 'bathroom-towel-rail');
assert.deepEqual(towelStorage.position, transformed.layers.interactionPoints.find(i => i.id === 'bathroom-towel-rail-interaction').position);
assert.deepEqual(furnitureOrigin(resizedStore.items().find(item => item.id === towelStorage.id)), towelStorage.position,
  'The draft circle must already show the resized and rotated fixture attachment.');
const pinnedTowel = LEVEL_DATA.layers.storageDestinations.find(d => d.id === towelStorage.id).position;
const pinned = applyFurniturePlacements(LEVEL_DATA, { ...sizeRotationDraft, [towelStorage.id]: pinnedTowel });
assert.deepEqual(pinned.layers.storageDestinations.find(d => d.id === towelStorage.id).position, pinnedTowel,
  'An explicit centre equal to the authored coordinate still overrides a moved fixture.');
assert.deepEqual(pinned.layers.interactionPoints.find(i => i.id === 'bathroom-towel-rail-interaction').position, pinnedTowel);
const rotatedBed = transformed.layers.furniture.find(i => i.id === 'lucy-daybed');
const rotatedZone = transformed.layers.concealmentZones[1];
assert.equal(rotatedZone.entryRegion.rotationDegrees, 90);
assert.ok(Math.abs(rotatedZone.entryNormal.x - 1) < 1e-9);
const depthRange = furnitureDepthRange({ ...rotatedBed.rect, rotationDegrees: 90 }, rotatedZone.entryPoint, rotatedZone.entryNormal);
assert.ok(Math.abs(depthRange.far - depthRange.near - rotatedBed.rect.height) < 1e-8);
assert.equal(JSON.stringify(LEVEL_DATA), baselineJSON);
console.log('Furniture transforms PASS: sanitary editing, size/angle persistence, v2 round trip and v1 migration, resized/rotated James, storage and bed entrances.');

// Exercise the real controller events at non-zero canvas offsets, multiple zooms
// and panned cameras. The renderer and pointers share the same CSS-pixel view.
const elements = new Map(), windowListeners = new Map();
let bounds = { left: 37, top: 21, width: 920, height: 740 }, capture;
function element(id) {
  if (!elements.has(id)) elements.set(id, { value: '', checked: false, style: {}, hidden: true, textContent: '',
    classList: { toggle() {} }, append() {}, focus() {}, setAttribute() {}, listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    getBoundingClientRect: () => bounds, setPointerCapture(id) { capture = id; },
    hasPointerCapture(id) { return capture === id; }, releasePointerCapture() { capture = null; } });
  return elements.get(id);
}
const drawing = new Proxy({}, { get: (_, key) => key === 'measureText' ? text => ({ width: text.length * 7 }) : () => {} });
const uiStore = createPlacementStore(LEVEL_DATA, { getItem: () => null, setItem() {} }, {}, catPreferenceOptions);
const fakeWindow = { addEventListener(type, fn) { (windowListeners.get(type) ?? windowListeners.set(type, []).get(type)).push(fn); } };
const ui = mountFurnitureEditor({ document: { querySelector: element, createElement: () => element('option'), body: element('body') },
  window: fakeWindow, canvas: element('#game-canvas'), baseline: LEVEL_DATA, store: uiStore,
  getPlayCollision: id => uiStore.applied[id]?.collides ?? base(id)?.collides,
  onMode() {}, onApply() {}, getPlayView: () => ({ scale: 1.7, offsetX: -200, offsetY: -2300 }) });
function event(id, type, props = {}) {
  const e = { pointerId: 1, button: 0, preventDefault() {}, target: { tagName: 'CANVAS' }, key: '', ...props };
  const handlers = id === 'window' ? windowListeners.get(type) : element(id).listeners[type];
  for (const fn of handlers ?? []) fn(e);
}
ui.setMode(true);
const select = id => { element('#furniture-picker').value = id; event('#furniture-picker', 'change'); };
const groundCollision = element('#furniture-ground-collision');
const collisionStatus = element('#furniture-ground-collision-help');
select(tree.id);
assert.equal(element('#furniture-ground-collision-control').hidden, false);
assert.equal(groundCollision.value, 'default');
assert.match(collisionStatus.textContent, /^Passable in play/);
groundCollision.value = 'solid'; event('#furniture-ground-collision', 'change');
assert.equal(uiStore.draft[tree.id].collides, true);
assert.match(collisionStatus.textContent, /^Passable in play/, 'The live setting stays visible while the draft differs.');
event('#furniture-undo', 'click');
assert.equal(groundCollision.value, 'default');
event('#furniture-redo', 'click');
assert.equal(groundCollision.value, 'solid');
event('#furniture-apply', 'click');
ui.setMode(true);
select(tree.id);
assert.match(collisionStatus.textContent, /^Solid in play/);
groundCollision.value = 'default'; event('#furniture-ground-collision', 'change');
assert.equal(uiStore.draft[tree.id], undefined);
event('#furniture-apply', 'click');
ui.setMode(true);
select('master-cupboard-band');
assert.equal(element('#furniture-ground-collision-control').hidden, true);
select('living-grey-sofa');
assert.match(collisionStatus.textContent, /^Solid in play/);
assert.equal(element('#furniture-cat-rest').checked, true, 'A default resting surface must show as selected.');
element('#furniture-cat-rest').checked = false; event('#furniture-cat-rest', 'change');
assert.ok(!uiStore.draftCatFurnitureIds.includes('living-grey-sofa'));
uiStore.undo(); assert.ok(uiStore.draftCatFurnitureIds.includes('living-grey-sofa'));
select('living-media-sideboard');
assert.equal(element('#furniture-cat-rest').disabled, false);
assert.equal(element('#furniture-cat-rest').checked, false, 'The sideboard must be eligible but unchecked by default.');
element('#furniture-cat-rest').checked = true; event('#furniture-cat-rest', 'change');
assert.ok(uiStore.draftCatFurnitureIds.includes('living-media-sideboard'));
uiStore.discard();
select('bathroom-sink');
assert.equal(element('#furniture-cat-rest').disabled, true, 'An ineligible fixture must not become a cat perch.');
select(cupboardsId);
assert.equal(element('#furniture-block-jump-control').hidden, false);
assert.equal(element('#furniture-block-jump').checked, false);
element('#furniture-block-jump').checked = true; event('#furniture-block-jump', 'change');
assert.equal(uiStore.draft[cupboardsId].blocksJump, true);
assert.equal(element('#furniture-apply').disabled, false);
event('#furniture-undo', 'click');
assert.equal(element('#furniture-block-jump').checked, false);
event('#furniture-redo', 'click');
assert.equal(element('#furniture-block-jump').checked, true);
event('#furniture-discard', 'click');
assert.equal(element('#furniture-block-jump').checked, false);
select('elizabeth-bunk');
assert.equal(element('#furniture-block-jump-control').hidden, true, 'An existing jump barrier needs no checkbox.');
for (const id of ['living-grey-sofa', 'master-bed', 'reading-chair', 'boot-lobby-milk-churn']) {
  select(id);
  for (const zoomButton of ['#furniture-zoom-in', '#furniture-zoom-out']) {
    event(zoomButton, 'click');
    event('window', 'keydown', { key: 'd' });
    const view = ui.viewFor(bounds), item = uiStore.items().find(i => i.id === id), b = furnitureBounds(item), origin = furnitureOrigin(item);
    const from = { clientX: bounds.left + view.offsetX + (b.x + b.width / 2) * view.scale,
      clientY: bounds.top + view.offsetY + (b.y + b.height / 2) * view.scale };
    const pointer = editorWorldPoint({ x: from.clientX, y: from.clientY }, bounds, view);
    assert.ok(containsFurniturePoint(item, pointer));
    event('#game-canvas', 'pointerdown', from); event('#game-canvas', 'pointerup', from);
    assert.deepEqual(furnitureOrigin(uiStore.items().find(i => i.id === id)), origin, 'Clicking must not round or snap the piece');
    event('#game-canvas', 'pointerdown', from);
    event('#game-canvas', 'pointermove', { clientX: from.clientX + 30 * view.scale, clientY: from.clientY + 16 * view.scale });
    event('#game-canvas', 'pointerup');
    let next = furnitureOrigin(uiStore.items().find(i => i.id === id));
    assert.ok(Math.abs(next.x - origin.x - 30) < 1e-8 && Math.abs(next.y - origin.y - 16) < 1e-8, `${id}: zoom/pan drag mismatch`);
    uiStore.undo(); assert.deepEqual(furnitureOrigin(uiStore.items().find(i => i.id === id)), origin);
  }
}
select('living-grey-sofa');
event('window', 'keydown', { key: 'ArrowRight' });
event('window', 'keydown', { key: 'ArrowRight', repeat: true });
event('window', 'keyup', { key: 'ArrowRight' });
assert.equal(uiStore.draft['living-grey-sofa'].x, base('living-grey-sofa').rect.x + 1.5);
uiStore.undo(); assert.deepEqual(uiStore.draft, {});
event('window', 'keydown', { key: 'ArrowDown', shiftKey: true });
event('window', 'keyup', { key: 'ArrowDown' });
assert.equal(uiStore.draft['living-grey-sofa'].y, base('living-grey-sofa').rect.y + 7.5);
uiStore.undo();
const keyboard = base('reading-keyboard'), p = furnitureOrigin(keyboard);
assert.deepEqual(placements.snapFurnitureToWalls(keyboard, { x: p.x + 4, y: p.y }, LEVEL_DATA.layers.architecture.wallSegments, 6), p);
ui.draw(drawing);
for (const id of ['living-grey-sofa', 'master-ensuite-toilet']) {
  select(id);
  for (const zoom of ['#furniture-zoom-in', '#furniture-zoom-out']) {
    event(zoom, 'click'); event('window', 'keydown', { key: 'a' });
    const view = ui.viewFor(bounds), item = uiStore.items().find(i => i.id === id);
    const h = furnitureResizeHandles(item).find(h => h.edge === 'west');
    const from = { clientX: bounds.left + view.offsetX + h.x * view.scale, clientY: bounds.top + view.offsetY + h.y * view.scale };
    event('#game-canvas', 'pointerdown', from);
    event('#game-canvas', 'pointermove', { clientX: from.clientX + 9 * view.scale, clientY: from.clientY });
    event('#game-canvas', 'pointerup');
    assert.ok(Math.abs(uiStore.draft[id].width - furniturePlacement(item).width + 9) < 1e-8, 'Edge handles shrink at the displayed zoom');
    uiStore.undo(); assert.deepEqual(uiStore.draft, {});
  }
}
select('living-grey-sofa'); element('#furniture-rotation').value = '13'; event('#furniture-rotation', 'change');
assert.equal(uiStore.draft['living-grey-sofa'].rotationDegrees, 13);
uiStore.undo(); assert.deepEqual(uiStore.draft, {}); uiStore.redo();
assert.equal(uiStore.draft['living-grey-sofa'].rotationDegrees, 13); uiStore.undo();
console.log('Furniture input PASS: real controller selection, drag/click distinction, multiple zooms and camera positions, shape picking, cm nudges, gesture undo and optional wall snap.');

// The ruler shares the map transform, snaps to the draft and cannot move it.
{
  select('living-rug');
  const history = [uiStore.canUndo, uiStore.canRedo];
  const rug = base('living-rug').rect;
  const clickPoint = (point, altKey = false) => {
    const view = ui.viewFor(bounds);
    const pointer = { clientX: bounds.left + view.offsetX + point.x * view.scale,
      clientY: bounds.top + view.offsetY + point.y * view.scale, altKey };
    event('#game-canvas', 'pointerdown', pointer);
    event('#game-canvas', 'pointerup', pointer);
  };
  event('#furniture-measure', 'click');
  assert.equal(element('#furniture-measure-result').hidden, false);
  clickPoint({ x: rug.x + .5, y: rug.y + .5 });
  assert.equal(element('#furniture-measure-result').textContent, 'Pick the second point.');
  event('window', 'keydown', { key: 'd' });
  event('#furniture-zoom-in', 'click');
  clickPoint({ x: rug.x + rug.width - .5, y: rug.y + rug.height - .5 });
  assert.match(element('#furniture-measure-result').textContent, /East–west 290 cm · North–south 198 cm/);
  ui.draw(drawing);
  event('window', 'keydown', { key: 'ArrowRight' });
  event('window', 'keyup', { key: 'ArrowRight' });
  assert.deepEqual(uiStore.draft, {}, 'Measuring and pressing arrows cannot move furniture.');
  clickPoint({ x: rug.x, y: rug.y }, true);
  clickPoint({ x: rug.x + 22.5, y: rug.y + 30 }, true);
  assert.equal(element('#furniture-measure-result').textContent,
    'East–west 30 cm · North–south 40 cm\nStraight line 50 cm');
  event('window', 'keydown', { key: 'Escape' });
  assert.match(element('#furniture-measure-result').textContent, /Pick two points/);
  event('window', 'keydown', { key: 'Escape' });
  assert.equal(element('#furniture-measure-result').hidden, true);
  assert.deepEqual([uiStore.canUndo, uiStore.canRedo], history, 'Measuring preserves undo and redo.');
}

// F66's accepted recess is on the inside face of an exterior wall.
{
  const id = 'bathroom-south-shelves';
  const shelf = base(id), origin = furnitureOrigin(shelf);
  const southWall = LEVEL_DATA.layers.architecture.wallSegments.find(wall => wall.id === 'kitchen-south-step').rect;
  const dragShelf = (distance) => {
    select(id);
    const view = ui.viewFor(bounds), current = uiStore.items().find(item => item.id === id);
    const { x, y, width, height } = current.rect;
    const clientX = bounds.left + view.offsetX + (x + width / 2) * view.scale;
    const clientY = bounds.top + view.offsetY + (y + height / 2) * view.scale;
    event('#game-canvas', 'pointerdown', { clientX, clientY });
    event('#game-canvas', 'pointermove', { clientX, clientY: clientY + distance * view.scale });
    event('#game-canvas', 'pointerup');
  };
  select(id);
  event('#furniture-zoom-in', 'click');
  event('#furniture-zoom-in', 'click');
  dragShelf(36);
  assert.deepEqual(uiStore.draft, {}, 'A recessed F66 cannot be dragged out through the south face.');
  event('window', 'keydown', { key: 'ArrowUp' });
  event('window', 'keyup', { key: 'ArrowUp' });
  assert.equal(uiStore.draft[id].y, origin.y - .75, 'An inward nudge pulls F66 out of its recess.');
  uiStore.undo();
  dragShelf(-28);
  assert.ok(Math.abs(uiStore.draft[id].y - (origin.y - 28)) < 1e-8);
  element('#furniture-snap').checked = true;
  dragShelf(100);
  element('#furniture-snap').checked = false;
  assert.ok(Math.abs(uiStore.draft[id].y + shelf.rect.height - southWall.y) < 1e-8,
    'After recovery, a fast outward drag stops F66 at the bathroom face.');
  uiStore.discard();

  const outside = { ...origin, y: southWall.y + southWall.height + 120 };
  uiStore.import(placementDocument(LEVEL_DATA, { [id]: outside, 'living-grey-sofa': sofaMove }));
  dragShelf(-165);
  assert.ok(uiStore.draft[id].y + shelf.rect.height < southWall.y);
  assert.deepEqual(uiStore.draft['living-grey-sofa'], sofaMove);
  uiStore.undo();
  assert.deepEqual(uiStore.draft[id], outside, 'Returning an old outside draft is a single undoable move.');
  assert.deepEqual(uiStore.applied, {});
  uiStore.discard();
}
console.log('F66 PASS: inward drag and nudge, blocked outward drag, recovery of an outside draft and isolated undo.');

{
  const id = 'library-bookcase-storage';
  const marker = () => uiStore.items().find(item => item.id === id);
  const origin = furnitureOrigin(marker());
  const target = placements.furnitureLocalPoint(base('kitchen-island'));
  event('#furniture-fit', 'click');
  const view = ui.viewFor(bounds);
  const pointer = point => ({ clientX: bounds.left + view.offsetX + point.x * view.scale,
    clientY: bounds.top + view.offsetY + point.y * view.scale });
  event('#game-canvas', 'pointerdown', pointer(origin));
  event('#game-canvas', 'pointermove', pointer(target));
  event('#game-canvas', 'pointerup', pointer(target));
  const dropped = furnitureOrigin(marker());
  assert.ok(Math.hypot(dropped.x - target.x, dropped.y - target.y) < 1e-8, 'A depository can cross walls and sit on furniture.');
  event('#game-canvas', 'pointerdown', pointer(target));
  event('#game-canvas', 'pointerup', pointer(target));
  assert.equal(element('#furniture-picker').value, id, 'Clicking the circle over the island selects BOOKS.');
  for (const control of ['rotation-controls', 'block-jump-control', 'ground-collision-control', 'cat-rest-control']) {
    assert.equal(element('#furniture-' + control).hidden, true);
  }
  assert.match(element('#furniture-dimensions').textContent, /Drop-off circle/);
  event('window', 'keydown', { key: 'ArrowLeft' });
  event('window', 'keyup', { key: 'ArrowLeft' });
  assert.deepEqual(uiStore.draft[id], { x: dropped.x - .75, y: dropped.y });
  event('#furniture-undo', 'click');
  assert.deepEqual(uiStore.draft, { [id]: dropped });
  const doc = JSON.parse(uiStore.export());
  assert.equal(doc.version, 5);
  assert.deepEqual(doc.catFurnitureIds, SHARED_CAT_FURNITURE_IDS);
  for (const invalid of [
    { ...doc, version: 4 },
    { ...doc, placements: { [id]: { ...dropped, width: 50, height: 50 } } },
    { ...doc, placements: { [id]: { ...dropped, rotationDegrees: 0 } } },
    { ...doc, placements: { [id]: { ...dropped, blocksJump: true } } },
    { ...doc, placements: { [id]: { x: 0, y: 0 } } },
    { ...doc, catFurnitureIds: [id] },
  ]) {
    assert.throws(() => uiStore.import(invalid));
    assert.deepEqual(uiStore.draft, { [id]: dropped });
  }
  event('#furniture-reset-depository', 'click');
  assert.deepEqual(furnitureOrigin(marker()), origin);
  uiStore.undo();
  assert.deepEqual(uiStore.draft, { [id]: dropped });
  assert.deepEqual(uiStore.applied, {});
  const saved = createPlacementStore(LEVEL_DATA, storage, DEFAULT_PLACEMENTS, catPreferenceOptions);
  saved.import(doc);
  const reload = () => createPlacementStore(LEVEL_DATA, storage, DEFAULT_PLACEMENTS, catPreferenceOptions);
  assert.deepEqual(reload().draft[id], dropped);
  assert.equal(reload().applied[id], undefined);
  saved.apply();
  assert.deepEqual(reload().applied[id], dropped);
  saved.import(DEFAULT_PLACEMENT_DOCUMENT);
  assert.deepEqual(furnitureOrigin(saved.items().find(item => item.id === id)),
    DEFAULT_LEVEL_DATA.layers.storageDestinations.find(d => d.id === id).position);
  const mugsId = 'kitchen-island-storage';
  uiStore.replace({ [id]: dropped, [mugsId]: dropped });
  select(id);
  event('#furniture-fit', 'click');
  event('#game-canvas', 'pointerdown', pointer(dropped));
  event('#game-canvas', 'pointermove', pointer(origin));
  event('#game-canvas', 'pointerup', pointer(origin));
  assert.equal(element('#furniture-picker').value, id, 'The chosen circle remains draggable when two depositories coincide.');
  assert.ok(Math.hypot(marker().circle.x - origin.x, marker().circle.y - origin.y) < 1e-8);
  assert.deepEqual(uiStore.draft[mugsId], dropped);
}

// Run the actual game through the shared loader; the editor-controller fixture
// above keeps its own DOM/events so the two mutable contexts remain isolated.
const { run, listeners: engineEvents } = await gameHarness('', { drawing });
assert.equal(run('JSON.stringify(activeLevel)'), JSON.stringify(DEFAULT_LEVEL_DATA), 'The actual game starts with all accepted geometry and attached positions.');
assert.ok(run('canStandAt(state.player.x,state.player.y,state.player.radius)'), 'The accepted start is clear; only Broichan may be moved off obstructed spawn geometry.');
const defaultAccess = JSON.parse(run(`JSON.stringify((() => {
 const radius=state.player.radius,step=4,origin={x:state.player.x,y:state.player.y};
 const queue=[origin],seen=new Set(['0,0']);
 for(let n=0;n<queue.length;n++) {
  const p=queue[n];
  for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]) {
   const q={x:p.x+dx,y:p.y+dy};
   const key=Math.round((q.x-origin.x)/step)+','+Math.round((q.y-origin.y)/step);
   if(!seen.has(key)&&canStandAt(q.x,q.y,radius)){seen.add(key);queue.push(q);}
  }
 }
 const near=(point,distance)=>queue.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<=distance);
 return {
  rooms:layers.architecture.floorZones.filter(({rect:r})=>!queue.some(p=>p.x>r.x+radius&&p.x<r.x+r.width-radius&&p.y>r.y+radius&&p.y<r.y+r.height-radius)).map(r=>r.id),
  storage:layers.storageDestinations.filter(d=>!near(d.position,d.radius)).map(d=>d.id),
  hiding:layers.concealmentZones.filter(z=>z.entries
    ? !queue.some(p=>z.entries.some(entry=>pointInsideRect(p,entry.region)))
    : !near(z.entryPoint,z.entryRadius)).map(z=>z.id),
  items:layers.looseObjects.filter(i=>i.required&&i.initialState!=='hidden'&&!near(i.position,i.radius+radius)).map(i=>i.id)
 };
})())`));
assert.deepEqual(defaultAccess, {rooms:['master-store'],storage:[],hiding:[],items:[]},
  'The closed linen cupboard is the only unreachable room. Storage, hiding and required items stay reachable.');
console.log('Accepted layout PASS: exact export, fresh-browser defaults, saved-draft preservation, actual runtime geometry, clear start and whole-house gameplay access.');
assert.ok(run('placementStore.appliedCatFurnitureIds.includes("living-nesting-table-small")'));
assert.ok(run('activeCatsConfig.cats.every(cat => !cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-nesting-table-small"))'),
  'Cats must avoid the overturned table until James restores it.');
assert.ok(run('activeCatsConfig.cats.every(cat => !cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-media-sideboard"))'));
run(`placementStore.setCatFurniturePreferred('living-nesting-table-small', false);
  placementStore.setCatFurniturePreferred('living-media-sideboard', true);`);
assert.ok(run('placementStore.appliedCatFurnitureIds.includes("living-nesting-table-small")'),
  'A pending preference edit must not alter applied preferences.');
assert.ok(run('activeCatsConfig.cats.every(cat => !cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-media-sideboard"))'),
  'A pending preference edit must not enter play.');
run('applyFurnitureLayout(placementStore.apply());');
assert.ok(run('activeCatsConfig.cats.every(cat => !cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-nesting-table-small"))'));
assert.ok(run('activeCatsConfig.cats.every(cat => cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-media-sideboard"))'));
assert.ok(run('state.cats.cats.every(cat => cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-media-sideboard"))'),
  'Apply must rebuild live cats with the chosen shared preference pool.');
run('resetGame();');
assert.ok(run('state.cats.cats.every(cat => cat.furnitureRestSpots.some(spot => spot.furnitureId === "living-media-sideboard"))'),
  'Restart must retain the applied preference pool.');
run('setFurnitureEditing(true)');
const frozen = run('JSON.stringify(state)');
for (const key of ['w', 'r', 'b', 'c', 'q', ' ']) engineEvents.get('keydown')({ key, code: key === ' ' ? 'Space' : '', preventDefault() {} });
run('update(1)'); assert.equal(run('JSON.stringify(state)'), frozen, 'Editing must pause actors, items, actions and clocks');
run(`placementStore.replace(${JSON.stringify({ 'living-grey-sofa': sofaMove })});`);
assert.equal(run('furnitureById.get("living-grey-sofa").rect.y'), base('living-grey-sofa').rect.y, 'Pending move must not enter the game');
const oldSolids = run('solids');
run('applyFurnitureLayout(placementStore.apply()); setFurnitureEditing(false);');
assert.notEqual(run('solids'), oldSolids, 'Apply must invalidate the navigation collision cache');
assert.equal(run('state.james.config.standPoint.y'), JAMES_ENCOUNTER.standPoint.y + 80);
assert.equal(run('state.furnitureRestoration.openingSofaJob.homeEntity.rect.y'), sofaMove.y,
  'The opening sofa repair must follow the applied sofa home.');
assert.ok(run('!hitsSolid(state.james.x,state.james.y,state.james.radius)'),
  'James must enter at a collision-clear point after the sofa moves.');
assert.equal(run('furnitureById.get("living-grey-sofa").rect.y'), sofaMove.y);
const sofaSolid = run('solids.find(s => s.id === "living-grey-sofa")');
assert.ok(circleTouchesSolid(sofaMove.x + 90, sofaMove.y + 33.75, 12, sofaSolid));
assert.equal(circleTouchesSolid(base('living-grey-sofa').rect.x + 90, base('living-grey-sofa').rect.y + 33.75, 12, sofaSolid), false);
run('for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60)');
assert.equal(run('state.status'), 'playing', 'The opening should complete after an applied sofa move.');
// A nearby cat can consume the first C with Lucy's call. The next two
// actions still reveal the shoe and enter the moved sofa as normal.
addInspectionProp(run, 'loose-shoe');
run(`Object.assign(state.player, concealmentById.get('living-grey-sofa-under').entryPoint);
  for(let i=0;i<3&&!state.player.crawlSpaceId;i++)useDogAction();`);
assert.equal(run('state.player.crawlSpaceId'), 'living-grey-sofa-under');
run('beginMovementPress("w"); for(let i=0;i<360;i++) update(1/120); endMovementPress("w");');
assert.equal(run('state.player.carryingId'), 'loose-shoe', 'Moved hidden shoe must remain physically retrievable');
assert.equal(run('state.player.crawlSpaceId'), null, 'Moved sofa exit must work');

run(`placementStore.replace(${JSON.stringify({ 'lucy-daybed': moved('lucy-daybed', -20, -45) })}); applyFurnitureLayout(placementStore.apply());
  for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60);
  Object.assign(state.player, activeLevel.qaSpawns.hide); useDogAction();`);
assert.equal(run('state.player.crawlSpaceId'), 'lucy-daybed-under');
run('beginMovementPress("s"); for(let i=0;i<30;i++) update(1/120); endMovementPress("s"); beginMovementPress("w"); for(let i=0;i<120;i++) update(1/120); endMovementPress("w");');
assert.equal(run('state.player.crawlSpaceId'), null, 'Moved Lucy bed entrance must allow return');

run(`placementStore.replace(${JSON.stringify({ 'library-bookcase': moved('library-bookcase', 0, -20) })}); applyFurnitureLayout(placementStore.apply());
  for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60);
  const destination = layers.storageDestinations.find(d => d.id === 'library-bookcase-storage');
  const book = state.looseItems.find(i => i.id === 'loose-paperback');
  claimItem(state.player, book, 'player');
  Object.assign(state.player, {x:destination.position.x, y:destination.position.y-25, facing:{x:0,y:1}}); maybeStore();`);
assert.equal(run('book.state'), 'stored', 'Actual gameplay must store at the moved destination');
assert.equal(run('book.position.y'), LEVEL_DATA.layers.storageDestinations[1].position.y - 20);
run('draw(); resetGame();');
assert.equal(run('fixturesById.get("library-bookcase").rect.y'), base('library-bookcase').rect.y - 20, 'Restart retains applied placements');
const entry = LEVEL_DATA.layers.concealmentZones[0].entryPoint;
run(`placementStore.replace({'reading-chair':{x:${entry.x-28.125},y:${entry.y-28.125}}}); applyFurnitureLayout(placementStore.apply());
  for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60);`);
addInspectionProp(run, 'loose-shoe');
run(`Object.assign(state.player, concealmentById.get('living-grey-sofa-under').entryPoint); useDogAction(); useDogAction();`);
assert.equal(run('state.player.crawlSpaceId'), null, 'An obstructed relocated crawl entrance must not teleport into other furniture');
assert.match(run('state.message'), /blocked/);
run(`placementStore.replace({'living-grey-sofa':{...${JSON.stringify(furnitureOrigin(base('living-grey-sofa')))},rotationDegrees:90}});
  applyFurnitureLayout(placementStore.apply());
  for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60);`);
addInspectionProp(run, 'loose-shoe');
run(`Object.assign(state.player, concealmentById.get('living-grey-sofa-under').entryPoint); useDogAction(); useDogAction();`);
assert.equal(run('state.player.crawlSpaceId'), 'living-grey-sofa-under', 'Rotated sofa entrance is usable');
assert.ok(Math.abs(run('state.james.config.facing.y') - 1) < 1e-8, 'James’s applied-sofa reference follows the rotated sofa');
run('beginMovementPress("d"); for(let i=0;i<360;i++) update(1/120); endMovementPress("d");');
assert.equal(run('state.player.carryingId'), 'loose-shoe', 'Rotated hidden shoe remains retrievable');
assert.equal(run('state.player.crawlSpaceId'), null, 'Rotated sofa can be crossed and exited');
run(`placementStore.replace({'lucy-daybed':{...${JSON.stringify(furnitureOrigin(base('lucy-daybed')))},rotationDegrees:90},
  'lucy-pull-out-desk':${JSON.stringify(moved('lucy-pull-out-desk', 0, -120))}}); applyFurnitureLayout(placementStore.apply());
  for(let frame=0;frame<25*60&&state.status==="opening";frame++)update(1/60);
  Object.assign(state.player, activeLevel.qaSpawns.hide); useDogAction();`);
assert.equal(run('state.player.crawlSpaceId'), 'lucy-daybed-under', 'Rotated Lucy bed entrance works');
run('beginMovementPress("a"); for(let i=0;i<30;i++) update(1/120); endMovementPress("a"); beginMovementPress("d"); for(let i=0;i<180;i++) update(1/120); endMovementPress("d");');
assert.equal(run('state.player.crawlSpaceId'), null, 'Rotated bed allows return through the rotated entrance');
run(`placementStore.replace(${JSON.stringify(sizeRotationDraft)}); applyFurnitureLayout(placementStore.apply()); draw();`);
assert.equal(run('solids.find(s => s.id === "bathroom-sink").rotationDegrees'), 90);
assert.equal(run('solids.find(s => s.id === "bathroom-sink").width'), 30);
assert.equal(JSON.stringify(LEVEL_DATA), baselineJSON);
console.log('Furniture gameplay PASS: pause/input isolation, explicit Apply, rebuilt collision/navigation, James sofa, moved crawl/hide retrieval and exits, moved storage delivery and restart.');

const playtest = await gameHarness('?stage=lego');
const currentTub = playtest.json('state.girls.tub.position');
const newTub = playtest.json('({ x: state.girls.lego[0].x, y: state.girls.lego[0].y })');
const bookId = 'library-bookcase-storage';
const oldBooks = DEFAULT_LEVEL_DATA.layers.storageDestinations.find(d => d.id === bookId).position;
const newBooks = DEFAULT_LEVEL_DATA.layers.storageDestinations.find(d => d.shortLabel === 'MUGS').position;
playtest.run(`placementStore.replace({ ...placementStore.draft, '${bookId}': ${JSON.stringify(newBooks)},
  'girls-lego-tub': ${JSON.stringify(newTub)} });`);
assert.deepEqual(playtest.json('state.girls.tub.position'), currentTub);
assert.deepEqual(playtest.json(`layers.storageDestinations.find(d => d.id === '${bookId}').position`), oldBooks);
playtest.run('applyFurnitureLayout(placementStore.apply()); resetGame();');
assert.deepEqual(playtest.json('state.girls.tub.position'), newTub);
assert.deepEqual(playtest.json(`layers.interactionPoints.find(p => p.id === 'library-bookcase-interaction').position`), newBooks);
playtest.run(`const carriedBook = state.looseItems.find(item => item.id === 'loose-paperback');
  Object.assign(carriedBook, {state: 'loose', ownerId: null});
  claimItem(state.player, carriedBook, 'player');
  const tryDrop = point => {
    Object.assign(state.player, { x: point.x, y: point.y - 25, facing: { x: 0, y: 1 } });
    maybeStore();
  };
  tryDrop(${JSON.stringify(oldBooks)});`);
assert.equal(playtest.run('state.player.carryingId'), 'loose-paperback', 'The old BOOKS circle no longer accepts books.');
playtest.run(`tryDrop(${JSON.stringify(newBooks)})`);
assert.equal(playtest.run('carriedBook.state'), 'stored');
assert.deepEqual(playtest.json('carriedBook.position'), newBooks);
playtest.run(`const block = state.girls.lego[0];
  Object.assign(block, ${JSON.stringify(newTub)}, {tidy: false});
  for (const girl of state.girls.girls) { girl.mode = 'mischief'; girl.leftPlayArea = true; }
  sweepLego(state.girls, { player: state.player, pose: {kind: 'sweep'}, dt: 1/60, solids,
    tail: {active: true, root: block, rear: {x: 1, y: 0}, reach: 24} });`);
assert.equal(playtest.run('block.tidy'), true, 'A swept block enters the repositioned tub.');
assert.deepEqual(playtest.json('({ x: block.x, y: block.y })'), newTub);
console.log('Item depositories PASS: draft picking, cross-room drag, nudge, reset, v5 round trip, legacy attachments, storage delivery and Lego sweeping after Apply and Restart.');
