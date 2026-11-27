import { moveFurnitureAgainstWalls, resizeFurnitureAgainstWalls, furnitureResizeHandles, resizeFurnitureFromHandle, furniturePlacement, canRotateFurnitureAgainstWalls } from './furniture-wall-collision.js?v=2-recessed-shelf';
import { furnitureBounds, furnitureOrigin, furnitureDimensions, containsFurniturePoint,
  placementLocked, canRotateFurniture, canEditJumpBlock, furnitureCatalogue, furnitureLocalPoint,
  constrainFurnitureOrigin, snapFurnitureToWalls } from './furniture-placements.js?v=118-christmas-tree';
import { UNITS_PER_CM } from './furniture-measurements.js?v=1-character-fart';

// The map and hit testing both use CSS pixels. Device-pixel ratio is applied only
// by the renderer; it must never enter a pointer-to-world conversion.
export function editorWorldPoint(point, bounds, view) {
  return { x: (point.x - bounds.left - view.offsetX) / view.scale,
    y: (point.y - bounds.top - view.offsetY) / view.scale };
}

export function mountFurnitureEditor({ document, window, canvas, baseline, store, onMode, onApply, getPlayView }) {
  const $ = selector => document.querySelector(selector);
  const playCanvasLabel = canvas.getAttribute?.('aria-label') ?? 'Overhead house map';
  const panel = $('#furniture-editor'), play = $('#furniture-play'), edit = $('#furniture-edit');
  const picker = $('#furniture-picker'), roomPicker = $('#furniture-room');
  const name = $('#furniture-name'), dimensions = $('#furniture-dimensions'), position = $('#furniture-position');
  const catRestControl = $('#furniture-cat-rest-control'), catRest = $('#furniture-cat-rest');
  const jumpBlockControl = $('#furniture-block-jump-control'), jumpBlock = $('#furniture-block-jump');
  const catRestHelp = $('#furniture-cat-rest-help');
  const undo = $('#furniture-undo'), redo = $('#furniture-redo'), apply = $('#furniture-apply'), discard = $('#furniture-discard');
  const rotationControls = $('#furniture-rotation-controls'), rotationInput = $('#furniture-rotation');
  const status = $('#furniture-save-status'), notice = $('#furniture-notice'), pending = $('#furniture-pending');
  const measureButton = $('#furniture-measure'), measureResult = $('#furniture-measure-result');
  let active = false, selectedId = null, drag = null, space = false, nudgeKeys = new Set();
  let measuring = false, measureStart = null, measureEnd = null, measurePreview = null;
  let camera = { x: 960, y: 1005, scale: 1 }, lastView = null;
  const items = () => store.items();
  const selected = () => items().find(item => item.id === selectedId);
  const number = value => Number(value.toFixed(2)).toLocaleString('en-GB', { maximumFractionDigits: 2 });
  const rect = () => canvas.getBoundingClientRect();
  const view = () => ({ scale: camera.scale, offsetX: rect().width / 2 - camera.x * camera.scale,
    offsetY: rect().height / 2 - camera.y * camera.scale });
  const worldPoint = event => editorWorldPoint({ x: event.clientX, y: event.clientY }, rect(), view());
  const option = (value, label) => { const el = document.createElement('option'); el.value = value; el.textContent = label; return el; };
  const pickerOptions = new Map();
  picker.append(option('', 'Select a piece…'));
  for (const item of items().sort((a, b) => (a.planId ?? `ZZ${a.label}`).localeCompare(b.planId ?? `ZZ${b.label}`))) {
    const baseLabel = `${item.planId ? `${item.planId} · ` : ''}${item.label}${placementLocked(item) ? ' (locked)' : ''}`;
    const itemOption = option(item.id, baseLabel);
    pickerOptions.set(item.id, { element: itemOption, baseLabel });
    picker.append(itemOption);
  }
  roomPicker.append(option('', 'Jump to a room…'));
  const originalItems = new Map(furnitureCatalogue(baseline).map(item => [item.id, item]));
  const rooms = baseline.layers.architecture.floorZones;
  const { width, height } = baseline.world, margin = Math.max(width, height);
  const walls = [...baseline.layers.architecture.wallSegments, ...baseline.layers.architecture.columns,
    ...[
      { x: -margin, y: -margin, width: margin, height: height + 2 * margin },
      { x: width, y: -margin, width: margin, height: height + 2 * margin },
      { x: -margin, y: -margin, width: width + 2 * margin, height: margin },
      { x: -margin, y: height, width: width + 2 * margin, height: margin },
    ].map(rect => ({ rect }))];
  // F66's approved footprint sits across this wall. Treat the exterior side
  // as part of the wall for its drags and nudges, so even a saved shelf outside
  // can be pulled back in through the room face.
  const shelfMoveWalls = walls.map(wall => wall.id === 'kitchen-south-step'
    ? { ...wall, rect: { ...wall.rect, height: height + margin - wall.rect.y }, overlapExit: { x: 0, y: -1 } }
    : wall);
  for (const room of rooms) roomPicker.append(option(room.id, room.label));

  function refresh() {
    const item = selected();
    const draft = store.draft;
    const preferredCatFurniture = new Set(store.draftCatFurnitureIds);
    for (const [id, entry] of pickerOptions) {
      const catLabel = preferredCatFurniture.has(id) ? ' · cat rest' : '';
      const jumpLabel = draft[id]?.blocksJump ? ' · blocks jumps' : '';
      entry.element.textContent = entry.baseLabel + catLabel + jumpLabel;
    }
    picker.value = selectedId ?? '';
    name.textContent = item ? `${item.planId ? `${item.planId} · ` : ''}${item.label}` : 'Select furniture on the map';
    if (item) {
      const size = furnitureDimensions(item), origin = furnitureOrigin(item);
      const oldSize = furniturePlacement(originalItems.get(item.id)), newSize = furniturePlacement(item);
      const resized = newSize.width !== oldSize.width || newSize.height !== oldSize.height;
      dimensions.textContent = `${size.diameter != null ? `Ø ${number(size.diameter)}` : `${number(size.width)} × ${number(size.depth)}`} cm · ${resized ? 'draft size' : size.measured ? 'supplied size' : 'current footprint'}\n${placementLocked(item) ? 'Architectural marker · locked' : `Drag edge handles to resize · ${canRotateFurniture(item) ? 'rotation' : 'rotation locked'} (${item.rotationDegrees ?? 0}°)`}`;
      position.textContent = `Map position: ${number(origin.x / UNITS_PER_CM)}, ${number(origin.y / UNITS_PER_CM)} cm`;
    } else {
      dimensions.textContent = 'Click a piece or choose its F-number above.';
      position.textContent = '';
    }
    const eligibleCatRest = !!item && store.eligibleCatFurnitureIds.includes(item.id);
    catRestControl.hidden = !item;
    catRestHelp.hidden = !item;
    catRest.disabled = !eligibleCatRest;
    catRest.checked = eligibleCatRest && preferredCatFurniture.has(item.id);
    catRestHelp.textContent = eligibleCatRest
      ? 'Shared by Dusky, Columbo and Momo. Apply to playtest.'
      : item ? 'This item is not a configured cat resting surface.' : '';
    jumpBlockControl.hidden = !canEditJumpBlock(item);
    jumpBlock.disabled = jumpBlockControl.hidden;
    jumpBlock.checked = item?.blocksJump === true;
    rotationControls.hidden = !item || !canRotateFurniture(item) || placementLocked(item);
    if (item) rotationInput.value = String(item.rotationDegrees ?? 0);
    undo.disabled = !store.canUndo; redo.disabled = !store.canRedo;
    apply.disabled = !store.pending; discard.disabled = !store.pending;
    const count = Object.keys(draft).length;
    const catCount = store.draftCatFurnitureIds.length;
    const layoutStatus = store.isDefaultLayout ? 'Repository default layout'
      : count ? `${count} edited piece${count === 1 ? '' : 's'}` : 'Original starting layout';
    status.textContent = store.storageError || `${store.isDefault ? 'Repository default' : layoutStatus}${store.eligibleCatFurnitureIds.length ? ` · ${catCount} cat resting spot${catCount === 1 ? '' : 's'}` : ''} · ${store.pending ? 'pending Apply' : 'in play'}${store.restored ? ' · saved locally' : ''}`;
    status.classList.toggle('save-error', !!store.storageError);
    pending.textContent = store.pending ? 'Draft pending' : Object.keys(store.applied).length ? 'Applied layout' : '';
  }
  store.subscribe(refresh);

  const mapCursor = () => measuring ? 'crosshair' : active ? 'grab' : '';

  function refreshMeasurement() {
    measureButton.setAttribute('aria-pressed', String(measuring));
    measureResult.hidden = !measuring;
    if (measureEnd) {
      const eastWest = Math.abs(measureEnd.x - measureStart.x) / UNITS_PER_CM;
      const northSouth = Math.abs(measureEnd.y - measureStart.y) / UNITS_PER_CM;
      measureResult.textContent = `East–west ${number(eastWest)} cm · North–south ${number(northSouth)} cm\nStraight line ${number(Math.hypot(eastWest, northSouth))} cm`;
    } else {
      measureResult.textContent = measureStart ? 'Pick the second point.' : 'Pick two points. Nearby edges snap. Hold Alt to place freely.';
    }
  }

  function setMeasuring(next) {
    measuring = next;
    measureStart = measureEnd = measurePreview = null;
    canvas.style.cursor = mapCursor();
    refreshMeasurement();
  }

  function measurementPoint(point, freePlacement) {
    if (freePlacement) return point;
    const uv = [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 1, v: 1 }, { u: 0, v: 1 }];
    const outlines = [
      ...baseline.layers.architecture.wallSegments, ...baseline.layers.architecture.columns,
      ...items().filter(item => item.rect),
    ].map(item => uv.map(local => furnitureLocalPoint(item, local)));
    let closestCorner = null, closestEdge = point;
    let cornerDistance = 5 / camera.scale, edgeDistance = 8 / camera.scale;
    for (const outline of outlines) {
      for (const [index, a] of outline.entries()) {
        const distance = Math.hypot(point.x - a.x, point.y - a.y);
        if (distance < cornerDistance) { closestCorner = a; cornerDistance = distance; }
        const b = outline[(index + 1) % outline.length];
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
        const edge = { x: a.x + t * dx, y: a.y + t * dy };
        const gap = Math.hypot(point.x - edge.x, point.y - edge.y);
        if (gap < edgeDistance) { closestEdge = edge; edgeDistance = gap; }
      }
    }
    return closestCorner ?? closestEdge;
  }

  function finishGesture(cancel = false) {
    if (cancel) store.cancel(); else store.commit();
    if (drag && canvas.hasPointerCapture?.(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
    drag = null; nudgeKeys.clear(); canvas.style.cursor = mapCursor();
  }
  function setMode(next) {
    if (active === next) return;
    finishGesture();
    if (next) {
      const current = getPlayView(), r = rect();
      camera = { x: (r.width / 2 - current.offsetX) / current.scale,
        y: (r.height / 2 - current.offsetY) / current.scale, scale: current.scale };
    }
    active = next; space = false;
    document.body.classList.toggle('editing-furniture', active);
    panel.hidden = !active;
    play.setAttribute('aria-pressed', String(!active)); edit.setAttribute('aria-pressed', String(active));
    setMeasuring(false);
    canvas.setAttribute('aria-label', active ? 'Furniture map. Click and drag furniture; arrow keys nudge; drag empty floor or use WASD to pan; scroll to zoom.' : playCanvasLabel);
    onMode(active); refresh(); canvas.focus({ preventScroll: true });
  }
  function select(id, focus = false) {
    finishGesture(); selectedId = id || null; notice.textContent = ''; refresh();
    if (focus && selected()) {
      const b = furnitureBounds(selected()); camera.x = b.x + b.width / 2; camera.y = b.y + b.height / 2;
      camera.scale = Math.max(camera.scale, 1);
    }
    canvas.focus({ preventScroll: true });
  }
  function fit(bounds) {
    finishGesture();
    const r = rect(); camera.x = bounds.x + bounds.width / 2; camera.y = bounds.y + bounds.height / 2;
    camera.scale = Math.max(0.12, Math.min(3.5, (r.width - 64) / bounds.width, (r.height - 140) / bounds.height));
  }
  function zoom(factor, anchor = { x: rect().left + rect().width / 2, y: rect().top + rect().height / 2 }) {
    // Finish any drag before changing its coordinate frame.
    finishGesture();
    const before = editorWorldPoint(anchor, rect(), view());
    camera.scale = Math.min(4, Math.max(0.12, camera.scale * factor));
    const after = editorWorldPoint(anchor, rect(), view());
    camera.x += before.x - after.x; camera.y += before.y - after.y;
  }
  function moveOrigin(item, origin, snap = false) {
    let next = origin;
    if (snap) next = snapFurnitureToWalls(item, next, baseline.layers.architecture.wallSegments, 8 / camera.scale);
    next = constrainFurnitureOrigin(item, next, baseline.world);
    // Sweep from the last accepted position. A rejected cursor position must
    // never become the start of the next collision check.
    const current = items().find(candidate => candidate.id === item.id);
    const allowed = moveFurnitureAgainstWalls(current, next, item.id === 'bathroom-south-shelves' ? shelfMoveWalls : walls);
    const message = Math.hypot(allowed.x - next.x, allowed.y - next.y) > 1e-6
      ? 'Wall reached — move along it or through a clear opening.' : '';
    if (notice.textContent !== message) notice.textContent = message;
    store.preview(item.id, allowed);
  }
  function rotateSelected(degrees) {
    finishGesture();
    const item = selected();
    if (!item || !canRotateFurniture(item) || !Number.isFinite(degrees)) { refresh(); return; }
    const angle = ((degrees % 360) + 360) % 360;
    if (!canRotateFurnitureAgainstWalls(item, angle, walls)) {
      notice.textContent = 'Not enough space to rotate here. Move the piece away from the wall first.';
      refresh(); return;
    }
    store.begin(); store.preview(item.id, { ...furnitureOrigin(item), rotationDegrees: angle }); store.commit();
    notice.textContent = '';
  }
  $('#furniture-rotate-left').addEventListener('click', () => rotateSelected((selected()?.rotationDegrees ?? 0) - 90));
  $('#furniture-rotate-right').addEventListener('click', () => rotateSelected((selected()?.rotationDegrees ?? 0) + 90));
  rotationInput.addEventListener('change', () => rotateSelected(Number(rotationInput.value)));
  const command = fn => () => { finishGesture(); notice.textContent = ''; fn(); refresh(); };
  play.addEventListener('click', () => setMode(false));
  edit.addEventListener('click', () => setMode(true));
  measureButton.addEventListener('click', () => {
    finishGesture();
    setMeasuring(!measuring);
    canvas.focus({ preventScroll: true });
  });
  picker.addEventListener('change', () => select(picker.value, true));
  catRest.addEventListener('change', () => {
    finishGesture(); notice.textContent = '';
    try { store.setCatFurniturePreferred(selectedId, catRest.checked); }
    catch (error) { notice.textContent = error.message; }
    refresh();
  });
  jumpBlock.addEventListener('change', () => {
    finishGesture(); notice.textContent = '';
    try { store.setFurnitureBlocksJump(selectedId, jumpBlock.checked); }
    catch (error) { notice.textContent = error.message; }
    refresh();
  });
  roomPicker.addEventListener('change', () => {
    const room = rooms.find(r => r.id === roomPicker.value);
    if (room) fit(room.rect);
    roomPicker.value = '';
  });
  $('#furniture-fit').addEventListener('click', () => fit({ x: 0, y: 0, ...baseline.world }));
  $('#furniture-zoom-in').addEventListener('click', () => zoom(1.25));
  $('#furniture-zoom-out').addEventListener('click', () => zoom(0.8));
  undo.addEventListener('click', command(() => store.undo()));
  redo.addEventListener('click', command(() => store.redo()));
  discard.addEventListener('click', command(() => store.discard()));
  $('#furniture-baseline').addEventListener('click', command(() => store.replace({})));
  $('#furniture-default').addEventListener('click', command(() => store.restoreDefaults()));
  apply.addEventListener('click', command(() => { const placements = store.apply(); onApply(placements); setMode(false); }));
  $('#furniture-export').addEventListener('click', command(() => {
    const json = store.export();
    $('#furniture-export-json').value = json;
    $('#furniture-export-text').hidden = false;
    const blob = new window.Blob([json], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'kisses-furniture-placements.json'; link.click();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    notice.textContent = 'Draft exported. Keep this file to incorporate the arrangement into the game.';
  }));
  const fileInput = $('#furniture-import-file');
  $('#furniture-import').addEventListener('click', () => { finishGesture(); fileInput.click(); });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]; if (!file) return;
    try {
      if (file.size > 200000) throw new Error('This file is too large for a furniture placement file.');
      store.import(await file.text());
      notice.textContent = 'Imported into the draft. Apply to playtest. Undo restores your previous draft.';
    } catch (error) { notice.textContent = `Import failed: ${error.message}`; }
    fileInput.value = ''; refresh();
  });

  canvas.addEventListener('pointerdown', event => {
    if (!active || ![0, 1].includes(event.button) || drag) return;
    event.preventDefault(); canvas.focus({ preventScroll: true }); finishGesture();
    const point = worldPoint(event);
    if (measuring && !space && event.button === 0) {
      const anchor = measurementPoint(point, event.altKey);
      if (!measureStart || measureEnd) {
        measureStart = anchor;
        measureEnd = measurePreview = null;
      } else measureEnd = anchor;
      refreshMeasurement();
      return;
    }
    // Match the drawing order: rugs below fixtures, then freestanding pieces.
    const all = items(), movableIds = new Set(baseline.layers.furniture.map(item => item.id));
    const ordered = [...all.filter(i => i.kind === 'rug'), ...all.filter(i => !movableIds.has(i.id)),
      ...all.filter(i => movableIds.has(i.id) && i.kind !== 'rug')];
    const selection = selected();
    const handle = space || event.button === 1 || !selection || placementLocked(selection) ? null
      : furnitureResizeHandles(selection).find(h => Math.hypot(point.x - h.x, point.y - h.y) <= 9 / camera.scale);
    const hit = handle ? selection : space || event.button === 1 ? null : ordered.reverse().find(i => containsFurniturePoint(i, point));
    if (hit) { selectedId = hit.id; refresh(); }
    const pan = !hit || placementLocked(hit);
    drag = { pointerId: event.pointerId, pan, handle: handle?.edge, item: hit, origin: hit && furnitureOrigin(hit),
      camera: { ...camera }, clientX: event.clientX, clientY: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId); canvas.style.cursor = pan ? 'grabbing' : 'move';
  });
  canvas.addEventListener('pointermove', event => {
    if (active && measuring && measureStart && !measureEnd && !drag) {
      measurePreview = measurementPoint(worldPoint(event), event.altKey);
    }
    if (!active || !drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.clientX, dy = event.clientY - drag.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    if (!drag.moved && !drag.pan) store.begin();
    drag.moved = true;
    if (drag.pan) {
      camera.x = drag.camera.x - dx / camera.scale; camera.y = drag.camera.y - dy / camera.scale;
    } else if (drag.handle) {
      const target = resizeFurnitureFromHandle(drag.item, drag.handle, { x: dx / camera.scale, y: dy / camera.scale });
      const current = items().find(item => item.id === drag.item.id);
      const allowed = resizeFurnitureAgainstWalls(current, target, walls);
      const message = Math.abs(allowed.width - target.width) + Math.abs(allowed.height - target.height) > 1e-6
        ? 'Wall reached — this edge cannot stretch farther.' : '';
      if (notice.textContent !== message) notice.textContent = message;
      store.preview(drag.item.id, allowed);
    } else {
      moveOrigin(drag.item, { x: drag.origin.x + dx / camera.scale, y: drag.origin.y + dy / camera.scale }, $('#furniture-snap').checked);
    }
  });
  canvas.addEventListener('pointerup', event => { if (drag?.pointerId === event.pointerId) finishGesture(); });
  canvas.addEventListener('pointercancel', event => { if (drag?.pointerId === event.pointerId) finishGesture(true); });
  canvas.addEventListener('lostpointercapture', () => { if (drag) finishGesture(true); });
  canvas.addEventListener('pointerleave', () => { measurePreview = null; });
  canvas.addEventListener('wheel', event => {
    if (!active) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect().height : 1);
    zoom(Math.exp(-pixels * 0.003), { x: event.clientX, y: event.clientY });
  }, { passive: false });
  window.addEventListener('keydown', event => {
    if (!active) return;
    const key = event.key.toLowerCase();
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return;
    if (event.code === 'Space') {
      if (event.target?.tagName !== 'BUTTON') { event.preventDefault(); space = true; }
      return;
    }
    if (event.metaKey || event.ctrlKey) {
      if (key === 'z' || key === 'y') {
        event.preventDefault(); finishGesture();
        if (key === 'y' || event.shiftKey) store.redo(); else store.undo();
      }
      return;
    }
    if (key === 'escape') {
      event.preventDefault();
      if (drag || nudgeKeys.size) finishGesture(true);
      else if (measuring) setMeasuring(Boolean(measureStart));
      else select(null);
      return;
    }
    const direction = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (direction) {
      event.preventDefault(); if (drag || measuring) return;
      const item = selected(); if (!item || placementLocked(item)) return;
      if (!nudgeKeys.size) store.begin(); nudgeKeys.add(key);
      const origin = furnitureOrigin(item), step = (event.shiftKey ? 10 : 1) * UNITS_PER_CM;
      moveOrigin(item, { x: origin.x + direction[0] * step, y: origin.y + direction[1] * step });
      return;
    }
    const pan = { a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[key];
    if (pan) { event.preventDefault(); finishGesture(); camera.x += pan[0] * 50 / camera.scale; camera.y += pan[1] * 50 / camera.scale; }
    if (key === '+' || key === '=') { event.preventDefault(); zoom(1.2); }
    if (key === '-') { event.preventDefault(); zoom(1 / 1.2); }
  });
  window.addEventListener('keyup', event => {
    if (!active) return;
    if (event.code === 'Space') space = false;
    nudgeKeys.delete(event.key.toLowerCase());
    if (!nudgeKeys.size && !drag) store.commit();
  });
  window.addEventListener('blur', () => { if (active) finishGesture(); space = false; });

  refresh(); refreshMeasurement();
  return {
    setMode,
    viewFor(metrics) {
      lastView = { scale: camera.scale, offsetX: metrics.width / 2 - camera.x * camera.scale,
        offsetY: metrics.height / 2 - camera.y * camera.scale };
      $('#furniture-zoom').textContent = `${Math.round(camera.scale * 100)}%`;
      return lastView;
    },
    draw(context) {
      const scale = lastView?.scale ?? camera.scale;
      for (const item of items()) {
        const selected = item.id === selectedId, b = furnitureBounds(item);
        if (selected) {
          context.save(); context.strokeStyle = '#ffe39a'; context.fillStyle = '#ffe39a22'; context.lineWidth = 2 / scale;
          context.fillRect(b.x, b.y, b.width, b.height); context.strokeRect(b.x, b.y, b.width, b.height); context.restore();
        }
        if (selected || (item.planId && scale > 0.65)) {
          context.save(); context.font = `700 ${11 / scale}px system-ui`; context.textAlign = 'center'; context.textBaseline = 'middle';
          const x = b.x + b.width / 2, y = selected ? b.y - 12 / scale : b.y + b.height / 2;
          const label = item.planId ?? item.kind.toUpperCase(), width = context.measureText(label).width + 10 / scale;
          context.fillStyle = selected ? '#ffe39a' : '#142535dd'; context.fillRect(x - width / 2, y - 8 / scale, width, 16 / scale);
          context.fillStyle = selected ? '#182330' : '#eef7ff'; context.fillText(label, x, y); context.restore();
        }
      }
      const item = selected();
      if (item && !measuring && !placementLocked(item)) for (const handle of furnitureResizeHandles(item)) {
        context.save(); context.fillStyle = '#fff7df'; context.strokeStyle = '#263e54'; context.lineWidth = 1.5 / scale;
        context.fillRect(handle.x - 4 / scale, handle.y - 4 / scale, 8 / scale, 8 / scale);
        context.strokeRect(handle.x - 4 / scale, handle.y - 4 / scale, 8 / scale, 8 / scale); context.restore();
      }
      if (measureStart) {
        const end = measureEnd ?? measurePreview;
        context.save();
        if (end) {
          context.beginPath();
          context.moveTo(measureStart.x, measureStart.y);
          context.lineTo(end.x, end.y);
          context.strokeStyle = '#14212f';
          context.lineWidth = 5 / scale;
          context.stroke();
          context.strokeStyle = '#ffdf85';
          context.lineWidth = 2 / scale;
          context.stroke();
        }
        for (const point of end ? [measureStart, end] : [measureStart]) {
          context.beginPath();
          context.arc(point.x, point.y, 4 / scale, 0, Math.PI * 2);
          context.fillStyle = '#ffdf85'; context.fill();
          context.strokeStyle = '#14212f'; context.lineWidth = 1.5 / scale; context.stroke();
        }
        context.restore();
      }
    },
  };
}
