// Reserved for explicit playtest adjustments. The corrected base data already
// contains the supplied dimensions; there is no second, hidden library layout.
export const FURNITURE_PLAYABILITY_OVERRIDES = Object.freeze({});
export function furnitureWithPlayabilityOverrides(furniture) {
  return furniture.map(item => ({...item, ...FURNITURE_PLAYABILITY_OVERRIDES[item.id]}));
}
