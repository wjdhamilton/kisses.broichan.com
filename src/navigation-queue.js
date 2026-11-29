// One cooperative budget for all runtime route requests. Searches publish
// values only; movement and task ownership remain with their callers.
const CACHE_KEYS_PER_OWNER = 32;
const RESULT_FRAMES = 30;
const PENDING = Object.freeze({ status: 'pending' });
const UNREACHABLE = Object.freeze({ status: 'unreachable' });

export function createNavigationQueue({
  budgetMs = 2, maxSteps = 256, now = () => performance.now(),
} = {}) {
  if (!Number.isFinite(budgetMs) || budgetMs < 0) throw new RangeError('Navigation budget must be finite and non-negative.');
  if (!Number.isInteger(maxSteps) || maxSteps < 0) throw new RangeError('Navigation step limit must be a non-negative integer.');
  const owners = new Map();
  const expiring = new Map();
  let cursor = null, pending = 0, cached = 0, frame = 0;
  let completed = 0, cancelled = 0, evicted = 0, totalSteps = 0;
  let lastAdvanceSteps = 0, lastAdvanceMs = 0;
  let maxAdvanceSteps = 0, maxAdvanceMs = 0, totalAdvanceMs = 0;

  function enqueue(job) {
    if (!cursor) { cursor = job; job.next = job; job.previous = job; }
    else {
      job.previous = cursor.previous;
      job.next = cursor;
      cursor.previous.next = job;
      cursor.previous = job;
    }
    job.queued = true;
    pending += 1;
  }

  function dequeue(job) {
    if (!job.queued) return;
    if (job.next === job) cursor = null;
    else {
      job.previous.next = job.next;
      job.next.previous = job.previous;
      if (cursor === job) cursor = job.next;
    }
    job.next = null; job.previous = null; job.queued = false;
    pending -= 1;
  }

  function remove(job) {
    if (job.queued) { cancelled += 1; dequeue(job); }
    const cache = owners.get(job.owner);
    if (cache?.get(job.key) === job) {
      cache.delete(job.key);
      cached -= 1;
      if (!cache.size) owners.delete(job.owner);
    }
    if (job.completedFrame !== null) {
      const expires = job.completedFrame + RESULT_FRAMES;
      const bucket = expiring.get(expires);
      if (bucket?.delete(job) && !bucket.size) expiring.delete(expires);
    }
    job.iterator = null;
    job.createIterator = null;
  }

  function valid(job) {
    return !job.isCurrent || job.isCurrent();
  }

  function value(job) {
    if (job.status === 'pending') return PENDING;
    if (job.status === 'unreachable') return UNREACHABLE;
    // Callers may shift route arrays or adjust points. They never receive the
    // cache's array/point objects, including on a repeated successful request.
    return { status: 'found', route: job.route.map(point => ({ ...point })) };
  }

  function request(owner, key, createIterator, { isCurrent, priority = 0, consumeFound = false } = {}) {
    let cache = owners.get(owner);
    if (cache) {
      for (const job of [...cache.values()]) if (!valid(job)) remove(job);
      cache = owners.get(owner);
    }
    let job = cache?.get(key);
    if (job) {
      // Map order is the per-owner LRU order, independent of queue turns.
      cache.delete(key); cache.set(key, job);
      job.priority = priority;
      const result = value(job);
      if (consumeFound && job.status === 'found') remove(job);
      return result;
    }
    if (isCurrent && !isCurrent()) return UNREACHABLE;
    if (typeof createIterator !== 'function') throw new TypeError('A navigation request needs a lazy iterator factory.');
    if (!cache) { cache = new Map(); owners.set(owner, cache); }
    if (cache.size >= CACHE_KEYS_PER_OWNER) {
      const oldest = cache.values().next().value;
      remove(oldest); evicted += 1;
      // Evicting the owner's sole entry can remove its map.
      if (!owners.has(owner)) owners.set(owner, cache);
    }
    job = { owner, key, createIterator, isCurrent, priority, status: 'pending',
      iterator: null, publication: null, route: null, completedFrame: null, queued: false };
    cache.set(key, job); cached += 1;
    enqueue(job);
    return PENDING;
  }

  function finish(job, status) {
    job.status = status;
    job.completedFrame = frame;
    const expires = frame + RESULT_FRAMES;
    if (!expiring.has(expires)) expiring.set(expires, new Set());
    expiring.get(expires).add(job);
    job.iterator = null; job.createIterator = null; job.publication = null;
    completed += 1;
    dequeue(job);
  }

  function advance() {
    frame += 1;
    const started = now();
    // A temporary owner may never ask for another route. Release its result
    // on expiry without scanning other owners or their in-progress searches.
    const expired = expiring.get(frame);
    if (expired) for (const job of expired) remove(job);
    let steps = 0;
    const available = () => steps < maxSteps && now() - started < budgetMs;
    while (cursor && available()) {
      const job = cursor;
      cursor = job.next;
      // Bounded weighted round robin: urgent work receives extra units, but
      // no request can keep another owner out of the next complete round.
      const quantum = 1 + Math.min(3, Math.max(0, Math.floor(Number(job.priority) || 0)));
      for (let unit = 0; unit < quantum && job.queued && available(); unit += 1) {
        steps += 1;
        if (!valid(job)) { remove(job); break; }
        if (job.publication) {
          const publication = job.publication;
          if (publication.index < publication.source.length) {
            publication.route.push(Object.freeze({ ...publication.source[publication.index++] }));
          } else {
            job.route = Object.freeze(publication.route);
            finish(job, 'found');
          }
          continue;
        }
        if (!job.iterator) {
          job.iterator = job.createIterator();
          if (!job.iterator || typeof job.iterator.next !== 'function') {
            remove(job);
            throw new TypeError('A navigation factory must return an iterator.');
          }
          continue;
        }
        const result = job.iterator.next();
        if (result.done) {
          if (Array.isArray(result.value)) {
            // Copy/freeze publication is cooperative too. A long reconstruction
            // cannot escape the frame budget when its generator completes.
            job.publication = { source: result.value, route: [], index: 0 };
          } else finish(job, 'unreachable');
        }
      }
    }
    lastAdvanceSteps = steps;
    lastAdvanceMs = Math.max(0, now() - started);
    totalSteps += steps;
    maxAdvanceSteps = Math.max(maxAdvanceSteps, steps);
    maxAdvanceMs = Math.max(maxAdvanceMs, lastAdvanceMs);
    totalAdvanceMs += lastAdvanceMs;
    return stats();
  }

  function cancel(owner) {
    const cache = owners.get(owner);
    if (cache) for (const job of [...cache.values()]) remove(job);
  }

  function clear() {
    for (const owner of [...owners.keys()]) cancel(owner);
  }

  function stats() {
    return { frame, pending, owners: owners.size, cached, completed, cancelled,
      evicted, lastAdvanceSteps, lastAdvanceMs, totalSteps,
      maxAdvanceSteps, maxAdvanceMs, totalAdvanceMs };
  }

  return { request, advance, cancel, clear, stats };
}
