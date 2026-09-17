export const BROICHAN_CALL_DURATION = 1.15;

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

export function createBroichanCallAudio() {
  let audioContext = null;
  let muted = false;
  let active = [];

  function context() {
    if (audioContext) return audioContext;
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return null;
    audioContext = new AudioContext();
    return audioContext;
  }

  async function unlock() {
    const ctx = context();
    if (ctx?.state === 'suspended') await ctx.resume();
    return Boolean(ctx);
  }

  function stop() {
    for (const source of active) {
      try { source.stop(); } catch { /* It may already have ended. */ }
    }
    active = [];
  }

  function play(duration = BROICHAN_CALL_DURATION) {
    if (muted) return false;
    const ctx = context();
    if (!ctx) return false;
    stop();
    const schedule = broichanCallSchedule(duration);
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.32, now + 0.035);
    master.gain.setValueAtTime(0.25, now + Math.max(0.04, duration - 0.18));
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

  return {
    get muted() { return muted; },
    unlock,
    play,
    stop,
    setMuted(value) { muted = Boolean(value); if (muted) stop(); },
  };
}
