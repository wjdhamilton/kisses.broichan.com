import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCircusMusic, CIRCUS_MUSIC } from '../src/circus-music.js';
import { gameHarness } from './lib/game-harness.mjs';

const score = JSON.parse(readFileSync(new URL('../assets/audio/circus-theme.json', import.meta.url), 'utf8'));
const wav = readFileSync(new URL('../assets/audio/entrance-of-the-gladiators-electronic.wav', import.meta.url));
assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
assert.equal(wav.readUInt16LE(20), 1, 'The local track must be ordinary uncompressed PCM.');
assert.equal(wav.readUInt16LE(22), 1);
assert.equal(wav.readUInt32LE(24), 24000);
assert.equal(wav.readUInt16LE(34), 16);
assert.equal(wav.readUInt32LE(40), wav.length - 44);
const expectedFrames = Math.round(score.bars.length * score.repeats * score.beatsPerBar * 60 / score.quarterBpm * 24000);
assert.equal((wav.length - 44) / 2, expectedFrames, 'The loop must end on a complete musical phrase.');
assert.ok(expectedFrames / 24000 < 20, 'Use the short main-theme arrangement, rather than the full concert performance.');
assert.deepEqual(score.bars.slice(0, 2).flatMap(bar => bar.melody.map(([pitch]) => pitch)),
  [84,83,82,83,82,81,80,79,78,79], 'Retain Fučík’s recognizable chromatic hook from the 1903 score.');
for (const bar of score.bars) {
  assert.equal(bar.melody.reduce((sum, [, beats]) => sum + beats, 0), score.beatsPerBar);
  assert.ok(bar.chord.length <= 2, 'The electronic accompaniment stays sparse.');
}
assert.match(CIRCUS_MUSIC.title, /Entrance of the Gladiators/);
assert.match(CIRCUS_MUSIC.performer, /electronic arrangement/);
let energy = 0, peak = 0;
for (let i = 44; i < wav.length; i += 2) {
  const sample = wav.readInt16LE(i) / 32768;
  energy += sample ** 2; peak = Math.max(peak, Math.abs(sample));
}
assert.ok(Math.sqrt(energy / ((wav.length - 44) / 2)) > .04, 'The track must contain audible signal.');
assert.ok(peak < .95, 'The rendered mix must retain headroom.');
assert.ok(Math.abs(wav.readInt16LE(44) - wav.readInt16LE(wav.length - 2)) / 32768 < .02,
  'The cyclic PCM boundary must not introduce a large waveform step.');

function fixture({ failing = false } = {}) {
  const sources = [];
  let created = 0, fetched = 0;
  const context = { currentTime: 0, state: 'suspended', destination: {},
    resume() { this.state = 'running'; return Promise.resolve(); },
    createGain() { return { gain: {}, connect() {} }; },
    decodeAudioData() { return Promise.resolve({ duration: expectedFrames / 24000 }); },
    createBufferSource() {
      const source = { connect() {}, disconnect() {}, stop() { this.stopped = true; },
        start(when, offset) { this.offset = offset; } };
      sources.push(source); return source;
    },
  };
  const music = createCircusMusic({ createContext() { created++; return context; },
    fetchAudio() { fetched++; return Promise.resolve({ ok: !failing, arrayBuffer: async () => new ArrayBuffer(8) }); } });
  return { music, context, sources, counts: () => ({ created, fetched }) };
}

{
  const { music, context, sources, counts } = fixture();
  assert.deepEqual(counts(), { created: 0, fetched: 0 }, 'No autoplay/context/fetch before a gesture.');
  await Promise.all([music.unlock(), music.unlock(), music.unlock()]);
  assert.equal(music.playing, true); assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, true); assert.equal(sources[0].offset, 0);
  assert.deepEqual(counts(), { created: 1, fetched: 1 });
  context.currentTime = 9;
  music.setPaused(true); assert.equal(music.playing, false); assert.equal(sources[0].stopped, true);
  context.currentTime = 20;
  music.setPaused(false); assert.equal(sources[1].offset, 9, 'Pause time must not advance the track.');
  context.currentTime = 22;
  music.setMuted(true); await music.unlock(); assert.equal(music.playing, false);
  music.setMuted(false); assert.equal(sources[2].offset, 11);
  music.setEnabled(false); assert.equal(music.playing, false);
  music.setMuted(true); music.setEnabled(true); assert.equal(music.playing, false, 'Music cannot override master mute.');
  music.setMuted(false); assert.equal(music.playing, true);
  for (let frame = 0; frame < 240; frame++) music.setPaused(false);
  await music.unlock(); assert.equal(sources.length, 4, 'Frame updates and inputs cannot stack loops.');
  context.state = 'suspended'; context.onstatechange(); assert.equal(music.playing, false);
  await music.unlock(); assert.equal(music.playing, true);
}
{
  const { music, counts } = fixture({ failing: true });
  assert.equal(await music.unlock(), false);
  assert.equal(await music.unlock(), false);
  assert.equal(counts().fetched, 2, 'A failed load must be retryable.');
}
{
  const { music } = fixture();
  const loading = music.unlock();
  music.setPaused(true);
  await loading;
  assert.equal(music.playing, false, 'A late decode must respect a pause during loading.');
  music.setPaused(false); assert.equal(music.playing, true);
}
assert.equal(await createCircusMusic({ createContext: () => null }).unlock(), false);
assert.ok(CIRCUS_MUSIC.volume > 0 && CIRCUS_MUSIC.volume < .5);

// Real game button paths, restarts and settings retain the independent music
// preference; unavailable browser audio must leave all gameplay usable.
const game = await gameHarness('?stage=stealth');
game.run("musicToggle.listeners.click()");
assert.equal(game.run('circusMusic.enabled'), false);
game.key('r'); game.keyUp('r');
assert.equal(game.run('circusMusic.enabled'), false);
game.run('toggleCharacterSound()');
assert.equal(game.run('choir.muted'), true);
game.run('musicToggle.listeners.click()');
assert.equal(game.run('circusMusic.enabled'), true);
assert.equal(game.run('circusMusic.playing'), false);
game.run('setControlsOpen(true);setControlsOpen(false)');
assert.equal(game.run('state.status'), 'playing');
console.log('Circus music PASS: local PCM, seamless boundary/headroom, one decoded looping source, gesture gating, independent/master mute, phase-preserving pause, loading races/retry, suspension, restart and real game controls.');
