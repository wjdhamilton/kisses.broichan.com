import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

const position = actor => ({ x: actor.x, y: actor.y });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?stage=hoover');
  game.run(`{
    globalThis.navigationRequests = new Map();
    const request = navigationQueue.request;
    navigationQueue.request = (owner, ...args) => {
      const result = request(owner, ...args);
      if (!navigationRequests.has(owner.id)) navigationRequests.set(owner.id, result.status);
      return result;
    };
    Object.assign(state.player, { x: 270, y: 1548 });
    Object.assign(state.james, { x: 133, y: 1086, onSofaPhone: false, lyingAmount: 0, recruited: true });
    requestJamesBedroomWatch(state.james, state.bedroomStealth.config.watch);
    state.cats.cats.forEach(cat => { cat.activityTimer = 0; cat.outingChance = 1; });
    state.family.config.granny.arrivalSeconds = 0;
    state.family.config.grandpa.arrivalSeconds = 0;
    // Exercise their real entry walk during this five-second navigation sample.
    state.family.entryRemaining = 3;
    state.family.config.endsOnGuestEntry = false;
    setLornaEnabled(true);
    state.debugTimerFrozen = false;
  }`);

  const budget = game.json(`(() => {
    let peak = 0, advances = 0, wrongAdvanceCount = false;
    for (let frame = 0; frame < ${5 * fps}; frame += 1) {
      const before = navigationQueue.stats().frame;
      update(${1 / fps});
      const stats = navigationQueue.stats();
      peak = Math.max(peak, stats.lastAdvanceSteps);
      advances += stats.frame - before;
      wrongAdvanceCount ||= stats.frame !== before + 1;
    }
    return { peak, advances, wrongAdvanceCount, requests: [...navigationRequests], stats: navigationQueue.stats() };
  })()`);
  assert.equal(budget.wrongAdvanceCount, false, 'All searches must share exactly one queue advance per game update.');
  assert.equal(budget.advances, 5 * fps);
  assert.ok(budget.peak > 0 && budget.peak <= 256, `${fps} fps: the full cast must share the 256-step limit.`);
  const requested = new Map(budget.requests);
  for (const id of ['james', 'lucy', 'elizabeth', 'julia', 'reading-room-cat', 'ginger-cat', 'tuxedo-cat',
    'pa', 'grandma', 'granny', 'grandpa']) {
    assert.equal(requested.get(id), 'pending', `${id}'s first runtime route must enter the shared queue.`);
  }
  assert.ok(budget.stats.completed > 0, 'The shared frame budget must also complete real route searches.');

  game.run('requestActorRoute(state.player, { x: 280, y: 1548 }); setControlsOpen(true)');
  const paused = game.json('navigationQueue.stats()');
  game.advance(1, fps);
  assert.deepEqual(game.json('navigationQueue.stats()'), paused, 'Opening Controls must pause queued searches along with gameplay.');
  game.run('setControlsOpen(false)');

  // A real semantic task transition invalidates pending search work. The
  // scheduler cannot write a route or move its owner as it publishes values.
  const cancelled = game.json(`(() => {
    navigationQueue.clear();
    const james = state.james;
    Object.assign(james, { mode: 'household-roaming', route: [], routeTarget: null });
    james.bedroomWatch.started = true;
    const old = requestActorRoute(james, { x: 315, y: 1830 });
    const before = { x: james.x, y: james.y, cancelled: navigationQueue.stats().cancelled };
    const changed = reactJamesToBedroomSighting(james, { x: 145, y: 950 });
    navigationQueue.advance();
    return { oldStatus: old.status, changed, before, after: { x: james.x, y: james.y },
      stats: navigationQueue.stats(), route: james.route, lastSeen: james.bedroomWatch.lastSeen };
  })()`);
  assert.equal(cancelled.oldStatus, 'pending');
  assert.equal(cancelled.changed, true);
  assert.equal(cancelled.stats.pending, 0, 'A superseded household search must be removed.');
  assert.equal(cancelled.stats.cancelled, cancelled.before.cancelled + 1);
  assert.deepEqual(cancelled.after, position(cancelled.before), 'Queue publication must not move an actor.');
  assert.deepEqual(cancelled.route, []);
  assert.deepEqual(cancelled.lastSeen, { x: 145, y: 950 });

  game.run('requestActorRoute(state.player, { x: 280, y: 1548 })');
  assert.ok(game.run('navigationQueue.stats().pending') > 0);
  game.run('refreshRuntimeWorld()');
  assert.equal(game.run('navigationQueue.stats().pending'), 0, 'Refreshing applied geometry must discard pending searches.');
  assert.equal(game.run('navigationQueue.stats().cached'), 0, 'Refreshing geometry must discard completed route caches too.');
  game.run('requestActorRoute(state.player, { x: 280, y: 1548 })');
  game.key('r', { shiftKey: true });
  assert.equal(game.run('navigationQueue.stats().pending'), 0, 'The real Restart input must clear previous-world jobs.');
  assert.equal(game.run('navigationQueue.stats().cached'), 0);
}

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=stealth');
  game.advance(0.1, fps);
  const caught = game.json(`(() => {
    state.family.pa.recruited = true;
    updateBedroomMission({ showCue: false });
    Object.assign(state.player, { x: 125, y: 1350, velocity: { x: 0, y: 0 }, action: null, crawlSpaceId: null });
    const post = state.bedroomStealth.config.watch.waypoints[0];
    Object.assign(state.james, post.position, { mode: 'watching-bedroom-wing', facing: { ...post.facing },
      onSofaPhone: false, lyingAmount: 0, route: [], routeTarget: null });
    Object.assign(state.james.bedroomWatch, { started: true, waypointIndex: 0, dwellRemaining: 30 });
    const before = navigationQueue.stats();
    checkRestrictedDetection();
    return { before, after: navigationQueue.stats(), player: { x: state.player.x, y: state.player.y },
      returning: state.player.forcedReturn, locked: playerControlLocked(), detections: state.bedroomStealth.detections };
  })()`);
  assert.equal(caught.detections, 1, 'The actual sighting check must start the catch.');
  assert.equal(caught.locked, true, 'A catch must lock controls immediately, before the route exists.');
  assert.equal(caught.returning.routePending, true);
  assert.deepEqual(caught.returning.returnData.route, []);
  assert.equal(caught.after.totalSteps, caught.before.totalSteps, 'Catching Broichan must enqueue without synchronous search work.');
  assert.deepEqual(caught.player, { x: 125, y: 1350 });

  game.key('a');
  let travelled = 0;
  const checkedStep = () => {
    const before = game.json('({ x: state.player.x, y: state.player.y })');
    game.advance(1 / fps, fps);
    const after = game.json('({ x: state.player.x, y: state.player.y })');
    travelled += distance(before, after);
    assert.ok(distance(before, after) <= 355 / fps + 0.00001, 'A queued forced return must move at physical running speed.');
    assert.equal(game.run('canStandAt(state.player.x, state.player.y, state.player.radius)'), true,
      'Every return frame must remain clear of the live world.');
    assert.ok(game.run('navigationQueue.stats().lastAdvanceSteps') <= 256);
    return after;
  };
  for (let frame = 0; frame < 10 * fps && travelled === 0; frame += 1) checkedStep();
  assert.ok(travelled > 0, 'The queued catch route must eventually begin running.');
  const generation = game.run('state.player.navigationGeneration');
  game.run("solids.push({ id: 'queued-return-barrier', type: 'rect', x: 80, y: 1480, width: 90, height: 14 })");
  let replanned = false;
  for (let frame = 0; frame < 2 * fps; frame += 1) {
    const p = checkedStep();
    assert.ok(p.y <= 1468.00001, 'A new barrier must physically stop the accepted route.');
    assert.equal(game.run('playerControlLocked()'), true, 'A blocked replan must retain the catch lock.');
    replanned ||= game.run('state.player.navigationGeneration') > generation
      && game.run('state.player.forcedReturn.routePending');
  }
  assert.equal(replanned, true, 'A live obstruction must create a new queued search from the actual position.');
  game.keyUp('a');
  game.run("solids.splice(solids.findIndex(solid => solid.id === 'queued-return-barrier'), 1)");
  for (let frame = 0; frame < 30 * fps && game.run('Boolean(state.player.forcedReturn)'); frame += 1) checkedStep();
  assert.equal(game.run('state.player.forcedReturn'), null, `${fps} fps: removing the barrier must let the physical return finish.`);
  assert.equal(game.run('state.bedroomStealth.returns'), 1);
  assert.equal(game.run('playerControlLocked()'), false);
  assert.ok(travelled >= distance(caught.player, caught.returning.returnData.safeReturnPoint) - 0.001,
    'Return completion must include the full physical distance to the authored boundary.');
}

console.log('Shared navigation runtime PASS: full cast queues under one frame budget, pause/reset/geometry/task invalidation, and physical catch/blocked-replan returns at 30/60/120 fps.');
