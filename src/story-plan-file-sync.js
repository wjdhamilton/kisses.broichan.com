import { validateStoryPlan } from './story-plan.js?v=5-hoover-signposts';

export const STORY_PLAN_ENDPOINT = '/__kisses_story_plan__';
export const STORY_PLAN_FILE = 'story/plan.json';
export const STORY_AUTOSAVE_MS = 700;

// Only the opened authoring editor participates. A running game tab must never
// publish its possibly older browser plan. Revisions protect other open editors
// and direct file edits; conflict resolution always requires a visible choice.
export function createStoryPlanFileSync({ fetch, onState = () => {}, onLoad = () => {} }) {
  let latest, revision, remote, reading, writing, opened = false, conflict = false, dirty = false;
  let protectedLocal = false;
  const encode = plan => JSON.stringify(validateStoryPlan(plan));
  const state = phase => onState({ phase, file: STORY_PLAN_FILE, hasProject: remote?.plan != null });
  const snapshot = value => {
    if (value?.file !== STORY_PLAN_FILE || !/^(missing|[a-f0-9]{64})$/.test(value.revision)
      || (value.plan === null) !== (value.revision === 'missing')) throw new Error('Invalid project response.');
    if (value.plan !== null) value.plan = validateStoryPlan(value.plan);
    return value;
  };
  const unavailable = () => state('unavailable');

  async function write() {
    if (writing || reading || conflict || revision === undefined || !latest || dirty) return;
    writing = true;
    try {
      while (!conflict && !dirty) {
        const sent = latest;
        state('saving');
        const response = await fetch(STORY_PLAN_ENDPOINT, { method: 'PUT', cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'If-Match': `"${revision}"` }, body: sent });
        if (response.status === 409) {
          remote = snapshot(await response.json()); revision = remote.revision; conflict = true;
          state('conflict'); break;
        }
        if (!response.ok) throw new Error('Project save failed.');
        const saved = snapshot(await response.json()); revision = saved.revision;
        if (sent === latest) { if (!dirty) state('synced'); break; }
      }
    } catch { unavailable(); }
    finally { writing = false; }
  }

  async function read() {
    if (reading) return reading;
    state('loading');
    // Keep the promise alive until the entire read finishes, including callbacks.
    reading = (async () => {
      try {
        const response = await fetch(STORY_PLAN_ENDPOINT, { cache: 'no-store' });
        if (!response.ok) throw new Error('Project file unavailable.');
        remote = snapshot(await response.json()); revision = remote.revision;
        const project = remote.plan === null ? null : encode(remote.plan);
        if (project !== null && project !== latest) {
          if (!protectedLocal && !dirty) {
            latest = project; onLoad(JSON.parse(project)); state('synced');
          } else { conflict = true; state('conflict'); }
        } else if (project === latest && !dirty) state('synced');
      } catch { revision = undefined; unavailable(); }
    })();
    await reading;
    reading = null;
    if (!conflict && remote?.plan === null) await write();
  }

  return {
    open(plan, hasLocalPlan) {
      if (opened) return this.retry();
      opened = true; latest = encode(plan); protectedLocal = hasLocalPlan;
      return read();
    },
    dirty() { protectedLocal = true; dirty = true; if (opened && !conflict) state('pending'); },
    save(plan) {
      latest = encode(plan); dirty = false; protectedLocal = true;
      if (!opened || conflict) return;
      return revision === undefined ? read().then(() => write()) : write();
    },
    retry() {
      if (!opened) return;
      if (conflict) return state('conflict');
      return revision === undefined ? read().then(() => write()) : write();
    },
    keepBrowser(plan) {
      latest = encode(plan); dirty = false; protectedLocal = true; conflict = false;
      return write();
    },
    loadProject() {
      if (!conflict || !remote?.plan) return;
      latest = encode(remote.plan); dirty = false; conflict = false;
      onLoad(JSON.parse(latest)); state('synced');
    },
  };
}
