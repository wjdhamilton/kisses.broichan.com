// Provisional greybox adjustments live here so the accepted master-layout
// record remains intact while playtesting resolves practical clearances.
export const FURNITURE_PLAYABILITY_OVERRIDES = Object.freeze({
  "reading-chair": Object.freeze({
    rect: Object.freeze({ x: 114, y: 1799, width: 46, height: 58 }),
  }),
});

export function furnitureWithPlayabilityOverrides(furniture) {
  return furniture.map((item) => {
    const override = FURNITURE_PLAYABILITY_OVERRIDES[item.id];
    if (!override) return item;
    return { ...item, ...override, rect: override.rect ? { ...override.rect } : item.rect };
  });
}
