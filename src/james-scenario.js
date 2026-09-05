const navigation = Object.freeze({ bounds: { x: 0, y: 0, width: 1600, height: 1950 }, cellSize: 8 });

// These encounter placements are separate from the accepted house geometry.
// They exercise the same behaviour in three deliberately different spaces.
export const JAMES_SCENARIOS = Object.freeze({
  passage: Object.freeze({
    id: "passage", label: "Sofa to library passage", instruction: "James is lying on the grey sofa with his feet west. Wake and recruit him with a visible bum-tache.",
    spawn: { x: 555, y: 1579 }, standPoint: { x: 555, y: 1627 }, startLying: true, lyingOnSolidId: "living-grey-sofa", facing: { x: 1, y: 0 },
    playerSpawn: { x: 650, y: 1579 }, playerFacing: { x: -1, y: 0 },
    ponderPoint: { x: 145, y: 1540 }, distractionPoint: { x: 305, y: 1533 },
    items: [{ x: 200, y: 1535 }, { x: 410, y: 1535 }], ponderChance: 0.18, distractionChance: 0.28, navigation,
  }),
  open: Object.freeze({
    id: "open", label: "Open living room", instruction: "James is crossing the living room. Recruit him, then see how he routes around the furniture.",
    spawn: { x: 510, y: 1625 }, facing: { x: 1, y: 0 },
    playerSpawn: { x: 580, y: 1625 }, playerFacing: { x: -1, y: 0 },
    ponderPoint: { x: 650, y: 1765 }, distractionPoint: { x: 475, y: 1765 },
    items: [{ x: 475, y: 1660 }, { x: 615, y: 1625 }], navigation,
  }),
  wall: Object.freeze({
    id: "wall", label: "Around the wall", instruction: "The living-room divider blocks the first flash. Go north around its end, then approach James in clear view.",
    spawn: { x: 650, y: 1565 }, facing: { x: 1, y: 0 },
    playerSpawn: { x: 780, y: 1565 }, playerFacing: { x: -1, y: 0 },
    ponderPoint: { x: 650, y: 1765 }, distractionPoint: { x: 475, y: 1765 },
    items: [{ x: 475, y: 1660 }, { x: 615, y: 1625 }], navigation,
  }),
});

export const JAMES_ENCOUNTER = JAMES_SCENARIOS.passage;

export function jamesScenario(position = "passage") {
  return JAMES_SCENARIOS[position] ?? JAMES_ENCOUNTER;
}

export function createJamesScenarioItems(config = JAMES_ENCOUNTER) {
  return [
    { id: "james-paperback", label: "Paperback", color: "#60b7d7" },
    { id: "james-atlas", label: "Atlas", color: "#e7ad68" },
  ].map((item, index) => ({ ...item, type: "book", radius: 11, required: true,
    correctStorageId: "library-bookcase-storage", state: "loose", ownerId: null,
    position: { ...config.items[index] } }));
}
