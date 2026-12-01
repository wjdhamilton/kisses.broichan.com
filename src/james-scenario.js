import { LEVEL_DATA } from './level-data.js?v=127-f05-collision';
import { planPoint as p } from './house-plan.js?v=125-character-fart';
const sofa = LEVEL_DATA.layers.furniture.find(e=>e.id==='living-grey-sofa').rect;
const sofaCentre = {x:sofa.x+sofa.width/2,y:sofa.y+sofa.height/2};
const navigation = Object.freeze({ bounds: { x: 0, y: 0, ...LEVEL_DATA.world }, cellSize: 8 });
const scatteredItems = Object.freeze([
  p(245,968), p(390,974), p(438,1045), p(530,1060),
  p(410,1108), p(520,1098), p(575,1100), p(668,978),
]);

// These encounter placements are separate from the accepted house geometry.
// They exercise the same behaviour in three deliberately different spaces.
export const JAMES_SCENARIOS = Object.freeze({
  passage: Object.freeze({
    id: "passage", label: "Sofa to library passage", instruction: "Master is lying on the grey sofa with his feet west. Wake and recruit him with a visible bum-tache.",
    spawn: sofaCentre, standPoint: {x:sofaCentre.x,y:sofa.y+sofa.height+22}, startLying: true, lyingOnSolidId: "living-grey-sofa", facing: { x: 1, y: 0 },
    playerSpawn: {x:sofaCentre.x-120,y:sofaCentre.y}, playerFacing: { x: 1, y: 0 },
    items: scatteredItems, ponderChance: 0.18, distractionChance: 0.4, navigation,
  }),
  open: Object.freeze({
    id: "open", label: "Open living room", instruction: "Master is crossing the living room. Recruit him, then see how he routes around the furniture.",
    spawn: p(465,1068), facing: { x: 1, y: 0 },
    playerSpawn: p(510,1068), playerFacing: { x: -1, y: 0 },
    items: scatteredItems, navigation,
  }),
  wall: Object.freeze({
    id: "wall", label: "Around the wall", instruction: "The living-room divider blocks the first flash. Go north around its end, then approach Master in clear view.",
    spawn: p(574,1017), facing: { x: 1, y: 0 },
    playerSpawn: p(657,1025), playerFacing: { x: -1, y: 0 },
    items: scatteredItems, navigation,
  }),
});

export const JAMES_ENCOUNTER = JAMES_SCENARIOS.passage;

export function jamesScenario(position = "passage") {
  return JAMES_SCENARIOS[position] ?? JAMES_ENCOUNTER;
}

export function createJamesScenarioItems(config = JAMES_ENCOUNTER) {
  return [
    { id: "james-paperback", label: "Paperback", type: "book", color: "#60b7d7", correctStorageId: "library-bookcase-storage" },
    { id: "james-atlas", label: "Atlas", type: "book", appearance: { cover: "atlas" }, color: "#e7ad68", correctStorageId: "library-bookcase-storage" },
    { id: "james-hymnal", label: "Hymnal", type: "book", appearance: { cover: "hymnal" }, color: "#a486c8", correctStorageId: "library-bookcase-storage" },
    { id: "james-notebook", label: "Notebook", type: "book", appearance: { cover: "notebook" }, color: "#76b88c", correctStorageId: "library-bookcase-storage" },
    { id: "james-magazine", label: "Magazine", type: "book", appearance: { shape: "magazine" }, color: "#dba64a", correctStorageId: "library-bookcase-storage" },
    { id: "james-sketchbook", label: "Sketchbook", type: "book", appearance: { cover: "sketchbook" }, color: "#e58ea8", correctStorageId: "library-bookcase-storage" },
    { id: "james-cookbook", label: "Cookbook", type: "book", appearance: { cover: "cookbook" }, color: "#e7df78", correctStorageId: "library-bookcase-storage" },
    { id: "james-manual", label: "Manual", type: "book", appearance: { cover: "manual" }, color: "#8fc9d4", correctStorageId: "library-bookcase-storage" },
  ].map((item, index) => ({ ...item, radius: 11, required: true, state: "loose", ownerId: null,
    position: { ...config.items[index] } }));
}
