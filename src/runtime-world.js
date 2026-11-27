import { entityCollider } from './collision-geometry.js?v=2-prepared-colliders';
import { createCollisionWorld } from './collision-world.js?v=1';
import { furnitureWithPlayabilityOverrides } from './playability-overrides.js?v=3-source-plan';

// Authored/applied geometry and mission furniture pass through the same rebuild.
// Moving actors stay outside this world and are checked live by the simulation.
export function makeWorldSolids(layers, furniture, fixturesById) {
  const geometry = layers.collisionGeometry;
  const solids = geometry.structuralSolids.map((shape, index) => ({ id: `wall-${index}`, type: 'rect', ...shape }));
  // Keep closed doors solid even where the floor extends through the opening.
  for (const door of layers.architecture?.doors ?? []) {
    if (door.exterior || door.closed) solids.push({ id: door.id, type: 'rect', ...door.portal });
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

  function moveFurniture(item) {
    const { furniture, furnitureById, solids } = geometry;
    furniture[furniture.findIndex(previous => previous.id === item.id)] = item;
    furnitureById.set(item.id, item);
    if (!item.collides) return;
    const index = solids.findIndex(solid => solid.id === item.id);
    solids[index] = { id: item.id, ...entityCollider(item) };
    // Live traversal checks the moved obstacle. Keep local traffic decisions
    // and in-flight route snapshots for actors elsewhere in the house.
    collision.rebuild(solids);
    navigationStaticCache.clear();
  }

  rebuild(initialLayers);
  return {
    get geometry() { return geometry; },
    get revision() { return collision.revision; },
    rebuild, syncSolids, moveFurniture, navigationStaticCache,
    hitsSolid(solids, x, y, radius, ignoredSolidIds) {
      syncSolids(solids);
      return collision.hitsSolid(x, y, radius, ignoredSolidIds);
    },
  };
}
