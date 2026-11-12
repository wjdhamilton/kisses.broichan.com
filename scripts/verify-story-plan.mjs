import assert from 'node:assert/strict';
import { DEFAULT_STORY_CONTENT, STORY_STORAGE_KEY } from '../src/story-content.js';
import { DEFAULT_STORY_PLAN, STORY_PLAN_STORAGE_KEY, MAX_STORY_PLAN_BYTES, validateStoryPlan,
  createStoryPlanFromContent, createStoryPlanStore, listPlanTasks, findPlanTask, exportStoryPlanBrief } from '../src/story-plan.js';

const clone = value => JSON.parse(JSON.stringify(value));
const plan = validateStoryPlan(DEFAULT_STORY_PLAN);
assert.equal(plan.kind, 'kisses-story-plan');
assert.equal(plan.tasks[0].label, 'Tidy the living room');
assert.deepEqual(plan.tasks[0].subtasks.map(task => task.id), ['ask-master', 'rug', 'recruit-master', 'furniture', 'kitty-interference']);
assert.match(findPlanTask(plan, 'ask-master').notes, /not currently a mandatory game gate/);
assert.match(findPlanTask(plan, 'kitty-interference').notes, /suggestions, not implemented/);
assert.equal(listPlanTasks(plan).find(entry => entry.node.id === 'rug').parentId, 'living-room');
assert.equal(findPlanTask(plan, 'not-present'), null);

// Old browser writing survives grouping. Preserve each original content field,
// not just panel prose, including text which resembles HTML or Markdown.
const legacy = clone(DEFAULT_STORY_CONTENT);
legacy.tasks[0].objective = 'A custom rug objective';
legacy.tasks[0].hints = ['first clue', 'second clue', 'third clue'];
legacy.tasks[0].intro.push({ ...legacy.tasks[0].intro[0], id: 'custom-panel',
  text: '<img src=x onerror=alert(1)>\n```\nLiteral text\n```', speaker: 'Master' });
legacy.tasks[0].intro.reverse();
legacy.tasks[1].label = 'My furniture chapter';
const migrated = createStoryPlanFromContent(legacy);
for (const original of legacy.tasks) {
  const node = findPlanTask(migrated, original.id);
  assert.equal(node.gameTaskId, original.id);
  for (const key of ['id', 'label', 'objective', 'hints', 'intro', 'completion']) assert.deepEqual(node[key], original[key],
    `Migration must retain all previous ${original.id} ${key}.`);
}

const invalid = mutation => {
  const candidate = clone(DEFAULT_STORY_PLAN); mutation(candidate);
  assert.throws(() => validateStoryPlan(candidate));
};
invalid(value => { value.kind = 'executable-game'; });
invalid(value => { value.tasks[0].gate = 'complete-all'; });
invalid(value => { value.tasks[0].subtasks[0].subtasks = []; });
invalid(value => { value.tasks[0].id = value.tasks[1].id; });
invalid(value => { value.tasks[0].subtasks[0].id = value.tasks[0].id; });
invalid(value => { value.tasks[0].subtasks[0].gameTaskId = 'run-code'; });
invalid(value => { value.tasks[0].label = ''; });
invalid(value => { value.tasks[0].hints = []; });
invalid(value => { value.tasks[0].notes = 'x'.repeat(10001); });
invalid(value => { value.tasks[0].intro[0].artwork = 'https://example.com/track.svg'; });
invalid(value => { value.tasks[0].completion[0].id = value.tasks[0].intro[0].id; });
invalid(value => { value.tasks = Array.from({length:17}, (_, i) => ({...value.tasks[0], id:`major-${i}`})); });
invalid(value => { value.tasks[0].subtasks = Array.from({length:25}, (_, i) => ({...value.tasks[0].subtasks[0], id:`sub-${i}`})); });
assert.throws(() => validateStoryPlan(JSON.parse('{"kind":"kisses-story-plan","version":1,"title":"x","notes":"","tasks":[],"__proto__":{}}')));
const empty = clone(plan); empty.tasks = [];
assert.equal(validateStoryPlan(empty).tasks.length, 0, 'An author can draft an empty plan without affecting the game.');

const saved = new Map([[STORY_STORAGE_KEY, JSON.stringify({version:1,draft:legacy,applied:DEFAULT_STORY_CONTENT})]]);
const originalLive = saved.get(STORY_STORAGE_KEY);
const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
const store = createStoryPlanStore(storage, {legacyContent:legacy});
assert.deepEqual(store.draft, migrated);
assert.equal(saved.has(STORY_PLAN_STORAGE_KEY), false, 'Opening the plan does not implicitly overwrite browser data.');
const edited = store.draft;
edited.tasks.reverse();
const first = edited.tasks[0];
const moved = edited.tasks.at(-1).subtasks.splice(1, 1)[0];
first.subtasks.push(moved);
edited.notes = 'The intended sequence changed. Ask the programmer to implement it.';
first.notes = 'Do not run code or automatically redirect mission states.\n## A literal heading\n```notes```';
assert.equal(store.save(edited).ok, true);
assert.deepEqual(createStoryPlanStore(storage).draft, edited, 'Plan ordering, reparenting and notes survive reload.');
assert.equal(saved.get(STORY_STORAGE_KEY), originalLive, 'Saving/reordering a plan cannot write the live story storage key.');
assert.equal('apply' in store, false, 'A plan store has no live-game Apply operation.');
const external = store.draft; external.title = 'Outside mutation';
assert.notEqual(store.draft.title, external.title);
const exported = store.exportPlan();
assert.equal(store.importPlan(exported).ok, true);
assert.equal(store.exportPlan(), exported, 'JSON export/import preserves the full plan exactly.');
const brief = exportStoryPlanBrief(edited);
assert.equal(store.exportBrief(), brief);
assert.match(brief, /Authoring plan only/);
assert.match(brief, /not executable bindings/);
assert.ok(brief.indexOf(`## 1 · ${first.label}`) < brief.indexOf('## 6 · Tidy the living room'));
assert.ok(brief.includes('### 1.1 · Clear the rug'), 'The brief exposes the authored parent/order of a moved subtask.');
assert.ok(brief.includes(first.notes), 'Implementation notes remain literally readable.');
assert.ok(brief.includes('````text\n' + first.notes + '\n````'), 'Backtick-containing notes cannot escape their literal block.');
assert.ok(brief.includes('<img src=x onerror=alert(1)>'), 'Panel text is retained literally, not treated as executable UI.');
assert.match(brief, /Tasks may overlap/);
assert.match(brief, /not an automatic linear state machine/);
assert.equal(store.importPlan(JSON.stringify(legacy)).ok, true, 'Previously exported story copy can seed the new plan.');
assert.deepEqual(store.draft, migrated, 'Legacy import preserves writing while grouping it into a plan.');
assert.equal(saved.get(STORY_STORAGE_KEY), originalLive, 'Importing old copy never applies or overwrites live content.');
assert.equal(store.importPlan(exported).ok, true);
const prior = store.exportPlan();
assert.equal(store.importPlan('{bad').ok, false);
const brokenLegacy = clone(legacy); brokenLegacy.tasks.reverse();
assert.equal(store.importPlan(JSON.stringify(brokenLegacy)).ok, false, 'Malformed old copy cannot bypass its original validation.');
assert.equal(store.exportPlan(), prior, 'Invalid imports are atomic.');

const failing = createStoryPlanStore({getItem:storage.getItem,setItem(){throw new Error('Quota exceeded');}});
const failureSnapshot = failing.exportPlan();
assert.equal(failing.save(DEFAULT_STORY_PLAN).ok, false);
assert.match(failing.error, /Quota exceeded/);
assert.equal(failing.exportPlan(), failureSnapshot, 'Failed writes retain the previous plan.');
saved.set(STORY_PLAN_STORAGE_KEY, '{broken');
const corrupt = createStoryPlanStore(storage, {legacyContent:legacy});
assert.match(corrupt.error, /could not be loaded/);
assert.deepEqual(corrupt.draft, migrated, 'Corrupt plan storage falls back to migrated writing without touching live data.');
assert.equal(saved.get(STORY_STORAGE_KEY), originalLive);
const session = createStoryPlanStore(null);
assert.equal(session.save(edited).ok, true);
assert.match(session.error, /session only/);
assert.deepEqual(session.draft, edited);

// Every schema-valid export must be importable, even when maximum fields use
// characters that JSON expands sixfold. Keep this separate from arbitrary
// oversized-input checks so bounds cannot silently lose a valid plan.
const maximum = clone(DEFAULT_STORY_PLAN);
maximum.title = '\u0001'.repeat(120); maximum.notes = '\u0001'.repeat(10000);
const maxNode = id => ({id,label:'\u0001'.repeat(120),objective:'\u0001'.repeat(1000),
  when:'\u0001'.repeat(2000),doneWhen:'\u0001'.repeat(2000),notes:'\u0001'.repeat(10000),gameTaskId:'',
  hints:Array.from({length:3},()=> '\u0001'.repeat(2000)),
  intro:Array.from({length:8},(_,i)=>({id:`intro-${i}`,title:'\u0001'.repeat(120),speaker:'\u0001'.repeat(80),text:'\u0001'.repeat(2400),artwork:'house'})),
  completion:Array.from({length:8},(_,i)=>({id:`complete-${i}`,title:'\u0001'.repeat(120),speaker:'\u0001'.repeat(80),text:'\u0001'.repeat(2400),artwork:'house'}))});
maximum.tasks = Array.from({length:16},(_,i)=>({...maxNode(`major-${i}`),subtasks:[]}));
maximum.tasks[0].subtasks = Array.from({length:24},(_,i)=>maxNode(`sub-${i}`));
assert.equal(listPlanTasks(validateStoryPlan(maximum)).length, 40);
assert.equal(session.save(maximum).ok, true);
const maximalExport = session.exportPlan();
assert.ok(new TextEncoder().encode(maximalExport).byteLength <= MAX_STORY_PLAN_BYTES);
assert.equal(session.importPlan(maximalExport).ok, true, 'A maximally escaped valid plan round-trips.');
assert.deepEqual(session.draft, maximum);
maximum.tasks[1].subtasks.push(maxNode('one-too-many'));
assert.throws(()=>validateStoryPlan(maximum), /at most 40/);
assert.equal(session.importPlan(' '.repeat(MAX_STORY_PLAN_BYTES+1)).ok, false);
assert.equal(session.importPlan('🙂'.repeat(MAX_STORY_PLAN_BYTES/4+1)).ok, false, 'Import counts UTF-8 bytes.');
console.log('Story plan PASS: editable hierarchy, text/panels/hints/notes, exact legacy migration, atomic save/import and reload, separate live storage, literal implementation brief, bounds and maximum export round-trip.');
