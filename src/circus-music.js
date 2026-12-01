export const CIRCUS_MUSIC = Object.freeze({
  title: 'Entrance of the Gladiators — electronic theme',
  performer: 'Kisses electronic arrangement of Julius Fučík',
  url: new URL('../assets/audio/entrance-of-the-gladiators-electronic.wav?v=3-running-tempo', import.meta.url).href,
  bassUrl: new URL('../assets/audio/entrance-of-the-gladiators-bass.wav?v=2-c-figure', import.meta.url).href,
  volume: 0.32,
});

// The intro loops one bar. Both arrangements share the same playback gain.
export function createCircusMusic({ createContext = () => {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AudioContext ? new AudioContext() : null;
}, fetchAudio = url => globalThis.fetch(url) } = {}) {
  let context, output, source;
  let finishingIntro = null;
  const buffers = new Map(), loading = new Map();
  let arrangement = 'full', restartPending = false;
  let enabled = true, muted = false, paused = false, offset = 0, startedAt = 0;
  let previewing = false, volume = 1;
  const wanted = () => !muted && (previewing || (enabled && !paused));

  function reconcile() {
    const buffer = buffers.get(arrangement);
    const now = context?.currentTime ?? 0;
    const canPlay = wanted() && context?.state === 'running';
    let when = now;
    if (source && (!canPlay || (buffer && (source.buffer !== buffer || restartPending)))) {
      let position = offset + Math.max(0, now - startedAt);
      if (finishingIntro) {
        // A pause or a new game can interrupt the scheduled handoff.
        if (now < startedAt && arrangement === 'bass') position = now - finishingIntro.timelineStart;
        finishingIntro.node.stop(now);
        finishingIntro.node.disconnect();
        finishingIntro = null;
      }
      if (canPlay && restartPending && arrangement === 'full' && source.buffer === buffers.get('bass')) {
        const intro = source;
        const frame = Math.round(position * intro.buffer.sampleRate);
        const boundary = Math.ceil(frame / intro.buffer.length) * intro.buffer.duration;
        when += Math.max(0, boundary - position);
        finishingIntro = { node: intro, timelineStart: startedAt - offset };
        intro.onended = () => {
          intro.disconnect();
          if (finishingIntro?.node === intro) finishingIntro = null;
        };
        intro.stop(when);
      } else {
        source.stop(now);
        source.disconnect();
      }
      offset = restartPending ? 0 : position;
      source = null;
    }
    if (!source && canPlay && buffer) {
      if (restartPending) offset = 0;
      source = context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      source.connect(output);
      startedAt = when;
      source.start(when, offset % buffer.duration);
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
        output = context.createGain(); output.gain.value = CIRCUS_MUSIC.volume * volume;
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
    setPreviewing(value) { previewing = Boolean(value); reconcile(); },
    setVolume(value) {
      volume = value;
      if (output) output.gain.value = CIRCUS_MUSIC.volume * volume;
    },
    setArrangement(value, { restart = false } = {}) {
      if (value !== 'bass' && value !== 'full') throw new RangeError('Music arrangement must be bass or full.');
      if (value === arrangement && (!restart || (finishingIntro && context.currentTime < startedAt))) return;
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
