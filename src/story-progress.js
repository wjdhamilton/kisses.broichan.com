// Story presentation observes real mission progress. None of these transitions
// changes a world objective, inventory owner, timer or actor.
export function createStoryProgress({ delaySeconds = 0 } = {}) {
  return { currentTaskId: null, seen: [], queue: [], active: null, hintLevels: {}, gameplayEventCount: 0,
    delaySeconds, delayRemaining: 0 };
}

const taskFor = (content, id) => content.tasks.find(task => task.id === id);
const clone = value => JSON.parse(JSON.stringify(value));
const activate = progress => {
  if (!progress.active && progress.delayRemaining === 0) progress.active = progress.queue.shift() ?? null;
};
function enqueue(progress, task, beat, { silent = false, replay = false, delaySeconds = progress.delaySeconds } = {}) {
  if (!task) return false;
  const key = `${task.id}:${beat}`;
  if (!replay && progress.seen.includes(key)) return false;
  if (!replay) progress.seen.push(key);
  if (!silent && task[beat].length) {
    // Completion and introduction can share a trigger. Give the batch one
    // lead-in, then keep its pages together while the player reads.
    if (!progress.active && !progress.queue.length && !replay) progress.delayRemaining = delaySeconds;
    progress.queue.push({ taskId: task.id, beat, panels: clone(task[beat]), index: 0, replay });
  }
  activate(progress);
  return true;
}

export function updateStoryDelay(progress, dt) {
  if (progress.delayRemaining <= 0) return;
  progress.delayRemaining = Math.max(0, progress.delayRemaining - dt);
  if (progress.delayRemaining < 1e-9) {
    progress.delayRemaining = 0;
    activate(progress);
  }
}

export function syncStoryTask(progress, taskId, content, { silent = false } = {}) {
  const task = taskFor(content, taskId);
  if (!task || progress.currentTaskId === taskId) return false;
  const previous = taskFor(content, progress.currentTaskId);
  // Starting at a later mission never emits completion panels for tasks that
  // the player did not encounter. Regressing a dynamic hint cannot earn one.
  if (previous && content.tasks.indexOf(previous) < content.tasks.indexOf(task)
      && progress.seen.includes(`${previous.id}:intro`)) {
    enqueue(progress, previous, 'completion', { silent });
  }
  progress.currentTaskId = taskId;
  enqueue(progress, task, 'intro', { silent });
  return true;
}

// Chapters with explicit gameplay events never infer completion from the
// presentation order. Empty sequences still acknowledge their actual event.
export function syncStoryEvents(progress, events, content, { silent = false, panelOptions } = {}) {
  let index = Math.min(progress.gameplayEventCount ?? 0, events.length);
  for (; index < events.length; index++) {
    const event = events[index];
    const options = silent ? { silent } : panelOptions?.(event);
    if (options?.defer) break;
    const task = taskFor(content, event.taskId);
    if (event.type === 'start') {
      progress.currentTaskId = event.taskId;
      enqueue(progress, task, 'intro', options);
    } else if (event.type === 'complete' && progress.seen.includes(`${event.taskId}:intro`)) {
      enqueue(progress, task, 'completion', options);
    }
  }
  progress.gameplayEventCount = index;
}

// An optional activity can show its own beats without replacing the current
// major/subtask or inferring that either activity has completed.
export function syncOptionalStoryTask(progress, taskId, content, { available = false, complete = false } = {}) {
  const task = taskFor(content, taskId);
  if (available) enqueue(progress, task, 'intro');
  if (complete && progress.seen.includes(`${taskId}:intro`)) enqueue(progress, task, 'completion');
}

export function completeStoryTask(progress, content) {
  const task = taskFor(content, progress.currentTaskId);
  if (!task || !progress.seen.includes(`${task.id}:intro`)) return false;
  return enqueue(progress, task, 'completion');
}

export function currentStoryPanel(progress, _content) {
  const active = progress.active;
  if (!active) return null;
  return { ...clone(active.panels[active.index]), taskId: active.taskId, beat: active.beat,
    index: active.index, count: active.panels.length, replay: active.replay };
}

export function advanceStoryPanel(progress, _content, direction = 1) {
  if (!progress.active) return false;
  if (direction < 0) { progress.active.index = Math.max(0, progress.active.index - 1); return true; }
  progress.active.index += 1;
  if (progress.active.index >= progress.active.panels.length) {
    progress.active = null;
    activate(progress);
  }
  return true;
}

export function skipStoryPanels(progress) {
  const hadPanels = Boolean(progress.active || progress.queue.length);
  progress.active = null; progress.queue = [];
  progress.delayRemaining = 0;
  return hadPanels;
}

export function replayStoryTask(progress, taskId, content) {
  const task = taskFor(content, taskId);
  if (!task) return false;
  skipStoryPanels(progress);
  enqueue(progress, task, 'intro', { replay: true });
  // Only completed beats are available for replay. Asking to replay a story
  // while working cannot prematurely reveal its completion panel.
  if (progress.seen.includes(`${task.id}:completion`)) enqueue(progress, task, 'completion', { replay: true });
  return Boolean(progress.active);
}

export function requestStoryHint(progress, taskId, content) {
  const task = taskFor(content, taskId);
  if (!task) return null;
  progress.hintLevels[taskId] = Math.min(task.hints.length - 1, (progress.hintLevels[taskId] ?? 0) + 1);
  return storyTaskGuidance(progress, taskId, content);
}

export function storyTaskGuidance(progress, taskId, content) {
  const task = taskFor(content, taskId);
  if (!task) return null;
  const hintLevel = Math.max(0, Math.min(task.hints.length - 1, progress.hintLevels[taskId] ?? 0));
  return { title: task.objective, hint: task.hints[hintLevel], hintLevel, taskId };
}
