import { HOUSE_ARCHITECTURE, SANITARY_FIXTURES, SHOWER_SCREENS, planRect, planPoint } from './house-plan.js?v=129-kitchen-return';
import { FIXED_FURNITURE, MOVABLE_FURNITURE } from './furniture-layout.js?v=6-kitchen-return';
import { bedroomDeskFurniture, bedroomDeskZones } from './bedroom-desks.js?v=2-character-fart';
import { withMeasuredFurnitureSize } from './furniture-measurements.js?v=1-character-fart';

// Architecture supplies room/fitting dimensions; furniture placements retain the
// old greybox relationships plus Master's additions and later corrections.
// Both share one coordinate system.
// SVG/PDF outputs are generated from this data offline; the game never parses a drawing.
const bookcase = FIXED_FURNITURE.find(e=>e.id==='library-bookcase').rect;
const lowerStairShelf = FIXED_FURNITURE.find(e=>e.id==='library-north-shelving').rect;
const stairs = {id:'stairs',label:'Stair flight and enclosure',kind:'stairs',rect:{x:planPoint(222,0).x,y:bookcase.y+bookcase.height,width:planRect(0,0,135.635,0).width,height:lowerStairShelf.y-bookcase.y-bookcase.height},flightDepthCm:90,collides:true};
const architecture = {...HOUSE_ARCHITECTURE};
const fixtures = [...FIXED_FURNITURE.map(withMeasuredFurnitureSize),...SANITARY_FIXTURES,...SHOWER_SCREENS.map(w=>({...w,label:"Shower screen / door",kind:"shower-screen",collides:false})),stairs];
const furniture = bedroomDeskFurniture(MOVABLE_FURNITURE.map(withMeasuredFurnitureSize));
const sofa=furniture.find(e=>e.id==='living-grey-sofa').rect;
const lucyBed=furniture.find(e=>e.id==='lucy-daybed').rect;
const lucyDesk=furniture.find(e=>e.id==='lucy-pull-out-desk').rect;
const towelRail=fixtures.find(e=>e.id==='bathroom-towel-rail').rect;
const towelApproach={x:towelRail.x+towelRail.width+21,y:towelRail.y+14};
const kitchenIsland=fixtures.find(e=>e.id==='kitchen-island').rect;
const mugApproach={x:kitchenIsland.x+kitchenIsland.width/2,y:kitchenIsland.y-48};
const shoeShelf=fixtures.find(e=>e.id==='boot-lobby-shoe-shelf').rect;
const shoeApproach={x:shoeShelf.x+shoeShelf.width/2,y:shoeShelf.y+shoeShelf.height+35};
const bedStart=planPoint(582,1120);
const sofaEntry={x:sofa.x+sofa.width/2,y:sofa.y+sofa.height+14};
const lucyEntryWidth=lucyDesk.x-lucyBed.x-24;
const lucyEntry={x:lucyBed.x+12+lucyEntryWidth/2,y:lucyBed.y-4};
const elizabethDoor=architecture.doors.find(e=>e.id==='elizabeth-bedroom-door').portal;
const elizabethDoorY=elizabethDoor.y+elizabethDoor.height/2;
const internalOpenings=[...architecture.doors.filter(d=>!d.exterior&&!d.closed).map(d=>({id:d.id,rect:d.portal})),...architecture.passages];
const bridges=internalOpenings.map(d=>({id:d.id+'-bridge',rect:{x:d.rect.x-30,y:d.rect.y-30,width:d.rect.width+60,height:d.rect.height+60}}));

export const LEGO_TUB = Object.freeze({
  id: 'girls-lego-tub', label: 'Lego tub', shortLabel: 'LEGO', position: planPoint(246, 1075), radius: 31,
});

export const LEVEL_DATA = {
 id:'house-greybox-01',name:'Kisses — House Greybox',
 sourceReference:'floor_plan.pdf — L(2-)003 revision G; master bath and shower, girls doors, main bathroom and kitchen exceptions confirmed by Master; complete furniture worksheet F01-F71; F72 kitchen cupboards and F73 hob worktop from later browser corrections',
 sourceSha256:'503d867967d34f01472149e116b7f9f49f84a234e1c74608fc5558bd48e920c3',
 world:{width:1920,height:2010},
 layers:{
  architecture, fixedFixtures:fixtures, furniture, legoTub:LEGO_TUB,
  collisionGeometry:{playerRadius:12,
   walkableRegions:[planRect(164,84,224,853),planRect(164,947,780,226),planRect(164,947,1026,197)],
   doorwayBridges:bridges,
   structuralSolids:architecture.wallSegments.map(w=>({...w.rect})),
   closedFixtureIds:fixtures.filter(f=>f.collides).map(f=>f.id),
   furnitureSolidIds:furniture.filter(f=>f.collides).map(f=>f.id),
  },
  ...{
  "concealmentZones": [
    {
      "id": "living-grey-sofa-under",
      "label": "Under the grey living-room sofa",
      "furnitureId": "living-grey-sofa",
      "itemIds": [
        "loose-shoe"
      ],
      "traversalRect": {x:sofaEntry.x-35,y:sofa.y-36,width:70,height:sofa.height+73},
      "entryPoint": sofaEntry,
      "entryNormal": {
        "x": 0,
        "y": 1
      },
      "entryRadius": 28,
      "sniffRadius": 110
    },
    {
      "id": "lucy-daybed-under",
      "label": "Under Lucy's bed",
      "furnitureId": "lucy-daybed",
      "itemIds": [],
      "traversalRect": {x:lucyBed.x+12,y:lucyBed.y-14,width:lucyBed.width-24,height:lucyBed.height+6},
      "entryRegion": {x:lucyBed.x+12,y:lucyBed.y-37,width:lucyEntryWidth,height:25},
      "entryPoint": lucyEntry,
      "entryNormal": {
        "x": 0,
        "y": -1
      },
      "entryRadius": 30,
      "allowsHiding": true,
      "hidesFromWatchers": true
    },
    ...bedroomDeskZones(furniture)
  ],
  "storageDestinations": [
    {
      "id": "boot-lobby-shoe-shelf-storage",
      "label": "Boot Lobby Shoe Shelf",
      "shortLabel": "SHOES",
      "position": shoeApproach,
      "radius": 25,
      "accepts": [
        "shoe"
      ],
      "fixedFixtureId": "boot-lobby-shoe-shelf"
    },
    {
      "id": "library-bookcase-storage",
      "label": "Library Passage Shelving",
      "shortLabel": "BOOKS",
      "position": {
        "x": 243.72500000000002,
        "y": 1576.8333333333335
      },
      "radius": 25,
      "accepts": [
        "book"
      ],
      "fixedFixtureId": "library-bookcase"
    },
    {
      "id": "bathroom-towel-rail-storage",
      "label": "Bathroom Towel Rail",
      "shortLabel": "TOWELS",
      "position": towelApproach,
      "radius": 25,
      "accepts": [
        "towel"
      ],
      "fixedFixtureId": "bathroom-towel-rail"
    },
    {
      "id": "kitchen-island-storage",
      "label": "Kitchen Island",
      "shortLabel": "MUGS",
      "position": mugApproach,
      "radius": 25,
      "accepts": [
        "mug"
      ],
      "fixedFixtureId": "kitchen-island"
    }
  ],
  "looseObjects": [
    {
      "id": "loose-shoe",
      "inspectionOnly": true,
      "label": "Loose shoe",
      "type": "shoe",
      "position": {x:sofa.x+sofa.width/2,y:sofa.y+sofa.height/2},
      "radius": 11,
      "color": "#dba64a",
      "correctStorageId": "boot-lobby-shoe-shelf-storage",
      "initialState": "hidden",
      "concealmentZoneId": "living-grey-sofa-under",
      "required": true
    },
    {
      "id": "loose-paperback",
      "label": "Paperback",
      "type": "book",
      "position": {
        "x": 238.33333333333334,
        "y": 1378.3333333333335
      },
      "radius": 11,
      "color": "#60b7d7",
      "correctStorageId": "library-bookcase-storage",
      "required": true
    },
    {
      "id": "loose-hand-towel",
      "inspectionOnly": true,
      "label": "Hand towel",
      "type": "towel",
      "position": {
        "x": 251.66666666666669,
        "y": 756.6666666666667
      },
      "radius": 11,
      "color": "#e58ea8",
      "correctStorageId": "bathroom-towel-rail-storage",
      "required": true
    },
    {
      "id": "loose-mug",
      "label": "Mug",
      "type": "mug",
      "position": {
        "x": 315,
        "y": 400
      },
      "radius": 11,
      "color": "#e7df78",
      "correctStorageId": "kitchen-island-storage",
      "required": true
    }
  ],
  "restrictedRegions": [
    {
      "id": "bedroom-wing",
      "label": "Restricted bedroom wing",
      "shape": {
        "type": "rect",
        "x": 80,
        "y": 80,
        "width": 373.33333333333337,
        "height": 1421.6666666666667
      },
      "permittedBoundary": {
        "id": "bedroom-corridor-exit",
        "label": "Bedroom corridor doorway",
        "doorId": "corridor-reading-door",
        "portal": architecture.doors.find(d=>d.id==='corridor-reading-door').portal,
        "safeReturnPoint": {
          "x": 125,
          "y": 1548.3333333333335
        }
      },
      "forcedReturn": {
        "route": [
          {
            "x": 125,
            "y": 1548.3333333333335
          }
        ],
        "safeReturnPoint": {
          "x": 125,
          "y": 1548.3333333333335
        },
        "runSpeed": 355,
        "navigation": {
          "bounds": {
            "x": 40,
            "y": 40,
            "width": 458.33333333333337,
            "height": 1560
          },
          "cellSize": 10
        }
      }
    }
  ],
  "detectionGeometry": {
    "occluderSources": [
      "structuralSolids",
      "closedFixtureIds",
      "furnitureSolidIds"
    ],
    "watchers": [
      {
        "id": "lorna-bedroom-patrol",
        "label": "Mistress",
        "futureActorId": "lorna",
        "regionId": "bedroom-wing",
        "patrol": {
          "waypoints": [
            {x:251.66666666666669,y:elizabethDoorY},
            {x:251.66666666666669,y:820},
            {x:251.66666666666669,y:elizabethDoorY},
            {x:140,y:elizabethDoorY},
            {x:140,y:473.33333333333337},
            {x:140,y:1441.6666666666667},
            {x:140,y:elizabethDoorY},
            {x:251.66666666666669,y:elizabethDoorY}
          ],
          "speed": 90
        },
        "sight": {
          "range": 1050,
          "fieldOfViewRadians": 1.9
        },
        "note": "Greybox patrol and sight hook for a future Mistress actor, not finished character AI."
      }
    ]
  },
  "interactionPoints": [
    {
      "id": "broichan-bed-start",
      "label": "Broichan's Bed",
      "position": bedStart,
      "radius": 22,
      "type": "named-start",
      "note": "Clear approach immediately north-west of the bed."
    },
    {
      "id": "living-grey-sofa-crawl-entry",
      "label": "Crawl beneath grey sofa",
      "position": sofaEntry,
      "radius": 28,
      "type": "crawl-entry",
      "concealmentZoneId": "living-grey-sofa-under"
    },
    {
      "id": "boot-lobby-shoe-shelf-interaction",
      "label": "Store shoe",
      "position": shoeApproach,
      "radius": 25,
      "type": "storage"
    },
    {
      "id": "library-bookcase-interaction",
      "label": "Store paperback",
      "position": {
        "x": 243.72500000000002,
        "y": 1576.8333333333335
      },
      "radius": 25,
      "type": "storage"
    },
    {
      "id": "bathroom-towel-rail-interaction",
      "label": "Store hand towel",
      "position": towelApproach,
      "radius": 25,
      "type": "storage"
    },
    {
      "id": "kitchen-island-interaction",
      "label": "Store mug",
      "position": mugApproach,
      "radius": 25,
      "type": "storage"
    }
  ]
}
 },
 startingLocation:{id:'broichan-bed-start',label:"Broichan's Bed",furnitureId:'broichan-bed',spawn:bedStart},
 qaSpawns:{service:planPoint(1140,1080),living:planPoint(505,1060),bedrooms:planPoint(260,590),'master-bathroom':planPoint(330,335),'bedroom-bathrooms':planPoint(200,755),library:planPoint(191,1100),kitchen:planPoint(925,981),impact:bedStart,restricted:planPoint(200,880),hide:{x:lucyEntry.x,y:lucyBed.y-12}},
 extensionPoints:{"inventory":{"maximumCarriedItems":1,"visibleCarryAnchor":"mouth"},"progression":{"experienceEnabled":false},"specialMoves":{"enabled":false}}
};
