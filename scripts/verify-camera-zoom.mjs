import assert from "node:assert/strict";
import {
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  cameraZoomFromScroll,
  clampCameraZoom,
} from "../src/camera-zoom.js";

assert.equal(clampCameraZoom(-10), CAMERA_ZOOM_MIN);
assert.equal(clampCameraZoom(10), CAMERA_ZOOM_MAX);
assert.equal(clampCameraZoom(Number.NaN), 1);
assert.ok(cameraZoomFromScroll(1, -10) > 1, "Sliding up must zoom in.");
assert.ok(cameraZoomFromScroll(1, 10) < 1, "Sliding down must zoom out.");

console.log("Camera zoom PASS: bounded two-finger scroll direction.");
