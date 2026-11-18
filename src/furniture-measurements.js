// Master's complete seven-page returned worksheet, confirmed as centimetres.
// IDs match FURNITURE_AUDIT.md. Missing dimensions keep their existing values;
// equal measurements do not merge instances or imply identical designs.
export const FURNITURE_MEASUREMENTS_CM = Object.freeze({
  "library-north-shelving": Object.freeze({ planId: "F02", width: 232 }),
  "library-south-shelving": Object.freeze({ planId: "F03", width: 232 }),
  "reading-keyboard": Object.freeze({ planId: "F04", width: 133, depth: 23 }),
  "reading-stool": Object.freeze({ planId: "F05", diameter: 28 }),
  "reading-chair": Object.freeze({ planId: "F06", width: 75, depth: 75 }),
  "master-west-storage": { planId: "F07", width: 100, depth: 30 },
  "master-changing-chest": { planId: "F13", width: 75, depth: 37 },
  "elizabeth-bunk": { planId: "F15", width: 206, depth: 95 },
  "elizabeth-storage": { planId: "F16", width: 80, depth: 28 },
  "elizabeth-shelf": { planId: "F17", width: 40, depth: 28 },
  "julia-bunk": { planId: "F19", identicalTo: "F15" },
  "julia-shelf": { planId: "F20", identicalTo: "F17" },
  "lucy-daybed": { planId: "F22", width: 193, depth: 95 },
  "lucy-desk": { planId: "F23", width: 96, depth: 37, label: "Lucy dresser" },
  "lucy-shelf": { planId: "F24", identicalTo: "F17" },
  "living-rug": { planId: "F25", width: 290, depth: 198 },
  "living-grey-sofa": { planId: "F26", width: 240, depth: 90 },
  "living-red-recliner": { planId: "F27", identicalTo: "F06" },
  "living-green-loveseat": { planId: "F28", width: 105, depth: 60 },
  "living-black-recliner": { planId: "F29", width: 82, depth: 55 },
  "living-ottoman": { planId: "F30", width: 54, depth: 40 },
  "living-media-sideboard": { planId: "F31", width: 160, depth: 42 },
  "living-stove": { planId: "F32", width: 38, depth: 45 },
  "living-corner-storage": { planId: "F33", width: 84, depth: 40 },
  "living-floral-chair-a": { planId: "F34", width: 62, depth: 58 },
  "living-floral-chair-b": { planId: "F35", width: 70, depth: 43 },
  "living-nesting-table-large": { planId: "F36", width: 38, depth: 38 },
  "living-nesting-table-small": { planId: "F37", width: 40, depth: 46, outline: "triangle" },
  "dining-display-cabinet": { planId: "F39", width: 160, depth: 47, label: "Dining sideboard" },
  "dining-table": { planId: "F41", width: 230, depth: 109 },
  "dining-chair-west-north": { planId: "F42", width: 48, depth: 46 },
  "dining-chair-west-middle": { planId: "F43", identicalTo: "F42" },
  "dining-chair-west-south": { planId: "F44", identicalTo: "F42" },
  "dining-chair-east-north": { planId: "F45", identicalTo: "F42" },
  "dining-chair-east-middle": { planId: "F46", identicalTo: "F42" },
  "dining-chair-east-south": { planId: "F47", identicalTo: "F42" },
  "dining-chair-north": { planId: "F48", identicalTo: "F42" },
  "dining-chair-south": { planId: "F49", identicalTo: "F42" },
  "kitchen-island": { planId: "F50", width: 260, depth: 122 },
  "kitchen-sink-run": { planId: "F51", depth: 58 },
  "boot-lobby-shoe-shelf": { planId: "F57", width: 81, depth: 30 },
  "boot-lobby-bench": { planId: "F59", width: 200, depth: 31 },
  "back-corridor-chest-a": { planId: "F67", identicalTo: "F13" },
  "back-corridor-chest-b": { planId: "F68", identicalTo: "F13" },
  "lucy-pull-out-desk": { planId: "F69", width: 64, depth: 60 },
  "dining-extra-display-cabinet": { planId: "F70", width: 80, depth: 38 },
  "boot-lobby-milk-churn": { planId: "F71", diameter: 34, neckDiameter: 22 },
});

// Measured pieces use the same centimetre scale as every room in the house.
export { UNITS_PER_CM } from './house-plan.js?v=125-character-fart';
import { UNITS_PER_CM } from './house-plan.js?v=125-character-fart';

// Physical width is across the front. Wall-facing pieces and the dining table
// have that axis running north-south; it is not always the world's x dimension.
export const WIDTH_ALONG_Y = new Set([
  'reading-keyboard','master-west-storage','master-changing-chest',
  'elizabeth-shelf','julia-shelf','lucy-shelf',
  'living-media-sideboard','living-corner-storage','dining-display-cabinet',
  'dining-extra-display-cabinet','dining-table',
  'back-corridor-chest-a','back-corridor-chest-b',
  'kitchen-east-cupboards','kitchen-west-hob-run',
  ...['west','east'].flatMap(side=>['north','middle','south'].map(position=>`dining-chair-${side}-${position}`)),
]);

export function measurementFor(id) {
  const own=FURNITURE_MEASUREMENTS_CM[id];
  if (!own) return null;
  if (!own.identicalTo) return own;
  const source=Object.entries(FURNITURE_MEASUREMENTS_CM).find(([,m])=>m.planId===own.identicalTo);
  if (!source) throw new Error(`Missing furniture reference ${own.identicalTo}`);
  return {...measurementFor(source[0]),...own};
}

export function withMeasuredFurnitureSize(item) {
  const measured = measurementFor(item.id);
  if (!measured) return item;
  const metadata={...item, ...(measured.label?{label:measured.label}:{}), ...(measured.identicalTo?{identicalTo:measured.identicalTo}:{}), ...(measured.outline?{outline:measured.outline}:{})};

  if (item.circle) {
    return {
      ...metadata,
      circle: { ...item.circle, radius: measured.diameter * UNITS_PER_CM / 2,
        ...(measured.neckDiameter?{neckRadius:measured.neckDiameter*UNITS_PER_CM/2}:{}) },
    };
  }

  const widthAlongY = WIDTH_ALONG_Y.has(item.id);
  const measuredX = widthAlongY ? measured.depth : measured.width;
  const measuredY = widthAlongY ? measured.width : measured.depth;
  if (item.ellipse) {
    const radiusX=measuredX==null?item.ellipse.radiusX:measuredX*UNITS_PER_CM/2;
    const radiusY=measuredY==null?item.ellipse.radiusY:measuredY*UNITS_PER_CM/2;
    if (item.id.startsWith('dining-chair') || measured.outline==='triangle') {
      const {ellipse,...rest}=metadata;
      return {...rest,rect:{x:ellipse.x-radiusX,y:ellipse.y-radiusY,width:radiusX*2,height:radiusY*2}};
    }
    return {...metadata,ellipse:{...item.ellipse,radiusX,radiusY}};
  }
  const width = measuredX == null ? item.rect.width : measuredX * UNITS_PER_CM;
  const height = measuredY == null ? item.rect.height : measuredY * UNITS_PER_CM;
  return {
    ...metadata,
    rect: {
      x: item.rect.x + (item.rect.width - width) / 2,
      y: item.rect.y + (item.rect.height - height) / 2,
      width,
      height,
    },
  };
}
