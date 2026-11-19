import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountStoryUI } from '../src/story-ui.js';
import { createStoryStore } from '../src/story-content.js';
import { createStoryPlanStore, findPlanTask } from '../src/story-plan.js';
import { createStoryProgress, syncStoryTask, advanceStoryPanel, skipStoryPanels } from '../src/story-progress.js';

// Replace only DOM primitives. Exercise actual editor callbacks, independent
// authoring persistence, live playback, and the shared modal input behavior.
const nodes = new Map(), events = new Map();
let activeElement = null, domWrites = 0, focusWrites = 0;
class Element {
  constructor(id = '', tag = 'div') {
    this.properties = { hidden: false, disabled: false, inert: false, textContent: '',
      scrollTop: 0, scrollLeft: 0, selectionStart: 0, selectionEnd: 0 };
    const data = {};
    this.dataset = new Proxy(data, {
      set(target, key, value) { domWrites++; target[key] = value; return true; },
      deleteProperty(target, key) { if (key in target) domWrites++; delete target[key]; return true; },
    });
    Object.assign(this, { id, tagName: tag.toUpperCase(), children: [], value: '', attrs: {},
      listeners: {}, tabIndex: 0, isConnected: true });
  }
  get options() { return this.children; }
  setAttribute(key, value) { domWrites++; this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key] ?? null; }
  append(...children) { for (const child of children) { domWrites++; this.children.push(child); child.parentElement = this; } }
  replaceChildren(...children) { domWrites++; this.children = []; this.append(...children); }
  addEventListener(key, callback) { this.listeners[key] = callback; }
  focus() { focusWrites++; activeElement = this; }
  closest(selector) { return selector === '[hidden]' ? this.hidden ? this : this.parentElement?.closest(selector) : null; }
  matches(selector) { return selector.split(',').includes(this.tagName.toLowerCase()); }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  getClientRects() { return this.closest('[hidden]') ? [] : [{}]; }
  getBoundingClientRect() { return { top: 0, height: 40 }; }
  querySelectorAll() { return this.children.flatMap(child => [child, ...child.querySelectorAll()]); }
  click() { if (!this.disabled) this.listeners.click?.({ target: this }); }
}
for (const key of ['hidden', 'disabled', 'inert', 'textContent', 'scrollTop', 'scrollLeft', 'selectionStart', 'selectionEnd']) {
  Object.defineProperty(Element.prototype, key, {
    get() { return this.properties[key]; },
    set(value) { domWrites++; this.properties[key] = value; },
  });
}
const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const taskHeadingMarkup = markup.match(/<header\b[^>]*class="story-task-heading"[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
const taskStructureMarkup = markup.match(/<details\b[^>]*id="story-task-structure"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
assert.match(taskHeadingMarkup, /id="story-task-remove"/,
  'Delete belongs beside the selected task, where it is visible without opening another section.');
assert.doesNotMatch(taskStructureMarkup, /id="story-task-remove"/,
  'Deleting the selected task must not be hidden in the collapsed name/order disclosure.');
for (const match of markup.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
  const node = new Element(match[2], match[1]);
  for (const attribute of match[0].matchAll(/([a-z][a-z0-9-]*)="([^"]*)"/g)) node.setAttribute(attribute[1], attribute[2]);
  node.hidden = /\bhidden(?:\s|\/?>)/.test(match[0]);
  if (node.getAttribute('tabindex') !== null) node.tabIndex = Number(node.getAttribute('tabindex'));
  nodes.set(match[2], node);
}
for (const select of markup.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  for (const match of select[2].matchAll(/<option\b[^>]*\bvalue="([^"]*)"[^>]*>([^<]*)<\/option>/g)) {
    const node = new Element('', 'option'); node.value = match[1]; node.textContent = match[2];
    nodes.get(select[1]).append(node);
  }
}
const root = new Element('root'), editor = nodes.get('story-editor'), panel = nodes.get('story-panel');
const canvas = nodes.get('game-canvas');
root.append(editor, panel, canvas);
const playbackIds = new Set(['story-panel-context', 'story-panel-count', 'story-panel-title',
  'story-panel-speaker', 'story-panel-text', 'story-panel-art', 'story-panel-next', 'story-panel-back', 'story-panel-skip']);
for (const [id, node] of nodes) {
  if (id.startsWith('story-') && !['story-panel', 'story-editor'].includes(id)) (playbackIds.has(id) ? panel : editor).append(node);
}
// Give the tab sections their real visibility ancestry. The remaining fixture
// stays deliberately small; it replaces DOM primitives, never editor behavior.
for (const [section, ids] of Object.entries({
  brief: ['story-objective', 'story-task-when', 'story-task-done', 'story-task-game-ref'],
  panels: ['story-beat', 'story-panel-picker', 'story-panel-add', 'story-panel-remove',
    'story-panel-up', 'story-panel-down', 'story-panel-fields', 'story-edit-title',
    'story-edit-speaker', 'story-edit-text', 'story-edit-artwork', 'story-preview',
    'story-panel-summary', 'story-beat-help', 'story-panel-outline', 'story-selected-panel-heading', 'story-no-panels'],
  hints: ['story-hint-1', 'story-hint-2', 'story-hint-3'], notes: ['story-task-notes'],
})) {
  const container = nodes.get(`story-section-${section}`);
  for (const id of ids) {
    const node = nodes.get(id);
    node.parentElement.children = node.parentElement.children.filter(child => child !== node);
    container.append(node);
  }
}
const document = {
  querySelector: selector => nodes.get(selector.slice(1)), createElement: tag => new Element('', tag),
  createElementNS: (_namespace, tag) => new Element('', tag), addEventListener: (name, callback) => events.set(name, callback),
  get activeElement() { return activeElement; },
};
const memory = new Map();
let storageWriteFailure = false;
const storage = { getItem: key => memory.get(key), setItem: (key, value) => {
  if (storageWriteFailure) throw new Error('Storage quota reached');
  memory.set(key, value);
} };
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
const click = id => { const node = $(id); node.focus(); node.click(); };
const selectedId = () => $('story-task').value;
const savedNode = id => findPlanTask(planStore.draft, id);
const assertSaveState = state => {
  const label = {unsaved:'Save plan',saved:'✓ Saved','session-only':'Session only',error:'Retry save'}[state];
  for (const id of ['story-save', 'story-save-top']) {
    const button = $(id);
    assert.equal(button.dataset.saveState ?? button.getAttribute('data-save-state'),state,
      'Both Save controls must report the same current persistence state.');
    assert.equal(button.textContent,label);
    assert.equal(button.disabled,false,'Save remains available for another save or retry.');
  }
};
const tabNames = ['brief', 'panels', 'hints', 'notes'];
const assertTab = name => {
  for (const candidate of tabNames) {
    const selected = candidate === name;
    assert.equal($(`story-tab-${candidate}`).getAttribute('aria-selected'), String(selected));
    assert.equal($(`story-tab-${candidate}`).tabIndex, selected ? 0 : -1,
      'Only the selected tab belongs in the ordinary Tab sequence.');
    assert.equal($(`story-section-${candidate}`).hidden, !selected);
  }
};
const key = (key, target) => {
  const event = { key, target, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
  events.get('keydown')(event); return event;
};
const panelButton = index => $('story-panel-outline').children[index].children[0];
const taskButton = id => $('story-outline').querySelectorAll().find(node => node.dataset.reorderKind === 'task' && node.dataset.reorderId === id);
const transfer = () => {
  const values = new Map();
  return { setData: (type, value) => values.set(type, value), getData: type => values.get(type) ?? '' };
};
const dragEvent = (node, type, dataTransfer, clientY = 5) => {
  const event = { target: node, dataTransfer, clientY, preventDefault() { this.prevented = true; } };
  node.listeners[type]?.(event); return event;
};
const reorder = (source, destination, position, accepted = true) => {
  assert.equal(source.draggable, true);
  const data = transfer(); dragEvent(source, 'dragstart', data);
  assert.equal(source.dataset.dragging, 'true'); assert.equal(data.effectAllowed, 'move');
  const y = position === 'before' ? 5 : 35;
  const hover = dragEvent(destination, 'dragover', data, y);
  assert.equal(Boolean(hover.prevented), accepted);
  assert.equal(destination.dataset.dropPosition, accepted ? position : undefined);
  const drop = dragEvent(destination, 'drop', data, y);
  assert.equal(Boolean(drop.prevented), accepted);
  dragEvent(source, 'dragend', data);
  assert.equal(source.dataset.dragging, undefined); assert.equal(destination.dataset.dropPosition, undefined);
};
const exportedPlan = () => { click('story-export'); return JSON.parse($('story-json').value); };
const visibleText = node => node.hidden ? '' : [node.textContent, ...node.children.map(visibleText)].join('\n');
const unchangedLive = () => assert.equal(JSON.stringify({draft:store.draft,applied:store.applied}),liveBefore,
  'Authoring operations must never replace current-game story content.');
const assertIdleRendering = context => {
  const scrollArea = nodes.get('story-editor-body') ?? editor;
  scrollArea.scrollTop = 180;
  $('story-edit-text').selectionStart = 3; $('story-edit-text').selectionEnd = 8;
  const beforeWrites = domWrites, beforeFocusWrites = focusWrites, beforeFocus = activeElement;
  const selected = ['story-task', 'story-beat', 'story-panel-picker', 'story-edit-title', 'story-edit-text']
    .map(id => [id, $(id).value]);
  const outline = $('story-outline').children, panelOutline = $('story-panel-outline').children;
  const beforePlan = JSON.stringify(planStore.draft), beforeProgress = JSON.stringify(progress);
  for (let frame = 0; frame < 60; frame++) ui.render();
  assert.equal(domWrites, beforeWrites, `${context}: idle frames must not rewrite DOM attributes, properties or children.`);
  assert.equal(focusWrites, beforeFocusWrites, `${context}: idle frames must not refocus a control.`);
  assert.equal(activeElement, beforeFocus);
  for (const [id, value] of selected) assert.equal($(id).value, value);
  assert.equal($('story-outline').children, outline);
  assert.equal($('story-panel-outline').children, panelOutline);
  assert.equal(scrollArea.scrollTop, 180, `${context}: rendering must preserve the reader's scroll position.`);
  assert.equal($('story-edit-text').selectionStart, 3);
  assert.equal($('story-edit-text').selectionEnd, 8);
  assert.equal(JSON.stringify(planStore.draft), beforePlan);
  assert.equal(JSON.stringify(progress), beforeProgress);
  unchangedLive();
};

ui.render(); assert.equal(ui.paused, false); canvas.focus();
syncStoryTask(progress, 'rug', store.applied); ui.render();
assert.equal(ui.paused,true);assert.equal(canvas.inert,true);assert.equal(pauses,1);
assert.equal(activeElement.id,'story-panel-next');click('story-panel-next');
assert.equal(ui.paused,false);assert.equal(resumes,1);assert.equal(canvas.inert,false);
assert.equal(activeElement,canvas,'Continue restores game focus.');
ui.openEditor();
assert.equal(ui.editing,true);assert.equal(ui.paused,true);
assertSaveState('unsaved');
assertIdleRendering('Open editor');
assert.equal(nodes.has('story-apply'),false,'Planning must not offer Apply to game.');
assert.equal(nodes.has('story-panel-plan-context'),false,'Player-facing previews must not include programmer start/completion notes.');
assertTab('brief');
assert.equal($('story-hint-1').getClientRects().length,0,'Inactive-section controls are absent from the focusable layout.');
const summaryKey = key(' ',new Element('', 'summary'));
assert.equal(summaryKey.stopped,true);assert.equal(summaryKey.prevented,undefined,
  'Disclosure summaries retain native keyboard activation while gameplay input remains isolated.');
assert.match($('story-selected-heading').textContent,/Tidy the living room/);
assert.match($('story-task-context').textContent,/major task/i);
assert.match($('story-task-remove').textContent,/delete major task/i);
assert.match($('story-task-delete-help').textContent,/subtasks/i,
  'A protected major task visibly explains why it cannot yet be deleted.');
click('story-tab-panels');assertTab('panels');
assert.match($('story-beat-help').textContent,/before/i);
const right = key('ArrowRight', $('story-tab-panels'));
assert.equal(right.stopped,true);assert.equal(right.prevented,true);assertTab('hints');
assert.equal(activeElement,$('story-tab-hints'));
key('End',$('story-tab-hints'));assertTab('notes');assert.equal(activeElement,$('story-tab-notes'));
key('Home',$('story-tab-notes'));assertTab('brief');assert.equal(activeElement,$('story-tab-brief'));
key('ArrowLeft',$('story-tab-brief'));assertTab('notes');assert.equal(activeElement,$('story-tab-notes'));
choose('story-task','rug');
assertTab('notes');
assert.match($('story-task-context').textContent,/Tidy the living room/,'A subtask identifies its parent.');
assert.match($('story-task-context').textContent,/subtask/i);
assert.equal($('story-task-remove').disabled,false);
assert.match($('story-task-remove').textContent,/delete subtask/i);
assert.match($('story-task-remove').getAttribute('aria-label'),/Clear the rug/,
  'The accessible delete name identifies the selected item.');
const text='<img src=x onerror="alert(1)">Broichan waits\nThen tries the bum-tache.';
click('story-tab-panels');
input('story-edit-text',text);input('story-task-label','Clear this rug');
assertSaveState('unsaved');
assert.match($('story-task-remove').getAttribute('aria-label'),/Clear this rug/,
  'Renaming a task updates the delete control so its target stays explicit.');
assert.match(panelButton(0).textContent,/Broichan waits/,'Panel cards show enough text to identify their content.');
click('story-tab-brief');
input('story-objective','My proposed rug objective');input('story-task-when','After Master refuses to help');
input('story-task-done','When all rug clutter is stored');
choose('story-task-game-ref','dyson');
click('story-tab-notes');input('story-task-notes','Proposed behaviour; programmer must implement it.');
click('story-tab-hints');
input('story-hint-1','A gentle authored nudge');input('story-hint-2','A more helpful clue');input('story-hint-3','The exact proposed action');
input('story-plan-title','My household plan');input('story-plan-notes','Global implementation notes');
click('story-save');
assertSaveState('saved');
assert.match($('story-editor-status').textContent,/saved/i);
assert.equal(savedNode('rug').intro[0].text,text);assert.equal(savedNode('rug').label,'Clear this rug');
assert.equal(savedNode('rug').when,'After Master refuses to help');
assert.equal(savedNode('rug').doneWhen,'When all rug clutter is stored');
assert.equal(savedNode('rug').notes,'Proposed behaviour; programmer must implement it.');
assert.equal(savedNode('rug').gameTaskId,'dyson','Game-step references are editable comparison notes, never bindings.');
assert.deepEqual(savedNode('rug').hints,['A gentle authored nudge','A more helpful clue','The exact proposed action']);
assert.equal(planStore.draft.title,'My household plan');unchangedLive();
ui.closeEditor();ui.openEditor();assertSaveState('saved');
click('story-tab-panels');
const beforePreview=JSON.stringify(progress);click('story-preview');
assert.equal($('story-panel-text').textContent,text);
assert.equal($('story-panel-text').children.length,0,'User writing stays literal text.');
assert.equal(visibleText(panel).includes('After Master refuses to help'),false);
assert.equal(visibleText(panel).includes('When all rug clutter is stored'),false);
assertIdleRendering('Panel preview');
assert.equal(editor.inert,true);click('story-panel-next');
assert.equal(ui.editing,true);assert.equal(editor.inert,false);assert.equal(JSON.stringify(progress),beforePreview);
assertTab('panels');assert.equal(activeElement,$('story-preview'),'Returning from a preview restores its launch control.');
assertSaveState('saved');
click('story-export');assertSaveState('saved');

click('story-panel-add');input('story-edit-title','Second panel');input('story-edit-text','Second panel words');
assertSaveState('unsaved');
assert.equal($('story-panel-picker').options.length,2);click('story-panel-up');
assert.match($('story-beat').options[0].textContent,/\(2\)/,'Sequence counts update as panels are added.');
assert.equal($('story-panel-picker').value,'0');click('story-save');
assert.equal(savedNode('rug').intro[0].text,'Second panel words');
assert.equal(savedNode('rug').intro[1].text,text,'Reordering preserves all panel text.');
assert.match(panelButton(0).textContent,/Second panel/);
assert.equal(panelButton(0).getAttribute('aria-current'),'true');
panelButton(1).click();assert.equal($('story-edit-text').value,text,'A numbered card selects the corresponding panel.');
assert.equal(panelButton(1).getAttribute('aria-current'),'true');
assert.equal(activeElement,panelButton(1),'Rebuilt panel lists retain focus on the selected card.');
assert.match($('story-selected-panel-heading').textContent,/2/);
choose('story-beat','completion');assert.match($('story-beat-help').textContent,/after/i);
const completionBefore = savedNode('rug').completion.map(panel => panel.text);
assert.equal($('story-panel-picker').options.length,1,'The existing rug completion remains a separate sequence.');
input('story-edit-text','A distinct completion panel');click('story-save');
assert.equal(savedNode('rug').completion[0].text,'A distinct completion panel');
choose('story-beat','intro');assert.equal($('story-edit-text').value,'Second panel words');
assert.equal(savedNode('rug').intro[1].text,text,'Switching beats never overwrites the other sequence.');
assert.equal(savedNode('rug').completion.length,completionBefore.length);

click('story-task-add-major');const majorId=selectedId();
assertTab('brief');assert.equal(activeElement,$('story-task-label'));
click('story-tab-panels');
assert.equal($('story-panel-fields').hidden,true);assert.equal($('story-no-panels').hidden,false);
assert.match($('story-panel-summary').textContent,/No .+ panels.*leaving it empty/i);
assert.equal($('story-preview').disabled,true,'A task can intentionally have no introduction panels.');
click('story-tab-notes');
input('story-task-label','New major task');input('story-task-notes','Major notes');click('story-save');
assert.equal(savedNode(majorId).label,'New major task');assert.ok(planStore.draft.tasks.some(task=>task.id===majorId));
click('story-task-add-subtask');const childId=selectedId();
assertTab('brief');assert.equal(activeElement,$('story-task-label'));
click('story-tab-notes');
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

// Delete an authored subtask in place, not just an empty/promoted major. Its
// panels, hints and notes must leave with it, without touching its family.
choose('story-task','living-room');
const parentBeforeDeletion = JSON.stringify(savedNode('living-room'));
click('story-task-add-subtask');const deletedSubtaskId=selectedId();
input('story-task-label','Delete only this subtask');
click('story-tab-notes');input('story-task-notes','Unique deleted subtask notes');
click('story-tab-hints');input('story-hint-1','Unique deleted subtask hint');
click('story-tab-panels');click('story-panel-add');
input('story-edit-title','Unique deleted subtask panel');input('story-edit-text','Unique deleted subtask dialogue');
click('story-save');
assert.equal(savedNode('living-room').subtasks.length,JSON.parse(parentBeforeDeletion).subtasks.length+1);
assert.match($('story-task-remove').getAttribute('aria-label'),/Delete only this subtask/);
click('story-task-remove');click('story-save');
assert.equal(savedNode(deletedSubtaskId),null);
assert.equal(JSON.stringify(savedNode('living-room')),parentBeforeDeletion,
  'Deleting a subtask preserves every sibling and the parent’s own panels, hints and notes.');
assert.ok(savedNode(selectedId()),'Deletion leaves an existing task selected.');
click('story-export');const afterDeletion=$('story-json').value;
assert.equal(findPlanTask(JSON.parse(afterDeletion),deletedSubtaskId),null);
for(const removed of ['Unique deleted subtask notes','Unique deleted subtask hint',
  'Unique deleted subtask panel','Unique deleted subtask dialogue'])assert.equal(afterDeletion.includes(removed),false,
  'Deleted task content must not remain in the exported implementation plan.');
unchangedLive();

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
assertSaveState('saved');
assert.deepEqual(createStoryPlanStore(storage).draft,planStore.draft,'Saved authoring plan survives reload.');
const keyboard={key:'r',target:$('story-edit-text'),stopPropagation(){this.stopped=true;},preventDefault(){this.prevented=true;}};
events.get('keydown')(keyboard);
assert.equal(keyboard.stopped,true);assert.equal(keyboard.prevented,undefined,'Typing R remains authoring input.');
click('story-preview-plan');assert.equal(ui.paused,true);assert.equal(panel.hidden,false);
assert.equal(JSON.stringify(progress),beforePreview,'Whole-plan storyboard preview does not advance the game.');
click('story-panel-skip');assert.equal(ui.editing,true);
assert.equal(activeElement,$('story-preview-plan'),'Closing a whole-plan preview restores its own launch control.');
unchangedLive();
// Drag ordering uses the same authored objects: hierarchy stays explicit,
// selected content survives, exports follow the new sequence and live play waits.
choose('story-task','rug');click('story-tab-panels');choose('story-beat','intro');
input('story-edit-text','Unsaved drag/drop writing preserved');
const dragPlan = exportedPlan(), selectedTextBeforeDrag = $('story-edit-text').value;
const [firstMajor, secondMajor] = dragPlan.tasks;
reorder(taskButton(firstMajor.id), taskButton(secondMajor.id), 'after');
const majorsReordered={...dragPlan,tasks:[secondMajor,firstMajor,...dragPlan.tasks.slice(2)]};
assert.deepEqual(exportedPlan(),majorsReordered,
  'Dragging a major moves its complete subtree while preserving every authored field.');
click('story-save');assert.deepEqual(createStoryPlanStore(storage).draft,majorsReordered,
  'The reordered hierarchy survives a save and independent store reload.');
assert.equal(selectedId(),'rug');assertTab('panels');
assert.equal($('story-edit-text').value,selectedTextBeforeDrag);
reorder(taskButton(firstMajor.id), taskButton(secondMajor.id), 'before');
assertSaveState('unsaved');
assert.equal(activeElement,taskButton(firstMajor.id),'Drop focus follows the moved task.');
assert.deepEqual(exportedPlan(),dragPlan,'A reverse major drag restores the original order exactly.');
const livingBeforeDrag = findPlanTask(dragPlan,'living-room');
const [firstChild, secondChild] = livingBeforeDrag.subtasks;
reorder(taskButton(firstChild.id), taskButton(secondChild.id), 'after');
assert.deepEqual(findPlanTask(exportedPlan(),'living-room').subtasks,
  [secondChild,firstChild,...livingBeforeDrag.subtasks.slice(2)],'Subtasks reorder only within their parent.');
assert.equal(selectedId(),'rug');assert.equal($('story-edit-text').value,selectedTextBeforeDrag);
reorder(taskButton(firstChild.id), taskButton(secondChild.id), 'before');
assert.deepEqual(exportedPlan(),dragPlan);
// A new temporary child supplies a different sibling group for rejection checks.
choose('story-task',majorId);click('story-task-add-subtask');const otherParentChild=selectedId();
const beforeCrossGroup=exportedPlan();
reorder(taskButton(firstChild.id),taskButton(otherParentChild),'before',false);
assert.deepEqual(exportedPlan(),beforeCrossGroup,'Dragging cannot silently reparent a subtask.');
click('story-task-remove');choose('story-task','rug');click('story-tab-panels');choose('story-beat','intro');
assert.deepEqual(exportedPlan(),dragPlan,'Adding/deleting the temporary check leaves the prior plan intact.');
const rugBeforeDrag=findPlanTask(dragPlan,'rug');
reorder(panelButton(1),panelButton(0),'before');
const reorderedRug=findPlanTask(exportedPlan(),'rug');
assert.deepEqual(reorderedRug.intro,[rugBeforeDrag.intro[1],rugBeforeDrag.intro[0]]);
assert.deepEqual(reorderedRug.completion,rugBeforeDrag.completion,'Intro ordering leaves completion panels untouched.');
assert.equal($('story-panel-picker').value,'1','The selected panel retains its identity when another panel moves around it.');
assert.equal($('story-edit-text').value,selectedTextBeforeDrag);assertTab('panels');
reorder(panelButton(0),panelButton(1),'after');
assert.deepEqual(exportedPlan(),dragPlan);
reorder(taskButton(firstChild.id),panelButton(0),'before',false);
assert.deepEqual(exportedPlan(),dragPlan,'Task and panel lists cannot accept one another’s dragged items.');
const external=transfer();external.setData('text/plain','external text');
assert.equal(dragEvent(panelButton(0),'dragover',external).prevented,undefined);
assert.equal(dragEvent(panelButton(0),'drop',external).prevented,undefined);
assert.deepEqual(exportedPlan(),dragPlan,'An external drag cannot reorder or import anything.');
const forged=transfer(),forgedSource=panelButton(0),forgedDestination=panelButton(1);
dragEvent(forgedSource,'dragstart',forged);dragEvent(forgedDestination,'dragover',forged,35);
forged.setData('text/plain','foreign payload');
assert.equal(dragEvent(forgedDestination,'drop',forged,35).prevented,undefined);
assert.equal(forgedSource.dataset.dragging,undefined);assert.equal(forgedDestination.dataset.dropPosition,undefined);
assert.deepEqual(exportedPlan(),dragPlan,'A foreign drop payload cannot reuse an active editor drag.');
const cancelled=transfer(),cancelledSource=panelButton(0),cancelledDestination=panelButton(1);
dragEvent(cancelledSource,'dragstart',cancelled);dragEvent(cancelledDestination,'dragover',cancelled,35);
dragEvent(cancelledDestination,'dragleave',cancelled);
assert.equal(cancelledDestination.dataset.dropPosition,undefined);
dragEvent(cancelledSource,'dragend',cancelled);
assert.equal(cancelledSource.dataset.dragging,undefined,'Cancelled drags clear their visual state.');
const staleSource=panelButton(0),staleTransfer=transfer();dragEvent(staleSource,'dragstart',staleTransfer);
choose('story-beat','completion');
assert.equal(dragEvent(panelButton(0),'drop',staleTransfer).prevented,undefined);
assert.deepEqual(exportedPlan(),dragPlan,'Changing sequence invalidates an in-flight panel drag.');
choose('story-beat','intro');click('story-save');const statusBeforeNoop=$('story-editor-status').textContent;
reorder(panelButton(0),panelButton(1),'before');
assert.equal($('story-editor-status').textContent,statusBeforeNoop,'Dropping into the existing position does not dirty a saved plan.');
assert.deepEqual(exportedPlan(),dragPlan);
assert.equal(JSON.stringify(progress),beforePreview);unchangedLive();

// A green confirmation means a persistent write succeeded, never merely that
// validation passed. Failed writes preserve both the prior save and new copy.
input('story-plan-title','My plan after a storage error');assertSaveState('unsaved');
const beforeFailedSave=JSON.stringify([...memory]), savedPlanBeforeFailure=JSON.stringify(planStore.draft);
const unsavedBeforeFailure=JSON.stringify(exportedPlan());
storageWriteFailure=true;click('story-save-top');assertSaveState('error');
assert.equal($('story-editor-status').dataset.error,'true');
assert.match($('story-editor-status').textContent,/quota|could not be saved/i);
assert.equal(JSON.stringify([...memory]),beforeFailedSave,'Failed save must not overwrite the prior persistent plan.');
assert.equal(JSON.stringify(planStore.draft),savedPlanBeforeFailure);
assert.equal(JSON.stringify(exportedPlan()),unsavedBeforeFailure,'Failed save must retain the current unsaved writing.');
assertSaveState('error');
storageWriteFailure=false;click('story-save-top');assertSaveState('saved');
assert.equal(planStore.draft.title,'My plan after a storage error');
assert.deepEqual(createStoryPlanStore(storage).draft,planStore.draft,'A successful retry really persists the new plan.');
const empty={...planStore.draft,tasks:[]};$('story-json').value=JSON.stringify(empty);click('story-import-text');
assert.equal(planStore.draft.tasks.length,0);click('story-task-add-major');click('story-save');
assert.equal(planStore.draft.tasks.length,1,'An empty plan can be rebuilt using Add major task.');
click('story-task-remove');click('story-save');
assert.equal(planStore.draft.tasks.length,0,'The last leaf task can be deleted without leaving stale selection.');
assert.equal($('story-task-details').hidden,true);assert.equal($('story-empty-plan').hidden,false);
click('story-task-add-major');click('story-save');
assert.equal(planStore.draft.tasks.length,1,'Add major task still works after deleting the last task.');
ui.closeEditor();assert.equal(ui.paused,false);assert.equal(canvas.inert,false);unchangedLive();

// Session-only stores deliberately accept working copy in memory. The UI must
// distinguish this from a browser save that can survive closing the page.
const sessionStore=createStoryPlanStore(null,{legacyContent:store.applied});
const sessionUI=mountStoryUI({document,window:{},store,planStore:sessionStore,
  getProgress:()=>progress,getTaskId:()=>progress.currentTaskId});
sessionUI.openEditor();assertSaveState('unsaved');
input('story-plan-title','Session-only writing');click('story-save');assertSaveState('session-only');
assert.equal(sessionStore.draft.title,'Session-only writing');
assert.match($('story-editor-status').textContent,/session only|session-only/i);
const sessionImport={...sessionStore.draft,title:'Imported for this session'};
$('story-json').value=JSON.stringify(sessionImport);click('story-import-text');assertSaveState('session-only');
assert.equal(sessionStore.draft.title,'Imported for this session');
input('story-plan-title','More session writing');assertSaveState('unsaved');
sessionUI.closeEditor();unchangedLive();

// Real editor callbacks with deterministic browser timers and the production
// file-sync controller. Autosaving must not rebuild the form or move its caret.
const timers = new Map(), windowEvents = new Map(), automaticMemory = new Map();
let automaticStorageFailure = false;
const automaticStorage = { getItem: key => automaticMemory.get(key), setItem: (key, value) => {
  if (automaticStorageFailure) throw new Error('Browser quota'); automaticMemory.set(key, value);
} };
const automaticStore = createStoryPlanStore(automaticStorage);
const fileWrites = [];
let timerSerial = 0, filePlan = null, fileRevision = 'missing', offline = false;
const browserWindow = {
  setTimeout(callback, delay) { assert.equal(delay, 700); const id = ++timerSerial; timers.set(id, callback); return id; },
  clearTimeout: id => timers.delete(id), localStorage: automaticStorage,
  addEventListener: (type, callback) => windowEvents.set(type, callback),
  async fetch(_url, options = {}) {
    if (offline) throw new Error('Offline');
    if (options.method === 'PUT') {
      assert.equal(options.headers['If-Match'], `"${fileRevision}"`);
      filePlan = JSON.parse(options.body); fileWrites.push(filePlan);
      fileRevision = String(fileWrites.length % 10).repeat(64);
    }
    return { ok: true, status: 200, json: async () => ({ file: 'story/plan.json', revision: fileRevision, plan: filePlan }) };
  },
};
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const flushTimers = () => { for (const [id, callback] of [...timers]) { timers.delete(id); callback(); } };
const automaticUI = mountStoryUI({ document, window: browserWindow, store, planStore: automaticStore,
  getProgress: () => progress, getTaskId: () => progress.currentTaskId });
assert.equal(fileWrites.length, 0, 'Closed editor never publishes an old browser plan.');
automaticUI.openEditor(); await settle();
assert.equal(fileWrites.length, 1, 'Opening seeds a missing project file from the browser.');
input('story-plan-notes', 'Automatic writing');input('story-plan-notes', 'Automatic writing, latest');
assert.equal(timers.size, 1, 'Typing coalesces into one delayed save.');
assertSaveState('unsaved');
$('story-plan-notes').focus();$('story-plan-notes').selectionStart=4;$('story-plan-notes').selectionEnd=7;
$('story-editor-body').scrollTop=245;
const outlineBeforeAutosave=$('story-outline').children, focusBeforeAutosave=focusWrites;
flushTimers();await settle();assertSaveState('saved');
assert.equal(automaticStore.draft.notes, 'Automatic writing, latest');
assert.equal(filePlan.notes, 'Automatic writing, latest');
assert.equal($('story-outline').children,outlineBeforeAutosave);
assert.equal(focusWrites,focusBeforeAutosave);
assert.equal(activeElement,$('story-plan-notes'));
assert.equal($('story-plan-notes').selectionStart,4);assert.equal($('story-plan-notes').selectionEnd,7);
assert.equal($('story-editor-body').scrollTop,245);
assert.match($('story-file-status').textContent,/up to date/);
offline=true;input('story-plan-notes','Offline browser backup');flushTimers();await settle();
assert.equal(automaticStore.draft.notes,'Offline browser backup');assertSaveState('saved');
assert.equal($('story-file-retry').hidden,false);
offline=false;click('story-file-retry');await settle();
assert.equal(filePlan.notes,'Offline browser backup');
automaticStorageFailure=true;input('story-plan-notes','Disk copy despite browser quota');flushTimers();await settle();
assertSaveState('error');assert.equal(filePlan.notes,'Disk copy despite browser quota');
automaticStorageFailure=false;click('story-save');await settle();assertSaveState('saved');
const lastValidTitle=filePlan.title;
input('story-plan-title','');flushTimers();await settle();assertSaveState('error');
assert.equal(filePlan.title,lastValidTitle,'An invalid interim edit must preserve the last valid file.');
input('story-plan-title','Valid again');flushTimers();await settle();assertSaveState('saved');
input('story-plan-notes','Immediate close save');automaticUI.closeEditor();await settle();
assert.equal(timers.size,0);assert.equal(filePlan.notes,'Immediate close save');
automaticUI.openEditor();await settle();
input('story-plan-notes','Page exit backup');windowEvents.get('pagehide')();
assert.equal(createStoryPlanStore(automaticStorage).draft.notes,'Page exit backup');
await settle();automaticUI.closeEditor();unchangedLive();
console.log('Story UI PASS: accurate persistent/session-only/error save feedback and dirty/reset/retry, idle editor/preview rendering without DOM or focus churn, accessible task tabs and hierarchy context, numbered intro/completion panel selection and previews, safe drag ordering within task/panel groups, preserved playback/focus/pause, promotion/reparenting/reorder, visible targeted deletion with isolated task content removal, independent save/reload/export/import, empty-plan recovery and keyboard isolation.');

// Old saved writing is displayed with the current character names, without
// migrating or rewriting either the live store or the independent plan.
const aliasStore=createStoryStore(null);
const aliasContent=JSON.parse(JSON.stringify(aliasStore.applied));
aliasContent.tasks[0].label='James and Lorna visit Pa';
const aliasPanel=aliasContent.tasks[0].intro[0];
aliasContent.tasks[0].intro=[
  {...aliasPanel,title:'James',speaker:'Grandma',text:'Master, I’ll help Mistress while you speak to Pa.'},
  {...aliasPanel,id:'girl-dialogue',speaker:'Lucy',text:'James, can you call Mistress?'},
  {...aliasPanel,id:'broichan-narration',speaker:'',text:'James calls Pa.'},
];
aliasStore.apply(aliasContent);
const aliasPlan=createStoryPlanStore(null,{legacyContent:aliasContent});
const aliasDraft=JSON.parse(JSON.stringify(aliasPlan.draft));
aliasDraft.tasks[0].label='James and Lorna visit Pa';
aliasDraft.tasks[0].intro=aliasContent.tasks[0].intro.map(panel=>({...panel}));
aliasPlan.save(aliasDraft);
const originalWriting=JSON.stringify({live:aliasStore.applied,plan:aliasPlan.draft});
const aliasProgress=createStoryProgress();
const aliasUI=mountStoryUI({document,window:{},store:aliasStore,planStore:aliasPlan,
  getProgress:()=>aliasProgress,getTaskId:()=>aliasProgress.currentTaskId});
syncStoryTask(aliasProgress,'rug',aliasStore.applied);aliasUI.render();
assert.equal($('story-panel-title').textContent,'Master');
assert.equal($('story-panel-speaker').textContent,'Grandma');
assert.equal($('story-panel-text').textContent,'James, I’ll help Lorna while you speak to Grandmaster Pa.');
assert.ok($('story-panel-context').textContent.includes('Master and Mistress visit Grandmaster Pa'));
advanceStoryPanel(aliasProgress);aliasUI.render();
assert.equal($('story-panel-speaker').textContent,'Lucy');
assert.equal($('story-panel-text').textContent,'Dad, can you call Mum?');
advanceStoryPanel(aliasProgress);aliasUI.render();
assert.equal($('story-panel-text').textContent,'Master calls Grandmaster Pa.');
assert.equal(JSON.stringify({live:aliasStore.applied,plan:aliasPlan.draft}),originalWriting);
skipStoryPanels(aliasProgress);aliasUI.render();aliasUI.openEditor();
assert.equal($('story-edit-text').value,'Master, I’ll help Mistress while you speak to Pa.','Editor retains the actual saved writing.');
click('story-preview');
assert.equal($('story-panel-text').textContent,'James, I’ll help Lorna while you speak to Grandmaster Pa.');
click('story-panel-next');
assert.equal($('story-panel-text').textContent,'Dad, can you call Mum?');
click('story-panel-next');
assert.equal($('story-panel-text').textContent,'Master calls Grandmaster Pa.');
assert.equal(JSON.stringify({live:aliasStore.applied,plan:aliasPlan.draft}),originalWriting);
aliasUI.closeEditor();
console.log('Story name aliases PASS: panels, speaker, context and preview update while raw live/plan writing stays byte-for-byte unchanged.');
