export const CIRCUS_MUSIC = Object.freeze({
  title: 'Entrance of the Gladiators — electronic theme',
  performer: 'Kisses electronic arrangement of Julius Fučík',
  url: new URL('../assets/audio/entrance-of-the-gladiators-electronic.wav?v=3-running-tempo', import.meta.url).href,
  volume: 0.32,
});

// One decoded buffer and one looping source, independent of game resets/fps.
// Context creation/resume happen only inside an input gesture.
export function createCircusMusic({ createContext = () => {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AudioContext ? new AudioContext() : null;
}, fetchAudio = url => globalThis.fetch(url) } = {}) {
  let context, output, buffer, loading, source;
  let enabled = true, muted = false, paused = false, offset = 0, startedAt = 0;
  const wanted = () => enabled && !muted && !paused;

  function reconcile() {
    if (source && (!wanted() || context.state !== 'running')) {
      offset = (offset + Math.max(0, context.currentTime - startedAt)) % buffer.duration;
      source.stop(); source.disconnect(); source = null;
    }
    if (!source && wanted() && buffer && context?.state === 'running') {
      source = context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      source.connect(output);
      startedAt = context.currentTime;
      source.start(0, offset);
    }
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
      // Resume now, before awaiting fetch/decode loses the trusted gesture.
      const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
      loading ??= fetchAudio(CIRCUS_MUSIC.url).then(response => {
        if (!response.ok) throw new Error('Music unavailable');
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes)).then(decoded => { buffer = decoded; });
      await Promise.all([resumed, loading]);
      reconcile();
      return Boolean(source);
    } catch {
      // Keep gameplay usable; a later gesture can retry a failed load.
      loading = null;
      return false;
    }
  }

  return {
    unlock,
    setEnabled(value) { enabled = Boolean(value); reconcile(); },
    setMuted(value) { muted = Boolean(value); reconcile(); },
    setPaused(value) { paused = Boolean(value); reconcile(); },
    get enabled() { return enabled; },
    get playing() { return Boolean(source); },
  };
}
