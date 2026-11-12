import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountStoryUI } from '../src/story-ui.js';
import { createStoryStore } from '../src/story-content.js';
import { createStoryProgress, syncStoryTask, advanceStoryPanel, skipStoryPanels } from '../src/story-progress.js';

// Replace only DOM primitives. Exercise the real editor callbacks and content
// store, including separate draft/apply state and literal user-authored text.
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
  append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  addEventListener(key, callback) { this.listeners[key] = callback; }
  focus() { activeElement = this; }
  closest(selector) { return selector === '[hidden]' ? this.hidden ? this : this.parentElement?.closest(selector) : null; }
  matches(selector) { return selector.split(',').includes(this.tagName.toLowerCase()); }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  getClientRects() { return this.closest('[hidden]') ? [] : [{}]; }
  querySelectorAll() { return this.children.flatMap(child => [child, ...child.querySelectorAll()]); }
  click() { this.listeners.click?.({ target: this }); }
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
const store = createStoryStore({ getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) });
const progress = createStoryProgress();
let pauses = 0, resumes = 0;
const ui = mountStoryUI({ document, window: {}, store, getProgress: () => progress,
  getTaskId: () => progress.currentTaskId, onPause: () => pauses++, onResume: () => resumes++,
  onAdvance: direction => advanceStoryPanel(progress, store.applied, direction), onSkip: () => skipStoryPanels(progress) });
ui.render();
assert.equal(ui.paused, false);
canvas.focus();
syncStoryTask(progress, 'rug', store.applied); ui.render();
assert.equal(ui.paused, true); assert.equal(canvas.inert, true); assert.equal(pauses, 1);
assert.equal(activeElement.id, 'story-panel-next');
nodes.get('story-panel-next').click();
assert.equal(ui.paused, false); assert.equal(resumes, 1); assert.equal(canvas.inert, false);
assert.equal(activeElement, canvas, 'Closing playback returns focus to the game.');

ui.openEditor();
assert.equal(ui.editing, true); assert.equal(ui.paused, true);
const text = nodes.get('story-edit-text');
text.value = '<img src=x onerror="alert(1)">James says hello'; text.listeners.input({ target: text });
nodes.get('story-save').click();
assert.equal(store.draft.tasks[0].intro[0].text, text.value);
assert.notEqual(store.applied.tasks[0].intro[0].text, text.value, 'Save draft does not change live story.');
const before = JSON.stringify(progress);
nodes.get('story-preview').click();
assert.equal(nodes.get('story-panel-text').textContent, text.value);
assert.equal(nodes.get('story-panel-text').children.length, 0, 'User copy is rendered as text, never HTML.');
assert.equal(editor.inert, true, 'Preview traps interaction above the editor.');
nodes.get('story-panel-next').click();
assert.equal(ui.editing, true); assert.equal(ui.paused, true); assert.equal(editor.inert, false);
assert.equal(JSON.stringify(progress), before, 'Preview earns no story or gameplay progress.');
nodes.get('story-apply').click();
assert.equal(store.applied.tasks[0].intro[0].text, text.value);

nodes.get('story-panel-add').click();
assert.equal(nodes.get('story-panel-picker').options.length, 2);
nodes.get('story-panel-up').click(); assert.equal(nodes.get('story-panel-picker').value, '0');
nodes.get('story-export').click();
assert.equal(JSON.parse(nodes.get('story-json').value).tasks[0].intro.length, 2);
const applied = JSON.stringify(store.applied);
nodes.get('story-json').value = '{bad'; nodes.get('story-import-text').click();
assert.equal(nodes.get('story-editor-status').dataset.error, 'true');
assert.equal(JSON.stringify(store.applied), applied, 'Invalid import leaves applied content untouched.');
const keyboard = { key: 'r', target: text, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
events.get('keydown')(keyboard);
assert.equal(keyboard.stopped, true); assert.equal(keyboard.prevented, undefined, 'Typing R in the editor stays text input.');
ui.closeEditor();
assert.equal(ui.paused, false); assert.equal(canvas.inert, false);
console.log('Story UI PASS: pause/focus/inert restoration, draft/apply separation, literal text, isolated preview, panel reorder/export, invalid import and keyboard isolation.');
