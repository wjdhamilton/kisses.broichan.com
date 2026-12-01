// Authored furniture geometry uses the same centre rotation as the master
// drawing. Keep the collider oriented rather than blocking its bounding box.
export function entityCollider(entity) {
  if (entity.rect) {
    return entity.rotationDegrees
      ? { type: "rotated-rect", ...entity.rect, rotationDegrees: entity.rotationDegrees }
      : { type: "rect", ...entity.rect };
  }
  if (entity.circle) return { type: "circle", ...entity.circle };
  // Retain the greybox's conservative collision for elliptical furniture.
  if (entity.ellipse) {
    return {
      type: "circle",
      x: entity.ellipse.x,
      y: entity.ellipse.y,
      radius: Math.max(entity.ellipse.radiusX, entity.ellipse.radiusY),
    };
  }
  return null;
}

// The local point retains the unrotated rectangle's x/y origin, so ordinary
// rectangle queries can be reused after undoing the drawing's rotation.
export function localPoint(point, solid) {
  if (solid.type !== "rotated-rect") return { x: point.x, y: point.y };
  const angle = solid.rotationDegrees * Math.PI / 180;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const centreX = solid.x + solid.width / 2;
  const centreY = solid.y + solid.height / 2;
  const deltaX = point.x - centreX;
  const deltaY = point.y - centreY;
  return {
    x: centreX + cosine * deltaX + sine * deltaY,
    y: centreY - sine * deltaX + cosine * deltaY,
  };
}

export function worldVector(vector, solid) {
  if (solid.type !== "rotated-rect") return { x: vector.x, y: vector.y };
  const angle = solid.rotationDegrees * Math.PI / 180;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: cosine * vector.x - sine * vector.y,
    y: sine * vector.x + cosine * vector.y,
  };
}

function rectangleOffset(x, y, solid) {
  const point = localPoint({ x, y }, solid);
  return {
    x: point.x - Math.max(solid.x, Math.min(point.x, solid.x + solid.width)),
    y: point.y - Math.max(solid.y, Math.min(point.y, solid.y + solid.height)),
  };
}

function circleTouchesRectangle(x, y, radius, solid) {
  const offsetX = x - Math.max(solid.x, Math.min(x, solid.x + solid.width));
  const offsetY = y - Math.max(solid.y, Math.min(y, solid.y + solid.height));
  return offsetX ** 2 + offsetY ** 2 < radius ** 2;
}

export function circleTouchesSolid(x, y, radius, solid) {
  if (solid.type === "rect") return circleTouchesRectangle(x, y, radius, solid);
  if (solid.type === "rotated-rect") {
    const point = localPoint({ x, y }, solid);
    return circleTouchesRectangle(point.x, point.y, radius, solid);
  }
  if (solid.type === "circle") {
    return Math.hypot(x - solid.x, y - solid.y) < radius + solid.radius;
  }
  throw new Error(`Unsupported collision shape: ${solid.type}`);
}

// Sweep a whole circular body, including both endpoints. Rounded rectangle
// corners need their own circles; expanding only the bounding box would
// reject valid routes around furniture corners.
export function sweptCircleTouchesSolid(from, to, radius, solid) {
  const segmentCircle = (start, end, x, y, clearance) => {
    const dx = end.x - start.x, dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared > 0
      ? Math.max(0, Math.min(1, ((x - start.x) * dx + (y - start.y) * dy) / lengthSquared)) : 0;
    return Math.hypot(start.x + dx * t - x, start.y + dy * t - y) < clearance;
  };
  const clearance = Math.max(0, radius - 0.000001);
  if (solid.type === 'circle') {
    return segmentCircle(from, to, solid.x, solid.y, clearance + solid.radius);
  }
  if (!['rect', 'rotated-rect'].includes(solid.type)) throw new Error(`Unsupported collision shape: ${solid.type}`);
  const start = localPoint(from, solid), end = localPoint(to, solid);
  const { x, y, width, height } = solid;
  if (Math.max(start.x, end.x) < x - clearance || Math.min(start.x, end.x) > x + width + clearance
    || Math.max(start.y, end.y) < y - clearance || Math.min(start.y, end.y) > y + height + clearance) return false;
  const segmentRect = rect => {
    let enter = 0, exit = 1;
    for (const [origin, delta, minimum, maximum] of [
      [start.x, end.x - start.x, rect.x, rect.x + rect.width],
      [start.y, end.y - start.y, rect.y, rect.y + rect.height],
    ]) {
      if (Math.abs(delta) < 0.000000001) {
        if (origin < minimum || origin > maximum) return false;
      } else {
        const first = (minimum - origin) / delta, second = (maximum - origin) / delta;
        enter = Math.max(enter, Math.min(first, second));
        exit = Math.min(exit, Math.max(first, second));
        if (enter > exit) return false;
      }
    }
    return true;
  };
  return segmentRect({ x: x - clearance, y, width: width + 2 * clearance, height })
    || segmentRect({ x, y: y - clearance, width, height: height + 2 * clearance })
    || [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
      .some(([cornerX, cornerY]) => segmentCircle(start, end, cornerX, cornerY, clearance));
}

// Prepared colliders are immutable snapshots for a collision world's lifetime.
// Keep the public query above fresh: callers may move a raw solid in place.
export function prepareCollider(solid) {
  const prepared = {
    id: solid.id,
    type: solid.type,
    x: solid.x,
    y: solid.y,
    width: solid.width,
    height: solid.height,
    radius: solid.radius,
  };
  if (solid.type === "rotated-rect") {
    prepared.rotationDegrees = solid.rotationDegrees;
    const angle = solid.rotationDegrees * Math.PI / 180;
    prepared.cosine = Math.cos(angle);
    prepared.sine = Math.sin(angle);
    prepared.centreX = solid.x + solid.width / 2;
    prepared.centreY = solid.y + solid.height / 2;
  }
  return Object.freeze(prepared);
}

export function circleTouchesPreparedSolid(x, y, radius, solid) {
  if (solid.type === "rect") return circleTouchesRectangle(x, y, radius, solid);
  if (solid.type === "rotated-rect") {
    const deltaX = x - solid.centreX;
    const deltaY = y - solid.centreY;
    return circleTouchesRectangle(
      solid.centreX + solid.cosine * deltaX + solid.sine * deltaY,
      solid.centreY - solid.sine * deltaX + solid.cosine * deltaY,
      radius,
      solid,
    );
  }
  if (solid.type === "circle") {
    return Math.hypot(x - solid.x, y - solid.y) < radius + solid.radius;
  }
  throw new Error(`Unsupported collision shape: ${solid.type}`);
}

// A centre inside a solid has no nearest-point offset. Return null so the
// caller retains its existing opposite-movement fallback for that case.
export function contactNormal(x, y, solid) {
  let offset;
  if (solid.type === "rect" || solid.type === "rotated-rect") {
    offset = worldVector(rectangleOffset(x, y, solid), solid);
  } else if (solid.type === "circle") {
    offset = { x: x - solid.x, y: y - solid.y };
  } else {
    throw new Error(`Unsupported collision shape: ${solid.type}`);
  }
  const length = Math.hypot(offset.x, offset.y);
  return length > 0.001 ? { x: offset.x / length, y: offset.y / length } : null;
}
