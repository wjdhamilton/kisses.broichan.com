import { HOOVER_CHALLENGE } from './hoover-attack.js?v=2-bark-dodge';

export const BROICHAN_CALL_DURATION = 1.15;
export const BROICHAN_YELP = Object.freeze({ duration: 0.25, volume: 0.55,
  url: new URL('../assets/audio/dog-stun-yelp.wav?v=2-short-yip', import.meta.url).href });

export function broichanCallSchedule(duration = BROICHAN_CALL_DURATION) {
  return Object.freeze({
    duration,
    whine: Object.freeze({ start: 0, end: Math.min(duration, 0.9), fromHz: 390, toHz: 690 }),
    snorts: Object.freeze([
      Object.freeze({ start: 0.03, end: 0.2, centreHz: 520 }),
      Object.freeze({ start: 0.3, end: 0.51, centreHz: 430 }),
    ]),
  });
}

export function createBroichanCallAudio({ fetchAudio = url => globalThis.fetch(url) } = {}) {
  let audioContext = null;
  let muted = false;
  let volume = 1;
  let active = [];
  let yelpBuffer = null, yelpLoading = null;

  function loadYelp(ctx) {
    if (yelpBuffer) return Promise.resolve(yelpBuffer);
    yelpLoading ??= Promise.resolve().then(() => fetchAudio(BROICHAN_YELP.url)).then(response => {
      if (!response.ok) throw new Error('Yelp unavailable');
      return response.arrayBuffer();
    }).then(bytes => ctx.decodeAudioData(bytes)).then(buffer => { yelpBuffer = buffer; return buffer; })
      .catch(() => { yelpLoading = null; return null; });
    return yelpLoading;
  }

  function context() {
    if (audioContext) return audioContext;
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return null;
    audioContext = new AudioContext();
    return audioContext;
  }

  async function unlock() {
    if (muted) return false;
    const ctx = context();
    if (!ctx) return false;
    // Resume within the input gesture, before fetch/decode yields control.
    await Promise.all([ctx.state === 'suspended' ? ctx.resume() : Promise.resolve(), loadYelp(ctx)]);
    return Boolean(ctx);
  }

  function stop() {
    for (const source of active) {
      try { source.stop(); } catch { /* It may already have ended. */ }
    }
    active = [];
  }

  function play(duration = BROICHAN_CALL_DURATION) {
    if (muted || volume === 0) return false;
    const ctx = context();
    if (!ctx) return false;
    stop();
    const schedule = broichanCallSchedule(duration);
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.32 * volume, now + 0.035);
    master.gain.setValueAtTime(0.25 * volume, now + Math.max(0.04, duration - 0.18));
    master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    master.connect(ctx.destination);

    const whine = ctx.createOscillator();
    const whineGain = ctx.createGain();
    whine.type = 'triangle';
    whine.frequency.setValueAtTime(schedule.whine.fromHz, now + schedule.whine.start);
    whine.frequency.exponentialRampToValueAtTime(schedule.whine.toHz, now + schedule.whine.end);
    whineGain.gain.setValueAtTime(0.0001, now);
    whineGain.gain.exponentialRampToValueAtTime(0.34, now + 0.38);
    whineGain.gain.exponentialRampToValueAtTime(0.0001, now + schedule.whine.end);
    whine.connect(whineGain).connect(master);
    whine.start(now);
    whine.stop(now + duration);
    active.push(whine);

    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    for (const burst of schedule.snorts) {
      const noise = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      noise.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = burst.centreHz;
      filter.Q.value = 0.75;
      gain.gain.setValueAtTime(0.0001, now + burst.start);
      gain.gain.exponentialRampToValueAtTime(0.95, now + burst.start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + burst.end);
      noise.connect(filter).connect(gain).connect(master);
      noise.start(now + burst.start, 0, burst.end - burst.start);
      active.push(noise);
    }
    return true;
  }

  function bark(duration = HOOVER_CHALLENGE.barkSeconds) {
    if (muted) return false;
    const ctx = context();
    // A suspended context must not play a bark after its input window.
    if (!ctx || ctx.state !== 'running') return false;
    stop();
    const now = ctx.currentTime;
    const master = ctx.createGain(); master.gain.value = 0.45 * volume; master.connect(ctx.destination);
    const voice = ctx.createOscillator(), throat = ctx.createBiquadFilter(), voiceGain = ctx.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(220, now); voice.frequency.exponentialRampToValueAtTime(95, now + duration * 0.8);
    throat.type = 'lowpass'; throat.frequency.value = 850; throat.Q.value = 0.8;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(0.4, now + 0.012);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    voice.connect(throat).connect(voiceGain).connect(master);
    voice.start(now); voice.stop(now + duration); active.push(voice);
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), noiseGain = ctx.createGain();
    noise.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 0.8;
    noiseGain.gain.setValueAtTime(0.0001, now); noiseGain.gain.exponentialRampToValueAtTime(0.45, now + 0.008);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.8);
    noise.connect(filter).connect(noiseGain).connect(master);
    noise.start(now); noise.stop(now + duration); active.push(noise);
    return true;
  }

  function yelp() {
    if (muted) return false;
    const ctx = context();
    // A missed impact must never play later when the browser unlocks audio.
    if (!ctx || ctx.state !== 'running') return false;
    if (!yelpBuffer) { void loadYelp(ctx); return false; }
    stop();
    const voice = ctx.createBufferSource(), gain = ctx.createGain();
    voice.buffer = yelpBuffer; gain.gain.value = BROICHAN_YELP.volume * volume;
    voice.connect(gain).connect(ctx.destination);
    voice.start(ctx.currentTime); active.push(voice);
    return true;
  }

  return {
    get muted() { return muted; },
    unlock,
    play,
    bark,
    yelp,
    stop,
    setVolume(value) { volume = value; },
    setMuted(value) { muted = Boolean(value); if (muted) stop(); },
  };
}
