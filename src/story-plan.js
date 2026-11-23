import { DEFAULT_STORY_CONTENT, STORY_ARTWORK, validateStoryContent } from './story-content.js?v=6-hoover-signposts';

// This is an authoring brief, never a source of gameplay state or live copy.
export const STORY_PLAN_STORAGE_KEY = 'kisses-story-plan-v1';
// Bounds below admit roughly 15 MB in the fully JSON-escaped worst case.
// Keep import above that bound so every valid export remains restorable.
export const MAX_STORY_PLAN_BYTES = 20_000_000;
export const GAME_TASK_REFERENCES = Object.freeze(DEFAULT_STORY_CONTENT.tasks
  .map(({ id, label }) => Object.freeze({ id, label })));

const clone = value => JSON.parse(JSON.stringify(value));
const artworkIds = new Set(STORY_ARTWORK.map(art => art.id));
const referenceIds = new Set(GAME_TASK_REFERENCES.map(task => task.id));
const nodeKeys = ['id', 'label', 'objective', 'when', 'doneWhen', 'notes', 'gameTaskId', 'hints', 'intro', 'completion'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const assertKeys = (value, allowed, name) => {
  if (!object(value) || Object.keys(value).some(key => !allowed.includes(key))) throw new Error(`${name}: invalid object or unexpected fields.`);
};
const text = (value, max, name, required = false) => {
  if (typeof value !== 'string' || value.length > max || required && !value.trim()) {
    throw new Error(`${name}: enter ${required ? 'non-empty ' : ''}text of at most ${max} characters.`);
  }
  return value;
};
const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function validateStoryPlan(plan) {
  assertKeys(plan, ['kind', 'version', 'title', 'notes', 'tasks'], 'Plan');
  if (plan.kind !== 'kisses-story-plan' || plan.version !== 1) throw new Error('Choose a version 1 Kisses story plan.');
  if (!Array.isArray(plan.tasks) || plan.tasks.length > 16) throw new Error('Use at most 16 major tasks.');
  const taskIds = new Set();
  let count = 0;
  const validateNode = (entry, major) => {
    assertKeys(entry, major ? [...nodeKeys, 'subtasks'] : nodeKeys, 'Task');
    if (typeof entry.id !== 'string' || !idPattern.test(entry.id) || taskIds.has(entry.id)) throw new Error('Every task needs a unique short lowercase ID.');
    taskIds.add(entry.id);
    if (++count > 40) throw new Error('Use at most 40 tasks and subtasks in total.');
    if (!referenceIds.has(entry.gameTaskId) && entry.gameTaskId !== '') throw new Error(`${entry.id}: choose a known current-game reference, or leave it unlinked.`);
    if (!Array.isArray(entry.hints) || entry.hints.length !== 3) throw new Error(`${entry.id}: provide three hint fields; they may be empty.`);
    const panelIds = new Set();
    const panels = beat => {
      if (!Array.isArray(entry[beat]) || entry[beat].length > 8) throw new Error(`${entry.id}: use at most eight ${beat} panels.`);
      return entry[beat].map(panel => {
        assertKeys(panel, ['id', 'title', 'speaker', 'text', 'artwork'], 'Panel');
        if (typeof panel.id !== 'string' || !idPattern.test(panel.id) || panelIds.has(panel.id)) throw new Error(`${entry.id}: panel IDs must be unique within the task.`);
        panelIds.add(panel.id);
        if (!artworkIds.has(panel.artwork)) throw new Error(`${entry.id}: choose a known placeholder illustration.`);
        return { id: panel.id, title: text(panel.title, 120, 'Panel title'), speaker: text(panel.speaker, 80, 'Speaker'),
          text: text(panel.text, 2400, 'Panel text'), artwork: panel.artwork };
      });
    };
    const node = { id: entry.id, label: text(entry.label, 120, 'Task name', true),
      objective: text(entry.objective, 1000, 'Objective'), when: text(entry.when, 2000, 'When this happens'),
      doneWhen: text(entry.doneWhen, 2000, 'Completion criteria'), notes: text(entry.notes, 10000, 'Implementation notes'),
      gameTaskId: entry.gameTaskId, hints: entry.hints.map((hint, i) => text(hint, 2000, `Hint ${i + 1}`)),
      intro: panels('intro'), completion: panels('completion') };
    if (major) {
      if (!Array.isArray(entry.subtasks) || entry.subtasks.length > 24) throw new Error(`${entry.id}: use at most 24 subtasks.`);
      node.subtasks = entry.subtasks.map(subtask => validateNode(subtask, false));
    }
    return node;
  };
  return { kind: 'kisses-story-plan', version: 1, title: text(plan.title, 120, 'Plan title', true),
    notes: text(plan.notes, 10000, 'Plan notes'), tasks: plan.tasks.map(entry => validateNode(entry, true)) };
}

const plannedNode = (id, label, details) => ({ id, label, objective: '', when: '', doneWhen: '', notes: '',
  gameTaskId: '', hints: ['', '', ''], intro: [], completion: [], ...details });
const fromContentNode = entry => ({ ...clone(entry), when: '', doneWhen: '', notes: '', gameTaskId: entry.id });

export function createStoryPlanFromContent(content = DEFAULT_STORY_CONTENT) {
  const prior = validateStoryContent(content);
  const rug = fromContentNode(prior.tasks.find(task => task.id === 'rug'));
  const furniture = fromContentNode(prior.tasks.find(task => task.id === 'furniture'));
  const livingRoom = plannedNode('living-room', 'Tidy the living room', {
    objective: 'Help Master put the living room in order: clear the rug and restore the furniture.',
    when: 'The opening shows the living-room mess and Master occupied with his phone.',
    doneWhen: 'The rug clutter is put away and the furniture is restored.',
    notes: 'Major/minor task structure is a proposed design brief. The running game is unchanged. Preserve the existing clear-rug prerequisite for recruiting Master.',
    intro: [{ id: 'living-room-intro', title: 'Tidy the living room', speaker: '',
      text: '[Placeholder: Broichan needs Master’s help with the furniture, but Master is on his phone.]', artwork: 'furniture' }],
    completion: [{ id: 'living-room-complete', title: 'Living room complete', speaker: '',
      text: '[Placeholder: the living room is ready. Introduce the next major task.]', artwork: 'house' }],
    subtasks: [
      plannedNode('ask-master', 'Ask Master for help', {
        when: 'Before the rug has been cleared.', objective: 'Try the bum-tache to catch Master’s attention.',
        doneWhen: 'Master refuses because the rug is messy.',
        notes: 'Intended opening beat: bum-tache → Master refuses because it is messy. This first attempt is not currently a mandatory game gate; implement it deliberately if the plan is adopted.',
      }),
      rug,
      plannedNode('recruit-master', 'Get Master off his phone', {
        when: 'After Broichan has put away the rug clutter.', objective: 'Use the bum-tache again so Master begins the furniture.',
        doneWhen: 'Master puts his phone away and starts helping.',
        notes: 'Keep the existing rule that Master will not work until the rug is clear. This is a subtask of tidying the living room.',
      }),
      furniture,
      plannedNode('kitty-interference', 'Keep the furniture work moving', {
        when: 'While Master restores the furniture.', objective: 'Keep Broichan occupied during two or three further interactions.',
        notes: 'Idea to settle: the kitties could interfere and Broichan could organise Lucy to collect each one, perhaps using different tricks to get her attention. These details are suggestions, not implemented requirements or a new game sequence.',
      }),
    ],
  });
  return validateStoryPlan({ kind: 'kisses-story-plan', version: 1, title: 'Kisses story and task plan',
    notes: 'An editable implementation brief for the programmer. Task order, dependencies and panel timing here express intent; saving, previewing or exporting this plan does not change the running game.',
    tasks: [livingRoom, ...prior.tasks.filter(task => !['rug', 'furniture'].includes(task.id))
      .map(task => ({ ...fromContentNode(task), subtasks: [] }))] });
}

const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
export const DEFAULT_STORY_PLAN = freeze(createStoryPlanFromContent());

export function listPlanTasks(plan) {
  return plan.tasks.flatMap(node => [{ node, parentId: null, depth: 0 },
    ...node.subtasks.map(subtask => ({ node: subtask, parentId: node.id, depth: 1 }))]);
}
export function findPlanTask(plan, id) { return listPlanTasks(plan).find(entry => entry.node.id === id)?.node ?? null; }

// Fences preserve every authored character literally, including Markdown and
// HTML. Their length grows if the text itself contains backticks.
const literal = value => {
  const longest = Math.max(0, ...(value.match(/`+/g) ?? []).map(run => run.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}text\n${value || '(not specified)'}\n${fence}`;
};
const heading = value => value.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}\[\]<>()#!|&]/g, character => `\\${character}`);
export function exportStoryPlanBrief(plan) {
  const value = validateStoryPlan(plan);
  const lines = [`# ${heading(value.title)}`, '',
    'Authoring plan only. This document records intended tasks, narrative and hints for a programmer to implement. It does not redirect or complete the running game. Current-game references are comparison notes, not executable bindings. Tasks may overlap: read their timing, completion criteria and described dependencies together. The ordered outline is not an automatic linear state machine.', '',
    '## Plan notes', '', literal(value.notes), ''];
  const writeNode = (node, number, depth) => {
    lines.push(`${depth === 0 ? '##' : '###'} ${number} · ${heading(node.label)}`, '',
      `Plan ID: ${node.id}`, '', `Current-game reference (for comparison only): ${node.gameTaskId || 'Unlinked / planned task'}`, '');
    for (const [label, text] of [['Task name', node.label], ['Objective', node.objective], ['When this happens / dependencies', node.when],
      ['Complete when', node.doneWhen], ['Implementation notes', node.notes]]) lines.push(`**${label}**`, '', literal(text), '');
    lines.push('**Progressive hints**', '');
    node.hints.forEach((hint, index) => lines.push(`Hint ${index + 1}`, '', literal(hint), ''));
    for (const [beat, label] of [['intro', 'Introduction panels'], ['completion', 'Completion panels']]) {
      lines.push(`**${label}**`, '');
      if (!node[beat].length) lines.push('(No panels planned.)', '');
      node[beat].forEach((panel, index) => {
        lines.push(`Panel ${index + 1} · ID: ${panel.id} · Placeholder artwork: ${panel.artwork}`, '');
        for (const [label, text] of [['Title', panel.title], ['Speaker', panel.speaker], ['Text', panel.text]]) lines.push(`${label}`, '', literal(text), '');
      });
    }
    if (depth === 0) node.subtasks.forEach((subtask, index) => writeNode(subtask, `${number}.${index + 1}`, 1));
  };
  value.tasks.forEach((node, index) => writeNode(node, String(index + 1), 0));
  return lines.join('\n');
}

export function createStoryPlanStore(storage, { legacyContent = DEFAULT_STORY_CONTENT } = {}) {
  let draft = createStoryPlanFromContent(legacyContent), error = '', hasSavedPlan = false;
  const persistent = Boolean(storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function');
  if (persistent) {
    try {
      const saved = storage.getItem(STORY_PLAN_STORAGE_KEY);
      if (saved) { draft = validateStoryPlan(JSON.parse(saved)); hasSavedPlan = true; }
    } catch (reason) { error = `Saved plan could not be loaded: ${reason.message}`; }
  } else error = 'Browser storage is unavailable. Plan edits last for this session only; export a backup.';
  const save = plan => {
    try {
      const next = validateStoryPlan(plan);
      if (persistent) { storage.setItem(STORY_PLAN_STORAGE_KEY, JSON.stringify(next)); hasSavedPlan = true; }
      draft = next;
      error = persistent ? '' : 'Plan saved for this session only. Export a backup before closing the page.';
      return { ok: true, error };
    } catch (reason) {
      error = `Plan could not be saved: ${reason.message}`;
      return { ok: false, error };
    }
  };
  return {
    get draft() { return clone(draft); }, get error() { return error; },
    get hasSavedPlan() { return hasSavedPlan; }, save,
    exportPlan() { return JSON.stringify(draft, null, 2); },
    exportBrief() { return exportStoryPlanBrief(draft); },
    importPlan(json) {
      try {
        if (typeof json !== 'string' || new TextEncoder().encode(json).byteLength > MAX_STORY_PLAN_BYTES) throw new Error('Choose a story plan JSON file no larger than 20 MB.');
        const parsed = JSON.parse(json);
        // Previously exported copy is a useful starting point for a plan.
        // Validate it through the old schema, then group it without writing
        // the legacy live-game key or applying its copy to the game.
        const next = object(parsed) && parsed.kind === undefined && parsed.version === 1
          ? createStoryPlanFromContent(parsed) : validateStoryPlan(parsed);
        return save(next);
      } catch (reason) {
        error = `Plan could not be imported: ${reason.message}`;
        return { ok: false, error };
      }
    },
  };
}
