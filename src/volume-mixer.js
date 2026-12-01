import { STILTON_SOUND } from './stilton-audio.js?v=20-volume-mixer';

const STORAGE_KEY = 'kisses-audio-mix-v1';
const DEFAULT_LEVELS = Object.freeze({
  master: 100,
  music: 100,
  effects: 100,
  pant: Math.round(STILTON_SOUND.pantVolume * 100),
  fart: Math.round(STILTON_SOUND.fartVolume * 100),
});
const PREVIEW_SECONDS = { music: 6, pant: 5, fart: STILTON_SOUND.fartDuration };

function loadLevels(storage) {
  const levels = { ...DEFAULT_LEVELS };
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
    for (const key of Object.keys(levels)) {
      if (Number.isFinite(saved?.[key])) levels[key] = Math.max(0, Math.min(100, Math.round(saved[key])));
    }
  } catch { /* Unavailable storage leaves the factory settings in place. */ }
  return levels;
}

export function mountVolumeMixer({ document, storage, music, effects, choir, dog, toggleMute }) {
  const dialog = document.querySelector('#volume-mixer');
  const previewStatus = document.querySelector('#volume-mixer-preview-status');
  const saveStatus = document.querySelector('#volume-mixer-save-status');
  const mute = document.querySelector('#volume-mixer-mute');
  const previewButtons = [...dialog.querySelectorAll('[data-preview-sound]')];
  const fields = Object.keys(DEFAULT_LEVELS).map(key => ({
    key, input: document.querySelector(`#volume-${key}`), output: document.querySelector(`#volume-${key}-value`),
  }));
  let levels = loadLevels(storage);
  let preview = null, timer = null;

  function applyLevels() {
    const master = levels.master / 100;
    const effectsVolume = master * levels.effects / 100;
    music.setVolume(master * levels.music / 100);
    choir.setVolume(effectsVolume);
    dog.setVolume(effectsVolume);
    effects.setMix({ effects: effectsVolume, pant: levels.pant / 100, fart: levels.fart / 100 });
    for (const { key, input, output } of fields) {
      input.value = String(levels[key]);
      output.textContent = `${levels[key]}%`;
    }
  }

  function saveLevels() {
    try {
      if (!storage) throw new Error('Browser storage unavailable');
      storage.setItem(STORAGE_KEY, JSON.stringify(levels));
      saveStatus.textContent = 'Levels saved in this browser.';
    } catch {
      saveStatus.textContent = 'Levels apply until you reload this page.';
    }
  }

  function syncPreviewButtons() {
    mute.textContent = effects.muted ? 'Unmute sound' : 'Mute sound';
    for (const button of previewButtons) {
      const active = preview?.kind === button.dataset.previewSound;
      button.textContent = active ? 'Stop' : 'Play';
      button.setAttribute('aria-label', `${active ? 'Stop' : 'Play'} ${button.dataset.soundLabel}`);
      button.disabled = effects.muted;
    }
  }

  function stopPreview() {
    if (!preview) return;
    clearTimeout(timer);
    timer = null;
    if (preview.kind === 'music') music.setPreviewing(false);
    else effects.stop();
    preview = null;
    syncPreviewButtons();
  }

  async function togglePreview(kind) {
    if (effects.muted || !dialog.open || document.hidden) return;
    const alreadyPlaying = preview?.kind === kind;
    stopPreview();
    previewStatus.textContent = '';
    if (alreadyPlaying) return;
    const request = { kind };
    preview = request;
    syncPreviewButtons();
    if (kind === 'music') music.setPreviewing(true);
    const ready = await (kind === 'music' ? music.unlock() : effects.unlock([kind]));
    if (preview !== request || !dialog.open || document.hidden) return;
    const started = ready && (kind === 'music' || (kind === 'pant' ? effects.setPanting(true) : effects.fart()));
    if (!started) {
      stopPreview();
      previewStatus.textContent = 'Preview unavailable. Press Play to try again.';
      return;
    }
    timer = setTimeout(stopPreview, PREVIEW_SECONDS[kind] * 1000);
  }

  for (const { key, input } of fields) {
    input.addEventListener('input', () => {
      levels[key] = input.valueAsNumber;
      applyLevels();
      saveLevels();
    });
  }
  for (const button of previewButtons) {
    button.addEventListener('click', () => void togglePreview(button.dataset.previewSound));
  }
  for (const button of document.querySelectorAll('[data-open-volume-mixer]')) {
    button.addEventListener('click', () => {
      if (dialog.open) return;
      previewStatus.textContent = '';
      syncPreviewButtons();
      dialog.showModal();
    });
  }
  document.querySelector('#volume-mixer-reset').addEventListener('click', () => {
    levels = { ...DEFAULT_LEVELS };
    applyLevels();
    saveLevels();
  });
  mute.addEventListener('click', () => {
    stopPreview();
    toggleMute();
    previewStatus.textContent = '';
    syncPreviewButtons();
  });
  document.querySelector('#volume-mixer-close').addEventListener('click', () => {
    stopPreview();
    dialog.close();
  });
  dialog.addEventListener('close', stopPreview);
  dialog.addEventListener('cancel', stopPreview);
  // The native controls and Escape belong to this dialog while it is open.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('keyup', event => event.stopPropagation());
  applyLevels();
  return { get open() { return dialog.open; }, stopPreview };
}
