# Canine movement reference

The 2D walking and running joint curves derive from **Husky.gltf**, by **Quaternius**,
from the **Ultimate Animated Animal Pack** (July 2021), distributed under **CC0**.

- Pack and licence declaration: https://quaternius.com/packs/ultimateanimatedanimals.html
- Creator's glTF folder: https://drive.google.com/drive/folders/1yJXdB1iSrI8Db7hG77zxZ66vKsqIt0ry
- Source file: https://drive.google.com/file/d/1oYn47mfq9JAdkJJDcUftbhHNsgQ_CWdt/view
- CC0: https://creativecommons.org/publicdomain/zero/1.0/
- Original file SHA256: `0cfd85ddfcc5c07caf1bdeb296b21017b0da4c8558a92086daf4a172e0bf8d97`

`scripts/extract-canine-motion.py` samples the Walk and Gallop animations at 32
phases. It resolves the complete animated joint hierarchy using quaternion
interpolation, then stores hip-relative elbow, hock and paw positions, plus shoulder/hip
sway, elevation and yaw curves in
`src/canine-motion-data.js`. The game does not load a 3D mesh or require Blender.
Regenerate with `python3 scripts/extract-canine-motion.py /path/to/Husky.gltf`.

`src/broichan-locomotion.js` adapts those curves to the overhead character and
advances them by travelled distance. Overhead photos of Broichan guide close foot tracking beneath the flanks during upright walking and running.
Vertical leg length is not projected far sideways. Torso sway and rise/fall use
the same source clip phase as the legs; running has a stronger bound, while
crouching reduces elevation. The feet remain on the ground while the shoulder,
hip and intermediate leg joints accommodate body motion. The head, tail and
carried-mouth attachment follow the torso.

Leg projection and scale are stylised for
readability; this is not a literal 3D rendering or motion capture of Broichan.
Sitting and crouching are authored poses. The crouched gait uses a shorter
version of the Walk cycle with a broad, splayed bent-leg stance. Sitting is still, including the tail. Crouching
remains active under furniture even at rest. The existing custom B/T actions
take priority over ordinary sitting and locomotion. Sprint release decelerates actual movement using surface physics; Walk/Gallop blending follows the falling speed.

The game character's likeness is based on Master's photos of Broichan, rather
than the husky mesh. The first appearance pass is recorded in `CHARACTER_DESIGN.md`; the photo-based silhouette and details retain these gaits.

The same extractor records the Tail1–Tail6 chain proportions in `src/canine-tail-data.js`, using each child joint’s translation length. The bum-tache pose retains these five link-length ratios, rotates them into a gradual lift with a side curve, and projects a smooth tapered outline. The last link points vertically at full lift. The source has no anatomical joint-limit metadata, so the raised angles are authored rather than verified canine limits. Sniffing is also authored: a short head dip and nose oscillation, not an extracted source clip.
