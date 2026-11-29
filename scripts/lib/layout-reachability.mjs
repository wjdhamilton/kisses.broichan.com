import { circleTouchesSolid } from '../../src/collision-geometry.js';
import { makeWorldSolids } from '../../src/runtime-world.js';

// These fixtures probe the authored layout itself. Use the same closed doors
// and furniture parts as play, then check positions independently of the router.
export function layoutFixture(layers) {
  const { playerRadius, walkableRegions, doorwayBridges } = layers.collisionGeometry;
  const floors = [...walkableRegions, ...doorwayBridges.map(bridge => bridge.rect)];
  const entitiesById = new Map([...layers.fixedFixtures, ...layers.furniture].map(entity => [entity.id, entity]));
  const solids = makeWorldSolids(layers, layers.furniture, entitiesById);
  function canStandAt({ x, y }, ignoredIds) {
    return floors.some(rect => x >= rect.x + playerRadius && x <= rect.x + rect.width - playerRadius
      && y >= rect.y + playerRadius && y <= rect.y + rect.height - playerRadius)
      && !solids.some(solid => !ignoredIds?.includes(solid.id) && circleTouchesSolid(x, y, playerRadius, solid));
  }
  return { entitiesById, solids, canStandAt };
}

// A four-neighbour flood fill at two world units gives the circulation and
// item checks the same independent reachability witness from the player's bed.
export function reachableFloor(spawn, canStandAt) {
  if (!canStandAt(spawn)) throw new Error('The starting position is not on standable floor.');
  const points = [spawn];
  const visitedByRow = new Map([[spawn.y, new Set([spawn.x])]]);
  const offsets = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  for (let index = 0; index < points.length; index++) {
    const point = points[index];
    for (const [dx, dy] of offsets) {
      const x = point.x + dx, y = point.y + dy;
      let row = visitedByRow.get(y);
      if (!row) {
        row = new Set();
        visitedByRow.set(y, row);
      }
      if (row.has(x)) continue;
      row.add(x);
      const next = { x, y };
      if (canStandAt(next)) points.push(next);
    }
  }
  return points;
}
