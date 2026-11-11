// Both helpers use the same inventory transitions. A carried item has exactly
// one owner, and completing it consumes that ownership once.
export function claimItem(actor, item, ownerId) {
  if (!actor || !item || !ownerId || actor.carryingId || item.ownerId != null) return false;
  if (item.playerOnly && ownerId !== 'player') return false;
  if (item.state !== "loose" && item.state !== "revealed") return false;
  item.state = "carried";
  item.ownerId = ownerId;
  actor.carryingId = item.id;
  return true;
}

export function ownsItem(actor, item, ownerId) {
  return Boolean(actor && item && actor.carryingId === item.id &&
    item.state === "carried" && item.ownerId === ownerId);
}

export function releaseItem(actor, item, ownerId, position) {
  if (!ownsItem(actor, item, ownerId)) return false;
  item.position = { x: position.x, y: position.y };
  item.state = "loose";
  item.ownerId = null;
  actor.carryingId = null;
  return true;
}

// The visible destination is a contact target, not a container that the whole
// carried token must fit inside. Use the same boundary for detection and storage.
export function itemTouchesDestination(item, destination, itemPosition) {
  return Boolean(item && destination && itemPosition &&
    Math.hypot(itemPosition.x - destination.position.x, itemPosition.y - destination.position.y)
      <= destination.radius + item.radius);
}

export function storeItem(actor, item, ownerId, destination, itemPosition) {
  if (!ownsItem(actor, item, ownerId) || !destination || !itemPosition ||
      item.correctStorageId !== destination.id || !destination.accepts.includes(item.type) ||
      !itemTouchesDestination(item, destination, itemPosition)) return false;
  item.state = "stored";
  item.position = { ...destination.position };
  item.ownerId = null;
  actor.carryingId = null;
  return true;
}
