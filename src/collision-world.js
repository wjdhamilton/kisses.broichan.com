import { circleTouchesPreparedSolid, prepareCollider, sweptCircleTouchesSolid } from './collision-geometry.js?v=4-snapshot-geometry';

const MAX_CELLS = 512;
const MAX_CACHED_QUERIES = 4096;

// This padding only broadens candidate selection. Narrow-phase collision keeps
// the original strict comparisons, including exact tangent exclusion.
function boundsPadding(left, top, right, bottom, x, y = 0) {
  return Number.EPSILON * 64 * Math.max(1,
    Math.abs(left), Math.abs(top), Math.abs(right), Math.abs(bottom), Math.abs(x), Math.abs(y));
}

function colliderBounds(solid) {
  if (![solid.x, solid.y].every(Number.isFinite)) return null;
  let left, top, right, bottom;
  if (solid.type === 'circle') {
    if (!Number.isFinite(solid.radius) || solid.radius < 0) return null;
    left = solid.x - solid.radius;
    right = solid.x + solid.radius;
    top = solid.y - solid.radius;
    bottom = solid.y + solid.radius;
  } else if (solid.type === 'rect' || solid.type === 'rotated-rect') {
    if (![solid.width, solid.height].every(Number.isFinite) || solid.width < 0 || solid.height < 0) return null;
    if (solid.type === 'rect') {
      left = solid.x;
      right = solid.x + solid.width;
      top = solid.y;
      bottom = solid.y + solid.height;
    } else {
      const extentX = (Math.abs(solid.cosine) * solid.width + Math.abs(solid.sine) * solid.height) / 2;
      const extentY = (Math.abs(solid.sine) * solid.width + Math.abs(solid.cosine) * solid.height) / 2;
      left = solid.centreX - extentX;
      right = solid.centreX + extentX;
      top = solid.centreY - extentY;
      bottom = solid.centreY + extentY;
    }
  } else return null;
  if (![left, top, right, bottom].every(Number.isFinite)) return null;
  const padding = boundsPadding(left, top, right, bottom, solid.x, solid.y);
  return { left: left - padding, top: top - padding, right: right + padding, bottom: bottom + padding };
}

function cellRange(bounds, cellSize) {
  const left = Math.floor(bounds.left / cellSize);
  const top = Math.floor(bounds.top / cellSize);
  const right = Math.floor(bounds.right / cellSize);
  const bottom = Math.floor(bounds.bottom / cellSize);
  if (![left, top, right, bottom].every(Number.isSafeInteger)
    || (right - left + 1) * (bottom - top + 1) > MAX_CELLS) return null;
  return { left, top, right, bottom };
}

// Searches retain this geometry across frames. All shared query state belongs
// to this one layout, so a rebuild cannot alter a search already in progress.
function buildCollisionIndex(source, cellSize) {
  const prepared = Object.freeze(source.map(prepareCollider));
  const orderedIndices = [];
  const unindexed = [];
  const cells = new Map();
  const candidatesCache = new Map();
  prepared.forEach((solid, index) => {
    orderedIndices.push(index);
    const bounds = colliderBounds(solid);
    const range = bounds && cellRange(bounds, cellSize);
    if (!range) {
      unindexed.push(index);
      return;
    }
    for (let y = range.top; y <= range.bottom; y += 1) {
      for (let x = range.left; x <= range.right; x += 1) {
        const key = `${x}:${y}`;
        const bucket = cells.get(key);
        if (bucket) bucket.push(index);
        else cells.set(key, [index]);
      }
    }
  });

  function candidateIndices(left, top, right, bottom, radius) {
    const extent = Math.abs(radius);
    const padding = boundsPadding(left, top, right, bottom, extent);
    const range = cellRange({
      left: left - extent - padding,
      top: top - extent - padding,
      right: right + extent + padding,
      bottom: bottom + extent + padding,
    }, cellSize);
    if (!range) return orderedIndices;
    const key = `${range.left}:${range.top}:${range.right}:${range.bottom}`;
    const cached = candidatesCache.get(key);
    if (cached) return cached;
    const indices = new Set(unindexed);
    for (let cellY = range.top; cellY <= range.bottom; cellY += 1) {
      for (let cellX = range.left; cellX <= range.right; cellX += 1) {
        const bucket = cells.get(`${cellX}:${cellY}`);
        if (bucket) for (const index of bucket) indices.add(index);
      }
    }
    const result = [...indices].sort((a, b) => a - b);
    if (candidatesCache.size >= MAX_CACHED_QUERIES) candidatesCache.clear();
    candidatesCache.set(key, result);
    return result;
  }

  function hitsSolid(x, y, radius, ignoredSolidIds) {
    for (const index of candidateIndices(x, y, x, y, radius)) {
      if (ignoredSolidIds?.has(prepared[index].id)) continue;
      if (circleTouchesPreparedSolid(x, y, radius, prepared[index])) return true;
    }
    return false;
  }

  function sweepIndices(from, to, radius) {
    return candidateIndices(Math.min(from.x, to.x), Math.min(from.y, to.y),
      Math.max(from.x, to.x), Math.max(from.y, to.y), radius);
  }

  function sweepHitsSolid(from, to, radius, ignoredSolidIds) {
    for (const index of sweepIndices(from, to, radius)) {
      const solid = prepared[index];
      if (!ignoredSolidIds?.has(solid.id) && sweptCircleTouchesSolid(from, to, radius, solid)) return true;
    }
    return false;
  }

  function candidatesForCircle(x, y, radius) {
    return candidateIndices(x, y, x, y, radius).map(index => source[index]);
  }

  function candidatesForSweep(from, to, radius) {
    return sweepIndices(from, to, radius).map(index => source[index]);
  }

  function touchingSolids(x, y, radius) {
    const hits = [];
    for (const index of candidateIndices(x, y, x, y, radius)) {
      if (circleTouchesPreparedSolid(x, y, radius, prepared[index])) hits.push(source[index]);
    }
    return hits;
  }

  const snapshot = Object.freeze({ solids: prepared, hitsSolid, sweepHitsSolid });
  return { snapshot, touchingSolids, candidatesForCircle, candidatesForSweep };
}

// Only static solids belong here. Live actors retain their current-state checks.
// Array replacement and push/pop are detected automatically; moved geometry,
// same-length replacement or reordering requires an explicit rebuild.
export function createCollisionWorld(initialSolids, { cellSize = 96 } = {}) {
  if (!Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError('Collision cellSize must be positive and finite.');
  let solids, sourceLength, index;
  let revision = 0;

  function rebuild(nextSolids = solids) {
    index = buildCollisionIndex(nextSolids, cellSize);
    solids = nextSolids;
    sourceLength = solids.length;
    revision += 1;
  }

  function syncSolids(nextSolids = solids) {
    if (nextSolids === solids && nextSolids.length === sourceLength) return false;
    rebuild(nextSolids);
    return true;
  }

  function current() {
    syncSolids();
    return index;
  }

  rebuild(initialSolids);
  return {
    syncSolids, rebuild,
    get revision() { return revision; },
    get snapshot() { return current().snapshot; },
    hitsSolid: (...args) => current().snapshot.hitsSolid(...args),
    sweepHitsSolid: (...args) => current().snapshot.sweepHitsSolid(...args),
    candidatesForCircle: (...args) => current().candidatesForCircle(...args),
    candidatesForSweep: (...args) => current().candidatesForSweep(...args),
    touchingSolids: (...args) => current().touchingSolids(...args),
  };
}
