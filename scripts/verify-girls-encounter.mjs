import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { actionPose, advanceAction, FART_EMIT_TIME, startAction } from '../src/broichan-actions.js';
import {
  GIRLS_PROTOTYPE,
  GIRL_FUTURE_TRAITS,
  createGirlsEncounter,
  emitFart,
  gasTouchesGirl,
  gasVisibleDistance,
  girlsInPlayArea,
  legoRemaining,
  sweepLego,
  tryStartCuddle,
  updateGirls,
} from '../src/girls-encounter.js';
import { GIRLS_SCENARIOS, girlsScenario } from '../src/girls-scenario.js';
import { GIRL_PALETTES, drawGirl } from '../src/girls-renderer.js';

const ids = GIRLS_SCENARIOS.reading.girls.map(girl => girl.id);
assert.deepEqual(ids, ['elizabeth', 'julia', 'lucy']);
assert.deepEqual(Object.keys(GIRL_FUTURE_TRAITS), ids);
assert.equal(girlsScenario('missing'), GIRLS_SCENARIOS.reading);
assert.equal(GIRLS_SCENARIOS.reading.fartSupply, 3);
for (let first = 0; first < GIRLS_SCENARIOS.reading.girls.length; first += 1) {
  for (let second = first + 1; second < GIRLS_SCENARIOS.reading.girls.length; second += 1) {
    assert.ok(distance(GIRLS_SCENARIOS.reading.girls[first].spawn, GIRLS_SCENARIOS.reading.girls[second].spawn)
      > GIRLS_PROTOTYPE.girlRadius * 2, 'Girls must begin as separate physical actors.');
  }
}

const renderedColours = new Map();
for (const config of GIRLS_SCENARIOS.reading.girls) {
  const fills = [];
  const context = new Proxy({
    fillStyle: '', strokeStyle: '', font: '',
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, ellipse() {}, arc() {},
    fill() { fills.push(this.fillStyle); }, stroke() {}, fillRect() {}, roundRect() {},
    measureText: text => ({ width: text.length * 6 }), fillText() {},
  }, { get(target, key) { return key in target ? target[key] : () => {}; } });
  drawGirl(context, { girl: { ...config, x: 0, y: 0, facing: { x: 1, y: 0 }, mode: 'playing', speechRemaining: 0 }, time: 0 });
  renderedColours.set(config.id, fills);
  assert.ok(fills.includes(GIRL_PALETTES[config.id].clothing), `${config.id} must use her own readable palette.`);
}
assert.equal(new Set(ids.map(id => GIRL_PALETTES[id].clothing)).size, 3);

function compactConfig(overrides = {}) {
  return {
    id: 'test', label: 'test', instruction: 'test', fartSupply: 3, cuddleEnabled: false,
    cuddleGirlId: 'lucy', playerSpawn: { x: 0, y: 0 }, playerFacing: { x: 1, y: 0 },
    girls: ids.map((id, index) => ({ id, label: id, colour: '#fff', spawn: { x: 50 + index * 15, y: index * 5 }, exitDelay: 0 })),
    exitRoute: [{ x: 120, y: 0 }, { x: 160, y: 0 }],
    legoTub: { id: 'tub', label: 'tub', position: { x: -70, y: 0 }, radius: 24 },
    lego: [
      { id: 'one', colour: '#f00', position: { x: -30, y: -6 } },
      { id: 'two', colour: '#0f0', position: { x: -25, y: 6 } },
    ],
    ...overrides,
  };
}

const open = createGirlsEncounter(compactConfig());
const startPositions = open.girls.map(girl => ({ x: girl.x, y: girl.y }));
assert.equal(girlsInPlayArea(open), 3);
assert.equal(legoRemaining(open), 2);
const direction = { x: 1, y: 0 };
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], []), true);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, { x: -1, y: 0 }, open.girls[0], []), false);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], [{ type: 'rect', x: 24, y: -20, width: 2, height: 40 }]), false);
assert.ok(gasVisibleDistance({ x: 0, y: 0 }, direction, [{ type: 'rect', x: 48, y: -20, width: 4, height: 40 }]) < 48,
  'The visible cloud must stop before a solid wall or furniture obstacle.');
const gas = emitFart(open, { origin: { x: 0, y: 0 }, direction, solids: [] });
assert.equal(gas.emitted, true);
assert.equal(gas.affected.length, 3, 'One genuinely covering cloud may affect all three girls.');
assert.equal(open.fartSupply, 2);
assert.equal(open.gasClouds[0].maxDistance, GIRLS_PROTOTYPE.fartRange);
assert.ok(open.girls.every(girl => girl.mode === 'reacting'));
const durationEncounter = createGirlsEncounter(compactConfig());
emitFart(durationEncounter, { origin: { x: 0, y: 0 }, direction, solids: [] });
updateGirls(durationEncounter, GIRLS_PROTOTYPE.fartDuration - 0.01,
  { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.equal(durationEncounter.gasClouds.length, 1, 'The gas must remain visible for its configured duration.');
updateGirls(durationEncounter, 0.02,
  { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.equal(durationEncounter.gasClouds.length, 0, 'The gas must expire instead of lingering indefinitely.');
const visibleReaction = createGirlsEncounter(compactConfig());
emitFart(visibleReaction, { origin: { x: 0, y: 0 }, direction, solids: [] });
const reactionStart = visibleReaction.girls.map(girl => ({ x: girl.x, y: girl.y }));
updateGirls(visibleReaction, GIRLS_PROTOTYPE.reactionDuration / 2, { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.deepEqual(visibleReaction.girls.map(girl => ({ x: girl.x, y: girl.y })), reactionStart,
  'Reaction must be visible before departure.');
for (let frame = 0; frame < 600 && girlsInPlayArea(open); frame += 1) {
  updateGirls(open, 1 / 60, { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
}
assert.equal(girlsInPlayArea(open), 0, 'Girls must physically complete their departure route.');
assert.ok(open.girls.every((girl, index) => distance(girl, startPositions[index]) > 50));

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

const blocked = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 }],
}));
emitFart(blocked, { origin: { x: 0, y: 0 }, direction, solids: [] });
for (let frame = 0; frame < 90; frame += 1) updateGirls(blocked, 1 / 60, {
  player: { x: 74, y: 0, radius: 14 }, solids: [], isWalkable: () => true,
});
assert.equal(blocked.girls[0].waitingForRoute, true, 'A blocked departure must wait visibly.');
const blockedPosition = { x: blocked.girls[0].x, y: blocked.girls[0].y };
for (let frame = 0; frame < 240 && girlsInPlayArea(blocked); frame += 1) updateGirls(blocked, 1 / 60, {
  player: { x: -200, y: 0, radius: 14 }, solids: [], isWalkable: () => true,
});
assert.equal(girlsInPlayArea(blocked), 0, 'The departure must recover when its route clears.');
assert.ok(distance(blocked.girls[0], blockedPosition) > 50);

const solidBlocked = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 }],
}));
solidBlocked.girls[0].mode = 'leaving';
updateGirls(solidBlocked, 0.25, {
  player: { x: -200, y: 0, radius: 14 },
  solids: [{ type: 'rect', x: 58, y: -30, width: 5, height: 60 }],
  isWalkable: () => true,
});
assert.equal(solidBlocked.girls[0].x, 50, 'A departing girl must not walk through solid geometry.');
assert.equal(solidBlocked.girls[0].waitingForRoute, true);

const missed = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: GIRLS_PROTOTYPE.fartRange + 40, y: 0 } }],
}));
assert.deepEqual(emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] }).affected, []);
assert.equal(missed.girls[0].mode, 'playing', 'A girl outside the cloud must not react.');
emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] });
emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] });
assert.equal(emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] }).emitted, false,
  'The finite supply must reject a fourth use.');

for (const girlId of ids) {
  const cuddle = createGirlsEncounter(compactConfig({ cuddleEnabled: true, cuddleGirlId: girlId }));
  const girl = cuddle.girls.find(candidate => candidate.id === girlId);
  const player = { x: girl.x - 20, y: girl.y, radius: 14 };
  assert.equal(tryStartCuddle(cuddle, player, girlId), true, `${girlId} should be able to cuddle Broichan.`);
  assert.equal(cuddle.cuddledBy, girlId);
  const released = emitFart(cuddle, { origin: { x: player.x, y: player.y }, direction: { x: -1, y: 0 }, solids: [] });
  assert.ok(released.affected.some(candidate => candidate.id === girlId));
  assert.equal(cuddle.cuddledBy, null, `${girlId} must release Broichan when reached by the fart.`);
}
const emptyCuddle = createGirlsEncounter(compactConfig({ cuddleEnabled: true, fartSupply: 0 }));
assert.equal(tryStartCuddle(emptyCuddle, { x: emptyCuddle.girls[2].x, y: emptyCuddle.girls[2].y }, 'lucy'), false,
  'A cuddle cannot begin without an available escape.');

for (const fps of [30, 60, 120]) {
  const sweep = createGirlsEncounter(compactConfig());
  for (const girl of sweep.girls) { girl.mode = 'left'; girl.leftPlayArea = true; }
  const player = { x: 0, y: 0, radius: 14, facing: { x: 1, y: 0 } };
  assert.equal(sweepLego(sweep, { player, pose: { kind: 'idle', sweep: 1 }, dt: 1, solids: [] }), 0);
  assert.equal(sweepLego(sweep, { player, pose: actionPose(startAction('sweep', player)), dt: 1, solids: [] }), 0,
    'Starting T is not yet its active sweep window.');
  for (const girl of sweep.girls) { girl.mode = 'playing'; girl.leftPlayArea = false; }
  assert.equal(sweepLego(sweep, { player, pose: { kind: 'sweep', sweep: 1 }, dt: 1, solids: [] }), 0,
    'Lego cannot be tidied while the girls remain in the play area.');
  for (const girl of sweep.girls) { girl.mode = 'left'; girl.leftPlayArea = true; }
  let action = startAction('sweep', player);
  for (let frame = 0; frame < fps * 10 && legoRemaining(sweep); frame += 1) {
    action = advanceAction(action, 1 / fps).action ?? startAction('sweep', player);
    sweepLego(sweep, { player, pose: actionPose(action), dt: 1 / fps, solids: [] });
  }
  assert.equal(legoRemaining(sweep), 0, `${fps} fps must allow repeated physical sweeps to finish.`);
  assert.equal(sweep.complete, true);
}

const incremental = createGirlsEncounter(compactConfig());
for (const girl of incremental.girls) { girl.mode = 'left'; girl.leftPlayArea = true; }
const sweepPlayer = { x: 0, y: 0, radius: 14, facing: { x: 1, y: 0 } };
const initialLego = incremental.lego.map(piece => ({ x: piece.x, y: piece.y }));
assert.ok(sweepLego(incremental, { player: sweepPlayer, pose: { kind: 'sweep', sweep: 1 }, dt: 0.1, solids: [] }) > 0);
assert.equal(legoRemaining(incremental), 2, 'One short active sweep must move, not teleport, the Lego.');
assert.ok(incremental.lego.some((piece, index) => distance(piece, initialLego[index]) > 0));
const collisionStopped = createGirlsEncounter(compactConfig());
for (const girl of collisionStopped.girls) { girl.mode = 'left'; girl.leftPlayArea = true; }
const beforeBlockedSweep = { x: collisionStopped.lego[0].x, y: collisionStopped.lego[0].y };
sweepLego(collisionStopped, {
  player: sweepPlayer, pose: { kind: 'sweep', sweep: 1 }, dt: 0.2,
  solids: [{ type: 'rect', x: -42, y: -20, width: 7, height: 40 }],
});
assert.deepEqual({ x: collisionStopped.lego[0].x, y: collisionStopped.lego[0].y }, beforeBlockedSweep,
  'Lego must stop instead of entering solid geometry.');

// Run the real game input/update path for F, pause, telemetry and restart.
async function gameHarness(search = '?scenario=girls') {
  const drawing = new Proxy({}, { get: () => () => {} });
  const elements = new Map();
  const listeners = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, style: {}, dataset: {}, textContent: '', value: '', disabled: false,
      classList: { toggle() {} }, setAttribute() {}, focus() {}, blur() {},
      addEventListener(type, callback) { this.listeners[type] = callback; }, listeners: {},
      getContext: () => drawing, getBoundingClientRect: () => ({ width: 1000, height: 800 }),
    });
    return elements.get(id);
  };
  element('#controls-panel').hidden = true;
  const gameUrl = new URL('../src/game.js', import.meta.url);
  const original = readFileSync(gameUrl, 'utf8');
  const importPattern = /^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];\n/gm;
  const bindings = {};
  for (const match of original.matchAll(importPattern)) {
    const exports = await import(new URL(match[2].split('?')[0], gameUrl));
    for (const name of match[1].replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean)) {
      const [imported, local = imported] = name.split(/\s+as\s+/);
      bindings[local] = exports[imported];
    }
  }
  const sandbox = vm.createContext({
    ...bindings, Math, URLSearchParams, performance: { now: () => 0 }, requestAnimationFrame() {},
    window: { location: { search }, addEventListener: (type, callback) => listeners.set(type, callback),
      localStorage: { getItem: () => null, setItem() {} } },
    document: { querySelector: element, querySelectorAll: () => [] },
  });
  vm.runInContext(original.replace(importPattern, ''), sandbox);
  const run = source => vm.runInContext(source, sandbox);
  const key = name => listeners.get('keydown')({ key: name, code: `Key${name.toUpperCase()}`, repeat: false,
    target: { tagName: 'CANVAS' }, preventDefault() {} });
  const keyUp = name => listeners.get('keyup')({ key: name, code: `Key${name.toUpperCase()}`,
    target: { tagName: 'CANVAS' }, preventDefault() {} });
  return { run, key, keyUp, element };
}

const game = await gameHarness();
assert.deepEqual(JSON.parse(game.run('JSON.stringify(state.girls.girls.map(g=>g.id))')), ids);
assert.equal(game.run(`(() => {
  const encounter = state.girls;
  state.girls = null;
  const probes = [
    { point: girlsConfig.playerSpawn, radius: state.player.radius },
    ...girlsConfig.girls.map(girl => ({ point: girl.spawn, radius: encounter.girls[0].radius })),
    ...girlsConfig.lego.map(piece => ({ point: piece.position, radius: encounter.lego[0].radius })),
    ...girlsConfig.exitRoute.map(point => ({ point, radius: encounter.girls[0].radius })),
  ];
  const clear = probes.every(({ point, radius }) => canStandAt(point.x, point.y, radius));
  state.girls = encounter;
  return clear;
})()`), true, 'All authored actor, Lego and route points must be on clear default-layout floor.');
assert.equal(game.run('state.debugTimerFrozen'), true);
assert.equal(game.run('state.looseItems.length'), 0, 'Scenario Lego must not enter mouth-item ownership.');
assert.equal(game.run('canStandAt(state.girls.girls[1].x, state.girls.girls[1].y, state.player.radius)'), false,
  'The real player collision path must treat girls as physical actors.');
game.run('updateHud()');
assert.equal(game.element('#girls-readout').dataset.girlIds, 'elizabeth,julia,lucy');
game.key('f');
game.run(`update(${FART_EMIT_TIME + 0.01})`);
assert.equal(game.run('state.girls.fartSupply'), 2, 'The real F input must emit exactly once.');
const pausedAt = game.run('state.animationTime');
game.run('controlsPanel.hidden=false; update(1)');
assert.equal(game.run('state.animationTime'), pausedAt, 'Controls must pause the real encounter update.');
game.run('controlsPanel.hidden=true');
game.key('r');
assert.equal(game.run('state.girls.fartSupply'), 3, 'R must restore the encounter supply.');
assert.equal(game.run('state.girls.girls.every(g=>g.mode==="playing")'), true);

const cancelledGame = await gameHarness();
cancelledGame.key('f');
cancelledGame.run(`update(${FART_EMIT_TIME / 2})`);
cancelledGame.key('w');
cancelledGame.run(`update(${FART_EMIT_TIME})`);
cancelledGame.keyUp('w');
assert.equal(cancelledGame.run('state.girls.fartSupply'), 3,
  'Movement before the emission moment must cancel F without spending supply.');

console.log('Girls encounter PASS: three actors, distinct rendering, physical gas/route/cuddle rules, finite supply, frame-independent Lego sweeping, DOM telemetry, pause and restart.');
