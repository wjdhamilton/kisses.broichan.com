# Verification efficiency — 18 November 2026

The default full-suite command now takes **27–29 seconds** on this Mac, compared with **46.607 seconds** using the previous three-worker default: about **40% less elapsed time** in this local comparison. All 81 checks still run fresh, with their original assertions and frame-rate coverage. Production game files and every `scripts/verify-*.mjs` file are unchanged.

## Changes

- The runner chooses `max(1, min(6, available CPUs - 2))` workers by default: six on this 18-core Apple M5 Max. This leaves desktop headroom while using idle cores. Explicit `--jobs N`, including `--jobs 3` and `--jobs 1`, remains available.
- Successful `game.until(...)` waits no longer serialize the full family/status/tolerance failure snapshot. An actual failure still throws with the predicate and real state snapshot. A regression check verifies zero snapshots on success and exactly one on failure.
- Process isolation, discovery/selection order, full simulation loops, seeded fresh games, bounded immutable compilation caches, grouped failure output and nonzero failure statuses remain intact. There is no pass/fail result cache, skipped check, reduced frame rate, navigation shortcut or mutable actor cache.

## Measurements

Baseline commit: `0cf419e`. Node v26.8.1, macOS arm64, Apple M5 Max, 18 available CPUs. Runs were sequential on the active desktop; no other verification/profile workload ran concurrently. Filesystem caches warmed naturally. Each child time includes process startup. Summed child elapsed times overlap and are not CPU totals.

| Run | Workers | Wall seconds | Result |
| --- | ---: | ---: | --- |
| before three workers | 3 | 46.607 | 81 pass, 0 fail |
| before six workers control | 6 | 26.786 | 81 pass, 0 fail |
| after adaptive default 1 | 6 | 26.955 | 81 pass, 0 fail |
| after adaptive default 2 | 6 | 28.702 | 81 pass, 0 fail |

The two final runs have a median of 27.828 seconds. There is only one fresh three-worker baseline here, so this is a practical comparison rather than a statistical speed guarantee. The unchanged six-worker control already achieved most of the benefit: **parallel execution is the main improvement**, not faster navigation simulations. The small lazy-diagnostic improvement was not separately benchmarked.

## Profile and limits

Before editing, Node's CPU profiler ran the unchanged bedroom-stealth check (20.656 seconds under profiling). The dominant sampled self time was navigation edge/collision scanning: the `game.js:466` static-solid callback (5.069 s), swept-circle collision (2.414 s) and local coordinate transforms (1.176 s). These samples are approximate. The long navigation journeys and per-frame collision assertions remain; further simulation optimization would require a separate production-code review. The single longest check now largely determines the suite's remaining wall time. A longest-first ordering estimate from the unchanged six-worker measurements offered only about 0.4 seconds, so no timing-history cache or scheduling machinery was added.

All four measured suites passed, including hoover attack. Runner/harness/presentation supplemental checks also pass, including deliberate failures, process isolation, subsequent checks after failure, focused selection, explicit worker overrides and failure diagnostics. `git diff --check` passes. No browser reload, server restart or gameplay change was needed while the current game changes were being reviewed. Independent saved writing was preserved.

[Raw per-check timings and profile summary](verification-efficiency-2026-11-18.json) include every measured run. Older 28-check measurements remain in [the historical performance report](verification-performance.md).
