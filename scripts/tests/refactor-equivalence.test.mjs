import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameHarness } from '../lib/game-harness.mjs';

// Compare actual modules from the pre-refactor commit with the current build.
// Only this differential trace fixes James's wall-clock planner budget. The
// complete verification suite retains its production clock and journey checks.
const baseline = process.argv[2] ?? '734730a';
const repositoryDirectory = fileURLToPath(new URL('../../', import.meta.url));
const snapshotDirectory = mkdtempSync(join(tmpdir(), 'kisses-refactor-trace-'));
const clockDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'performance');

const hudSelectors = [
  '#tolerance-value', '#tolerance-title', '#tolerance-fill', '#tolerance-note',
  '#wood-friction-value', '#wood-friction', '#debug-timer-toggle', '#progress-value',
  '#status-text', '#carried-indicator', '#carried-name', '#drop-button',
  '#character-readout', '#girls-readout', '#cats-readout', '#family-readout', '#james-readout',
  '#mission-strip', '#mission-title', '#mission-hint', '#mission-hint-button', '#camera-zoom',
  '#controls-panel', '#controls-toggle', '#info-toggle', '#sound-toggle',
];

function drawingRecorder() {
  const entries = [];
  let gradients = 0;
  const drawing = new Proxy({ globalAlpha: 1 }, {
    set(target, key, value) {
      entries.push(['set', key, value]);
      target[key] = value;
      return true;
    },
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        entries.push([key, ...args]);
        if (key === 'measureText') return { width: String(args[0]).length * 6 };
        if (key === 'createLinearGradient' || key === 'createRadialGradient') {
          const id = gradients++;
          return { id, addColorStop(...stops) { entries.push(['colorStop', id, ...stops]); } };
        }
      };
    },
  });
  return { drawing, entries };
}

function snapshot(game) {
  return JSON.parse(game.run(`JSON.stringify({state, solids, furniture, fixedFixtures}, (key, value) =>
    Object.prototype.toString.call(value) === '[object Map]' ? {map: Array.from(value.entries())} :
    Object.prototype.toString.call(value) === '[object Set]' ? {set: Array.from(value.values())} : value)`));
}

function hudProperties(element) {
  return {
    hidden: element.hidden, disabled: element.disabled, checked: element.checked,
    textContent: element.textContent, value: element.value, style: element.style,
    dataset: element.dataset, attributes: element.attributes,
    classes: Array.from(element.classList.values).sort(),
  };
}

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const results = [];

try {
  Object.defineProperty(globalThis, 'performance', { value: { now: () => 0 }, configurable: true });
  const archive = execFileSync('git', ['archive', baseline, 'src'], { cwd: repositoryDirectory });
  execFileSync('tar', ['-x', '-C', snapshotDirectory], { input: archive });
  const before = pathToFileURL(join(snapshotDirectory, 'src/game.js'));
  const after = new URL('../../src/game.js', import.meta.url);

  // The harness creates requested DOM nodes lazily; validate these selectors so
  // a misspelled ID cannot produce matching empty nodes and a false pass.
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const documentIds = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]));
  for (const selector of hudSelectors) assert.ok(documentIds.has(selector.slice(1)), `Unknown HUD selector: ${selector}`);

  for (const scenario of ['', '?scenario=girls', '?scenario=cats', '?scenario=grandma-pa']) {
    for (const fps of [30, 60, 120]) {
      const oldDrawing = drawingRecorder(), newDrawing = drawingRecorder();
      const oldGame = await gameHarness(scenario, { gameUrl: before, drawing: oldDrawing.drawing });
      const newGame = await gameHarness(scenario, { gameUrl: after, drawing: newDrawing.drawing });
      const hashes = [];

      function compare(label) {
        oldDrawing.entries.length = 0;
        newDrawing.entries.length = 0;
        oldGame.run('updateHud(); draw()');
        newGame.run('updateHud(); draw()');
        const oldState = snapshot(oldGame), newState = snapshot(newGame);
        assert.deepEqual(newState, oldState, `${scenario} ${fps} ${label}: simulation state`);
        assert.deepEqual(JSON.parse(JSON.stringify(newDrawing.entries)), JSON.parse(JSON.stringify(oldDrawing.entries)),
          `${scenario} ${fps} ${label}: canvas operations`);
        for (const selector of hudSelectors) {
          assert.deepEqual(hudProperties(newGame.element(selector)), hudProperties(oldGame.element(selector)),
            `${scenario} ${fps} ${label}: HUD ${selector}`);
        }
        hashes.push({ label, canvasCalls: newDrawing.entries.length, state: hash(newState), draw: hash(newDrawing.entries) });
      }

      const both = operation => { operation(oldGame); operation(newGame); };
      compare('initial');
      both(game => game.advance(2, fps));
      compare('idle');
      both(game => game.key('d'));
      both(game => game.advance(1, fps));
      both(game => game.keyUp('d'));
      compare('movement');
      both(game => game.key('f'));
      both(game => game.advance(2, fps));
      compare('fart');
      both(game => game.key('b'));
      both(game => game.advance(3, fps));
      compare('reveal');
      both(game => game.key(' '));
      both(game => game.advance(1, fps));
      both(game => game.keyUp(' '));
      compare('call');
      both(game => game.key('h'));
      both(game => game.advance(1, fps));
      compare('paused');
      both(game => game.key('h'));
      both(game => game.key('r', { shiftKey: true }));
      compare('restart');

      results.push({ scenario: scenario || 'ordinary', fps, hashes });
      console.log(`TRACE PASS ${scenario || 'ordinary'} ${fps}fps: ${hashes.length} identical state, HUD and drawing snapshots`);
    }
  }

  const snapshotCount = results.reduce((total, result) => total + result.hashes.length, 0);
  console.log(`Refactor equivalence PASS against ${baseline}: ${snapshotCount} state/HUD/canvas snapshots.`);
} finally {
  try {
    rmSync(snapshotDirectory, { recursive: true, force: true });
  } finally {
    if (clockDescriptor) Object.defineProperty(globalThis, 'performance', clockDescriptor);
    else delete globalThis.performance;
  }
}
