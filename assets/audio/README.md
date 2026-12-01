# Entrance of the Gladiators — electronic theme

**Composition:** Julius Fučík, *Entrance of the Gladiators*, Op. 68 (1897).
**Arrangement and recording:** a short electronic reduction created for Kisses.

The familiar chromatic main theme was manually transcribed and reduced from
the first music page of the 1903 Carl Fischer piano edition (plate 7527-3),
revised and fingered by Maurice Gould:

- [Johns Hopkins, Lester S. Levy Sheet Music Collection, 173.016](https://levysheetmusic.mse.jhu.edu/collection/173/016)
- [Source page image](https://levysheetmusic.mse.jhu.edu/sites/default/files/collection-images/173-016-001.jpg)

The historical composition/edition is public domain. The arrangement omits
the concert introduction and chord doubling, and keeps the chromatic hook and
its lower response. No Marine Band audio, third-party MIDI,
soundfonts or sampled instruments are used. The former concert recording and
its preparation script have been replaced.

`circus-theme.json` contains the editable note/rhythm and accompaniment data.
`entrance-of-the-gladiators-electronic.wav` uses a soft pulse-wave lead one
octave below the score, triangle bass, quiet two-note offbeats and tiny synthesized
kick/noise percussion. Two passes of the eight-bar theme last about 17.31 seconds
at 221.875 quarter notes per minute (110.9375 half notes in cut time). This steady
tempo matches one musical pulse to one full-speed gallop: Broichan travels
355 world units/second with a 96-unit stride. The tempo stays steady when he
walks, stops or turns; this matches his running cadence, without resetting his
animation phase or changing movement. Verification measures the real gait over
three minutes at 30/60/120 fps to catch tempo drift if the movement is retuned.

`entrance-of-the-gladiators-bass.wav` loops one bar transcribed from the
supplied “Auldhouse Road 7” recording. The triangle bass plays C3, two quick
C3s, G2 and B2. The figure repeats in C through the sofa prologue and the
opening instructions. On dismissal, the current bar finishes and the melody
enters on its first note. The gameplay bass plays on beats one and three.
It plays C2 then G2 in the C bars and G1 then D2 in the G7 bars.

Regenerate both arrangements locally using only Python's standard library:

```sh
python3 scripts/render-circus-music.py
```

Both files are mono 24 kHz, 16-bit PCM. The full mix peaks at 80% and the
intro keeps its original recording level. Short
note envelopes and the cyclic render avoid clicks at the loop boundary. The
default game gain is 32%.

**Melody correction, 10 November 2026:** the two response bars now descend
G5–D5–D5–C-sharp5–D5 before the renderer's octave shift. The former version
incorrectly repeated G5 and collapsed C-sharp5/D5 into one held D5. The final
bar now ends A5–G5, replacing the incorrect B5–A5. Bar length, phrase length,
electronic instruments and volume are retained. Verification checks both
the note sequence and the actual WAV frequencies, so stale or incorrectly
rendered audio cannot pass simply because its editable note data is correct.

The game requests music on entry. If the browser blocks automatic sound, a click
or key press retries playback. The audio clock schedules the end of the intro
and the start of the tune at the same instant. Pausing or muting remembers the
position. Music controls the background track and Sound mutes all game audio.


## Broichan’s stun yip — real dog recording

`dog-stun-yelp.wav` is a short **“little dog small yip” by renprowler**.
The author describes a recording of their own dog. The 0.25-second yip replaces
the previous longer unfa recording, which Master found too much like a squeal.

- Source: https://freesound.org/people/renprowler/sounds/865966/
- Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- Retrieved 11 November 2026 from the source page’s public high-quality preview:
  https://cdn.freesound.org/previews/865/865966_19131732-hq.mp3
- Edits: downmixed to mono PCM16 at 48 kHz; retained the first 0.25 seconds of
  the approximately 0.252-second recording, with 3 ms fade-in and 5 ms fade-out.
  Natural pitch and timing are unchanged.
- Bundled WAV SHA-256: `419c33714d05dd5d1f2fec3911b6d62c29c337e72f5dc8155a6d79b4f7cda64f`.

A stun or the start of an untargeted-fart fright plays the local recording once
at a provisional 55% gain. A protected fright waits until its visual reaction
starts. Loading or unlocking audio never replays an old impact or fright. Master mute and existing effects
stop controls apply. Other temporary synthesized character effects are unchanged.

## Stinky Stilton fart — real recording

`stilton-fart.wav` uses the short, brassy burst from **“Trumpet Fart” by DSISStudios**.

- Source: [Trumpet Fart on Freesound](https://freesound.org/people/DSISStudios/sounds/640803/).
- Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- Retrieved 30 November 2026 from the [public preview](https://cdn.freesound.org/previews/640/640803_2628301-hq.mp3).
- Edits: kept the burst at 0.528–0.852 seconds, played it at 90% speed for a
  lower pitch, and gave the midrange a light boost. The 0.36-second mono
  PCM16 file is at 48 kHz with a 96% peak and short end fades.
- Bundled WAV SHA-256: `642af0a5b5387157851c1628e8d88e8405b21caadc7cc6275dd666d8d922789f`.

The automatic Stilton fart plays this clip once at 92% gain. Trusted input
warms its decoded buffer. Pause, master mute, hidden tabs and Restart stop playback.

## Broichan’s panting

`broichan-pant.wav` uses a continuous excerpt from **“Dog panting and sniffing” by Primitv094**.

- Source: [Dog panting and sniffing on Freesound](https://freesound.org/people/Primitv094/sounds/784915/).
- Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- Retrieved 1 December 2026 from the [public preview](https://cdn.freesound.org/previews/784/784915_9616274-hq.mp3).
- Edits include trimming to 16.45–19.25 seconds, applying a 70 Hz high-pass
  filter and a fixed gain, and fading the ends over 12 ms and 24 ms. The
  2.8-second mono PCM16 loop retains the original pitch and timing at 48 kHz.
- Bundled WAV SHA-256: `feeada938488872ee43778982ecb337c695f21d233a39301f4fa1adda02d693a`.

The loop plays at 29% gain by default from Broichan’s landing until the
automatic fart. Open **Volume mixer** from Controls or either editor to
adjust the mix and preview music, panting or KABOOM. The levels save in the
current browser.


## Later directed toot — real recording

`broichan-toot.wav` comes from **“Short Fart_01” by DSISStudios**.

- Source: [Short Fart_01 on Freesound](https://freesound.org/people/DSISStudios/sounds/241000/).
- Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), stated on the source page.
- Retrieved 17 November 2026 from the public high-quality preview:
  https://cdn.freesound.org/previews/241/241000_2628301-hq.mp3
- Edits: decoded/downmixed to mono PCM16 at 48 kHz; retained 0.49–0.72 seconds
  (the short natural burst), normalized to a 75% peak, with 3 ms fade-in and
  10 ms fade-out. Natural pitch and timing are unchanged.
- Bundled WAV SHA-256: `68230c960b90b5477c015e6ab677dcb0c4a2b840c2264108fde3253cb54b3b65`.

Later F presses use this 0.23-second recording at 45% gain, peaking below 34%,
with the original smaller directed plume. The first timed fart retains its
louder recording and circular fog. Both samples warm on trusted input and
share existing mute, pause, hidden-tab, stop and disposal handling; unavailable
samples never queue a late sound or substitute synthesized farting.

## Cats fleeing a fart — real meow

`cat-fart-meow.wav` uses **“CatMeow_Small.wav” by ZJ-Davis**, a recording of
the author’s adult cat in a sound booth.

- Source: [CatMeow_Small.wav on Freesound](https://freesound.org/people/ZJ-Davis/sounds/618900/).
- Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), stated on the source page.
- Retrieved 17 November 2026 from its public high-quality preview:
  https://cdn.freesound.org/previews/618/618900_10988110-hq.mp3
- Edits: decoded with macOS `afconvert` to mono PCM16 at 48 kHz, retained
  1.325 seconds, normalized to a 94% peak, with 3 ms fade-in and 8 ms fade-out.
  Natural pitch and timing are unchanged.
- Bundled WAV SHA-256: `94b489334d4cbe1c998bf1f2ea2ca55a15573d57356839981e665b6743cb0718`.

Each affected cat plays a voice at a provisional 82% gain. When a single fart
hits several cats, the voices start 70 ms apart and share that total gain.
Trusted input warms the sample; missing/late loads never replay an old reaction.
Master mute, story/Controls/editing/hidden pauses, restart and disposal use the
existing effects lifecycle. Music can remain off while the meow is audible.

## Julia’s chase voice

`julia-chase-1.wav` and `julia-chase-2.wav` come from Julia’s two supplied edits
in `source/Julia-going-to-catch-you-2-1.m4a` and
`source/Julia-going-to-catch-you-2-2.m4a`. The game copies are mono 48 kHz PCM16
with a 95 Hz high-pass filter, matched levels and a 5 ms fade-in. Take 1 has a
30 ms fade-out. Take 2 uses the clearer left channel of the source with a
50 ms fade-out and retains its room sound. Both keep the source timing and pitch.

Julia plays one random take when her first chase route starts. The recordings
use the effects controls and are warmed on input. A new chase replaces any of
Julia’s previous chase lines that is still playing.

## Elizabeth’s and Lucy’s chase voices

Each girl has two takes from her supplied `source/*-catch-you-[12].m4a` clips.
The game copies are mono 48 kHz PCM16 with short fades at both ends. Lucy’s
takes use a fixed gain reduction to preserve headroom. The recordings retain
their original timing and pitch.

Like Julia, each girl plays a random take on the first route of each chase.

## Master’s family-wing voice

`master-warning-1.wav`, `master-warning-2.wav` and `master-good-dog.wav`
come from the supplied recordings `source/master-1.m4a`, `source/master-2.m4a`
and `source/master-good-dog.m4a`. The game copies are mono 48 kHz PCM16 with
a 95 Hz high-pass filter, matched warning levels, a 5 ms fade-in and a 30 ms
fade-out. The two warnings have their leading silence shortened.

Master plays one random warning when he catches Broichan in the family wing.
The praise plays once Broichan reaches the safe doorway. A new Master line
replaces any of his previous lines that is still playing.

## Master’s opening question

`master-what-do-you-want.wav` comes from the supplied `Kisses: What do you want?.m4a`.
The mono 48 kHz PCM16 copy preserves the recording’s pitch and timing, with a
5 ms fade-in and 20 ms fade-out. It plays once after Broichan paws at Master
on the sofa. The on-screen line also appears when audio is muted or blocked
by the browser.
