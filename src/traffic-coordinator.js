// Right-of-way decisions only. Routes, collisions, task state and physical
// movement remain with the owning actor systems.
import { sweptCircleTouchesSolid } from './collision-geometry.js?v=3-swept-circles';
const point = actor => ({ x: actor.x, y: actor.y });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a, b) => {
  const length = distance(a, b);
  return length > 0.000001 ? { x: (b.x - a.x) / length, y: (b.y - a.y) / length } : { x: 0, y: 0 };
};
const dot = (a, b) => a.x * b.x + a.y * b.y;
const radius = actor => actor.radius ?? 14;
const protectedModes = new Set(['seated-on-furniture', 'climbing-onto-seat', 'climbing-off-seat',
  'couch-flipping', 'couch-sitting', 'couch-standing-up', 'cuddling', 'playing', 'tidying',
  'cooking', 'being-collected', 'carried', 'cuddling-in-room', 'waiting-lucy',
  'household-task', 'watching-bedroom-wing', 'lounging', 'getting-up']);
const bayOffsets = [48, 72, 96, 144, 192, 240].flatMap(back =>
  [-32, 32, -48, 48, -64, 64, -24, 24, 0].map(side => ({ back, side })));
const bayHeadings = ['radial', 'horizontal', 'vertical'];
const baySearchLimit = bayOffsets.length * bayHeadings.length;

export function createTrafficCoordinator({
  getId = actor => actor.id, waitSeconds = 0.45, leaseSeconds = 8,
  intentSeconds = 0.25, maxPairChecks = 48, maxCandidates = 8,
  progressDistance = 12, contactPadding = 28,
} = {}) {
  const records = new Map(), leases = new Map(), membership = new Map(), conflicts = new Map();
  let time = 0, serial = 0, pairI = 0, pairJ = 1, bayCursor = 0;
  let context = {}, pairChecks = 0, candidatesChecked = 0;

  const tokenFor = actor => context.taskToken ? context.taskToken(actor) : actor.mode ?? '';
  const active = record => record?.present && record.intent && time - record.intent.at <= intentSeconds
    && record.intent.speed > 0 && distance(record.actor, record.intent.target) > 0.5
    && tokenFor(record.actor) === record.token;
  const movable = record => active(record) && record.intent.movable
    && !protectedModes.has(record.actor.mode) && !record.actor.onSofaPhone
    && !(record.actor.lyingAmount > 0.01) && record.actor.surface !== 'furniture' && !record.actor.carriedBy;
  const headingFor = record => record.intent.heading ?? direction(record.actor, record.intent.target);
  const rank = record => record.age + Math.max(-2, Math.min(2, record.intent.priority)) * 0.15;
  const preferred = (a, b) => !movable(a) && movable(b) ? a : !movable(b) && movable(a) ? b
    : rank(a) !== rank(b) ? rank(a) > rank(b) ? a : b : String(a.id).localeCompare(String(b.id)) <= 0 ? a : b;

  function resetAnchor(record) {
    record.anchor = point(record.actor);
    record.forward = record.intent ? headingFor(record) : { x: 0, y: 0 };
  }

  function release(lease) {
    if (!lease || !leases.has(lease.id)) return;
    for (const id of lease.members.keys()) {
      if (membership.get(id) === lease.id) membership.delete(id);
      const record = records.get(id);
      if (record) resetAnchor(record);
    }
    leases.delete(lease.id);
  }

  function detach(id) {
    const lease = leases.get(membership.get(id));
    if (!lease) return;
    if (lease.winnerId === id) { release(lease); return; }
    lease.members.delete(id); membership.delete(id);
    if (lease.members.size < 2) release(lease);
  }

  function lineClear(a, b) {
    if (context.hasLineOfSight) return context.hasLineOfSight(a.actor, b.actor);
    return Boolean(context.canTraverseStatic?.({ ...a.actor, radius: 0 }, a.actor, b.actor));
  }

  function physicalConflict(a, b) {
    if (!active(a) || !active(b)) return false;
    const separation = distance(a.actor, b.actor), clearance = radius(a.actor) + radius(b.actor);
    if (separation > clearance + contactPadding || !lineClear(a, b)) return false;
    const headingA = headingFor(a), headingB = headingFor(b);
    const relative = { x: b.actor.x - a.actor.x, y: b.actor.y - a.actor.y };
    const velocity = { x: headingA.x * a.intent.speed - headingB.x * b.intent.speed,
      y: headingA.y * a.intent.speed - headingB.y * b.intent.speed };
    const speedSquared = dot(velocity, velocity);
    if (speedSquared < 0.000001 || dot(relative, velocity) <= 0) return false;
    const horizon = Math.min(0.6, distance(a.actor, a.intent.target) / a.intent.speed,
      distance(b.actor, b.intent.target) / b.intent.speed, dot(relative, velocity) / speedSquared);
    return Math.hypot(relative.x - velocity.x * horizon, relative.y - velocity.y * horizon) < clearance + 2;
  }

  function backPressure(front, behind) {
    const lease = leases.get(membership.get(front.id));
    if (!lease || lease.winnerId === front.id || !active(behind) || !movable(behind)
      || membership.get(behind.id) === lease.id || !lineClear(front, behind)) return false;
    const winner = records.get(lease.winnerId), member = lease.members.get(front.id);
    if (!winner || distance(front.actor, behind.actor) > radius(front.actor) + radius(behind.actor) + contactPadding) return false;
    const retreat = member.point ? direction(front.actor, member.point) : direction(winner.actor, front.actor);
    const relative = { x: behind.actor.x - front.actor.x, y: behind.actor.y - front.actor.y };
    const ahead = dot(relative, retreat);
    const lateral = Math.abs(relative.x * retreat.y - relative.y * retreat.x);
    if (ahead <= 0 || lateral >= radius(front.actor) + radius(behind.actor) + 2) return false;
    // This is propagation of an existing, physically blocked retreat only.
    // Ordinary same-direction walkers never create a reservation themselves.
    const other = leases.get(membership.get(behind.id));
    if (other) connectConflict(front, behind);
    else addMember(lease, behind);
    front.conflictingUntil = time + intentSeconds;
    behind.conflictingUntil = time + intentSeconds;
    return true;
  }

  function addMember(lease, record) {
    if (lease.members.has(record.id)) return;
    lease.members.set(record.id, { token: record.token, origin: point(record.actor),
      point: null, candidateIndex: 0 });
    membership.set(record.id, lease.id);
  }

  function createLease(a, b) {
    if (!movable(a) && !movable(b)) return;
    const winner = preferred(a, b);
    const lease = { id: `traffic-${++serial}`, winnerId: winner.id, members: new Map(),
      created: time, expires: time + leaseSeconds, forward: headingFor(winner) };
    leases.set(lease.id, lease);
    addMember(lease, a); addMember(lease, b);
  }

  function connectConflict(a, b) {
    let first = leases.get(membership.get(a.id)), second = leases.get(membership.get(b.id));
    if (!first && !second) { createLease(a, b); return; }
    if (first && second && first.id === second.id) return;
    if (!first || !second) {
      const lease = first ?? second, newcomer = first ? b : a;
      if (!movable(newcomer)) {
        const oldWinner = records.get(lease.winnerId);
        if (oldWinner && !movable(oldWinner)) return;
        const existing = [...lease.members.keys()].map(id => records.get(id)).filter(active);
        release(lease);
        createLease(newcomer, oldWinner);
        const replacement = leases.get(membership.get(newcomer.id));
        if (replacement) for (const record of existing) addMember(replacement, record);
        return;
      }
      addMember(lease, newcomer);
      return;
    }
    // Connected conflicts need one shared winner; disjoint pair reservations
    // otherwise form a circular wait. Preserve the older group's winner.
    const firstFixed = !movable(records.get(first.winnerId)), secondFixed = !movable(records.get(second.winnerId));
    if (firstFixed && secondFixed) return;
    if ((!firstFixed && secondFixed) || (firstFixed === secondFixed && first.created > second.created)) [first, second] = [second, first];
    const secondMembers = [...second.members.keys()].map(id => records.get(id)).filter(Boolean);
    release(second);
    for (const record of secondMembers) addMember(first, record);
  }

  function passed(lease, winner, loser) {
    const relative = { x: winner.actor.x - loser.actor.x, y: winner.actor.y - loser.actor.y };
    return dot(relative, lease.forward) > radius(winner.actor) + radius(loser.actor) + 8
      && !physicalConflict(winner, loser);
  }

  function chooseBay(lease, loser, member, prospectiveWinner = null) {
    if (member.candidateIndex >= baySearchLimit || !movable(loser)) return;
    const winner = prospectiveWinner ?? records.get(lease.winnerId);
    if (!winner) return;
    const radial = direction(winner.actor, member.origin);
    const headingIndex = Math.floor(member.candidateIndex / bayOffsets.length);
    const heading = bayHeadings[headingIndex];
    const candidate = bayOffsets[member.candidateIndex++ % bayOffsets.length];
    // Two bodies meeting off-centre in a corridor can face each other at an
    // angle to the walls. Try retreating along its axes if radial bays fail.
    let away = radial;
    if (heading !== 'radial') {
      if (Math.abs(radial.x) < 0.000001 || Math.abs(radial.y) < 0.000001) {
        member.candidateIndex = baySearchLimit; // the only retreating axis was already tested
        return;
      }
      away = heading === 'horizontal' ? { x: Math.sign(radial.x), y: 0 } : { x: 0, y: Math.sign(radial.y) };
    }
    if (Math.hypot(away.x, away.y) < 0.5) return;
    const side = { x: -away.y, y: away.x };
    const bay = { x: member.origin.x + away.x * candidate.back + side.x * candidate.side,
      y: member.origin.y + away.y * candidate.back + side.y * candidate.side };
    const reserved = [...leases.values()].flatMap(other => [...other.members.entries()]
      .filter(([id, entry]) => id !== loser.id && entry.point)
      .map(([id, entry]) => ({ record: records.get(id), point: entry.point })));
    if (reserved.some(other => other.record && distance(bay, other.point)
      < radius(loser.actor) + radius(other.record.actor) + 8)) return;
    const back = { x: member.origin.x + away.x * candidate.back,
      y: member.origin.y + away.y * candidate.back };
    const clearPath = (actor, from, to, staticOnly) => {
      const check = staticOnly ? context.canTraverseStatic : context.canTraverse;
      return Boolean(check?.(actor, from, to));
    };
    const futureClear = (actor, from, to, future) => !future.some(other => other.record
      && sweptCircleTouchesSolid(from, to, radius(actor) + 4,
        { type: 'circle', ...other.point, radius: radius(other.record.actor) }));
    const straightOrTurn = (actor, from, turn, to, staticOnly, future = reserved) => (
      clearPath(actor, from, to, staticOnly) && futureClear(actor, from, to, future))
      || (clearPath(actor, from, turn, staticOnly) && futureClear(actor, from, turn, future)
        && clearPath(actor, turn, to, staticOnly) && futureClear(actor, turn, to, future));
    if (!context.canStandStatic?.(loser.actor, bay) || !context.canStand?.(loser.actor, bay)
      || !straightOrTurn(loser.actor, loser.actor, back, bay, true)
      || !straightOrTurn(loser.actor, loser.actor, back, bay, false)) return;
    const passingGap = radius(winner.actor) + radius(loser.actor) + 8;
    for (const sign of [1, -1]) {
      const lane = { x: bay.x + side.x * passingGap * sign, y: bay.y + side.y * passingGap * sign };
      if (reserved.some(other => other.record && distance(lane, other.point)
        < radius(winner.actor) + radius(other.record.actor) + 4)) continue;
      const along = dot({ x: lane.x - winner.actor.x, y: lane.y - winner.actor.y }, away);
      const turn = { x: winner.actor.x + away.x * along, y: winner.actor.y + away.y * along };
      if (context.canStandStatic?.(winner.actor, lane)
        && straightOrTurn(winner.actor, winner.actor, turn, lane, true,
          [...reserved, { record: loser, point: bay }])) {
        member.point = bay;
        return;
      }
    }
  }

  function pendingBayWork() {
    const work = [];
    for (const lease of leases.values()) {
      const losers = [...lease.members.entries()].filter(([id]) => id !== lease.winnerId);
      for (const [id, member] of losers) {
        if (!member.point && member.candidateIndex >= baySearchLimit) {
          const positions = [...lease.members.keys()].filter(other => other !== id)
            .map(other => [other, point(records.get(other).actor)]);
          if (!member.failedPositions) member.failedPositions = positions;
          else if (member.failedPositions.some(([other, previous]) => {
            const current = records.get(other);
            return !current || distance(previous, current.actor) >= Math.max(progressDistance, radius(current.actor));
          })) {
            member.candidateIndex = 0; member.failedPositions = null;
          }
        }
        if (!member.point && member.candidateIndex < baySearchLimit) {
          work.push({ lease, member, loser: records.get(id) });
        }
      }
      // Some passages have a bay on only one side. Keep the preferred right
      // of way while looking, then reverse it only after the original winner
      // has an actual safe retreat. Failed searches never flip both walkers.
      const originalWinner = records.get(lease.winnerId);
      if (lease.reverseTried || !movable(originalWinner) || !losers.length
        || !losers.every(([, member]) => !member.point && member.candidateIndex >= baySearchLimit)) continue;
      const nextWinner = losers.map(([id]) => records.get(id)).filter(active)
        .sort((a, b) => rank(b) - rank(a) || String(a.id).localeCompare(String(b.id)))[0];
      if (!nextWinner) continue;
      const member = lease.members.get(originalWinner.id);
      if (member.candidateIndex >= baySearchLimit) { lease.reverseTried = true; continue; }
      work.push({ lease, member, loser: originalWinner, prospectiveWinner: nextWinner });
    }
    return work;
  }

  function beginFrame(dt, actors, nextContext = {}) {
    if (!(dt >= 0) || !Number.isFinite(dt)) throw new RangeError('Traffic time must be finite and non-negative.');
    time += dt; context = nextContext; pairChecks = 0; candidatesChecked = 0;
    for (const record of records.values()) record.present = false;
    for (const actor of actors) {
      const id = getId(actor);
      if (id == null) continue;
      let record = records.get(id);
      if (!record) {
        record = { id, actor, token: tokenFor(actor), intent: null, age: 0, anchor: point(actor),
          forward: { x: 0, y: 0 }, conflictingUntil: -Infinity };
        records.set(id, record);
      }
      if (record.actor !== actor) {
        detach(id); record.intent = null; record.age = 0; record.token = tokenFor(actor);
        record.anchor = point(actor); record.forward = { x: 0, y: 0 };
      }
      record.actor = actor; record.present = true;
    }
    for (const record of [...records.values()]) {
      if (!active(record)) {
        detach(record.id); record.age = 0; record.conflictingUntil = -Infinity;
        if (!record.present) records.delete(record.id);
        continue;
      }
      const lease = leases.get(membership.get(record.id));
      const yielding = lease && lease.winnerId !== record.id;
      if (!yielding && dot(record.forward, headingFor(record)) < 0.5) resetAnchor(record);
      const advance = { x: record.actor.x - record.anchor.x, y: record.actor.y - record.anchor.y };
      if (!yielding && dot(advance, record.forward) >= progressDistance) {
        record.age = 0; record.conflictingUntil = -Infinity; resetAnchor(record);
      }
    }
    for (const lease of [...leases.values()]) {
      const winner = records.get(lease.winnerId);
      if (!active(winner) || time >= lease.expires) { release(lease); continue; }
      for (const [id, member] of [...lease.members]) {
        if (id === lease.winnerId) continue;
        const loser = records.get(id);
        if (!active(loser) || member.token !== loser.token || passed(lease, winner, loser)) {
          lease.members.delete(id); membership.delete(id);
          if (loser) resetAnchor(loser);
        }
      }
      if (lease.members.size < 2) release(lease);
    }
    const current = [...records.values()].filter(active).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const count = current.length, totalPairs = count * (count - 1) / 2;
    for (let check = 0; check < Math.min(maxPairChecks, totalPairs); check += 1) {
      if (pairI >= count - 1 || pairJ >= count) { pairI = 0; pairJ = 1; }
      const a = current[pairI], b = current[pairJ];
      pairJ += 1;
      if (pairJ >= count) { pairI += 1; pairJ = pairI + 1; }
      pairChecks += 1;
      const key = JSON.stringify([a.id, b.id]);
      if (physicalConflict(a, b)) {
        conflicts.set(key, { a: a.id, b: b.id, until: time + intentSeconds });
        a.conflictingUntil = time + intentSeconds; b.conflictingUntil = time + intentSeconds;
      } else {
        conflicts.delete(key);
        backPressure(a, b) || backPressure(b, a);
      }
    }
    for (const record of current) {
      const lease = leases.get(membership.get(record.id));
      if ((record.conflictingUntil >= time || (lease && lease.winnerId !== record.id))
        && (!lease || lease.winnerId !== record.id)) record.age += dt;
    }
    for (const [key, conflict] of [...conflicts]) {
      const a = records.get(conflict.a), b = records.get(conflict.b);
      if (conflict.until < time || !active(a) || !active(b)) { conflicts.delete(key); continue; }
      if (a.age >= waitSeconds && b.age >= waitSeconds) connectConflict(a, b);
    }
    const waiting = pendingBayWork();
    for (let work = 0; work < maxCandidates && waiting.length; work += 1) {
      const entry = waiting[bayCursor++ % waiting.length];
      if (!entry.loser || entry.member.point || entry.member.candidateIndex >= baySearchLimit) continue;
      candidatesChecked += 1;
      chooseBay(entry.lease, entry.loser, entry.member, entry.prospectiveWinner);
      if (entry.prospectiveWinner && entry.member.point) {
        const newWinner = entry.prospectiveWinner;
        entry.lease.winnerId = newWinner.id;
        entry.lease.forward = headingFor(newWinner);
        entry.lease.expires = time + leaseSeconds;
        entry.lease.reverseTried = true;
        for (const [id, member] of entry.lease.members) {
          if (id === entry.loser.id) continue;
          member.point = null; member.candidateIndex = 0;
          const record = records.get(id);
          if (record) member.origin = point(record.actor);
        }
      }
    }
  }

  function intent(actor, target, { speed = actor.speed ?? 88, priority = 0, movable: mayMove = true, heading } = {}) {
    const id = getId(actor);
    if (id == null || !target || ![target.x, target.y, speed].every(Number.isFinite)) return;
    let record = records.get(id);
    if (!record) {
      record = { id, actor, token: tokenFor(actor), age: 0, intent: null,
        anchor: point(actor), forward: direction(actor, target), conflictingUntil: -Infinity, present: true };
      records.set(id, record);
    }
    const token = tokenFor(actor);
    if (record.token !== token) {
      detach(id); record.age = 0; record.token = token; record.intent = null;
    }
    record.actor = actor;
    const first = !record.intent;
    const explicitHeading = heading && Number.isFinite(heading.x) && Number.isFinite(heading.y)
      && Math.hypot(heading.x, heading.y) > 0.000001
      ? direction({ x: 0, y: 0 }, heading) : record.intent?.heading ?? null;
    record.intent = { target: point(target), speed, priority: Number(priority) || 0,
      movable: mayMove, heading: explicitHeading, at: time };
    if (first) resetAnchor(record);
    if (!active(record)) detach(id);
  }

  function decision(actor) {
    const id = getId(actor), lease = leases.get(membership.get(id));
    if (!lease || lease.winnerId === id) return null;
    const record = records.get(id), member = lease.members.get(id);
    if (record?.actor !== actor || !active(record) || !movable(record) || member.token !== record.token) return null;
    return { kind: member.point ? 'retreat' : 'wait',
      ...(member.point ? { point: point(member.point) } : {}), leaseId: lease.id };
  }

  function renew(actor) {
    const id = getId(actor), record = records.get(id);
    if (!membership.has(id) || !record?.present || record.actor !== actor
      || !record.intent || tokenFor(actor) !== record.token) return false;
    record.actor = actor;
    record.intent.at = time;
    return true;
  }

  function valid(actor, leaseId) {
    const value = decision(actor);
    return Boolean(value && value.leaseId === leaseId);
  }

  function clear() {
    records.clear(); leases.clear(); membership.clear(); conflicts.clear();
    pairI = 0; pairJ = 1; bayCursor = 0;
  }

  function stats() {
    const activeLeases = [];
    for (const lease of leases.values()) {
      for (const [id, member] of lease.members) if (id !== lease.winnerId) {
        activeLeases.push({ leaseId: lease.id, winnerId: lease.winnerId, loserId: id,
          point: member.point ? point(member.point) : null, age: records.get(id)?.age ?? 0 });
      }
    }
    return { time, leases: leases.size, active: activeLeases,
      waitingAges: Object.fromEntries([...records].map(([id, record]) => [id, record.age])),
      pairChecks, candidatesChecked };
  }

  return { beginFrame, intent, renew, decision, valid, clear, stats };
}
