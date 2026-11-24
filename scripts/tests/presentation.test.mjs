import assert from 'node:assert/strict';
import { mountGameInput } from '../../src/game-input.js';
import { createGameHud } from '../../src/game-hud.js';
import { createGirlsEncounter } from '../../src/girls-encounter.js';
import { createCatSystem } from '../../src/cat-system.js';
import { createFamily } from '../../src/family-system.js';

// These fixtures cover presentation contracts. Existing verification scripts
// continue to exercise the actual game, input callbacks and update loop together.
function element(dataset = {}) {
  const listeners = new Map(), attributes = new Map(), classes = new Set();
  return {
    dataset, attributes, listeners, hidden: true, disabled: false, value: '', checked: false,
    textContent: '', style: {}, blurred: false, capturedPointer: null,
    classList: {
      contains: name => classes.has(name),
      toggle(name, force = !classes.has(name)) {
        if (force) classes.add(name); else classes.delete(name);
        return force;
      },
    },
    setAttribute: (name, value) => attributes.set(name, String(value)),
    addEventListener: (name, callback, options) => listeners.set(name, { callback, options }),
    fire(name, options = {}) {
      const event = { type: name, key: '', code: '', repeat: false, target: { tagName: 'CANVAS' },
        defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...options };
      assert.ok(listeners.has(name), `Missing ${name} listener.`);
      listeners.get(name).callback(event);
      return event;
    },
    blur() { this.blurred = true; },
    setPointerCapture(id) { this.capturedPointer = id; },
  };
}

function inputFixture() {
  let state = { player: { action: null }, cameraZoom: 1 }, editingFurniture = false, storyPaused = false;
  const calls = [];
  const record = name => (...args) => calls.push([name, ...args]);
  const runtime = { window: element(), canvas: element(), controlsPanel: element(),
    barkKey: 'v', heldKeys: new Set(), movementPresses: new Map(), tuning: { woodFriction: 3.35 },
    actionButtons: ['bumtache', 'sweep', 'fart'].map(dogAction => element({ dogAction })),
    get state() { return state; }, get editingFurniture() { return editingFurniture; },
    get storyPaused() { return storyPaused; },
    normaliseKey: key => ['w', 'a', 's', 'd'].includes(key.toLowerCase()) ? key.toLowerCase() : null,
    choir: { stop: record('choir.stop') }, broichanCall: { stop: record('broichanCall.stop') },
  };
  for (const name of ['soundToggle', 'restartButton', 'dropButton', 'debugTimerToggle', 'woodFrictionInput',
    'jamesToleranceSecondsInput', 'lornaEnabledInput', 'controlsToggle', 'controlsClose', 'infoToggle', 'missionHintButton']) {
    runtime[name] = element();
  }
  for (const name of ['beginPlayerJump', 'useDogAction', 'cancelDogActionPress',
    'performCharacterAction', 'beginMovementPress', 'resetGame', 'dropCarriedItem',
    'toggleInfoPanels', 'endMovementPress', 'cancelCharacterAction', 'setCameraZoom', 'clearMovementKeys',
    'cancelTapSteps', 'toggleCharacterSound', 'toggleDebugTimer', 'saveTuning', 'updateHud',
    'setJamesToleranceSeconds', 'setLornaEnabled', 'requestMissionHint']) runtime[name] = record(name);
  runtime.setControlsOpen = open => { calls.push(['setControlsOpen', open]); runtime.controlsPanel.hidden = !open; };
  const moveButton = element({ key: 'w' });
  runtime.document = { querySelectorAll: selector => {
    if (selector === '[data-hoover-key]') return [];
    assert.equal(selector, '.move-button'); return [moveButton];
  } };
  mountGameInput(runtime);
  return { runtime, calls, moveButton, setState: next => { state = next; },
    setEditing: next => { editingFurniture = next; }, setStoryPaused: next => { storyPaused = next; },
    clear: () => { calls.length = 0; } };
}

for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA']) {
  const fixture = inputFixture(), { runtime, calls } = fixture;
  runtime.controlsPanel.hidden = false;
  for (const key of ['w', 'f', 'r', 'q', 'c', ' ']) {
    const event = runtime.window.fire('keydown', { key, shiftKey:key==='r', code: key === ' ' ? 'Space' : '', target: { tagName } });
    assert.equal(event.defaultPrevented, false, 'Settings form keys retain native behavior while paused.');
  }
  assert.deepEqual(calls, []);
  runtime.window.fire('keydown', { key: 'h', target: { tagName } });
  assert.deepEqual(calls, [['setControlsOpen', false]], 'H closes controls even when a form has focus.');
  runtime.controlsPanel.hidden = false; fixture.clear();
  runtime.window.fire('keydown', { key: 'Escape', target: { tagName } });
  assert.deepEqual(calls, [['setControlsOpen', false]]);
}

{
  const { runtime, calls } = inputFixture();
  const down = runtime.window.fire('keydown', { key: ' ', code: 'Space', target: { tagName: 'BUTTON' } });
  assert.equal(down.defaultPrevented, true, 'During play Space belongs to Broichan even with help-button focus.');
  assert.equal(runtime.heldKeys.has('space'), true);
  runtime.window.fire('keydown', { key: ' ', code: 'Space', repeat: true, target: { tagName: 'BUTTON' } });
  runtime.window.fire('keydown', { key: ' ', code: 'Space', target: { tagName: 'BUTTON' } });
  assert.deepEqual(calls, [['beginPlayerJump']], 'Space jumps on the first keydown; repeat and duplicate events cannot retrigger it.');
  const up = runtime.window.fire('keyup', { key: ' ', code: 'Space' });
  assert.equal(up.defaultPrevented, true); assert.equal(runtime.heldKeys.has('space'), false);
  assert.deepEqual(calls, [['beginPlayerJump']], 'Space release cannot jump or sniff.');
  runtime.controlsPanel.hidden = false;
  const paused = runtime.window.fire('keydown', { key: ' ', code: 'Space', target: { tagName: 'BUTTON' } });
  assert.equal(paused.defaultPrevented, false, 'Space can operate a focused native button in paused controls.');
  assert.deepEqual(calls, [['beginPlayerJump']]);
  const pausedUp = runtime.window.fire('keyup', { key: ' ', code: 'Space', target: { tagName: 'BUTTON' } });
  assert.equal(pausedUp.defaultPrevented, false);
  assert.deepEqual(calls, [['beginPlayerJump']], 'A paused release has no gameplay callback.');
}

{
  const fixture = inputFixture(), { runtime, calls } = fixture;
  const down = runtime.window.fire('keydown', { key: 'c', code: 'KeyC', target: { tagName: 'BUTTON' } });
  assert.equal(down.defaultPrevented, true, 'During play C belongs to Broichan even with help-button focus.');
  assert.equal(runtime.heldKeys.has('c'), true);
  runtime.window.fire('keydown', { key: 'C', code: 'KeyC', repeat: true });
  runtime.window.fire('keydown', { key: 'c', code: 'KeyC' });
  assert.deepEqual(calls, [['useDogAction']], 'C begins sniff/search immediately and only once per press.');
  const up = runtime.window.fire('keyup', { key: 'c', code: 'KeyC' });
  assert.equal(up.defaultPrevented, true); assert.equal(runtime.heldKeys.has('c'), false);
  assert.deepEqual(calls, [['useDogAction'], ['cancelDogActionPress']],
    'C release cancels an unfinished contextual call without another search or jump.');
  fixture.clear(); fixture.setStoryPaused(true);
  for (const [key, code] of [['c', 'KeyC'], [' ', 'Space']]) {
    runtime.window.fire('keydown', { key, code });
    runtime.heldKeys.add(key === 'c' ? 'c' : 'space');
    runtime.window.fire('keyup', { key, code });
  }
  assert.deepEqual(calls, [['cancelDogActionPress']],
    'Story panels suppress jump/search while still cancelling a released contextual call.');
  assert.equal(runtime.heldKeys.has('c'), false); assert.equal(runtime.heldKeys.has('space'), false);
  fixture.clear(); fixture.setStoryPaused(false); runtime.controlsPanel.hidden = false;
  runtime.window.fire('keydown', { key: 'c', code: 'KeyC' });
  assert.deepEqual(calls, [], 'C cannot search while controls pause gameplay.');
}

{
  const fixture = inputFixture(), { runtime, calls } = fixture;
  for (const [key, kind] of [['b', 'bumtache'], ['t', 'sweep'], ['f', 'fart']]) {
    runtime.window.fire('keydown', { key }); runtime.window.fire('keydown', { key, repeat: true });
    assert.deepEqual(calls.at(-1), ['performCharacterAction', kind, { held: kind === 'sweep' }]);
    runtime.window.fire('keyup', { key });
  }
  assert.equal(calls.length, 3);
  fixture.clear();
  for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
    for (const [key, code] of [['w', 'KeyW'], ['c', 'KeyC'], [' ', 'Space']]) {
      const event = runtime.window.fire('keydown', { key, code, [modifier]: true });
      assert.equal(event.defaultPrevented, false, 'Modified shortcuts retain their native action.');
    }
  }
  assert.deepEqual(calls, []);
  assert.equal(runtime.heldKeys.size, 0, 'Modified C/Space shortcuts cannot latch gameplay keys.');
  runtime.movementPresses.set('w', { eligible: true });
  runtime.window.fire('keydown', { key: 'Shift' });
  assert.equal(runtime.heldKeys.has('shift'), true); assert.equal(runtime.movementPresses.get('w').eligible, false);
  runtime.window.fire('keyup', { key: 'Shift' }); assert.equal(runtime.heldKeys.has('shift'), false);
  runtime.window.fire('keydown', { key: 'W' }); runtime.window.fire('keyup', { key: 'W' });
  assert.deepEqual(calls, [['beginMovementPress', 'w'], ['endMovementPress', 'w']]);
  fixture.clear();
  for (const key of ['q', 'h', 'i']) {
    runtime.window.fire('keydown', { key }); runtime.window.fire('keydown', { key, repeat: true });
  }
  assert.deepEqual(calls, [['dropCarriedItem'], ['setControlsOpen', true], ['toggleInfoPanels']]);
  fixture.clear();
  for (const options of [{key:'r'},{key:'R'},{key:'R',shiftKey:true,repeat:true},
    {key:'R',shiftKey:true,metaKey:true},{key:'R',shiftKey:true,ctrlKey:true}])
    runtime.window.fire('keydown',options);
  assert.deepEqual(calls,[],'Plain R, Caps Lock, repeat and browser shortcuts cannot restart play.');
  runtime.window.fire('keydown',{key:'R',shiftKey:true});
  assert.deepEqual(calls,[['resetGame']],'Only an initial Shift+R restarts.');
}

{
  const fixture = inputFixture(), { runtime, calls } = fixture;
  const oldState = { player: { action: { kind: 'sweep', held: true } }, cameraZoom: 1 };
  fixture.setState(oldState);
  fixture.setState({ player: { action: null }, cameraZoom: 2 });
  runtime.window.fire('keyup', { key: 't' });
  assert.deepEqual(calls, [], 'Replacing state removes the old held action from keyup handling.');
  fixture.setState({ player: { action: { kind: 'sweep', held: true } }, cameraZoom: 2 });
  runtime.window.fire('keyup', { key: 't' });
  assert.deepEqual(calls, [['cancelCharacterAction']], 'Keyup reads the replacement state rather than a captured initial state.');
  fixture.clear();
  assert.equal(runtime.canvas.listeners.get('wheel').options.passive, false);
  runtime.canvas.fire('wheel', { deltaY: 0 });
  assert.deepEqual(calls, [['setCameraZoom', 2]], 'Wheel input uses the replacement camera zoom.');
  fixture.clear(); runtime.controlsPanel.hidden = false;
  assert.equal(runtime.canvas.fire('wheel', { deltaY: 120 }).defaultPrevented, false);
  assert.deepEqual(calls, [], 'Paused controls do not change camera zoom.');
  runtime.controlsPanel.hidden = true; fixture.setEditing(true);
  runtime.window.fire('keydown', { key: 'w' }); runtime.window.fire('keyup', { key: 't' });
  runtime.heldKeys.add('c'); runtime.heldKeys.add('space');
  runtime.window.fire('blur'); runtime.canvas.fire('wheel', { deltaY: 120 });
  assert.deepEqual(calls, [['cancelDogActionPress']], 'Editor blur cancels unfinished calls while suppressing gameplay actions.');
  assert.equal(runtime.heldKeys.has('c'), false); assert.equal(runtime.heldKeys.has('space'), false);
  fixture.clear(); fixture.setEditing(false); runtime.window.fire('blur');
  assert.deepEqual(calls, [['cancelDogActionPress'], ['clearMovementKeys'], ['cancelTapSteps'], ['cancelCharacterAction'], ['choir.stop'], ['broichanCall.stop']]);
  assert.equal(oldState.player.action.held, true);
}

{
  const fixture = inputFixture(), { runtime, calls, moveButton } = fixture;
  runtime.actionButtons[1].fire('click');
  assert.deepEqual(calls, [['performCharacterAction', 'sweep']]); assert.equal(runtime.actionButtons[1].blurred, true);
  fixture.clear();
  moveButton.fire('pointerdown', { pointerId: 12 }); moveButton.fire('pointerup');
  moveButton.fire('pointercancel'); moveButton.fire('pointerleave');
  assert.equal(moveButton.capturedPointer, 12);
  assert.deepEqual(calls, [['beginMovementPress', 'w'], ['endMovementPress', 'w', true],
    ['endMovementPress', 'w', false], ['endMovementPress', 'w', false]]);
  fixture.clear(); runtime.woodFrictionInput.value = '8'; runtime.woodFrictionInput.fire('input');
  assert.equal(runtime.tuning.woodFriction, 6); assert.deepEqual(calls, [['saveTuning'], ['updateHud']]);
  fixture.clear(); runtime.woodFrictionInput.value = '0.1'; runtime.woodFrictionInput.fire('input');
  assert.equal(runtime.tuning.woodFriction, 0.25);
  fixture.clear(); runtime.woodFrictionInput.value = 'not a number'; runtime.woodFrictionInput.fire('input');
  assert.equal(runtime.tuning.woodFriction, 0.25); assert.deepEqual(calls, []);
  runtime.jamesToleranceSecondsInput.value = '45'; runtime.jamesToleranceSecondsInput.fire('change');
  runtime.lornaEnabledInput.checked = true; runtime.lornaEnabledInput.fire('change');
  for (const name of ['soundToggle', 'restartButton', 'dropButton', 'debugTimerToggle', 'controlsToggle',
    'controlsClose', 'infoToggle', 'missionHintButton']) runtime[name].fire('click');
  assert.deepEqual(calls.map(([name, ...args]) => [name, ...args.map(argument => argument?.type === 'click' ? 'click' : argument)]),
    [['setJamesToleranceSeconds', 45], ['setLornaEnabled', true], ['toggleCharacterSound', 'click'],
      ['resetGame', 'click'], ['dropCarriedItem', 'click'], ['toggleDebugTimer', 'click'],
      ['setControlsOpen', true], ['setControlsOpen', false], ['toggleInfoPanels', 'click'], ['requestMissionHint', 'click']]);
}

function hudState() {
  return { status: 'playing', message: 'First state', originalItemCount: 5, tolerance: 42.2,
    toleranceDrainRate: 1.5, cameraZoom: 1.25, debugTimerFrozen: false,
    player: { x: 12, y: 34, carryingId: 'book', action: null, impactRecovery: 0 },
    looseItems: [{ id: 'book', label: 'Book', state: 'carried' }, { id: 'mug', label: 'Mug', state: 'loose' },
      { id: 'shoe', label: 'Shoe', state: 'loose' }, { id: 'towel', label: 'Towel', state: 'stored' }],
    girls: createGirlsEncounter({ id: 'presentation', hudTitle: 'THE GIRLS', random: () => 0.5,
      girls: [{ id: 'lucy', label: 'Lucy', spawn: { x: 20, y: 20 }, roomItems: 0 }],
      lego: [{ id: 'block', position: { x: 10, y: 10 } }] }),
    cats: createCatSystem({ deterministic: true, cats: [{ id: 'dusky', label: 'Dusky', spawn: { x: 30, y: 30 } }] }),
    family: null, james: { mode: 'lounging', x: 10, y: 11, completedCount: 0, milestones: {} },
    furnitureRestoration: { jobs: [{ restored: true }, { restored: false }] },
    livingRoomMission: { phase: 'furniture', hint: 'Find James', hintLevel: 0, complete: false,
      remainingItems: 3, itemIds: ['book', 'mug', 'shoe'] },
  };
}

function hudFixture() {
  let state = hudState(), editingFurniture = false, jamesEncounter = { label: 'First practice start' }, locked = false;
  const calls = { required: 0, completed: 0, remaining: 0, furniture: 0, locked: 0, icons: [], clears: [] };
  const runtime = { scenario: 'james', jamesPressureMode: false, tuning: { lornaEnabled: true, woodFriction: 3.35 },
    actionButtons: ['bumtache', 'sweep', 'fart'].map(dogAction => element({ dogAction })),
    get state() { return state; }, get editingFurniture() { return editingFurniture; },
    get jamesEncounter() { return jamesEncounter; },
    requiredItems: () => { calls.required += 1; return state.looseItems; },
    completedItems: () => { calls.completed += 1; return state.looseItems.filter(item => item.state === 'stored'); },
    girlsRemainingItems: () => { calls.remaining += 1; return state.looseItems.filter(item => item.state !== 'stored').length
      + (state.girls?.lego.filter(piece => !piece.tidy).length ?? 0); },
    furnitureRemaining: () => { calls.furniture += 1; return state.furnitureRestoration?.jobs.filter(job => !job.restored).length ?? 0; },
    playerControlLocked: () => { calls.locked += 1; return locked; },
    drawCarriedItemIcon: item => calls.icons.push(item.id), carriedIcon: { width: 32, height: 32 },
    carriedIconContext: { clearRect: (...args) => calls.clears.push(args) },
  };
  for (const name of ['missionStrip', 'missionTitle', 'missionHint', 'missionHintButton', 'controlsPanel',
    'characterReadout', 'familyReadout', 'girlsReadout', 'catsReadout', 'jamesReadout', 'toleranceValue',
    'toleranceTitle', 'woodFrictionValue', 'woodFrictionInput', 'toleranceFill', 'toleranceNote', 'debugTimerToggle',
    'progressValue', 'cameraZoomOutput', 'statusText', 'carriedIndicator', 'carriedName', 'dropButton']) runtime[name] = element();
  const hud = createGameHud(runtime);
  return { runtime, calls, hud, setState: next => { state = next; }, setEditing: next => { editingFurniture = next; },
    setEncounter: next => { jamesEncounter = next; }, setLocked: next => { locked = next; } };
}

{
  const fixture = hudFixture(), { hud, runtime, calls } = fixture;
  const original = JSON.stringify(runtime.state);
  hud.updateHud();
  assert.equal(runtime.progressValue.textContent, '2 / 7');
  assert.equal(runtime.toleranceValue.textContent, '43%'); assert.equal(runtime.toleranceFill.style.width, '42.2%');
  assert.equal(runtime.cameraZoomOutput.textContent, '125%'); assert.equal(runtime.statusText.textContent, 'First state');
  assert.equal(runtime.missionStrip.hidden, false); assert.equal(runtime.missionHint.textContent, 'Find Master');
  assert.equal(runtime.girlsReadout.dataset.droppedItemsRemaining, '3');
  assert.equal(runtime.catsReadout.dataset.groundedCats, '1');
  assert.match(runtime.jamesReadout.textContent, /First practice start/);
  assert.equal(runtime.carriedName.textContent, 'Book'); assert.equal(runtime.dropButton.disabled, false);
  assert.deepEqual(calls.icons, ['book']); hud.updateHud(); assert.deepEqual(calls.icons, ['book']);
  assert.ok(calls.required > 0 && calls.completed > 0 && calls.remaining > 0 && calls.furniture > 0 && calls.locked > 0,
    'The HUD invokes supplied query functions rather than treating them as captured values.');
  assert.equal(JSON.stringify(runtime.state), original, 'Presentation must not mutate simulation state.');

  runtime.controlsPanel.hidden = false; hud.updateHud();
  assert.ok(runtime.actionButtons.every(button => button.disabled)); assert.equal(runtime.dropButton.disabled, true);
  runtime.controlsPanel.hidden = true; fixture.setEditing(true); hud.updateHud();
  assert.equal(runtime.missionStrip.hidden, true); assert.ok(runtime.actionButtons.every(button => button.disabled));
  fixture.setEditing(false); fixture.setLocked(true); hud.updateHud(); assert.equal(runtime.dropButton.disabled, true);
  fixture.setLocked(false);
  runtime.state.girls.cuddledBy = 'lucy'; hud.updateHud();
  assert.deepEqual(runtime.actionButtons.map(button => button.disabled), [true, true, false],
    'The fart escape remains available while a girl holds Broichan.');
  runtime.state.girls.cuddledBy = null;

  const next = { ...hudState(), status: 'playing', message: 'After reset', originalItemCount: 2, tolerance: 99,
    cameraZoom: 2, debugTimerFrozen: true, girls: null, cats: null, livingRoomMission: null,
    furnitureRestoration: null, looseItems: [{ id: 'a', state: 'stored' }, { id: 'b', state: 'stored' }],
    player: { x: 90, y: 80, carryingId: null, action: null, impactRecovery: 0 },
    james: { mode: 'pondering', x: 70, y: 60, completedCount: 2, milestones: { stored: true } } };
  fixture.setState(next); fixture.setEncounter({ label: 'Replacement practice start' }); hud.updateHud();
  assert.equal(runtime.progressValue.textContent, '2 / 2'); assert.equal(runtime.statusText.textContent, 'After reset');
  assert.equal(runtime.toleranceValue.textContent, '99%'); assert.equal(runtime.cameraZoomOutput.textContent, '200%');
  assert.equal(runtime.girlsReadout.hidden, true); assert.equal(runtime.catsReadout.hidden, true);
  assert.equal(runtime.missionStrip.hidden, true); assert.equal(runtime.carriedName.textContent, '');
  assert.equal(runtime.carriedIndicator.dataset.itemId, undefined); assert.equal(runtime.carriedIndicator.classList.contains('is-empty'), true);
  assert.deepEqual(calls.clears.at(-1), [0, 0, 32, 32]); assert.equal(runtime.dropButton.disabled, true);
  assert.equal(runtime.debugTimerToggle.attributes.get('aria-pressed'), 'true');
  assert.equal(runtime.jamesReadout.dataset.playerX, '90'); assert.equal(runtime.jamesReadout.dataset.completed, '2');
  assert.match(runtime.jamesReadout.textContent, /Replacement practice start/);
  assert.doesNotMatch(runtime.jamesReadout.textContent, /First practice start/);
  next.status = 'success'; hud.updateJamesHud(); assert.match(runtime.jamesReadout.textContent, /Everything is stored/);
  next.james = null; hud.updateJamesHud(); assert.equal(runtime.jamesReadout.hidden, true);

  next.family = createFamily({ pa: { spawn: { x: 77, y: 88 } } });
  next.family.pa.arrived = true; next.family.pa.mode = 'seeking'; hud.updateFamilyHud();
  assert.equal(runtime.familyReadout.hidden, false); assert.equal(runtime.familyReadout.dataset.paMode, 'seeking');
  assert.deepEqual(JSON.parse(runtime.familyReadout.dataset.actorPositions), [{ id: 'pa', x: 77, y: 88 }]);
  fixture.setState({ ...next, family: null }); hud.updateFamilyHud(); assert.equal(runtime.familyReadout.hidden, true);
}

console.log('Presentation PASS: live reset/editor getters, focused form/Space/pause/repeat input, movement and controls bindings, HUD query callbacks, carried-item presentation and current actor telemetry.');
