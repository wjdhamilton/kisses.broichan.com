// Temporary synthesized /ah/ choir for the glorious reveal; replace during voice work.
// No audio context is created until unlock() runs inside a user gesture.
export const CHOIR_ATTACK_SECONDS = 0.1;

export function bumtacheAudioEnvelope(durationSeconds = 0.6) {
  const duration = Math.max(0.12, Number(durationSeconds) || 0.6);
  return {
    duration,
    fadeOut: Math.min(0.12, duration * 0.25),
    cutoff: duration,
  };
}

export function createBumtacheAudio() {
  let context = null;
  let impulse = null;
  let vowelWave = null;
  let muted = false;
  let volume = 1;
  const active = new Set();

  function prepare() {
    const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContextClass) return false;
    if (context && context.state !== "closed") return true;
    context = new AudioContextClass();

    // Soft glottal harmonics supply the voiced sound before the vowel filters.
    const real = new Float32Array(33);
    const imaginary = new Float32Array(33);
    for (let harmonic = 1; harmonic < imaginary.length; harmonic += 1) {
      imaginary[harmonic] = 1 / harmonic ** 1.35;
    }
    vowelWave = context.createPeriodicWave(real, imaginary);
    impulse = context.createBuffer(2, Math.floor(context.sampleRate * 0.8), context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const samples = impulse.getChannelData(channel);
      let softenedNoise = 0;
      for (let sample = 0; sample < samples.length; sample += 1) {
        softenedNoise = softenedNoise * 0.6 + (Math.random() * 2 - 1) * 0.4;
        samples[sample] = softenedNoise * (1 - sample / samples.length) ** 3;
      }
    }
    return true;
  }

  function unlock() {
    try {
      if (!prepare()) return Promise.resolve(false);
      // Call resume immediately, while still in the trusted gesture's call stack.
      const resumed = context.state === "running" ? Promise.resolve() : context.resume();
      return Promise.resolve(resumed).then(() => context.state === "running", () => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  function dispose(sound) {
    if (!active.delete(sound)) return;
    globalThis.clearTimeout(sound.timer);
    for (const source of sound.sources) {
      try { source.stop(); } catch { /* It may have ended already. */ }
    }
    for (const node of sound.nodes) node.disconnect();
  }

  function stop() {
    for (const sound of active) {
      if (!context || context.state !== "running") {
        dispose(sound);
        continue;
      }
      const now = context.currentTime;
      const gain = sound.output.gain;
      if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(now);
      else {
        const level = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(level, now);
      }
      gain.linearRampToValueAtTime(0, now + 0.1);
      for (const source of sound.sources) {
        try { source.stop(now + 0.12); } catch { /* Safe on repeat cancellation. */ }
      }
      globalThis.clearTimeout(sound.timer);
      sound.timer = globalThis.setTimeout(() => dispose(sound), 160);
    }
  }

  function play(durationSeconds = 0.6) {
    if (muted || !context || context.state !== "running" || !vowelWave || !impulse) return false;
    stop();
    const sound = { nodes: [], sources: [], output: null, timer: null };
    active.add(sound);
    const keep = node => { sound.nodes.push(node); return node; };
    try {
      const start = context.currentTime + 0.01;
      const { duration, fadeOut } = bumtacheAudioEnvelope(durationSeconds);
      const end = start + duration;
      const voices = keep(context.createGain());
      const dry = keep(context.createGain());
      const wet = keep(context.createGain());
      const reverb = keep(context.createConvolver());
      const output = keep(context.createGain());
      sound.output = output;
      dry.gain.value = 0.85;
      wet.gain.value = 0.3;
      reverb.buffer = impulse;
      voices.connect(dry).connect(output);
      voices.connect(reverb).connect(wet).connect(output);
      output.connect(context.destination);
      output.gain.setValueAtTime(0, start);
      output.gain.linearRampToValueAtTime(0.17 * volume, start + CHOIR_ATTACK_SECONDS);
      output.gain.setValueAtTime(0.17 * volume, end - fadeOut);
      output.gain.linearRampToValueAtTime(0, end);
      output.gain.setValueAtTime(0, end);

      // Doubled C-major voices and gentle vibrato evoke a held choir, not a chime.
      for (const frequency of [261.626, 329.628, 391.995]) {
        for (const detune of [-6, 6]) {
          const oscillator = keep(context.createOscillator());
          const envelope = keep(context.createGain());
          const vibrato = keep(context.createOscillator());
          const vibratoDepth = keep(context.createGain());
          sound.sources.push(oscillator, vibrato);
          oscillator.setPeriodicWave(vowelWave);
          oscillator.frequency.value = frequency;
          oscillator.detune.value = detune;
          vibrato.frequency.value = detune < 0 ? 4.6 : 5.1;
          vibratoDepth.gain.value = 3.5;
          vibrato.connect(vibratoDepth).connect(oscillator.detune);
          oscillator.connect(envelope);
          envelope.gain.setValueAtTime(0, start);
          envelope.gain.linearRampToValueAtTime(0.16, start + CHOIR_ATTACK_SECONDS * 0.8);
          envelope.gain.setValueAtTime(0.16, end - fadeOut);
          envelope.gain.linearRampToValueAtTime(0, end);

          // Parallel /ah/ formants: a broad open vowel, with a quiet upper presence.
          for (const [formant, quality, weight] of [[800, 3.5, 1], [1150, 4, 0.65], [2900, 6, 0.25]]) {
            const filter = keep(context.createBiquadFilter());
            const mix = keep(context.createGain());
            filter.type = "bandpass";
            filter.frequency.value = formant;
            filter.Q.value = quality;
            mix.gain.value = weight;
            envelope.connect(filter).connect(mix).connect(voices);
          }
          oscillator.start(start);
          vibrato.start(start);
          oscillator.stop(end);
          vibrato.stop(end);
        }
      }
      sound.timer = globalThis.setTimeout(() => dispose(sound), (duration + 0.2) * 1000);
      return true;
    } catch {
      dispose(sound);
      return false;
    }
  }

  return {
    unlock,
    play,
    stop,
    setVolume(value) { volume = value; },
    setMuted(value) {
      muted = Boolean(value);
      if (muted) stop();
    },
    get muted() { return muted; },
  };
}
