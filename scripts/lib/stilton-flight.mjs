import assert from 'node:assert/strict';
import { STILTON_FLIGHT, stiltonTubeAt } from '../../src/stilton-challenge.js';

const flight = 'state.legoChapter.flight';
const press = (game, key) => { game.key(key); game.keyUp(key); };

export function chooseStilton(game) {
  assert.equal(game.run('state.legoChapter.phase'), 'hamper');
  const choice = 'state.legoChapter.hamperChoice';
  const selected = game.run(`${choice}.selected`);
  if (selected < 2) press(game, 'ArrowDown');
  if (selected % 2 === 0) press(game, 'ArrowRight');
  assert.equal(game.run(`${choice}.selected`), 3, 'Directional input can reach the Stilton in the hamper.');
  if (!game.run(`${choice}.sniffed.includes(3)`)) press(game, 'c');
  assert.equal(game.run(`${choice}.sniffed.includes(3)`), true, 'C identifies the selected food.');
  press(game, 'e');
  assert.equal(game.run('state.legoChapter.phase'), 'eat');
}

// Follow the visible course by steering with the same input events as a
// player. Position, contacts and the return transition all come from the game.
export function steerStilton(game, fps, untilLump = STILTON_FLIGHT.lumps) {
  let held = null;
  let previousLump = -1;
  let mostHits = 0;
  for (let frame = 0; frame < fps * untilLump * 8; frame++) {
    if (game.run("state.legoChapter.phase !== 'eat'")) break;
    const { lump, distance, y, velocity, started, wallHits } = game.json(flight);
    if (lump >= untilLump) break;
    if (previousLump !== lump && held) {
      game.keyUp(held);
      held = null;
    }
    previousLump = lump;
    mostHits = Math.max(mostHits, wallHits);
    const { centre } = stiltonTubeAt(lump, distance + 44);
    const error = centre - (y + velocity * 0.15);
    const next = !started ? (error < 0 ? 'w' : 's') : error > 0.025 ? 's' : error < -0.025 ? 'w' : null;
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
  if (untilLump === STILTON_FLIGHT.lumps) {
    assert.equal(phase, 'return', `Steering through every lumen should reach the return: ${JSON.stringify(end)}.`);
  } else {
    assert.equal(phase, 'eat');
    assert.equal(end.lump, untilLump, 'A swallowed lump advances the course.');
  }
  return mostHits;
}
