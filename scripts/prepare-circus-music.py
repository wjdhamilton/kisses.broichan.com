"""Prepare the credited Marine Band recording for a cyclic browser buffer.

First decode the source to mono, 24 kHz, 16-bit WAV (see assets/audio/README.md).
Then run: python3 scripts/prepare-circus-music.py /path/to/decoded.wav
The complete performance is retained; only level and 40 ms endpoint fades change.
"""
from array import array
from pathlib import Path
import sys
import wave

source = Path(sys.argv[1])
with wave.open(str(source), 'rb') as recording:
    assert (recording.getnchannels(), recording.getsampwidth(), recording.getframerate()) == (1, 2, 24000)
    pcm = array('h', recording.readframes(recording.getnframes()))
if sys.byteorder != 'little':
    pcm.byteswap()
scale = .85 * 32767 / max(abs(sample) for sample in pcm)
fade = round(.04 * 24000)
for index, sample in enumerate(pcm):
    envelope = min(1, index / fade, (len(pcm) - 1 - index) / fade)
    pcm[index] = round(sample * scale * envelope)
if sys.byteorder != 'little':
    pcm.byteswap()
target = Path(__file__).resolve().parents[1] / 'assets/audio/entrance-of-the-gladiators.wav'
with wave.open(str(target), 'wb') as output:
    output.setparams((1, 2, 24000, len(pcm), 'NONE', 'not compressed'))
    output.writeframes(pcm.tobytes())
print(f'{target.name}: {len(pcm) / 24000:.3f}s, {target.stat().st_size:,} bytes')
