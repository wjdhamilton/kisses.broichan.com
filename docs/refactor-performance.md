# Runtime refactor: performance and preservation

12 October 2026. Work continued on `codex/faster-verification` from its clean pre-refactor HEAD, `734730a2527f1f3f92680bb8ac29e48645d6b0bb`. No merge or baseline/layout change was made. This report measures the subsequent production refactor; the earlier harness/runner work is recorded separately in [verification-performance.md](verification-performance.md).

## Changes and ownership

- `src/game.js` remains the simulation coordinator and preserves update order. Drawing moved to `scene-renderer.js`, HUD/telemetry to `game-hud.js`, and browser event bindings to `game-input.js`. Each reads current state/layout/editor values through live getters after Restart and Apply. The entry point fell from 3,110 to 2,179 lines.
- `girls-encounter.js` retains mandatory encounter/Lego/Lucy orchestration. `girls-behaviour-core.js` holds shared motion/configuration, `girls-play-circle.js` owns paired restraint, and `girls-roaming.js` owns roaming, furniture seating and couch routines. Its public exports and update order remain the same; the coordinator fell from 1,492 to 865 lines.
- `visibility.js` owns the original shared sight calculation; `restricted-wing.js` keeps its existing public export. Character sight/gas/reveal rules are unchanged.
- `runtime-world.js` centralises geometry/maps/concealment/index/cache rebuilds for startup, Restart, furniture Apply and mission repairs. `collision-world.js` indexes static solids conservatively and caches bounded, original-order candidate lists. `collision-geometry.js` prepares immutable rotated geometry and removes temporary objects from rectangle collision queries while retaining the exact arithmetic and strict boundaries.
- Module URL versions were updated together so existing browser caches load the shared dependency graph. Other small character/renderer/mission changes are imports only.
- The shared harness can load a specified real entry point for differential checks. Its DOM fixture now honours native `classList.toggle(name, force)` semantics; a regression verifies repeated HUD updates.

No actor route algorithm, movement sampling, tuning, tolerance, scenario, furniture placement, house geometry, artwork or audio was changed. Master's incremental planner and the other actors' sampled planners retain their different contracts. Family traversal still performs both its 2-unit samples and the production callback's 3-unit samples; live actor checks remain live.

Files changed:

| Purpose | Files |
| --- | --- |
| Coordinator and presentation | `src/game.js`, `scene-renderer.js`, `game-hud.js`, `game-input.js` |
| World and geometry | `src/runtime-world.js`, `collision-world.js`, `collision-geometry.js` |
| Girls behaviours | `src/girls-encounter.js`, `girls-behaviour-core.js`, `girls-play-circle.js`, `girls-roaming.js` |
| Shared visibility and imports | `src/visibility.js`, `restricted-wing.js`, `girls-renderer.js`, `cat-system.js`, `cat-renderer.js`, `cat-occlusion.js`, `family-system.js`, `james-recruitment.js`, `living-room-furniture.js`, `living-room-mission.js` |
| Harness and supplemental checks | `scripts/lib/game-harness.mjs`, `scripts/tests/game-harness.test.mjs`, `collision-world.test.mjs`, `presentation.test.mjs`, `refactor-equivalence.test.mjs` |
| Entry version and documentation | `index.html`, `README.md`, `docs/refactor-performance.md`, `refactor-timings.json`, `refactor-profile.json` |

## Fresh acceptance timings

Machine: Apple M5 Max, 18 logical CPUs, macOS arm64, Node v26.8.1. All six baseline runs finished before repository edits. The same sorted 28 scripts then ran in separate Node processes on the same machine, with three repeats at each of one and three workers. Timing includes process startup and whole queue wall time. No other agent checks, profiling or browser smoke ran alongside these measurements.

| Workload | Before median (range) | After median (range) | Reduction |
| --- | ---: | ---: | ---: |
| All 28, 1 worker | 35.114 s (34.725–35.160) | 17.535 s (17.480–17.683) | 50.1% |
| All 28, 3 workers | 19.992 s (19.854–20.054) | 6.782 s (6.779–6.782) | 66.1% |
| Grandma/Grandmaster Pa, one worker | 18.878 s | 5.589 s | 70.4% |

Every check passed in every recorded run. A separate final default runner run passed all 28 in 6.753 seconds. Short-check differences include startup/noise; this does not claim every individual check gets faster. Raw repeats and exit codes are in [refactor-timings.json](refactor-timings.json).

### Per-script medians (seconds)

| Script | Before 1 worker | After 1 worker | Before 3 workers | After 3 workers |
| --- | ---: | ---: | ---: | ---: |
| verify-broichan-actions.mjs | 0.039 | 0.039 | 0.040 | 0.041 |
| verify-broichan-locomotion.mjs | 0.062 | 0.063 | 0.065 | 0.066 |
| verify-bumtache-direction.mjs | 0.043 | 0.042 | 0.046 | 0.045 |
| verify-camera-zoom.mjs | 0.035 | 0.034 | 0.035 | 0.037 |
| verify-cats.mjs | 1.128 | 1.015 | 1.155 | 1.048 |
| verify-circulation.mjs | 0.353 | 0.339 | 0.375 | 0.359 |
| verify-collision-response.mjs | 0.033 | 0.034 | 0.033 | 0.035 |
| verify-compact-pose-and-taps.mjs | 0.045 | 0.046 | 0.047 | 0.047 |
| verify-crawl-physics.mjs | 0.034 | 0.034 | 0.035 | 0.034 |
| verify-directional-actions.mjs | 0.038 | 0.039 | 0.040 | 0.040 |
| verify-furniture-editor.mjs | 1.280 | 1.060 | 1.373 | 1.099 |
| verify-furniture-wall-collision.mjs | 0.039 | 0.042 | 0.041 | 0.043 |
| verify-girls-encounter.mjs | 2.098 | 1.065 | 2.145 | 1.095 |
| verify-grandma-pa.mjs | 18.878 | 5.589 | 18.790 | 5.684 |
| verify-hidden-items.mjs | 0.044 | 0.044 | 0.043 | 0.045 |
| verify-james-recruitment.mjs | 0.315 | 0.333 | 0.323 | 0.353 |
| verify-james-restoration.mjs | 0.071 | 0.068 | 0.072 | 0.072 |
| verify-layout-collision.mjs | 0.036 | 0.037 | 0.038 | 0.037 |
| verify-living-room-mission.mjs | 3.032 | 1.954 | 3.040 | 1.991 |
| verify-locomotion-mirroring.mjs | 0.691 | 0.695 | 0.704 | 0.711 |
| verify-master-layout.mjs | 0.046 | 0.046 | 0.048 | 0.048 |
| verify-playability-overrides.mjs | 0.042 | 0.042 | 0.043 | 0.044 |
| verify-pressure-model.mjs | 0.034 | 0.035 | 0.034 | 0.035 |
| verify-restricted-bedroom-wing.mjs | 1.745 | 1.473 | 1.755 | 1.498 |
| verify-runtime-layout.mjs | 4.488 | 2.975 | 4.483 | 2.967 |
| verify-sniff-and-tail.mjs | 0.042 | 0.043 | 0.043 | 0.045 |
| verify-sprint-physics.mjs | 0.038 | 0.039 | 0.039 | 0.041 |
| verify-tidy-data.mjs | 0.354 | 0.335 | 0.373 | 0.347 |

## Profiling: setup versus simulation

Node's built-in CPU profiler and a temporary VM-call timing probe ran the unchanged Grandma/Grandmaster Pa script against the archived baseline and final build. These instrumented runs are separate from acceptance timings. Each still creates 17 real games. Grouped phase elapsed times:

| Work | Before | After | Calls |
| --- | ---: | ---: | ---: |
| VM context creation | 0.005 s | 0.005 s | 17 |
| Game initialisation, cached compilation | 0.235 s | 0.164 s | 17 |
| Checked mixed-cast simulation chunks | 5.684 s | 1.579 s | 134 |
| 100-second practice at 30 fps | 2.267 s | 0.552 s | 1 |
| 100-second practice at 60 fps | 2.356 s | 0.570 s | 1 |
| 100-second practice at 120 fps | 4.105 s | 1.009 s | 1 |
| Entrance journey (35-second bound) | 0.668 s | 0.165 s | 1 |
| Kitchen call journey (90-second bound) | 1.446 s | 0.335 s | 1 |

Ten empty Node launches had a 30.5 ms median. Separate construction probes measured cold games at 38.9/32.8 ms before/after and the next 16 constructions at 5.5/2.3 ms median. Setup is small relative to repeated simulations. Profiling supports reducing collision work rather than dropping journeys or caching a mutable running game.

The baseline's largest sampled self time was the full-solid `hitsSolid` callback (6.763 s); `hitsSolid` itself sampled 2.226 s, rectangle offsets 2.124 s, and public circle collision 1.659 s. In the final sample, the indexed world's `hitsSolid` and candidate selection are far smaller. The largest remaining self-time group is `floorActors`, followed by live actor/standability work and hoover positioning. These are sampled self times, not additive inclusive call costs. Exact sample summaries, phase probes and setup measurements are in [refactor-profile.json](refactor-profile.json).

Profiles can be captured without dependencies:

```sh
node --cpu-prof --cpu-prof-dir=/tmp scripts/verify-grandma-pa.mjs
```

## Coverage and preservation evidence

- Every existing `scripts/verify-*.mjs` file is byte-for-byte unchanged against `734730a`; all 28 checks pass sequentially and through the bounded runner. Full journeys, all-actor coexistence and all existing frame-rate checks remain.
- `collision-world.test.mjs` adds 137,952 exact original-arithmetic comparisons and 1,200 accepted-layout comparisons. It covers tangencies and adjacent floating-point values, rotated/elliptical geometry, ignored IDs, original/duplicate order, invalid inputs, push/pop, replacements and explicit geometry/navigation invalidation.
- `refactor-equivalence.test.mjs` loads the actual archived `734730a` modules and current modules through isolated real-game harnesses. Across ordinary/girls/cats/Grandma–Grandmaster Pa at 30/60/120 fps, 96 checkpoints compare complete serialisable state, solids/furniture, 26 validated HUD elements and canvas operations after idle, movement, fart, reveal, Space, pause and Restart. Only this differential comparison fixes the planner clock; the original full suite keeps normal production timing and actor checks. Explicit actor seeds and scripted rolls remain authoritative.
- `presentation.test.mjs` adds input/HUD contract checks for live state replacement, form focus, Space ownership, held/repeat actions, pause/editor gating, pointer/blur cleanup, settings, carried items and actor telemetry. Existing real-game integration tests remain. Runner and harness regressions pass, including focused selection, intentional failures, continued checks and nonzero status.
- Independent source review confirmed 56 extracted function bodies unchanged after normalising bindings/formatting, and unchanged girls public exports. The complete diff was reviewed and `git diff --check` passes.
- Accepted layout JSON and embedded default, furniture/level/house data, styles, artwork and audio files have no diff.

Browser smoke used a new background internal-browser tab at `http://127.0.0.1:4173/`. The served HTML and game source hashes matched local files before inspection; the loaded module URL was `game.js?v=181-runtime-refactor`. Ordinary movement/actions/Controls/Restart rendered correctly; all girls reacted and began their real room routes; held-Space selected Columbo and sent Lucy to him; Grandmaster Pa recruited, completed his rug work and finished hoovering while Grandma travelled to help Mistress. All three cats and household actors retained their normal coexistence setup. No browser errors/warnings were reported. Safari, existing play sessions, saved furniture drafts and settings were left intact; only agent-created tabs were used and closed. These are smoke checks, not a full manual end-to-end completion or browser FPS benchmark.

## Invalidation and remaining limits

The index owns immutable static snapshots. Restart, Apply and mission repairs explicitly rebuild it and clear navigation results. Array replacement and push/pop are detected automatically. Future in-place edits or same-length replacement/reordering must call `rebuild()`; the public raw shape query still reads moved fields immediately. Live actors are never included in a stale static cache. Candidate caches are bounded.

Grandma/Grandmaster Pa remains the longest check. Live actor enumeration/avoidance, floor checks and repeated path sampling now account for much of its cost; safely caching those needs separate evidence about membership changes during updates. The simulation coordinator and Master's planner remain substantial modules. This refactor keeps their timing and collision contracts rather than pursuing a broader behaviour rewrite. Browser/GPU frame-rate improvements were not measured.

Validation commands:

```sh
node scripts/run-verification.mjs --jobs 1
node scripts/run-verification.mjs
node scripts/run-verification.mjs girls-encounter cats grandma-pa
node scripts/tests/collision-world.test.mjs
node scripts/tests/presentation.test.mjs
node scripts/tests/game-harness.test.mjs
node scripts/tests/run-verification.test.mjs
node scripts/tests/refactor-equivalence.test.mjs 734730a
git diff --check
```
