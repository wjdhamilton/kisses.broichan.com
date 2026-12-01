import assert from 'node:assert/strict';
import { createTrafficCoordinator } from '../src/traffic-coordinator.js';
import { sweptCircleTouchesSolid } from '../src/collision-geometry.js';
import { findForcedReturnRoute } from '../src/restricted-wing.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copy = actor => ({ x: actor.x, y: actor.y });
function fixture(actors, { floor = () => true, edges = [], leaseSeconds = 8, maxCandidates = 8 } = {}) {
  const traffic = createTrafficCoordinator({ leaseSeconds, maxCandidates });
  const bounds = { x: -240, y: -300, width: 720, height: 600 };
  const stand = (actor, p) => p.x >= bounds.x + actor.radius && p.y >= bounds.y + actor.radius
    && p.x <= bounds.x + bounds.width - actor.radius && p.y <= bounds.y + bounds.height - actor.radius
    && floor(actor, p);
  const traverseStatic = (actor, from, to) => {
    // These synthetic floors are unions of axis-aligned regions. Inspect
    // every boundary crossing and interval, including tiny corner tangencies.
    const cuts = [0, 1];
    for (const [axis, boundaries] of [['x', [bounds.x + actor.radius, bounds.x + bounds.width - actor.radius, ...edges]],
      ['y', [bounds.y + actor.radius, bounds.y + bounds.height - actor.radius, ...edges]]]) {
      const delta = to[axis] - from[axis];
      if (Math.abs(delta) < 0.000001) continue;
      for (const edge of boundaries) {
        const t = (edge - from[axis]) / delta;
        if (t > 0 && t < 1) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    const checks = [...cuts, ...cuts.slice(1).map((t, index) => (t + cuts[index]) / 2)];
    for (const t of checks) {
      if (!stand(actor, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })) return false;
    }
    return true;
  };
  const traverse = (actor, from, to) => traverseStatic(actor, from, to)
    && !actors.some(other => other !== actor && sweptCircleTouchesSolid(from, to, actor.radius,
      { type: 'circle', ...other }));
  const context = {
    canStandStatic: stand, canTraverseStatic: traverseStatic,
    canStand: (actor, p) => stand(actor, p) && actors.every(other => other === actor
      || distance(other, p) >= actor.radius + other.radius - 0.001),
    canTraverse: traverse,
    taskToken: actor => `${actor.task}:${actor.mode}`,
    hasLineOfSight: () => true,
  };
  const register = actor => traffic.intent(actor, actor.goal,
    { speed: actor.speed, priority: actor.priority ?? 0, movable: actor.movable !== false, heading: actor.heading });
  const tick = (fps, move = false) => {
    const dt = 1 / fps;
    traffic.beginFrame(dt, actors, context);
    for (const actor of actors) register(actor);
    const snapshot = traffic.stats();
    assert.ok(snapshot.pairChecks <= 48);
    assert.ok(snapshot.candidatesChecked <= maxCandidates);
    if (!move) return snapshot;
    for (const actor of actors) {
      const decision = traffic.decision(actor);
      if (decision?.kind === 'wait') continue;
      const target = decision?.point ?? actor.goal;
      const key = JSON.stringify([decision?.leaseId, target.x, target.y]);
      actor.retry = Math.max(0, (actor.retry ?? 0) - dt);
      if (key !== actor.routeKey) { actor.path = []; actor.retry = 0; actor.routeKey = key; }
      if (!actor.path?.length && actor.retry === 0) {
        actor.path = traverse(actor, actor, target) ? [copy(target)] : findForcedReturnRoute({
          start: actor, returnData: { safeReturnPoint: target, navigation: { bounds, cellSize: 6 } },
          isWalkable: p => context.canStand(actor, p),
          canTraverse: (from, to) => traverse(actor, from, to),
        }) ?? [];
        actor.retry = 0.2;
      }
      const before = copy(actor);
      let budget = actor.speed * dt;
      while (budget > 0 && actor.path?.length) {
        while (actor.path.length > 1 && traverse(actor, actor, actor.path[1])) actor.path.shift();
        const next = actor.path[0], gap = distance(actor, next);
        if (gap < 0.000001) { actor.path.shift(); continue; }
        const step = Math.min(budget, gap);
        const p = { x: actor.x + (next.x - actor.x) * step / gap,
          y: actor.y + (next.y - actor.y) * step / gap };
        if (!traverse(actor, actor, p)) { actor.path = []; break; }
        actor.x = p.x; actor.y = p.y; budget -= step;
        if (step >= gap - 0.000001) actor.path.shift();
      }
      assert.ok(distance(before, actor) <= actor.speed * dt + 0.001);
      assert.ok(context.canStand(actor, actor), `${actor.id} must retain body clearance.`);
    }
    return snapshot;
  };
  return { traffic, actors, context, tick, register };
}
const walker = (id, x, y, goal, extras = {}) => ({ id, x, y, goal, radius: 10,
  speed: 60, mode: 'walking', task: 'original-job', ...extras });

for (const fps of [30, 60, 120]) {
  const a = walker('a', 0, -12, { x: 0, y: 180 });
  const b = walker('b', 0, 12, { x: 0, y: -180 });
  const f = fixture([a, b], { floor: (_actor, p) => Math.abs(p.x) <= (Math.abs(p.y) >= 40 ? 80 : 4),
    edges: [-80, -40, -4, 4, 40, 80] });
  const winners = new Map();
  let yielded = false, ageInBay = 0;
  for (let frame = 0; frame < fps * 12 && (a.y < 179 || b.y > -179); frame += 1) {
    const state = f.tick(fps, true);
    for (const lease of state.active) {
      assert.ok(!winners.has(lease.leaseId) || winners.get(lease.leaseId) === lease.winnerId,
        'A feasible right of way must stay sticky until passing.');
      winners.set(lease.leaseId, lease.winnerId);
      yielded ||= Boolean(lease.point);
      if (lease.point && distance(b, lease.point) < 2) ageInBay = Math.max(ageInBay, lease.age);
    }
  }
  assert.ok(yielded, `${fps} fps: opposing walkers must receive a safe retreat.`);
  assert.ok(a.y > 179 && b.y < -179, `${fps} fps: both original jobs must progress after passing: ${JSON.stringify({ a: copy(a), b: copy(b), traffic: f.traffic.stats() })}`);
  assert.ok(ageInBay > 0.45, 'Retreating and waiting at a bay must preserve waiting age.');
  assert.equal(a.task, 'original-job'); assert.equal(b.task, 'original-job');
}

// The two walkers meet off-centre in a long narrow aisle. The open bay
// lies directly down the aisle; backing away on their centre-to-centre
// bearing instead runs into one of its side walls.
{
  const a = walker('a', -5, -12, { x: -5, y: 180 }, { movable: false });
  const b = walker('b', 5, 12, { x: 5, y: -180 });
  const f = fixture([a, b], { floor: (_actor, p) => Math.abs(p.x) <= (p.y >= 100 ? 80 : 5),
    edges: [-80, -5, 5, 80, 100] });
  let bay = null;
  for (let frame = 0; frame < 120 && !bay; frame++) {
    bay = f.tick(60).active.find(lease => lease.loserId === 'b' && lease.point)?.point;
  }
  assert.ok(bay && bay.y >= 100, 'Find the passing bay beyond the straight section of the aisle.');
}

// The preferred loser has no bay at all. Reverse only after proving the
// original winner can get out of the way on the one wider side.
{
  const a = walker('a', 0, 0, { x: 160, y: 0 });
  const b = walker('b', 24, 0, { x: -160, y: 0 });
  const f = fixture([a, b], { floor: (_actor, p) => p.x < -24 ? Math.abs(p.y) <= 80 : Math.abs(p.y) <= 2,
    edges: [-80, -24, -2, 2, 80] });
  let reverse = null;
  for (let frame = 0; frame < 180 && !reverse; frame += 1) {
    const state = f.tick(60);
    reverse = state.active.find(lease => lease.winnerId === 'b' && lease.loserId === 'a' && lease.point);
  }
  assert.ok(reverse, 'The available bay must be used even if the initial priority favours its occupant.');
  for (let frame = 0; frame < 60; frame += 1) {
    const state = f.tick(60);
    assert.ok(state.active.every(lease => lease.winnerId === 'b'), 'A successful role reversal must not flip back immediately.');
  }
}

// Back pressure joins same-heading followers only behind an already-blocked
// retreat. The tail moves first, then the front walkers retry their bays.
for (const fps of [30, 60, 120]) {
  const actors = [walker('a', 0, 0, { x: 320, y: 0 }, { radius: 14, speed: 88, movable: false }),
    walker('b', 30, 0, { x: -220, y: 0 }, { radius: 14, speed: 88 }),
    walker('c', 58, 0, { x: -220, y: 0 }, { radius: 14, speed: 88 }),
    walker('d', 86, 0, { x: -220, y: 0 }, { radius: 14, speed: 88 })];
  const f = fixture([...actors], { floor: (_actor, p) => Math.abs(p.y) <= (p.x >= 124 ? 66 : 6),
    edges: [-66, -6, 6, 66, 124] });
  let joinedTail = false;
  for (let frame = 0; frame < fps * 40 && (actors[0].x < 300 || actors.slice(1).some(actor => actor.x > -80)); frame += 1) {
    const state = f.tick(fps, true);
    joinedTail ||= state.active.some(lease => lease.loserId === 'd');
    assert.ok(state.active.every(lease => lease.loserId !== 'a'), 'A forced return must never be assigned a retreat.');
    assert.equal(f.traffic.decision(actors[0]), null);
    for (const lease of state.active) if (lease.point) {
      assert.equal(sweptCircleTouchesSolid({ x: 0, y: 0 }, { x: 124, y: 0 }, actors[0].radius + 4,
        { type: 'circle', ...lease.point, radius: 14 }), false,
      'A proposed bay must not close the neck with its future occupant, even if an outer lane endpoint is clear.');
    }
    // These walkers share an exit. Completing that trip removes its body;
    // a finished actor must not occupy everybody else's exact goal forever.
    for (let index = f.actors.length - 1; index >= 0; index -= 1) {
      const actor = f.actors[index];
      if (actor.id !== 'a' && distance(actor, actor.goal) < 0.001) f.actors.splice(index, 1);
    }
  }
  assert.ok(joinedTail, `${fps} fps: the whole blocked convoy must join the traffic lease.`);
  assert.ok(actors[0].x > 300 && actors.slice(1).every(actor => actor.x < -80),
    `${fps} fps: the tail and then the front must clear the original route: ${JSON.stringify({ actors: actors.map(copy), traffic: f.traffic.stats() })}`);
}

// A high initial priority cannot beat growing waiting age forever.
{
  const f = fixture([walker('a', 0, 0, { x: 0, y: 200 }, { priority: 1000 }),
    walker('b', 0, 24, { x: 0, y: -200 })], { leaseSeconds: 0.6 });
  const seen = new Set();
  for (let frame = 0; frame < 180; frame += 1) {
    for (const lease of f.tick(60).active) seen.add(lease.winnerId);
  }
  assert.ok(seen.has('a') && seen.has('b'), 'Waiting age must eventually outweigh the bounded priority boost.');
}

{
  const a = walker('a', 0, 0, { x: 0, y: 200 }), b = walker('b', 0, 24, { x: 0, y: -200 });
  const f = fixture([a, b]);
  for (let frame = 0; frame < 60; frame += 1) f.tick(60);
  const decision = f.traffic.decision(b);
  assert.ok(decision);
  for (let frame = 0; frame < 60; frame += 1) {
    f.traffic.beginFrame(1 / 60, f.actors, f.context); f.register(a);
    assert.equal(f.traffic.renew(b), true, 'An idle hook can keep only its existing courtesy intent alive.');
  }
  assert.equal(f.traffic.valid(b, decision.leaseId), true);
  b.task = 'different-job';
  assert.equal(f.traffic.valid(b, decision.leaseId), false);
  f.tick(60);
  f.traffic.clear();
  assert.equal(f.traffic.stats().leases, 0);
  assert.equal(f.traffic.renew(b), false);
}

{
  const f = fixture([walker('a', 0, 0, { x: 100, y: 0 }), walker('b', 24, 0, { x: 124, y: 0 })]);
  for (let frame = 0; frame < 120; frame += 1) f.tick(60);
  assert.equal(f.traffic.stats().leases, 0, 'Ordinary same-direction flow must not reserve a corridor.');
  const stopped = fixture([walker('a', 0, 0, { x: 5, y: 0 }), walker('b', 40, 0, { x: -100, y: 0 })]);
  for (let frame = 0; frame < 120; frame += 1) stopped.tick(60);
  assert.equal(stopped.traffic.stats().leases, 0, 'Prediction must stop at the actual approach goal.');
}

{
  const a = walker('a', 0, 0, { x: 0, y: 200 }), oldB = walker('b', 0, 24, { x: 0, y: -200 });
  const f = fixture([a, oldB]);
  for (let frame = 0; frame < 60; frame += 1) f.tick(60);
  const leaseId = f.traffic.decision(oldB).leaseId;
  const replacement = { ...oldB, goal: { ...oldB.goal } };
  f.actors[1] = replacement;
  f.traffic.beginFrame(1 / 60, f.actors, f.context);
  assert.equal(f.traffic.valid(oldB, leaseId), false, 'Replacing an actor must invalidate its old queued lease work.');
  assert.equal(f.traffic.renew(oldB), false);
  assert.equal(f.traffic.decision(replacement), null, 'A same-ID replacement must not inherit the previous actor\'s reservation.');
}

{
  const a = walker('a', 0, 0, { x: -200, y: 0 }, { heading: { x: 0, y: 1 } });
  const b = walker('b', 0, 24, { x: -200, y: 24 }, { heading: { x: 0, y: -1 } });
  const f = fixture([a, b]);
  for (let frame = 0; frame < 60; frame += 1) f.tick(60);
  assert.equal(f.traffic.stats().leases, 1,
    'Opposing physical route legs must conflict even when both final task goals point left.');
  const leaseId = f.traffic.decision(b).leaseId;
  a.heading = undefined; b.heading = undefined;
  for (let frame = 0; frame < 30; frame += 1) f.tick(60);
  assert.equal(f.traffic.valid(b, leaseId), true,
    'A pending replan must retain the last explicit route heading for the same task.');
}

console.log('Traffic coordinator PASS: sticky safe passing at 30/60/120 fps, one-sided bays, four-body back pressure and retries, bounded work, age fairness, immutable actor/task validity and idle-hook renewal.');
