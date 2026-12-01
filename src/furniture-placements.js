import { bedroomDeskFurniture, bedroomDeskZones } from './bedroom-desks.js?v=3-ground-collision';
import { UNITS_PER_CM, WIDTH_ALONG_Y, measurementFor } from './furniture-measurements.js?v=1-character-fart';

export const PLACEMENT_STORAGE_KEY = 'kisses-furniture-editor-v1';
export const PLACEMENT_BASELINE = 'c01de628c83964ad9a981193c2f952053a3be95e';
export const BUILTIN_JUMP_BLOCKS = Object.freeze(['elizabeth-bunk', 'julia-bunk']);
const FORMAT = 'kisses-furniture-placements';
const copy = value => JSON.parse(JSON.stringify(value));
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function furnitureCatalogue(level) {
  return [...level.layers.fixedFixtures, ...level.layers.furniture]
    .filter(item => (item.planId || ['sink', 'toilet', 'bath', 'shower', 'shower-screen', 'christmas-tree'].includes(item.kind))
      && item.visible !== false);
}

function itemDepositories(level) {
  return [...level.layers.storageDestinations, level.layers.legoTub];
}

function depositoryPosition(destination, level, placements) {
  const override = placements[destination.id];
  if (override) return { x: override.x, y: override.y };
  const fixturePlacement = placements[destination.fixedFixtureId];
  if (!fixturePlacement) return { ...destination.position };
  const fixture = level.layers.fixedFixtures.find(item => item.id === destination.fixedFixtureId);
  return placedAttachment(destination.position, fixture, fixturePlacement);
}

function editorItems(level, placements = {}) {
  const furniture = furnitureCatalogue(level).map(item => positionedFurniture(item, placements[item.id]));
  const markers = itemDepositories(level).map(destination => ({
    id: destination.id, kind: 'depository', label: destination.label, shortLabel: destination.shortLabel,
    circle: { ...depositoryPosition(destination, level, placements), radius: destination.radius },
  }));
  return [...furniture, ...markers];
}

export function canRotateFurniture(item) {
  return item.kind !== 'depository' && !placementLocked(item);
}

export function placementLocked(item) {
  // These F-numbers identify architectural areas/door markers, not furniture.
  return item.areaOnly || item.kind === 'cupboard-door';
}

export function canEditJumpBlock(item) {
  return Boolean(item?.planId && item.collides && !placementLocked(item) && !BUILTIN_JUMP_BLOCKS.includes(item.id));
}

export function canEditGroundCollision(item) {
  return Boolean(item && item.kind !== 'depository' && !placementLocked(item));
}

export function furnitureOrigin(item) {
  const { x, y } = item.rect ?? item.circle ?? item.ellipse;
  return { x, y };
}

export function furnitureBounds(item) {
  if (item.rect) {
    const r = item.rect, angle = (item.rotationDegrees ?? 0) * Math.PI / 180;
    const width = Math.abs(Math.cos(angle)) * r.width + Math.abs(Math.sin(angle)) * r.height;
    const height = Math.abs(Math.sin(angle)) * r.width + Math.abs(Math.cos(angle)) * r.height;
    return { x: r.x + (r.width - width) / 2, y: r.y + (r.height - height) / 2, width, height };
  }
  const e = item.circle ?? item.ellipse;
  const rx = e.radius ?? e.radiusX, ry = e.radius ?? e.radiusY;
  const angle = (item.rotationDegrees ?? 0) * Math.PI / 180;
  const ex = Math.hypot(rx * Math.cos(angle), ry * Math.sin(angle));
  const ey = Math.hypot(rx * Math.sin(angle), ry * Math.cos(angle));
  return { x: e.x - ex, y: e.y - ey, width: 2 * ex, height: 2 * ey };
}

export function furnitureDimensions(item) {
  const measured = measurementFor(item.id);
  if (item.circle) return { diameter: item.circle.radius * 2 / UNITS_PER_CM, measured: !!measured };
  const x = item.rect?.width ?? item.ellipse.radiusX * 2;
  const y = item.rect?.height ?? item.ellipse.radiusY * 2;
  return { width: (WIDTH_ALONG_Y.has(item.id) ? y : x) / UNITS_PER_CM,
    depth: (WIDTH_ALONG_Y.has(item.id) ? x : y) / UNITS_PER_CM,
    measured: !!measured && measured.width != null && measured.depth != null };
}

export function positionedFurniture(item, origin) {
  if (!origin) return item;
  const key = item.rect ? 'rect' : item.circle ? 'circle' : 'ellipse';
  const shape = item[key], next = { ...shape, x: origin.x, y: origin.y };
  if (origin.width != null) {
    if (item.rect) { next.width = origin.width; next.height = origin.height; }
    else if (item.circle) {
      next.radius = origin.width / 2;
      if (shape.neckRadius) next.neckRadius = shape.neckRadius * next.radius / shape.radius;
    } else { next.radiusX = origin.width / 2; next.radiusY = origin.height / 2; }
  }
  return { ...item, [key]: next,
    ...(origin.rotationDegrees != null ? { rotationDegrees: origin.rotationDegrees } : {}),
    ...(origin.collides != null ? { collides: origin.collides, groundCollisionOverride: origin.collides } : {}),
    ...(origin.blocksJump ? { blocksJump: true } : {}) };
}

export function containsFurniturePoint(item, point) {
  if (!item.rect) {
    const e = item.circle ?? item.ellipse;
    const local = rotateVector({ x: point.x - e.x, y: point.y - e.y }, -(item.rotationDegrees ?? 0));
    return (local.x / (e.radius ?? e.radiusX)) ** 2 + (local.y / (e.radius ?? e.radiusY)) ** 2 <= 1;
  }
  const r = item.rect, a = -(item.rotationDegrees ?? 0) * Math.PI / 180;
  const dx = point.x - r.x - r.width / 2, dy = point.y - r.y - r.height / 2;
  const x = Math.cos(a) * dx - Math.sin(a) * dy + r.width / 2;
  const y = Math.sin(a) * dx + Math.cos(a) * dy + r.height / 2;
  if (item.outline === 'triangle') {
    return y >= 0 && y <= r.height && x >= r.width * y / (2 * r.height) && x <= r.width * (1 - y / (2 * r.height));
  }
  return x >= 0 && y >= 0 && x <= r.width && y <= r.height;
}

// Resolve a normalised point in a furniture item's unrotated local frame.
// Values outside 0..1 deliberately describe clear approach points beside the
// furniture. Offsets remain world-sized so a cat keeps usable clearance when
// the furniture is resized, and the whole result follows furniture rotation.
export function furnitureLocalPoint(item, { u = 0.5, v = 0.5, offsetX = 0, offsetY = 0 } = {}) {
  if (!item) throw new Error('Cannot resolve a point for missing furniture.');
  const shape = item.rect ?? item.circle ?? item.ellipse;
  if (!shape) throw new Error(`Furniture ${item.id ?? '(unknown)'} has no supported shape.`);
  const localBounds = item.rect
    ? item.rect
    : item.circle
      ? { x: item.circle.x - item.circle.radius, y: item.circle.y - item.circle.radius,
        width: item.circle.radius * 2, height: item.circle.radius * 2 }
      : { x: item.ellipse.x - item.ellipse.radiusX, y: item.ellipse.y - item.ellipse.radiusY,
        width: item.ellipse.radiusX * 2, height: item.ellipse.radiusY * 2 };
  const point = {
    x: localBounds.x + localBounds.width * u + offsetX,
    y: localBounds.y + localBounds.height * v + offsetY,
  };
  return rotatePoint(point, localBounds, item.rotationDegrees ?? 0);
}

export function furnitureLocalVector(item, vector = { x: 1, y: 0 }) {
  return rotateVector(vector, item?.rotationDegrees ?? 0);
}

export function constrainFurnitureOrigin(item, origin, world) {
  const bounds = furnitureBounds(positionedFurniture(item, origin));
  return { x: origin.x + Math.max(0, -bounds.x) - Math.max(0, bounds.x + bounds.width - world.width),
    y: origin.y + Math.max(0, -bounds.y) - Math.max(0, bounds.y + bounds.height - world.height) };
}

export function snapFurnitureToWalls(item, origin, walls, tolerance) {
  const b = furnitureBounds(positionedFurniture(item, origin));
  let dx = Infinity, dy = Infinity;
  const choose = (best, candidate) => Math.abs(candidate) <= tolerance && Math.abs(candidate) < Math.abs(best) ? candidate : best;
  for (const { rect: w } of walls) {
    if (b.y < w.y + w.height && b.y + b.height > w.y) {
      dx = choose(dx, w.x - b.x - b.width);
      dx = choose(dx, w.x + w.width - b.x);
    }
    if (b.x < w.x + w.width && b.x + b.width > w.x) {
      dy = choose(dy, w.y - b.y - b.height);
      dy = choose(dy, w.y + w.height - b.y);
    }
  }
  return { x: origin.x + (Number.isFinite(dx) ? dx : 0), y: origin.y + (Number.isFinite(dy) ? dy : 0) };
}

export function validatePlacements(level, value) {
  if (!record(value)) throw new Error('Placements must be an object keyed by stable item ID.');
  const catalogue = new Map(editorItems(level).map(item => [item.id, item]));
  const result = {};
  for (const id of Object.keys(value).sort()) {
    const item = catalogue.get(id), point = value[id];
    if (!item || placementLocked(item)) throw new Error(`Unknown, hidden or locked item: ${id}.`);
    if (!record(point) || Object.keys(point).some(key => !['x', 'y', 'width', 'height', 'rotationDegrees', 'blocksJump', 'collides'].includes(key)) ||
        !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      throw new Error(`${id}: provide finite x/y and optional width/height and rotationDegrees.`);
    }
    if (item.kind === 'depository' && Object.keys(point).some(key => key !== 'x' && key !== 'y')) {
      throw new Error(`${id}: an item depository accepts only a centre position (x and y).`);
    }
    if ('blocksJump' in point && (typeof point.blocksJump !== 'boolean' || !canEditJumpBlock(item))) {
      throw new Error(`${id}: only eligible furniture can have a boolean blocksJump setting.`);
    }
    const hasCollisionOverride = 'collides' in point;
    if (hasCollisionOverride && typeof point.collides !== 'boolean') {
      throw new Error(`${id}: ground collision (collides) must be true or false.`);
    }
    const size = item.rect ? { width: item.rect.width, height: item.rect.height } : item.circle
      ? { width: item.circle.radius * 2, height: item.circle.radius * 2 }
      : { width: item.ellipse.radiusX * 2, height: item.ellipse.radiusY * 2 };
    const resizing = 'width' in point || 'height' in point;
    if (resizing && (!Number.isFinite(point.width) || !Number.isFinite(point.height) ||
        point.width < UNITS_PER_CM || point.height < UNITS_PER_CM ||
        (item.circle && point.width !== point.height))) {
      throw new Error(`${id}: width and height must both be at least 1 cm; round pieces keep equal diameters.`);
    }
    const rotation = point.rotationDegrees ?? item.rotationDegrees ?? 0;
    if (!Number.isFinite(rotation) || (!canRotateFurniture(item) && rotation !== (item.rotationDegrees ?? 0))) {
      throw new Error(`${id}: rotation must be a finite number of degrees.`);
    }
    const normalizedRotation = ((rotation % 360) + 360) % 360;
    const bounds = furnitureBounds(positionedFurniture(item, point));
    if (bounds.x < -1e-8 || bounds.y < -1e-8 || bounds.x + bounds.width > level.world.width + 1e-8 ||
        bounds.y + bounds.height > level.world.height + 1e-8) throw new Error(`${id} is outside the map.`);
    const base = furnitureOrigin(item);
    const resized = resizing && (point.width !== size.width || point.height !== size.height);
    const rotated = normalizedRotation !== (item.rotationDegrees ?? 0);
    // An explicit depository centre stays put even if its fixture moves later.
    if (item.kind === 'depository' || point.x !== base.x || point.y !== base.y || resized || rotated || point.blocksJump || hasCollisionOverride) {
      result[id] = { x: point.x, y: point.y, ...(resized ? { width: point.width, height: point.height } : {}),
        ...(rotated ? { rotationDegrees: normalizedRotation } : {}),
        ...(point.blocksJump ? { blocksJump: true } : {}), ...(hasCollisionOverride ? { collides: point.collides } : {}) };
    }
  }
  return result;
}

export function validateCatFurnitureIds(level, value, eligibleIds = null) {
  if (!Array.isArray(value) || !value.length || value.some(id => typeof id !== 'string')) {
    throw new Error('Cat furniture must be a non-empty list of stable item IDs.');
  }
  if (new Set(value).size !== value.length) throw new Error('Cat furniture IDs must not be duplicated.');
  const catalogue = new Map(furnitureCatalogue(level).map(item => [item.id, item]));
  const allowed = eligibleIds == null ? null : new Set(eligibleIds);
  for (const id of value) {
    const item = catalogue.get(id);
    if (!item || placementLocked(item) || (allowed && !allowed.has(id))) {
      throw new Error(`Unknown, locked or ineligible cat furniture: ${id}.`);
    }
  }
  const order = eligibleIds ?? furnitureCatalogue(level).map(item => item.id);
  const selected = new Set(value);
  return order.filter(id => selected.has(id));
}

export function placementDocument(level, placements, catFurnitureIds, eligibleCatFurnitureIds = catFurnitureIds) {
  const valid = validatePlacements(level, placements);
  const hasJumpBlocks = Object.values(valid).some(placement => placement.blocksJump);
  const hasDepositories = itemDepositories(level).some(destination => Object.hasOwn(valid, destination.id));
  const hasCollision = Object.values(valid).some(placement => 'collides' in placement);
  const version = hasCollision ? 6 : hasDepositories ? 5 : hasJumpBlocks ? 4 : catFurnitureIds === undefined ? 2 : 3;
  const document = { format: FORMAT, version,
    baseline: PLACEMENT_BASELINE, units: 'world', placements: valid };
  if (catFurnitureIds !== undefined) {
    document.catFurnitureIds = validateCatFurnitureIds(level, catFurnitureIds, eligibleCatFurnitureIds);
  }
  return document;
}

function parseEditorDocument(level, input, { fallbackCatFurnitureIds = [], eligibleCatFurnitureIds = null } = {}) {
  const doc = typeof input === 'string' ? JSON.parse(input) : input;
  if (!record(doc) || doc.format !== FORMAT || ![1, 2, 3, 4, 5, 6].includes(doc.version) || doc.baseline !== PLACEMENT_BASELINE || doc.units !== 'world') {
    throw new Error('Use a Kisses placements v1–v6 file exported from this starting layout.');
  }
  const fields = ['format', 'version', 'baseline', 'units', 'placements', ...(doc.version >= 3 ? ['catFurnitureIds'] : [])];
  if (Object.keys(doc).some(key => !fields.includes(key)) || (doc.version === 3 && !('catFurnitureIds' in doc))) {
    throw new Error('The file contains unsupported or missing editor fields.');
  }
  if (doc.version === 1 && record(doc.placements) && Object.values(doc.placements).some(p => record(p) && ('width' in p || 'height' in p || 'rotationDegrees' in p))) {
    throw new Error('Size and rotation changes require placement format version 2.');
  }
  if (doc.version < 4 && record(doc.placements)
    && Object.values(doc.placements).some(placement => record(placement) && 'blocksJump' in placement)) {
    throw new Error('Jump restrictions require placement format version 4.');
  }
  if (doc.version < 5 && record(doc.placements)
    && itemDepositories(level).some(destination => Object.hasOwn(doc.placements, destination.id))) {
    throw new Error('Item depository positions require placement format version 5.');
  }
  if (doc.version < 6 && record(doc.placements)
    && Object.values(doc.placements).some(placement => record(placement) && 'collides' in placement)) {
    throw new Error('Ground collision overrides require placement format version 6.');
  }
  const hasCatFurnitureIds = 'catFurnitureIds' in doc;
  const catFurnitureIds = hasCatFurnitureIds
    ? validateCatFurnitureIds(level, doc.catFurnitureIds, eligibleCatFurnitureIds)
    : [...fallbackCatFurnitureIds];
  return { placements: validatePlacements(level, doc.placements), catFurnitureIds, hasCatFurnitureIds };
}

export function parsePlacementDocument(level, input) {
  return parseEditorDocument(level, input).placements;
}

export function createPlacementStore(level, storage, defaults = {}, {
  defaultCatFurnitureIds = [], eligibleCatFurnitureIds = defaultCatFurnitureIds,
} = {}) {
  const initial = validatePlacements(level, defaults);
  const catPreferencesEnabled = defaultCatFurnitureIds.length > 0;
  const eligibleCats = catPreferencesEnabled
    ? validateCatFurnitureIds(level, eligibleCatFurnitureIds, eligibleCatFurnitureIds) : [];
  const initialCats = catPreferencesEnabled
    ? validateCatFurnitureIds(level, defaultCatFurnitureIds, eligibleCats) : [];
  let draft = copy(initial), applied = copy(initial);
  let draftCats = [...initialCats], appliedCats = [...initialCats];
  let past = [], future = [], transaction = null;
  let storageError = '', restored = false;
  const state = () => ({ placements: copy(draft), catFurnitureIds: [...draftCats] });
  const restore = next => { draft = copy(next.placements); draftCats = [...next.catFurnitureIds]; };
  const matches = (leftPlacements, leftCats, rightPlacements, rightCats) =>
    same(leftPlacements, rightPlacements) && same(leftCats, rightCats);
  try {
    const saved = storage?.getItem(PLACEMENT_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const options = { fallbackCatFurnitureIds: initialCats, eligibleCatFurnitureIds: eligibleCats };
      const loadedDraft = parseEditorDocument(level, parsed.draft, options);
      const loadedApplied = parseEditorDocument(level, parsed.applied, options);
      draft = loadedDraft.placements; draftCats = loadedDraft.catFurnitureIds;
      applied = loadedApplied.placements; appliedCats = loadedApplied.catFurnitureIds; restored = true;
    }
  } catch { storageError = 'Saved layout could not be read. Default layout loaded; export your draft before reloading.'; }
  const listeners = new Set();
  function notify() { for (const fn of listeners) fn(); }
  function save() {
    try {
      if (!storage) throw new Error('Storage unavailable');
      const draftDocument = catPreferencesEnabled
        ? placementDocument(level, draft, draftCats, eligibleCats) : placementDocument(level, draft);
      const appliedDocument = catPreferencesEnabled
        ? placementDocument(level, applied, appliedCats, eligibleCats) : placementDocument(level, applied);
      storage.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify({ draft: draftDocument, applied: appliedDocument }));
      storageError = '';
    } catch { storageError = 'Local save unavailable. Export your draft to keep it before reloading.'; }
    notify();
  }
  function replace(value) {
    const next = validatePlacements(level, value);
    if (same(next, draft)) return false;
    past.push(state()); past = past.slice(-200); future = []; draft = next; save(); return true;
  }
  function setFurnitureBlocksJump(id, blocksJump) {
    const item = furnitureCatalogue(level).find(candidate => candidate.id === id);
    if (!canEditJumpBlock(item)) throw new Error(`${id} is not eligible for a jump restriction.`);
    return replace({ ...draft, [id]: { ...furnitureOrigin(item), ...draft[id], blocksJump } });
  }
  function setFurnitureGroundCollision(id, collides) {
    const item = furnitureCatalogue(level).find(candidate => candidate.id === id);
    if (!canEditGroundCollision(item)) throw new Error(`${id} is not eligible for a ground collision override.`);
    const next = { ...furnitureOrigin(item), ...draft[id] };
    if (collides === undefined) delete next.collides;
    else next.collides = collides;
    return replace({ ...draft, [id]: next });
  }
  function setCatFurniturePreferred(id, preferred) {
    if (!catPreferencesEnabled || !eligibleCats.includes(id)) {
      throw new Error(`${id} is not an eligible cat resting surface.`);
    }
    const selected = new Set(draftCats);
    if (preferred) selected.add(id); else selected.delete(id);
    const next = validateCatFurnitureIds(level, [...selected], eligibleCats);
    if (same(next, draftCats)) return false;
    past.push(state()); past = past.slice(-200); future = []; draftCats = next; save(); return true;
  }
  return {
    get draft() { return copy(draft); }, get applied() { return copy(applied); },
    get draftCatFurnitureIds() { return [...draftCats]; },
    get appliedCatFurnitureIds() { return [...appliedCats]; },
    get defaultCatFurnitureIds() { return [...initialCats]; },
    get eligibleCatFurnitureIds() { return [...eligibleCats]; },
    get pending() { return !matches(draft, draftCats, applied, appliedCats); },
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    get storageError() { return storageError; }, get restored() { return restored; },
    get isDefaultLayout() { return same(draft, initial); },
    get isDefault() { return matches(draft, draftCats, initial, initialCats); },
    get defaults() { return copy(initial); },
    subscribe(fn) { listeners.add(fn); },
    items() { return editorItems(level, draft); },
    replace, setCatFurniturePreferred, setFurnitureBlocksJump, setFurnitureGroundCollision,
    restoreDefaults() {
      this.cancel();
      const next = { placements: copy(initial), catFurnitureIds: [...initialCats] };
      if (matches(draft, draftCats, next.placements, next.catFurnitureIds)) return false;
      past.push(state()); past = past.slice(-200); future = []; restore(next); save(); return true;
    },
    begin() { if (!transaction) transaction = state(); },
    preview(id, origin) {
      draft = validatePlacements(level, { ...draft, [id]: { ...draft[id], ...origin } }); notify();
    },
    commit() {
      if (!transaction) return;
      const before = transaction; transaction = null;
      if (!matches(before.placements, before.catFurnitureIds, draft, draftCats)) {
        past.push(before); past = past.slice(-200); future = []; save();
      }
    },
    cancel() { if (transaction) { restore(transaction); transaction = null; notify(); } },
    undo() { this.cancel(); if (!past.length) return; future.push(state()); restore(past.pop()); save(); },
    redo() { this.cancel(); if (!future.length) return; past.push(state()); restore(future.pop()); save(); },
    discard() {
      this.cancel();
      const next = { placements: copy(applied), catFurnitureIds: [...appliedCats] };
      if (matches(draft, draftCats, next.placements, next.catFurnitureIds)) return false;
      past.push(state()); past = past.slice(-200); future = []; restore(next); save(); return true;
    },
    apply() {
      this.commit(); applied = copy(draft); appliedCats = [...draftCats]; save(); return copy(applied);
    },
    export() {
      const doc = catPreferencesEnabled
        ? placementDocument(level, draft, draftCats, eligibleCats) : placementDocument(level, draft);
      return JSON.stringify(doc, null, 2) + '\n';
    },
    import(text) {
      const next = parseEditorDocument(level, text, {
        fallbackCatFurnitureIds: draftCats, eligibleCatFurnitureIds: eligibleCats,
      });
      this.cancel();
      if (matches(draft, draftCats, next.placements, next.catFurnitureIds)) return false;
      past.push(state()); past = past.slice(-200); future = []; restore(next); save(); return true;
    },
  };
}

function changesFurnitureGeometry(item, placement) {
  const base = furnitureOrigin(item);
  return placement.x !== base.x || placement.y !== base.y
    || placement.width != null || placement.rotationDegrees != null;
}

function placedAttachment(point, item, placement) {
  if (!placement) return { ...point };
  if (placement.width != null || placement.rotationDegrees != null) {
    return resizeAttachedPoint(point, item, positionedFurniture(item, placement));
  }
  const base = furnitureOrigin(item);
  return { ...point, x: point.x + (placement.x - base.x), y: point.y + (placement.y - base.y) };
}

// Every application is rebuilt from the authored baseline, never from a previous
// draft. Transform only the chosen shapes and their attached gameplay geometry.
export function applyFurniturePlacements(baseline, placements) {
  const valid = validatePlacements(baseline, placements);
  const level = copy(baseline), baseItems = new Map(furnitureCatalogue(baseline).map(item => [item.id, item]));
  const geometry = Object.fromEntries(Object.entries(valid)
    .filter(([id, placement]) => baseItems.has(id) && changesFurnitureGeometry(baseItems.get(id), placement)));
  const shift = (point, id) => placedAttachment(point, baseItems.get(id), geometry[id]);
  const layers = level.layers;
  for (const key of ['fixedFixtures', 'furniture']) layers[key] = layers[key].map(item => positionedFurniture(item, valid[item.id]));
  for (const zone of layers.concealmentZones) {
    if (!geometry[zone.furnitureId]) continue;
    const old = baseItems.get(zone.furnitureId), next = positionedFurniture(old, geometry[zone.furnitureId]);
    zone.entryPoint = shift(zone.entryPoint, zone.furnitureId);
    for (const key of ['entryRegion', 'traversalRect']) if (zone[key]) zone[key] = attachedRectangle(zone[key], old, next);
    zone.entryNormal = rotateVector(zone.entryNormal, (next.rotationDegrees ?? 0) - (old.rotationDegrees ?? 0));
  }
  // Lucy's desk is independently movable. Recalculate the usable north strip
  // when either piece moves; moving the bed never drags the desk along with it.
  if (geometry['lucy-daybed'] || geometry['lucy-pull-out-desk']) {
    const bedItem = layers.furniture.find(item => item.id === 'lucy-daybed'), bed = bedItem.rect;
    const deskItem = layers.furniture.find(item => item.id === 'lucy-pull-out-desk');
    // Project the independent desk into the bed's frame before finding a clear
    // entrance. The bed's north edge follows its rotation, not compass north.
    const deskCorners = rectangleCorners(deskItem.rect).map(p => rotatePoint(p, deskItem.rect, deskItem.rotationDegrees ?? 0))
      .map(p => rotatePoint(p, bed, -(bedItem.rotationDegrees ?? 0)));
    const desk = { x: Math.min(...deskCorners.map(p => p.x)), y: Math.min(...deskCorners.map(p => p.y)),
      right: Math.max(...deskCorners.map(p => p.x)), bottom: Math.max(...deskCorners.map(p => p.y)) };
    const zone = layers.concealmentZones.find(zone => zone.furnitureId === 'lucy-daybed');
    const left = bed.x + 12, right = bed.x + bed.width - 12;
    const traversal = { x: left, y: bed.y - 14, width: Math.max(0, right - left), height: bed.height + 6 };
    const entrance = { x: left, y: bed.y - 37, width: Math.max(0, right - left), height: 25 };
    const localEntry = rotatePoint(zone.entryPoint, bed, -(bedItem.rotationDegrees ?? 0));
    let spans = [[left, right]];
    if (desk.y < localEntry.y + 12 && desk.bottom > entrance.y - 12) {
      spans = [[left, Math.min(right, desk.x - 12)], [Math.max(left, desk.right + 12), right]];
    }
    const [start, end] = spans.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
    zone.entryBlocked = end <= start;
    entrance.x = zone.entryBlocked ? left : start; entrance.width = Math.max(0, end - start);
    localEntry.x = zone.entryBlocked ? (left + right) / 2 : (start + end) / 2;
    zone.traversalRect = rotateRectangle(traversal, bed, bedItem.rotationDegrees ?? 0);
    zone.entryRegion = rotateRectangle(entrance, bed, bedItem.rotationDegrees ?? 0);
    zone.entryPoint = rotatePoint(localEntry, bed, bedItem.rotationDegrees ?? 0);
    level.qaSpawns.hide = rotatePoint({ x: localEntry.x, y: bed.y - 12 }, bed, bedItem.rotationDegrees ?? 0);
  }
  for (const destination of itemDepositories(level)) {
    destination.position = depositoryPosition(destination, baseline, valid);
  }
  for (const item of layers.looseObjects) {
    const zone = layers.concealmentZones.find(z => z.id === item.concealmentZoneId);
    if (zone) item.position = shift(item.position, zone.furnitureId);
  }
  for (const point of layers.interactionPoints) {
    const zone = layers.concealmentZones.find(z => z.id === point.concealmentZoneId);
    const destination = layers.storageDestinations.find(d => point.id === `${d.fixedFixtureId}-interaction`);
    if (destination) { point.position = { ...destination.position }; continue; }
    const attachedId = zone?.furnitureId ??
      (point.id === level.startingLocation.id ? level.startingLocation.furnitureId : null);
    if (attachedId) point.position = shift(point.position, attachedId);
  }
  level.startingLocation.spawn = shift(level.startingLocation.spawn, level.startingLocation.furnitureId);
  level.qaSpawns.impact = shift(level.qaSpawns.impact, level.startingLocation.furnitureId);
  layers.furniture = bedroomDeskFurniture(layers.furniture);
  if (Object.values(valid).some(placement => 'collides' in placement)) {
    layers.collisionGeometry.closedFixtureIds = layers.fixedFixtures.filter(item => item.collides).map(item => item.id);
    layers.collisionGeometry.furnitureSolidIds = layers.furniture.filter(item => item.collides).map(item => item.id);
  }
  layers.concealmentZones = [...layers.concealmentZones.filter(zone => !zone.partialBedCrawl),
    ...bedroomDeskZones(layers.furniture, layers.collisionGeometry.playerRadius)];
  return level;
}

export function placeJamesEncounter(config, baseline, placements) {
  const id = config.lyingOnSolidId;
  if (!id || !placements[id]) return config;
  const item = furnitureCatalogue(baseline).find(item => item.id === id);
  const p = placements[id];
  if (!changesFurnitureGeometry(item, p)) return config;
  const base = furnitureOrigin(item), placed = positionedFurniture(item, p);
  const shift = point => p.width == null && p.rotationDegrees == null ? { x: point.x + p.x - base.x, y: point.y + p.y - base.y }
    : resizeAttachedPoint(point, item, placed);
  const spawn = shift(config.spawn), angle = (placed.rotationDegrees ?? 0) - (item.rotationDegrees ?? 0);
  const offset = rotateVector({ x: config.playerSpawn.x - config.spawn.x, y: config.playerSpawn.y - config.spawn.y }, angle);
  return { ...config, spawn, standPoint: shift(config.standPoint),
    facing: rotateVector(config.facing, angle), playerFacing: rotateVector(config.playerFacing, angle),
    playerSpawn: { x: spawn.x + offset.x, y: spawn.y + offset.y } };
}

function rotateVector(point, degrees) {
  if (!degrees) return { ...point };
  const angle = degrees * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  return { x: c * point.x - s * point.y, y: s * point.x + c * point.y };
}

function rotatePoint(point, rect, degrees) {
  if (!degrees) return { ...point };
  const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
  const rotated = rotateVector({ x: point.x - cx, y: point.y - cy }, degrees);
  return { x: cx + rotated.x, y: cy + rotated.y };
}

function rectangleCorners(r) {
  return [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height }, { x: r.x, y: r.y + r.height }];
}

function rotateRectangle(rect, parent, degrees) {
  if (!degrees) return rect;
  const centre = rotatePoint({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, parent, degrees);
  return { ...rect, x: centre.x - rect.width / 2, y: centre.y - rect.height / 2, rotationDegrees: degrees };
}

function attachedRectangle(rect, oldItem, newItem) {
  const unrotated = { ...newItem, rotationDegrees: 0 };
  const start = resizeAttachedPoint(rect, oldItem, unrotated);
  const end = resizeAttachedPoint({ x: rect.x + rect.width, y: rect.y + rect.height }, oldItem, unrotated);
  return rotateRectangle({ x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y }, newItem.rect, newItem.rotationDegrees ?? 0);
}

function resizeAttachedPoint(point, oldItem, newItem) {
  const old = oldItem.rect ?? furnitureBounds({ ...oldItem, rotationDegrees: 0 });
  const next = newItem.rect ?? furnitureBounds({ ...newItem, rotationDegrees: 0 });
  const local = rotatePoint(point, old, -(oldItem.rotationDegrees ?? 0));
  const axis = (value, start, extent, newStart, newExtent) => value < start ? newStart + value - start
    : value > start + extent ? newStart + newExtent + value - start - extent
      : newStart + (value - start) * newExtent / extent;
  const resized = { x: axis(local.x, old.x, old.width, next.x, next.width),
    y: axis(local.y, old.y, old.height, next.y, next.height) };
  return { ...point, ...rotatePoint(resized, next, newItem.rotationDegrees ?? 0) };
}
