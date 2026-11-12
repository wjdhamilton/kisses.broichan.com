import { entityCollider } from './collision-geometry.js?v=2-prepared-colliders';
import { createCollisionWorld } from './collision-world.js?v=1';
import { furnitureWithPlayabilityOverrides } from './playability-overrides.js?v=3-source-plan';

// Authored/applied geometry and mission furniture pass through the same rebuild.
// Moving actors stay outside this world and are checked live by the simulation.
export function makeWorldSolids(layers, furniture, fixturesById) {
  const geometry = layers.collisionGeometry;
  const solids = geometry.structuralSolids.map((shape, index) => ({ id: `wall-${index}`, type: 'rect', ...shape }));
  // Exterior door apertures are cut out of the rendered walls, but the doors
  // are closed during indoor play. Keep them solid even where an internal
  // navigation bridge overlaps the outside edge of the house.
  for (const door of layers.architecture?.doors ?? []) {
    if (door.exterior) solids.push({ id: door.id, type: 'rect', ...door.portal });
  }
  for (const id of geometry.closedFixtureIds) {
    const shape = entityCollider(fixturesById.get(id));
    if (shape) solids.push({ id, ...shape });
  }
  for (const item of furniture.filter(entity => entity.collides)) {
    if (item.collisionParts) {
      for (const part of item.collisionParts) solids.push({ id: item.id,
        type: part.rotationDegrees ? 'rotated-rect' : 'rect', ...part });
    } else {
      const shape = entityCollider(item);
      if (shape) solids.push({ id: item.id, ...shape });
    }
  }
  return solids;
}

export function createRuntimeWorld(initialLayers) {
  const navigationStaticCache = new Map();
  const collision = createCollisionWorld([]);
  let geometry;

  function rebuild(layers, {
    furniture = furnitureWithPlayabilityOverrides(layers.furniture),
    fixedFixtures = furnitureWithPlayabilityOverrides(layers.fixedFixtures),
  } = {}) {
    const furnitureById = new Map(furniture.map(item => [item.id, item]));
    const fixturesById = new Map(fixedFixtures.map(item => [item.id, item]));
    const concealmentById = new Map(layers.concealmentZones.map(zone => [zone.id, zone]));
    const solids = makeWorldSolids(layers, furniture, fixturesById);
    geometry = { furniture, fixedFixtures, furnitureById, fixturesById, concealmentById, solids };
    collision.rebuild(solids);
    navigationStaticCache.clear();
    return geometry;
  }

  function syncSolids(solids) {
    const previousRevision = collision.revision;
    collision.syncSolids(solids);
    if (collision.revision !== previousRevision) navigationStaticCache.clear();
  }

  rebuild(initialLayers);
  return {
    get geometry() { return geometry; },
    rebuild, syncSolids, navigationStaticCache,
    hitsSolid(solids, x, y, radius, ignoredSolidIds) {
      syncSolids(solids);
      return collision.hitsSolid(x, y, radius, ignoredSolidIds);
    },
  };
}
