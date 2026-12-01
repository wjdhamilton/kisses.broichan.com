// This content describes existing tasks. Gameplay owns their order, triggers
// and completion rules; edited story text never grants progress. A future
// mini-game adds a task here and a real mission-state predicate in game.js;
// the editor can reorder panels, but cannot reorder gameplay tasks.
export const STORY_STORAGE_KEY = 'kisses-story-v1';
// Covers the largest validated story even when every character needs a JSON
// escape, so an editor export can always be imported again.
export const MAX_STORY_BYTES = 2_000_000;
export const STORY_ARTWORK = Object.freeze([
  { id: 'house', label: 'House' }, { id: 'rug', label: 'Rug clutter' },
  { id: 'furniture', label: 'Furniture' }, { id: 'lego', label: 'Lego' },
  { id: 'family', label: 'Grandma and Grandmaster Pa' }, { id: 'dyson', label: 'Dyson' },
  { id: 'hoover', label: 'Hoovering' }, { id: 'kisses', label: 'Kisses' },
  { id: 'stilton', label: 'Stinky Stilton' },
].map(Object.freeze));

const task = (id, label, objective, hints, artwork, introduction, completion) => ({
  id, label, objective, hints,
  intro: introduction ? [{ id: `${id}-intro`, title: label, speaker: '', text: introduction, artwork }] : [],
  completion: completion ? [{ id: `${id}-complete`, title: `${label} · complete`, speaker: '', text: completion, artwork }] : [],
});
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
export const DEFAULT_STORY_CONTENT = freeze({ version: 1, tasks: [
  task('rug', 'Clear the rug', 'Put away the clutter on the living-room rug.', [
    'Pick up the loose things on the rug and take them home.',
    'Walk over an object to carry it. Its matching storage circle lights up.',
    'Carry books to BOOKS, shoes to SHOES and cups to MUGS. Touch the correct circle with the item.',
  ], 'rug', '[Placeholder: the cats have left a mess. Broichan starts with the loose things on the rug.]',
  '[Placeholder: the rug is clear. Master could help with the overturned furniture.]'),
  task('furniture', 'Master and the furniture', 'Help Master put the living-room furniture right.', [
    'Master can fix the furniture once Broichan catches his attention.',
    'Broichan has a glorious side Master has not seen yet. Remind him if his phone distracts him.',
    'Face Master in clear view and press B. Let the bum-tache reveal finish; use it again if he stops working.',
  ], 'furniture', '[Placeholder: Broichan recruits Master to put the furniture right.]',
  '[Placeholder: Master has finished. The girls are getting the Lego out.]'),
  task('lego', 'Clear the Lego', 'Send the girls away, then sweep every Lego block into its tub.', [
    'The girls are in the way. Broichan can persuade them to play elsewhere.',
    'A nasty smell clears the play circle. His tail can sweep the blocks into the tub.',
    'Face the girls and press F. Then hold T with WASD to back up tail-first, touching each block with the wagging tail.',
  ], 'lego', '[Placeholder: the girls tip out the Lego. Broichan has another mess to clear.]',
  '[Placeholder: the Lego is packed away. Grandma and Grandmaster Pa arrive at the east lobby.]'),
  task('family', 'Meet Grandma and Grandmaster Pa', 'Meet Grandma and Grandmaster Pa at the east lobby and recruit Grandmaster Pa.', [
    'Grandma will help Mistress. Grandmaster Pa needs Broichan to catch his eye.',
    'Find Grandmaster Pa in the east lobby and show him Broichan’s glorious side.',
    'Face Grandmaster Pa in clear view and press B. Stay still until he sees the bum-tache.',
  ], 'family', '[Placeholder: Grandma and Grandmaster Pa have arrived. Grandmaster Pa can help with the rug.]',
  '[Placeholder: Grandmaster Pa asks Broichan to fetch his Dyson before he starts hoovering.]'),
  task('dyson', 'Fetch Grandmaster Pa’s Dyson', 'Fetch the Dyson from Elizabeth’s bedroom and bring it to Grandmaster Pa.', [
    'The Dyson is in Elizabeth’s room. Master keeps dogs out of the bedrooms.',
    'Avoid Master’s yellow sight cone. Walk into a highlighted opening and keep moving until Broichan is fully under cover.',
    'Use Show Dyson to see its current location. Walk over it to pick it up, then carry it to Grandmaster Pa’s highlighted circle.',
  ]),
  task('hoover', 'Grandmaster Pa and the hoover', 'Help Grandmaster Pa hoover the rug, or carry on tidying.', [
    'When the Dyson starts, step inside its ring and watch for the bark cue.',
    'Put away remaining clutter while Grandmaster Pa works. Grandma is helping Mistress in the kitchen until the airport taxi arrives.',
    'Near the nozzle, bark on the cue and step outside the ring to quicken Pa’s pass.',
  ]),
  task('finish', 'Finish the house', 'Finish putting the house in order before Granny and Grandpa come inside.', [
    'Check the remaining tidy count and put away anything still left out.',
    'Once the airport taxi is here, face Grandma and press B or Triangle to send her to the entrance.',
    'Move around the kitchen. Hold C or Square beside the cottage cheese and sauerkraut, then release when Broichan feels queasy.',
  ], 'house', 'The airport taxi has pulled up. While Granny and Grandpa get their bags, Master trips in the kitchen and spills his pot of cottage cheese and sauerkraut. Lick up the spill before they come inside! Grandma can keep them talking.',
  '[Placeholder: the house is ready. Mistress and Broichan celebrate with kisses.]'),
] });

const taskIds = DEFAULT_STORY_CONTENT.tasks.map(task => task.id);
const artworkIds = new Set(STORY_ARTWORK.map(art => art.id));
const clone = value => JSON.parse(JSON.stringify(value));
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value, allowed, description) => {
  if (!record(value) || Object.keys(value).some(key => !allowed.includes(key))) {
    throw new Error(`${description}: unexpected fields or invalid object.`);
  }
};
const text = (value, maximum, description, required = false) => {
  if (typeof value !== 'string' || value.length > maximum || (required && !value.trim())) {
    throw new Error(`${description}: enter ${required ? 'non-empty ' : ''}text of at most ${maximum} characters.`);
  }
  return value;
};

export function validateStoryContent(content) {
  keys(content, ['version', 'tasks'], 'Story');
  if (content.version !== 1 || !Array.isArray(content.tasks) || content.tasks.length !== taskIds.length) {
    throw new Error('Use a version 1 story containing every existing task.');
  }
  return { version: 1, tasks: content.tasks.map((entry, index) => {
    keys(entry, ['id', 'label', 'objective', 'hints', 'intro', 'completion'], 'Task');
    if (entry.id !== taskIds[index]) throw new Error('Task IDs and order must match the existing mission sequence.');
    if (!Array.isArray(entry.hints) || entry.hints.length !== 3) throw new Error(`${entry.id}: provide three hints.`);
    const panelIds = new Set();
    const panels = beat => {
      if (!Array.isArray(entry[beat]) || entry[beat].length > 8) throw new Error(`${entry.id}: use at most eight ${beat} panels.`);
      return entry[beat].map(panel => {
        keys(panel, ['id', 'title', 'speaker', 'text', 'artwork'], 'Panel');
        if (typeof panel.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(panel.id) || panelIds.has(panel.id)) {
          throw new Error(`${entry.id}: panel IDs must be unique short lowercase names.`);
        }
        panelIds.add(panel.id);
        if (!artworkIds.has(panel.artwork)) throw new Error(`${entry.id}: select a known placeholder illustration.`);
        return { id: panel.id, title: text(panel.title, 120, 'Panel title'), speaker: text(panel.speaker, 80, 'Speaker'),
          text: text(panel.text, 2400, 'Panel text'), artwork: panel.artwork };
      });
    };
    return { id: entry.id, label: text(entry.label, 80, 'Task label', true),
      objective: text(entry.objective, 240, 'Objective', true),
      hints: entry.hints.map((hint, i) => text(hint, 500, `Hint ${i + 1}`, true)),
      intro: panels('intro'), completion: panels('completion') };
  }) };
}

export function createStoryStore(storage) {
  let draft = DEFAULT_STORY_CONTENT, applied = DEFAULT_STORY_CONTENT, error = '';
  const persistent = Boolean(storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function');
  if (persistent) {
    try {
      const saved = storage.getItem(STORY_STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        keys(data, ['version', 'draft', 'applied'], 'Saved story');
        if (data.version !== 1) throw new Error('Unknown saved story version.');
        const nextDraft = validateStoryContent(data.draft), nextApplied = validateStoryContent(data.applied);
        draft = nextDraft; applied = freeze(nextApplied);
      }
    } catch (reason) { error = `Saved story could not be loaded: ${reason.message}`; }
  } else error = 'Browser storage is unavailable. Story edits last for this session only; export a backup.';

  const commit = (nextDraft, nextApplied = applied) => {
    try {
      if (persistent) storage.setItem(STORY_STORAGE_KEY, JSON.stringify({ version: 1, draft: nextDraft, applied: nextApplied }));
      draft = nextDraft;
      if (nextApplied !== applied) applied = freeze(nextApplied);
      error = persistent ? '' : 'Story saved for this session only. Export a backup before closing the page.';
      return { ok: true, error };
    } catch (reason) {
      error = `Story could not be saved: ${reason.message}. Export a backup or free browser storage.`;
      return { ok: false, error };
    }
  };
  const change = operation => {
    try { return operation(); }
    catch (reason) { error = reason.message; return { ok: false, error }; }
  };
  return {
    get draft() { return clone(draft); }, get applied() { return clone(applied); }, get error() { return error; },
    // The editor receives editable copies. Frame-by-frame playback borrows
    // the same immutable content until the next successful Apply.
    get appliedSnapshot() { return applied; },
    saveDraft(content) { return change(() => commit(validateStoryContent(content))); },
    apply(content = draft) { return change(() => {
      const next = validateStoryContent(content);
      return commit(next, next);
    }); },
    exportDraft() { return JSON.stringify(draft, null, 2); },
    importDraft(json) { return change(() => {
      if (typeof json !== 'string' || new TextEncoder().encode(json).byteLength > MAX_STORY_BYTES) {
        throw new Error('Import a story JSON file no larger than 2 MB.');
      }
      return commit(validateStoryContent(JSON.parse(json)));
    }); },
  };
}
