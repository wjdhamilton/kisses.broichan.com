# Verification performance — 12 October 2026

This is the historical October report. See [the current 81-check measurements](verification-efficiency-2026-11-18.md) for the adaptive worker default and November results.

The full suite still discovers and executes all 28 `scripts/verify-*.mjs` checks. On this machine, the successful-run median improved by **45.4% sequentially** and **44.0% with three workers**. The shared harness executes the actual production entry point, imported modules and update loop. No production, accepted-layout, geometry, artwork or audio files changed.

## Measurement method

The checkout was clean before branching `codex/faster-verification` from `codex/living-room-mission` at `d97134d55109d63a4c10d51fffa360e9a1266d4f`. Baseline measurements preceded repository edits. Machine: Apple M5 Max, 18 logical CPUs, macOS arm64, Node v26.8.1.

The same temporary measurement driver ran before and after: sorted discovery of every verification filename, fresh `process.execPath` child per check, repository-root working directory, piped output, and a bounded queue. Each of three repetitions ran one worker followed by three workers. No other verification/profile workload ran concurrently. Each check's elapsed time covers spawn through close; suite wall time covers the whole queue. Operating-system caches were allowed to warm naturally. This was an active desktop, so the reported ranges include ordinary scheduling variability; the final three-worker range is 20.953–22.855 seconds.

The user's earlier 44.8-second sequential, 24.9-second Grandma/Grandmaster Pa and 25.2-second three-worker measurements are historical references. They are not the baseline used here. All raw current measurements and statuses, including the unsuccessful run, are in [verification-timings.json](verification-timings.json).

Baseline sequential repetition 3 failed the existing living-room assertion that its cuddle fixture had a clear escape direction. Its 63.871-second incomplete run is excluded entirely from successful timing comparisons. The other five baseline runs passed all 28 checks. Every final measurement run passed all 28.

Successful-run wall timings in seconds. Entries show median (minimum–maximum).

Baseline sequential repeat 3 is excluded entirely because its living-room clear-escape assertion failed. Baseline sequential summaries use 2 successful runs; all other summaries use 3.

| Phase | Workers | Successful runs | Wall median (min–max), s |
| --- | ---: | ---: | ---: |
| baseline | 1 | 2 | 66.527 (66.520–66.533) |
| baseline | 3 | 3 | 38.606 (38.594–38.758) |
| final | 1 | 3 | 36.356 (35.899–36.468) |
| final | 3 | 3 | 21.618 (20.953–22.855) |

| Check | Baseline, 1 worker | Final, 1 worker | Baseline, 3 workers | Final, 3 workers |
| --- | ---: | ---: | ---: | ---: |
| `verify-broichan-actions.mjs` | 0.040 (0.040–0.040) | 0.041 (0.040–0.041) | 0.041 (0.040–0.041) | 0.044 (0.041–0.044) |
| `verify-broichan-locomotion.mjs` | 0.063 (0.062–0.063) | 0.066 (0.065–0.068) | 0.065 (0.063–0.067) | 0.071 (0.068–0.071) |
| `verify-bumtache-direction.mjs` | 0.043 (0.042–0.044) | 0.048 (0.046–0.048) | 0.045 (0.044–0.046) | 0.048 (0.046–0.052) |
| `verify-camera-zoom.mjs` | 0.034 (0.033–0.035) | 0.037 (0.035–0.038) | 0.034 (0.034–0.035) | 0.038 (0.036–0.038) |
| `verify-cats.mjs` | 1.260 (1.257–1.263) | 1.166 (1.156–1.170) | 1.288 (1.276–1.289) | 1.382 (1.189–1.541) |
| `verify-circulation.mjs` | 0.352 (0.345–0.358) | 0.378 (0.378–0.387) | 0.380 (0.375–0.383) | 0.434 (0.404–0.462) |
| `verify-collision-response.mjs` | 0.034 (0.034–0.035) | 0.036 (0.036–0.038) | 0.033 (0.033–0.034) | 0.039 (0.036–0.039) |
| `verify-compact-pose-and-taps.mjs` | 0.043 (0.043–0.044) | 0.048 (0.047–0.051) | 0.047 (0.046–0.048) | 0.050 (0.050–0.052) |
| `verify-crawl-physics.mjs` | 0.032 (0.032–0.033) | 0.036 (0.035–0.037) | 0.036 (0.035–0.036) | 0.039 (0.038–0.039) |
| `verify-directional-actions.mjs` | 0.039 (0.038–0.040) | 0.040 (0.039–0.041) | 0.040 (0.040–0.042) | 0.044 (0.041–0.046) |
| `verify-furniture-editor.mjs` | 2.041 (2.029–2.054) | 1.331 (1.315–1.344) | 1.984 (1.964–2.125) | 1.619 (1.397–1.787) |
| `verify-furniture-wall-collision.mjs` | 0.040 (0.040–0.041) | 0.043 (0.041–0.043) | 0.041 (0.041–0.042) | 0.047 (0.043–0.060) |
| `verify-girls-encounter.mjs` | 3.416 (3.317–3.515) | 2.165 (2.160–2.168) | 3.907 (3.241–4.161) | 2.686 (2.257–2.959) |
| `verify-grandma-pa.mjs` | 37.490 (37.318–37.661) | 19.433 (19.305–19.446) | 37.284 (37.258–37.423) | 20.188 (19.715–21.261) |
| `verify-hidden-items.mjs` | 0.042 (0.041–0.043) | 0.046 (0.044–0.046) | 0.044 (0.043–0.045) | 0.053 (0.045–0.055) |
| `verify-james-recruitment.mjs` | 0.358 (0.354–0.363) | 0.327 (0.320–0.331) | 0.367 (0.363–0.374) | 0.425 (0.345–0.457) |
| `verify-james-restoration.mjs` | 0.069 (0.068–0.069) | 0.072 (0.072–0.072) | 0.070 (0.070–0.071) | 0.089 (0.075–0.098) |
| `verify-layout-collision.mjs` | 0.035 (0.034–0.036) | 0.037 (0.036–0.038) | 0.036 (0.036–0.038) | 0.046 (0.039–0.049) |
| `verify-living-room-mission.mjs` | 4.326 (4.208–4.445) | 3.140 (3.112–3.212) | 4.741 (4.577–5.042) | 3.620 (3.270–3.988) |
| `verify-locomotion-mirroring.mjs` | 0.692 (0.690–0.693) | 0.721 (0.708–0.723) | 0.701 (0.696–0.716) | 0.845 (0.750–0.920) |
| `verify-master-layout.mjs` | 0.047 (0.046–0.047) | 0.049 (0.049–0.049) | 0.049 (0.048–0.049) | 0.056 (0.050–0.057) |
| `verify-playability-overrides.mjs` | 0.043 (0.042–0.044) | 0.046 (0.046–0.047) | 0.044 (0.043–0.045) | 0.053 (0.049–0.057) |
| `verify-pressure-model.mjs` | 0.035 (0.033–0.036) | 0.035 (0.035–0.036) | 0.035 (0.034–0.035) | 0.042 (0.041–0.045) |
| `verify-restricted-bedroom-wing.mjs` | 8.249 (8.239–8.260) | 1.850 (1.717–1.873) | 8.536 (8.263–8.564) | 2.165 (1.855–2.250) |
| `verify-runtime-layout.mjs` | 7.272 (6.913–7.632) | 4.679 (4.572–4.699) | 7.352 (7.121–7.638) | 4.828 (4.803–5.636) |
| `verify-sniff-and-tail.mjs` | 0.044 (0.044–0.044) | 0.045 (0.045–0.048) | 0.044 (0.042–0.045) | 0.052 (0.051–0.072) |
| `verify-sprint-physics.mjs` | 0.040 (0.039–0.041) | 0.040 (0.040–0.041) | 0.038 (0.037–0.038) | 0.049 (0.046–0.063) |
| `verify-tidy-data.mjs` | 0.346 (0.339–0.352) | 0.383 (0.370–0.383) | 0.365 (0.358–0.370) | 0.467 (0.464–0.556) |

## What profiling showed

The expensive Grandma/Grandmaster Pa check constructs **17** real games. Before edits, a CPU-profiled run spent approximately:

| Work | Before | After | Calls |
| --- | ---: | ---: | ---: |
| VM context creation | 5.1 ms | 5.3 ms | 17 |
| Game initialization/compilation before; initialization only after | 305.5 ms | 242.1 ms | 17 |
| Other VM calls | 67.9 ms | 51.0 ms | 542 |
| Checked mixed-cast simulation chunks | 12.186 s | 5.793 s | 134 |
| 100-second practice at 30 fps | 5.033 s | 2.303 s | 1 |
| 100-second practice at 60 fps | 4.932 s | 2.354 s | 1 |
| 100-second practice at 120 fps | 8.672 s | 4.102 s | 1 |
| Entrance journey, 35-second bound | 1.451 s | 0.703 s | 1 |
| Kitchen call journey, 90-second bound | 3.118 s | 1.485 s | 1 |

These are instrumented elapsed phase timings, separate from the uninstrumented acceptance timings above. The initialization rows have different compilation boundaries: the final compiled script is created once by the loader, outside `runInContext`. A separate final micro-measurement found a 40.5 ms cold harness construction and a 5.7 ms median across the next 16 constructions. Ten empty Node-process launches had a 33.0 ms median (30.9–35.2 ms). Startup and construction are small compared with the simulations; compilation caching alone cannot explain the improvement.

CPU sampling attributed the largest self time to the real `hitsSolid` collider callback: about 21.879 seconds before and 6.946 seconds after. `hitsSolid` itself sampled 3.355/2.149 seconds; `circleTouchesSolid` 2.354/1.454 seconds; `rectangleOffset` 2.036/2.080 seconds. Navigation calls repeatedly reach these collision functions through Grandmaster Pa, other actors and route planning. An isolated A/B run of the unchanged Grandma/Grandmaster Pa check using an ordinary VM global (`DONT_CONTEXTIFY`) passed in 18.65 seconds before the other harness edits. This directly supported removing context-proxy lookup overhead in the harness. A separate lexical-binding experiment did not improve that result and was not included.

The restricted-wing profile spent about 7.21 of 8.58 sampled seconds under `routeFrom`, with 5.31 seconds under traversal/standability collision work. Its fixture uses immutable authored geometry and a fixed radius across repeated searches, so exact static point and directed-segment memoization is valid there. Each planner search still runs, and physical route witnesses independently recheck collisions without that cache.

Profiling commands use Node's built-in profiler, for example:

```sh
node --cpu-prof --cpu-prof-dir=/tmp scripts/verify-grandma-pa.mjs
node --cpu-prof --cpu-prof-dir=/tmp scripts/verify-restricted-bedroom-wing.mjs
```

The temporary phase probes wrapped VM compilation/execution and grouped the original input strings; they did not alter scenarios or production functions. CPU profiles are sampled, so individual function times are approximate and inclusive times overlap.

## Implemented changes and isolation

- `scripts/run-verification.mjs` discovers all matching regular files, uses three workers by default, accepts `--jobs N` and exact focused names, and keeps running after individual failures. It prints grouped failure output, per-check timings and wall/summed timings; exit status is 0 for pass, 1 for check failure and 2 for invalid arguments/discovery.
- Every check has a separate Node process. An audit of the current checks found only repository reads and in-memory DOM/storage fixtures, with no shared filesystem writes or external state. Runner regressions use unique temporary directories and clean them up. Future checks that write files must use their own temporary directories.
- The shared game harness reads/resolves/compiles immutable production setup once per process. It creates a fresh VM, DOM, listeners, storage fixture, game, inputs, navigation state and actor RNG streams per construction. A bounded cache holds only compiled input scripts, never their results. Import removal retains source line numbers and the production filename for diagnostics.
- `DONT_CONTEXTIFY` avoids proxy overhead while retaining separate VM execution. Nodes without this API fall back to the original contextified mode. The measured speedup is for Node v26.8.1; older Node performance was not measured.
- Girls, Master, runtime-layout and the real-game part of furniture-editor verification now share that harness. The separate editor-controller fixture remains. Master's polling loop retains its original predicate-before-update order, 60 fps and frame bound while batching VM transitions.
- Restricted-wing memoization uses exact coordinates and directed segments, with the same three-unit interpolation sampling. It does not cache routes, moving actors or mutable game navigation.

Randomness is explicit in the harness: ordinary girls use production `seededCatRandom(1)` and ordinary cats use `seededCatRandom(2)` by default. Production QA-configured seeds and explicitly supplied actor RNGs take precedence. General game rolls retain the shared harness's existing constant 0.9 default; girls verification supplies seed 1 for those rolls, while Master's existing rare pondering/phone sequence remains unchanged. No host `Math.random` is patched. Restart creates fresh streams. Seeds were chosen as fixed defaults, not searched for passing outcomes.

## Coverage and failure evidence

Every existing assertion, scenario and frame-rate loop remains. The full Grandma/Grandmaster Pa and cats scripts are byte-unchanged. Grandma/Grandmaster Pa retains full ordinary and QA journeys, actual F/T/held-Space/B inputs, Lucy pickup, Master/Grandmaster Pa ownership, all live household actors, collision audits, later mess, pressure, taxi loss/win and restart checks at 30/60/120 fps. Long practice simulations remain at all three rates. Restricted-wing retains all **896** grid/corner route probes, independent uncached axis-movement witnesses and 30/60/144 fps checks. Girls retains all 26 real-game constructions. Runtime's locomotion assertion calls the same exported production function with the live game objects after removing its duplicated loader.

The baseline cuddle failure came from selecting the first collision-clear point next to a roaming girl; that could be a furniture dead end by release time. Its fixture now first requires space for escape at the encounter start. It tries existing girl positions before falling back to a pair on clear accepted living-room floor, with all actors still live. Every original input-lock, pause, three-second release and post-release movement assertion remains. The entire amended cuddle/pause/escape sequence passed seeds 1–8 at 30/60/120 fps (24 cases), so the repair did not depend on one favorable seed.

The runner regressions exercise discovery, exclusions, exact focused aliases, duplicate selection, bad names, worker bounds, isolated globals and imported module state, failed assertions, continued queue execution, grouped stdout/stderr, startup failure, signals and CLI statuses. Harness regressions exercise mutable-state/cache isolation, DOM/storage/input/navigation separation, distinct seeds, restart, authoritative QA seeds and scripted rolls. A real failing full-run attempt during fixture repair also completed all other checks and exited 1.

All six final comparable full-suite runs passed, followed by actual CLI runs with one worker and repeated three-worker runs. Focused real checks and both runner/harness regression scripts passed. `git diff --check` passed. Full diff review, including independent review, found no lost coverage or unrelated gameplay changes.

## Browser smoke and remaining limits

Before browser inspection, HTTP responses from `http://127.0.0.1:4173/` were compared with this checkout. SHA-256 matched for `index.html` (`7caab8e552109520d5dec9286252db4a16a46cae5c5ad416492c71b5fe2576e1`) and `src/game.js` (`c9f912afab9ab8ad2761b355c9cc51bfe899d10e5a16c654fbc5a7ad7663e3ad`).

In separate test tabs, ordinary play rendered the messy living-room opening, live girls/cats/Master, movement and Controls pause/resume. Girls QA showed three actors with their room chores, real F and all three leaving for their rooms. Cats QA showed all three cats, Columbo fleeing to the sofa, live Lucy, movement and sniffing. Grandma/Grandmaster Pa QA showed real B recruitment, Grandmaster Pa storing a rug item and Grandma helping Mistress, alongside Master, girls and all three cats. The internal browser reported no warnings/errors on these smoke pages. These were smoke observations in practice settings, not manual completion of Lego cleanup, Lucy pickup or the full family ending; automated integration checks cover those journeys. Agent internal test tabs were closed, and existing user play tabs and their saved state were preserved.

Grandma/Grandmaster Pa remains the dominant check: approximately 19.4 seconds alone and 20.2 seconds with three workers. Its real collision/navigation work and repeated full-cast simulations now set the suite's parallel limit. Further changes to production collision or navigation might help gameplay performance too, but would require a separate scoped change with behavior validation. No such production change was made here. Tiny unchanged checks show small scheduling variation; this task improves the full suite, not every individual script.

Repeat current wall timings with the same worker counts:

```sh
for repeat in 1 2 3; do
  node scripts/run-verification.mjs --jobs 1
  node scripts/run-verification.mjs --jobs 3
done
```

Runner summary wall time begins when the queue starts; an external timer also includes the runner's own Node startup and discovery. Both are useful, but should not be mixed when comparing runs.
