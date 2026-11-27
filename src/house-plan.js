// Architectural source: floor_plan.pdf, L(2-)003, revision G, 27 February 2020.
// Trace coordinates refer to a 1888-pixel-wide, landscape rendering of that PDF.
// The scale bar is 450 pixels / 10 metres; labelled dimensions cross-check it.
// One uniform scale is used for BOTH axes, rooms, fixtures and furniture.
export const UNITS_PER_CM = 0.75;
export const SOURCE_PIXELS_PER_METRE = 45;
export const SOURCE_TO_WORLD = 100 * UNITS_PER_CM / SOURCE_PIXELS_PER_METRE;
export const planPoint = (x, y) => ({ x: 80 + (x - 164) * SOURCE_TO_WORLD, y: 80 + (y - 84) * SOURCE_TO_WORLD });
export const planRect = (x, y, width, height) => ({ ...planPoint(x, y), width: width * SOURCE_TO_WORLD, height: height * SOURCE_TO_WORLD });
const r = planRect;
const p = planPoint;
// Use the thin corridor partition width unless a wall has a measured width.
export const WALL_THICKNESS_SOURCE = 7;
export const WALL_THICKNESS = WALL_THICKNESS_SOURCE * SOURCE_TO_WORLD;
const wallFloorFills = [];
const doorFloorFills = [];
const floor = (id, label, material, x, y, w, h) => ({ id, label, material, rect: r(x,y,w,h) });
const wall = (id, x,y,w,h,axis=w>=h?'x':'y',t=WALL_THICKNESS_SOURCE) => {
  // Fill the space released by thinning internal walls with the adjacent
  // room's floor finish. Room and furniture coordinates do not get rescaled.
  if(axis==='x'&&h>t)wallFloorFills.push({id:id+'-floor-infill',rect:r(x,y+t,w,h-t)});
  if(axis==='y'&&w>t)wallFloorFills.push({id:id+'-floor-infill',rect:r(x+t,y,w-t,h)});
  return {id,axis,rect:r(x,y,axis==='x'?w:t,axis==='y'?h:t)};
};
const door = (id, label, x,y,w,h,hx,hy,swing, exterior=false) => {
  const horizontal=w>h,t=WALL_THICKNESS_SOURCE;
  if(!exterior)doorFloorFills.push({id:id+'-floor-infill',rect:r(x,y,w,h)});
  return {id,label,portal:r(x,y,horizontal?w:t,horizontal?t:h),
    hinge:p(horizontal?hx:x+(hx>x+w/2?t:0),horizontal?y+(hy>y+h/2?t:0):hy),swing,exterior};
};
const window = (id, x,y,w,h) => ({ id, rect:r(x,y,w,h) });
const passage = (id, x,y,w,h) => ({ id, label:id.replaceAll('-', ' '), rect:r(x,y,w,h), traversable:true });
// Living-room elevations share aligned jambs. The plan dimensions the east
// windows at 2170 mm and their west piers at 677 mm (not window widths).
// Anchor those dimensions at the traced east-window west jamb, x=518.
const livingEastWindowX = 518;
const livingEastWindowWidth = 217 * SOURCE_PIXELS_PER_METRE / 100;
const livingWestWindowEnd = livingEastWindowX - 67.7 * SOURCE_PIXELS_PER_METRE / 100;
// Photo 04 shows the dining alcove framed by returns about as deep as F39.
const livingDiningX = 615;
const diningReturnX = livingDiningX + WALL_THICKNESS_SOURCE;
const diningReturnProjection = 48 * SOURCE_PIXELS_PER_METRE / 100;
const livingDiningPassageDepth = WALL_THICKNESS_SOURCE + diningReturnProjection;
// Retain the kitchen face of the divider so the fitted worktops still meet it.
const kitchenDividerEastX = 787;
const kitchenDividerWidth = 16 * SOURCE_PIXELS_PER_METRE / 100;
const kitchenDividerWestX = kitchenDividerEastX - kitchenDividerWidth;
const kitchenReturnProjection = 60 * SOURCE_PIXELS_PER_METRE / 100;
// The return spans the existing gap from the partition head to the island.
const kitchenReturnDepth = 12 * SOURCE_PIXELS_PER_METRE / 100;

export const HOUSE_ARCHITECTURE = {
  floorZones: [
    floor('master-bedroom','MASTER BEDROOM','carpet',164,84,224,209),
    floor('master-store','MASTER STORE','carpet',224,299,42,60),
    floor('master-ensuite','MASTER EN-SUITE','bathroom-tile',272,299,116,60),
    floor('master-bath-bay','MASTER BATH BAY','bathroom-tile',310,359,78,50),
    floor('bedroom-corridor','BEDROOM CORRIDOR','oak',164,293,54,648),
    floor('elizabeth-bedroom',"ELIZABETH'S BEDROOM",'carpet',225,443,163,123),
    floor('elizabeth-ensuite',"ELIZABETH'S EN-SUITE",'bathroom-tile',225,369,79,68),
    floor('julia-bedroom',"JULIA'S BEDROOM",'carpet',225,580,163,123),
    floor('julia-ensuite',"JULIA'S EN-SUITE",'bathroom-tile',225,711,77.3,69),
    floor('lucy-bedroom',"LUCY'S BEDROOM",'carpet',225,814,163,123),
    floor('lucy-ensuite',"LUCY'S EN-SUITE",'bathroom-tile',309.3,737,78.7,70),
    floor('reading-room','READING / MUSIC','herringbone-oak',164,947,193.635,226),
    floor('living-room','LIVING','brick',371,947,244,226),
    floor('dining-room','DINING','brick',626,947,154,226),
    floor('kitchen','KITCHEN','brick',788,947,156,226),
    floor('boot-lobby','BOOT LOBBY','dark-brick',979,947,211,83),
    floor('bathroom','BATHROOM','slate',986,1038,87,106),
    floor('utility','UTILITY','slate',1087,1038,103,106),
  ],
  wallSegments: [
    wall('wing-north',157,77,238,7),
    wall('wing-west',157,84,7,853),
    wall('wing-east',388,84,7,856),
    wall('master-south-west',203,293,112,6), wall('master-south-east',352,293,36,6),
    wall('master-store-entry-north',218,299,6,22), wall('master-store-entry-south',218,357,6,12),
    wall('master-store-ensuite',266,299,6,60),
    wall('master-fixture-south',218,359,92,10),
    wall('elizabeth-ensuite-east',304,369,6,74),
    wall('master-bath-south',310,409,78,7),
    wall('elizabeth-corridor-north',218,369,7,89.6),
    wall('elizabeth-corridor-south',218,497.6,7,82.4),
    wall('elizabeth-ensuite-south',266,437,44,6),
    // F14 opens directly into Elizabeth's room; no wall across its front.
    // Keep this shared wall centred between the two fixed bed placements.
    wall('elizabeth-julia-wall',225,569.5,163,7),
    wall('julia-corridor-north',218,580,7,42),
    wall('julia-corridor-south',218,661,7,166.2),
    // Continue the bathroom partition only to the interlocking divider.
    // F21's east bay opens north into Julia's bedroom.
    wall('julia-ensuite-north',267,703,42.3,8),
    wall('ensuite-interlock-divider',302.3,709,7,105),
    wall('julia-ensuite-south',225,780,77.3,7),
    // F18's west bay opens south into Lucy's room; retain its bathroom back.
    wall('lucy-cupboard-south',309.3,730,78.7,7),
    wall('lucy-ensuite-south',309.3,807,37.7,7),
    wall('lucy-corridor-south',218,866.2,7,73.8),
    wall('wing-south',218,940,177,7),
    wall('reading-west',157,937,7,236), wall('reading-south',157,1173,214,7),
    // Shelf front follows Master's 114 cm north aisle; the south end was
    // previously truncated before the end of the wall on the source plan.
    wall('reading-living-divider',357.635,998.3,13.365,92.2),
    // F01–F03 are recessed shelving with walls flanking their ends. Retain
    // their accepted footprints and 114/142 cm front aisles. These returns
    // are fixed architecture; moving a shelf in the editor never moves them.
    wall('library-f01-west-flank',215,998.3,7,18.6),
    wall('library-f02-west-flank',246.235,1071.9,7,18.6),
    wall('library-f03-west-flank',246.235,1154.4,7,18.6),
    wall('library-f03-east-flank',357.635,1154.4,7,18.6),
    wall('main-north',395,940,802,7),
    wall('main-south-west',410,1173,534,7),
    // Plan-labelled clear passages: 120 cm north and 87 cm south.
    wall('living-dining-divider',livingDiningX,1001,11,132.85),
    wall('living-dining-north-return',diningReturnX,1001,diningReturnProjection,WALL_THICKNESS_SOURCE),
    wall('living-dining-south-return',diningReturnX,1133.85-WALL_THICKNESS_SOURCE,diningReturnProjection,WALL_THICKNESS_SOURCE),
    // Counter outlines on the architectural drawing are furniture, not thick walls.
    wall('dining-kitchen-divider',kitchenDividerWestX,1001,788-kitchenDividerWestX,172,'y',kitchenDividerWidth),
    wall('dining-kitchen-north-return',kitchenDividerEastX,1001,kitchenReturnProjection,kitchenReturnDepth,'x',kitchenReturnDepth),
    // The west bathroom wall continues north beyond the bathroom doorway,
    // to the same 120 cm corridor clearance as the other kitchen partition.
    wall('kitchen-service-divider',979,1001,7,143),
    wall('kitchen-south-step',944,1144,253,7),
    wall('kitchen-south-return',944,1151,7,29),
    wall('service-east',1190,947,7,197),
    wall('bathroom-west',979,1038,7,106),
    wall('service-north-west',1024,1030,121,8),
    wall('service-north-east',1184,1030,6,8,'x'),
    wall('service-utility-divider',1073,1038,14,106),
  ],
  doors: [
    door('master-corridor-door','Master / corridor',164,293,39,6,164,293,'north'),
    { ...door('master-store-door','Master store',218,321,6,36,218,357,'west'), closed:true },
    door('master-ensuite-door','Master en-suite',315,293,37,6,315,293,'north'),
    // Master corrected the plan: use v66 door offsets within the corrected rooms.
    // Elizabeth: 26 old world units below her north wall; Lucy: 22 units.
    // Julia's later browser marker moves her door to the wall centre.
    door('elizabeth-bedroom-door','Elizabeth bedroom',218,458.6,7,39,225,497.6,'east'),
    door('elizabeth-ensuite-door','Elizabeth en-suite',225,437,41,6,225,443,'south'),
    door('julia-bedroom-door','Julia bedroom',218,622,7,39,225,661,'east'),
    door('julia-ensuite-door','Julia en-suite',225,703,42,8,225,703,'north'),
    door('lucy-bedroom-door','Lucy bedroom',218,827.2,7,39,225,866.2,'east'),
    door('lucy-ensuite-door','Lucy en-suite',347,807,41,7,388,814,'south'),
    door('corridor-reading-door','Bedroom corridor / library',164,940,54,7,164,940,'north'),
    door('living-north-exterior-door','D.G.003',428,940,33,7,428,947,'north',true),
    door('living-south-exterior-door','D.G.002',371,1173,39,7,371,1173,'south',true),
    door('dining-north-exterior-door','D.G.004 sliding doors',649,940,133,7,649,947,'north',true),
    door('kitchen-north-exterior-door','D.G.005 sliding doors',816,940,128,7,816,947,'north',true),
    door('bathroom-door','Lobby / bathroom',979,1030,45,8,979,1030,'north'),
    door('utility-door','Lobby / utility',1145,1030,39,8,1184,1038,'south'),
    door('boot-lobby-back-door','D.G.001',1190,949,7,42,1190,949,'west',true),
  ],
  windows: [
    window('W.G.016-master-north',174,70,72,9),
    window('W.G.017-master-east',389,132,10,83),
    window('W.G.018-east-bay',389,365,10,47),
    window('W.G.019-elizabeth-east',389,459,10,64),
    window('W.G.020-julia-east',389,625,10,64),
    window('W.G.021-lucy-ensuite-east',389,768,10,34),
    window('W.G.022-lucy-east',389,825,10,65),
    ...[[15,309,337],[14,417,447],[13,526,556],[12,635,665],[11,744,774],[10,853,880],[9,961,992]].map(([id,a,b])=>window(`W.G.${String(id).padStart(3,'0')}-west`,152,a,9,b-a)),
    window('W.G.008-library-west',152,1095,9,78),
    // Stop at F03's west return rather than continuing behind the bookcase wall.
    window('W.G.008-library-south',155,1176,91.235,9),
    window('W.G.007-living-south',410,1176,livingWestWindowEnd-410,9),
    window('W.G.006-living-south',livingEastWindowX,1176,livingEastWindowWidth,9),
    window('W.G.005-dining-south',662,1176,97,9),
    window('W.G.004-kitchen-south',848,1176,96,9),
    window('W.G.003-bathroom-south',1041,1149,39,9),
    window('W.G.002-utility-east',1194,1078,9,38),
    window('W.G.001-lobby-east',1194,993,9,37),
    window('W.G.023-living-north',461,931,livingWestWindowEnd-461,10),
    window('W.G.024-living-north',livingEastWindowX,931,livingEastWindowWidth,10),
    window('W.G.025-lobby-north',1040,931,88,10),
  ],
  columns: [],
  passages: [
    passage('reading-living-north-passage',357.635,947,13.365,51.3),
    passage('reading-living-south-passage',357.635,1090.5,13.365,63.9),
    passage('living-dining-north-gap',livingDiningX,947,livingDiningPassageDepth,54),
    passage('living-dining-south-lane',livingDiningX,1133.85,livingDiningPassageDepth,39.15),
    passage('dining-kitchen-north-gap',kitchenDividerWestX,947,kitchenDividerWidth+kitchenReturnProjection,54),
    passage('kitchen-service-north-gap',979,947,7,54),
  ],
};

// Keep each window's position along its wall, but fit its frame to the common
// wall depth. The old cross-wall offsets belonged to the erroneous thick bands.
for (const window of HOUSE_ARCHITECTURE.windows) {
  const a=window.rect,horizontal=a.width>a.height,axis=horizontal?'x':'y';
  const along=horizontal?'x':'y',length=horizontal?'width':'height';
  const cross=horizontal?'y':'x',depth=horizontal?'height':'width';
  const hosts=HOUSE_ARCHITECTURE.wallSegments.filter(w=>w.axis===axis&&
    a[along]<w.rect[along]+w.rect[length]&&a[along]+a[length]>w.rect[along]);
  hosts.sort((u,v)=>Math.abs(a[cross]+a[depth]/2-u.rect[cross]-u.rect[depth]/2)-Math.abs(a[cross]+a[depth]/2-v.rect[cross]-v.rect[depth]/2));
  const host=hosts[0].rect,end=Math.min(a[along]+a[length],host[along]+host[length]);
  a[along]=Math.max(a[along],host[along]);a[length]=end-a[along];
  a[depth]=WALL_THICKNESS*.7;a[cross]=host[cross]+(WALL_THICKNESS-a[depth])/2;
}

// Cut external door openings out of their host wall. Windows remain solid glass.
for (const d of HOUSE_ARCHITECTURE.doors.filter(d=>d.exterior)) {
  const result = [];
  for (const w of HOUSE_ARCHITECTURE.wallSegments) {
    const a=w.rect, b=d.portal;
    if (a.x>=b.x+b.width || a.x+a.width<=b.x || a.y>=b.y+b.height || a.y+a.height<=b.y) { result.push(w); continue; }
    if (a.width>a.height) {
      if (b.x>a.x) result.push({...w,id:w.id+'-left',rect:{...a,width:b.x-a.x}});
      if (b.x+b.width<a.x+a.width) result.push({...w,id:w.id+'-right',rect:{...a,x:b.x+b.width,width:a.x+a.width-b.x-b.width}});
    } else {
      if (b.y>a.y) result.push({...w,id:w.id+'-top',rect:{...a,height:b.y-a.y}});
      if (b.y+b.height<a.y+a.height) result.push({...w,id:w.id+'-bottom',rect:{...a,y:b.y+b.height,height:a.y+a.height-b.y-b.height}});
    }
  }
  HOUSE_ARCHITECTURE.wallSegments=result;
}
const floorMaterialNear = rect => {
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  const distance=f=>Math.hypot(Math.max(f.rect.x-x,0,x-f.rect.x-f.rect.width),Math.max(f.rect.y-y,0,y-f.rect.y-f.rect.height));
  return [...HOUSE_ARCHITECTURE.floorZones].sort((a,b)=>distance(a)-distance(b))[0].material;
};
HOUSE_ARCHITECTURE.floorTransitions = [
  ...[...wallFloorFills,...doorFloorFills].map(f=>({...f,material:floorMaterialNear(f.rect)})),
  // F03's east return keeps the common wall thickness and remains aligned
  // with the reading/living divider. The remainder of the old thick trace is
  // living-room floor, not a projecting second wall.
  {id:'library-f03-east-floor-infill',material:'brick',rect:r(364.635,1154.4,6.365,18.6)},
  {id:'elizabeth-julia-floor-infill',material:'carpet',rect:r(225,566,163,14)},
  {id:'wing-south-floor-infill',material:'carpet',rect:r(218,937,177,3)},
  {id:'kitchen-east-floor',material:'brick',rect:r(944,947,35,197)},
  // Bedroom carpet continues into the cupboard bays and across their open
  // fronts, including when a cupboard is deliberately moved in the editor.
  {id:'elizabeth-cupboard-floor',material:'carpet',rect:r(310,416,78,28)},
  {id:'julia-cupboard-floor',material:'carpet',rect:r(309.3,703,78.7,27)},
  {id:'lucy-cupboard-floor',material:'carpet',rect:r(225,787,77.3,27)},
  ...HOUSE_ARCHITECTURE.passages.map(a=>({id:a.id+'-floor',material:'brick',rect:a.rect})),
  ...HOUSE_ARCHITECTURE.doors.filter(a=>!a.exterior).map(a=>({id:a.id.replace(/-door$/,'-threshold'),material:a.id.includes('bathroom')||a.id.includes('utility')?'slate':a.id==='corridor-reading-door'?'oak':'carpet',rect:a.portal})),
];

const fixture = (id,label,kind,x,y,w,h) => ({id,label,kind,rect:r(x,y,w,h),collides:true});
export const SANITARY_FIXTURES = [
  // The west-wall orientation also keeps the original-layout option clear of the bath.
  { ...fixture('master-ensuite-shower','Master shower','shower',263,310,59,39), rotationDegrees:90 },
  fixture('master-ensuite-toilet','Master toilet','toilet',352,305,33,16),
  fixture('master-ensuite-basin','Master basin','sink',364,334,20,23),
  // MES-2 and MES-4 show the built-in bath spanning the south end of the bay.
  fixture('master-ensuite-bath','Master bath','bath',310,376,78,33),
  fixture('elizabeth-ensuite-toilet','Elizabeth toilet','toilet',228,377,36,24),
  fixture('elizabeth-ensuite-basin','Elizabeth basin','sink',273,377,29,18),
  fixture('elizabeth-ensuite-shower','Elizabeth shower','shower',272,402,30,34),
  fixture('julia-ensuite-shower','Julia shower','shower',269,711,33,33),
  fixture('julia-ensuite-basin','Julia basin','sink',269,753,25,16),
  fixture('julia-ensuite-toilet','Julia toilet','toilet',226,750,34,21),
  fixture('lucy-ensuite-basin','Lucy basin','sink',319,744,22,19),
  fixture('lucy-ensuite-toilet','Lucy toilet','toilet',350,744,36,23),
  fixture('lucy-ensuite-shower','Lucy shower','shower',312,769,31,36),
  // Master confirmed the main bathroom differs from the architectural PDF.
  // Restore the v66 fixture arrangement inside the correctly scaled room.
  {...fixture('bathroom-toilet-bowl','Bathroom toilet','toilet',1000.594,1090.459,25.819,34.612),cistern:'north'},
  fixture('bathroom-sink','Bathroom basin','sink',1026.974,1116.959,13.471,18.388),
  // The cupboard and its shower tray meet the north wall together; keep the
  // existing tray dimensions and the cupboard-inside-shower arrangement.
  fixture('bathroom-shower','Bathroom shower (cupboard inside)','shower',1040.445,1037,28.8,91.94),
];
// A shower tray can be stepped onto. Its fixed screens are separate solids.
for (const f of SANITARY_FIXTURES.filter(f=>f.kind==='shower')) f.collides=false;
export const SHOWER_SCREENS = [
  {id:'elizabeth-shower-screen',rect:r(271,414,1.5,23)},
  {id:'julia-shower-screen',rect:r(269,711,1.5,33)},
  {id:'lucy-shower-screen',rect:r(312,769,31,1.5)},
];
