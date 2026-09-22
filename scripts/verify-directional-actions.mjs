import assert from 'node:assert/strict';
import { actionPose, advanceAction, FART_EMIT_TIME, releaseAction, startAction } from '../src/broichan-actions.js';
import { broichanAnchors, sweepTailGeometry } from '../src/broichan-renderer.js';

const dot = (a, b) => a.x * b.x + a.y * b.y;
const offset = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

for (let index = 0; index < 8; index += 1) {
  const angle = index * Math.PI / 4;
  const heading = { x: Math.cos(angle), y: Math.sin(angle) };
  const player = { x: 120, y: 85, radius: 12, facing: { ...heading }, velocity: { x: 0, y: 0 } };
  const original = structuredClone(player);

  const fartAction = advanceAction(startAction('fart', player), FART_EMIT_TIME).action;
  const fartPose = actionPose(fartAction);
  const fart = broichanAnchors(player, fartPose);
  assert.ok(dot(fart.bumDirection, heading) > 0.999,
    'The gas origin must aim along the heading Broichan had when F was pressed.');
  assert.ok(Math.abs(dot(fart.bodyDirection, heading)) < 1e-8,
    'F must share the broadside body turn of the bum-tache.');
  assert.equal(fartPose.glory, 0, 'F must not trigger the bum-tache reveal.');
  player.facing = { x: -heading.x, y: -heading.y };
  assert.ok(dot(broichanAnchors(player, fartPose).bumDirection, heading) > 0.999,
    'Later input must not reverse a fart already being emitted.');
  const fartReturn = broichanAnchors(player, actionPose(releaseAction(fartAction)));
  assert.ok(dot(fartReturn.bumDirection, heading) > 0.999,
    'Starting the return must not make the gas direction jump.');

  player.facing = { ...heading };
  let sweepAction = startAction('sweep', player, { held: true });
  sweepAction = advanceAction(sweepAction, 3).action;
  const sweepPose = actionPose(sweepAction);
  const sweep = sweepTailGeometry(player, { ...sweepPose, sweep: 1 });
  assert.ok(dot(offset(sweep.root, player), heading) > 7,
    'T must turn the tail root towards the heading at key-down.');
  assert.ok(dot(offset(sweep.tip, player), heading) > 12,
    'The active tail must sweep in front of the original heading.');
  const left = sweepTailGeometry(player, { ...sweepPose, sweep: -1 });
  assert.ok(Math.abs(dot(offset(sweep.tip, left.tip), { x: -heading.y, y: heading.x })) > 20,
    'The tail must still swing across both sides of its aim.');
  sweepAction = releaseAction(sweepAction);
  assert.ok(dot(actionPose(sweepAction).targetFacing, heading) > 0.999,
    'Releasing T must retain its original heading for the return.');
  assert.ok(actionPose(sweepAction).amount > 0.99,
    'A long-held T must begin its return at the fully turned pose, without snapping.');
  const halfwayHome = actionPose(advanceAction(sweepAction, 0.08).action);
  assert.ok(halfwayHome.amount > 0 && halfwayHome.amount < 1,
    'Letting go of T must unwind the turn smoothly, even after the one-shot duration.');
  const neutral = broichanAnchors(player, { kind: 'sweep', amount: 0, targetFacing: heading });
  assert.ok(dot(neutral.bodyDirection, heading) > 0.999,
    'After T is lifted, Broichan must return to his normal facing.');
  player.facing = original.facing;
  assert.deepEqual(player, original, 'Directional poses must not mutate the player.');
}

console.log('Directional actions PASS: F aims its bum and gas along eight headings; T turns, sweeps across that heading and returns.');
