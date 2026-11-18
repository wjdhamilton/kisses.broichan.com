# Kisses — greybox layout refresh instruction

> Historical v66 record. The 11 September architectural-plan correction supersedes its geometry/source assumptions. Current authority: `floor_plan.pdf` with Master's bedroom-door, main-bathroom and kitchen exceptions in `FURNITURE_AUDIT.md`; current implementation and review: `src/house-plan.js` and `FURNITURE_AUDIT.md`.


Copy the following into the separate layout-refresh task. Intended task setting: Ultra reasoning, normal speed, as requested by Master. This document does not change task settings itself.

---

Refresh the playable greybox of **Kisses** to match the latest accepted master layout.

You have permission to edit the greybox implementation and its supporting documentation for this task. Do not alter or reinterpret the accepted master layout.

First read the project instructions and `CHARACTER_DESIGN.md`, which records the current title and character decisions and supersedes conflicting parts of the old `game_design.md`. If those notes are missing in your checkout, retrieve them read-only from `/Users/jameshamilton/.codex/worktrees/ac75/kisses.broichan.com/CHARACTER_DESIGN.md` or character-design task `01a06bd3-bf5b-7401-a082-b8ea70965b45`.

Identify the latest authoritative layout in the project and compare it with the geometry currently used by the greybox. Do not assume this checkout contains the latest version. Establish the differences before editing. If the accepted source cannot be identified from the available evidence, ask me which source to use.

Update the greybox's architecture, furniture, floor regions, collision geometry and affected gameplay positions to match. Preserve the separation between the accepted master drawing and authored gameplay data. Reposition loose objects, storage destinations, crawl openings and character routes where the layout changes require it.

Preserve existing movement, sprinting, collisions, carrying, sniffing, crawling, hiding and tolerance behaviour. Check affected routes and clearances, especially doorways, furniture passages, crawl exits and forced-return paths.

Run relevant regression checks and inspect the result interactively in the browser. Complete a playable tidying route; distinguish automated checks from what you actually verified through play.

Use **Kisses** as the game title in the greybox and supporting documentation. Keep the rest of this task focused on the layout refresh. Fox-red colouring, articulated character animation, the bum-tache with glorious light and angelic sound, recruitment, green fart clouds, Lego sweeping and the level-completion licking celebration are recorded for subsequent character implementation. Do not implement these in the layout-refresh task.

Report what changed, what you tested and any unresolved mismatch. Do not commit or merge unless I ask.
