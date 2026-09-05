export const CAMERA_ZOOM_MIN = 0.65;
export const CAMERA_ZOOM_MAX = 2.25;
const TRACKPAD_ZOOM_SENSITIVITY = 0.006;

export function clampCameraZoom(value) {
  const zoom = Number(value);
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(CAMERA_ZOOM_MIN, Math.min(CAMERA_ZOOM_MAX, zoom));
}

export function cameraZoomFromScroll(currentZoom, deltaY) {
  return clampCameraZoom(currentZoom * Math.exp(-Number(deltaY || 0) * TRACKPAD_ZOOM_SENSITIVITY));
}
