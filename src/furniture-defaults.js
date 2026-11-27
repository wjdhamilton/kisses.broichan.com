// Accepted browser export supplied 27 November 2026, with F52 moved clear of the kitchen return.
// Keep layouts/accepted-furniture.json as the exact portable handoff.
import { LEVEL_DATA } from './level-data.js?v=133-kitchen-return';
import { parsePlacementDocument, applyFurniturePlacements } from './furniture-placements.js?v=118-christmas-tree';

export const DEFAULT_PLACEMENT_DOCUMENT = {
  "format": "kisses-furniture-placements",
  "version": 4,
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
      "x": 998.6582805691721,
      "y": 1717.5642252086645
    },
    "dining-chair-east-north": {
      "x": 1000.2622327750545,
      "y": 1656.6659466911767
    },
    "dining-chair-east-south": {
      "x": 999.0578210103486,
      "y": 1776.780380564388
    },
    "dining-chair-north": {
      "x": 957.1500085103486,
      "y": 1631.0433546138051
    },
    "dining-chair-south": {
      "x": 959.5935746868191,
      "y": 1800.929581097642
    },
    "dining-chair-west-middle": {
      "x": 917.4717915985839,
      "y": 1715.317534032194
    },
    "dining-chair-west-north": {
      "x": 917.9321316721133,
      "y": 1654.4945312500001
    },
    "dining-chair-west-south": {
      "x": 918.039254833878,
      "y": 1776.913560711447
    },
    "dining-display-cabinet": {
      "x": 843.4747023809524,
      "y": 1621.1626359135591,
      "width": 35.25,
      "height": 130.3121459592145
    },
    "dining-extra-display-cabinet": {
      "x": 843.3333333333334,
      "y": 1752.6692708333335,
      "width": 28.5,
      "height": 64.57084356117825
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
    "kitchen-east-cupboards": {
      "x": 1394.8333333333335,
      "y": 1608.3333333333335,
      "blocksJump": true
    },
    "kitchen-stool-east-north": {
      "x": 1304.684465083711,
      "y": 1642.3081079273668
    },
    "kitchen-stool-east-south": {
      "x": 1306.90177826819,
      "y": 1683.2254010495344
    },
    "kitchen-stool-north-east": {
      "x": 1289.484685769134,
      "y": 1616.988594969474
    },
    "kitchen-stool-north-middle": {
      "x": 1216.1335156643381,
      "y": 1619.0596007993456
    },
    "kitchen-stool-north-west": {
      "x": 1174.0833333333335,
      "y": 1618.5954533295571
    },
    "library-bookcase": {
      "x": 176.6332463137361,
      "y": 1603.1354370405577,
      "width": 226.09175368626387,
      "height": 31,
      "blocksJump": true
    },
    "library-north-shelving": {
      "x": 228.72500000000002,
      "y": 1726.5000000000002,
      "blocksJump": true
    },
    "library-south-shelving": {
      "x": 228.72500000000002,
      "y": 1864.0000000000002,
      "blocksJump": true
    },
    "living-black-recliner": {
      "x": 614.9316311683023,
      "y": 1838.0781520221553
    },
    "living-christmas-tree": {
      "x": 453.8125059006799,
      "y": 1858.4312541304757,
      "width": 77.45103615936598,
      "height": 77.45103615936598
    },
    "living-corner-storage": {
      "x": 801.6666666666667,
      "y": 1608.8071754092261,
      "blocksJump": true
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
      "x": 814.6978004092263,
      "y": 1795.9120396205358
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
      "height": 65
    },
    "reading-chair": {
      "x": 91.64975644174328,
      "y": 1827.1002435582568
    },
    "utility-cupboard": {
      "x": 1606.6666666666665,
      "y": 1800.6666666666667,
      "width": 183.33333333333348,
      "height": 46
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
