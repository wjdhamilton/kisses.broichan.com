import { drawCheesePot, drawKitchenSpill, drawCheeseMouthful } from './cottage-cheese-renderer.js?v=4-hand-spill';
import { dinnerPotPosition, kitchenTripAmount } from './kitchen-delivery.js?v=4-kitchen-trip';
import { drawRugDirt } from './hoover-rug.js?v=1';
import { drawStiltonHamper, drawStiltonScent, drawStiltonFog, drawStiltonSpill, drawStiltonFinalCountdown,
  drawStiltonFlight, drawStiltonKaboom, drawStiltonMeter } from './stilton-presentation.js?v=20-controller';
import { drawStiltonHamperChoice } from './stilton-hamper-renderer.js?v=3-sprint';
import { LEGO_STILTON_CONFIG } from './lego-stilton.js?v=19-pipe-flight';
import { bedroomDeskFurniture } from './bedroom-desks.js?v=2-character-fart';
import { clipCrawlCover, uncoveredPlayerPoints, crawlCoverRect } from './concealment-sight.js?v=9-head-led-hop';
import { GRID_SIZE } from "./movement-input.js?v=3-immediate-walk";
import { actionPose } from "./broichan-actions.js?v=13-surfaces";
import { broichanAnchors, drawBroichanBody, drawBroichanGlory } from "./broichan-renderer.js?v=39-head-led-hop";
import { drawJames } from "./james-renderer.js?v=18-kitchen-trip";
import { isJamesWatchingBedrooms } from './james-recruitment.js?v=38-worktop-stride';
import { sightFieldPolygon } from './visibility.js?v=2-sight-field';
import { drawGirlsEncounter, drawCuddleCountdown } from "./girls-renderer.js?v=50-julia-lego-seat";
import { drawCats } from "./cat-renderer.js?v=14-character-fart";
import { drawFamily } from "./family-renderer.js?v=11-furniture";
import { drawLornaHousehold } from "./lorna-household.js?v=9-kitchen-trip";
import { drawLivingRoomFurniture } from "./living-room-renderer.js?v=4-softer-seams";
import { drawKissesEnding } from "./kisses-ending.js?v=3-billow-reset";
import { createFloorSurfaceRenderer } from './floor-surfaces.js?v=6-master-bath';
import { createHouseFinishes } from './house-finishes.js?v=9-living-room-rug';

const MATERIALS = {
  carpet: "#a9a7a2",
  oak: "#c99f68",
  "herringbone-oak": "#b88a58",
  brick: "#a66d57",
  "dark-brick": "#624750",
  slate: "#65717b",
  "bathroom-tile": "#e6ebee",
};

export const SHAPES = {
  wall: "#ffffff",
  fixture: "#7b8791",
  storage: "#9c8059",
  furniture: "#b7bcc0",
  bed: "#c6d4df",
  dogBed: "#e79aa6",
  chair: "#8792a0",
  counter: "#d2cbc2",
};

// Drawing retains the game's existing canvas operations and ordering. Mutable
// state and applied/editor layouts are read through the caller's live getters;
// the supplied performance clock also keeps offline harness rendering repeatable.
export function createSceneRenderer(runtime) {
  const {
    context, carriedIcon, carriedIconContext, performance, scenario, tuning,
    restrictedRegions, watchers, placementStore, canvasMetrics,
    viewFor, concealedItemsIn, playerCarriedItemPose,
  } = runtime;
  const houseFinishes = createHouseFinishes(context);

  function withWorldTransform(metrics, view) {
    context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
    context.translate(view.offsetX, view.offsetY);
    context.scale(view.scale, view.scale);
  }

  function fillRectShape(shape, fill, stroke = null, lineWidth = 2, finish = null) {
    if (!shape.rect && !shape.circle && !shape.ellipse) return;
    const curve = shape.circle ?? shape.ellipse;
    const bounds = shape.rect ?? {
      x: curve.x - (curve.radiusX ?? curve.radius), y: curve.y - (curve.radiusY ?? curve.radius),
      width: 2 * (curve.radiusX ?? curve.radius), height: 2 * (curve.radiusY ?? curve.radius),
    };
    context.save();
    if (shape.rotationDegrees) {
      const centerX = shape.rect ? shape.rect.x + shape.rect.width / 2 : (shape.circle ?? shape.ellipse).x;
      const centerY = shape.rect ? shape.rect.y + shape.rect.height / 2 : (shape.circle ?? shape.ellipse).y;
      context.translate(centerX, centerY);
      context.rotate(shape.rotationDegrees * Math.PI / 180);
      context.translate(-centerX, -centerY);
    }
    context.beginPath();
    if (shape.bedDesk) {
      const r = shape.rect, straight = shape.bedDesk.straight, cap = r.height - straight;
      context.save();
      context.translate(r.x, r.y);
      if (shape.bedDesk.direction < 0) { context.translate(0, r.height); context.scale(1, -1); }
      context.moveTo(0, 0); context.lineTo(r.width, 0); context.lineTo(r.width, straight);
      context.arc(r.width - cap, straight, cap, 0, Math.PI / 2);
      context.lineTo(cap, r.height);
      context.arc(cap, straight, cap, Math.PI / 2, Math.PI);
      context.closePath();
      context.restore();
    } else if (shape.rect && shape.outline==='triangle') {
      const r=shape.rect;
      context.moveTo(r.x,r.y);context.lineTo(r.x+r.width,r.y);context.lineTo(r.x+r.width/2,r.y+r.height);context.closePath();
    } else if (finish?.cornerRadius) {
      context.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, finish.cornerRadius);
    }
    else if (shape.rect) context.rect(shape.rect.x, shape.rect.y, shape.rect.width, shape.rect.height);
    else if (shape.circle) context.arc(shape.circle.x, shape.circle.y, shape.circle.radius, 0, Math.PI * 2);
    else if (shape.ellipse) context.ellipse(shape.ellipse.x, shape.ellipse.y, shape.ellipse.radiusX, shape.ellipse.radiusY, 0, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = lineWidth;
      context.stroke();
    }
    if (shape.circle?.neckRadius) {
      context.beginPath();context.arc(shape.circle.x,shape.circle.y,shape.circle.neckRadius,0,Math.PI*2);context.stroke();
    }
    if (finish) {
      context.clip();
      houseFinishes.drawItem(shape, finish, bounds);
    }
    context.restore();
  }

  function drawFinishedShape(item, color) {
    if (item.kind === 'christmas-tree') {
      houseFinishes.drawChristmasTree(item);
      return;
    }
    const finish = houseFinishes.finishFor(item);
    fillRectShape(item, finish?.tone ?? color, finish?.edge ?? '#394652', 2, finish);
  }

  let floorSurfaces;
  function drawFloor(zone) {
    if (floorSurfaces === undefined) floorSurfaces = createFloorSurfaceRenderer(context, runtime.layers.architecture);
    if (floorSurfaces?.draw(zone)) return;
    context.fillStyle = MATERIALS[zone.material] || "#7f8992";
    context.fillRect(zone.rect.x, zone.rect.y, zone.rect.width, zone.rect.height);
    context.fillStyle = "rgba(255,255,255,0.05)";
    const firstGridX = Math.ceil(zone.rect.x / GRID_SIZE) * GRID_SIZE;
    const firstGridY = Math.ceil(zone.rect.y / GRID_SIZE) * GRID_SIZE;
    for (let x = firstGridX; x < zone.rect.x + zone.rect.width; x += GRID_SIZE) context.fillRect(x, zone.rect.y, 1, zone.rect.height);
    for (let y = firstGridY; y < zone.rect.y + zone.rect.height; y += GRID_SIZE) context.fillRect(zone.rect.x, y, zone.rect.width, 1);
  }

  function drawWalls() {
    const { wallSegments, floorZones, columns } = runtime.layers.architecture;
    const { rect: lobby } = floorZones.find(zone => zone.id === 'boot-lobby');
    for (const wall of wallSegments) houseFinishes.drawWall(wall, lobby);
    context.fillStyle = SHAPES.wall;
    for (const column of columns) context.fillRect(column.rect.x, column.rect.y, column.rect.width, column.rect.height);
  }

  function drawWindowsAndDoors() {
    const { layers, editingFurniture } = runtime;
    for (const window of layers.architecture.windows) {
      const { x, y, width, height } = window.rect;
      context.fillStyle = "#abc2c8";
      context.fillRect(x, y, width, height);
      context.fillStyle = "#e5e3d7";
      if (width > height) context.fillRect(x, y + 1, width, 1.5);
      else context.fillRect(x + 1, y, 1.5, height);
      context.strokeStyle = "#5b6769";
      context.lineWidth = 2;
      context.strokeRect(x, y, width, height);
    }
    context.strokeStyle = "#68a5e7";
    context.lineWidth = 2;
    for (const door of layers.architecture.doors) {
      const { portal } = door;
      if (door.closed) {
        const { x, y, width, height } = portal;
        context.fillStyle = '#d9d4c8';
        context.fillRect(x, y, width, height);
        context.strokeStyle = '#83796b';
        context.lineWidth = 1.5;
        context.strokeRect(x + 1, y + 1, width - 2, height - 2);
        context.fillStyle = '#655f54';
        context.fillRect(x + 2, y + height * .20, 3, 1.4);
        context.strokeStyle = '#68a5e7';
        context.lineWidth = 2;
        continue;
      }
      if (!door.exterior && !editingFurniture) {
        // Paint the jamb ends and leave the existing floor join visible.
        const { x, y, width, height } = portal;
        const horizontal = width > height;
        context.fillStyle = '#e9e3d8';
        if (horizontal) {
          context.fillRect(x, y, 3, height);
          context.fillRect(x + width - 3, y, 3, height);
        } else {
          context.fillRect(x, y, width, 3);
          context.fillRect(x, y + height - 3, width, 3);
        }
        context.fillStyle = door.id === 'master-ensuite-door' ? '#aaa6a1' : '#85796c';
        if (horizontal) context.fillRect(x + 3, y + height * .5, width - 6, 1);
        else context.fillRect(x + width * .5, y + 3, 1, height - 6);
        continue;
      }
      context.strokeRect(portal.x + 1, portal.y + 1, Math.max(1, portal.width - 2), Math.max(1, portal.height - 2));
      context.fillStyle = "#68a5e7";
      context.beginPath();
      context.arc(door.hinge.x, door.hinge.y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawOutlinedLabel(text, x, y) {
    context.save();
    context.lineWidth = 2.5;
    context.lineJoin = 'round';
    context.strokeStyle = 'rgba(36,35,30,.8)';
    context.strokeText(text, x, y);
    context.fillText(text, x, y);
    context.restore();
  }

  function fixtureColor(fixture) {
    if (fixture.kind === "storage" || fixture.kind === "bookcase" || fixture.kind === "shelf" || fixture.kind === "cupboard") return SHAPES.storage;
    if (fixture.kind === "counter" || fixture.kind === "sink") return SHAPES.counter;
    if (fixture.kind === "bath" || fixture.kind === "bathroom" || fixture.kind === "shower" || fixture.kind === "toilet") return "#d4dce1";
    if (fixture.kind === "drying-rack") return "#e8eef4";
    if (fixture.kind === "stove") return "#404952";
    return SHAPES.fixture;
  }

  function furnitureColor(item) {
    if (item.kind === "dog-bed") return SHAPES.dogBed;
    if (item.kind === "bed") return SHAPES.bed;
    if (item.kind === "sofa" || item.kind === "chair" || item.kind === "ottoman") return SHAPES.chair;
    if (item.kind === "table" || item.kind === "tables" || item.kind === "desk") return "#a78365";
    if (item.kind === "rug") return "#74677a";
    return SHAPES.furniture;
  }

  // Simple overhead symbols keep sanitary fittings and wall-mounted storage
  // recognisable while using the same footprints as collision and the audit.
  function drawFixtureDetail(fixture) {
    const r=fixture.rect;
    if (!r) return;
    context.save();
    if (fixture.rotationDegrees) {
      context.translate(r.x + r.width / 2, r.y + r.height / 2);
      context.rotate(fixture.rotationDegrees * Math.PI / 180);
      context.translate(-r.x - r.width / 2, -r.y - r.height / 2);
    }
    context.translate(r.x,r.y);
    const w=r.width,h=r.height;
    if (Math.min(w, h) < 8) {
      context.restore();
      return;
    }
    context.strokeStyle="#536879";
    context.fillStyle="#f1f6f8";
    context.lineWidth=1.5;
    const line=(x1,y1,x2,y2)=>{context.beginPath();context.moveTo(x1,y1);context.lineTo(x2,y2);context.stroke();};
    const oval=(x,y,rx,ry)=>{context.beginPath();context.ellipse(x,y,rx,ry,0,0,Math.PI*2);context.fill();context.stroke();};
    if(fixture.id==='master-ensuite-toilet') {
      context.fillStyle='#f1eee6';context.strokeStyle='#948c80';
      oval(w*.49,h*.5,w*.40,h*.39);
      context.fillStyle='#d8d2c6';oval(w*.47,h*.5,w*.25,h*.23);
    } else if(fixture.kind==='toilet' && fixture.cistern==='north') {
      context.fillRect(w*.08,0,w*.84,h*.25);context.strokeRect(w*.08,0,w*.84,h*.25);
      oval(w/2,h*.62,w*.40,h*.33);
      context.beginPath();context.ellipse(w/2,h*.62,w*.23,h*.18,0,0,Math.PI*2);context.stroke();
    } else if(fixture.kind==='toilet') {
      const cisternEast=/^(lucy|master|bathroom)/.test(fixture.id);
      context.fillRect(cisternEast?w*.76:0,h*.08,w*.24,h*.84);
      context.strokeRect(cisternEast?w*.76:0,h*.08,w*.24,h*.84);
      oval(cisternEast?w*.39:w*.61,h/2,w*.33,h*.40);
      context.beginPath();context.ellipse(cisternEast?w*.39:w*.61,h/2,w*.18,h*.23,0,0,Math.PI*2);context.stroke();
    } else if(fixture.id==='master-ensuite-basin') {
      context.fillStyle='#d9d2c6';context.strokeStyle='#a39a8c';
      context.fillRect(w*.14,h*.12,w*.58,h*.76);
      context.strokeRect(w*.14,h*.12,w*.58,h*.76);
      context.strokeStyle='#9a7954';context.lineWidth=2;
      line(w*.84,h*.5,w*.60,h*.5);
    } else if(fixture.id==='bathroom-sink') {
      context.beginPath();context.roundRect(w*.12,h*.12,w*.76,h*.76,2);context.fill();context.stroke();
      oval(w*.5,h*.54,w*.28,h*.29);
      line(w*.5,h*.17,w*.5,h*.35);
    } else if(fixture.kind==='sink') {
      oval(w/2,h/2,w*.34,h*.32);
      line(w*.78,h*.35,w*.78,h*.65);
      line(w*.78,h/2,w*.65,h/2);
    } else if(fixture.kind==='bath') {
      context.fillStyle='#beb09d';context.fillRect(0,0,w,h*.13);
      context.fillStyle='#f5f0e8';context.strokeStyle='#a59a8a';
      context.beginPath();context.roundRect(w*.025,h*.12,w*.95,h*.82,3);context.fill();context.stroke();
      context.fillStyle='#dfd9cf';
      context.beginPath();context.roundRect(w*.085,h*.23,w*.83,h*.59,Math.min(w,h)*.17);context.fill();context.stroke();
      context.fillStyle='#ede8df';
      context.beginPath();context.roundRect(w*.15,h*.34,w*.70,h*.40,Math.min(w,h)*.14);context.fill();
      context.fillStyle='#b9afa0';oval(w*.19,h*.54,1.7,1.7);
      context.strokeStyle='#94764c';context.lineWidth=2.1;
      line(w*.05,h*.52,w*.14,h*.52);
    } else if(fixture.id==='master-ensuite-shower') {
      context.fillStyle='#f4efe5';
      context.fillRect(2,2,w-4,h-4);
      context.fillStyle='rgba(137,173,170,.14)';
      context.fillRect(2,2,w*.58,h-4);
      context.strokeStyle='#92a8a4';
      line(w*.58,2,w*.58,h-2);
      context.strokeStyle='#a0917d';
      context.strokeRect(w*.47,h*.23,4,4);
    } else if(fixture.id==='bathroom-shower') {
      context.strokeStyle='#b5c0ba';context.strokeRect(2,2,w-4,h-4);
      line(w-4,3,w-4,h-3);
      oval(w*.5,h*.79,2.8,2.8);
    } else if(fixture.kind==='shower') {
      context.strokeRect(3,3,w-6,h-6);
      line(3,3,w-3,h-3);line(w-3,3,3,h-3);
      oval(w/2,h/2,3,3);
    } else if(fixture.kind==='drying-rack') {
      context.strokeStyle='#c0bfb1';
      context.strokeRect(2,2,w-4,h-4);
      context.strokeStyle='#9b9c90';
      for(let x=7;x<w-3;x+=7)line(x,3,x,h-3);
    } else if(fixture.kind==='coat-hooks') {
      line(0,3,w,3);
      for(let x=6;x<w;x+=12){line(x,3,x,h*.55);context.beginPath();context.arc(x+3,h*.55,3,0,Math.PI);context.stroke();}
    } else if(fixture.kind==='towel-rail') {
      context.fillStyle='#303936';context.fillRect(1,1,w-2,h-2);
      context.strokeStyle='#687470';
      for(let y=5;y<h-2;y+=5)line(2,y,w-2,y);
    } else if(fixture.kind==='counter'||fixture.kind==='cupboard'||fixture.builtIn) {
      if(fixture.worktopFeature==='sink') {
        // The sink is set into the worktop. Cabinet divisions run below it.
        const horizontal = w > h;
        const bw = Math.min(w - 8, horizontal ? 31 : 22), bh = Math.min(h - 8, horizontal ? 24 : 28);
        const bx = (w - bw) / 2, by = (h - bh) / 2;
        context.fillStyle='#b2bbb9';context.strokeStyle='#656e6d';
        context.beginPath();context.roundRect(bx-1,by-1,bw+2,bh+2,3);context.fill();context.stroke();
        context.fillStyle='#8d9997';
        context.beginPath();context.roundRect(bx+2,by+2,bw-4,bh-4,2);context.fill();
        context.fillStyle='#cdd1cd';oval(w/2,h/2,2.2,2.2);
        context.strokeStyle='#626d6b';
        if (horizontal) line(w/2,by-5,w/2,by+3);
        else line(bx-4,h/2,bx+3,h/2);
      } else if(fixture.worktopFeature==='hob') {
        const hw=Math.min(w-8,40),hh=Math.min(h-8,42),hx=(w-hw)/2,hy=(h-hh)/2;
        context.fillStyle='#292d2c';
        context.beginPath();context.roundRect(hx,hy,hw,hh,2);context.fill();
        context.strokeStyle='#a5a9a1';
        for(const x of [.27,.73])for(const y of [.27,.73]){
          context.beginPath();context.arc(hx+hw*x,hy+hh*y,Math.min(hw,hh)*.16,0,Math.PI*2);context.stroke();
        }
      } else if (!houseFinishes.finishFor(fixture)) {
        if(w>h){for(let x=38;x<w;x+=38)line(x,2,x,h-2);}
        else {for(let y=38;y<h;y+=38)line(2,y,w-2,y);}
      }
    }
    context.restore();
  }

  function drawStaticEntities(renderFurniture = runtime.furniture, renderFixtures = runtime.fixedFixtures) {
    const ensuite = runtime.layers.architecture.floorZones.find(zone => zone.id === 'master-ensuite');
    houseFinishes.drawMasterEnsuiteLedge(ensuite.rect);
    for (const item of renderFurniture.filter(item => item.kind === 'rug')) {
      drawFinishedShape(item, furnitureColor(item));
      if (item.id === 'living-rug' && !runtime.editingFurniture && runtime.state.family) {
        drawRugDirt(context, runtime.state.family.hoover.dirt);
      }
    }
    const joinedWorktops = houseFinishes.drawJoinedKitchenWorktops(renderFixtures);
    for (const fixture of renderFixtures.filter(e=>e.visible!==false).sort((a,b)=>(a.kind==="shower"?-1:0)-(b.kind==="shower"?-1:0))) {
      if (fixture.id === 'master-cupboard-band' && !runtime.editingFurniture) continue;
      context.save();
      if (fixture.areaOnly) context.globalAlpha=0.25;
      if (!joinedWorktops.has(fixture) && !['coat-hooks','towel-rail','drying-rack'].includes(fixture.kind)) {
        drawFinishedShape(fixture, fixtureColor(fixture));
      }
      drawFixtureDetail(fixture);
      context.restore();
      if (fixture.kind === "stairs") {
        const r=fixture.rect;
        context.strokeStyle="#795f46";
        context.lineWidth=1;
        context.beginPath();
        // 90 cm tread depth; the remaining enclosure depth is its two guards.
        const inset=(r.height-fixture.flightDepthCm*0.75)/2;
        for(let i=1;i<12;i++){
          const x=r.x+i*r.width/12;
          context.moveTo(x,r.y+inset);context.lineTo(x,r.y+r.height-inset);
        }
        context.stroke();
      }
    }
    for (const item of (renderFurniture === runtime.furniture ? renderFurniture : bedroomDeskFurniture(renderFurniture)).filter(e=>e.kind!=="rug")) {
      drawFinishedShape(item, furnitureColor(item));
    }
  }

  function drawConcealmentZones() {
    const { layers, furnitureById } = runtime;
    for (const zone of layers.concealmentZones) {
      const items = concealedItemsIn(zone);
      const isHideZone = Boolean(zone.allowsHiding);
      if (!isHideZone && !items.some((item) => item.state === "revealed")) continue;
      const furniture = furnitureById.get(zone.furnitureId);
      if (!furniture?.rect) continue;

      if (zone.partialBedCrawl) {
        fillRectShape({ rect: zone.traversalRect, rotationDegrees: zone.traversalRect.rotationDegrees }, 'rgba(26,93,88,.33)');
        context.save(); context.setLineDash([4, 3]);
        for (const entry of zone.entries) {
          fillRectShape({ rect: entry.region, rotationDegrees: entry.region.rotationDegrees }, 'rgba(129,241,204,0.18)', '#81f1cc', 1.5);
        }
        context.restore();
        const centre = { x: (zone.entries[0].point.x + zone.entries[1].point.x) / 2,
          y: (zone.entries[0].point.y + zone.entries[1].point.y) / 2 };
        context.save(); context.fillStyle = '#c6ffe9'; context.font = '800 8px system-ui, sans-serif';
        context.textAlign = 'center'; drawOutlinedLabel('C', centre.x, centre.y + 3); context.restore();
        continue;
      }
      const r = furniture.rect, cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      const angle = (furniture.rotationDegrees ?? 0) * Math.PI / 180;
      context.save();
      context.translate(cx, cy); context.rotate(angle); context.translate(-cx, -cy);
      context.beginPath(); context.rect(r.x, r.y, r.width, r.height); context.clip();
      context.translate(cx, cy); context.rotate(-angle); context.translate(-cx, -cy);
      fillRectShape({ rect: zone.traversalRect, rotationDegrees: zone.traversalRect.rotationDegrees },
        isHideZone ? "rgba(26,93,88,.33)" : "rgba(19,33,43,.45)");
      context.restore();

      const pulse = 0.5 + Math.sin(performance.now() / 230) * 0.15;
      context.save();
      context.setLineDash([5, 4]);
      context.strokeStyle = isHideZone ? `rgba(129, 241, 204, ${pulse})` : `rgba(112, 209, 244, ${pulse})`;
      context.lineWidth = 2;
      if (zone.entryRegion) {
        fillRectShape({ rect: zone.entryRegion, rotationDegrees: zone.entryRegion.rotationDegrees }, 'transparent', context.strokeStyle);
      } else {
        context.beginPath();
        context.arc(zone.entryPoint.x, zone.entryPoint.y, zone.entryRadius, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
      context.fillStyle = isHideZone ? "#c6ffe9" : "#d6f5ff";
      context.font = "800 9px system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      const labelX = zone.entryRegion ? zone.entryRegion.x + zone.entryRegion.width / 2 : zone.entryPoint.x;
      const labelY = zone.entryRegion ? zone.entryRegion.y - 9 : zone.entryPoint.y + zone.entryRadius + 10;
      drawOutlinedLabel(isHideZone ? "C • HIDE" : "C • CRAWL", labelX, labelY);
    }
  }

  function drawLabels(view, renderedFurnitureById = runtime.furnitureById) {
    const { layers, editingFurniture } = runtime;
    const labelSize = Math.max(11, 15 / view.scale * 0.62);
    context.font = `800 ${labelSize}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const zone of layers.architecture.floorZones) {
      if (zone.rect.width < 130 || zone.rect.height < 90) continue;
      if (editingFurniture && context.measureText(zone.label).width > zone.rect.width - 8) continue;
      context.fillStyle = zone.material === 'slate' || zone.material === 'dark-brick' ? '#f0e9dd' : 'rgba(20,31,42,.83)';
      context.fillText(zone.label, zone.rect.x + zone.rect.width / 2, zone.rect.y + 20);
    }
    const bed = renderedFurnitureById.get("broichan-bed");
    context.font = `800 ${labelSize * 0.8}px system-ui, sans-serif`;
    context.fillStyle = "#782f42";
    context.fillText("BROICHAN'S BED", bed.rect.x + 20, bed.rect.y + 64);
  }

  function drawRestrictedWing() {
    const { state } = runtime;
    if (!tuning.lornaEnabled || state.lorna) return;
    for (const region of restrictedRegions) {
      if (region.shape.type !== "rect") continue;
      context.save();
      context.fillStyle = "rgba(213, 94, 75, 0.075)";
      context.fillRect(region.shape.x, region.shape.y, region.shape.width, region.shape.height);
      context.strokeStyle = "rgba(255, 158, 118, 0.72)";
      context.lineWidth = 2;
      context.setLineDash([8, 6]);
      context.strokeRect(region.shape.x, region.shape.y, region.shape.width, region.shape.height);
      context.setLineDash([]);
      context.font = "800 12px system-ui, sans-serif";
      context.fillStyle = "rgba(255, 218, 194, 0.92)";
      context.textAlign = "center";
      context.fillText("RESTRICTED BEDROOM WING", region.shape.x + region.shape.width / 2, region.shape.y + region.shape.height - 18);
      const boundary = region.permittedBoundary;
      context.strokeStyle = "#ffd080";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(boundary.portal.x, boundary.portal.y);
      context.lineTo(boundary.portal.x + boundary.portal.width, boundary.portal.y);
      context.stroke();
      context.restore();
    }
    for (const watcher of watchers) {
      const watcherState = state.watcherStates[watcher.id];
      if (!watcherState) continue;
      context.save();
      const coneHalfAngle = watcher.sight.fieldOfViewRadians / 2;
      const nearRange = 150;
      context.fillStyle = "rgba(255, 213, 93, 0.18)";
      context.strokeStyle = "rgba(255, 227, 130, 0.84)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(watcherState.position.x, watcherState.position.y);
      context.arc(
        watcherState.position.x,
        watcherState.position.y,
        nearRange,
        Math.atan2(watcherState.facing.y, watcherState.facing.x) - coneHalfAngle,
        Math.atan2(watcherState.facing.y, watcherState.facing.x) + coneHalfAngle,
      );
      context.closePath();
      context.fill();
      context.stroke();
      context.setLineDash([8, 5]);
      context.beginPath();
      context.moveTo(watcherState.position.x, watcherState.position.y);
      context.lineTo(
        watcherState.position.x + watcherState.facing.x * watcher.sight.range,
        watcherState.position.y + watcherState.facing.y * watcher.sight.range,
      );
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = "#fff0ae";
      context.beginPath();
      context.arc(watcherState.position.x, watcherState.position.y, 10, 0, Math.PI * 2);
      context.fill();
      context.font = "800 10px system-ui, sans-serif";
      context.textAlign = "left";
      context.fillText("MISTRESS • PATROL", watcherState.position.x + 14, watcherState.position.y + 4);
      context.restore();
    }
  }

  function drawJamesSight() {
    const { state, solids } = runtime;
    const mission = state.bedroomStealth;
    if (!mission || !isJamesWatchingBedrooms(state.james)) return;
    const region = restrictedRegions.find(candidate => candidate.id === mission.config.regionId);
    const points = sightFieldPolygon({ origin: state.james, facing: state.james.facing,
      sight: mission.config.watch.sight, occluders: solids });
    if (!region || points.length < 2) return;
    context.save();
    // Only the restricted part of the cone can trigger a boundary return.
    context.beginPath();
    if (region.shape.type === 'rect') {
      context.rect(region.shape.x, region.shape.y, region.shape.width, region.shape.height);
    } else {
      region.shape.points.forEach((point, index) => index === 0
        ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
      context.closePath();
    }
    context.clip();
    context.beginPath();
    context.moveTo(state.james.x, state.james.y);
    for (const point of points) context.lineTo(point.x, point.y);
    context.closePath();
    context.fillStyle = mission.config.watch.sightDisplay.fill;
    context.strokeStyle = mission.config.watch.sightDisplay.edge;
    context.lineWidth = 1.5;
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawStorageDestination(destination) {
    const { state } = runtime;
    const isActive = [state.player.carryingId, state.james?.carryingId].some(id =>
      id && state.looseItems.find(item => item.id === id)?.correctStorageId === destination.id);
    const wasRejected = state.lastRejectedDestinationId === destination.id;
    context.save();
    context.translate(destination.position.x, destination.position.y);
    context.strokeStyle = wasRejected ? "#ff7278" : isActive ? "#f1f8b5" : "#8ee089";
    context.fillStyle = wasRejected ? "rgba(220, 63, 77, 0.45)" : isActive ? "rgba(188, 229, 107, 0.4)" : "rgba(91, 184, 103, 0.26)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, destination.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#eaf9e3";
    context.font = "800 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    drawOutlinedLabel(wasRejected ? "WRONG" : destination.shortLabel, 0, 1);
    context.restore();
  }

  function drawItemToken(item, compact = false, renderContext = context) {
    const size = compact ? 8 : item.radius;
    renderContext.fillStyle = item.color;
    renderContext.strokeStyle = item.appearance?.outline ?? "#1b607f";
    renderContext.lineWidth = 2;
    renderContext.beginPath();
    if (item.appearance?.shape === 'parts') {
      for (const part of item.appearance.parts) {
        renderContext.beginPath();
        renderContext.fillStyle = part.color ?? item.color;
        if (part.shape === 'circle') renderContext.arc(part.x * size, part.y * size, part.radius * size, 0, Math.PI * 2);
        else renderContext.rect(part.x * size, part.y * size, part.width * size, part.height * size);
        renderContext.fill(); renderContext.stroke();
      }
    } else if (item.appearance?.shape === 'box') {
      const width = size * item.appearance.width, height = size * item.appearance.height;
      renderContext.rect(-width / 2, -height / 2, width, height);
      renderContext.fill(); renderContext.stroke();
    } else if (item.type === "mug") {
      renderContext.arc(-1, 0, size * 0.68, 0, Math.PI * 2);
      renderContext.fill();
      renderContext.stroke();
      renderContext.beginPath();
      renderContext.arc(size * 0.62, 0, size * 0.42, -Math.PI / 2, Math.PI / 2);
      renderContext.stroke();
    } else if (item.type === "shoe") {
      renderContext.moveTo(-size * 0.92, -size * 0.68);
      renderContext.lineTo(-size * 0.18, -size * 0.58);
      renderContext.lineTo(size * 0.14, size * 0.05);
      renderContext.lineTo(size * 0.92, size * 0.24);
      renderContext.quadraticCurveTo(size * 1.08, size * 0.62, size * 0.58, size * 0.72);
      renderContext.lineTo(-size * 0.7, size * 0.55);
      renderContext.closePath();
      renderContext.fill();
      renderContext.stroke();
    } else if (item.type === "towel") {
      renderContext.rect(-size * 0.82, -size * 0.82, size * 1.64, size * 1.64);
      renderContext.fill();
      renderContext.stroke();
      renderContext.beginPath();
      renderContext.moveTo(-size * 0.65, size * 0.35);
      renderContext.lineTo(size * 0.65, size * 0.35);
      renderContext.stroke();
    } else {
      const height = item.type === "book" ? size * 1.4 : size * 1.15;
      renderContext.rect(-size, -height / 2, size * 2, height);
      renderContext.fill();
      renderContext.stroke();
      if (item.type === "book") {
        renderContext.beginPath();
        renderContext.moveTo(0, -height / 2);
        renderContext.lineTo(0, height / 2);
        renderContext.stroke();
      }
    }
  }

  function drawCarriedItemIcon(item) {
    const width = carriedIcon.width;
    const height = carriedIcon.height;
    carriedIconContext.setTransform(1, 0, 0, 1, 0, 0);
    carriedIconContext.clearRect(0, 0, width, height);
    carriedIconContext.save();
    carriedIconContext.translate(width / 2, height / 2);
    carriedIconContext.scale(1.45, 1.45);
    drawItemToken(item, false, carriedIconContext);
    carriedIconContext.restore();
  }

  function drawLooseItem(item) {
    if (item.state === "stored" || item.state === "carried" || item.state === "hidden") return;
    context.save();
    context.translate(item.position.x, item.position.y);
    context.rotate(Math.PI / 8);
    if (item.state === "revealed") {
      context.globalAlpha = 0.84;
      context.strokeStyle = "#75d9ff";
      context.lineWidth = 2;
      context.setLineDash([4, 3]);
      context.beginPath();
      context.arc(0, 0, item.radius + 8, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    drawItemToken(item);
    context.restore();
  }

  function drawRetrievalGuidance(view) {
    const { state } = runtime;
    const mission = state.bedroomStealth;
    const item = mission?.phase === 'retrieving'
      ? state.looseItems.find(item => item.id === mission.config.item.id && item.state === 'loose') : null;
    const pixel = 1 / view.scale;
    if (item) {
      context.save(); context.translate(item.position.x, item.position.y);
      context.strokeStyle = '#ffe291'; context.lineWidth = 2 * pixel;
      context.beginPath(); context.arc(0, 0, item.radius + 9 * pixel, 0, Math.PI * 2); context.stroke();
      context.fillStyle = '#ffe291'; context.font = `800 ${13 * pixel}px system-ui, sans-serif`;
      context.textAlign = 'center'; context.fillText(item.shortLabel ?? item.label, 0, -item.radius - 15 * pixel);
      context.restore();
    }
    const zone = runtime.nearbyHidingZone?.();
    if (!zone) return;
    context.save(); context.translate(state.player.x, state.player.y - state.player.radius - 43 * pixel);
    context.fillStyle = '#142e2b'; context.strokeStyle = '#81f1cc'; context.lineWidth = 2 * pixel;
    context.beginPath(); context.roundRect(-92 * pixel, -17 * pixel, 184 * pixel, 38 * pixel, 6 * pixel);
    context.fill(); context.stroke(); context.textAlign = 'center'; context.fillStyle = '#c6ffe9';
    context.font = `800 ${13 * pixel}px system-ui, sans-serif`;
    context.fillText(mission?.config.dialogue.hidePrompt ?? 'C • HIDE HERE', 0, -2 * pixel);
    context.font = `600 ${10 * pixel}px system-ui, sans-serif`;
    context.fillText(zone.label, 0, 13 * pixel, 172 * pixel); context.restore();
  }

  function drawSniffPulse() {
    const { state } = runtime;
    if (state.sniffPulse <= 0) return;
    const progress = 1 - state.sniffPulse / 0.65;
    context.save();
    context.strokeStyle = `rgba(132, 224, 255, ${0.7 * (1 - progress)})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(state.player.x, state.player.y, 28 + progress * 82, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawStunStars(player) {
    if (player.impactRecovery <= 0) return;
    const phase = performance.now() / 210;
    context.save();
    context.fillStyle = "#ffe06a";
    context.strokeStyle = "#805b18";
    context.lineWidth = 1.2;
    for (let starIndex = 0; starIndex < 3; starIndex += 1) {
      const angle = phase + starIndex * (Math.PI * 2 / 3);
      const starX = player.x + Math.cos(angle) * 25;
      const starY = player.y - 19 + Math.sin(angle) * 7;
      context.beginPath();
      for (let pointIndex = 0; pointIndex < 10; pointIndex += 1) {
        const pointAngle = -Math.PI / 2 + pointIndex * Math.PI / 5 + angle * 0.25;
        const radius = pointIndex % 2 === 0 ? 5 : 2.2;
        const x = starX + Math.cos(pointAngle) * radius;
        const y = starY + Math.sin(pointAngle) * radius;
        if (pointIndex === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  function drawBroichan() {
    const { state } = runtime;
    const { player } = state;
    const isCrawling = Boolean(player.crawlSpaceId);
    const pose = runtime.playerVisualPose?.() ?? actionPose(player.action);
    const jumpHeight = player.jump?.height ?? player.elevation ?? 0;
    if (player.jump) {
      context.save();
      context.fillStyle = 'rgba(35, 25, 18, 0.25)';
      context.beginPath();
      context.ellipse(player.x, player.y + 7, 20 - jumpHeight * 0.1, 9 - jumpHeight * 0.04, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.save();
    context.translate(0, -jumpHeight);
    if (state.family?.hoover.challenge.phase === 'recover') {
      // A small braced, shaking attack pose; the physical body stays collision-safe.
      context.translate(Math.sin(state.animationTime * 33) * 1.5, Math.cos(state.animationTime * 29));
    }
    const carried = state.looseItems.find((item) => item.id === player.carryingId);
    const drawBody = () => {
      drawBroichanGlory(context, { player, pose, time: state.animationTime });
      drawBroichanBody(context, { player, pose, time: state.animationTime });
      if (carried) {
        const carriedPose = playerCarriedItemPose();
        context.save();
        context.translate(carriedPose.position.x, carriedPose.position.y);
        context.rotate(Math.atan2(carriedPose.direction.y, carriedPose.direction.x));
        drawItemToken(carried, true);
        context.restore();
      }
    };
    const cover = isCrawling ? runtime.layers.concealmentZones.find(zone => zone.id === player.crawlSpaceId) : null;
    const coverRect = crawlCoverRect(cover, runtime.furnitureById.get(cover?.furnitureId));
    if (cover?.hidesFromWatchers) {
      context.save(); clipCrawlCover(context, coverRect);
      context.globalAlpha = 0.25; drawBody(); context.restore();
      context.save(); clipCrawlCover(context, coverRect, true);
      drawBody(); context.restore();
    } else {
      drawBody();
    }

    context.restore();
    if (state.cottageCheese?.phase === 'spilled') drawCheeseMouthful(context, state.cottageCheese,
      player, broichanAnchors(player, pose, state.animationTime).mouth);
    drawStunStars(player);
    if (pose.kind === 'hoover-attack' && (pose.mouthOpen > 0.2 || pose.headReach > 0.2)) {
      context.fillStyle = '#ffe5b5'; context.font = '900 14px system-ui, sans-serif'; context.textAlign = 'center';
      context.fillText(pose.mouthOpen > 0.2 ? 'WOOF!' : 'SNAP!', player.x + 15, player.y - 43);
    }

    context.fillStyle = "#f2f8fb";
    context.font = "700 12px system-ui, sans-serif";
    context.textAlign = "center";
    const playerLabel = state.family?.hoover.challenge.phase === 'recover'
      ? "BROICHAN • CATCHING HIS BREATH"
      : player.impactRecovery > 0
      ? "BROICHAN • STUNNED"
      : player.forcedReturn ? "BROICHAN • RETURNING" : cover?.hidesFromWatchers
        ? uncoveredPlayerPoints(player, cover, pose, state.animationTime, coverRect).length ? 'BROICHAN • STILL EXPOSED' : 'BROICHAN • HIDDEN'
        : isCrawling ? "BROICHAN • CRAWLING"
        : player.jump ? "BROICHAN • JUMPING" : player.furnitureSurface ? "BROICHAN • ON THE FURNITURE"
          : pose.kind === "bumtache" ? "BUM-TACHE!" : pose.kind === "sweep" ? "TAIL SWEEP"
          : pose.kind === "fart" ? "FART!" : "BROICHAN";
    const labelHeight = pose.kind === "bumtache" ? 48 : player.impactRecovery > 0 ? 38 : 28;
    drawOutlinedLabel(playerLabel, player.x, player.y - labelHeight - jumpHeight);
  }

  function drawOverlay(metrics) {
    const { state } = runtime;
    context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
    if (state.status === 'opening') {
      context.fillStyle = 'rgba(20, 28, 35, 0.75)';
      context.fillRect(metrics.width / 2 - 90, 12, 180, 25);
      context.fillStyle = '#f6f2db';
      context.textAlign = 'center';
      context.font = '700 13px system-ui, sans-serif';
      context.fillText('A MOMENT EARLIER', metrics.width / 2, 29);
      return;
    }
    if (state.status === 'mission-cue' && state.cameraCue?.kind === 'retrieval') {
      const cue = state.bedroomStealth.config.introduction;
      const width = Math.min(740, metrics.width - 32), y = metrics.height - 180;
      context.fillStyle = 'rgba(15,30,38,0.94)'; context.fillRect((metrics.width - width) / 2, y, width, 68);
      context.textAlign = 'center'; context.fillStyle = '#ffe291'; context.font = '800 17px system-ui, sans-serif';
      context.fillText(cue.title, metrics.width / 2, y + 25, width - 24);
      context.fillStyle = '#c6ffe9'; context.font = '700 13px system-ui, sans-serif';
      context.fillText(cue.instruction, metrics.width / 2, y + 49, width - 24);
      return;
    }
    if (state.status === "playing" || state.status === 'mission-cue' || state.lorna?.kitchenSpeech) return;
    if (state.ending?.kind === 'kisses') {
      drawKissesEnding(context, metrics.width, metrics.height, state.ending.elapsed);
      return;
    }
    context.fillStyle = "rgba(8, 13, 19, 0.64)";
    context.fillRect(0, 0, metrics.width, metrics.height);
    context.textAlign = "center";
    context.fillStyle = state.status === "success" ? "#d7f5be" : "#ffd3d6";
    context.font = "800 26px system-ui, sans-serif";
    context.fillText(state.status === "success"
      ? scenario === "james" ? "EVERYTHING PUT AWAY" : scenario === "girls" ? "LEGO TIDIED"
        : scenario === 'cats' ? 'ALL CATS HELPED' : "HOUSE READY"
      : state.family?.guestPhase === 'inside' ? 'GRANNY AND GRANDPA CAME INSIDE' : "LEVEL FAILED", metrics.width / 2, metrics.height / 2 - 12);
    context.fillStyle = "#f0f5f9";
    context.font = "500 15px system-ui, sans-serif";
    context.fillText("Press Shift+R or Restart to try again.", metrics.width / 2, metrics.height / 2 + 18);
  }

  function draw() {
    const { state, layers, editingFurniture, editorUI, furniture, fixedFixtures, solids } = runtime;
    const metrics = canvasMetrics();
    const view = viewFor(metrics);
    context.setTransform(metrics.ratio, 0, 0, metrics.ratio, 0, 0);
    context.clearRect(0, 0, metrics.width, metrics.height);
    context.fillStyle = "#2a333b";
    context.fillRect(0, 0, metrics.width, metrics.height);
    withWorldTransform(metrics, view);
    for (const zone of layers.architecture.floorZones) drawFloor(zone);
    for (const transition of layers.architecture.floorTransitions) drawFloor(transition);
    floorSurfaces?.drawLibraryTrim();
    drawWalls();
    drawWindowsAndDoors();
    if (editingFurniture) {
      const draftItems = new Map(placementStore.items().map(item => [item.id, item]));
      drawStaticEntities(layers.furniture.map(item => draftItems.get(item.id) ?? item),
        layers.fixedFixtures.map(item => draftItems.get(item.id) ?? item));
      drawLabels(view, draftItems);
      editorUI?.draw(context);
      return;
    }
    drawStaticEntities();
    drawKitchenSpill(context, state.cottageCheese);
    if (state.legoChapter) drawStiltonHamper(context, { ...state.legoChapter.hamper,
      discovered: state.legoChapter.discovered,
      active: ['find', 'retry'].includes(state.legoChapter.phase), time: state.animationTime });
    if (state.legoChapter?.spill) {
      const spill = state.legoChapter.spill;
      const mouth = spill.retchRemaining > 0
        ? broichanAnchors(state.player, runtime.playerVisualPose?.(), state.animationTime).mouth : null;
      drawStiltonSpill(context, { x: spill.x, y: spill.y,
        retchProgress: 1 - spill.retchRemaining / LEGO_STILTON_CONFIG.retchSeconds,
        progress: 1 - spill.lickRemaining / LEGO_STILTON_CONFIG.lickSeconds, mouth });
    }
    if (state.furnitureRestoration) drawLivingRoomFurniture(context, { set: state.furnitureRestoration, time: state.animationTime });
    drawConcealmentZones();
    drawRestrictedWing();
    drawJamesSight();
    drawLabels(view);
    drawStiltonScent(context, { route: runtime.visibleStiltonScent?.() ?? [], time: state.animationTime, from: state.player });
    for (const destination of runtime.activeStorageDestinations?.() ?? layers.storageDestinations) drawStorageDestination(destination);
    for (const item of state.looseItems) drawLooseItem(item);
    if (state.girls) drawGirlsEncounter(context, { encounter: state.girls, time: state.animationTime,
      solids, furnitureItems: [...furniture, ...fixedFixtures], circularFog: true });
    const dinner = state.cottageCheese?.delivery;
    const potInUse = state.cottageCheese?.phase === 'delivering';
    if (state.james) drawJames(context, { james: state.james, items: state.looseItems, time: state.animationTime,
      carryingPot: potInUse && ['lift', 'carry', 'trip'].includes(dinner.phase),
      trip: kitchenTripAmount(dinner),
      drawItem: (item, targetContext) => drawItemToken(item, true, targetContext) });
    if (state.cats) drawCats(context, { system: state.cats, time: state.animationTime,
      furnitureItems: [...furniture, ...fixedFixtures] });
    if (state.lorna) drawLornaHousehold(context, { lorna: state.lorna, time: state.animationTime, spill: state.cottageCheese });
    if (potInUse) {
      const pot = dinnerPotPosition(dinner, state.james);
      drawCheesePot(context, pot.x, pot.y);
    }
    if (state.family) drawFamily(context, { family: state.family, time: state.animationTime, items: state.looseItems,
      controller: runtime.controllerActive,
      drawItem: (item, targetContext) => drawItemToken(item, true, targetContext) });
    drawBroichan();
    for (const cloud of state.legoChapter?.fog ?? state.fartFog ?? []) {
      drawStiltonFog(context, cloud);
      drawStiltonKaboom(context, cloud);
    }
    drawRetrievalGuidance(view);
    drawSniffPulse();
    drawCuddleCountdown(context, { encounter: state.girls, player: state.player, scale: view.scale });
    drawOverlay(metrics);
    const chapter = state.legoChapter;
    if (state.status !== 'playing' || !chapter) return;
    if (chapter.phase === 'hamper') {
      drawStiltonHamperChoice(context, { ...metrics, choice: chapter.hamperChoice, time: state.animationTime, controller: runtime.controllerActive });
    } else if (chapter.phase === 'eat') {
      drawStiltonFlight(context, { ...metrics, progress: chapter.progress, time: state.animationTime, flight: chapter.flight, controller: runtime.controllerActive });
    } else if (['return', 'retry', 'departing'].includes(chapter.phase)) {
      drawStiltonMeter(context, { ...metrics, phase: chapter.phase, progress: chapter.progress,
        time: state.animationTime,
        remaining: chapter.phase === 'return' ? chapter.returnRemaining : null,
        message: chapter.phase === 'retry'
          ? 'C at the hamper · try again' : chapter.waiting ? 'Waiting and wagging…' : 'Back to the girls!',
        controls: chapter.fartUnlocked ? 'F unlocked · T + WASD to sweep' : 'The first fart is automatic · F locked' });
      if (chapter.phase === 'return') drawStiltonFinalCountdown(context, { ...metrics, remaining: chapter.returnRemaining });
    }
  }

  return {
    withWorldTransform, fillRectShape, drawFloor, drawWalls,
    drawWindowsAndDoors, fixtureColor, furnitureColor, drawFixtureDetail,
    drawStaticEntities, drawConcealmentZones, drawLabels, drawRestrictedWing, drawJamesSight,
    drawStorageDestination, drawItemToken, drawCarriedItemIcon, drawLooseItem,
    drawSniffPulse, drawStunStars, drawBroichan, drawOverlay,
    draw,
  };
}
