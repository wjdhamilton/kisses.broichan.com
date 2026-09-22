import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Execute the actual browser entry point and its real imported modules. DOM and
// animation scheduling alone are replaced so inputs and time stay repeatable.
export async function gameHarness(search = '', { random = () => 0.9 } = {}) {
  const drawing = new Proxy({}, { get: () => () => {} });
  const elements = new Map();
  const listeners = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, style: {}, dataset: {}, attributes: {}, textContent: '', value: '', disabled: false,
      classList: { values: new Set(), toggle(name) {
        if (this.values.has(name)) { this.values.delete(name); return false; }
        this.values.add(name); return true;
      }, contains(name) { return this.values.has(name); } },
      setAttribute(name, value) { this.attributes[name] = String(value); }, focus() {}, blur() {},
      listeners: {},
      addEventListener(type, callback) { this.listeners[type] = callback; },
      getContext: () => drawing,
      getBoundingClientRect: () => ({ width: 1000, height: 800 }),
    });
    return elements.get(id);
  };
  element('#controls-panel').hidden = true;
  const gameUrl = new URL('../../src/game.js', import.meta.url);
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
  const testMath = Object.create(Math);
  testMath.random = random;
  const sandbox = vm.createContext({
    ...bindings, Math: testMath, Map, URLSearchParams,
    performance: { now: () => 0 }, requestAnimationFrame() {},
    window: {
      location: { search },
      addEventListener: (type, callback) => listeners.set(type, callback),
      localStorage: { getItem: () => null, setItem() {} },
    },
    document: { querySelector: element, querySelectorAll: () => [] },
  });
  vm.runInContext(original.replace(importPattern, ''), sandbox);
  const run = source => vm.runInContext(source, sandbox);
  const keyEvent = (type, name) => listeners.get(type)({
    key: name,
    code: name === ' ' ? 'Space' : `Key${name.toUpperCase()}`,
    repeat: false, target: { tagName: 'CANVAS' }, preventDefault() {},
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
    assert.ok(reached, `Game did not reach ${predicate}; `
      + run('JSON.stringify({family:state.family,status:state.status,tolerance:state.tolerance})'));
  };
  return {
    run, element, advance, until,
    json: expression => JSON.parse(run(`JSON.stringify(${expression})`)),
    key: name => keyEvent('keydown', name),
    keyUp: name => keyEvent('keyup', name),
  };
}
