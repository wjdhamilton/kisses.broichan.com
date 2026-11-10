# Entrance of the Gladiators

**Composition:** Julius Fučík, *Entrance of the Gladiators*, Op. 68 (1897).
**Recording:** United States Marine Band, conducted by Timothy W. Foley,
circa 1999. This is the familiar classic circus march, played by a real band.

Source and licensing:

- [Wikimedia Commons file and public-domain notices](https://commons.wikimedia.org/wiki/File:Julius_Fu%C4%8D%C3%ADk%27s_%22Entrance_of_the_Gladiators%22,_performed_by_the_U.S._Marine_Band.oga)
- [Marine Band source collection](https://www.marineband.marines.mil/Audio-Resources/Educational-Series/Live-in-Concert/)
- Commons identifies the composition as public domain and the performance as a
  U.S. federal government work made by Marine personnel in their official duties.
- The current source removes the concert applause. Downloaded 10 November 2026.
- Original Ogg SHA-1: `da6ca1ef8fea715607767cf128a4df05acbb573d` (matches Commons).
- Downloaded MP3 transcode SHA-256:
  `85c58d39f01330fa1e0e8748efb5ab7f01810ef2777032b6b38b752e2df01028`.

The local `entrance-of-the-gladiators.wav` retains the full performance. It is
mono 24 kHz, 16-bit PCM, normalized to 85% peak with 40 ms fades at each endpoint.
The recording's final cadence repeats into its opening; this is a complete march
on repeat, rather than an edited repeating bar. Web Audio loops the decoded
buffer without adding an encoder/playback gap. Default game gain is 32%.

To reproduce, download the MP3 transcode linked from the Commons file page,
then decode and prepare it (macOS):

```sh
afconvert -f WAVE -d LEI16@24000 -c 1 source.mp3 /tmp/gladiators-source.wav
python3 scripts/prepare-circus-music.py /tmp/gladiators-source.wav
```

The game waits for an input gesture, loads/decodes once and retains one source.
Restart does not layer or restart music. Pausing/muting remembers the position.
The Music toggle leaves character effects available; Sound mutes both.
