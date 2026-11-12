import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountStoryUI } from '../src/story-ui.js';
import { createStoryStore } from '../src/story-content.js';
import { createStoryPlanStore, findPlanTask } from '../src/story-plan.js';
import { createStoryProgress, syncStoryTask, advanceStoryPanel, skipStoryPanels } from '../src/story-progress.js';

// Replace only DOM primitives. Exercise actual editor callbacks, independent
// authoring persistence, live playback, and the shared modal input behavior.
const nodes = new Map(), events = new Map();
let activeElement = null;
class Element {
  constructor(id = '', tag = 'div') {
    Object.assign(this, { id, tagName: tag.toUpperCase(), children: [], hidden: false,
      disabled: false, inert: false, value: '', textContent: '', dataset: {}, attrs: {},
      listeners: {}, tabIndex: 0, isConnected: true });
  }
  get options() { return this.children; }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key] ?? null; }
  append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  addEventListener(key, callback) { this.listeners[key] = callback; }
  focus() { activeElement = this; }
  closest(selector) { return selector === '[hidden]' ? this.hidden ? this : this.parentElement?.closest(selector) : null; }
  matches(selector) { return selector.split(',').includes(this.tagName.toLowerCase()); }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  getClientRects() { return this.closest('[hidden]') ? [] : [{}]; }
  querySelectorAll() { return this.children.flatMap(child => [child, ...child.querySelectorAll()]); }
  click() { if (!this.disabled) this.listeners.click?.({ target: this }); }
}
for (const match of readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"/g)) {
  nodes.set(match[2], new Element(match[2], match[1]));
}
const root = new Element('root'), editor = nodes.get('story-editor'), panel = nodes.get('story-panel');
const canvas = nodes.get('game-canvas');
root.append(editor, panel, canvas);
const playbackIds = new Set(['story-panel-context', 'story-panel-count', 'story-panel-title',
  'story-panel-speaker', 'story-panel-text', 'story-panel-art', 'story-panel-next', 'story-panel-back', 'story-panel-skip']);
for (const [id, node] of nodes) {
  if (id.startsWith('story-') && !['story-panel', 'story-editor'].includes(id)) (playbackIds.has(id) ? panel : editor).append(node);
}
const document = {
  querySelector: selector => nodes.get(selector.slice(1)), createElement: tag => new Element('', tag),
  createElementNS: (_namespace, tag) => new Element('', tag), addEventListener: (name, callback) => events.set(name, callback),
  get activeElement() { return activeElement; },
};
const memory = new Map();
const storage = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) };
const store = createStoryStore(storage), liveBefore = JSON.stringify({draft:store.draft,applied:store.applied});
const planStore = createStoryPlanStore(storage, {legacyContent:store.draft});
const progress = createStoryProgress();
let pauses = 0, resumes = 0;
const ui = mountStoryUI({ document, window: {}, store, planStore, getProgress: () => progress,
  getTaskId: () => progress.currentTaskId, onPause: () => pauses++, onResume: () => resumes++,
  onAdvance: direction => advanceStoryPanel(progress, store.applied, direction), onSkip: () => skipStoryPanels(progress) });
const $ = id => { assert.ok(nodes.has(id), `Expected editor control ${id}`); return nodes.get(id); };
const input = (id, value, type = 'input') => { const node=$(id);node.value=value;node.listeners[type]({target:node}); };
const choose = (id, value) => input(id, value, 'change');
const click = id => $(id).click();
const selectedId = () => $('story-task').value;
const savedNode = id => findPlanTask(planStore.draft, id);
const unchangedLive = () => assert.equal(JSON.stringify({draft:store.draft,applied:store.applied}),liveBefore,
  'Authoring operations must never replace current-game story content.');

ui.render(); assert.equal(ui.paused, false); canvas.focus();
syncStoryTask(progress, 'rug', store.applied); ui.render();
assert.equal(ui.paused,true);assert.equal(canvas.inert,true);assert.equal(pauses,1);
assert.equal(activeElement.id,'story-panel-next');click('story-panel-next');
assert.equal(ui.paused,false);assert.equal(resumes,1);assert.equal(canvas.inert,false);
assert.equal(activeElement,canvas,'Continue restores game focus.');
ui.openEditor();
assert.equal(ui.editing,true);assert.equal(ui.paused,true);
assert.equal(nodes.has('story-apply'),false,'Planning must not offer Apply to game.');
choose('story-task','rug');
const text='<img src=x onerror="alert(1)">Broichan waits\nThen tries the bum-tache.';
input('story-edit-text',text);input('story-task-label','Clear this rug');
input('story-objective','My proposed rug objective');input('story-task-when','After Master refuses to help');
input('story-task-done','When all rug clutter is stored');input('story-task-notes','Proposed behaviour; programmer must implement it.');
choose('story-task-game-ref','dyson');
input('story-hint-1','A gentle authored nudge');input('story-hint-2','A more helpful clue');input('story-hint-3','The exact proposed action');
input('story-plan-title','My household plan');input('story-plan-notes','Global implementation notes');
click('story-save');
assert.equal(savedNode('rug').intro[0].text,text);assert.equal(savedNode('rug').label,'Clear this rug');
assert.equal(savedNode('rug').when,'After Master refuses to help');
assert.equal(savedNode('rug').doneWhen,'When all rug clutter is stored');
assert.equal(savedNode('rug').notes,'Proposed behaviour; programmer must implement it.');
assert.equal(savedNode('rug').gameTaskId,'dyson','Game-step references are editable comparison notes, never bindings.');
assert.deepEqual(savedNode('rug').hints,['A gentle authored nudge','A more helpful clue','The exact proposed action']);
assert.equal(planStore.draft.title,'My household plan');unchangedLive();
const beforePreview=JSON.stringify(progress);click('story-preview');
assert.equal($('story-panel-text').textContent,text);
assert.equal($('story-panel-text').children.length,0,'User writing stays literal text.');
assert.equal(editor.inert,true);click('story-panel-next');
assert.equal(ui.editing,true);assert.equal(editor.inert,false);assert.equal(JSON.stringify(progress),beforePreview);

click('story-panel-add');input('story-edit-title','Second panel');input('story-edit-text','Second panel words');
assert.equal($('story-panel-picker').options.length,2);click('story-panel-up');
assert.equal($('story-panel-picker').value,'0');click('story-save');
assert.equal(savedNode('rug').intro[0].text,'Second panel words');
assert.equal(savedNode('rug').intro[1].text,text,'Reordering preserves all panel text.');

click('story-task-add-major');const majorId=selectedId();
input('story-task-label','New major task');input('story-task-notes','Major notes');click('story-save');
assert.equal(savedNode(majorId).label,'New major task');assert.ok(planStore.draft.tasks.some(task=>task.id===majorId));
click('story-task-add-subtask');const childId=selectedId();
input('story-task-label','New minor task');input('story-task-notes','Minor notes');click('story-save');
assert.equal(savedNode(majorId).subtasks[0].id,childId);
choose('story-task-parent','living-room');click('story-save');
assert.equal(savedNode(majorId).subtasks.length,0);
assert.ok(savedNode('living-room').subtasks.some(task=>task.id===childId));
assert.equal(savedNode(childId).notes,'Minor notes','Reparenting preserves authored notes.');
const childIndex=savedNode('living-room').subtasks.findIndex(task=>task.id===childId);
click('story-task-up');click('story-save');
assert.equal(savedNode('living-room').subtasks.findIndex(task=>task.id===childId),childIndex-1);
choose('story-task-parent','');click('story-save');
assert.ok(planStore.draft.tasks.some(task=>task.id===childId),'A subtask can be promoted to a major task.');
assert.equal(savedNode(childId).label,'New minor task','Promotion preserves stable ID and text.');
const promotedIndex=planStore.draft.tasks.findIndex(task=>task.id===childId);
click('story-task-up');click('story-save');
assert.equal(planStore.draft.tasks.findIndex(task=>task.id===childId),promotedIndex-1);
choose('story-task','living-room');assert.equal($('story-task-remove').disabled,true,
  'Deleting a major task cannot silently destroy its subtasks.');
choose('story-task',childId);click('story-task-remove');click('story-save');
assert.equal(savedNode(childId),null,'A selected leaf task can be removed.');unchangedLive();

input('story-plan-notes','Global implementation notes\nUnsaved export addition');
click('story-export');const exported=$('story-json').value;
assert.deepEqual(JSON.parse(exported),{...planStore.draft,notes:'Global implementation notes\nUnsaved export addition'},
  'JSON exports the whole current editor plan, including unsaved writing.');
assert.equal(planStore.draft.notes,'Global implementation notes','Export alone does not replace the saved plan.');
click('story-export-brief');const brief=$('story-brief').value;
for(const words of ['My household plan','Global implementation notes','Clear this rug',
  'After Master refuses to help','When all rug clutter is stored','Second panel words',
  'A gentle authored nudge','New major task','Major notes','Unsaved export addition'])assert.ok(brief.includes(words),
  `The implementation brief must preserve ${words}.`);
assert.match(brief,/Authoring plan only/);unchangedLive();
const savedBeforeImport=JSON.stringify(planStore.draft);
$('story-json').value='{bad';click('story-import-text');
assert.equal($('story-editor-status').dataset.error,'true');
assert.equal(JSON.stringify(planStore.draft),savedBeforeImport,'Invalid import is atomic.');unchangedLive();
$('story-json').value=exported;click('story-import-text');
assert.deepEqual(createStoryPlanStore(storage).draft,planStore.draft,'Saved authoring plan survives reload.');
const keyboard={key:'r',target:$('story-edit-text'),stopPropagation(){this.stopped=true;},preventDefault(){this.prevented=true;}};
events.get('keydown')(keyboard);
assert.equal(keyboard.stopped,true);assert.equal(keyboard.prevented,undefined,'Typing R remains authoring input.');
click('story-preview-plan');assert.equal(ui.paused,true);assert.equal(panel.hidden,false);
assert.equal(JSON.stringify(progress),beforePreview,'Whole-plan storyboard preview does not advance the game.');
click('story-panel-skip');assert.equal(ui.editing,true);unchangedLive();
const empty={...planStore.draft,tasks:[]};$('story-json').value=JSON.stringify(empty);click('story-import-text');
assert.equal(planStore.draft.tasks.length,0);click('story-task-add-major');click('story-save');
assert.equal(planStore.draft.tasks.length,1,'An empty plan can be rebuilt using Add major task.');
ui.closeEditor();assert.equal(ui.paused,false);assert.equal(canvas.inert,false);unchangedLive();
console.log('Story UI PASS: preserved playback/focus/pause, editable major/subtask hierarchy and metadata, promotion/reparenting/reorder/removal, safe panels and isolated storyboard preview, independent save/reload/export/import, empty-plan recovery and keyboard isolation.');
