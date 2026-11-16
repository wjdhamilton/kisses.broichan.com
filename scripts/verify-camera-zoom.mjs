import assert from "node:assert/strict";
import {
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  cameraZoomFromScroll,
  clampCameraZoom,
} from "../src/camera-zoom.js";
import { gameHarness } from './lib/game-harness.mjs';
import { JUMP_CONFIG } from '../src/broichan-jump.js';

assert.equal(clampCameraZoom(-10), CAMERA_ZOOM_MIN);
assert.equal(clampCameraZoom(10), CAMERA_ZOOM_MAX);
assert.equal(clampCameraZoom(Number.NaN), 1);
assert.ok(cameraZoomFromScroll(1, -10) > 1, "Sliding up must zoom in.");
assert.ok(cameraZoomFromScroll(1, 10) < 1, "Sliding down must zoom out.");

// Exercise the real camera transform, rather than merely its tuning values.
// Keep the fixture inside the house so its bounds do not mask follow timing.
const game = await gameHarness('?scenario=character');
function resetCamera(zoom = 1) {
  game.run(`state.status='playing';state.cameraCue=null;
    state.cameraZoom=${zoom};state.cameraStart={x:-1,y:-1};
    state.camera={x:world.width/2,y:world.height/2};
    Object.assign(state.player,state.camera);`);
}
function view(metrics) {
  return game.json(`viewFor(${JSON.stringify({ ...metrics, ratio: 1 })})`);
}
function playerOnScreen(transform) {
  const player = game.json('({x:state.player.x,y:state.player.y})');
  return { x: player.x * transform.scale + transform.offsetX,
    y: player.y * transform.scale + transform.offsetY };
}

for (const metrics of [{ width: 1000, height: 800 }, { width: 1280, height: 720 },
  { width: 390, height: 844 }]) {
  for (const direction of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]) {
    resetCamera();
    const initial = game.json('state.camera');
    const initialView = view(metrics);
    game.run(`state.player.x+=${direction.x * 5};state.player.y+=${direction.y * 5}`);
    view(metrics);
    assert.deepEqual(game.json('state.camera'), initial,
      'Small movements retain a stable view instead of rigidly centring Broichan.');
    // A quarter-screen walk used to remain inside the old dead zone. It must
    // now move the camera and leave at least a third of the view ahead.
    const travel = (direction.x ? metrics.width : metrics.height) / initialView.scale / 4;
    game.run(`state.player.x=${initial.x + direction.x * travel};
      state.player.y=${initial.y + direction.y * travel}`);
    const transform = view(metrics);
    const screen = playerOnScreen(transform);
    assert.notDeepEqual(game.json('state.camera'), initial, 'The wider margin starts tracking sooner.');
    const fraction = direction.x ? screen.x / metrics.width : screen.y / metrics.height;
    assert.ok(fraction >= 0.35 && fraction <= 0.65,
      `Broichan stays in the central 30% at ${metrics.width}×${metrics.height}.`);
    const available = direction.x > 0 ? metrics.width - screen.x
      : direction.x < 0 ? screen.x : direction.y > 0 ? metrics.height - screen.y : screen.y;
    assert.ok(available / transform.scale >= JUMP_CONFIG.maxDistance,
      'A full-length jump endpoint remains visible ahead at the follow threshold.');
  }
  for (const zoom of [CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX]) {
    resetCamera(zoom);
    game.run('state.player.x+=30;state.player.y+=30');
    const screen = playerOnScreen(view(metrics));
    assert.ok(Math.abs(screen.x - metrics.width / 2) < 1e-8);
    assert.ok(Math.abs(screen.y - metrics.height / 2) < 1e-8,
      'Non-default zoom retains the existing player-centred view.');
  }
}

const metrics = { width: 1000, height: 800 };
for (const [axis, edge] of [['x','low'],['x','high'],['y','low'],['y','high']]) {
  resetCamera();
  game.run(`state.player.${axis}=${edge==='low' ? 20 : `world.${axis==='x'?'width':'height'}-20`}`);
  const transform = view(metrics);
  const dimension = axis === 'x' ? metrics.width : metrics.height;
  const offset = axis === 'x' ? transform.offsetX : transform.offsetY;
  const extent = game.run(`world.${axis==='x'?'width':'height'}`);
  assert.ok(Math.abs((edge==='low' ? -offset/transform.scale : (dimension-offset)/transform.scale)-
    (edge==='low'?0:extent))<1e-8, 'Normal following preserves the existing world-edge clamp.');
}

resetCamera();
game.run('state.cameraCue={from:{x:400,y:500},target:{x:700,y:800},elapsed:1,panSeconds:1,holdSeconds:2}');
let transform=view(metrics);
assert.ok(Math.abs(700*transform.scale+transform.offsetX-metrics.width/2)<1e-8);
assert.ok(Math.abs(800*transform.scale+transform.offsetY-metrics.height/2)<1e-8,
  'Authored mission-camera cues keep priority over ordinary follow margins.');
game.run('state.cameraCue=null;state.status="opening";state.openingCamera={x:600,y:700}');
transform=view(metrics);
assert.ok(Math.abs(600*transform.scale+transform.offsetX-metrics.width/2)<1e-8);
assert.ok(Math.abs(700*transform.scale+transform.offsetY-metrics.height/2)<1e-8,
  'The opening camera keeps its authored framing.');

console.log('Camera zoom PASS: bounded scroll, wider follow margins and visible jump endpoints across desktop/portrait views, centred zoom, world bounds and authored cue priority.');
