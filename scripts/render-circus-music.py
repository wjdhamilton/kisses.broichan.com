"""Render the electronic Fučík theme and aligned bass; standard library only.

Run: python3 scripts/render-circus-music.py
The note data and source credit live in assets/audio/circus-theme.json.
This makes a new electronic recording, without processing the band recording.
"""
from array import array
import json
from math import sin, pi, exp
from pathlib import Path
from random import Random
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
score = json.loads((ROOT / 'assets/audio/circus-theme.json').read_text())
RATE = 24000
BEAT = 60 / score['quarterBpm']
duration = len(score['bars']) * score['repeats'] * score['beatsPerBar'] * BEAT
samples = array('f', [0]) * round(duration * RATE)
bass_samples = array('f', [0]) * len(samples)
rng = Random(68)


def mix(at, length, sound, bass=False):
    offset = round(at * RATE)
    for index in range(round(length * RATE)):
        sample_index = (offset + index) % len(samples)
        value = sound(index / RATE)
        samples[sample_index] += value
        if bass:
            bass_samples[sample_index] += value


def note(at, pitch, beats, volume, voice, bass=False):
    length = max(.025, beats * BEAT)
    hz = 440 * 2 ** ((pitch - 69) / 12)
    def sound(t):
        phase = 2 * pi * hz * t
        envelope = min(1, t / .006) * min(1, max(0, (length - t) / .025))
        if voice == 'pulse':
            # Soft band-limited square: a toy-console sound without harsh edges.
            tone = sin(phase) + .22 * sin(3 * phase) + .07 * sin(5 * phase)
        else:
            tone = sin(phase) - .11 * sin(3 * phase) + .04 * sin(5 * phase)
        return volume * tone * envelope
    mix(at, length, sound, bass=bass)


def drum(at, snare=False):
    previous = 0
    def sound(t):
        nonlocal previous
        if snare:
            noise = rng.uniform(-1, 1)
            high = noise - previous
            previous = noise
            return .032 * high * exp(-t * 65)
        return .10 * sin(2 * pi * (55 * t + 1.2 * (1 - exp(-t * 40)))) * exp(-t * 40)
    mix(at, .12, sound)


for repeat in range(score['repeats']):
    for index, bar in enumerate(score['bars']):
        assert sum(beats for _, beats in bar['melody']) == score['beatsPerBar']
        at = (repeat * len(score['bars']) + index) * score['beatsPerBar'] * BEAT
        beat = 0
        for pitch, beats in bar['melody']:
            if pitch is not None:
                note(at + beat * BEAT, pitch + score['leadTranspose'], beats * .78, .25, 'pulse')
            beat += beats
        # Just one bass and a quiet two-note offbeat; no orchestral layers.
        for beat in (0, 2):
            note(at + beat * BEAT, bar['bass'] - 12 + (7 if beat else 0), .70, .20, 'triangle', bass=True)
            drum(at + beat * BEAT)
            for pitch in bar['chord']:
                note(at + (beat + 1) * BEAT, pitch - 12, .43, .045, 'pulse')
            drum(at + (beat + 1) * BEAT, snare=True)

gain = .80 * 32767 / max(abs(value) for value in samples)
# Both files retain the original full-mix gain and sample clock. The isolated
# bass is not normalized louder, so switching arrangements preserves its level.
for filename, signal in [
    ('entrance-of-the-gladiators-electronic.wav', samples),
    ('entrance-of-the-gladiators-bass.wav', bass_samples),
]:
    pcm = array('h', (round(value * gain) for value in signal))
    if sys.byteorder != 'little':
        pcm.byteswap()
    target = ROOT / 'assets/audio' / filename
    with wave.open(str(target), 'wb') as output:
        output.setparams((1, 2, RATE, len(pcm), 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())
    print(f'{target.name}: {len(pcm) / RATE:.3f}s, {target.stat().st_size:,} bytes')
