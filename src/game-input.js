import { cameraZoomFromScroll } from './camera-zoom.js?v=2-player-centred';

const hamperKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'c', 'e']);
const flightKeys = new Set(['w', 's', 'arrowup', 'arrowdown']);

// Bind browser controls once; getters keep reset/layout state live.
export function mountGameInput(runtime) {
  const {
    window, document, canvas, controlsPanel, heldKeys, movementPresses, actionButtons, soundToggle,
    restartButton, dropButton, debugTimerToggle, woodFrictionInput, tuning, jamesToleranceSecondsInput,
    lornaEnabledInput, controlsToggle, controlsClose, infoToggle, missionHintButton,
    beginPlayerJump, useDogAction, cancelDogActionPress,
    performCharacterAction, normaliseKey, beginMovementPress, resetGame, dropCarriedItem,
    setControlsOpen, toggleInfoPanels, endMovementPress, cancelCharacterAction, setCameraZoom,
    clearMovementKeys, cancelTapSteps, choir, broichanCall, toggleCharacterSound, toggleDebugTimer,
    saveTuning, updateHud, setJamesToleranceSeconds, setLornaEnabled, requestMissionHint,
  } = runtime;

  for (const label of document.querySelectorAll('[data-hoover-key]')) label.textContent = runtime.barkKey.toUpperCase();

  window.addEventListener("keydown", (event) => {
    if (runtime.editingFurniture || runtime.storyPaused || document.hidden) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const lowerKey = event.key.toLowerCase();
    const phase = runtime.state.legoChapter?.phase;
    if (controlsPanel.hidden && phase === 'hamper' && hamperKeys.has(lowerKey)) {
      event.preventDefault();
      if (!event.repeat) runtime.chooseHamperItem(lowerKey);
      return;
    }
    if (controlsPanel.hidden && phase === 'eat' && flightKeys.has(lowerKey)) {
      event.preventDefault();
      if (!event.repeat && !heldKeys.has(lowerKey)) {
        heldKeys.add(lowerKey);
        runtime.startStiltonLump();
      }
      return;
    }
    // During play, Space always belongs to Broichan, including when the help
    // button still has keyboard focus. Suppress the browser's button click.
    if (event.code === "Space" && controlsPanel.hidden) {
      event.preventDefault();
      const alreadyHeld = heldKeys.has('space');
      heldKeys.add('space');
      if (!event.repeat && !alreadyHeld) beginPlayerJump();
      return;
    }
    if (event.key.toLowerCase() === 'c' && controlsPanel.hidden) {
      event.preventDefault();
      const alreadyHeld = heldKeys.has('c');
      if (event.repeat && !alreadyHeld) return;
      heldKeys.add('c');
      if (!event.repeat && !alreadyHeld && !runtime.controllerSniffHeld) useDogAction();
      return;
    }
    // Native form keys are appropriate only while the settings are visible.
    if (!controlsPanel.hidden && ((["INPUT", "SELECT", "TEXTAREA"].includes(event.target?.tagName) &&
         !["h", "escape"].includes(event.key.toLowerCase())) ||
        (event.code === "Space" && event.target?.tagName === "BUTTON"))) return;
    if (lowerKey === runtime.barkKey && controlsPanel.hidden) {
      event.preventDefault();
      if (!event.repeat && !heldKeys.has(lowerKey)) {
        heldKeys.add(lowerKey);
        performCharacterAction('bark');
      }
      return;
    }
    const actionKind = { b: "bumtache", t: "sweep", f: "fart" }[event.key.toLowerCase()];
    if (actionKind) {
      event.preventDefault();
      if (!event.repeat) {
        if (actionKind === "sweep" && controlsPanel.hidden) heldKeys.add('t');
        performCharacterAction(actionKind, { held: actionKind === "sweep" });
      }
      return;
    }
    const key = normaliseKey(event.key);
    if (event.key === "Shift") {
      event.preventDefault();
      heldKeys.add("shift");
      for (const press of movementPresses.values()) press.eligible = false;
    }
    if (key) {
      event.preventDefault();
      beginMovementPress(key);
    }
    if (event.key.toLowerCase() === "r" && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (!event.repeat) resetGame();
    }
    if (event.key.toLowerCase() === "q") {
      event.preventDefault();
      if (!event.repeat) dropCarriedItem();
    }
    if (event.key.toLowerCase() === "h") {
      event.preventDefault();
      if (!event.repeat) setControlsOpen(controlsPanel.hidden);
    }
    if (event.key.toLowerCase() === "i") {
      event.preventDefault();
      if (!event.repeat) toggleInfoPanels();
    }
    if (event.key === "Escape") setControlsOpen(false);
  });

  window.addEventListener("keyup", (event) => {
    if (event.key.toLowerCase() === runtime.barkKey) {
      heldKeys.delete(runtime.barkKey);
      return;
    }
    if (runtime.state.legoChapter?.phase === 'eat' && flightKeys.has(event.key.toLowerCase())) {
      heldKeys.delete(event.key.toLowerCase());
      return;
    }
    if (event.code === "Space" || event.key.toLowerCase() === 'c') {
      if (!runtime.editingFurniture && !runtime.storyPaused && controlsPanel.hidden
        && !event.altKey && !event.ctrlKey && !event.metaKey) event.preventDefault();
      heldKeys.delete(event.code === 'Space' ? 'space' : 'c');
      if (event.key.toLowerCase() === 'c' && !runtime.controllerSniffHeld) cancelDogActionPress();
      return;
    }
    if (runtime.editingFurniture || runtime.storyPaused) return;
    if (event.key.toLowerCase() === "t") {
      heldKeys.delete('t');
      if (!runtime.controllerSweepHeld && runtime.state.player.action?.kind === "sweep" && runtime.state.player.action.held) {
        event.preventDefault();
        cancelCharacterAction();
      }
    }
    const key = normaliseKey(event.key);
    if (event.key === "Shift") heldKeys.delete("shift");
    if (key) {
      endMovementPress(key);
    }
  });

  canvas.addEventListener("wheel", (event) => {
    if (runtime.editingFurniture || runtime.storyPaused || !controlsPanel.hidden) return;
    event.preventDefault();
    setCameraZoom(cameraZoomFromScroll(runtime.state.cameraZoom, event.deltaY));
  }, { passive: false });

  window.addEventListener("blur", () => {
    heldKeys.delete('space');
    heldKeys.delete('c');
    cancelDogActionPress();
    if (runtime.editingFurniture) return;
    clearMovementKeys();
    cancelTapSteps();
    cancelCharacterAction();
    choir.stop();
    broichanCall.stop();
    runtime.stiltonAudio?.stop();
  });
  for (const button of actionButtons) {
    button.addEventListener("click", () => {
      performCharacterAction(button.dataset.dogAction);
      button.blur();
    });
  }
  soundToggle.addEventListener("click", toggleCharacterSound);
  restartButton.addEventListener("click", resetGame);
  dropButton.addEventListener("click", dropCarriedItem);
  debugTimerToggle.addEventListener("click", toggleDebugTimer);
  woodFrictionInput.addEventListener("input", () => {
    const value = Number(woodFrictionInput.value);
    if (!Number.isFinite(value)) return;
    tuning.woodFriction = Math.max(0.25, Math.min(6, value));
    saveTuning();
    updateHud();
  });
  jamesToleranceSecondsInput.addEventListener("change", () => setJamesToleranceSeconds(Number(jamesToleranceSecondsInput.value)));
  lornaEnabledInput.addEventListener("change", () => setLornaEnabled(lornaEnabledInput.checked));
  controlsToggle.addEventListener("click", () => setControlsOpen(controlsPanel.hidden));
  controlsClose.addEventListener("click", () => setControlsOpen(false));
  infoToggle.addEventListener("click", toggleInfoPanels);
  missionHintButton.addEventListener("click", requestMissionHint);

  for (const button of document.querySelectorAll(".move-button")) {
    const key = button.dataset.key;
    const press = (event) => {
      event.preventDefault();
      if (runtime.storyPaused) return;
      beginMovementPress(key);
      button.setPointerCapture?.(event.pointerId);
    };
    const release = (event) => {
      event.preventDefault();
      endMovementPress(key, event.type === "pointerup");
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
    // Pointer controls share immediate walking and release-only tap detection.
  }

}
