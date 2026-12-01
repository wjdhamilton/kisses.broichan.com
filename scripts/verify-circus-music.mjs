import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCircusMusic, CIRCUS_MUSIC } from '../src/circus-music.js';
import { gameHarness } from './lib/game-harness.mjs';
import { advanceLocomotion } from '../src/broichan-locomotion.js';
import { SPRINT_SPEED } from '../src/movement-physics.js';

const score = JSON.parse(readFileSync(new URL('../assets/audio/circus-theme.json', import.meta.url), 'utf8'));
// Measure the production gait, rather than duplicate its stride constant.
// A steady full-speed run and the music must accumulate the same pulse count
// over a three-minute turn at each supported frame rate.
for (const fps of [30, 60, 120]) {
  const runner = { sprinting: true, velocity: { x: SPRINT_SPEED, y: 0 } };
  let motion = null, cycles = 0;
  const seconds = 180;
  for (let frame = 0; frame < seconds * fps; frame++) {
    const previousPhase = motion?.phase ?? 0;
    motion = advanceLocomotion(motion, runner, {}, 1 / fps, SPRINT_SPEED / fps);
    cycles += (motion.phase - previousPhase + 1) % 1;
  }
  assert.ok(Math.abs(cycles - seconds * score.quarterBpm / 60) < 1e-8,
    `The steady music pulse must match the actual full-speed gallop without tempo drift at ${fps} fps.`);
}
const wav = readFileSync(new URL('../assets/audio/entrance-of-the-gladiators-electronic.wav', import.meta.url));
const bassWav = readFileSync(new URL('../assets/audio/entrance-of-the-gladiators-bass.wav', import.meta.url));
assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
assert.equal(wav.readUInt16LE(20), 1, 'The local track must be ordinary uncompressed PCM.');
assert.equal(wav.readUInt16LE(22), 1);
assert.equal(wav.readUInt32LE(24), 24000);
assert.equal(wav.readUInt16LE(34), 16);
assert.equal(wav.readUInt32LE(40), wav.length - 44);
const expectedFrames = Math.round(score.bars.length * score.repeats * score.beatsPerBar * 60 / score.quarterBpm * 24000);
assert.equal((wav.length - 44) / 2, expectedFrames, 'The loop must end on a complete musical phrase.');
const introFrames = Math.round(score.beatsPerBar * 60 / score.quarterBpm * 24000);
const introSeconds = introFrames / 24000;
assert.deepEqual(bassWav.subarray(8, 40), wav.subarray(8, 40), 'Both arrangements must use the same PCM format.');
assert.equal(bassWav.readUInt32LE(40), bassWav.length - 44);
assert.equal((bassWav.length - 44) / 2, introFrames, 'The opening must loop exactly one bass figure.');
assert.ok(expectedFrames / 24000 < 20, 'Use the short main-theme arrangement, rather than the full concert performance.');
assert.deepEqual(score.bars.slice(0, 2).flatMap(bar => bar.melody.map(([pitch]) => pitch)),
  [84,83,82,83,82,81,80,79,78,79], 'Retain Fučík’s recognizable chromatic hook from the 1903 score.');
for (const bar of [4, 5]) assert.deepEqual(score.bars[bar].melody,
  [[79,.5],[null,.5],[74,.5],[74,.5],[73,1],[74,1]],
  'The response must descend G–D–D, then articulate C-sharp and D separately.');
assert.deepEqual(score.bars[7].melody.slice(-2), [[81,1],[79,1]],
  'The phrase must finish down on A–G, not the incorrect B–A.');
for (const bar of score.bars) {
  assert.equal(bar.melody.reduce((sum, [, beats]) => sum + beats, 0), score.beatsPerBar);
  assert.ok(bar.chord.length <= 2, 'The electronic accompaniment stays sparse.');
}
assert.match(CIRCUS_MUSIC.title, /Entrance of the Gladiators/);
assert.match(CIRCUS_MUSIC.performer, /electronic arrangement/);
assert.match(CIRCUS_MUSIC.bassUrl, /entrance-of-the-gladiators-bass\.wav/);
let energy = 0, peak = 0;
for (let i = 44; i < wav.length; i += 2) {
  const sample = wav.readInt16LE(i) / 32768;
  energy += sample ** 2; peak = Math.max(peak, Math.abs(sample));
}
assert.ok(Math.sqrt(energy / ((wav.length - 44) / 2)) > .04, 'The track must contain audible signal.');
assert.ok(peak < .95, 'The rendered mix must retain headroom.');
assert.ok(Math.abs(wav.readInt16LE(44) - wav.readInt16LE(wav.length - 2)) / 32768 < .02,
  'The cyclic PCM boundary must not introduce a large waveform step.');

// Check the actual rendered lead, not only the note data. A stale WAV or a
// renderer using the former high notes must fail even if the JSON is right.
const beatSeconds = 60 / score.quarterBpm;
function amplitudeAt(bar, beat, midi, seconds = .06, signal = wav) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const start = Math.round(((bar * 4 + beat) * beatSeconds + .025) * 24000);
  // Short notes need a 60 ms window; semitone comparisons on quarter notes
  // use 160 ms to resolve their closer frequencies without spectral overlap.
  const length = Math.round(seconds * 24000);
  let real = 0, imaginary = 0;
  for (let i = 0; i < length; i++) {
    const sample = signal.readInt16LE(44 + (start + i) * 2) / 32768;
    const window = .5 - .5 * Math.cos(2 * Math.PI * i / (length - 1));
    const phase = 2 * Math.PI * hz * i / 24000;
    real += sample * window * Math.cos(phase);
    imaginary += sample * window * Math.sin(phase);
  }
  return Math.hypot(real, imaginary) / length;
}
for (const bar of [4, 5]) {
  for (const beat of [1, 1.5]) assert.ok(amplitudeAt(bar, beat, 62) > amplitudeAt(bar, beat, 67) * 4,
    'The rendered response must drop to D4, rather than stay on G4.');
  assert.ok(amplitudeAt(bar, 2, 61, .16) > amplitudeAt(bar, 2, 62, .16) * 4,
    'The rendered response must contain the formerly missing C-sharp4.');
  assert.ok(amplitudeAt(bar, 3, 62, .16) > amplitudeAt(bar, 3, 61, .16) * 4,
    'The following D4 must be its own note.');
}
assert.ok(amplitudeAt(7, 2, 69) > amplitudeAt(7, 2, 71) * 4);
assert.ok(amplitudeAt(7, 3, 67) > amplitudeAt(7, 3, 69) * 4);

// Transcription of the hummed bar, with the quick double on beat two.
const onsets = [0, 1, 1.5, 2, 3];
const introFigure = [[48, 1], [48, .5], [48, .5], [43, 1], [47, 1]];
assert.deepEqual(score.introBass, introFigure);
const introNotes = [];
let quietFrames = 10;
let bassEnergy = 0, bassPeak = 0;
for (let frame = 0; frame < introFrames; frame++) {
  const pcm = bassWav.readInt16LE(44 + frame * 2);
  // Isolated zero crossings are at most one sample wide. Ten quiet samples
  // mark a real gap between articulated notes.
  if (pcm && quietFrames >= 10) introNotes.push(frame);
  quietFrames = pcm ? 0 : quietFrames + 1;
  bassEnergy += (pcm / 32768) ** 2;
  bassPeak = Math.max(bassPeak, Math.abs(pcm / 32768));
}
assert.equal(introNotes.length, onsets.length, 'The isolated intro contains five distinct notes.');
onsets.forEach((beat, i) => assert.ok(Math.abs(introNotes[i] - beat * beatSeconds * 24000) < 3,
  'Each bass attack must land on the hummed rhythm.'));
assert.ok(Math.sqrt(bassEnergy / introFrames) > .03 && bassPeak < peak);
assert.equal(bassWav.readInt16LE(44), bassWav.readInt16LE(bassWav.length - 2));
assert.ok(amplitudeAt(0, 0, 72, .16, bassWav) < .001, 'The melody must be absent from the intro.');
assert.ok(amplitudeAt(0, 1, 52, .08, bassWav) < .003, 'The intro must leave out the offbeat chord.');

function checkBassNote(signal, bar, beat, pitch, seconds) {
  const level = amplitudeAt(bar, beat, pitch, seconds, signal);
  assert.ok(level > .03, `Missing bass at bar ${bar + 1}, beat ${beat + 1}.`);
  for (const adjacent of [pitch - 1, pitch + 1]) {
    assert.ok(level > amplitudeAt(bar, beat, adjacent, seconds, signal) * 1.08,
      `Wrong bass pitch at bar ${bar + 1}, beat ${beat + 1}.`);
  }
}
introFigure.forEach(([pitch, length], i) => {
  checkBassNote(bassWav, 0, onsets[i], pitch, length === .5 ? .08 : .18);
});
// The gameplay bass plays the low root on beat one and the fifth on beat three.
for (let bar = 0; bar < score.bars.length * score.repeats; bar++) {
  const root = bar % 8 < 4 ? 36 : 31;
  checkBassNote(wav, bar, 0, root, .145);
  checkBassNote(wav, bar, 2, root + 7, .145);
  for (const beat of [1, 1.5]) {
    assert.ok(amplitudeAt(bar, beat, root + 12, .08) < .006,
      'The quick repeated notes belong to the intro.');
  }
}

function decodedMusicBuffer(arrangement) {
  const length = arrangement === 'bass' ? introFrames : expectedFrames;
  return { arrangement, length, sampleRate: 24000, duration: length / 24000 };
}

function fixture({ failing = false, fetchDelays = {} } = {}) {
  const sources = [];
  const fetches = [], decoded = [], gains = [];
  const attempts = new Map();
  let created = 0, fetched = 0;
  const context = { currentTime: 0, state: 'suspended', destination: {},
    resume() { this.state = 'running'; return Promise.resolve(); },
    createGain() { const gain = { gain: {}, connect() {} }; gains.push(gain); return gain; },
    decodeAudioData(bytes) {
      const arrangement = new Uint8Array(bytes)[0] === 1 ? 'bass' : 'full';
      decoded.push(arrangement);
      return Promise.resolve(decodedMusicBuffer(arrangement));
    },
    createBufferSource() {
      const source = { connect() {}, disconnect() { this.disconnected = true; },
        stop(when) { this.stopped = true; this.stopTime = when; },
        start(when, offset) {
          assert.ok(sources.every(other => other === this || other.disconnected || other.stopTime <= when),
            'Switching arrangements must never stack active sources.');
          this.startTime = when;
          this.offset = offset;
        } };
      sources.push(source); return source;
    },
  };
  const music = createCircusMusic({ createContext() { created++; return context; },
    fetchAudio(url) {
      const arrangement = url === CIRCUS_MUSIC.bassUrl ? 'bass' : 'full';
      const attempt = (attempts.get(arrangement) ?? 0) + 1;
      attempts.set(arrangement, attempt); fetches.push(arrangement); fetched++;
      const response = () => ({ ok: !(typeof failing === 'function' ? failing(arrangement, attempt) : failing),
        arrayBuffer: async () => Uint8Array.of(arrangement === 'bass' ? 1 : 2).buffer });
      return fetchDelays[arrangement] ? fetchDelays[arrangement].promise.then(response) : Promise.resolve(response());
    } });
  return { music, context, sources, fetches, decoded, gains, counts: () => ({ created, fetched }) };
}

{
  const { music, context, sources, counts } = fixture();
  assert.deepEqual(counts(), { created: 0, fetched: 0 }, 'Constructing the player must not create a context or fetch before a start request.');
  await Promise.all([music.unlock(), music.unlock(), music.unlock()]);
  assert.equal(music.playing, true); assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, true); assert.equal(sources[0].offset, 0);
  assert.deepEqual(counts(), { created: 1, fetched: 2 });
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
  assert.equal(counts().fetched, 4, 'Each failed arrangement load must be retryable.');
}
{
  const { music } = fixture();
  const loading = music.unlock();
  music.setPaused(true);
  await loading;
  assert.equal(music.playing, false, 'A late decode must respect a pause during loading.');
  music.setPaused(false); assert.equal(music.playing, true);
}
{
  const { music, gains } = fixture();
  music.setPaused(true);
  music.setEnabled(false);
  music.setVolume(0.5);
  music.setPreviewing(true);
  assert.equal(await music.unlock(), true, 'The editor can audition music while gameplay music is paused and switched off.');
  assert.equal(gains[0].gain.value, CIRCUS_MUSIC.volume * 0.5);
  music.setVolume(0.2);
  assert.equal(gains[0].gain.value, CIRCUS_MUSIC.volume * 0.2, 'The playing preview follows the slider immediately.');
  music.setPreviewing(false);
  assert.equal(music.playing, false);
  assert.equal(music.enabled, false);
}
{
  const { music, context, sources, gains, decoded, counts } = fixture();
  assert.equal(music.arrangement, 'full', 'Existing callers keep the full arrangement by default.');
  music.setArrangement('bass');
  assert.equal(music.arrangement, 'bass');
  assert.deepEqual(counts(), { created: 0, fetched: 0 }, 'Selecting the opening arrangement must not start loading before a start request.');
  assert.throws(() => music.setArrangement('unknown'), RangeError);
  await music.unlock();
  assert.equal(sources[0].buffer.arrangement, 'bass');
  assert.deepEqual(decoded.sort(), ['bass', 'full']);
  assert.equal(gains.length, 1);
  assert.equal(gains[0].gain.value, CIRCUS_MUSIC.volume, 'Both arrangements share the original playback gain.');
  context.currentTime = 5;
  music.setArrangement('full');
  assert.equal(sources[0].stopped, true);
  assert.equal(sources[1].buffer.arrangement, 'full');
  assert.equal(sources[1].offset, 5, 'The full arrangement joins the current bass phase without rewinding.');
  const count = sources.length;
  for (let frame = 0; frame < 240; frame++) music.setArrangement('full');
  assert.equal(sources.length, count, 'Repeated frame synchronization must not recreate the music source.');
  context.currentTime = 7;
  music.setPaused(true);
  context.currentTime = 30;
  music.setArrangement('bass');
  assert.equal(music.playing, false);
  assert.equal(sources.length, count, 'An arrangement change while paused must remain silent.');
  context.currentTime = 50;
  music.setPaused(false);
  assert.equal(sources.at(-1).buffer.arrangement, 'bass');
  assert.equal(sources.at(-1).offset, 7 % introSeconds, 'The short intro must resume at the frozen beat within its bar.');
  context.currentTime = 52;
  music.setMuted(true);
  music.setArrangement('full');
  context.currentTime = 100;
  music.setMuted(false);
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).offset, 9, 'A muted arrangement change preserves the frozen phase.');
  context.currentTime = 101;
  music.setEnabled(false);
  music.setArrangement('bass');
  context.currentTime = 200;
  music.setEnabled(true);
  assert.equal(sources.at(-1).buffer.arrangement, 'bass');
  assert.equal(sources.at(-1).offset, 10 % introSeconds);
  let clockReads = 0;
  Object.defineProperty(context, 'currentTime', { configurable: true,
    get() { clockReads++; return 202; } });
  music.setArrangement('full');
  assert.equal(clockReads, 1, 'Switching samples the playback clock once for stop and restart.');
  assert.equal(sources.at(-1).offset, 12);
  assert.deepEqual(counts(), { created: 1, fetched: 2 }, 'Both successful arrangement buffers are reused.');
}
{
  const { music, context, sources } = fixture();
  music.setArrangement('bass');
  await music.unlock();
  context.currentTime = 5;
  music.setArrangement('full', { restart: true });
  assert.equal(sources[0].stopped, true);
  assert.equal(sources[0].disconnected, undefined, 'The rest of the playing bass figure must still reach the output.');
  assert.equal(sources[0].stopTime, 5 * introSeconds, 'The opening bass finishes the current iteration.');
  assert.equal(sources[1].startTime, sources[0].stopTime, 'The melody and bass share a sample-accurate downbeat.');
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).offset, 0, 'Closing the introduction must start the full tune at its beginning.');
  const count = sources.length;
  context.currentTime += .1;
  music.setArrangement('full', { restart: true });
  assert.equal(sources.length, count, 'A duplicate handoff request must keep the downbeat already scheduled.');
  context.currentTime = 8;
  for (let frame = 0; frame < 240; frame++) {
    music.setArrangement('full');
    music.setPaused(false);
  }
  assert.equal(sources.length, count, 'Ordinary synchronization must not repeat the requested restart.');
  music.setPaused(true);
  context.currentTime = 20;
  music.setPaused(false);
  assert.equal(sources.at(-1).offset, 8 - sources[1].startTime, 'Only time after the downbeat advances the melody.');
}
for (const [stop, resume] of [['setPaused', 'setPaused'], ['setMuted', 'setMuted'], ['setEnabled', 'setEnabled']]) {
  const { music, context, sources } = fixture();
  music.setArrangement('bass');
  await music.unlock();
  context.currentTime = 5;
  music[stop](stop !== 'setEnabled');
  context.currentTime = 10;
  music.setArrangement('full', { restart: true });
  music.setArrangement('full');
  assert.equal(music.playing, false, 'A requested arrangement restart must respect pause, mute and Music off.');
  assert.equal(sources.length, 1);
  context.currentTime = 20;
  music[resume](resume === 'setEnabled');
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).offset, 0, `${stop}: resuming must consume the pending restart at the tune’s beginning.`);
  const count = sources.length;
  music.setArrangement('full');
  assert.equal(sources.length, count);
}
for (const control of ['setPaused', 'setMuted', 'setEnabled']) {
  const { music, context, sources } = fixture();
  music.setArrangement('bass');
  await music.unlock();
  context.currentTime = introSeconds / 2;
  music.setArrangement('full', { restart: true });
  context.currentTime += .1;
  music[control](control !== 'setEnabled');
  assert.equal(music.playing, false);
  for (const node of sources) {
    assert.equal(node.stopTime, context.currentTime, 'Interrupting a handoff must silence both its scheduled sources.');
    assert.equal(node.disconnected, true);
  }
  context.currentTime = 20;
  music[control](control === 'setEnabled');
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).startTime, 20);
  assert.equal(sources.at(-1).offset, 0, 'The melody had not yet sounded when the handoff was interrupted.');
}
{
  const { music, context, sources } = fixture();
  context.currentTime = 3;
  music.setArrangement('bass');
  await music.unlock();
  context.currentTime += 2.3;
  music.setArrangement('full', { restart: true });
  context.currentTime += .1;
  music.setArrangement('bass');
  assert.equal(sources[1].stopTime, context.currentTime, 'Restarting the game cancels the queued melody.');
  assert.ok(Math.abs(sources[2].offset - 2.4 % introSeconds) < 1e-10, 'The bass keeps its place in the audible figure.');
  sources[0].onended();
  music.setArrangement('full', { restart: true });
  assert.ok(Math.abs(sources[3].startTime - (3 + 3 * introSeconds)) < 1e-10);
}
{
  const { music, context, sources } = fixture();
  music.setArrangement('bass');
  await music.unlock();
  context.currentTime = 3 * introSeconds;
  music.setArrangement('full', { restart: true });
  assert.equal(sources.at(-1).startTime, context.currentTime, 'Dismissal on the downbeat starts the tune immediately.');
}

const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
const flushLoading = () => new Promise(resolve => setImmediate(resolve));
{
  const full = deferred();
  const { music, context, sources, counts } = fixture({ fetchDelays: { full } });
  music.setArrangement('bass');
  const loading = music.unlock();
  await flushLoading();
  assert.equal(music.playing, true, 'The ready opening bass must not wait for the full arrangement to download.');
  assert.equal(sources[0].buffer.arrangement, 'bass');
  context.currentTime = 4;
  music.setArrangement('full');
  assert.equal(sources[0].stopped, undefined, 'Keep the bass audible while the selected full arrangement is still loading.');
  context.currentTime = 6;
  full.resolve();
  await loading;
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).offset, 6, 'A delayed full arrangement joins the live phase when it becomes ready.');
  assert.deepEqual(counts(), { created: 1, fetched: 2 });
}
{
  const full = deferred();
  const { music, context, sources } = fixture({ fetchDelays: { full } });
  music.setArrangement('bass');
  const loading = music.unlock();
  await flushLoading();
  context.currentTime = 5;
  music.setArrangement('full', { restart: true });
  assert.equal(sources[0].stopped, undefined, 'The opening bass continues until the requested full restart can begin.');
  assert.equal(sources.length, 1);
  context.currentTime = 6;
  music.setArrangement('full');
  context.currentTime = 8;
  full.resolve();
  await loading;
  assert.equal(sources[0].stopped, true);
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).startTime, 8 * introSeconds, 'A late download must use the next live downbeat.');
  assert.equal(sources.at(-1).offset, 0, 'A delayed full download must retain the restart request instead of joining the bass phase.');
  assert.equal(sources.length, 2, 'Completing the download consumes the restart exactly once.');
  music.setArrangement('full');
  assert.equal(sources.length, 2);
}
{
  const full = deferred();
  const { music, context, sources } = fixture({ fetchDelays: { full } });
  music.setArrangement('bass');
  const loading = music.unlock();
  await flushLoading();
  context.currentTime = 5;
  music.setPaused(true);
  music.setArrangement('full', { restart: true });
  full.resolve();
  await loading;
  assert.equal(music.playing, false);
  assert.equal(sources.length, 1, 'A completed download cannot unpause the pending full restart.');
  context.currentTime = 20;
  music.setArrangement('full');
  music.setPaused(false);
  assert.equal(sources.at(-1).buffer.arrangement, 'full');
  assert.equal(sources.at(-1).offset, 0, 'The restart survives both downloading and paused time.');
}
{
  const bass = deferred(), full = deferred();
  const { music, context, sources } = fixture({ fetchDelays: { bass, full } });
  music.setArrangement('bass');
  const loading = music.unlock();
  music.setArrangement('full');
  full.resolve();
  await flushLoading();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].buffer.arrangement, 'full', 'A loading race must use the final requested arrangement.');
  context.currentTime = 3;
  bass.resolve();
  await loading;
  assert.equal(sources.length, 1, 'A late bass decode must not replace the full arrangement or rewind it.');
}
{
  const full = deferred();
  const { music, sources } = fixture({ fetchDelays: { full } });
  const loading = music.unlock();
  music.setPaused(true);
  music.setArrangement('bass');
  full.resolve();
  await loading;
  assert.equal(sources.length, 0, 'Loading and arrangement changes cannot unpause music.');
  music.setPaused(false);
  assert.equal(sources[0].buffer.arrangement, 'bass');
  assert.equal(sources[0].offset, 0);
}
{
  const { music, sources, counts, decoded } = fixture({ failing: (name, attempt) => name === 'full' && attempt === 1 });
  assert.equal(await music.unlock(), false);
  assert.equal(await music.unlock(), true, 'A failed full arrangement can be retried after bass succeeds.');
  assert.deepEqual(counts(), { created: 1, fetched: 3 }, 'Retry only the failed arrangement, keeping the decoded bass.');
  assert.deepEqual(decoded.sort(), ['bass', 'full']);
  assert.equal(sources[0].buffer.arrangement, 'full');
}
assert.equal(await createCircusMusic({ createContext: () => null }).unlock(), false);
assert.ok(CIRCUS_MUSIC.volume > 0 && CIRCUS_MUSIC.volume < .5);

// Real game button paths, restarts and settings retain the independent music
// preference; unavailable browser audio must leave all gameplay usable.
const game = await gameHarness('?stage=stealth');
game.run("musicToggle.listeners.click()");
assert.equal(game.run('circusMusic.enabled'), false);
game.key('r', { shiftKey: true }); game.keyUp('r');
assert.equal(game.run('circusMusic.enabled'), false);
game.run('toggleCharacterSound()');
assert.equal(game.run('choir.muted'), true);
game.run('musicToggle.listeners.click()');
assert.equal(game.run('circusMusic.enabled'), true);
assert.equal(game.run('circusMusic.playing'), false);
game.run('setControlsOpen(true);setControlsOpen(false)');
assert.equal(game.run('state.status'), 'playing');

// Imported audio modules use the host globals, so exercise the real entry
// point with permitted autoplay and with browsers that block its first resume.
const originalAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
const unhandledRejections = [];
const onUnhandledRejection = reason => unhandledRejections.push(reason);
process.on('unhandledRejection', onUnhandledRejection);
try {
  for (const mode of ['allowed', 'pending', 'rejected', 'muted']) {
    const contexts = [], fetches = [];
    const blockedResume = deferred();
    class StartupAudioContext {
      constructor() {
        this.currentTime = 0;
        this.state = contexts.length || mode === 'allowed' || mode === 'muted' ? 'running' : 'suspended';
        this.destination = {};
        this.resumeCalls = 0;
        this.sources = [];
        contexts.push(this);
      }
      resume() {
        this.resumeCalls++;
        if (this === contexts[0] && this.resumeCalls === 1) {
          if (mode === 'pending') return blockedResume.promise;
          if (mode === 'rejected') return Promise.reject(new Error('Autoplay blocked'));
        }
        this.state = 'running';
        this.onstatechange?.();
        return Promise.resolve();
      }
      createGain() { return { gain: {}, connect() {} }; }
      decodeAudioData(bytes) {
        return Promise.resolve(decodedMusicBuffer(new Uint8Array(bytes)[0] === 1 ? 'bass' : 'full'));
      }
      createBufferSource() {
        const source = { connect() {}, disconnect() {}, stop() { this.stopped = true; },
          start(when, offset) { this.offset = offset; } };
        this.sources.push(source);
        return source;
      }
    }
    globalThis.AudioContext = StartupAudioContext;
    globalThis.fetch = async url => {
      fetches.push(url);
      return { ok: true, arrayBuffer: async () => Uint8Array.of(url === CIRCUS_MUSIC.bassUrl ? 1 : 2).buffer };
    };
    const storage = mode === 'muted'
      ? new Map([['kisses-movement-tuning-v3', JSON.stringify({ soundMuted: true })]]) : null;
    const startup = await gameHarness('', { storyPanels: true, storage });
    assert.equal(startup.run('state.status'), 'opening', 'Audio startup must not delay constructing the game.');
    await flushLoading();
    if (mode === 'muted') {
      assert.equal(startup.element('#sound-toggle').textContent, 'Unmute');
      assert.equal(contexts.length, 0, 'A saved mute preference suppresses automatic context creation.');
      assert.equal(fetches.length, 0, 'A saved mute preference suppresses automatic music downloads.');
      continue;
    }
    const musicContext = contexts[0];
    assert.ok(musicContext, 'Entering the game must request music startup before any input.');
    if (mode === 'allowed') {
      assert.equal(startup.run('circusMusic.playing'), true, 'Permitted autoplay starts immediately without a click or key.');
      assert.equal(musicContext.sources.length, 1);
      assert.equal(musicContext.sources[0].buffer.arrangement, 'bass');
      assert.equal(musicContext.sources[0].offset, 0);
    } else {
      assert.equal(startup.run('circusMusic.playing'), false);
      startup.advance(.1);
      assert.ok(startup.run('state.animationTime') > 0, 'Blocked audio must not hold up the opening simulation.');
      startup.listeners.get('pointerdown')({ altKey: false, ctrlKey: false, metaKey: false, repeat: false });
      await flushLoading();
      assert.equal(startup.run('circusMusic.playing'), true, 'The existing first-interaction fallback recovers blocked autoplay.');
      assert.equal(musicContext.resumeCalls, 2, 'The gesture retries the original audio context.');
      assert.equal(musicContext.sources.length, 1);
      assert.equal(musicContext.sources[0].buffer.arrangement, 'bass');
      blockedResume.resolve();
      await flushLoading();
      assert.equal(musicContext.sources.length, 1, 'A late startup resume must not restart or stack the existing loop.');
    }
    assert.equal(fetches.filter(url => [CIRCUS_MUSIC.bassUrl, CIRCUS_MUSIC.url].includes(url)).length, 2,
      'Startup and gesture retries share the two cached music buffers.');
    startup.run('circusMusic.setPaused(true)');
  }
  await flushLoading();
  assert.deepEqual(unhandledRejections, [], 'An autoplay rejection must not escape the fire-and-forget startup request.');
} finally {
  process.off('unhandledRejection', onUnhandledRejection);
  if (originalAudioContext) Object.defineProperty(globalThis, 'AudioContext', originalAudioContext);
  else delete globalThis.AudioContext;
  if (originalFetch) Object.defineProperty(globalThis, 'fetch', originalFetch);
  else delete globalThis.fetch;
}
console.log('Circus music PASS: hummed C intro, original root–fifth gameplay bass, downbeat handoff, shared gain, autoplay, mute, loading races, suspension, restart and real game controls.');
