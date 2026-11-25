// Stable instance IDs F01-F73 and decorations. Supplied centimetre sizes and identical groups
// are resolved by furniture-measurements.js; blank sizes remain unchanged except
// the explicitly requested fitted-run corrections recorded in FURNITURE_AUDIT.md.
// Placements follow the old greybox plus Master's additions and later corrections;
// architectural illustrations are not authority to rearrange the furniture.
// Four architectural cupboard/store bays remain separately flagged provisional fits.
export const FIXED_FURNITURE = [
  {
    "id": "master-west-storage",
    "label": "Master west-wall storage",
    "kind": "storage",
    "rect": {
      "x": 80,
      "y": 209.70000000000002,
      "width": 22.5,
      "height": 75
    },
    "collides": true,
    "planId": "F07",
    "placementNote": "Wall-fit review: west edge against wing-west; dimensions retained."
  },
  {
    "id": "master-cupboard-divider",
    "label": "Master cupboard divider",
    "kind": "cupboard",
    "rect": {
      "x": 181.16666666666669,
      "y": 301.33333333333337,
      "width": 206,
      "height": 34
    },
    "collides": true,
    "planId": "F08"
  },
  {
    "id": "master-cupboard-band",
    "label": "Master linen cupboard",
    "kind": "cupboard",
    "rect": {
      "x": 180,
      "y": 438.33333333333337,
      "width": 70,
      "height": 100
    },
    "collides": false,
    "planId": "F09",
    "areaOnly": true
  },
  {
    "id": "elizabeth-cupboards",
    "label": "Elizabeth cupboards",
    "kind": "cupboard",
    "rect": {
      "x": 323.33333333333337,
      "y": 633.3333333333334,
      "width": 130,
      "height": 35
    },
    "collides": true,
    "planId": "F14"
  },
  {
    "id": "julia-cupboards",
    "label": "Lucy cupboards - west bay (F18)",
    "kind": "cupboard",
    "rect": {
      "x": 181.66666666666669,
      "y": 1251.6666666666667,
      "width": 128.83333333333334,
      "height": 33.333333333333336
    },
    "collides": true,
    "planId": "F18"
  },
  {
    "id": "lucy-cupboards",
    "label": "Julia cupboards - east bay (F21)",
    "kind": "cupboard",
    "rect": {
      "x": 322.16666666666663,
      "y": 1125,
      "width": 131.16666666666666,
      "height": 31.666666666666668
    },
    "collides": true,
    "planId": "F21"
  },
  {
    "id": "library-bookcase",
    "label": "Library-passage shelving",
    "kind": "bookcase",
    "rect": {
      "x": 176.66666666666669,
      "y": 1603.8333333333335,
      "width": 226.05833333333334,
      "height": 31
    },
    "collides": true,
    "planId": "F01",
    "builtIn": true,
    "placementNote": "Built into the adjoining wall; fronts preserve the confirmed 114/142 cm aisles."
  },
  {
    "id": "library-north-shelving",
    "label": "North-wall library shelving",
    "kind": "bookcase",
    "rect": {
      "x": 228.72500000000002,
      "y": 1726.5000000000002,
      "width": 174,
      "height": 31
    },
    "collides": true,
    "planId": "F02",
    "builtIn": true,
    "placementNote": "Built into the adjoining wall; fronts preserve the confirmed 114/142 cm aisles."
  },
  {
    "id": "library-south-shelving",
    "label": "South-wall library shelving",
    "kind": "bookcase",
    "rect": {
      "x": 228.72500000000002,
      "y": 1864.0000000000002,
      "width": 174,
      "height": 31
    },
    "collides": true,
    "planId": "F03",
    "builtIn": true,
    "placementNote": "Built into the adjoining wall; fronts preserve the confirmed 114/142 cm aisles."
  },
  {
    "id": "living-media-sideboard",
    "label": "Living media sideboard",
    "kind": "sideboard",
    "rect": {
      "x": 414.3916666666667,
      "y": 1622.75,
      "width": 31.5,
      "height": 120
    },
    "collides": true,
    "planId": "F31",
    "placementNote": "Library side of the living room, now flush to the divider; existing alignment along the wall and measured size retained."
  },
  {
    "id": "living-stove",
    "label": "Living stove",
    "kind": "stove",
    "ellipse": {
      "x": 806.4166666666667,
      "y": 1851.6666666666667,
      "radiusX": 14.25,
      "radiusY": 16.875
    },
    "collides": true,
    "planId": "F32"
  },
  {
    "id": "living-corner-storage",
    "label": "Living corner storage",
    "kind": "storage",
    "rect": {
      "x": 801.6666666666667,
      "y": 1603,
      "width": 30,
      "height": 63
    },
    "collides": true,
    "planId": "F33",
    "placementNote": "Wall-fit review: east edge against living-dining-divider; dimensions retained."
  },
  {
    "id": "dining-display-cabinet",
    "label": "Dining sideboard",
    "kind": "sideboard",
    "rect": {
      "x": 843.3333333333334,
      "y": 1646.6666666666667,
      "width": 35.25,
      "height": 120
    },
    "collides": true,
    "planId": "F39",
    "placementNote": "Wall-fit review: west edge against living-dining-divider; dimensions retained."
  },
  {
    "id": "dining-cupboard-door",
    "label": "Dining built-in cupboard door",
    "kind": "cupboard-door",
    "rect": {
      "x": 1080.6666666666667,
      "y": 1863,
      "width": 26,
      "height": 4
    },
    "collides": false,
    "planId": "F40",
    "placementNote": "Wall-fit review: east edge against dining-kitchen-divider; dimensions retained."
  },
  {
    "id": "kitchen-island",
    "label": "Kitchen island",
    "kind": "counter",
    "rect": {
      "x": 1118.3333333333335,
      "y": 1617.3333333333335,
      "width": 195,
      "height": 91.5
    },
    "collides": true,
    "planId": "F50",
    "placementNote": "Joined to the west partition, 9 units south of its north end as in the old greybox; supplied 260 × 122 cm size retained."
  },
  {
    "id": "kitchen-sink-run",
    "label": "Kitchen sink and cabinet run",
    "kind": "counter",
    "rect": {
      "x": 1118.3333333333335,
      "y": 1851.5,
      "width": 261.6666666666665,
      "height": 43.5
    },
    "collides": true,
    "planId": "F51",
    "worktopFeature": "sink",
    "placementNote": "Fitted across the south wall from the west partition to the east return, preserving the old greybox connections. Supplied depth 58 cm; unmarked length fitted to the corrected room.",
    "builtIn": true
  },
  {
    "id": "kitchen-east-cupboards",
    "label": "Kitchen east-wall cupboards",
    "kind": "cupboard",
    "rect": {
      "x": 1394.8333333333335,
      "y": 1608.3333333333335,
      "width": 43.5,
      "height": 238.33333333333334
    },
    "collides": true,
    "planId": "F72",
    "builtIn": true,
    "placementNote": "Added at Master's marked kitchen face of the bathroom west wall. Fitted along the wall; provisional 58 cm depth matches F51, not a separately supplied measurement."
  },
  {
    "id": "kitchen-west-hob-run",
    "label": "Kitchen west-wall worktop and hob",
    "kind": "counter",
    "rect": {
      "x": 1118.3333333333335,
      "y": 1708.8333333333335,
      "width": 43.5,
      "height": 142.66666666666652
    },
    "collides": true,
    "planId": "F73",
    "builtIn": true,
    "worktopFeature": "hob",
    "placementNote": "Added at Master's marked west kitchen wall between F50 island and F51 south sink run. Provisional 58 cm depth matches F51; length fits the existing gap. The hob symbol is schematic."
  },
  {
    "id": "boot-lobby-shoe-shelf",
    "label": "Boot lobby shoe shelf",
    "kind": "shelf",
    "rect": {
      "x": 1565.1093750000002,
      "y": 1518.3333333333335,
      "width": 60.75,
      "height": 22.5
    },
    "collides": true,
    "planId": "F57",
    "placementNote": "Wall-fit review: north edge against main-north-right-right-right; dimensions retained."
  },
  {
    "id": "boot-lobby-coat-hooks",
    "label": "Boot lobby coat hooks",
    "kind": "coat-hooks",
    "visible": false,
    "placementNote": "Above the boot-lobby bench. Removed from view for now at Master's request; retain F58 for later photos.",
    "rect": {
      "x": 1455.4895833333335,
      "y": 1580.5244161358812,
      "width": 58,
      "height": 21
    },
    "collides": false,
    "planId": "F58"
  },
  {
    "id": "bathroom-cupboard",
    "label": "Cupboard inside the bathroom shower",
    "kind": "cupboard",
    "rect": {
      "x": 1540.7416666666666,
      "y": 1668.3333333333335,
      "width": 48,
      "height": 67
    },
    "collides": true,
    "planId": "F64",
    "placementNote": "Against the north wall, inside the north end of the shower; the tray follows this placement without resizing."
  },
  {
    "id": "bathroom-towel-rail",
    "label": "Bathroom towel rail",
    "kind": "towel-rail",
    "rect": {
      "x": 1450.0000000000002,
      "y": 1713.265,
      "width": 13,
      "height": 85
    },
    "collides": false,
    "planId": "F65",
    "placementNote": "Wall-fit review: west edge against bathroom-west; dimensions retained."
  },
  {
    "id": "bathroom-south-shelves",
    "label": "Bathroom south shelves",
    "kind": "shelf",
    "rect": {
      "x": 1478.8333333333333,
      "y": 1846.6666666666667,
      "width": 34,
      "height": 14
    },
    "collides": false,
    "planId": "F66",
    "builtIn": true,
    "placementNote": "Built into the south wall, confirmed by Master; same footprint rotated east-west."
  },
  {
    "id": "utility-sink-run",
    "label": "Utility sink run",
    "kind": "counter",
    "rect": {
      "x": 1606.6666666666667,
      "y": 1673.3333333333335,
      "width": 36.00000000000001,
      "height": 127.33333333333326
    },
    "collides": true,
    "planId": "F60",
    "placementNote": "Back against the utility west wall; south end still meets F63 without overlap. Existing dimensions retained.",
    "worktopFeature": "sink"
  },
  {
    "id": "utility-rack-west",
    "label": "Permanent laundry rack west",
    "kind": "drying-rack",
    "rect": {
      "x": 1655,
      "y": 1678.5,
      "width": 40,
      "height": 113
    },
    "collides": false,
    "planId": "F61"
  },
  {
    "id": "utility-rack-east",
    "label": "Permanent laundry rack east",
    "kind": "drying-rack",
    "rect": {
      "x": 1720,
      "y": 1674,
      "width": 40,
      "height": 122
    },
    "collides": false,
    "planId": "F62"
  },
  {
    "id": "utility-cupboard",
    "label": "Utility cupboard",
    "kind": "cupboard",
    "rect": {
      "x": 1637,
      "y": 1800.6666666666667,
      "width": 153,
      "height": 46
    },
    "collides": true,
    "planId": "F63",
    "placementNote": "East-west along the south wall, as confirmed for browser comment 1."
  },
  {
    "id": "dining-extra-display-cabinet",
    "planId": "F70",
    "label": "Dining display cabinet",
    "kind": "storage",
    "rect": {
      "x": 843.3333333333334,
      "y": 1776.6666666666667,
      "width": 28.5,
      "height": 60
    },
    "collides": true,
    "placementNote": "Wall-fit review: west edge against living-dining-divider; dimensions retained."
  }
];
export const MOVABLE_FURNITURE = [
  {
    "id": "master-bed",
    "label": "Master bed",
    "kind": "bed",
    "rect": {
      "x": 209.16666666666669,
      "y": 151.33333333333337,
      "width": 150,
      "height": 150
    },
    "collides": true,
    "planId": "F10",
    "placementNote": "Wall-fit review: south edge against master-cupboard-divider; dimensions retained."
  },
  {
    "id": "master-bedside-west",
    "label": "Master west bedside table",
    "kind": "table",
    "rect": {
      "x": 179.16666666666669,
      "y": 254.0809523809524,
      "width": 24,
      "height": 36
    },
    "collides": true,
    "planId": "F11"
  },
  {
    "id": "master-bedside-east",
    "label": "Master east bedside table",
    "kind": "table",
    "rect": {
      "x": 365.1666666666667,
      "y": 254.0809523809524,
      "width": 24,
      "height": 36
    },
    "collides": true,
    "planId": "F12"
  },
  {
    "id": "master-changing-chest",
    "label": "Master changing-area chest",
    "kind": "chest",
    "rect": {
      "x": 425.58333333333337,
      "y": 369.08333333333337,
      "width": 27.75,
      "height": 56.25
    },
    "collides": true,
    "planId": "F13",
    "placementNote": "Wall-fit review: east edge against wing-east; dimensions retained."
  },
  {
    "id": "elizabeth-bunk",
    "label": "Elizabeth bunk bed",
    "kind": "bed",
    "rect": {
      "x": 272.26785714285717,
      "y": 817.9166666666667,
      "width": 154.5,
      "height": 71.25
    },
    "collides": true,
    "planId": "F15",
    "placementNote": "Wall-fit review: south edge against elizabeth-julia-wall; dimensions retained."
  },
  {
    "id": "elizabeth-storage",
    "label": "Elizabeth storage chest",
    "kind": "chest",
    "rect": {
      "x": 186.66666666666669,
      "y": 868.1666666666667,
      "width": 60,
      "height": 21
    },
    "collides": true,
    "planId": "F16",
    "placementNote": "Wall-fit review: south edge against elizabeth-julia-wall; dimensions retained."
  },
  {
    "id": "elizabeth-shelf",
    "label": "Elizabeth east shelving",
    "kind": "shelf",
    "rect": {
      "x": 432.33333333333337,
      "y": 859.1666666666667,
      "width": 21,
      "height": 30
    },
    "collides": true,
    "planId": "F17",
    "placementNote": "Wall-fit review: east edge against wing-east; dimensions retained."
  },
  {
    "id": "julia-bunk",
    "label": "Julia bunk bed",
    "kind": "bed",
    "rect": {
      "x": 272.26785714285717,
      "y": 900.8333333333334,
      "width": 154.5,
      "height": 71.25
    },
    "collides": true,
    "planId": "F19",
    "identicalTo": "F15",
    "placementNote": "Wall-fit review: north edge against elizabeth-julia-wall; dimensions retained."
  },
  {
    "id": "julia-shelf",
    "label": "Julia east shelving",
    "kind": "shelf",
    "rect": {
      "x": 432.33333333333337,
      "y": 900.8333333333334,
      "width": 21,
      "height": 30
    },
    "collides": true,
    "planId": "F20",
    "identicalTo": "F17",
    "placementNote": "Wall-fit review: east edge against wing-east; dimensions retained."
  },
  {
    "id": "lucy-daybed",
    "label": "Lucy raised daybed",
    "kind": "bed",
    "rect": {
      "x": 279.08333333333337,
      "y": 1435.4166666666667,
      "width": 144.75,
      "height": 71.25
    },
    "collides": true,
    "planId": "F22",
    "placementNote": "Wall-fit review: south edge against wing-south; dimensions retained."
  },
  {
    "id": "lucy-desk",
    "label": "Lucy dresser",
    "kind": "chest",
    "rect": {
      "x": 198.05952380952382,
      "y": 1478.9166666666667,
      "width": 72,
      "height": 27.75
    },
    "collides": true,
    "planId": "F23",
    "placementNote": "Wall-fit review: south edge against wing-south; dimensions retained."
  },
  {
    "id": "lucy-shelf",
    "label": "Lucy south-east shelving",
    "kind": "shelf",
    "rect": {
      "x": 432.33333333333337,
      "y": 1476.6666666666667,
      "width": 21,
      "height": 30
    },
    "collides": true,
    "planId": "F24",
    "identicalTo": "F17",
    "placementNote": "Wall-fit review: east edge against wing-east; dimensions retained."
  },
  {
    "id": "reading-keyboard",
    "label": "Reading-room keyboard",
    "kind": "keyboard",
    "rect": {
      "x": 80,
      "y": 1640.8333333333335,
      "width": 17.25,
      "height": 99.75
    },
    "collides": true,
    "planId": "F04",
    "placementNote": "Wall-fit review: west edge against reading-west; dimensions retained."
  },
  {
    "id": "reading-stool",
    "label": "Reading-room piano stool",
    "kind": "stool",
    "circle": {
      "x": 123,
      "y": 1690.7083333333335,
      "radius": 10.5
    },
    "collides": true,
    "planId": "F05"
  },
  {
    "id": "reading-chair",
    "label": "Red reading chair",
    "kind": "chair",
    "rect": {
      "x": 96.875,
      "y": 1797.8750000000002,
      "width": 56.25,
      "height": 56.25
    },
    "rotationDegrees": 45,
    "collides": true,
    "planId": "F06"
  },
  {
    "id": "living-rug",
    "label": "Living rug",
    "kind": "rug",
    "rect": {
      "x": 528.9105504587155,
      "y": 1643.614864864865,
      "width": 217.5,
      "height": 148.5
    },
    "collides": false,
    "planId": "F25",
    "placementNote": "290 cm east-west by 198 cm north-south, corrected from the browser annotation."
  },
  {
    "id": "living-grey-sofa",
    "label": "Grey sofa",
    "kind": "sofa",
    "rect": {
      "x": 546.4169215086646,
      "y": 1603.8333333333335,
      "width": 180,
      "height": 67.5
    },
    "collides": true,
    "planId": "F26",
    "placementNote": "Back edge follows the 114 cm north circulation line shared with the library passage."
  },
  {
    "id": "living-red-recliner",
    "label": "Red recliner",
    "kind": "chair",
    "rect": {
      "x": 718.2855504587155,
      "y": 1689.739864864865,
      "width": 56.25,
      "height": 56.25
    },
    "collides": true,
    "planId": "F27",
    "identicalTo": "F06",
    "placementNote": "Centred on the midpoint of the rug east edge, as marked by Master."
  },
  {
    "id": "living-green-loveseat",
    "label": "Green loveseat",
    "kind": "sofa",
    "rect": {
      "x": 680.3650611620795,
      "y": 1824.1441441441443,
      "width": 78.75,
      "height": 45
    },
    "collides": true,
    "planId": "F28"
  },
  {
    "id": "living-black-recliner",
    "label": "Black recliner",
    "kind": "chair",
    "rect": {
      "x": 604.4232925586136,
      "y": 1827.5461711711714,
      "width": 61.5,
      "height": 41.25
    },
    "collides": true,
    "planId": "F29"
  },
  {
    "id": "living-ottoman",
    "label": "Black ottoman",
    "kind": "ottoman",
    "ellipse": {
      "x": 635.1732925586136,
      "y": 1749.4234234234236,
      "radiusX": 20.25,
      "radiusY": 15
    },
    "collides": true,
    "planId": "F30"
  },
  {
    "id": "living-floral-chair-a",
    "label": "Floral armchair A",
    "kind": "chair",
    "rect": {
      "x": 550.9854740061162,
      "y": 1827.9481981981985,
      "width": 46.5,
      "height": 43.5
    },
    "collides": true,
    "planId": "F34"
  },
  {
    "id": "living-floral-chair-b",
    "label": "Floral armchair B",
    "kind": "chair",
    "rect": {
      "x": 496.99668705402655,
      "y": 1833.5731981981985,
      "width": 52.5,
      "height": 32.25
    },
    "collides": true,
    "planId": "F35"
  },
  {
    "id": "living-nesting-table-large",
    "label": "Nesting table large",
    "kind": "tables",
    "ellipse": {
      "x": 498.37410805300715,
      "y": 1782.0000000000002,
      "radiusX": 14.25,
      "radiusY": 14.25
    },
    "collides": false,
    "planId": "F36"
  },
  {
    "id": "living-nesting-table-small",
    "label": "Nesting table small",
    "kind": "tables",
    "collides": false,
    "planId": "F37",
    "outline": "triangle",
    "rect": {
      "x": 500.78491335372064,
      "y": 1777.9842342342345,
      "width": 30,
      "height": 34.5
    }
  },
  {
    "id": "broichan-bed",
    "label": "Broichan's Bed",
    "kind": "dog-bed",
    "rect": {
      "x": 821.6666666666667,
      "y": 1839.8333333333335,
      "width": 40,
      "height": 47
    },
    "collides": false,
    "namedLocation": true,
    "planId": "F38"
  },
  {
    "id": "living-christmas-tree",
    "label": "Christmas tree",
    "kind": "christmas-tree",
    "circle": { "x": 517, "y": 1872, "radius": 21 },
    "collides": false
  },
  {
    "id": "dining-chair-west-north",
    "label": "Dining chair west north",
    "kind": "chair",
    "collides": false,
    "planId": "F42",
    "rect": {
      "x": 897.5324074074074,
      "y": 1651.0000000000002,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-west-middle",
    "label": "Dining chair west middle",
    "kind": "chair",
    "collides": false,
    "planId": "F43",
    "identicalTo": "F42",
    "rect": {
      "x": 897.5324074074074,
      "y": 1715.1351351351352,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-west-south",
    "label": "Dining chair west south",
    "kind": "chair",
    "collides": false,
    "planId": "F44",
    "identicalTo": "F42",
    "rect": {
      "x": 897.5324074074074,
      "y": 1779.2702702702704,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-east-north",
    "label": "Dining chair east north",
    "kind": "chair",
    "collides": false,
    "planId": "F45",
    "identicalTo": "F42",
    "rect": {
      "x": 1021.7824074074074,
      "y": 1651.0000000000002,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-east-middle",
    "label": "Dining chair east middle",
    "kind": "chair",
    "collides": false,
    "planId": "F46",
    "identicalTo": "F42",
    "rect": {
      "x": 1021.7824074074074,
      "y": 1715.1351351351352,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-east-south",
    "label": "Dining chair east south",
    "kind": "chair",
    "collides": false,
    "planId": "F47",
    "identicalTo": "F42",
    "rect": {
      "x": 1021.7824074074074,
      "y": 1779.2702702702704,
      "width": 34.5,
      "height": 36
    }
  },
  {
    "id": "dining-chair-north",
    "label": "Dining chair north",
    "kind": "chair",
    "collides": false,
    "planId": "F48",
    "identicalTo": "F42",
    "rect": {
      "x": 958.9074074074074,
      "y": 1600.8490990990992,
      "width": 36,
      "height": 34.5
    }
  },
  {
    "id": "dining-chair-south",
    "label": "Dining chair south",
    "kind": "chair",
    "collides": false,
    "planId": "F49",
    "identicalTo": "F42",
    "rect": {
      "x": 958.9074074074074,
      "y": 1830.9211711711714,
      "width": 36,
      "height": 34.5
    }
  },
  {
    "id": "dining-table",
    "label": "Dining table",
    "kind": "table",
    "rect": {
      "x": 936.0324074074074,
      "y": 1646.8851351351352,
      "width": 81.75,
      "height": 172.5
    },
    "collides": true,
    "planId": "F41"
  },
  {
    "id": "kitchen-stool-north-west",
    "label": "Kitchen stool north-west",
    "kind": "stool",
    "ellipse": {
      "x": 1142.3333333333335,
      "y": 1599.3333333333335,
      "radiusX": 10,
      "radiusY": 10.88235294117647
    },
    "collides": true,
    "planId": "F52"
  },
  {
    "id": "kitchen-stool-north-middle",
    "label": "Kitchen stool north-middle",
    "kind": "stool",
    "ellipse": {
      "x": 1215.8333333333335,
      "y": 1599.3333333333335,
      "radiusX": 10,
      "radiusY": 10.88235294117647
    },
    "collides": true,
    "planId": "F53"
  },
  {
    "id": "kitchen-stool-north-east",
    "label": "Kitchen stool north-east",
    "kind": "stool",
    "ellipse": {
      "x": 1289.3333333333335,
      "y": 1599.3333333333335,
      "radiusX": 10,
      "radiusY": 10.88235294117647
    },
    "collides": true,
    "planId": "F54"
  },
  {
    "id": "kitchen-stool-east-north",
    "label": "Kitchen stool east north",
    "kind": "stool",
    "ellipse": {
      "x": 1335.3333333333335,
      "y": 1642.3333333333335,
      "radiusX": 10,
      "radiusY": 10.88235294117647
    },
    "collides": true,
    "planId": "F55"
  },
  {
    "id": "kitchen-stool-east-south",
    "label": "Kitchen stool east south",
    "kind": "stool",
    "ellipse": {
      "x": 1335.3333333333335,
      "y": 1683.8333333333335,
      "radiusX": 10,
      "radiusY": 10.88235294117647
    },
    "collides": true,
    "planId": "F56"
  },
  {
    "id": "boot-lobby-bench",
    "label": "Boot lobby bench",
    "kind": "bench",
    "rect": {
      "x": 1544.6614583333335,
      "y": 1633.4166666666667,
      "width": 150,
      "height": 23.25
    },
    "collides": true,
    "planId": "F59",
    "placementNote": "Wall-fit review: south edge against service-north-west; dimensions retained."
  },
  {
    "id": "back-corridor-chest-a",
    "planId": "F67",
    "label": "Corridor chest north",
    "kind": "chest",
    "rect": {
      "x": 80,
      "y": 722.7083333333334,
      "width": 27.75,
      "height": 56.25
    },
    "collides": true,
    "placementNote": "Between corridor windows 2 and 3, counting north to south. Back flush to the corridor west wall.",
    "identicalTo": "F13"
  },
  {
    "id": "back-corridor-chest-b",
    "planId": "F68",
    "label": "Corridor chest south",
    "kind": "chest",
    "rect": {
      "x": 80,
      "y": 1086.0416666666667,
      "width": 27.75,
      "height": 56.25
    },
    "collides": true,
    "placementNote": "Between corridor windows 4 and 5, counting north to south. Back flush to the corridor west wall.",
    "identicalTo": "F13"
  },
  {
    "id": "lucy-pull-out-desk",
    "planId": "F69",
    "label": "Lucy pull-out desk (extended)",
    "kind": "desk",
    "rect": {
      "x": 371.83333333333337,
      "y": 1390.4166666666667,
      "width": 48,
      "height": 45
    },
    "collides": true,
    "placementNote": "Extended from the north side of the raised bed, as drawn and confirmed."
  },
  {
    "id": "boot-lobby-milk-churn",
    "planId": "F71",
    "label": "Milk churn",
    "kind": "milk-churn",
    "circle": {
      "x": 1652.6093750000002,
      "y": 1531.0833333333335,
      "radius": 12.75
    },
    "neckDiameterCm": 22,
    "collides": true,
    "placementNote": "Wall-fit review: north edge against main-north-right-right-right; dimensions retained."
  }
];
