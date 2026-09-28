// Accepted editor export, updated 28 September 2026 with the saved dining and household placements.
// Keep layouts/accepted-furniture.json as the exact portable handoff.
import { LEVEL_DATA } from './level-data.js?v=109-library-walls';
import { parsePlacementDocument, applyFurniturePlacements } from './furniture-placements.js?v=113-cat-preferences';

export const DEFAULT_PLACEMENT_DOCUMENT = {
  "format": "kisses-furniture-placements",
  "version": 3,
  "baseline": "c01de628c83964ad9a981193c2f952053a3be95e",
  "units": "world",
  "placements": {
    "bathroom-cupboard": {
      "x": 1547,
      "y": 1669.5150902157739
    },
    "bathroom-shower": {
      "x": 1547,
      "y": 1668.3333333333333,
      "width": 48,
      "height": 80.56395565372763
    },
    "bathroom-sink": {
      "x": 1572.5483333333334,
      "y": 1796.8980754083855
    },
    "bathroom-toilet-bowl": {
      "x": 1450,
      "y": 1788.9800000000002,
      "rotationDegrees": 180
    },
    "broichan-bed": {
      "x": 836.0742540476485,
      "y": 1841.4464770357047
    },
    "dining-chair-east-middle": {
      "x": 1001.2958265250545,
      "y": 1717.1820560910176
    },
    "dining-chair-east-north": {
      "x": 1000.9976188044662,
      "y": 1656.1477022058825
    },
    "dining-chair-east-south": {
      "x": 1000.2767088779956,
      "y": 1775.4167316673293
    },
    "dining-chair-north": {
      "x": 958.829236451525,
      "y": 1630.4701009373346
    },
    "dining-chair-south": {
      "x": 958.829236451525,
      "y": 1802.4698384505832
    },
    "dining-chair-west-middle": {
      "x": 915.9489055691721,
      "y": 1714.9440505763116
    },
    "dining-chair-west-north": {
      "x": 920.0051096132897,
      "y": 1653.8981158088238
    },
    "dining-chair-west-south": {
      "x": 918.0624165985838,
      "y": 1777.159654461447
    },
    "dining-display-cabinet": {
      "x": 843.3333333333334,
      "y": 1625.7057545947862
    },
    "dining-extra-display-cabinet": {
      "x": 845.1392193937719,
      "y": 1756.4303385079252
    },
    "elizabeth-ensuite-basin": {
      "x": 182.72937593005955,
      "y": 560.6330218119143,
      "width": 27.87458147321429,
      "height": 30,
      "rotationDegrees": 180
    },
    "elizabeth-ensuite-toilet": {
      "x": 253.33333333333337,
      "y": 556.2347555655494,
      "rotationDegrees": 180
    },
    "julia-ensuite-basin": {
      "x": 181.66666666666669,
      "y": 1206.0895115062247,
      "rotationDegrees": 180
    },
    "julia-ensuite-toilet": {
      "x": 253.83333333333334,
      "y": 1202.5161782012897,
      "rotationDegrees": 180
    },
    "library-bookcase": {
      "x": 176.6332463137361,
      "y": 1603.1354370405577,
      "width": 226.09175368626387,
      "height": 31
    },
    "living-black-recliner": {
      "x": 614.9316311683023,
      "y": 1838.0781520221553
    },
    "living-corner-storage": {
      "x": 799.1919339171768,
      "y": 1609.0530625359145
    },
    "living-floral-chair-a": {
      "x": 542.993705032902,
      "y": 1837.6982447011746
    },
    "living-floral-chair-b": {
      "x": 471.57013850491944,
      "y": 1798.7146835032581,
      "rotationDegrees": 55
    },
    "living-green-loveseat": {
      "x": 703.2385618266537,
      "y": 1830.3685004260672,
      "rotationDegrees": 333
    },
    "living-nesting-table-large": {
      "x": 548.1801906422928,
      "y": 1724.506975446429
    },
    "living-nesting-table-small": {
      "x": 557.6992083686016,
      "y": 1754.2187719946512,
      "rotationDegrees": 32
    },
    "living-ottoman": {
      "x": 651.9763292029589,
      "y": 1791.6905597701498
    },
    "living-red-recliner": {
      "x": 763.0995385539536,
      "y": 1687.926365050877
    },
    "living-stove": {
      "x": 810.8792155513713,
      "y": 1791.0357823966783
    },
    "lucy-desk": {
      "x": 183.01697358630955,
      "y": 1478.9166666666667
    },
    "lucy-ensuite-basin": {
      "x": 416.6666666666667,
      "y": 1176.4384317473139
    },
    "lucy-ensuite-toilet": {
      "x": 322.16666666666663,
      "y": 1168.333333333333,
      "rotationDegrees": 180
    },
    "master-bedside-east": {
      "x": 359.8970639055875,
      "y": 263.6933910309642
    },
    "master-bedside-west": {
      "x": 184.73992000701574,
      "y": 264.5948536881716
    },
    "master-ensuite-shower": {
      "x": 245.01349448355305,
      "y": 456.6801611502198,
      "width": 98.30634436622718,
      "height": 65,
      "rotationDegrees": 90
    },
    "reading-chair": {
      "x": 91.29756177629984,
      "y": 1829.2773520509595
    },
    "utility-cupboard": {
      "x": 1613.824462224372,
      "y": 1800.8896155630173
    }
  },
  "catFurnitureIds": [
    "living-rug",
    "living-grey-sofa",
    "living-red-recliner",
    "living-green-loveseat",
    "living-black-recliner",
    "living-ottoman",
    "living-stove",
    "living-corner-storage",
    "living-floral-chair-a",
    "living-floral-chair-b",
    "living-nesting-table-large",
    "living-nesting-table-small",
    "broichan-bed",
    "reading-chair",
    "dining-chair-west-north",
    "dining-chair-west-middle",
    "dining-chair-west-south",
    "dining-chair-east-north",
    "dining-chair-east-middle",
    "dining-chair-east-south",
    "dining-chair-north",
    "dining-chair-south",
    "kitchen-stool-north-west",
    "kitchen-stool-north-middle",
    "kitchen-stool-north-east",
    "kitchen-stool-east-north",
    "kitchen-stool-east-south",
    "master-bed",
    "elizabeth-bunk",
    "julia-bunk",
    "lucy-daybed"
  ]
};
export const DEFAULT_PLACEMENTS = parsePlacementDocument(LEVEL_DATA, DEFAULT_PLACEMENT_DOCUMENT);
export const DEFAULT_LEVEL_DATA = applyFurniturePlacements(LEVEL_DATA, DEFAULT_PLACEMENTS);
