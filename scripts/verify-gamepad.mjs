import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { hooverCue } from '../src/hoover-attack.js';

const button = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7,
  options: 9, up: 12, down: 13, left: 14, right: 15 };
const position = '({x:state.player.x,y:state.player.y})';

async function withPad(search, fps, options) {
  const pad = { id: 'PlayStation test pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  const game = await gameHarness(search, { ...options, navigator: { getGamepads: () => [null, pad] } });
  const poll = () => game.run('gamepadInput.poll()');
  const setButton = (key, pressed) => { pad.buttons[button[key]].pressed = pressed; poll(); };
  poll();
  return {
    game, poll, pad, setButton,
    tap(key) { setButton(key, true); setButton(key, false); },
    step(seconds = 1 / fps) { poll(); game.advance(seconds, fps); },
  };
}

for (const fps of [30, 60, 120]) {
  const input = await withPad('?scenario=character', fps);
  const { game, pad, poll, tap, setButton, step } = input;
  game.run('Object.assign(state.player,{x:620,y:1720})');
  const start = game.json(position);
  pad.axes = [0.13, -0.1, 0.1, -0.14];
  step(.2);
  assert.deepEqual(game.json(position), start, 'Drift within the dead zone leaves Broichan still.');

  // Use a free part of the character practice room to check non-cardinal aim.
  pad.axes = [.5, -.9]; poll();
  assert.deepEqual(game.json('playerMovementInput()'), { x: .5, y: -.9 });
  game.key('s');
  assert.deepEqual(game.json('playerMovementInput()'), { x: 0, y: 1 });
  game.keyUp('s');
  assert.equal(game.run('gamepadInput.sprint'), false, 'The left stick walks.');
  pad.axes = [-.7, 0, .34, 0]; poll();
  assert.equal(game.run('gamepadInput.sprint'), false, 'The run stick has a wider centre dead zone.');
  pad.axes = [-.7, 0, .85, .12]; step();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 1, y: 0 }, 'The right stick steers the sprint.');
  pad.axes[3] = .38; poll();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 1, y: 0 }, 'A small drift over the octant boundary keeps the original heading.');
  pad.axes[3] = .63; poll();
  assert.deepEqual(game.json('playerMovementInput()'), { x: Math.SQRT1_2, y: Math.SQRT1_2 });
  pad.axes[3] = .12; poll();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 1, y: 0 });
  assert.equal(game.run('state.player.sprinting'), true);
  assert.ok(game.run('state.player.velocity.x') > 0);
  setButton('l1', true);
  const jump = game.json('state.player.jump');
  assert.ok(jump && jump.end.x > jump.start.x, 'L1 jumps in the sprint direction while the stick stays tilted.');
  setButton('l1', false);
  pad.axes = [0, 0, 0, 0]; step(.6);
  assert.equal(game.run('state.player.sprinting'), false);
  game.run('Object.assign(state.player,{x:620,y:1720,furnitureSurface:null,elevation:0,velocity:{x:0,y:0}})');
  setButton('right', true);
  assert.equal(game.run('gamepadInput.sprint'), false, 'D-pad movement walks.');
  step();
  setButton('right', false);

  setButton('r2', true);
  assert.equal(game.run('state.player.action?.kind'), 'sweep');
  assert.equal(game.run('state.player.action?.held'), true);
  game.key('t');
  setButton('r2', false);
  assert.equal(game.run('state.player.action?.release'), null, 'A held keyboard sweep survives controller release.');
  game.keyUp('t');
  assert.notEqual(game.run('state.player.action?.release'), null);
  step(.25);

  setButton('square', true);
  assert.equal(game.run('sniffHeld()'), true);
  assert.equal(game.run('state.player.action?.kind'), 'sniff');
  setButton('square', false);
  assert.equal(game.run('sniffHeld()'), false);
  tap('triangle');
  assert.equal(game.run('state.player.action?.kind'), 'bumtache');
  step(1.2);
  tap('r1');
  assert.ok(game.run('state.player.jump'), 'R1 takes the normal checked jump path.');
  step(1);
  game.run('Object.assign(state.player,{x:620,y:1720,furnitureSurface:null,elevation:0,velocity:{x:0,y:0}})');

  pad.axes = [0, 0, 0, .8]; step();
  tap('options');
  assert.equal(game.element('#controls-panel').hidden, false);
  const paused = game.json(position);
  setButton('square', true);
  step(.5);
  assert.deepEqual(game.json(position), paused);
  tap('circle');
  assert.equal(game.element('#controls-panel').hidden, true);
  step();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 0, y: 0 }, 'Closing Controls requires recentring the run stick.');
  assert.equal(game.run('state.player.sprinting'), false, 'Only the remaining skid can move Broichan.');
  assert.equal(game.run('gamepadInput.sniff'), false, 'A button held across Controls cannot start an action.');
  setButton('square', false);
  pad.axes = [0, 0]; step(.5);
  const afterSkid = game.json(position);
  pad.axes = [-.7, 0]; step();
  assert.notDeepEqual(game.json(position), afterSkid, 'A fresh stick movement resumes real gameplay.');

  pad.connected = false; step();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 0, y: 0 });
  assert.equal(game.run('gamepadInput.active || gamepadInput.sprint || gamepadInput.sniff'), false);
  pad.connected = true; step();
  assert.deepEqual(game.json('playerMovementInput()'), { x: 0, y: 0 });
  pad.axes = [0, 0]; step();
  setButton('r2', true);
  game.setDocumentHidden(true); step(.5);
  assert.equal(game.run('gamepadInput.sweep'), false);
  game.setDocumentHidden(false); step();
  assert.equal(game.run('gamepadInput.sweep'), false);
  setButton('r2', false);
}

{
  const { game, tap } = await withPad('?scenario=carry', 60);
  const carried = game.run('state.player.carryingId');
  assert.ok(carried);
  tap('l2');
  assert.equal(game.run('state.player.carryingId'), null);
  assert.equal(game.run(`state.looseItems.find(item => item.id === ${JSON.stringify(carried)}).ownerId`), null);
}

{
  const { game, tap, step } = await withPad('', 60, { storyPanels: true });
  game.until("state.story.active?.taskId==='living-room'", 20);
  step();
  tap('triangle');
  assert.equal(game.run('storyPanelsPending()'), false, 'Triangle uses the bumtache from the first signpost.');
  game.until('state.james.recruitmentRefusals === 1', 2);
  assert.equal(game.run('state.livingRoomMission.phase'), 'rug');
}

{
  const { game, tap, step } = await withPad('?stage=lego', 60, { storyPanels: true });
  step(1); step();
  assert.ok(game.run('state.story.active'));
  tap('circle'); step();
  assert.equal(game.run('storyPanelsPending()'), false);
  tap('cross');
  assert.equal(game.run('state.player.action'), null, 'Cross cannot bypass the first Stilton fart.');
  assert.equal(game.run('state.player.jump'), null, 'Cross no longer jumps during play.');
}

{
  const { game, tap, step } = await withPad('?scenario=girls', 60);
  tap('cross');
  assert.equal(game.run('state.player.action?.kind'), 'fart');
  step(.4);
  assert.ok(game.run('state.girls.gasClouds.length > 0'), 'Cross produces a real fart cloud once available.');
}

{
  const { game, pad, tap, setButton, step } = await withPad('?stage=stilton', 60, { storyPanels: true });
  assert.equal(game.run('storyPanelsPending()'), false);
  pad.axes[3] = .9; step();
  assert.equal(game.run('state.legoChapter.hamperChoice.selected'), 0, 'The run stick does not browse the hamper.');
  pad.axes[3] = 0; step();
  tap('down'); tap('right'); tap('square');
  assert.equal(game.run('state.legoChapter.hamperChoice.selected'), 3);
  assert.equal(game.run('state.legoChapter.hamperChoice.sniffed.includes(3)'), true);
  tap('cross');
  assert.equal(game.run('state.legoChapter.phase'), 'hamper', 'Smelling the cheese first leaves the other foods to inspect.');
  tap('left'); tap('square'); tap('up'); tap('square'); tap('right'); tap('square'); tap('down');
  setButton('cross', true);
  assert.equal(game.run('state.legoChapter.phase'), 'eat');
  assert.equal(game.run('storyPanelsPending()'), false);
  step();
  assert.equal(game.run('state.legoChapter.flight.started'), false, 'Holding the food selection cannot launch the Stilton.');
  setButton('cross', false);
  setButton('down', true); step(.1); setButton('down', false);
  assert.equal(game.run('state.legoChapter.flight.distance'), 0, 'The D-pad alone leaves the level ready.');
  tap('cross');
  assert.equal(game.run('state.legoChapter.flight.started'), true);
  setButton('down', true); step(.1);
  assert.ok(game.run('state.legoChapter.flight.velocity') > 0);
}

{
  const { game, pad, step } = await withPad('?scenario=stealth', 60);
  game.run(`{
    state.bedroomStealth.phase = 'retrieving';
    const entrance = concealmentById.get('elizabeth-bunk-under').entries[0].point;
    Object.assign(state.player, {x: entrance.x - 20, y: entrance.y});
  }`);
  pad.axes = [0.9, 0]; step(.3);
  assert.equal(game.run('state.player.crawlSpaceId'), 'elizabeth-bunk-under', 'The left stick enters the hiding space without Square.');
  pad.axes = [-0.9, 0]; step(.5);
  assert.equal(game.run('state.player.crawlSpaceId'), null, 'The left stick also crawls back out.');
}

{
  const { game, tap, poll } = await withPad('?stage=hoover', 60);
  game.until("state.family.hoover.challenge.phase==='bark'", 8);
  assert.equal(hooverCue(game.run('state.family'), true), '○ · Bark now!');
  tap('circle');
  assert.equal(game.run('state.family.hoover.challenge.phase'), 'dodge', 'Circle uses the actual bark window.');
  assert.equal(game.run('state.family.hoover.challenge.attempts'), 1);
  game.run('setFurnitureEditing(true)'); poll();
  tap('options');
  assert.equal(game.element('#controls-panel').hidden, true, 'The controller cannot take over the furniture editor.');
}

console.log('Gamepad PASS: left-stick walking and crawling, right-stick sprinting, L1/R1 jumps, Cross fart, shared holds and actions, Controls, reconnect, hidden tab, Stilton, story input and Circle bark.');
