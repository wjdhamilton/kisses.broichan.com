// Recorded gameplay effects, with synthesized swallowing cues.
// No context is created before unlock(); loading never replays missed sounds.
export const STILTON_SOUND = Object.freeze({ fartDuration: 0.36, fartVolume: 0.92,
  fartUrl: new URL('../assets/audio/stilton-fart.wav?v=3-trump', import.meta.url).href,
  pantVolume: 0.29, pantUrl: new URL('../assets/audio/broichan-pant.wav?v=3-continuous', import.meta.url).href,
  tootDuration: 0.23, tootVolume: 0.45,
  tootUrl: new URL('../assets/audio/broichan-toot.wav?v=1-real-recording', import.meta.url).href,
  meowDuration: 1.325, meowVolume: 0.82,
  meowUrl: new URL('../assets/audio/cat-fart-meow.wav?v=1-real-recording', import.meta.url).href,
  gurgleDuration: 0.52, gurkDuration: 0.24, gurgleVolume: 0.2, gagDuration: 0.24, gagVolume: 0.19 });

const GIRL_CHASE_RECORDINGS = new Map([
  ['elizabeth', ['elizabethChase1', 'elizabethChase2']],
  ['julia', ['juliaChase1', 'juliaChase2']],
  ['lucy', ['lucyChase1', 'lucyChase2']],
]);
const GIRL_CHASE_VOLUME = 0.9;
const MASTER_WARNING_RECORDINGS = ['masterWarning1', 'masterWarning2'];
const MASTER_VOICE_VOLUME = 0.9;
const RECORDINGS = Object.freeze({
  fart: { url: STILTON_SOUND.fartUrl, volume: STILTON_SOUND.fartVolume },
  pant: { url: STILTON_SOUND.pantUrl, volume: STILTON_SOUND.pantVolume, loop: true },
  toot: { url: STILTON_SOUND.tootUrl, volume: STILTON_SOUND.tootVolume },
  meow: { url: STILTON_SOUND.meowUrl, volume: STILTON_SOUND.meowVolume },
  elizabethChase1: { url: new URL('../assets/audio/elizabeth-chase-1.wav', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'elizabeth' },
  elizabethChase2: { url: new URL('../assets/audio/elizabeth-chase-2.wav', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'elizabeth' },
  juliaChase1: { url: new URL('../assets/audio/julia-chase-1.wav', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'julia' },
  juliaChase2: { url: new URL('../assets/audio/julia-chase-2.wav?v=2-natural', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'julia' },
  lucyChase1: { url: new URL('../assets/audio/lucy-chase-1.wav', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'lucy' },
  lucyChase2: { url: new URL('../assets/audio/lucy-chase-2.wav', import.meta.url).href, volume: GIRL_CHASE_VOLUME, speaker: 'lucy' },
  masterWarning1: { url: new URL('../assets/audio/master-warning-1.wav', import.meta.url).href, volume: MASTER_VOICE_VOLUME, speaker: 'master' },
  masterWarning2: { url: new URL('../assets/audio/master-warning-2.wav', import.meta.url).href, volume: MASTER_VOICE_VOLUME, speaker: 'master' },
  masterGoodDog: { url: new URL('../assets/audio/master-good-dog.wav', import.meta.url).href, volume: MASTER_VOICE_VOLUME, speaker: 'master' },
  masterQuestion: { url: new URL('../assets/audio/master-what-do-you-want.wav', import.meta.url).href, volume: MASTER_VOICE_VOLUME, speaker: 'master' },
});

export function createStiltonAudio({ fetchAudio = url => globalThis.fetch(url), random = Math.random } = {}) {
  let context = null, muted = false;
  let effectsVolume = 1;
  let pantVolume = STILTON_SOUND.pantVolume, fartVolume = STILTON_SOUND.fartVolume;
  const recordings = Object.fromEntries(Object.keys(RECORDINGS).map(kind => [kind, { buffer: null, loading: null }]));
  const active = new Set();

  function loadRecording(kind, ctx) {
    const recording = recordings[kind];
    if (recording.buffer) return Promise.resolve(recording.buffer);
    if (recording.loading?.context === ctx) return recording.loading.promise;
    const loading = { context: ctx, promise: null };
    recording.loading = loading;
    loading.promise = Promise.resolve().then(() => fetchAudio(RECORDINGS[kind].url)).then(response => {
      if (!response.ok) throw new Error('Sound recording unavailable');
      return response.arrayBuffer();
    }).then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
      if (context !== ctx) return null;
      recording.buffer = buffer; return buffer;
    }).catch(() => null).finally(() => { if (recording.loading === loading) recording.loading = null; });
    return loading.promise;
  }

  function unlock(kinds = Object.keys(recordings)) {
    try {
      const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioContextClass || muted) return Promise.resolve(false);
      if (!context || context.state === 'closed') context = new AudioContextClass();
      const ctx = context;
      // Resume immediately in the trusted gesture, before fetching/decoding.
      const resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
      return Promise.all([resumed, ...kinds.map(kind => loadRecording(kind, ctx))])
        .then(() => context === ctx && ctx.state === 'running', () => false);
    } catch { return Promise.resolve(false); }
  }

  function release(sound) {
    if (!active.delete(sound)) return;
    for (const source of sound.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* Already ended. */ }
    }
    for (const node of sound.nodes) node.disconnect();
  }

  function stop() {
    for (const sound of [...active]) release(sound);
  }

  function sound(duration, volume, { envelope = true } = {}) {
    if (muted || !context || context.state !== 'running') return null;
    const entry = { sources: [], nodes: [], output: null, ended: 0 };
    entry.keep = node => { entry.nodes.push(node); return node; };
    entry.source = node => {
      entry.sources.push(node); entry.keep(node);
      node.onended = () => { if (++entry.ended === entry.sources.length) release(entry); };
      return node;
    };
    entry.output = entry.keep(context.createGain());
    const now = context.currentTime;
    if (envelope) volume *= effectsVolume;
    if (envelope && volume > 0) {
      entry.output.gain.setValueAtTime(0.0001, now);
      entry.output.gain.exponentialRampToValueAtTime(volume, now + 0.025);
      entry.output.gain.setValueAtTime(volume * 0.8, now + duration * 0.65);
      entry.output.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    } else entry.output.gain.value = volume;
    entry.output.connect(context.destination);
    active.add(entry);
    return entry;
  }

  function recordingVolume(kind, scale) {
    const level = kind === 'pant' ? pantVolume : kind === 'fart' ? fartVolume : RECORDINGS[kind].volume;
    return effectsVolume * level * scale;
  }

  function playRecording(kind, volumeScale = 1, delay = 0) {
    if (muted || !context || context.state !== 'running') return false;
    const buffer = recordings[kind].buffer;
    if (!buffer) { void loadRecording(kind, context); return false; }
    const { speaker, loop = false } = RECORDINGS[kind];
    if (speaker) {
      for (const entry of active) {
        if (entry.speaker === speaker) release(entry);
      }
    }
    const duration = buffer.duration;
    const entry = sound(duration + delay, recordingVolume(kind, volumeScale), { envelope: false });
    if (!entry) return false;
    entry.kind = kind;
    entry.volumeScale = volumeScale;
    entry.speaker = speaker;
    try {
      const now = context.currentTime;
      const recording = entry.source(context.createBufferSource());
      recording.buffer = buffer;
      recording.loop = loop;
      recording.connect(entry.output);
      recording.start(now + delay);
      if (!loop) recording.stop(now + delay + duration);
      return true;
    } catch { release(entry); return false; }
  }

  function gurgle(strength = 0.5, duration = STILTON_SOUND.gurgleDuration) {
    const amount = Math.max(0, Math.min(1, Number(strength) || 0));
    const entry = sound(duration, STILTON_SOUND.gurgleVolume * (0.5 + amount * 0.5));
    if (!entry) return false;
    try {
      const now = context.currentTime;
      const belly = entry.source(context.createOscillator());
      const filter = entry.keep(context.createBiquadFilter());
      belly.type = 'triangle';
      belly.frequency.setValueAtTime(95, now);
      belly.frequency.exponentialRampToValueAtTime(215 + amount * 70, now + 0.14 * duration / STILTON_SOUND.gurgleDuration);
      belly.frequency.exponentialRampToValueAtTime(58, now + duration);
      filter.type = 'lowpass'; filter.frequency.value = 500; filter.Q.value = 3;
      belly.connect(filter).connect(entry.output);
      const bubble = entry.source(context.createOscillator());
      const bubbleGain = entry.keep(context.createGain());
      bubble.frequency.value = 19 + amount * 9; bubbleGain.gain.value = 40;
      bubble.connect(bubbleGain).connect(belly.frequency);
      for (const source of entry.sources) { source.start(now); source.stop(now + duration); }
      return true;
    } catch { release(entry); return false; }
  }

  function sniff() {
    const duration = 0.42;
    const entry = sound(duration, 0.2);
    if (!entry) return false;
    try {
      const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
      const breath = buffer.getChannelData(0);
      for (let i = 0; i < breath.length; i++) {
        const t = i / context.sampleRate;
        const pulse = Math.min(1, (t < 0.19 ? t / 0.16 : (t - 0.19) / 0.22));
        breath[i] = (2 * Math.random() - 1) * Math.sin(Math.PI * pulse) ** 2;
      }
      const source = entry.source(context.createBufferSource());
      source.buffer = buffer;
      const filter = entry.keep(context.createBiquadFilter());
      filter.type = 'bandpass'; filter.frequency.value = 1650; filter.Q.value = 0.65;
      source.connect(filter).connect(entry.output);
      source.start(context.currentTime);
      return true;
    } catch { release(entry); return false; }
  }

  function gag() {
    const { gagDuration: duration, gagVolume: volume } = STILTON_SOUND;
    const entry = sound(duration, volume);
    if (!entry) return false;
    try {
      const now = context.currentTime;
      const squeak = entry.source(context.createOscillator());
      const filter = entry.keep(context.createBiquadFilter());
      squeak.type = 'sawtooth';
      squeak.frequency.setValueAtTime(330, now);
      squeak.frequency.exponentialRampToValueAtTime(770, now + 0.07);
      squeak.frequency.exponentialRampToValueAtTime(295, now + duration);
      filter.type = 'lowpass'; filter.frequency.value = 1150; filter.Q.value = 1.4;
      squeak.connect(filter).connect(entry.output);
      squeak.start(now); squeak.stop(now + duration);
      return true;
    } catch { release(entry); return false; }
  }

  function dispose() {
    stop();
    const previous = context; context = null;
    for (const recording of Object.values(recordings)) { recording.buffer = null; recording.loading = null; }
    if (previous && previous.state !== 'closed') return previous.close();
    return Promise.resolve();
  }

  function meow(count = 1) {
    const voices = Math.max(1, Math.min(3, Math.floor(count) || 1));
    let played = false;
    for (let index = 0; index < voices; index++) played = playRecording('meow', 1 / voices, index * 0.07) || played;
    return played;
  }

  function playRandomRecording(takes) {
    return playRecording(takes[Math.floor(random() * takes.length)]);
  }

  function setPanting(playing) {
    const pant = [...active].find(entry => entry.kind === 'pant');
    if (playing && !pant) return playRecording('pant');
    if (!playing && pant) release(pant);
    return playing;
  }

  return { unlock, fart: () => playRecording('fart'), toot: () => playRecording('toot'), meow,
    girlChase(girlId) {
      const takes = GIRL_CHASE_RECORDINGS.get(girlId);
      return takes ? playRandomRecording(takes) : false;
    },
    masterWarning: () => playRandomRecording(MASTER_WARNING_RECORDINGS),
    masterGoodDog: () => playRecording('masterGoodDog'),
    preloadMasterQuestion: () => unlock(['masterQuestion']),
    masterQuestion: () => playRecording('masterQuestion'),
    setPanting, sniff, gurgle, gurk: () => gurgle(0.35, STILTON_SOUND.gurkDuration), gag,
    stop, dispose,
    setMix({ effects, pant, fart }) {
      effectsVolume = effects; pantVolume = pant; fartVolume = fart;
      for (const entry of active) {
        if (entry.kind) entry.output.gain.value = recordingVolume(entry.kind, entry.volumeScale);
      }
    },
    setMuted(value) { muted = Boolean(value); if (muted) stop(); },
    get muted() { return muted; }, get activeCount() { return active.size; } };
}
