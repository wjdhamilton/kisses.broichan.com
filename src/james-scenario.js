// Encounter placements are separate from the accepted house geometry.
export const JAMES_ENCOUNTER = Object.freeze({
  spawn: { x: 270, y: 1535 },
  facing: { x: 1, y: 0 },
  playerSpawn: { x: 320, y: 1535 },
  playerFacing: { x: -1, y: 0 },
  ponderPoint: { x: 145, y: 1540 },
  distractionPoint: { x: 305, y: 1533 },
  navigation: { bounds: { x: 0, y: 0, width: 1600, height: 1950 }, cellSize: 8 },
});

export function createJamesScenarioItems() {
  return [
    { id: "james-paperback", label: "Paperback", position: { x: 200, y: 1535 }, color: "#60b7d7" },
    { id: "james-atlas", label: "Atlas", position: { x: 410, y: 1535 }, color: "#e7ad68" },
  ].map(item => ({ ...item, type: "book", radius: 11, required: true,
    correctStorageId: "library-bookcase-storage", state: "loose", ownerId: null }));
}
