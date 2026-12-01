import assert from 'node:assert/strict';
import { DEFAULT_STORY_CONTENT, STORY_STORAGE_KEY, MAX_STORY_BYTES, validateStoryContent, createStoryStore } from '../src/story-content.js';
import { createStoryProgress, syncStoryTask, completeStoryTask, currentStoryPanel,
  advanceStoryPanel, skipStoryPanels, replayStoryTask, requestStoryHint, storyTaskGuidance } from '../src/story-progress.js';

const clone = value => JSON.parse(JSON.stringify(value));
const content = validateStoryContent(DEFAULT_STORY_CONTENT);
assert.deepEqual(content.tasks.map(task => task.id), ['rug', 'furniture', 'lego', 'family', 'dyson', 'hoover', 'finish']);
for (const task of content.tasks) {
  if (['dyson', 'hoover'].includes(task.id)) {
    assert.deepEqual(task.intro, []);
    assert.deepEqual(task.completion, []);
  } else if (task.id === 'finish') assert.match(task.intro[0].text, /cottage cheese and sauerkraut/);
  else assert.match(task.intro[0].text, /Placeholder/);
  assert.equal(task.hints.length, 3);
}
content.tasks[0].intro[0].text = '<img src=x onerror=alert(1)> & "James"\nSecond line';
assert.equal(validateStoryContent(content).tasks[0].intro[0].text, content.tasks[0].intro[0].text,
  'Story text remains literal text for the renderer, without conversion to executable markup.');
const invalid = mutation => {
  const value = clone(DEFAULT_STORY_CONTENT); mutation(value);
  assert.throws(() => validateStoryContent(value));
};
invalid(value => { value.version = 2; });
invalid(value => { value.tasks.reverse(); });
invalid(value => { value.tasks.push(clone(value.tasks[0])); });
invalid(value => { value.tasks[0].condition = 'complete-all-objectives'; });
invalid(value => { value.tasks[0].hints.pop(); });
invalid(value => { value.tasks[0].objective = ''; });
invalid(value => { value.tasks[0].intro[0].text = 'x'.repeat(2401); });
invalid(value => { value.tasks[0].intro[0].artwork = 'https://example.com/tracker.svg'; });
invalid(value => { value.tasks[0].completion[0].id = value.tasks[0].intro[0].id; });
invalid(value => { value.tasks[0].intro = Array.from({length: 9}, (_, i) => ({...value.tasks[0].intro[0], id: `intro-${i}`})); });
assert.throws(() => validateStoryContent(JSON.parse('{"version":1,"tasks":[],"__proto__":{"credit":true}}')));

const saved = new Map();
const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
const store = createStoryStore(storage);
const initialPlayback = store.appliedSnapshot;
assert.throws(() => { initialPlayback.tasks[0].hints[0] = 'overwritten'; }, TypeError);
const draft = store.draft;
draft.tasks[0].intro[0].text = 'James’s edited first panel\nWith a second paragraph.';
draft.tasks[0].objective = 'Edited rug objective';
draft.tasks[0].hints[2] = 'Edited direct hint';
assert.equal(store.saveDraft(draft).ok, true);
assert.equal(store.appliedSnapshot, initialPlayback, 'Play can borrow the same snapshot while a draft is being edited.');
assert.notEqual(store.applied.tasks[0].objective, draft.tasks[0].objective, 'Saving draft never changes play content.');
assert.equal(createStoryStore(storage).draft.tasks[0].objective, draft.tasks[0].objective, 'Draft survives reload.');
assert.equal(createStoryStore(storage).applied.tasks[0].objective, DEFAULT_STORY_CONTENT.tasks[0].objective);
assert.equal(store.apply().ok, true);
assert.notEqual(store.appliedSnapshot, initialPlayback);
assert.equal(store.appliedSnapshot.tasks[0].objective, draft.tasks[0].objective);
assert.equal(createStoryStore(storage).applied.tasks[0].objective, draft.tasks[0].objective);
draft.tasks[0].objective = 'External mutation';
assert.notEqual(store.draft.tasks[0].objective, draft.tasks[0].objective, 'Caller mutations cannot change saved content.');
const snapshot = store.draft; snapshot.tasks[0].objective = 'Getter mutation';
assert.notEqual(store.draft.tasks[0].objective, snapshot.tasks[0].objective);
const imported = clone(DEFAULT_STORY_CONTENT);
imported.tasks[2].intro.push({ ...imported.tasks[2].intro[0], id: 'lego-another-panel', text: 'Another panel' });
imported.tasks[2].intro.reverse();
assert.equal(store.importDraft(JSON.stringify(imported)).ok, true);
assert.deepEqual(JSON.parse(store.exportDraft()), imported, 'Import/export preserves panel order and text exactly.');
assert.notEqual(store.applied.tasks[2].intro.length, imported.tasks[2].intro.length, 'Import edits only the draft.');
const prior = store.exportDraft();
assert.equal(store.importDraft('{broken').ok, false);
assert.equal(store.importDraft(JSON.stringify({version: 1, tasks: []})).ok, false);
assert.equal(store.exportDraft(), prior, 'Malformed imports are atomic.');
assert.equal(store.importDraft(' '.repeat(MAX_STORY_BYTES + 1)).ok, false);
assert.equal(store.importDraft('🙂'.repeat(MAX_STORY_BYTES / 4 + 1)).ok, false,
  'The import limit counts UTF-8 bytes, not JavaScript string characters.');
const escaped = clone(DEFAULT_STORY_CONTENT);
for (const task of escaped.tasks) {
  task.label = '\u0001'.repeat(80); task.objective = '\u0001'.repeat(240);
  task.hints = Array.from({length:3}, () => '\u0001'.repeat(500));
  for (const beat of ['intro', 'completion']) task[beat] = Array.from({length:8}, (_, i) => ({
    id: `${beat}-${i}`, title: '\u0001'.repeat(120), speaker: '\u0001'.repeat(80),
    text: '\u0001'.repeat(2400), artwork: 'house',
  }));
}
assert.equal(store.saveDraft(escaped).ok, true);
const largestExport = store.exportDraft();
assert.ok(new TextEncoder().encode(largestExport).byteLength <= MAX_STORY_BYTES);
assert.equal(store.importDraft(largestExport).ok, true,
  'A maximum-size valid story with fully JSON-escaped text must round-trip.');
assert.deepEqual(store.draft, escaped);
const failStorage = { getItem: storage.getItem, setItem() { throw new Error('Quota exceeded'); } };
const failing = createStoryStore(failStorage), beforeFailure = failing.draft;
assert.equal(failing.saveDraft(DEFAULT_STORY_CONTENT).ok, false);
assert.match(failing.error, /Quota exceeded/);
assert.deepEqual(failing.draft, beforeFailure, 'Failed persistence preserves the previous draft.');
const appliedBeforeFailure = failing.applied;
assert.equal(failing.apply(DEFAULT_STORY_CONTENT).ok, false);
assert.deepEqual(failing.applied, appliedBeforeFailure, 'Failed Apply preserves the playable content.');
saved.set(STORY_STORAGE_KEY, '{corrupt');
const corrupt = createStoryStore(storage);
assert.match(corrupt.error, /could not be loaded/);
assert.deepEqual(corrupt.applied, DEFAULT_STORY_CONTENT, 'Corrupt local data cannot prevent normal play.');
const unavailable = createStoryStore(null);
assert.match(unavailable.error, /session only/);
assert.equal(unavailable.saveDraft(content).ok, true);
assert.match(unavailable.error, /session only/);

const progress = createStoryProgress();
assert.equal(currentStoryPanel(progress, content), null);
assert.equal(syncStoryTask(progress, 'rug', content), true);
assert.equal(currentStoryPanel(progress, content).beat, 'intro');
assert.equal(currentStoryPanel(progress, content).text, content.tasks[0].intro[0].text);
content.tasks[0].intro[0].text = 'Applied while a panel is already being read';
assert.notEqual(currentStoryPanel(progress, content).text, content.tasks[0].intro[0].text,
  'Active panels retain their queued snapshot when content changes.');
assert.equal(syncStoryTask(progress, 'rug', content), false);
assert.equal(progress.queue.length, 0, 'Repeated updates cannot queue repeated introductions.');
advanceStoryPanel(progress, content);
assert.equal(currentStoryPanel(progress, content), null);
assert.equal(syncStoryTask(progress, 'furniture', content), true);
assert.equal(currentStoryPanel(progress, content).taskId, 'rug');
assert.equal(currentStoryPanel(progress, content).beat, 'completion');
advanceStoryPanel(progress, content);
assert.equal(currentStoryPanel(progress, content).taskId, 'furniture');
assert.equal(currentStoryPanel(progress, content).beat, 'intro');
skipStoryPanels(progress);
assert.equal(syncStoryTask(progress, 'furniture', content), false, 'Skip prevents automatic replay.');
assert.equal(currentStoryPanel(progress, content), null);
const seenBeforeReplay = clone(progress.seen);
assert.equal(replayStoryTask(progress, 'rug', content), true);
assert.equal(currentStoryPanel(progress, content).text, content.tasks[0].intro[0].text,
  'Explicit replay uses the latest applied text.');
assert.equal(currentStoryPanel(progress, content).replay, true);
advanceStoryPanel(progress, content);
assert.equal(currentStoryPanel(progress, content).beat, 'completion');
skipStoryPanels(progress);
assert.deepEqual(progress.seen, seenBeforeReplay, 'Replay never awards completion or changes seen flags.');
assert.equal(progress.currentTaskId, 'furniture');
assert.equal(storyTaskGuidance(progress, 'rug', content).hintLevel, 0);
for (let i = 0; i < 5; i++) requestStoryHint(progress, 'rug', content);
assert.equal(storyTaskGuidance(progress, 'rug', content).hintLevel, 2, 'Hints cap at the explicit control instruction.');
assert.equal(storyTaskGuidance(progress, 'furniture', content).hintLevel, 0, 'Each task owns its hint ladder.');
assert.deepEqual(JSON.parse(JSON.stringify(progress)), progress, 'Presentation progress remains serializable.');

const stage = createStoryProgress();
syncStoryTask(stage, 'dyson', content);
assert.deepEqual(stage.seen, ['dyson:intro']);
assert.equal(currentStoryPanel(stage, content), null, 'A task with no panels can begin immediately.');
skipStoryPanels(stage);
const empty = clone(content); empty.tasks.find(task => task.id === 'finish').intro = [];
syncStoryTask(stage, 'finish', empty);
advanceStoryPanel(stage, empty); // Actual prior Dyson completion, then empty finish introduction.
assert.equal(currentStoryPanel(stage, empty), null, 'An empty panel list does not block gameplay.');
assert.equal(completeStoryTask(stage, empty), true);
assert.equal(currentStoryPanel(stage, empty).taskId, 'finish');
assert.equal(currentStoryPanel(stage, empty).beat, 'completion');
assert.equal(completeStoryTask(stage, empty), false, 'A successful game queues the final response only once.');
skipStoryPanels(stage);
syncStoryTask(stage, 'rug', empty);
assert.equal(stage.seen.includes('finish:completion'), true);
assert.equal(stage.queue.length, 0, 'A backwards task change does not create a new completion.');
const silent = createStoryProgress();
syncStoryTask(silent, 'lego', content, {silent:true});
assert.equal(currentStoryPanel(silent, content), null);
assert.equal(syncStoryTask(silent, 'lego', content), false);
assert.deepEqual(createStoryProgress().seen, [], 'Restart constructs a fresh story history.');

const multi = clone(content);
multi.tasks[0].intro.push({...multi.tasks[0].intro[0], id:'rug-second', text:'Second panel'});
const paging = createStoryProgress(); syncStoryTask(paging, 'rug', multi);
advanceStoryPanel(paging, multi); assert.equal(currentStoryPanel(paging, multi).index, 1);
advanceStoryPanel(paging, multi, -1); assert.equal(currentStoryPanel(paging, multi).index, 0);
advanceStoryPanel(paging, multi, -1); assert.equal(currentStoryPanel(paging, multi).index, 0);
assert.equal(currentStoryPanel(paging, multi).count, 2);
console.log('Story content PASS: bounded text-only schema, fixed task sequence, panel reorder/add/remove, atomic draft/apply/import/export and failure recovery, one-shot transitions, replay/skip/back, snapshots, hints, stage starts and restart.');
