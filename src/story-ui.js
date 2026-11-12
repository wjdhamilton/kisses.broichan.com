import { STORY_ARTWORK, MAX_STORY_BYTES, validateStoryContent } from './story-content.js?v=1';
import { currentStoryPanel } from './story-progress.js?v=1';

// This UI edits copy only. Mission triggers and completion remain in the game.
export function mountStoryUI({ document, window, store, getProgress, getTaskId,
  onPause = () => {}, onResume = () => {}, onAdvance = () => {}, onSkip = () => {},
  onReplay = () => {}, onApply = () => {} }) {
  const $ = id => document.querySelector(`#${id}`);
  const panelDialog = $('story-panel'), editorDialog = $('story-editor');
  const clone = value => JSON.parse(JSON.stringify(value));
  let working = store.draft, taskId = working.tasks[0].id, beat = 'intro', selected = 0;
  let editorOpen = false, preview = null, paused = false, focusBefore = null, topDialog = null;
  let edited = false, serial = 0, artworkKey = null, replayChoicesKey = null;
  const inertBefore = new Map();
  const task = () => working.tasks.find(candidate => candidate.id === taskId);
  const panels = () => task()[beat];
  const current = () => panels()[selected];
  const status = (message, error = false) => {
    $('story-editor-status').textContent = message;
    $('story-editor-status').dataset.error = String(error);
  };
  const changed = () => { edited = true; status('Unsaved changes · Save draft to keep them, or Apply to use them in the game.'); };
  const option = (value, label) => {
    const node = document.createElement('option'); node.value = value; node.textContent = label; return node;
  };

  function drawArtwork(kind) {
    if (artworkKey === kind) return;
    artworkKey = kind;
    const art = $('story-panel-art'); art.replaceChildren(); art.dataset.scene = kind;
    const label = STORY_ARTWORK.find(candidate => candidate.id === kind)?.label ?? 'House';
    art.setAttribute('aria-label', `${label} · placeholder illustration`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 640 240'); svg.setAttribute('aria-hidden', 'true');
    const shape = (name, attributes) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      svg.append(node); return node;
    };
    shape('rect', { x: 70, y: 24, width: 500, height: 188, rx: 3, fill: '#9aa3aa', stroke: '#e5e8e8', 'stroke-width': 5 });
    shape('path', { d: 'M70 142H570 M256 24V142 M420 24V212', stroke: '#e5e8e8', 'stroke-width': 5, fill: 'none' });
    const colors = ['#c39c62', '#9db3bd', '#ab9582', '#b3bd96'];
    [[105, 55, 108, 43], [292, 58, 92, 49], [459, 64, 76, 90]].forEach(([x, y, width, height], i) =>
      shape('rect', { x, y, width, height, rx: 2, fill: colors[i], stroke: '#5a6974', 'stroke-width': 3 }));
    if (kind === 'lego') {
      for (let i = 0; i < 6; i++) shape('rect', { x: 118 + i * 43, y: 166 + (i % 2) * 12,
        width: 24, height: 16, fill: colors[i % colors.length], stroke: '#455560', 'stroke-width': 2 });
    } else if (kind === 'dyson' || kind === 'hoover') {
      shape('path', { d: 'M466 180L510 136M450 184H483', stroke: '#716980', 'stroke-width': 10, 'stroke-linecap': 'round', fill: 'none' });
      shape('rect', { x: 495, y: 122, width: 29, height: 20, fill: '#c3c7c9', stroke: '#455560', 'stroke-width': 3 });
    } else if (kind === 'family') {
      for (const x of [302, 350]) { shape('circle', { cx: x, cy: 163, r: 12, fill: '#d8bfa4' });
        shape('rect', { x: x - 13, y: 177, width: 26, height: 24, rx: 8, fill: x === 302 ? '#728e91' : '#a393af' }); }
    }
    shape('ellipse', { cx: 206, cy: 174, rx: 26, ry: 13, fill: '#b57e43', stroke: '#704d30', 'stroke-width': 3 });
    shape('circle', { cx: 233, cy: 171, r: 12, fill: '#c59050', stroke: '#704d30', 'stroke-width': 3 });
    shape('path', { d: 'M181 171Q161 152 166 143', stroke: '#b57e43', 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' });
    art.append(svg);
    const caption = document.createElement('span'); caption.textContent = `${label} · placeholder artwork`; art.append(caption);
  }

  function setModal(next) {
    if (next === topDialog) return;
    if (!topDialog && next) {
      focusBefore = document.activeElement;
      for (const sibling of next.parentElement.children) {
        if (sibling === editorDialog || sibling === panelDialog) continue;
        inertBefore.set(sibling, sibling.inert); sibling.inert = true;
      }
    }
    topDialog = next;
    if (next) {
      const focus = next === panelDialog ? $('story-panel-next') : $('story-editor-close');
      focus.focus({ preventScroll: true });
    } else {
      for (const [node, previous] of inertBefore) node.inert = previous;
      inertBefore.clear();
      if (focusBefore?.isConnected && !focusBefore.closest('[hidden]')) focusBefore.focus({ preventScroll: true });
      else $('game-canvas')?.focus({ preventScroll: true });
      focusBefore = null;
    }
  }

  function render() {
    const gameplayPanel = currentStoryPanel(getProgress(), store.applied);
    const shown = preview ? { ...preview.panels[preview.index], index: preview.index,
      count: preview.panels.length, taskId: preview.taskId, beat: preview.beat } : editorOpen ? null : gameplayPanel;
    editorDialog.hidden = !editorOpen;
    editorDialog.setAttribute('aria-hidden', String(Boolean(preview)));
    editorDialog.inert = Boolean(preview);
    panelDialog.hidden = !shown;
    if (shown) {
      const appliedTask = (preview ? working : store.applied).tasks.find(candidate => candidate.id === shown.taskId);
      $('story-panel-context').textContent = `${preview ? 'DRAFT PREVIEW · ' : ''}${appliedTask?.label ?? 'Story'} · ${shown.beat === 'completion' ? 'Complete' : 'Next task'}`;
      $('story-panel-count').textContent = `${shown.index + 1} / ${shown.count}`;
      $('story-panel-title').textContent = shown.title || appliedTask?.label || 'Story';
      $('story-panel-speaker').textContent = shown.speaker;
      $('story-panel-speaker').hidden = !shown.speaker;
      $('story-panel-text').textContent = shown.text;
      $('story-panel-back').disabled = shown.index === 0;
      $('story-panel-next').textContent = shown.index + 1 < shown.count ? 'Next' : preview ? 'Back to editor' : 'Continue';
      $('story-panel-skip').textContent = preview ? 'Close preview' : 'Skip story';
      panelDialog.dataset.task = shown.taskId; panelDialog.dataset.beat = shown.beat;
      panelDialog.dataset.preview = String(Boolean(preview));
      drawArtwork(shown.artwork);
    }
    const nextPaused = editorOpen || Boolean(shown);
    if (nextPaused !== paused) { paused = nextPaused; if (paused) onPause(); else onResume(); }
    setModal(shown ? panelDialog : editorOpen ? editorDialog : null);
    const seen = getProgress().seen;
    const available = store.applied.tasks.filter(candidate => seen.includes(`${candidate.id}:intro`)
      || candidate.id === getTaskId());
    const choicesKey = available.map(candidate => candidate.id).join('|');
    if (choicesKey !== replayChoicesKey) {
      const selectedId = $('story-replay-task').value;
      $('story-replay-task').replaceChildren(...available.map(candidate => option(candidate.id, candidate.label)));
      $('story-replay-task').value = available.some(candidate => candidate.id === selectedId) ? selectedId : getTaskId() ?? available[0]?.id ?? '';
      replayChoicesKey = choicesKey;
    }
    $('story-replay').disabled = !available.length;
    $('story-replay-task').disabled = !available.length;
  }

  function renderFields() {
    const chosen = current();
    $('story-task').value = taskId; $('story-beat').value = beat;
    $('story-objective').value = task().objective;
    for (let i = 0; i < 3; i++) $(`story-hint-${i + 1}`).value = task().hints[i];
    $('story-panel-picker').replaceChildren(...panels().map((panel, i) => option(String(i), `${i + 1} · ${panel.title || 'Untitled panel'}`)));
    $('story-panel-picker').value = String(selected);
    $('story-panel-picker').disabled = !chosen;
    $('story-panel-fields').hidden = !chosen; $('story-no-panels').hidden = Boolean(chosen);
    for (const [id, key] of [['story-edit-title', 'title'], ['story-edit-speaker', 'speaker'], ['story-edit-text', 'text'], ['story-edit-artwork', 'artwork']]) $(id).value = chosen?.[key] ?? '';
    $('story-panel-add').disabled = panels().length >= 8;
    $('story-panel-remove').disabled = !chosen;
    $('story-panel-up').disabled = !chosen || selected === 0;
    $('story-panel-down').disabled = !chosen || selected >= panels().length - 1;
    $('story-preview').disabled = !panels().length;
  }

  function openEditor() {
    if (editorOpen) return;
    const currentTask = getTaskId();
    if (working.tasks.some(candidate => candidate.id === currentTask)) taskId = currentTask;
    selected = 0; editorOpen = true;
    status(edited ? 'Unsaved changes from this visit are still here.' : store.error ||
      'Draft loaded. Save keeps your draft; Apply makes it the story used in play.');
    renderFields(); render();
  }
  function closeEditor() { preview = null; editorOpen = false; render(); }
  function advance(direction = 1) {
    if (preview) {
      const next = preview.index + direction;
      if (next >= preview.panels.length) preview = null;
      else preview.index = Math.max(0, next);
    } else onAdvance(direction);
    render();
  }
  function skip() { if (preview) preview = null; else onSkip(); render(); }
  function applyImport(json) {
    const result = store.importDraft(json);
    if (!result.ok) { status(result.error, true); return; }
    working = store.draft; edited = false; selected = 0; renderFields();
    status(`Imported and saved to draft. Apply when you want to use this story in play.${store.error ? ` ${store.error}` : ''}`);
  }

  $('story-task').replaceChildren(...working.tasks.map(entry => option(entry.id, entry.label)));
  $('story-edit-artwork').replaceChildren(...STORY_ARTWORK.map(art => option(art.id, art.label)));
  $('story-editor-open').addEventListener('click', openEditor);
  $('story-editor-close').addEventListener('click', closeEditor);
  $('story-replay').addEventListener('click', () => { onReplay($('story-replay-task').value || getTaskId()); render(); });
  $('story-panel-next').addEventListener('click', () => advance());
  $('story-panel-back').addEventListener('click', () => advance(-1));
  $('story-panel-skip').addEventListener('click', skip);
  $('story-task').addEventListener('change', event => { taskId = event.target.value; selected = 0; renderFields(); });
  $('story-beat').addEventListener('change', event => { beat = event.target.value; selected = 0; renderFields(); });
  $('story-panel-picker').addEventListener('change', event => { selected = Number(event.target.value); renderFields(); });
  $('story-objective').addEventListener('input', event => { task().objective = event.target.value; changed(); });
  for (let i = 0; i < 3; i++) $(`story-hint-${i + 1}`).addEventListener('input', event => { task().hints[i] = event.target.value; changed(); });
  for (const [id, key] of [['story-edit-title', 'title'], ['story-edit-speaker', 'speaker'], ['story-edit-text', 'text'], ['story-edit-artwork', 'artwork']]) $(id).addEventListener(key === 'artwork' ? 'change' : 'input', event => {
    if (!current()) return; current()[key] = event.target.value; changed();
    if (key === 'title') $('story-panel-picker').options[selected].textContent = `${selected + 1} · ${event.target.value || 'Untitled panel'}`;
  });
  $('story-panel-add').addEventListener('click', () => {
    if (panels().length >= 8) return;
    const ids = new Set([...task().intro, ...task().completion].map(panel => panel.id));
    let id; do { id = `${beat}-${++serial}`; } while (ids.has(id));
    panels().push({ id, title: 'New panel', speaker: '', text: '', artwork: 'house' });
    selected = panels().length - 1; changed(); renderFields(); $('story-edit-text').focus();
  });
  $('story-panel-remove').addEventListener('click', () => {
    if (!current()) return; panels().splice(selected, 1); selected = Math.max(0, selected - 1); changed(); renderFields();
  });
  for (const [id, direction] of [['story-panel-up', -1], ['story-panel-down', 1]]) $(id).addEventListener('click', () => {
    const next = selected + direction; if (next < 0 || next >= panels().length) return;
    [panels()[selected], panels()[next]] = [panels()[next], panels()[selected]];
    selected = next; changed(); renderFields();
  });
  $('story-save').addEventListener('click', () => {
    const result = store.saveDraft(working);
    if (!result.ok) { status(result.error, true); return; }
    edited = false; status(`Draft saved.${store.error ? ` ${store.error}` : ' Apply to use it during play.'}`);
  });
  $('story-apply').addEventListener('click', () => {
    const result = store.apply(working);
    if (!result.ok) { status(result.error, true); return; }
    edited = false; onApply(); status(`Story applied. The current run and task order are unchanged.${store.error ? ` ${store.error}` : ''}`); render();
  });
  $('story-preview').addEventListener('click', () => {
    try { validateStoryContent(working); } catch (error) { status(error.message, true); return; }
    if (!panels().length) return;
    preview = { taskId, beat, panels: clone(panels()), index: 0 }; render();
  });
  $('story-export').addEventListener('click', () => {
    try {
      const json = JSON.stringify(validateStoryContent(working), null, 2);
      $('story-json').value = json; $('story-json-tools').open = true;
      if (window.Blob && window.URL?.createObjectURL) {
        const url = window.URL.createObjectURL(new window.Blob([json], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'kisses-story.json';
        document.body.append(link); link.click(); link.remove(); window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      }
      status('Exported the current editor draft. You can also copy its JSON below.');
    } catch (error) { status(error.message, true); }
  });
  $('story-import').addEventListener('click', () => $('story-import-file').click());
  $('story-import-file').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      if (file.size > MAX_STORY_BYTES) throw new Error('Choose a story JSON file smaller than 2 MB.');
      applyImport(await file.text());
    } catch (error) { status(error.message, true); }
    event.target.value = '';
  });
  $('story-import-text').addEventListener('click', () => applyImport($('story-json').value));

  document.addEventListener('keydown', event => {
    if (!topDialog) return;
    event.stopPropagation();
    if (event.key === 'Tab') {
      const focusable = [...topDialog.querySelectorAll('button,input,textarea,select,summary,[tabindex]')]
        .filter(node => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length > 0);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !topDialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !topDialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); if (preview) skip(); else if (editorOpen) closeEditor(); else skip(); return; }
    if (event.target?.matches('input,textarea,select') || event.altKey || event.ctrlKey || event.metaKey) return;
    // Preserve native activation of the focused Previous/Skip/Next button.
    if (event.key === 'Enter' && event.target?.tagName === 'BUTTON') return;
    if (topDialog === panelDialog && !event.repeat && ['Enter', 'ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault(); advance(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (![' ', 'Enter'].includes(event.key) || event.target?.tagName !== 'BUTTON') event.preventDefault();
  }, true);
  document.addEventListener('keyup', event => { if (topDialog) event.stopPropagation(); }, true);

  return { openEditor, closeEditor, render, get paused() { return paused; }, get editing() { return editorOpen; } };
}
