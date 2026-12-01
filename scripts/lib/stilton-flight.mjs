import assert from 'node:assert/strict';
import { STILTON_FLIGHT, stiltonTubeAt } from '../../src/stilton-challenge.js';

const flight = 'state.legoChapter.flight';
const press = (game, key) => { game.key(key); game.keyUp(key); };

export function chooseStilton(game) {
  assert.equal(game.run('state.legoChapter.phase'), 'hamper');
  const choice = 'state.legoChapter.hamperChoice';
  for (const index of [0, 1, 2, 3]) {
    const selected = game.run(`${choice}.selected`);
    if (selected % 2 !== index % 2) press(game, index % 2 ? 'ArrowRight' : 'ArrowLeft');
    if ((selected < 2) !== (index < 2)) press(game, index < 2 ? 'ArrowUp' : 'ArrowDown');
    assert.equal(game.run(`${choice}.selected`), index);
    if (!game.run(`${choice}.sniffed.includes(${index})`)) press(game, 'c');
  }
  press(game, 'e');
  assert.equal(game.run('state.legoChapter.phase'), 'eat');
}

// Follow the visible course by steering with the same input events as a
// player. Position, contacts and the return transition all come from the game.
export function steerStilton(game, fps, until = 'return') {
  let held = null;
  let mostHits = 0;
  if (!game.run(`${flight}.started`)) press(game, ' ');
  const duration = STILTON_FLIGHT.length / STILTON_FLIGHT.speed + STILTON_FLIGHT.fallSeconds + STILTON_FLIGHT.boilSeconds;
  for (let frame = 0; frame <= fps * (duration + 1); frame++) {
    if (game.run("state.legoChapter.phase !== 'eat'")) break;
    const { gatesPassed, distance, y, velocity, wallHits, stomachTime } = game.json(flight);
    if (gatesPassed === until || (until === 'stomach' && stomachTime !== null)) break;
    mostHits = Math.max(mostHits, wallHits);
    const { centre } = stiltonTubeAt(distance + 44);
    const error = centre - (y + velocity * 0.15);
    const next = error > 0.025 ? 's' : error < -0.025 ? 'w' : null;
    if (held !== next) {
      if (held) game.keyUp(held);
      if (next) game.key(next);
      held = next;
    }
    game.advance(1 / fps, fps);
  }
  if (held) game.keyUp(held);
  const phase = game.run('state.legoChapter.phase');
  const end = game.json(flight);
  if (until === 'return') {
    assert.equal(phase, 'return', `Steering one wedge into the stomach should reach the return: ${JSON.stringify(end)}.`);
  } else if (until === 'stomach') {
    assert.equal(phase, 'eat');
    assert.notEqual(end.stomachTime, null, 'The wedge enters the stomach.');
  } else {
    assert.equal(phase, 'eat');
    assert.equal(end.gatesPassed, until, 'The wedge has cleared the expected ring.');
    assert.equal(end.started, true, 'Clearing a ring keeps the wedge in flight.');
  }
  return mostHits;
}
