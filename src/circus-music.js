export const CIRCUS_MUSIC = Object.freeze({
  title: 'Entrance of the Gladiators — electronic theme',
  performer: 'Kisses electronic arrangement of Julius Fučík',
  url: new URL('../assets/audio/entrance-of-the-gladiators-electronic.wav?v=3-running-tempo', import.meta.url).href,
  bassUrl: new URL('../assets/audio/entrance-of-the-gladiators-bass.wav?v=1', import.meta.url).href,
  volume: 0.32,
});

// Phase-aligned arrangements share one gain and one active looping source.
// Start on entry when autoplay is allowed; input can retry a blocked resume.
export function createCircusMusic({ createContext = () => {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AudioContext ? new AudioContext() : null;
}, fetchAudio = url => globalThis.fetch(url) } = {}) {
  let context, output, source;
  const buffers = new Map(), loading = new Map();
  let arrangement = 'full', restartPending = false;
  let enabled = true, muted = false, paused = false, offset = 0, startedAt = 0;
  const wanted = () => enabled && !muted && !paused;

  function reconcile() {
    const buffer = buffers.get(arrangement);
    const now = context?.currentTime ?? 0;
    if (source && (!wanted() || context.state !== 'running' || (buffer && (source.buffer !== buffer || restartPending)))) {
      offset = restartPending ? 0 : (offset + Math.max(0, now - startedAt)) % source.buffer.duration;
      source.stop(); source.disconnect(); source = null;
    }
    if (!source && wanted() && buffer && context?.state === 'running') {
      if (restartPending) offset = 0;
      source = context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      source.connect(output);
      startedAt = now;
      source.start(0, offset);
      restartPending = false;
    }
  }

  function loadArrangement(name) {
    if (buffers.has(name)) return Promise.resolve(buffers.get(name));
    if (!loading.has(name)) {
      const pending = Promise.resolve().then(() => fetchAudio(name === 'bass' ? CIRCUS_MUSIC.bassUrl : CIRCUS_MUSIC.url))
        .then(response => {
          if (!response.ok) throw new Error('Music unavailable');
          return response.arrayBuffer();
        }).then(bytes => context.decodeAudioData(bytes)).then(decoded => {
          buffers.set(name, decoded);
          reconcile();
          return decoded;
        }).finally(() => loading.delete(name));
      loading.set(name, pending);
    }
    return loading.get(name);
  }

  async function unlock() {
    if (!wanted()) return false;
    try {
      if (!context) {
        context = createContext();
        if (!context) return false;
        output = context.createGain(); output.gain.value = CIRCUS_MUSIC.volume;
        output.connect(context.destination);
        context.onstatechange = reconcile;
      }
      // Request resume immediately so retries can use a trusted input gesture.
      const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
      await Promise.all([resumed, Promise.allSettled(['bass', 'full'].map(loadArrangement))]);
      reconcile();
      return Boolean(source);
    } catch {
      // Keep gameplay usable; a later gesture can retry a failed load.
      return false;
    }
  }

  return {
    unlock,
    setEnabled(value) { enabled = Boolean(value); reconcile(); },
    setMuted(value) { muted = Boolean(value); reconcile(); },
    setPaused(value) { paused = Boolean(value); reconcile(); },
    setArrangement(value, { restart = false } = {}) {
      if (value !== 'bass' && value !== 'full') throw new RangeError('Music arrangement must be bass or full.');
      if (value === arrangement && !restart) return;
      arrangement = value;
      restartPending = restart;
      reconcile();
      if (context) void loadArrangement(value).catch(() => {});
    },
    get arrangement() { return arrangement; },
    get enabled() { return enabled; },
    get playing() { return Boolean(source); },
  };
}
