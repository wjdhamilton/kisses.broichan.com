import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

async function corridorFixture() {
  const game = await gameHarness('?stage=hoover');
  game.run(`{
    // Keep Pa on his passes while we audit Master's ordinary books duty.
    state.family.config.hooverSpeed = 1;
    Object.assign(state.player, {
      x: 270, y: 1548, action: null, velocity: { x: 0, y: 0 },
      crawlSpaceId: null, forcedReturn: null,
    });
    Object.assign(state.james, {
      x: 133, y: 1086, mode: 'household-roaming', facing: { x: 0, y: 1 },
      onSofaPhone: false, lyingAmount: 0, route: [], routeTarget: null,
      replanRemaining: 0,
    });
    Object.assign(state.james.bedroomWatch, {
      started: true, waypointIndex: 2, dwellRemaining: 0, blockedSeconds: 0,
      lastSeen: null, report: null, approach: { x: 315, y: 1830 },
      approachIndex: 2, routineBag: [4, 0],
    });
    // Keep the two opposing walkers, with the full game's ordinary collision,
    // route planning, household work and girls' mandatory-route updates.
    // Later optional climbs use their own eased pace; keep this fixture on
    // the floor so its walking-speed audit remains meaningful throughout.
    state.girls.config.furnitureSitChance = 0;
    if (state.girls.config.couchAcrobatics) state.girls.config.couchAcrobatics.chance = 0;
    state.girls.girls = state.girls.girls.filter(girl => girl.id === 'julia');
    Object.assign(state.girls.girls[0], {
      x: 133, y: 1120, facing: { x: 0, y: -1 }, mode: 'going-to-room',
      route: [{ x: 133, y: 1009 }], routeIndex: 0,
      routeTarget: { x: 133, y: 1009 }, leftPlayArea: true,
    });
  }`);
  return game;
}

// James and Julia meet beside the real back-corridor chest. There is too
// little room for their navigation routes to pass side by side; one must
// physically make space before either can continue its original job.
for (const fps of [30, 60, 120]) {
  const game = await corridorFixture();

  const result = game.run(`(() => {
    const james = state.james;
    const julia = state.girls.girls[0];
    let juliaPassedChest = false;
    let jamesResumedBooks = false;
    let retreatDistance = 0;
    let sharedRetreatSeen = false;
    for (let frame = 0; frame < ${45 * fps}; frame += 1) {
      const beforeJames = { x: james.x, y: james.y };
      const beforeJulia = { x: julia.x, y: julia.y };
      const beforeChaseSpeed = julia.cuddleChase?.speed ?? 0;
      update(${1 / fps});
      const juliaSpeed = Math.max(88, beforeChaseSpeed, julia.cuddleChase?.speed ?? 0);
      sharedRetreatSeen ||= [james, julia].some(actor => actor.trafficYielding
        && traffic.decision(actor)?.kind === 'retreat');
      const detail = () => JSON.stringify({
        frame, james: { x: james.x, y: james.y, mode: james.mode },
        julia: { x: julia.x, y: julia.y, mode: julia.mode,
          blockedById: julia.blockedById },
      });
      if (!canAutonomousStand(james, james) || !canAutonomousStand(julia, julia)) {
        return { failure: 'A walker intersected a wall, furniture or another actor: ' + detail() };
      }
      if (Math.hypot(james.x - beforeJames.x, james.y - beforeJames.y) > ${125 / fps + 0.001}
        || Math.hypot(julia.x - beforeJulia.x, julia.y - beforeJulia.y) > juliaSpeed / ${fps} + 0.001) {
        return { failure: 'A walker teleported instead of making physical space: ' + detail() };
      }
      retreatDistance = Math.max(retreatDistance, 1086 - james.y);
      juliaPassedChest ||= julia.y < 1040;
      jamesResumedBooks ||= james.mode === 'household-task'
        && james.bedroomWatch.waypointIndex === 2;
      if (juliaPassedChest && jamesResumedBooks) {
        return { juliaPassedChest, jamesResumedBooks, retreatDistance, sharedRetreatSeen,
          elapsed: (frame + 1) / ${fps} };
      }
    }
    return { juliaPassedChest, jamesResumedBooks, retreatDistance, sharedRetreatSeen,
      james: { x: james.x, y: james.y, mode: james.mode },
      julia: { x: julia.x, y: julia.y, mode: julia.mode,
        blockedById: julia.blockedById } };
  })()`);

  assert.equal(result.failure, undefined, `${fps} fps: ${result.failure}`);
  assert.equal(result.sharedRetreatSeen, true, 'The shared coordinator must physically resolve the opposing corridor routes.');
  assert.ok(result.juliaPassedChest, `${fps} fps: Julia must continue north through the blocked corridor: ${JSON.stringify(result)}`);
  assert.ok(result.jamesResumedBooks, `${fps} fps: James must resume his original books task after giving way: ${JSON.stringify(result)}`);
}

// A routine route with nobody waiting for James must still reach the books
// promptly. Traffic recovery must not turn an ordinary search into a retreat.
{
  const game = await corridorFixture();
  game.run('state.girls.girls = []');
  const result = game.run(`(() => {
    let furthestNorth = state.james.y;
    let unexpectedRetreat = false;
    for (let frame = 0; frame < 15 * 60; frame += 1) {
      update(1 / 60);
      unexpectedRetreat ||= Boolean(state.james.trafficYielding);
      furthestNorth = Math.min(furthestNorth, state.james.y);
      if (!canAutonomousStand(state.james, state.james)) return { unsafe: true };
      if (state.james.mode === 'household-task'
        && state.james.bedroomWatch.waypointIndex === 2) {
        return { reachedBooks: true, furthestNorth, unexpectedRetreat };
      }
    }
    return { reachedBooks: false, furthestNorth, unexpectedRetreat };
  })()`);
  assert.equal(result.unsafe, undefined, 'An unobstructed patrol must remain collision-safe.');
  assert.ok(result.reachedBooks, 'An unobstructed patrol must reach its original books task within 15 seconds.');
  assert.equal(result.unexpectedRetreat, false, 'A clear patrol must not acquire an unnecessary shared traffic retreat.');
  assert.ok(result.furthestNorth > 1066, 'An unobstructed patrol must not back out of the corridor unnecessarily.');
}

// A girl's new report takes priority over an in-flight courtesy retreat.
// Select the actual transient state, then verify the public response rather
// than requiring a particular internal route or recovery representation.
{
  const game = await corridorFixture();
  game.until(`state.james.trafficYielding && traffic.decision(state.james)?.kind === 'retreat'
    && Math.hypot(state.james.x - 133, state.james.y - 1086) > 1`, 5);
  assert.equal(game.run('state.james.bedroomWatch.waypointIndex'), 2,
    'The shared retreat must preserve James’s unfinished books task.');
  const before = game.json('({ x: state.james.x, y: state.james.y })');
  assert.equal(game.run(`callJamesFromGirl(state.james, state.girls.girls[0], { x: 145, y: 950 })`), true,
    'A girl must be able to call James while he is making room for her.');
  assert.equal(game.run('state.james.mode'), 'hearing-girl-call');
  assert.equal(game.run('state.james.speech'), game.run('state.james.bedroomWatch.config.girlCall.answer'));
  game.advance(game.run('state.james.bedroomWatch.report.warningRemaining') / 2);
  assert.equal(game.run('Boolean(traffic.decision(state.james))'), false,
    'A new girl report must revoke James’s old traffic lease during the warning pause.');
  assert.deepEqual(game.json('({ x: state.james.x, y: state.james.y })'), before,
    'James must stop retreating during the normal warning pause.');
  game.until("state.james.mode === 'checking-girl-report'", 15);
  assert.equal(game.run('canAutonomousStand(state.james, state.james)'), true,
    'James must reach the reported spot without crossing furniture or actors.');
  assert.ok(game.run('Math.hypot(state.james.x - 145, state.james.y - 950) < 3'),
    'James must investigate the new reported spot instead of continuing his old retreat.');
  game.until('!state.james.bedroomWatch.report', 5);
  assert.equal(game.run('state.james.mode'), 'household-roaming');
  assert.equal(game.run('state.james.bedroomWatch.waypointIndex'), 2,
    'After investigating, James must retain his unfinished books task.');
}

console.log('James corridor yield PASS: shared collision-safe opposing routes at 30/60/120 fps, prompt unobstructed patrol and a girl call revoking an active physical retreat without losing the books task.');
