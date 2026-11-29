import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// Cache only immutable loading/compilation, never a running game or its state.
const loadedGames = new Map();
function loadGame(gameUrl) {
  if (loadedGames.has(gameUrl.href)) return loadedGames.get(gameUrl.href);
  const loadedGame = (async () => {
    const original = readFileSync(gameUrl, 'utf8');
    const importPattern = /^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];\n/gm;
    const bindings = {};
    for (const match of original.matchAll(importPattern)) {
      const exports = await import(new URL(match[2].split('?')[0], gameUrl));
      assert.match(match[1].trim(), /^\{[\s\S]*\}$/, 'Harness expects named game imports.');
      for (const name of match[1].replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean)) {
        const [imported, local = imported] = name.split(/\s+as\s+/);
        assert.ok(imported in exports, `Missing game dependency ${imported}.`);
        bindings[local] = exports[imported];
      }
    }
    // Preserve production line numbers in stacks and CPU profiles.
    const source = original.replace(importPattern, match => '\n'.repeat(match.split('\n').length - 1));
    return { bindings: Object.freeze(bindings), script: new vm.Script(source, { filename: fileURLToPath(gameUrl) }) };
  })();
  loadedGames.set(gameUrl.href, loadedGame);
  return loadedGame;
}

// A compiled input can execute in many contexts; its results and globals cannot.
const inputScripts = new Map();
function inputScript(source) {
  if (!inputScripts.has(source)) {
    if (inputScripts.size >= 128) inputScripts.delete(inputScripts.keys().next().value);
    inputScripts.set(source, new vm.Script(source, { filename: 'verification-input.js' }));
  }
  return inputScripts.get(source);
}

// The same gesture can unlock audio during capture and move Broichan during
// bubbling. Keep the callable handlers that fixtures use to send either event.
function registerListeners(publish) {
  const events = new Map();
  return (type, callback, options) => {
    if (!events.has(type)) {
      const capture = new Set(), bubble = new Set();
      events.set(type, { capture, bubble });
      publish(type, event => {
        for (const handler of capture) handler(event);
        for (const handler of bubble) handler(event);
      });
    }
    const phases = events.get(type);
    (options === true || options?.capture ? phases.capture : phases.bubble).add(callback);
  };
}

// Execute the actual browser entry point and its real imported modules. DOM and
// animation scheduling alone are replaced so inputs and time stay repeatable.
export async function gameHarness(search = '', {
  random = () => 0.9, seed = 1, storage = null,
  storyPanels = false, navigator = null,
  drawing = new Proxy({}, { get: () => () => {} }),
  gameUrl = new URL('../../src/game.js', import.meta.url),
} = {}) {
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Harness seed must be an unsigned 32-bit integer.');
  // Existing mechanics fixtures inspect uninterrupted simulation/input. Their
  // explicit presentation opt-out preserves those contracts; story integration
  // checks opt into the actual panel gate with storyPanels:true or ?story=on.
  const parameters = new URLSearchParams(search);
  if (!storyPanels && !parameters.has('story')) parameters.set('story', 'off');
  const gameSearch = parameters.size ? `?${parameters}` : '';
  const { bindings, script } = await loadGame(gameUrl);
  const elements = new Map();
  const listeners = new Map();
  const documentListeners = new Map();
  const element = id => {
    if (elements.has(id)) return elements.get(id);
    const handlers = Object.create(null);
    elements.set(id, {
      hidden: true, style: {}, dataset: {}, attributes: {}, textContent: '', value: '', disabled: false,
      classList: { values: new Set(), toggle(name, force) {
        const present = force === undefined ? !this.values.has(name) : Boolean(force);
        if (present) this.values.add(name);
        else this.values.delete(name);
        return present;
      }, contains(name) { return this.values.has(name); } },
      setAttribute(name, value) { this.attributes[name] = String(value); }, focus() {}, blur() {},
      listeners: handlers,
      addEventListener: registerListeners((type, handler) => { handlers[type] = handler; }),
      getContext: () => drawing,
      getBoundingClientRect: () => ({ width: 1000, height: 800 }),
    });
    return elements.get(id);
  };
  element('#controls-panel').hidden = true;
  const testMath = Object.create(Math);
  testMath.random = random;
  const globals = {
    ...bindings, Math: testMath, Map, URLSearchParams,
    // Imported modules live outside the VM. Give only their otherwise-native
    // random defaults explicit streams; retain every configured QA/fixture RNG.
    // Fresh streams on creation also make Restart reproducible.
    createGirlsEncounter: config => bindings.createGirlsEncounter({
      ...config, random: config.random ?? bindings.seededCatRandom(seed),
    }),
    createCatSystem: (config = {}, options = {}) => bindings.createCatSystem(config,
      options.random || config.deterministic ? options
        : { ...options, random: bindings.seededCatRandom((seed + 1) >>> 0) }),
    performance: { now: () => 0 }, requestAnimationFrame() {},
    window: {
      location: { search: gameSearch }, navigator,
      addEventListener: registerListeners((type, handler) => listeners.set(type, handler)),
      localStorage: {
        getItem: key => storage?.get(key) ?? null,
        setItem: (key, value) => storage?.set(key, String(value)),
      },
    },
    document: {
      hidden: false, querySelector: element, querySelectorAll: () => [],
      addEventListener: registerListeners((type, handler) => documentListeners.set(type, handler)),
    },
  };
  // An ordinary VM global avoids expensive context-proxy lookups in the real
  // collision/navigation loops. Older Node versions retain the original mode.
  const sandbox = vm.constants?.DONT_CONTEXTIFY
    ? Object.assign(vm.createContext(vm.constants.DONT_CONTEXTIFY), globals)
    : vm.createContext(globals);
  script.runInContext(sandbox);
  const run = source => inputScript(source).runInContext(sandbox);
  const keyEvent = (type, name, modifiers = {}) => listeners.get(type)({
    key: name,
    code: name === ' ' ? 'Space' : `Key${name.toUpperCase()}`,
    repeat: false, target: { tagName: 'CANVAS' }, preventDefault() {}, ...modifiers,
  });
  const advance = (seconds, fps = 60) => run(`{
    const frames = Math.ceil(${seconds} * ${fps});
    for (let frame = 0; frame < frames; frame += 1) update(${seconds} / frames);
  }`);
  const until = (predicate, seconds = 90, fps = 60) => {
    const reached = run(`(() => {
      for (let frame = 0; frame < ${seconds * fps}; frame += 1) {
        if (${predicate}) return true;
        update(${1 / fps});
      }
      return Boolean(${predicate});
    })()`);
    // Build the potentially large failure snapshot only when the wait fails.
    // Passing assertions must not serialize actor/route state on every wait.
    if (!reached) assert.ok(reached, `Game did not reach ${predicate}; `
      + run('JSON.stringify({family:state.family,status:state.status})'));
  };
  return {
    run, element, advance, until, listeners,
    json: expression => JSON.parse(run(`JSON.stringify(${expression})`)),
    key: (name, modifiers) => keyEvent('keydown', name, modifiers),
    keyUp: (name, modifiers) => keyEvent('keyup', name, modifiers),
    setDocumentHidden(hidden) {
      globals.document.hidden = hidden;
      documentListeners.get('visibilitychange')?.({ type: 'visibilitychange', target: globals.document });
    },
  };
}

// Exercise the retired sofa search and carrying mechanics in isolation on the
// currently applied layout. Ordinary runs omit these inspection objects.
export function addInspectionProp(run, id) {
  run(`{
    const template = layers.looseObjects.find(item => item.id === ${JSON.stringify(id)} && item.inspectionOnly);
    if (!template || state.looseItems.some(item => item.id === template.id)) throw new Error('Invalid inspection prop');
    state.looseItems.push({ ...template, position: { ...template.position }, state: template.initialState ?? 'loose', ownerId: null });
    state.originalItemCount++;
  }`);
}
