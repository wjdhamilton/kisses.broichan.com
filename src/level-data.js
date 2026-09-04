// v66 follows the labelled architectural dimensions and corrected placements. These are deliberately
// authored game coordinates, not SVG pixels read at runtime.

const rect = (x, y, width, height) => ({ x, y, width, height });
const point = (x, y) => ({ x, y });
const ellipse = (x, y, radiusX, radiusY) => ({ x, y, radiusX, radiusY });
const GROUND_SOURCE_TOP = 970;
const GROUND_TOP = 1495;
const GROUND_SCALE_Y = 370 / 340;
const groundY = (y) => Math.round(GROUND_TOP + (y - GROUND_SOURCE_TOP) * GROUND_SCALE_Y);
const groundRect = (x, y, width, height) => rect(x, groundY(y), width, groundY(y + height) - groundY(y));
const groundPoint = (x, y) => point(x, groundY(y));
const groundEllipse = (x, y, radiusX, radiusY = radiusX) => ellipse(x, groundY(y), radiusX, radiusY * GROUND_SCALE_Y);

export const LEVEL_DATA = {
  id: "house-greybox-01",
  name: "Kisses — First Greybox",
  sourceReference: "level_layout_draft.svg v66 (architecturally dimensioned reference)",
  sourceSha256: "d5dba0ef039244be8309567f0f154980a0d0bb95e6c4bc18cca4e1ed265cd1e1",
  world: { width: 1600, height: 1950 },

  layers: {
    architecture: {
      floorZones: [
        { id: "master-bedroom", label: "MASTER BEDROOM", material: "carpet", rect: rect(100, 80, 370, 350) },
        { id: "master-ensuite", label: "MASTER EN-SUITE", material: "bathroom-tile", rect: rect(279, 430, 191, 108) },
        { id: "bedroom-corridor", label: "BEDROOM CORRIDOR", material: "oak", rect: rect(100, 430, 90, 1065) },
        { id: "elizabeth-bedroom", label: "ELIZABETH'S BEDROOM", material: "carpet", rect: rect(190, 699, 280, 212) },
        { id: "elizabeth-ensuite", label: "ELIZABETH'S EN-SUITE", material: "bathroom-tile", rect: rect(190, 538, 140, 161) },
        { id: "julia-bedroom", label: "JULIA'S BEDROOM", material: "carpet", rect: rect(190, 911, 280, 211) },
        { id: "julia-ensuite", label: "JULIA'S EN-SUITE", material: "bathroom-tile", rect: rect(190, 1122, 135, 116) },
        { id: "lucy-bedroom", label: "LUCY'S BEDROOM", material: "carpet", rect: rect(190, 1283, 280, 212) },
        { id: "lucy-ensuite", label: "LUCY'S EN-SUITE", material: "bathroom-tile", rect: rect(325, 1167, 145, 116) },
        { id: "reading-room", label: "READING / MUSIC", material: "herringbone-oak", rect: groundRect(100, 970, 285, 340) },
        { id: "living-room", label: "LIVING", material: "brick", rect: groundRect(385, 970, 327, 340) },
        { id: "dining-room", label: "DINING", material: "brick", rect: groundRect(754, 970, 180, 340) },
        { id: "kitchen", label: "KITCHEN", material: "brick", rect: groundRect(981, 970, 178, 340) },
        { id: "boot-lobby", label: "BOOT LOBBY", material: "dark-brick", rect: groundRect(1205, 970, 320, 144) },
        { id: "bathroom", label: "BATHROOM", material: "slate", rect: groundRect(1205, 1114, 155, 196) },
        { id: "utility", label: "UTILITY", material: "slate", rect: groundRect(1360, 1114, 165, 196) },
      ],

      // Visual floor finish beneath traversable gaps. These do not alter walls,
      // collision, or passage geometry; they prevent the world background from
      // showing through between adjacent room floors.
      floorTransitions: [
        { id: "living-dining-north-floor", material: "brick", rect: groundRect(712, 970, 42, 48) },
        { id: "living-dining-south-floor", material: "brick", rect: groundRect(712, 1250, 42, 60) },
        { id: "dining-kitchen-north-floor", material: "brick", rect: groundRect(934, 970, 47, 48) },
        { id: "kitchen-service-north-floor-west", material: "brick", rect: groundRect(1159, 970, 23, 48) },
        { id: "kitchen-service-north-floor-east", material: "brick", rect: groundRect(1182, 970, 23, 48) },
        // The master's threshold finishes overlay room boundaries. They do
        // not change the independently authored doors, walls or bridges.
        { id: "master-corridor-threshold", material: "carpet", rect: rect(100, 426, 60, 8) },
        { id: "master-ensuite-threshold", material: "carpet", rect: rect(364, 426, 60, 8) },
        { id: "elizabeth-bedroom-threshold", material: "carpet", rect: rect(186, 725, 8, 65) },
        { id: "elizabeth-ensuite-threshold", material: "carpet", rect: rect(190, 695, 65, 8) },
        { id: "julia-bedroom-threshold", material: "carpet", rect: rect(186, 1057, 8, 65) },
        { id: "julia-ensuite-threshold", material: "carpet", rect: rect(190, 1118, 65, 8) },
        { id: "lucy-bedroom-threshold", material: "carpet", rect: rect(186, 1305, 8, 65) },
        { id: "lucy-ensuite-threshold", material: "carpet", rect: rect(405, 1279, 65, 8) },
        { id: "corridor-reading-threshold", material: "oak", rect: rect(100, 1491, 90, 8) },
        { id: "bathroom-threshold", material: "slate", rect: groundRect(1205, 1110, 64, 18) },
        { id: "utility-threshold", material: "slate", rect: groundRect(1460, 1110, 65, 18) },
      ],

      // These are visual architectural segments. Their gameplay collision
      // counterparts are separately authored in collisionGeometry below.
      wallSegments: [
        { id: "wing-north", rect: rect(100, 80, 370, 8) },
        { id: "wing-west-master", rect: rect(100, 80, 8, 346) },
        { id: "wing-east", rect: rect(462, 80, 8, 1415) },
        { id: "corridor-west", rect: rect(100, 430, 8, 1065) },
        { id: "master-south-wall-west", rect: rect(160, 426, 204, 8) },
        { id: "master-south-wall-east", rect: rect(424, 426, 46, 8) },
        { id: "elizabeth-corridor-wall-north", rect: rect(186, 430, 8, 295) },
        { id: "elizabeth-corridor-wall-south", rect: rect(186, 790, 8, 121) },
        { id: "julia-corridor-wall-north", rect: rect(186, 911, 8, 146) },
        { id: "julia-corridor-wall-south", rect: rect(186, 1122, 8, 161) },
        { id: "lucy-corridor-wall-north", rect: rect(186, 1283, 8, 22) },
        { id: "lucy-corridor-wall-south", rect: rect(186, 1370, 8, 125) },
        { id: "master-fixture-south", rect: rect(190, 534, 280, 8) },
        { id: "elizabeth-north-wall", rect: rect(255, 695, 215, 8) },
        { id: "elizabeth-julia-wall", rect: rect(190, 907, 280, 8) },
        { id: "julia-south-wall", rect: rect(255, 1118, 215, 8) },
        { id: "lucy-north-wall", rect: rect(190, 1279, 215, 8) },
        { id: "reading-north-east", rect: groundRect(190, 970, 195, 8) },
        { id: "reading-west", rect: groundRect(100, 970, 8, 340) },
        { id: "reading-south", rect: groundRect(100, 1302, 285, 8) },
        { id: "reading-living-divider-south", rect: groundRect(377, 1038, 8, 192) },
        { id: "main-north-west", rect: groundRect(385, 970, 85, 8) },
        { id: "main-north-east", rect: groundRect(520, 970, 1005, 8) },
        { id: "main-south", rect: groundRect(385, 1302, 1140, 8) },
        { id: "living-dining-divider", rect: groundRect(712, 1018, 42, 232) },
        { id: "dining-kitchen-divider", rect: groundRect(934, 1018, 47, 292) },
        { id: "kitchen-service-divider", rect: groundRect(1159, 1018, 46, 292) },
        { id: "service-east", rect: groundRect(1517, 970, 8, 340) },
        { id: "service-north-wall", rect: groundRect(1269, 1114, 191, 10) },
        { id: "service-utility-divider", rect: groundRect(1360, 1114, 12, 196) },
        { id: "service-south-wall", rect: groundRect(1208, 1298, 317, 12) },
      ],

      // Doorways and passages are explicit semantic data, not inferred from drawing gaps.
      doors: [
        { id: "master-corridor-door", label: "Master corridor door", portal: rect(100, 426, 60, 8), hinge: point(100, 430), swing: "north" },
        { id: "master-ensuite-door", label: "Master en-suite door", portal: rect(364, 426, 60, 8), hinge: point(364, 430), swing: "north" },
        { id: "elizabeth-bedroom-door", label: "Elizabeth bedroom door", portal: rect(186, 725, 8, 65), hinge: point(190, 790), swing: "east" },
        { id: "elizabeth-ensuite-door", label: "Elizabeth en-suite door", portal: rect(190, 695, 65, 8), hinge: point(190, 699), swing: "south" },
        { id: "julia-bedroom-door", label: "Julia bedroom door", portal: rect(186, 1057, 8, 65), hinge: point(190, 1122), swing: "east" },
        { id: "julia-ensuite-door", label: "Julia en-suite door", portal: rect(190, 1118, 65, 8), hinge: point(190, 1122), swing: "north" },
        { id: "lucy-bedroom-door", label: "Lucy bedroom door", portal: rect(186, 1305, 8, 65), hinge: point(190, 1370), swing: "east" },
        { id: "lucy-ensuite-door", label: "Lucy en-suite door", portal: rect(405, 1279, 65, 8), hinge: point(470, 1283), swing: "south" },
        { id: "corridor-reading-door", label: "Bedroom corridor to reading room", portal: rect(100, 1491, 90, 8), hinge: point(100, 1495), swing: "north" },
        { id: "living-north-exterior-door", label: "Living north exterior door", portal: groundRect(470, 963, 50, 14), hinge: groundPoint(470, 970), swing: "north" },
        { id: "living-south-exterior-door", label: "Living south exterior door", portal: groundRect(397, 1303, 43, 14), hinge: groundPoint(397, 1310), swing: "south" },
        { id: "bathroom-door", label: "Boot lobby to bathroom door", portal: groundRect(1205, 1114, 64, 10), hinge: groundPoint(1205, 1114), swing: "south" },
        { id: "utility-door", label: "Boot lobby to utility door", portal: groundRect(1460, 1114, 65, 10), hinge: groundPoint(1525, 1114), swing: "south" },
        { id: "boot-lobby-back-door", label: "Boot lobby exterior door", portal: groundRect(1517, 970, 8, 64), hinge: groundPoint(1525, 970), swing: "east" },
      ],
      windows: [
        { id: "master-west-window", rect: rect(95, 126, 11, 68) },
        { id: "living-north-west-window", rect: groundRect(530, 964, 32, 12) },
        { id: "living-north-east-window", rect: groundRect(578, 964, 66, 12) },
        { id: "living-south-west-window", rect: groundRect(454, 1304, 85, 13) },
        { id: "living-south-east-window", rect: groundRect(552, 1304, 100, 13) },
        { id: "dining-north-window", rect: groundRect(790, 964, 110, 12) },
        { id: "dining-south-window", rect: groundRect(790, 1304, 110, 13) },
        { id: "kitchen-north-window", rect: groundRect(1000, 964, 145, 12) },
        { id: "kitchen-south-window", rect: groundRect(1000, 1304, 145, 13) },
        { id: "boot-lobby-north-window", rect: groundRect(1262, 966, 172, 10) },
      ],
      columns: [
        { id: "living-north-window-column", rect: groundRect(562, 963, 16, 14) },
        { id: "living-south-window-column", rect: groundRect(539, 1303, 13, 14) },
      ],
      passages: [
        { id: "reading-corridor-north-passage", label: "Reading / bedroom corridor north passage", rect: rect(100, 1491, 90, 8), traversable: true },
        { id: "reading-living-north-passage", label: "Reading / living north passage", rect: groundRect(377, 970, 8, 68), traversable: true },
        { id: "reading-living-south-passage", label: "Reading / living west passage", rect: groundRect(377, 1230, 8, 72), traversable: true },
        { id: "living-dining-north-gap", label: "Living / dining north passage", rect: groundRect(712, 970, 42, 48), traversable: true },
        { id: "living-dining-south-lane", label: "Living / dining bed lane", rect: groundRect(712, 1250, 42, 60), traversable: true, note: "Broichan's low bed remains visible here but does not block Broichan." },
        { id: "dining-kitchen-north-gap", label: "Dining / kitchen north passage", rect: groundRect(934, 970, 47, 48), traversable: true },
        { id: "kitchen-service-north-gap", label: "Kitchen / boot lobby north passage", rect: groundRect(1159, 970, 46, 48), traversable: true },
        { id: "boot-lobby-bathroom-passage", label: "Boot lobby / bathroom doorway", rect: groundRect(1205, 1114, 64, 10), traversable: true },
        { id: "boot-lobby-utility-passage", label: "Boot lobby / utility doorway", rect: groundRect(1460, 1114, 65, 10), traversable: true },
      ],
    },

    // Things attached to the house: built-ins, services, appliances and permanent racks.
    fixedFixtures: [
      { id: "master-west-storage", label: "Master west-wall storage", kind: "storage", rect: rect(100, 195, 50, 106), collides: true },
      { id: "master-cupboard-divider", label: "Master cupboard divider", kind: "cupboard", rect: rect(206, 305, 206, 34), collides: true },
      { id: "master-cupboard-band", label: "Master store", kind: "cupboard", rect: rect(190, 430, 89, 108), collides: true },
      // Sanitary fixtures use the v66 footprints. Shower trays remain
      // walkable in this greybox because Lucy's en-suite does not otherwise
      // leave a player-radius-wide route through its doorway.
      { id: "master-ensuite-basin", label: "Master en-suite basin", kind: "sink", rect: rect(300, 448, 52, 30), collides: true },
      { id: "master-ensuite-toilet", label: "Master en-suite toilet", kind: "toilet", ellipse: ellipse(420, 500, 23, 17), collides: true },
      { id: "elizabeth-ensuite-toilet", label: "Elizabeth en-suite toilet", kind: "toilet", rect: rect(205, 582, 48, 28), collides: true },
      { id: "elizabeth-ensuite-shower", label: "Elizabeth en-suite shower", kind: "shower", rect: rect(260, 612, 56, 70), collides: false },
      { id: "julia-ensuite-toilet", label: "Julia en-suite toilet", kind: "toilet", rect: rect(204, 1162, 46, 28), collides: true },
      { id: "julia-ensuite-shower", label: "Julia en-suite shower", kind: "shower", rect: rect(260, 1142, 52, 70), collides: false },
      { id: "lucy-ensuite-toilet", label: "Lucy en-suite toilet", kind: "toilet", rect: rect(340, 1200, 48, 28), collides: true },
      { id: "lucy-ensuite-shower", label: "Lucy en-suite shower", kind: "shower", rect: rect(404, 1194, 52, 70), collides: false },
      { id: "elizabeth-cupboards", label: "Elizabeth cupboards", kind: "cupboard", rect: rect(330, 649, 140, 50), collides: true },
      { id: "julia-cupboards", label: "Julia cupboards", kind: "cupboard", rect: rect(190, 1238, 135, 45), collides: true },
      { id: "lucy-cupboards", label: "Lucy cupboards", kind: "cupboard", rect: rect(325, 1122, 145, 45), collides: true },
      { id: "library-bookcase", label: "Library-passage shelving", kind: "bookcase", rect: rect(170, 1573, 205, 31), collides: true },
      { id: "library-north-shelving", label: "North-wall library shelving", kind: "bookcase", rect: rect(190, 1729, 185, 31), collides: true },
      { id: "library-south-shelving", label: "South-wall library shelving", kind: "bookcase", rect: rect(190, 1834, 185, 31), collides: true },
      { id: "stairs", label: "Stair enclosure", kind: "stairs", rect: rect(170, 1604, 205, 125), collides: true },
      { id: "living-media-sideboard", label: "Living media sideboard", kind: "sideboard", rect: groundRect(392, 1080, 36, 112), collides: true },
      { id: "living-stove", label: "Living stove", kind: "stove", ellipse: groundEllipse(694, 1218, 15), collides: true },
      { id: "living-corner-storage", label: "Living corner storage", kind: "storage", rect: groundRect(670, 1035, 34, 64), collides: true },
      { id: "dining-display-cabinet", label: "Dining Display Cabinet", kind: "storage", rect: groundRect(716, 1038, 34, 136), collides: true },
      { id: "dining-cupboard-door", label: "Dining built-in cupboard door", kind: "cupboard-door", rect: groundRect(908, 1276, 26, 4), collides: false },
      { id: "kitchen-island", label: "Kitchen island", kind: "counter", rect: groundRect(981, 1026, 143, 96), collides: true },
      { id: "kitchen-sink-run", label: "Kitchen sink and cabinet run", kind: "counter", rect: groundRect(981, 1268, 178, 42), collides: true },
      { id: "boot-lobby-shoe-shelf", label: "Boot lobby shoe shelf", kind: "shelf", rect: groundRect(1281, 978, 134, 28), collides: true },
      { id: "boot-lobby-coat-hooks", label: "Boot lobby coat hooks", kind: "coat-hooks", rect: groundRect(1218, 1036, 58, 19), collides: false },
      { id: "bathroom-cupboard", label: "Bathroom north-east cupboard", kind: "cupboard", rect: groundRect(1302, 1124, 48, 62), collides: true },
      { id: "bathroom-towel-rail", label: "Bathroom towel rail", kind: "towel-rail", rect: groundRect(1207, 1162, 13, 78), collides: false },
      { id: "bathroom-toilet-tank", label: "Bathroom toilet tank", kind: "toilet", rect: groundRect(1233, 1211, 42, 27), collides: true },
      { id: "bathroom-toilet-bowl", label: "Bathroom toilet bowl", kind: "toilet", ellipse: groundEllipse(1254, 1256, 23, 19), collides: true },
      { id: "bathroom-shower", label: "Bathroom shower", kind: "shower", rect: groundRect(1304, 1193, 46, 101), collides: true },
      { id: "bathroom-sink", label: "Bathroom sink", kind: "sink", rect: groundRect(1278, 1260, 24, 34), collides: true },
      { id: "bathroom-south-shelves", label: "Bathroom south shelves", kind: "shelf", rect: groundRect(1217, 1265, 14, 31), collides: false },
      { id: "utility-sink-run", label: "Utility sink run", kind: "counter", rect: groundRect(1372, 1124, 36, 144), collides: true },
      // Ceiling-mounted drying racks are retained visually but do not obstruct Broichan.
      { id: "utility-rack-west", label: "Permanent laundry rack west", kind: "drying-rack", rect: groundRect(1420, 1142, 40, 104), collides: false },
      { id: "utility-rack-east", label: "Permanent laundry rack east", kind: "drying-rack", rect: groundRect(1472, 1138, 40, 112), collides: false },
      { id: "utility-cupboard", label: "Utility cupboard", kind: "cupboard", rect: groundRect(1372, 1268, 153, 42), collides: true },
    ],

    // Freestanding or movable plan furniture. This includes Broichan's named bed.
    furniture: [
      { id: "master-bed", label: "Master bed", kind: "bed", rect: rect(240, 155, 150, 150), collides: true },
      { id: "master-bedside-west", label: "Master west bedside table", kind: "table", rect: rect(210, 255, 24, 36), collides: true },
      { id: "master-bedside-east", label: "Master east bedside table", kind: "table", rect: rect(396, 255, 24, 36), collides: true },
      { id: "master-changing-chest", label: "Master changing-area chest", kind: "chest", rect: rect(426, 382, 36, 40), collides: true },
      { id: "elizabeth-bunk", label: "Elizabeth bunk bed", kind: "bed", rect: rect(286, 839, 154, 72), collides: true },
      { id: "elizabeth-storage", label: "Elizabeth storage chest", kind: "chest", rect: rect(200, 860, 50, 42), collides: true },
      { id: "elizabeth-shelf", label: "Elizabeth east shelving", kind: "shelf", rect: rect(442, 853, 28, 50), collides: true },
      { id: "julia-bunk", label: "Julia bunk bed", kind: "bed", rect: rect(286, 911, 154, 72), collides: true },
      { id: "julia-shelf", label: "Julia east shelving", kind: "shelf", rect: rect(442, 917, 28, 58), collides: true },
      { id: "lucy-daybed", label: "Lucy raised daybed", kind: "bed", rect: rect(288, 1425, 154, 70), collides: true },
      { id: "lucy-desk", label: "Lucy desk", kind: "desk", rect: rect(200, 1459, 88, 36), collides: true },
      { id: "lucy-shelf", label: "Lucy south-east shelving", kind: "shelf", rect: rect(442, 1437, 28, 58), collides: true },
      { id: "reading-keyboard", label: "Reading-room keyboard", kind: "keyboard", rect: groundRect(106, 1064, 30, 108), collides: true },
      { id: "reading-stool", label: "Reading-room piano stool", kind: "stool", circle: { x: 158, y: groundY(1118), radius: 14 }, collides: false },
      { id: "reading-chair", label: "Red reading chair", kind: "chair", rect: rect(118, 1765, 54, 70), rotationDegrees: 45, collides: true },
      { id: "living-rug", label: "Living rug", kind: "rug", rect: groundRect(466, 1060, 180, 180), collides: false },
      { id: "living-grey-sofa", label: "Grey sofa", kind: "sofa", rect: groundRect(480, 1023, 150, 48), collides: true },
      { id: "living-red-recliner", label: "Red recliner", kind: "chair", rect: groundRect(638, 1107, 66, 52), collides: true },
      { id: "living-green-loveseat", label: "Green loveseat", kind: "sofa", rect: groundRect(584, 1244, 76, 45), collides: true },
      { id: "living-black-recliner", label: "Black recliner", kind: "chair", rect: groundRect(527, 1236, 54, 64), collides: true },
      { id: "living-ottoman", label: "Black ottoman", kind: "ottoman", ellipse: groundEllipse(554, 1179, 23, 15), collides: true },
      { id: "living-floral-chair-a", label: "Floral armchair A", kind: "chair", rect: groundRect(486, 1244, 38, 50), collides: true },
      { id: "living-floral-chair-b", label: "Floral armchair B", kind: "chair", rect: groundRect(445, 1244, 38, 50), collides: true },
      // Low enough for Broichan to pass beneath; its v66 position remains unchanged.
      { id: "living-nesting-table-large", label: "Nesting table large", kind: "tables", ellipse: groundEllipse(444, 1208, 14), collides: false },
      { id: "living-nesting-table-small", label: "Nesting table small", kind: "tables", ellipse: groundEllipse(458, 1220, 11), collides: false },
      { id: "broichan-bed", label: "Broichan's Bed", kind: "dog-bed", rect: groundRect(713, 1260, 40, 44), collides: false, namedLocation: true },
      { id: "dining-table", label: "Dining table", kind: "table", rect: groundRect(808, 1081, 70, 166), collides: true },
      // Chairs retain their exact v66 positions but are low, passable clutter for Broichan.
      { id: "dining-chair-west-north", label: "Dining chair west north", kind: "chair", ellipse: groundEllipse(790, 1106, 12), collides: false },
      { id: "dining-chair-west-middle", label: "Dining chair west middle", kind: "chair", ellipse: groundEllipse(790, 1164, 12), collides: false },
      { id: "dining-chair-west-south", label: "Dining chair west south", kind: "chair", ellipse: groundEllipse(790, 1222, 12), collides: false },
      { id: "dining-chair-east-north", label: "Dining chair east north", kind: "chair", ellipse: groundEllipse(896, 1106, 12), collides: false },
      { id: "dining-chair-east-middle", label: "Dining chair east middle", kind: "chair", ellipse: groundEllipse(896, 1164, 12), collides: false },
      { id: "dining-chair-east-south", label: "Dining chair east south", kind: "chair", ellipse: groundEllipse(896, 1222, 12), collides: false },
      { id: "dining-chair-north", label: "Dining chair north", kind: "chair", ellipse: groundEllipse(843, 1060, 12), collides: false },
      { id: "dining-chair-south", label: "Dining chair south", kind: "chair", ellipse: groundEllipse(843, 1268, 12), collides: false },
      { id: "kitchen-stool-north-west", label: "Kitchen stool north-west", kind: "stool", ellipse: groundEllipse(1004, 1020, 10), collides: true },
      { id: "kitchen-stool-north-middle", label: "Kitchen stool north-middle", kind: "stool", ellipse: groundEllipse(1052, 1020, 10), collides: true },
      { id: "kitchen-stool-north-east", label: "Kitchen stool north-east", kind: "stool", ellipse: groundEllipse(1100, 1020, 10), collides: true },
      { id: "kitchen-stool-east-north", label: "Kitchen stool east north", kind: "stool", ellipse: groundEllipse(1140, 1060, 10), collides: true },
      { id: "kitchen-stool-east-south", label: "Kitchen stool east south", kind: "stool", ellipse: groundEllipse(1140, 1100, 10), collides: true },
      { id: "boot-lobby-bench", label: "Boot lobby bench", kind: "bench", rect: groundRect(1292, 1078, 156, 36), collides: true },
    ],

    // This is the gameplay collision layer. It is intentionally separate from
    // the visual architecture/furniture layers and contains only solid shapes.
    collisionGeometry: {
      playerRadius: 12,
      walkableRegions: [
        rect(108, 88, 354, 334), // master
        rect(287, 438, 175, 92), // master en-suite
        rect(108, 438, 74, 1049), // bedroom corridor
        rect(198, 707, 264, 196), // Elizabeth's bedroom
        rect(198, 546, 124, 145), // Elizabeth's en-suite
        rect(198, 919, 264, 195), // Julia's bedroom
        rect(198, 1130, 119, 100), // Julia's en-suite
        rect(198, 1291, 264, 196), // Lucy's bedroom
        rect(333, 1175, 129, 100), // Lucy's en-suite
        groundRect(108, 978, 269, 324), // reading/music shell; south-west passage connects to living
        groundRect(385, 978, 1132, 324), // continuous brick/service shell; dividers block it
        groundRect(1205, 978, 312, 324),
      ],
      // Thin connection zones bridge floor-region padding at real v66 doorways.
      // They are distinct from architecture.doors so navigation stays explicit.
      doorwayBridges: [
        // Each bridge overlaps both padded room regions, rather than merely touching them.
        { id: "master-corridor-bridge", rect: rect(100, 390, 60, 80) },
        { id: "master-ensuite-bridge", rect: rect(364, 390, 60, 160) },
        { id: "elizabeth-bedroom-bridge", rect: rect(150, 725, 80, 65) },
        { id: "elizabeth-ensuite-bridge", rect: rect(190, 650, 65, 85) },
        { id: "julia-bedroom-bridge", rect: rect(150, 1057, 80, 65) },
        { id: "julia-ensuite-bridge", rect: rect(190, 1080, 65, 80) },
        { id: "lucy-bedroom-bridge", rect: rect(150, 1305, 80, 65) },
        { id: "lucy-ensuite-bridge", rect: rect(405, 1240, 65, 80) },
        // Extends into both rooms so the player-radius padding cannot sever the north portal.
        { id: "corridor-reading-bridge", rect: rect(100, 1440, 90, 110) },
        // A second Reading/Living portal at the north side of their shared wall.
        { id: "reading-living-north-bridge", rect: groundRect(353, 978, 68, 64) },
        // Extends into both rooms so the player-radius padding cannot sever the portal.
        { id: "reading-living-south-bridge", rect: groundRect(353, 1230, 68, 72) },
        // Spans both sides of the drawn Boot Lobby / Utility doorway.
        { id: "boot-lobby-bathroom-bridge", rect: groundRect(1205, 1090, 64, 48) },
        { id: "boot-lobby-utility-bridge", rect: groundRect(1460, 1090, 65, 48) },
      ],
      structuralSolids: [
        rect(100, 80, 370, 8), rect(100, 80, 8, 346), rect(462, 80, 8, 1415), rect(100, 430, 8, 1065),
        rect(160, 426, 204, 8), rect(424, 426, 46, 8), rect(186, 430, 8, 295), rect(186, 790, 8, 121),
        rect(186, 911, 8, 146), rect(186, 1122, 8, 161), rect(186, 1283, 8, 22), rect(186, 1370, 8, 125),
        rect(190, 534, 280, 8), rect(255, 695, 215, 8), rect(190, 907, 280, 8), rect(255, 1118, 215, 8), rect(190, 1279, 215, 8),
        groundRect(190, 970, 195, 8), groundRect(100, 970, 8, 340), groundRect(100, 1302, 285, 8), groundRect(377, 1038, 8, 192),
        groundRect(385, 970, 85, 8), groundRect(520, 970, 1005, 8), groundRect(385, 1302, 1140, 8),
        groundRect(712, 1018, 42, 232), groundRect(934, 1018, 47, 292), groundRect(1159, 1018, 46, 292),
        groundRect(1517, 970, 8, 340), groundRect(1269, 1114, 191, 10), groundRect(1360, 1114, 12, 196), groundRect(1208, 1298, 317, 12),
      ],
      closedFixtureIds: [
        "master-west-storage", "master-cupboard-divider", "master-cupboard-band", "master-ensuite-basin", "master-ensuite-toilet",
        "elizabeth-ensuite-toilet", "julia-ensuite-toilet", "lucy-ensuite-toilet", "elizabeth-cupboards", "julia-cupboards", "lucy-cupboards",
        "library-bookcase", "library-north-shelving", "library-south-shelving", "stairs", "living-media-sideboard", "living-stove", "living-corner-storage",
        "dining-display-cabinet", "kitchen-island", "kitchen-sink-run", "boot-lobby-shoe-shelf", "bathroom-cupboard",
        "bathroom-toilet-tank", "bathroom-toilet-bowl", "bathroom-shower", "bathroom-sink", "utility-sink-run", "utility-cupboard",
      ],
      furnitureSolidIds: [
        "master-bed", "master-bedside-west", "master-bedside-east", "master-changing-chest", "elizabeth-bunk", "elizabeth-storage", "elizabeth-shelf",
        "julia-bunk", "julia-shelf", "lucy-daybed", "lucy-desk", "lucy-shelf", "reading-keyboard", "reading-chair",
        "living-grey-sofa", "living-red-recliner", "living-green-loveseat", "living-black-recliner", "living-ottoman", "living-floral-chair-a",
        "living-floral-chair-b", "dining-table", "kitchen-stool-north-west", "kitchen-stool-north-middle", "kitchen-stool-north-east",
        "kitchen-stool-east-north", "kitchen-stool-east-south", "boot-lobby-bench",
      ],
    },

    // This gameplay rule is separate from both the architectural plan and
    // collision geometry. The wing remains physically traversable; entering
    // it only becomes consequential if Broichan crosses a sightline.
    restrictedRegions: [
      {
        id: "bedroom-wing",
        label: "Restricted bedroom wing",
        shape: { type: "rect", ...rect(108, 88, 354, 1399) },
        permittedBoundary: {
          id: "bedroom-corridor-exit",
          label: "Bedroom corridor doorway",
          doorId: "corridor-reading-door",
          portal: rect(100, 1491, 90, 8),
          // On the permitted reading-room side of the doorway, not merely at
          // the north edge of it, so Lorna cannot instantly see him again.
          safeReturnPoint: point(145, 1515),
        },
        forcedReturn: {
          // Return intent is data-authored; navigation is resolved only across
          // these collision-aware cells, not by drawing coordinates or a
          // straight line through a bedroom wall.
          route: [point(145, 1515)],
          safeReturnPoint: point(145, 1515),
          runSpeed: 220,
          navigation: {
            bounds: rect(80, 60, 420, 1500),
            cellSize: 10,
          },
        },
      },
    ],
    detectionGeometry: {
      // Detection references collision solids for occlusion but does not add
      // collision of its own. Furniture is therefore real cover, not a magic
      // hidden-zone exception.
      occluderSources: ["structuralSolids", "closedFixtureIds", "furnitureSolidIds"],
      watchers: [
        {
          id: "lorna-bedroom-patrol",
          label: "Lorna",
          futureActorId: "lorna",
          regionId: "bedroom-wing",
          patrol: {
            // Starts in Elizabeth's bedroom, enters the corridor, then scans
            // its whole clear length in both directions.
            // Cross the centre of the open doorway before turning; the old
            // diagonal cut across its southern jamb on both legs.
            waypoints: [point(270, 820), point(270, 758), point(145, 758), point(145, 470), point(145, 1420), point(145, 758), point(270, 758)],
            speed: 90,
          },
          sight: { range: 1050, fieldOfViewRadians: 1.9 },
          note: "Greybox patrol and sight hook for a future Lorna actor, not finished character AI.",
        },
      ],
    },

    // Gameplay-authored access beneath furniture. These volumes do not alter
    // the accepted furniture footprint or SVG; they selectively permit the
    // player to ignore one furniture collider while crawling through its
    // designated tunnel.
    concealmentZones: [
      {
        id: "living-grey-sofa-under",
        label: "Under the grey living-room sofa",
        furnitureId: "living-grey-sofa",
        itemIds: ["loose-shoe"],
        // Continue onto the clear north floor beyond the release threshold,
        // so a normal crawl tap can cross it without overshooting the volume.
        traversalRect: groundRect(520, 990, 70, 115),
        entryPoint: groundPoint(555, 1084),
        entryNormal: { x: 0, y: 1 },
        entryRadius: 28,
        sniffRadius: 110,
      },
      {
        id: "lucy-daybed-under",
        label: "Under Lucy's bed",
        furnitureId: "lucy-daybed",
        itemIds: [],
        traversalRect: rect(300, 1411, 130, 76),
        // The entire accessible north side is a hide entry, rather than one
        // precise tile in the middle of the bed.
        entryRegion: rect(300, 1388, 130, 25),
        // Backing out by 10 units clears the bed by the full player radius
        // plus 2 units. Tunnel and entry strip overlap throughout the exit.
        entryPoint: point(365, 1421),
        entryNormal: { x: 0, y: -1 },
        entryRadius: 30,
        allowsHiding: true,
        hidesFromWatchers: true,
      },
    ],

    looseObjects: [
      {
        id: "loose-shoe",
        label: "Loose shoe",
        type: "shoe",
        position: groundPoint(555, 1046),
        radius: 11,
        color: "#dba64a",
        correctStorageId: "boot-lobby-shoe-shelf-storage",
        initialState: "hidden",
        concealmentZoneId: "living-grey-sofa-under",
        required: true,
      },
      {
        id: "loose-paperback",
        label: "Paperback",
        type: "book",
        position: point(260, 1370),
        radius: 11,
        color: "#60b7d7",
        correctStorageId: "library-bookcase-storage",
        required: true,
      },
      {
        id: "loose-hand-towel",
        label: "Hand towel",
        type: "towel",
        position: point(270, 780),
        radius: 11,
        color: "#e58ea8",
        correctStorageId: "bathroom-towel-rail-storage",
        required: true,
      },
      {
        id: "loose-mug",
        label: "Mug",
        type: "mug",
        position: point(315, 380),
        radius: 11,
        color: "#e7df78",
        correctStorageId: "kitchen-island-storage",
        required: true,
      },
    ],
    storageDestinations: [
      {
        id: "boot-lobby-shoe-shelf-storage",
        label: "Boot Lobby Shoe Shelf",
        shortLabel: "SHOES",
        position: groundPoint(1348, 1035),
        radius: 25,
        accepts: ["shoe"],
        fixedFixtureId: "boot-lobby-shoe-shelf",
      },
      {
        id: "library-bookcase-storage",
        label: "Library Passage Shelving",
        shortLabel: "BOOKS",
        position: point(145, 1570),
        radius: 25,
        accepts: ["book"],
        fixedFixtureId: "library-bookcase",
      },
      {
        id: "bathroom-towel-rail-storage",
        label: "Bathroom Towel Rail",
        shortLabel: "TOWELS",
        position: groundPoint(1244, 1170),
        radius: 25,
        accepts: ["towel"],
        fixedFixtureId: "bathroom-towel-rail",
      },
      {
        id: "kitchen-island-storage",
        label: "Kitchen Island",
        shortLabel: "MUGS",
        position: groundPoint(1015, 1000),
        radius: 25,
        accepts: ["mug"],
        fixedFixtureId: "kitchen-island",
      },
    ],
    interactionPoints: [
      { id: "broichan-bed-start", label: "Broichan's Bed", position: groundPoint(670, 1190), radius: 22, type: "named-start", note: "Clear approach immediately north-west of the bed." },
      { id: "living-grey-sofa-crawl-entry", label: "Crawl beneath grey sofa", position: groundPoint(555, 1084), radius: 28, type: "crawl-entry", concealmentZoneId: "living-grey-sofa-under" },
      { id: "boot-lobby-shoe-shelf-interaction", label: "Store shoe", position: groundPoint(1348, 1035), radius: 25, type: "storage" },
      { id: "library-bookcase-interaction", label: "Store paperback", position: point(145, 1570), radius: 25, type: "storage" },
      { id: "bathroom-towel-rail-interaction", label: "Store hand towel", position: groundPoint(1244, 1170), radius: 25, type: "storage" },
      { id: "kitchen-island-interaction", label: "Store mug", position: groundPoint(1015, 1000), radius: 25, type: "storage" },
    ],
  },

  startingLocation: {
    id: "broichan-bed-start",
    label: "Broichan's Bed",
    furnitureId: "broichan-bed",
    // The bed is the named location; this is its clear approach, kept outside
    // the v66 stove, bed and loveseat collision footprints.
    spawn: groundPoint(670, 1190),
  },
  // QA starts are gameplay placements too; keep them with the level data.
  qaSpawns: {
    impact: point(680, 1734),
    restricted: point(145, 1360),
    hide: point(365, 1413),
  },
  pressure: {
    // Internal horizon used only to calculate the proportion of level time left.
    pressureHorizonSeconds: 90,
    // T = remaining item count / proportion of original time left.
    // The four-item greybox begins at T=4 and fails when T exceeds 8.
    tolerancePressureThreshold: 8,
  },
  extensionPoints: {
    actors: [{ id: "lorna", active: false, representation: "window-of-tolerance" }],
    inventory: { maximumCarriedItems: 1, visibleCarryAnchor: "mouth" },
    progression: { experienceEnabled: false },
    specialMoves: { enabled: false },
  },
};
