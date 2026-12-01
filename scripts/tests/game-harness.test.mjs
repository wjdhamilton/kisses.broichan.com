import assert from 'node:assert/strict';
import { gameHarness } from '../lib/game-harness.mjs';

const hostRandom = Math.random;
const storage = new Map([['kisses-movement-tuning-v3', JSON.stringify({ woodFriction: 1, lornaEnabled: false })]]);
const first = await gameHarness('', { storage, seed: 1 });
const second = await gameHarness('', { seed: 1 });
assert.equal(first.run('tuning.woodFriction'), 1);
assert.equal(second.run('tuning.woodFriction'), 3.35, 'Settings cannot leak between harnesses.');
assert.notEqual(first.listeners, second.listeners);
assert.notEqual(first.element('#controls-panel'), second.element('#controls-panel'));
first.run('globalThis.testLeak=true; state.player.x=-123; heldKeys.add("d"); navigationStaticCache.set("test",false)');
assert.equal(second.run('typeof globalThis.testLeak'), 'undefined');
assert.notEqual(second.run('state.player.x'), -123);
assert.equal(second.run('heldKeys.has("d") || navigationStaticCache.has("test")'), false,
  'Compiled game reuse cannot share mutable game, input or navigation state.');
const input = 'globalThis.counter=(globalThis.counter??0)+1; globalThis.counter';
assert.equal(first.run(input), 1);
assert.equal(second.run(input), 1, 'Cached input compilation must run against its own context.');
assert.equal(first.run(input), 2);
first.run('setControlsOpen(true)');
assert.equal(first.element('#controls-panel').hidden, false);
assert.equal(second.element('#controls-panel').hidden, true);
second.run('updateHud(); updateHud()');
assert.equal(second.element('#carried-indicator').classList.contains('is-empty'), true,
  'Repeated HUD updates preserve native forced classList.toggle semantics.');
assert.equal(second.element('#debug-timer-toggle').classList.contains('is-frozen'), second.run('state.debugTimerFrozen'));

const rolls = game => game.json('({girls:Array.from({length:8},()=>state.girls.random()),cats:Array.from({length:8},()=>state.cats.random())})');
const firstRolls = rolls(first);
assert.deepEqual(firstRolls, rolls(second), 'Imported actor defaults use explicit reproducible streams.');
first.run('resetGame()');
assert.deepEqual(rolls(first), firstRolls, 'Restart creates fresh streams as well as fresh actor state.');
const otherSeed = await gameHarness('', { seed: 2 });
assert.notDeepEqual(rolls(otherSeed), firstRolls, 'Different explicit seeds exercise different random choices.');
assert.equal(Math.random, hostRandom, 'Random injection never changes host Math or other games.');

const qaFirst = await gameHarness('?scenario=grandma-pa', { seed: 1 });
const qaOther = await gameHarness('?scenario=grandma-pa', { seed: 2 });
assert.deepEqual(rolls(qaFirst), rolls(qaOther), 'Production QA-configured streams remain authoritative.');
qaFirst.key('d');
assert.equal(qaFirst.run('heldKeys.has("d")'), true);
assert.equal(qaOther.run('heldKeys.has("d")'), false);
qaFirst.keyUp('d');
assert.equal(qaFirst.run('heldKeys.has("d")'), false);
// Listen after startup: a later capture handler still runs before game input,
// and neither registration replaces the game's own audio or movement handlers.
qaFirst.run(`globalThis.keyTrace = [];
  const originalUnlock = unlockGameAudio;
  unlockGameAudio = () => { keyTrace.push('audio'); originalUnlock(); };
  window.addEventListener('keydown', () => keyTrace.push(heldKeys.has('d')), true);
  window.addEventListener('keydown', () => keyTrace.push(heldKeys.has('d')));`);
qaFirst.key('d');
assert.deepEqual(qaFirst.json('keyTrace'), ['audio', false, true]);
qaFirst.keyUp('d');
const soundToggle = qaFirst.element('#sound-toggle');
let observedMute;
soundToggle.addEventListener('click', () => { observedMute = qaFirst.run('choir.muted'); });
const previousMute = qaFirst.run('choir.muted');
soundToggle.listeners.click();
assert.equal(observedMute, !previousMute, 'Adding a button observer preserves the original click handler.');
const scripted = [0.1, 0.8];
const james = await gameHarness('?scenario=james', { random: () => scripted.shift() ?? 0.9 });
assert.equal(james.run('Math.random()'), 0.1);
assert.equal(james.run('Math.random()'), 0.8);
await assert.rejects(gameHarness('', { seed: -1 }), /unsigned 32-bit/);
console.log('Game harness PASS: cached compilation with isolated state, DOM, storage, input and navigation; reproducible actor defaults and restart; preserved production QA and scripted RNGs.');

const restartShortcut=await gameHarness('?stage=lego&story=off');
restartShortcut.run('globalThis.playerBeforeShortcut=state.player');
for(const key of ['r','R'])restartShortcut.key(key);
assert.equal(restartShortcut.run('state.player===playerBeforeShortcut'),true,'Plain R/Caps Lock cannot replace ordinary play.');
restartShortcut.key('R',{shiftKey:true,repeat:true});
assert.equal(restartShortcut.run('state.player===playerBeforeShortcut'),true,'Held-key repeat cannot restart.');
restartShortcut.key('Shift');restartShortcut.key('R',{shiftKey:true});restartShortcut.keyUp('R');restartShortcut.keyUp('Shift');
assert.equal(restartShortcut.run('state.player===playerBeforeShortcut'),false,'Actual Shift+R starts a fresh selected-stage run.');
assert.equal(restartShortcut.run('heldKeys.size'),0,'Restart cannot leave Shift/sprint held.');

restartShortcut.run(`globalThis.diagnosticSnapshots=0;
  state.family.toJSON=()=>{diagnosticSnapshots++;return {diagnostic:'actual failure snapshot'}};`);
restartShortcut.until('true',0);
assert.equal(restartShortcut.run('diagnosticSnapshots'),0,'Successful waits do not serialize failure diagnostics.');
assert.throws(()=>restartShortcut.until('false',0),/Game did not reach false;.*actual failure snapshot/,
  'A failed wait still fails with its predicate and real state snapshot.');
assert.equal(restartShortcut.run('diagnosticSnapshots'),1,'A failed wait takes its diagnostic snapshot exactly once.');
