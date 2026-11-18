# Lego and Stinky Stilton chapter handoff

Prepared 17 November 2026. This is preparation for the next chapter; no Stilton gameplay has been implemented.

## Branch and starting point

- Work in `/Users/jameshamilton/other_projects/kisses.broichan.com`.
- Branch: `codex/lego-stilton-scene`, based on `codex/optional-cat-challenge` after the automatic story-file save implementation (`7846841`) and the accompanying saved-plan/handoff commit.
- Confirm the actual branch, base and worktree before editing. Preserve new automatic saves and unrelated work. Commit chapter work on the new branch; do not merge.
- Read `AGENTS.md`, `CHARACTER_DESIGN.md`, `TODO.md`, then the current `story/plan.json`. The editor updates that file automatically, so read it again before implementation if the writing has changed.
- The current plan includes Lucy's clearer cat-collection acknowledgement request. That note is saved; the acknowledgement remains an open TODO.

## Intended ordinary-play sequence

1. Finish the existing living-room objectives and retain the physical girls/Lego transition into the Reading Room.
2. Broichan tries to tidy the Lego. A girl physically pushes him away using the existing checked approach, paired exit and recovery behaviours.
3. The refusal releases the kitchen search for Grandpa's Christmas hamper and the disgusting hand-ladled Stinky Stilton.
4. Finding the hamper starts a playable challenge in which Broichan eats the Stilton despite struggling to keep it down. The plan proposes a small stomach meter at the top right, filling with green-blue liquid, accompanied by gurgles.
5. Completing the eating challenge starts the timed return to the Reading Room. If he arrives early, he waits there wagging his tail. The first fart happens automatically when its timer expires. Pressing F does not trigger this first fart.
6. The successful automatic fart sends the girls away. F becomes available afterwards for later uses.
7. Broichan sweeps every remaining Lego block into the tub using the existing T and movement controls. Real completion releases the existing Grandma/Grandmaster Pa sequence.

The plan's relevant subtask IDs are `subtask-1` (try the Lego), `subtask-2` (find the hamper), `subtask-4` (eat Stilton), `subtask-6` (move the girls), and `subtask-7` (sweep). Treat these as authored intent, then implement explicit gameplay events and completion predicates.

## Decisions still to settle

- The eating challenge's core interaction: the plan suggests either an arcade-style challenge or balancing eating against keeping it down. Controls, success/failure rules and exact timings are not settled.
- The consequence of the automatic fart happening before Broichan reaches the girls, and the repeatable recovery route. Avoid a dead end or compulsory whole-game restart.
- Hamper placement, discovery interaction, meter/gurgle pacing and the return timer. Keep provisional choices in configuration and document them.
- Preserve pressure-free play. The local challenge timer and retries need a clear relationship to pauses and the existing household pressure system.

## Integration requirements

- Use the authored Lego wording from the current saved plan. It still contains an old Space-to-sniff instruction: current controls are **C** for sniff/search/crawl, **Space** for an immediate two-metre jump, and **T + WASD** for tail-first sweeping. Correct player-facing control copy during integration without silently rewriting the saved authoring plan.
- Replace the ordinary game's current F unlock at Lego tipping with the approved unlock after the first automatic Stilton fart. Review later-stage starts and QA scenarios explicitly so their existing inspection contracts remain useful.
- Show the major introduction once and each subtask's panels at its actual gameplay start/completion. Advance multiple panels individually, pausing gameplay between them. Reading, skipping, previewing, replaying or saving panels never completes an objective. Empty sequences must work; hints must follow the current playable subtask.
- Preserve completed tidying, every Lego block and all item ownership. Handle early exploration and out-of-order actions without respawning stored items to force a beat.
- Reuse shared navigation, collision, character, carrying, push and release behaviours. Preserve accepted furniture/house geometry, the cast, cuddles and cooldowns, optional cat progress and busy delivered cats, the completed living-room chapter and later missions. Use placeholder artwork.
- Keep editor autosaving, independent browser writing, file conflict handling, import/export, Saved feedback and stable scrolling intact. The plan file remains an implementation brief, never executable state-machine wiring.

## Source entry points

Start with `src/game.js`, `src/living-room-mission.js`, `src/girls-play-circle.js`, `src/girls-encounter.js`, `src/girls-scenario.js`, `src/family-system.js`, `src/item-ownership.js`, `src/story-progress.js`, `src/story-content.js`, `src/game-input.js` and `src/game-hud.js`. Inspect their current interfaces before choosing the chapter module boundaries.

## Verification and delivery

- Reuse `scripts/lib/game-harness.mjs` and retain relevant 30/60/120 fps coverage and existing scenario contracts.
- Exercise the ordinary chapter, blocked girl approaches/recovery, discovery and ownership, eating success/retry, early/late return and automatic fart, F gating, genuine sweep completion, early/out-of-order actions, and the Grandma/Grandmaster Pa handoff.
- Check story/pause/skip/replay/restart, input repeat/release, pressure-free play, optional cat collection and saved-writing isolation.
- Run `git diff --check`, `node scripts/run-verification.mjs` and relevant supplemental checks. Investigate any recurring `verify-hoover-attack` failure; retain assertions and report the failure rather than hiding it through repeated reruns.
- Browser-test through `http://127.0.0.1:4173/` in a separate tab, confirm the loaded build, keep music off, and preserve existing play and writing. A QA scenario alone does not establish the ordinary chapter works.
- Update `CHARACTER_DESIGN.md` and `TODO.md` with actual behaviour, provisional tuning and unresolved decisions. Review the complete diff and report the commit, tests, browser observations and genuine limitations. Do not merge.

At preparation time, the implementation baseline passed all 75 shared verification scripts, supplemental harness/presentation/collision/runner checks and the real launcher lifecycle checks. This handoff and the latest saved plan require only documentation/diff and schema checks; they do not change gameplay.
