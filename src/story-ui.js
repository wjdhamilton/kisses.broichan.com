import { STORY_ARTWORK } from './story-content.js?v=11-stilton-art';
import { characterNames } from './character-names.js?v=3-stilton-followups';
import { currentStoryPanel } from './story-progress.js?v=4-story-delay';
import { createStoryPlanStore, validateStoryPlan, listPlanTasks, findPlanTask,
  DEFAULT_STORY_PLAN, GAME_TASK_REFERENCES, MAX_STORY_PLAN_BYTES, exportStoryPlanBrief } from './story-plan.js?v=6-stilton-art';
import { createStoryPlanFileSync, STORY_AUTOSAVE_MS } from './story-plan-file-sync.js?v=4-stilton-art';

// The editor authors a design brief. Its plan store is separate from playable
// story content, and it never writes game rules, live text or mission state.
export function mountStoryUI({ document, window, store, planStore, getProgress, getTaskId, getContent = () => store.applied,
  onPause = () => {}, onResume = () => {}, onAdvance = () => {}, onSkip = () => {}, onReplay = () => {},
  onBumtache = () => false }) {
  const $ = id => document.querySelector(`#${id}`);
  const panelDialog = $('story-panel'), editorDialog = $('story-editor');
  const clone = value => JSON.parse(JSON.stringify(value));
  planStore ??= createStoryPlanStore(null, { legacyContent: store.draft });
  let working = planStore.draft, taskId = working.tasks[0]?.id ?? '', beat = 'intro', selected = 0;
  let editorOpen = false, preview = null, paused = false, focusBefore = null, topDialog = null;
  let edited = false, openedBefore = false, serial = 0, artworkKey = null, replayChoicesKey = null;
  let saveState = planStore.hasSavedPlan ? 'saved' : 'unsaved';
  const sections = ['brief', 'panels', 'hints', 'notes'];
  let activeSection = 'brief', previewFocusBefore = null;
  const outlineButtons = new Map(), panelButtons = [];
  let drag = null, dragSerial = 0;
  const inertBefore = new Map();
  const task = () => findPlanTask(working, taskId);
  const entries = () => listPlanTasks(working);
  const entry = () => entries().find(candidate => candidate.node.id === taskId);
  const siblings = () => entry()?.parentId ? findPlanTask(working, entry().parentId).subtasks : working.tasks;
  const panels = () => task()?.[beat] ?? [];
  const current = () => panels()[selected];
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const setProperty = (node, key, value) => { if (node[key] !== value) node[key] = value; };
  const setAttribute = (node, key, value) => { if (node.getAttribute(key) !== value) node.setAttribute(key, value); };
  const status = (message, error = false) => {
    setText($('story-editor-status'), message); $('story-editor-status').dataset.error = String(error);
  };
  let autosaveTimer;
  const automatic = typeof window.setTimeout === 'function';
  const fileSync = typeof window.fetch === 'function' ? createStoryPlanFileSync({
    fetch: window.fetch.bind(window),
    onState({ phase, hasProject }) {
      const messages = {
        loading: 'Checking project file…', pending: 'Changes will save automatically.',
        saving: 'Saving project file…', synced: 'Project file up to date · story/plan.json',
        unavailable: 'Project file unavailable. Browser saving continues; retry with the local game server running.',
        conflict: hasProject ? 'The project file and this browser have different plans. Choose which version to keep.'
          : 'The project file was removed. Keep this browser’s plan to recreate it.',
      };
      setText($('story-file-status'), messages[phase]);
      setProperty($('story-file-status').dataset, 'state', phase);
      setProperty($('story-file-retry'), 'hidden', phase !== 'unavailable');
      setProperty($('story-file-browser'), 'hidden', phase !== 'conflict');
      setProperty($('story-file-project'), 'hidden', phase !== 'conflict' || !hasProject);
    },
    onLoad(plan) {
      working = plan; edited = false; selected = 0;
      const result = planStore.save(working);
      showSaveState(!result.ok ? 'error' : result.error ? 'session-only' : 'saved');
      if (!findPlanTask(working, taskId)) taskId = working.tasks[0]?.id ?? '';
      renderFields(); status(result.error || 'Loaded the project plan. Changes save automatically; the current game is unchanged.', !result.ok);
    },
  }) : null;
  function saveWorking() {
    if (autosaveTimer !== undefined) window.clearTimeout(autosaveTimer);
    autosaveTimer = undefined;
    // A storage quota failure must not prevent a valid plan reaching the file.
    try { validateStoryPlan(working); } catch (error) { showSaveState('error'); status(error.message, true); return false; }
    const result = planStore.save(working);
    if (!result.ok) { showSaveState('error'); status(result.error, true); }
    else {
      edited = false; showSaveState(result.error ? 'session-only' : 'saved');
      status(result.error || '✓ Plan saved in this browser. Changes also sync to the project file; the current game is unchanged.');
    }
    fileSync?.save(working);
    return true;
  }
  function showSaveState(next = saveState) {
    saveState = next;
    const label = { unsaved: 'Save plan', saved: '✓ Saved', 'session-only': 'Session only', error: 'Retry save' }[next];
    const description = { unsaved: 'Save plan', saved: 'Plan saved in this browser',
      'session-only': 'Plan kept for this session only; export a backup', error: 'Save failed; retry saving the plan' }[next];
    for (const id of ['story-save', 'story-save-top']) {
      const button = $(id);
      setText(button, label); setProperty(button.dataset, 'saveState', next);
      setAttribute(button, 'aria-label', description);
    }
  }
  const changed = () => {
    edited = true; showSaveState('unsaved');
    status(automatic ? 'Changes save automatically after a short pause.' : 'Unsaved plan changes. Save or export the plan; the current game is unchanged.');
    fileSync?.dirty();
    if (automatic) {
      if (autosaveTimer !== undefined) window.clearTimeout(autosaveTimer);
      autosaveTimer = window.setTimeout(saveWorking, STORY_AUTOSAVE_MS);
    }
  };
  const option = (value, label) => {
    const node = document.createElement('option'); node.value = value; node.textContent = label; return node;
  };
  const uniqueId = prefix => {
    const ids = new Set(entries().map(candidate => candidate.node.id));
    let id; do { id = `${prefix}-${++serial}`; } while (ids.has(id)); return id;
  };
  const newTask = (id, label) => ({ id, label, objective: '', when: '', doneWhen: '', notes: '', gameTaskId: '',
    hints: ['', '', ''], intro: [], completion: [] });

  function selectSection(name, focus = false) {
    activeSection = name;
    for (const section of sections) {
      const selected = section === name, tab = $(`story-tab-${section}`);
      tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
      $(`story-section-${section}`).hidden = !selected;
    }
    if (focus) $(`story-tab-${name}`).focus();
  }

  function clearDropIndicators() {
    for (const button of [...outlineButtons.values(), ...panelButtons]) delete button.dataset.dropPosition;
  }
  function clearDrag() {
    if (drag) delete drag.button.dataset.dragging;
    drag = null; clearDropIndicators();
  }
  function dragGroup(target) {
    if (!drag || !editorOpen || preview || drag.kind !== target.kind || drag.id === target.id) return null;
    if (target.kind === 'task') {
      const source = entries().find(candidate => candidate.node.id === drag.id);
      const destination = entries().find(candidate => candidate.node.id === target.id);
      if (!source || !destination || (source.parentId ?? '') !== drag.parentId
        || (destination.parentId ?? '') !== drag.parentId) return null;
      return source.parentId ? findPlanTask(working, source.parentId)?.subtasks : working.tasks;
    }
    if (taskId !== drag.taskId || beat !== drag.beat || target.taskId !== drag.taskId || target.beat !== drag.beat) return null;
    return panels().some(panel => panel.id === drag.id) && panels().some(panel => panel.id === target.id) ? panels() : null;
  }
  function makeReorderable(button, target) {
    button.draggable = true;
    button.dataset.reorderKind = target.kind; button.dataset.reorderId = target.id;
    button.addEventListener('dragstart', event => {
      clearDrag();
      if (!editorOpen || preview || !event.dataTransfer) { event.preventDefault(); return; }
      const source = target.kind === 'task' ? entries().find(candidate => candidate.node.id === target.id) : null;
      if (target.kind === 'task' && !source) { event.preventDefault(); return; }
      const payload = `kisses-story-order:${++dragSerial}`;
      drag = { ...target, parentId: source?.parentId ?? '', button, payload };
      button.dataset.dragging = 'true';
      event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', payload);
    });
    button.addEventListener('dragover', event => {
      clearDropIndicators();
      if (!dragGroup(target) || !event.dataTransfer) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'move';
      const bounds = button.getBoundingClientRect();
      button.dataset.dropPosition = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    });
    button.addEventListener('dragleave', () => { delete button.dataset.dropPosition; });
    button.addEventListener('dragend', clearDrag);
    button.addEventListener('drop', event => {
      const list = dragGroup(target), sourceId = drag?.id;
      if (!list || event.dataTransfer?.getData('text/plain') !== drag.payload) { clearDrag(); return; }
      event.preventDefault();
      const sourceIndex = list.findIndex(node => node.id === sourceId), targetIndex = list.findIndex(node => node.id === target.id);
      const bounds = button.getBoundingClientRect(), after = event.clientY >= bounds.top + bounds.height / 2;
      const insertion = targetIndex + Number(after) - Number(sourceIndex < targetIndex + Number(after));
      const selectedPanelId = current()?.id;
      clearDrag();
      if (sourceIndex === insertion) return;
      const [moved] = list.splice(sourceIndex, 1); list.splice(insertion, 0, moved);
      if (target.kind === 'panel') selected = list.findIndex(panel => panel.id === selectedPanelId);
      changed(); renderFields();
      const focus = target.kind === 'task' ? outlineButtons.get(sourceId) : panelButtons[list.findIndex(panel => panel.id === sourceId)];
      focus?.focus({ preventScroll: true });
    });
  }

  function drawArtwork(kind) {
    if (artworkKey === kind) return;
    artworkKey = kind;
    const art = $('story-panel-art'); art.replaceChildren(); art.dataset.scene = kind;
    if (kind === 'stilton') {
      const illustration = document.createElement('img');
      illustration.src = new URL('../assets/stilton-hamper.webp', import.meta.url).href;
      illustration.alt = '';
      art.setAttribute('aria-label', 'Shortbread, chutney, a clementine and Stilton nestled in Grandpa’s wicker hamper.');
      art.append(illustration);
      return;
    }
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
    const previous = topDialog;
    if (!topDialog && next) {
      focusBefore = document.activeElement;
      for (const sibling of next.parentElement.children) {
        if (sibling === editorDialog || sibling === panelDialog) continue;
        inertBefore.set(sibling, sibling.inert); sibling.inert = true;
      }
    }
    topDialog = next;
    if (next) {
      const returning = next === editorDialog && previous === panelDialog ? previewFocusBefore : null;
      const focus = next === panelDialog ? $('story-panel-next')
        : returning?.isConnected && !returning.closest('[hidden]') ? returning : $('story-editor-close');
      focus.focus({ preventScroll: true });
      if (next === editorDialog) previewFocusBefore = null;
    } else {
      for (const [node, previous] of inertBefore) node.inert = previous;
      inertBefore.clear();
      if (focusBefore?.isConnected && !focusBefore.closest('[hidden]')) focusBefore.focus({ preventScroll: true });
      else $('game-canvas')?.focus({ preventScroll: true });
      focusBefore = null;
    }
  }

  function render() {
    const content = getContent();
    const gameplayPanel = currentStoryPanel(getProgress(), content);
    const shown = preview ? { ...preview.panels[preview.index], index: preview.index,
      count: preview.panels.length } : editorOpen ? null : gameplayPanel;
    setProperty(editorDialog, 'hidden', !editorOpen);
    setAttribute(editorDialog, 'aria-hidden', String(Boolean(preview)));
    setProperty(editorDialog, 'inert', Boolean(preview));
    setProperty(panelDialog, 'hidden', !shown);
    if (shown) {
      const shownTask = preview ? findPlanTask(working, shown.taskId)
        : content.tasks.find(candidate => candidate.id === shown.taskId);
      const label = characterNames(shown.sourceLabel ?? shownTask?.label ?? 'Story');
      setText($('story-panel-context'), `${preview ? 'PLAN PREVIEW · ' : ''}${label} · ${shown.beat === 'completion' ? 'Complete' : 'Introduction'}`);
      setText($('story-panel-count'), `${shown.index + 1} / ${shown.count}`);
      setText($('story-panel-title'), characterNames(shown.title || shownTask?.label || 'Story'));
      setText($('story-panel-speaker'), characterNames(shown.speaker)); setProperty($('story-panel-speaker'), 'hidden', !shown.speaker);
      setText($('story-panel-text'), characterNames(shown.text, { speaker: shown.speaker }));
      setProperty($('story-panel-back'), 'disabled', shown.index === 0);
      setText($('story-panel-next'), shown.index + 1 < shown.count ? 'Next' : preview ? 'Back to editor' : 'Continue');
      setText($('story-panel-skip'), preview ? 'Close preview' : 'Skip story');
      setProperty(panelDialog.dataset, 'task', shown.taskId); setProperty(panelDialog.dataset, 'beat', shown.beat);
      setProperty(panelDialog.dataset, 'preview', String(Boolean(preview))); drawArtwork(shown.artwork);
    }
    const nextPaused = editorOpen || Boolean(shown);
    if (nextPaused !== paused) { paused = nextPaused; if (paused) onPause(); else onResume(); }
    setModal(shown ? panelDialog : editorOpen ? editorDialog : null);
    const seen = getProgress().seen;
    const currentTaskId = getTaskId();
    const available = content.tasks.filter(candidate =>
      (seen.includes(`${candidate.id}:intro`) || candidate.id === currentTaskId)
      && (candidate.intro.length || candidate.completion.length && seen.includes(`${candidate.id}:completion`)));
    const choicesKey = available.map(candidate => candidate.id).join('|');
    if (choicesKey !== replayChoicesKey) {
      const selectedId = $('story-replay-task').value;
      $('story-replay-task').replaceChildren(...available.map(candidate => option(candidate.id, characterNames(candidate.label))));
      $('story-replay-task').value = available.find(candidate => candidate.id === selectedId)?.id
        ?? available.find(candidate => candidate.id === currentTaskId)?.id ?? available[0]?.id ?? '';
      replayChoicesKey = choicesKey;
    }
    setProperty($('story-replay'), 'disabled', !available.length);
    setProperty($('story-replay-task'), 'disabled', !available.length);
  }

  function selectTask(id, focusOutline = false) {
    taskId = id; selected = 0; renderFields();
    if (focusOutline) outlineButtons.get(id)?.focus({ preventScroll: true });
  }
  function renderOutline() {
    const flattened = entries();
    $('story-task').replaceChildren(...flattened.map(({ node, parentId }) => option(node.id,
      `${parentId ? '↳ ' : ''}${node.label || 'Untitled task'}`)));
    $('story-task').value = taskId; $('story-task').disabled = !flattened.length;
    const outline = $('story-outline'); outline.replaceChildren(); outlineButtons.clear();
    for (const [majorIndex, major] of working.tasks.entries()) {
      const item = document.createElement('li');
      const addButton = (node, label, parent) => {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
        button.setAttribute('aria-current', String(node.id === taskId));
        button.addEventListener('click', () => selectTask(node.id, true)); parent.append(button);
        outlineButtons.set(node.id, button);
        makeReorderable(button, { kind: 'task', id: node.id });
      };
      addButton(major, `${majorIndex + 1}. ${major.label || 'Untitled task'}`, item);
      if (major.subtasks.length) {
        const children = document.createElement('ol');
        for (const [childIndex, child] of major.subtasks.entries()) {
          const childItem = document.createElement('li');
          addButton(child, `${majorIndex + 1}.${childIndex + 1} ${child.label || 'Untitled subtask'}`, childItem); children.append(childItem);
        }
        item.append(children);
      }
      outline.append(item);
    }
    $('story-task-count').textContent = `${working.tasks.length} major tasks · ${flattened.length - working.tasks.length} subtasks`;
  }

  function renderTaskIdentity() {
    const node = task(), item = entry();
    if (!node) return;
    const major = item.parentId ? findPlanTask(working, item.parentId) : node;
    const majorIndex = working.tasks.indexOf(major) + 1;
    const childIndex = item.parentId ? major.subtasks.indexOf(node) + 1 : 0;
    setText($('story-task-context'), item.parentId
      ? `Subtask ${majorIndex}.${childIndex} · ${major.label || 'Untitled major task'}`
      : `Major task ${majorIndex} · ${major.subtasks.length} subtask${major.subtasks.length === 1 ? '' : 's'}`);
    setText($('story-selected-heading'), node.label || (item.parentId ? 'Untitled subtask' : 'Untitled major task'));
    const kind = item.parentId ? 'subtask' : 'major task';
    setText($('story-task-remove'), `Delete ${kind}`);
    $('story-task-remove').setAttribute('aria-label', `Delete ${kind} “${node.label || 'Untitled task'}”`);
    setText($('story-task-delete-help'), node.subtasks?.length
      ? 'Move or delete the subtasks first. A major task cannot be deleted while it still contains them.'
      : `Deletes this ${kind} and its panels, hints and notes from the plan. Save the plan to keep the deletion.`);
  }

  function renderPanelOutline() {
    const list = panels(), introduction = beat === 'intro';
    const name = introduction ? 'Introduction' : 'Completion';
    setText($('story-tab-panels'), `Story panels (${task().intro.length + task().completion.length})`);
    const beatChoices = $('story-beat').options;
    beatChoices[0].textContent = `Before task · Introduction (${task().intro.length})`;
    beatChoices[1].textContent = `After task · Completion (${task().completion.length})`;
    setText($('story-panel-summary'), list.length
      ? `${name} · ${list.length} panel${list.length === 1 ? '' : 's'} · read in this order`
      : `No ${name.toLowerCase()} panels. Add a panel if this moment needs one; leaving it empty is fine.`);
    setText($('story-beat-help'), introduction
      ? 'Planned before this task begins: set the scene and tell the player what is happening. Keep the full-screen opening script in Whole story, above the task outline.'
      : 'Planned after this task is complete: show the result or lead into what happens next. This is a proposal for implementation, not an automatic game trigger.');
    setText($('story-selected-panel-heading'), current()
      ? `Editing ${name.toLowerCase()} panel ${selected + 1} of ${list.length}` : 'No panel selected');
    const outline = $('story-panel-outline'); outline.replaceChildren(); panelButtons.length = 0;
    for (const [index, panel] of list.entries()) {
      const item = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.setAttribute('aria-current', String(selected === index));
      const excerpt = panel.text.replace(/\s+/g, ' ').trim();
      button.textContent = `${index + 1}. ${panel.title || 'Untitled panel'}\n${panel.speaker ? `${panel.speaker}: ` : ''}${excerpt.slice(0, 110)}${excerpt.length > 110 ? '…' : ''}`;
      button.addEventListener('click', () => {
        selected = index; renderFields(); panelButtons[index]?.focus({ preventScroll: true });
      });
      makeReorderable(button, { kind: 'panel', id: panel.id, taskId, beat });
      panelButtons.push(button); item.append(button); outline.append(item);
    }
    $('story-panel-outline').hidden = !list.length;
  }

  function renderFields() {
    clearDrag();
    const node = task(), chosen = current(), item = entry();
    renderOutline();
    $('story-plan-title').value = working.title; $('story-plan-notes').value = working.notes;
    $('story-task-details').hidden = !node; $('story-empty-plan').hidden = Boolean(node);
    selectSection(activeSection);
    const count = entries().length, parent = item?.parentId ? findPlanTask(working, item.parentId) : node;
    $('story-task-add-major').disabled = count >= 40 || working.tasks.length >= 16;
    $('story-task-add-subtask').disabled = !node || count >= 40 || parent.subtasks.length >= 24;
    $('story-task-remove').disabled = !node || Boolean(node.subtasks?.length);
    const list = node ? siblings() : [], position = list.findIndex(candidate => candidate.id === taskId);
    $('story-task-up').disabled = !node || position <= 0;
    $('story-task-down').disabled = !node || position >= list.length - 1;
    $('story-preview-plan').disabled = !entries().some(({node: candidate}) => candidate.intro.length || candidate.completion.length);
    if (!node) return;
    renderTaskIdentity();
    $('story-task-label').value = node.label; $('story-objective').value = node.objective;
    $('story-task-when').value = node.when; $('story-task-done').value = node.doneWhen; $('story-task-notes').value = node.notes;
    $('story-task-game-ref').value = node.gameTaskId;
    $('story-task-parent').replaceChildren(option('', 'Major task'), ...working.tasks.filter(candidate => candidate.id !== taskId)
      .map(candidate => option(candidate.id, `Subtask of ${candidate.label || 'Untitled task'}`)));
    $('story-task-parent').value = item.parentId ?? '';
    $('story-task-parent').disabled = Boolean(node.subtasks?.length);
    $('story-task-structure-help').textContent = node.subtasks?.length
      ? 'Move or remove the subtasks before moving this major task inside another task or deleting it.'
      : 'Move this item within its group, or change its parent. This edits the plan only.';
    $('story-beat').value = beat;
    for (let i = 0; i < 3; i++) $(`story-hint-${i + 1}`).value = node.hints[i];
    $('story-panel-picker').replaceChildren(...panels().map((panel, i) => option(String(i), `${i + 1} · ${panel.title || 'Untitled panel'}`)));
    $('story-panel-picker').value = String(selected); $('story-panel-picker').disabled = !chosen;
    $('story-panel-fields').hidden = !chosen; $('story-no-panels').hidden = Boolean(chosen);
    for (const [id, key] of [['story-edit-title', 'title'], ['story-edit-speaker', 'speaker'], ['story-edit-text', 'text'], ['story-edit-artwork', 'artwork']]) $(id).value = chosen?.[key] ?? '';
    $('story-panel-add').disabled = panels().length >= 8; $('story-panel-remove').disabled = !chosen;
    $('story-panel-up').disabled = !chosen || selected === 0; $('story-panel-down').disabled = !chosen || selected >= panels().length - 1;
    $('story-preview').disabled = !panels().length;
    renderPanelOutline();
  }

  function openEditor() {
    if (editorOpen) return;
    if (!openedBefore) {
      const match = entries().find(({node}) => node.gameTaskId === getTaskId());
      if (match) taskId = match.parentId || match.node.id;
      openedBefore = true;
    }
    selected = 0; editorOpen = true;
    showSaveState();
    status(edited ? 'Unsaved plan changes from this visit are still here.' : planStore.error || (automatic
      ? 'Changes save automatically in this browser and the project file. The current game is unchanged.' : saveState === 'saved'
      ? 'Plan saved in this browser. Export a backup or an implementation brief when ready.' :
      'Plan loaded. Save and export it as a brief for implementation. The current game is unchanged.'));
    renderFields(); render();
    fileSync?.open(working, edited || planStore.hasSavedPlan || Boolean(planStore.error)
      || JSON.stringify(working) !== JSON.stringify(DEFAULT_STORY_PLAN));
  }
  function closeEditor() { if (automatic && edited) saveWorking(); clearDrag(); preview = null; editorOpen = false; render(); }
  function advance(direction = 1) {
    if (preview) {
      const next = preview.index + direction;
      if (next >= preview.panels.length) preview = null; else preview.index = Math.max(0, next);
    } else onAdvance(direction);
    render();
  }
  function skip() { if (preview) preview = null; else onSkip(); render(); }
  function applyImport(json) {
    const result = planStore.importPlan(json);
    if (!result.ok) { status(result.error, true); return; }
    working = planStore.draft; edited = false; selected = 0;
    showSaveState(result.error ? 'session-only' : 'saved');
    if (!findPlanTask(working, taskId)) taskId = working.tasks[0]?.id ?? '';
    renderFields(); status(`Plan imported and saved. The current game is unchanged.${planStore.error ? ` ${planStore.error}` : ''}`);
    if (autosaveTimer !== undefined) window.clearTimeout(autosaveTimer);
    autosaveTimer = undefined; fileSync?.save(working);
  }
  function download(text, filename, type) {
    if (!window.Blob || !window.URL?.createObjectURL) return;
    const url = window.URL.createObjectURL(new window.Blob([text], { type }));
    const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove(); window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }
  function makePreview(all = false) {
    clearDrag();
    try { validateStoryPlan(working); } catch (error) { status(error.message, true); return; }
    const previewPanels = [];
    const append = (node, chosenBeat, sourceLabel) => {
      for (const panel of node[chosenBeat]) previewPanels.push({...clone(panel),taskId:node.id,beat:chosenBeat,sourceLabel});
    };
    if (all) {
      for (const [i, major] of working.tasks.entries()) {
        append(major, 'intro', `${i + 1}. ${major.label}`);
        for (const [j, child] of major.subtasks.entries()) {
          append(child, 'intro', `${i + 1}.${j + 1} ${child.label}`); append(child, 'completion', `${i + 1}.${j + 1} ${child.label}`);
        }
        append(major, 'completion', `${i + 1}. ${major.label}`);
      }
    } else if (task()) append(task(), beat, task().label);
    if (!previewPanels.length) { status('There are no panels to preview. Add panels to a task first.'); return; }
    previewFocusBefore = document.activeElement;
    preview = { panels: previewPanels, index: 0 }; render();
  }

  $('story-edit-artwork').replaceChildren(...STORY_ARTWORK.map(art => option(art.id, art.label)));
  $('story-task-game-ref').replaceChildren(option('', 'Planned · no current game step'),
    ...GAME_TASK_REFERENCES.map(reference => option(reference.id, `${reference.label} · reference only`)));
  $('story-editor-open').addEventListener('click', openEditor); $('story-editor-close').addEventListener('click', closeEditor);
  $('story-replay').addEventListener('click', () => { onReplay($('story-replay-task').value || getTaskId()); render(); });
  $('story-panel-next').addEventListener('click', () => advance()); $('story-panel-back').addEventListener('click', () => advance(-1));
  $('story-panel-skip').addEventListener('click', skip);
  $('story-task').addEventListener('change', event => selectTask(event.target.value));
  for (const section of sections) $(`story-tab-${section}`).addEventListener('click', () => selectSection(section));
  $('story-beat').addEventListener('change', event => { beat = event.target.value; selected = 0; renderFields(); });
  $('story-panel-picker').addEventListener('change', event => { selected = Number(event.target.value); renderFields(); });
  for (const [id, key] of [['story-plan-title','title'], ['story-plan-notes','notes']]) $(id).addEventListener('input', event => {
    working[key] = event.target.value; changed();
  });
  for (const [id, key] of [['story-task-label','label'],['story-objective','objective'],['story-task-when','when'],
    ['story-task-done','doneWhen'],['story-task-notes','notes'],['story-task-game-ref','gameTaskId']]) $(id).addEventListener(key === 'gameTaskId' ? 'change' : 'input', event => {
    if (!task()) return; task()[key] = event.target.value; changed();
    if (key === 'label') { renderOutline(); renderTaskIdentity(); }
  });
  for (let i = 0; i < 3; i++) $(`story-hint-${i + 1}`).addEventListener('input', event => { if(task()){task().hints[i] = event.target.value; changed();} });
  $('story-task-add-major').addEventListener('click', () => {
    if(entries().length >= 40 || working.tasks.length >= 16) return;
    const node = {...newTask(uniqueId('major'),'New major task'),subtasks:[]}; working.tasks.push(node);
    taskId=node.id; selected=0; activeSection='brief'; changed(); renderFields();
    $('story-task-structure').open=true; $('story-task-label').focus();
  });
  $('story-task-add-subtask').addEventListener('click', () => {
    const item=entry(), parent=item?.parentId ? findPlanTask(working,item.parentId) : task();
    if(!parent || entries().length>=40 || parent.subtasks.length>=24)return;
    const node=newTask(uniqueId('subtask'),'New subtask');parent.subtasks.push(node);
    taskId=node.id;selected=0;activeSection='brief';changed();renderFields();
    $('story-task-structure').open=true;$('story-task-label').focus();
  });
  $('story-task-remove').addEventListener('click', () => {
    if(!task())return;
    if(task().subtasks?.length){status('Move or remove this major task’s subtasks before deleting it.',true);return;}
    const parentId=entry().parentId, list=siblings(), index=list.findIndex(node=>node.id===taskId);list.splice(index,1);
    taskId=list[Math.min(index,list.length-1)]?.id ?? parentId ?? working.tasks[0]?.id ?? '';selected=0;changed();renderFields();
  });
  for(const [id,direction] of [['story-task-up',-1],['story-task-down',1]]) $(id).addEventListener('click',()=>{
    if(!task())return;const list=siblings(),index=list.findIndex(node=>node.id===taskId),next=index+direction;
    if(next<0||next>=list.length)return;[list[index],list[next]]=[list[next],list[index]];changed();renderFields();
  });
  $('story-task-parent').addEventListener('change',event=>{
    const node=task(), item=entry(), parentId=event.target.value;
    if(!node)return;
    if(node.subtasks?.length){status('Move or remove subtasks before nesting this major task.',true);renderFields();return;}
    if((item.parentId??'')===parentId)return;
    const parent=parentId?findPlanTask(working,parentId):null;
    if(parentId&&(!parent||!Array.isArray(parent.subtasks)||parent.id===node.id)){renderFields();return;}
    if(parent&&parent.subtasks.length>=24){status('That major task already has 24 subtasks.',true);renderFields();return;}
    if(!parent&&working.tasks.length>=16){status('The plan already has 16 major tasks.',true);renderFields();return;}
    const source=siblings();source.splice(source.findIndex(candidate=>candidate.id===node.id),1);
    if(parent){delete node.subtasks;parent.subtasks.push(node);}else{node.subtasks=[];working.tasks.push(node);}
    changed();renderFields();
  });
  for (const [id, key] of [['story-edit-title','title'],['story-edit-speaker','speaker'],['story-edit-text','text'],['story-edit-artwork','artwork']]) $(id).addEventListener(key==='artwork'?'change':'input',event=>{
    if(!current())return;current()[key]=event.target.value;changed();
    if(key==='title')$('story-panel-picker').options[selected].textContent=`${selected+1} · ${event.target.value||'Untitled panel'}`;
    if(key!=='artwork')renderPanelOutline();
  });
  $('story-panel-add').addEventListener('click',()=>{
    if(!task()||panels().length>=8)return;const ids=new Set([...task().intro,...task().completion].map(panel=>panel.id));
    let id;do{id=`${beat}-${++serial}`;}while(ids.has(id));
    panels().push({id,title:'New panel',speaker:'',text:'',artwork:'house'});selected=panels().length-1;changed();renderFields();$('story-edit-text').focus();
  });
  $('story-panel-remove').addEventListener('click',()=>{if(!current())return;panels().splice(selected,1);selected=Math.max(0,selected-1);changed();renderFields();});
  for(const[id,direction]of[['story-panel-up',-1],['story-panel-down',1]])$(id).addEventListener('click',()=>{
    const next=selected+direction;if(next<0||next>=panels().length)return;
    [panels()[selected],panels()[next]]=[panels()[next],panels()[selected]];selected=next;changed();renderFields();
  });
  $('story-save').addEventListener('click',saveWorking);
  $('story-save-top').addEventListener('click',()=> $('story-save').click());
  $('story-file-retry').addEventListener('click',()=> { if (saveWorking()) fileSync?.retry(); });
  $('story-file-browser').addEventListener('click',()=> { if (saveWorking()) fileSync?.keepBrowser(working); });
  $('story-file-project').addEventListener('click',()=> {
    // Keep an explicit recovery copy before the user's conflict-resolution choice.
    if (autosaveTimer !== undefined) window.clearTimeout(autosaveTimer);
    autosaveTimer = undefined;
    try { window.localStorage?.setItem('kisses-story-plan-before-project-load', JSON.stringify(working)); }
    catch { status('Could not keep a browser backup. Export this version before loading the project plan.', true); return; }
    fileSync?.loadProject();
  });
  window.addEventListener?.('pagehide',()=> { if (edited) saveWorking(); });
  window.addEventListener?.('online',()=> { if (editorOpen) fileSync?.retry(); });
  $('story-preview').addEventListener('click',()=>makePreview());
  $('story-preview-plan').addEventListener('click',()=>makePreview(true));
  $('story-export').addEventListener('click',()=>{
    try{const json=JSON.stringify(validateStoryPlan(working),null,2);$('story-json').value=json;$('story-json-tools').open=true;
      download(json,'kisses-story-plan.json','application/json');status('Exported the current plan. This is an implementation brief, not a change to the running game.');
    }catch(error){status(error.message,true);}
  });
  $('story-export-brief').addEventListener('click',()=>{
    try{const brief=exportStoryPlanBrief(working);$('story-brief').value=brief;$('story-brief-tools').open=true;
      download(brief,'kisses-story-plan.md','text/markdown');status('Exported the implementation brief with task hierarchy, panels, hints and notes.');
    }catch(error){status(error.message,true);}
  });
  $('story-import').addEventListener('click',()=>$('story-import-file').click());
  $('story-import-file').addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{if(file.size>MAX_STORY_PLAN_BYTES)throw new Error('Choose a plan JSON file no larger than 20 MB.');applyImport(await file.text());}
    catch(error){status(error.message,true);}event.target.value='';
  });
  $('story-import-text').addEventListener('click',()=>applyImport($('story-json').value));

  document.addEventListener('keydown', event => {
    if (!topDialog) return;
    event.stopPropagation();
    const tabIndex = sections.findIndex(section => event.target === $(`story-tab-${section}`));
    if (topDialog === editorDialog && tabIndex >= 0 && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1
        : (tabIndex + (event.key === 'ArrowLeft' ? -1 : 1) + sections.length) % sections.length;
      selectSection(sections[next], true); return;
    }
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
    if (event.target?.tagName === 'SUMMARY' && [' ', 'Enter'].includes(event.key)) return;
    // Preserve native activation of the focused Previous/Skip/Next button.
    if (event.key === 'Enter' && event.target?.tagName === 'BUTTON') return;
    if (topDialog === panelDialog && !preview && !event.repeat && event.key.toLowerCase() === 'b' && onBumtache()) {
      event.preventDefault();
    } else if (topDialog === panelDialog && !event.repeat && ['Enter', 'ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault(); advance(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (![' ', 'Enter'].includes(event.key) || event.target?.tagName !== 'BUTTON') event.preventDefault();
  }, true);
  document.addEventListener('keyup', event => { if (topDialog) event.stopPropagation(); }, true);

  return { openEditor, closeEditor, render, get paused() { return paused; }, get editing() { return editorOpen; } };
}
