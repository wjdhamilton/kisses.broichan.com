# Kisses — project TODO

- [x] Sound one short real dog yip at the start of an untargeted-fart fright, using the existing recorded yip and mute/pause/restart/loading lifecycle — implemented 18 November 2026.
- [x] Verify that an untargeted F fart plays the short recording and Broichan’s yip together. Both sound paths have game-input coverage and retain their separate audio mixers — verified 19 November 2026.
- [x] Route the blue scent from Broichan’s actual current position to the hamper while C is held; refresh after exploration/steering instead of cropping a fixed path, retain checked navigation, smooth corners and hamper-anchored animation speed — implemented 18 November 2026.

- [x] Give small directed farts the mega-fart's feathered, billowing green smoke texture, retaining directed reach, clipping and the quiet toot — implemented 18 November 2026.
- [ ] Human-tune the untargeted fart's quick 0.58-second head-led hopping full turn (seven-unit visual height, four-unit arc, curled spine and simultaneous four-paw landing), plus small-plume smoke opacity. WASD settles him; C at the hamper preserves immediate local retry.

- [x] Draw the eager waiting pant as a small, rounded pink tongue attached beneath the muzzle, with a gentle bob and centre crease; keep the separate hoover bark/bite jaw animation intact — corrected 18 November 2026.

- [x] Speed up the complete verification workflow while preserving every check/assertion/frame rate: adaptive isolated workers (up to six), lazy failure snapshots and measured 27–29-second full runs versus 46.6 seconds with three workers on this Mac. Gameplay and the existing scenario scripts remain unchanged; explicit --jobs overrides remain available — completed 18 November 2026.

- [x] Replace the mega-fart’s ring of flat green circles with soft, overlapping billowing smoke: irregular interior/edge volumes, rolling shadows/highlights and age-driven curls, retaining the rising curved KABOOM text and existing gameplay — implemented 18 November 2026.
- [x] Require Shift+R for keyboard restart; ignore plain R/Caps Lock/repeat, preserve explicit button clicks and paused editing/browser shortcuts, update control hints and keep existing restart verification on the actual new chord — implemented 18 November 2026.

- [x] Hold C to reveal the current-position scent route and move with WASD. Take out the arrows and render the trail as soft, drifting blue wisps — revised 23 November 2026.
- [x] Give early pre-fart waiting an eager standing stance, forward attention and raised rapid tail wag — implemented 18 November 2026.
- [ ] Hint at every hidden item with a scent trail.
- [ ] Playtest how readable the soft scent is while steering, especially around corners. Human-tune the pre-fart anticipation pose.

- [x] Apply fart reactions to unengaged/roaming/working characters as well as active interactions: girls flee on the shared checked routes, Master says “Oh, Broichan, that's foul!”, and every present adult/cat can complain. Preserve safe furniture exits, carried ownership, busy cat delivery and the initial automatic-fart gate. Use Master, Mistress and Grandmaster Pa in visible copy, including display aliases for old browser story text while retaining original saved writing — implemented 18 November 2026.
- [ ] Human-playtest the provisional adult fart remarks/three-active-second speech overlays and repeated farting during cast congestion. Owned or busy cats complain at once; their escape waits for their existing task to release them.

Each unchecked item describes work that is not implemented yet. Where an item refers to current behaviour, that behaviour is stated explicitly so the intended change remains clear.

## Content and pressure design

- [ ] Create a new storyboard in the Story editor for when the girls enter the game.
- [ ] Show a storyboard confirming that Master has tidied the furniture before the girls start running, to signal the end of the Living Room level.
- [ ] Sort out the hamper part of the Stinky Stilton level.
- [ ] Rework the fart sound into a realistic-sounding fart using the raspberry James will record.
- [ ] Make the transition from Lego to Pa’s hoover level clearer.

- [x] Use James and Lorna in adult dialogue and Master and Mistress in Broichan’s perspective. Display story dialogue according to its speaker — implemented 19 November 2026.
- [x] Use Dad and Mum in the girls’ dialogue — implemented 19 November 2026.

- [x] Add an editable Christmas tree in the southwest corner of the living room — implemented 25 November 2026.

- [x] Implement approved living-room Task 1 as explicit major/subtask gameplay events, preserving the Master prologue, real refusal → rug storage → fresh B → actual furniture work, authored Task 1 copy, empty sequences, current-subtask hints and rug-and-furniture completion before the existing Lego transition. Early storage preserves work/ownership and skips obsolete requests; panels/skip/replay/editor cannot grant progress. Use two configurable shared phone reminders after repairs 2 and 4, retaining the focused QA contracts and independent saved writing — implemented 15 November 2026 on `codex/living-room-story-flow`.
- [ ] Clarify the first stage’s objective in the opening guidance. The whole Living Wing needs tidied. Only Master can right overturned furniture, and Broichan can pick up all the loose items. Finish the stage once all overturned furniture in the Living Wing is righted and all its loose items are put away. Recorded 23 November 2026.
- [ ] Try a new opening beat in which Broichan walks up to Master and yips instead of sitting by the stove. Master ignores him, then the first story panel appears — proposed 23 November 2026.
- [ ] Playtest the revised Task 1 as a complete ordinary human turn, including early tidying, practical loose-item work while Master repairs, and the two B re-engagements. The milestones/limit in `LIVING_ROOM_CHAPTER_CONFIG`, extended refusal dialogue and supplemental hints in `LIVING_ROOM_STORY_FALLBACKS` are provisional. Decide whether two or three reminders feel right; cat/Lucy interference and different attention tricks are still tentative and are not implemented. Check that the stage ends when the Living Wing furniture and loose items are all tidied.
- [x] Add the shared story-panel and writing-editor framework around existing mission gates, with placeholder copy/artwork, introduction/completion panels, editable objectives and progressive hints, manual advance/skip/replay, paused reading/editing, draft/apply/preview and JSON import/export — implemented 12 November 2026 on `codex/story-panels`. Existing mission order and rules are preserved.
- [x] Hold the game for one second between a gameplay trigger and its story window. Keep paging and replay immediate, leave empty sequences unpaused and preserve the Stilton countdown — implemented 19 November 2026.
- [x] Extend the editor into a separate implementation plan with editable major tasks/subtasks, panels, hints, start/completion descriptions and notes; support hierarchy rearrangement, plan preview and JSON/Markdown exports while leaving the game sequence and live copy unchanged — implemented 12 November 2026 on `codex/story-panels`.
- [x] Clarify the planning form with a task sidebar, major/subtask context, separate Brief/Panels/Hints/Notes sections, ordered panel summaries and purpose guidance. Keep overall introduction notes separate and preview only player-facing panel content — improved 12 November 2026 on `codex/story-panels`.
- [x] Automatically save Story editor adjustments to `story/plan.json` for Codex to read, retaining browser saves, manual save/import/export, accurate feedback, stable scrolling and gameplay isolation. Use the local launcher; protect different browser/file versions and competing tabs with explicit choices and atomic revision-checked writes — implemented 17 November 2026. The 700 ms debounce is provisional; wait for project-file confirmation before closing the browser.
- [ ] Write and review the task hierarchy, introductions, completion beats and hint ladders in the Story editor; the current brief now syncs to `story/plan.json` for programming. Replace greybox illustrations and playtest the implemented panel count/length against the short-turn pacing target. Add future mini-games through their real mission gates rather than story acknowledgement.
- [x] Implement the first short-turn household mission in ordinary play: fox-demon aftermath in the living room, six runtime-overturned existing pieces for Master to right (F29, F34 and F35 added 28 September), four opening loose props, a visible first phone interruption, and a compact staged clue to his bum-tache recruitment. Preserve the accepted applied furniture homes and shared pressure/tidy accounting; add deterministic `?scenario=living-room` QA without treating it as a formal level — completed 26 September 2026, expanded 28 September.
- [x] Add a short ordinary-play prologue: Master walks into the living room, looks at the fox-demon aftermath, says “What a mess!”, rights the overturned grey sofa, climbs onto it and sits playing on his phone. Broichan gains control and the existing tolerance window starts only after this beat; a bum-tache calls Master back onto clear floor, and six other pieces remain for the player and Master. `?scenario=living-room` skips the prologue but checks the same rug prerequisite — completed 12 October 2026.
- [x] Let recruited sofa-seated Master choose a collision-checked landing nearer his next repair, avoiding the initial circuit behind the sofa when the front is clear — completed 12 October 2026.
- [ ] Playtest and tune the prologue length, first mission's furniture positions, Master work duration, six-piece scope and hint timing; verify that an ordinary turn remains satisfying within roughly three minutes. Ordinary Task 1 now uses authored progressive hints and the configurable two-reminder schedule above. The focused QA's forced first-work pause, 14-second attention cue, 30-second stronger clue and seven-second completion display remain inspection tuning.
- [x] Sequence ordinary play through stored rug clutter, Master's furniture work, a bounded library camera cue, the existing girls/F/T Lego task, then Grandma/Grandmaster Pa's event-driven lobby arrival. An early Master call explains the rug prerequisite; the existing slipper is now a visible rug prop. The girls initially roam and create one required prop each; Lego stays packed until the living room is complete, then the girls physically return and tip it out for the library herald — completed 12 October 2026.
- [x] Make the rug/furniture → Lego handoff immediate: request the girls as soon as living-room work completes, sprint at Broichan’s full 355-unit/second speed through shared checked routes, end optional sitting waits, tip the blocks in 0.25 seconds and remove the ordinary library camera pause. Preserve active cuddles, safe furniture exits and owned-cat delivery — completed 17 November 2026. Sprint pace and tip duration remain configurable/provisional.
- [ ] Pan and zoom to the Lego area in the Reading Room before the girls tip out the blocks. Keep the girls and the tub in view through the tip, then return the camera to Broichan.
- [x] Keep the girls guarding until the mega-fart sends them away, including search, retries, the timed return and repeat visits; preserve story beats and the actual fart deadline, with early waiting/wagging beside the girls outside the Lego — corrected 17 November 2026.
- [x] Label the countdown “Farting in…” and restore the smaller directed plume after the timed mega-fart, with a separate quiet 0.23-second CC0 toot recording — updated 17 November 2026.
- [x] Automatically retry a blocked Lego push after the release grace, even if Broichan stays still inside; prefer another available girl and preserve full-body collision, outward escape and ownership — corrected 17 November 2026.
- [x] Move Grandpa’s hamper to the boot lobby and release the blue ribbon search after a real push-out, using shared checked navigation during search/retry; hold C to sniff and reveal the ribbon (restored 18 November); held-C arrival still discovers the hamper. Releasing C hides the ribbon while preserving its fixed cached path. It marks a fixed floor route independently of Broichan: walking, jumping, repeated pushes and crossing people cannot trim/replan it or cause flicker. Pauses hide the marker and freeze its animation, retaining the path; real discovery clears it — implemented 17 November 2026.
- [x] Wait beside an actual Lego girl (48-unit centre distance) rather than freezing at the edge of the 240-unit fart range; retain the automatic deadline and full radial effect — corrected 17 November 2026.
- [x] On the timed Stilton return, use checked navigation to walk Broichan up beside the girls when he enters the Reading Room. He waits there wagging until the original deadline — implemented 19 November 2026.
- [x] Keep the timed wait spot beside the Lego. Use the open approach from the east and continue past the stairs when entering from the north — corrected 23 November 2026.
- [x] Show the final 3–2–1 of the automatic fart countdown in the centre of the screen, using the actual remaining timer — implemented 19 November 2026.
- [ ] Give Broichan audible panting while he stands wagging and waits for the automatic fart.
- [ ] Extend the timed Stilton return from 10 to 15 seconds.
- [ ] If the automatic fart leaves any girl in the Reading Room, send Broichan back to the hamper to repeat the Stilton challenge before he can sweep the Lego.
- [ ] Let the big fart play out in full. Show post-fart panels and sweep signposts only after all the girls have physically run out of the Reading Room.
- [x] If Broichan fails the Stilton eating challenge, have him retch onto the floor and hold C beside the puddle to lick it up before retrying. The cleanup uses active play time and preserves household progress — implemented 19 November 2026. Playtest the provisional 0.65-second retch and 2.4-second lick.
- [x] Show the open hamper and let Broichan sniff each food. Replace repeated bites with a scrolling oesophagus, three steerable Stilton pieces and a full restart after the third wall hit. The H-menu shortcut opens the hamper — implemented 23 November 2026.
- [ ] Playtest the three tube profiles, steering momentum, speed progression and wall-hit forgiveness. Review the open hamper’s readability and the feedback for a wall hit and a successful gulp.
- [x] Integrate the revised Lego panels (empty major/eating intros, one refusal panel directing C sniffing and C lobby scent-search hint) and the living-room “Help” correction and display the requested 10-second automatic fart countdown prominently in large digits, pausing with the challenge — updated 17 November 2026.
- [x] Apply the latest Lego storyboard revisions. Finding the hamper opens “The Stinky Stilton” introduction instead of “Hamper found!” — updated 23 November 2026.
- [x] Correct the visible Lego start to include the full locked-F Stilton chapter, trigger kitchen panels on the first actual full-body push exit, make the automatic mega-fart affect all girls in the circular fog area without aiming, and remove the outline ring — corrected 17 November 2026.
- [x] Add the ordinary hand-ladled Stinky Stilton chapter: real push refusal → held-C lobby scent/hamper search → playable hold-E/release eating with stomach/queasiness and gurgles → timed automatic circular fog/loud fart → actual girls departure → real T + WASD Lego sweeping → Grandma/Grandmaster Pa. Local C-at-hamper retries preserve household work/ownership; F unlocks only after successful automatic fart — implemented 17 November 2026.
- [ ] Human-playtest the whole Stilton chapter. Review the boot-lobby hamper (1510, 1580), 68-unit sniff radius, practical return route/cast congestion, return deadline, 240-unit fart radius and 3.2-second green fog. Keep placeholder artwork until a later art pass.
- [x] Historical gate: ordinary farting originally unlocked when the Lego was tipped out; superseded 17 November 2026 by the successful automatic Stilton fart. Before then, avoid roaming girls' three-second cuddles; automatic release gives an escape cooldown based on the girl: Elizabeth 7 seconds, Julia 5, Lucy 3 (updated 10 November 2026). Keep later fart escapes and the focused girls setup intact — completed 12 October 2026.
- [x] Pause the taxi deadline and Grandma's bounded reprieve whenever pressure is disabled or its debug timer is frozen, preserving saved active-pressure time while shared household work continues — corrected 12 October 2026.
- [x] Implement the bedroom-wing retrieval in ordinary play after Grandmaster Pa recruitment, using the configurable Dyson cordless hoover in Elizabeth's bedroom (moved further up the wing on 7 November). Master physically leaves his finished-furniture sofa break, does household jobs in the reading/music room and corridor with directional/occluded sight, visibly sends spotted Broichan back through the doorway after dropping any carried object on clear floor in the wing (catch rule updated 7 November), and resumes household jobs (updated 11 November). Grandmaster Pa clears rug clutter while waiting and starts his existing warning/hoover only after delivery and a clear rug. Pressure OFF retains the challenge and eventual victory; deterministic `?scenario=stealth` uses the same systems — completed 2 November 2026.
- [x] Display Master’s actual yellow sight cone, clipped by walls/furniture and limited to the restricted wing, in ordinary and stealth QA play even with pressure OFF — completed 7 November 2026.
- [x] Earlier upper-wing patrol extension — completed 7 November 2026; superseded 11 November by incidental reading/music-room and corridor household jobs plus girls’ calls, with sight/return/recovery contracts retained.
- [x] Make the retrieval object the Dyson cordless hoover and use Grandmaster Pa’s exact request: “I'm no usin' some foreign hoover, Broichan! Away and get me the Dyson”. Keep its greybox silhouette, label, placement and dialogue in configuration — settled 11 November 2026.
- [x] Show the Dyson’s actual location with a bounded camera cue when Grandmaster Pa requests it, add a “Show Dyson” replay at its current loose/dropped position, and emphasise C hiding in the cue and at usable furniture entrances. Pause actors and pressure during the tour and return to Broichan — completed 11 November 2026; 0.65-second pans and 2.2-second hold are provisional.
- [ ] Decide why the Dyson was left in Elizabeth’s bedroom and polish its final appearance. The identity and Grandmaster Pa’s request are now settled; the prop remains greybox artwork.
- [ ] Playtest the whole turn near the roughly three-minute target, including Master's provisional 125-unit/second household travel, 480-unit directional sight, 2.4–4.5-second job pauses and the girls’ three-second call warning, narrow-corridor avoidance/hiding and full-cast congestion. Preserve accepted furniture/geometry while tuning.
- [ ] Playtest the full ordinary sequence, including Pa’s hoover, the kitchen spill and Grandma’s conversation, with the ten-minute pressure setting.
- [ ] List the categories of things that can be left lying around, and separately list the things that could be misplaced in the bedroom wing — recorded 5 September 2026.

- [ ] Develop Mistress’s responses as her window of tolerance narrows beyond the implemented mess-driven drain, Grandmaster Pa’s rug work and Grandma’s one-use conversation reprieve — recorded 5 September 2026.

- [x] Smooth the blue hamper scent around corners by blending overlapping transparent wisps and sampling continuously along the route — corrected 17 November 2026. The 23 November revision also removed the arrows.
- [x] Show expanding comic “KABOOM!” letters around the mega-fart cloud’s upper rim, with the opaque star removed. Text and fog rise together at a provisional 18 units/second; lettering grows over 0.45 seconds and fades by 2.2 seconds, using paused cloud age. Keep the cloud centre visible and later small directed toots free of this effect — revised 18 November 2026.
- [x] When a fart reaches nobody, have Broichan get a fright and complete one head-led 360° hopping turn and land with his original heading toward the fart (replacing the half turn and excessive tail chase); the revised trigger is no girl, adult or cat hit, including an untargeted automatic mega-fart. Have the head lead, the body curl after it and all four paws lift/tuck/land together; retain the fixed collision position, interruptible local recovery and paused timers; preserve carrying, initial F gating and cheese retries — implemented 18 November 2026.

## Controls and display

- [x] Close the dining north-wall escape through the sliding doors; include all five closed exterior doors in shared collision and sight, with walking/carrying, sprint-impact and restart coverage at 30/60/120 fps — corrected 12 November 2026.
- [x] Make put-away target contact register when the carried item touches its ring, with solid obstruction checks and correct-target priority for overlapping markers — completed 11 November 2026.
- [x] Add a clearly labelled Mute/Unmute button beside Details for music and sound effects; keep the preference across reloads and level changes — completed 10 November 2026.

- [x] Make the house walls white — completed 17 September 2026.

- [x] Draw the dining table over the dining chairs so their overlapping footprints read correctly from overhead, without changing furniture collision or accepted geometry — completed 22 September 2026.

- [ ] Add an in-game fullscreen mode and control — recorded 6 September 2026.

- [ ] PlayStation controller support — recorded 4 September 2026.

## Broichan movement and interaction

- [ ] Let Broichan jump over the girls to escape their pursuit. Consider also allowing him to jump over furniture — recorded 16 November 2026.

- [ ] If Broichan goes up to a toilet, he takes a drink; consider adding a thirst bar — recorded 11 November 2026.

- [x] Play one short yelp when Broichan is stunned, respecting master mute and existing pause/restart audio controls — completed 11 November 2026; now uses a real CC0 dog recording, with excerpt/gain awaiting listening review.

- [x] Increase Broichan’s maximum horizontal jump to 2 metres (150 world units), retaining the existing flight timing, safe landing and collision rules — updated 17 November 2026.

- [ ] Prevent Broichan from jumping onto F01, F02 or F03 — recorded 17 November 2026.

- [x] Separate the controls: C immediately sniffs/searches or enters a contextual crawl/hiding opening; hold C for the existing Lucy call. Space immediately jumps once per press, with no tap/hold distinction — implemented 16 November 2026.

- [ ] Replace the fixed 1.35-second sniff with sniffing that continues for as long as the C key is held down — recorded 5 September 2026.

- [x] Let Broichan slide past furniture he glances while walking and stop at square-on contact — implemented 24 November 2026.

- [ ] When Broichan runs into small pieces of furniture, have him knock them over so Master has to put them right again.

- [ ] Carried items should not squash into Broichan's body when he walks them into a wall — recorded 5 September 2026.

- [ ] When Broichan runs into another character, both Broichan and that character should suffer a stun penalty — recorded 5 September 2026.

- [x] Add Julia’s and Elizabeth’s window-end desk extensions and partial under-bed hiding from Master’s 10 November sketch: 76 cm wide, 54 cm straight before the curve and 70 cm overall projection. Only the shaded bed/desk area is crawlable, through either side using C then continuous WASD movement; the curved front and unshaded bed section remain blocked. Attached geometry follows the applied bed placement and rotation — completed 10 November 2026.

- [x] Keep Broichan’s exposed rear visible and detectable at crawl entrances; only fully covered body/tail points grant hiding. Distinguish exposed/hidden rendering, retain occlusion, and allow a caught crawling dog to exit physically before returning — completed 11 November 2026.

- [ ] **Lucy's bed: natural entry and lying-down concealment** — recorded 4 September 2026.
  - Current behaviour: pressing C within the bed's hide zone teleports Broichan underneath it.
  - Lucy's bed is high enough for Broichan to walk underneath normally; entry should use continuous movement, without teleporting or requiring a crawl.
  - Lying down underneath should make him less visible to Mistress. Being underneath and lying down should be distinct states and controls. Entry no longer grants full concealment: the current body/tail coverage check requires him to crawl fully under cover.
  - When implemented, check walking in and out, lying down and getting up, and the resulting visibility to Mistress. Keep this distinct from the sofa crawl interaction and compatible with the planned hold-to-sniff control.

## Navigation

- [x] Preserve movement across route points for the girls, cats and Broichan's forced returns, with full-body collision checks for smoothing and physical movement. Use only the remaining frame time after a girl arrives at a new activity; retain actual turns and collision recovery during forced returns. Dense routes, moving blockers, rotated furniture and task arrivals are checked at 30/60/120 fps — implemented 16 November 2026.
- [x] Share incremental A* searches across Master, the girls, cats, Grandma/Grandmaster Pa and Broichan's forced returns. Spend a combined provisional two milliseconds per active frame, with a bounded work cap and fair turns. Pending searches preserve tasks and reservations; superseded tasks, restart and furniture changes invalidate results. Movement still checks live collisions — implemented 16 November 2026.
- [x] Coordinate opposing walkers in narrow passages through shared right-of-way, increasing waiting priority and physical retreats into clear bays. Include followers blocking a retreat, preserve original tasks and carried items/cats, and use the shared search budget for courtesy routes. Pause, restart, task changes and furniture edits retain their existing ownership and geometry rules — implemented 16 November 2026.
- [x] Recover physically usable passages missed by the coarse grid using checked doorway anchors and bounded local two-unit refinement around openings, failed approaches and narrow furniture gaps. Keep ordinary successful routes on their configured coarse grid, preserve full-body/axis movement checks and the shared search budget, and retry stale moving-body snapshots without starving refinement — implemented 16 November 2026.

## Master

- [x] Replace the dedicated bedroom watch with shuffled reading/music-room and back-corridor household jobs. Girls who actually see Broichan in the wing call Master; a provisional three-second countdown gives time to hide, then Master physically checks the reported position and resumes his jobs. Sight, blocked-route recovery, cooldowns, pressure and restart share ordinary/QA behaviour — implemented 11 November 2026. Playtest the provisional books/music/light/latch reasons and timings.
- [x] Give revised ordinary Task 1 two bounded shared phone pauses after repairs 2 and 4; visible bum-tache recovery resumes work without resetting the budget. Opening/final sofa scenes remain separate, focused living-room QA still forces one early pause, and item-helper QA retains its existing behaviour — updated 15 November 2026, superseding the 12 October 12%/one-pause tuning.
- [x] After Master finishes the ordinary living-room furniture, stop his loose-item tidying fallback and let him walk back to the applied grey sofa, shoo perched cats onto clear floor, climb on and play on his phone. Shared QA checks blocked approaches, safe cat landings, Lucy's reservations and stable seated behaviour; his later household roaming now begins when Grandmaster Pa requests the misplaced object — completed 12 October 2026.
- [ ] Replace Master's simple greybox appearance with a recognisable likeness in a later character-art pass — recorded 5 September 2026.

## Grandma, Grandmaster Pa and the shared household

- [x] Increase Grandmaster Pa’s walking pace through the house from 82 to a provisional 140 units/second, keeping operating hoover passes at 43 units/second — tuned 11 November 2026.
- [x] Reuse Broichan’s nozzle-facing bark, opening jaws and forward snap for a deliberate player input. Each accepted press sounds once and keeps his carried item attached — updated 23 November 2026.
- [x] Prototype **Bark at the hoover** during Pa’s physical passes. The rug starts with muddy pawprints, crumbs and lint. Press V on the nozzle cue and dodge outside the ring with WASD to earn a short brisk pass. A mistimed attempt costs a brief recovery. H → Grandmaster Pa and the hoover starts by the rug — implemented 23 November 2026.
- [ ] Playtest the provisional bark window, dodge distance, recovery and brisk-pass reward with first-time players. Check whether the dirt, ring and timing read clearly with the full household moving and taxi pressure on.

- [x] Give Granny and Grandpa a distinct wait at the entrance after the airport taxi arrives. A real bum-tache call sends Grandma running and waving. Her one-use conversation at the door protects the entry clock and tolerance. Mistress spills Master’s cottage cheese and sauerkraut for Broichan to lick up in paced mouthfuls. Add the H-menu start and remove the towel in Elizabeth’s room and the shoe under the couch from household play — completed 24 November 2026.
- [ ] Playtest the 18-unit pot and 30-second entry window with first-time players. Check whether they notice the clock pause when Grandma reaches the door, release on the gurk and have time for their other chores.

- [x] Implement distinct greybox Grandma and Grandmaster Pa through shared ordinary-play systems and deterministic `?scenario=grandma-pa` inspection — completed 22 September 2026. Both now first appear in the east lobby after the ordinary living-room and library tasks; Grandmaster Pa waits for a bum-tache call, clears the rug and hoovers, while Grandma moves to help Mistress in the kitchen and waits for a second bum-tache call. The 24 November finale moves that call to after the taxi arrives. She can protect the tolerance meter during one conversation at the entrance. Collision-safe starts, physical navigation/recovery, ownership races and coexistence with Master, the girls, Lucy, cats and the tidy objective are checked. Accepted furniture and house geometry are unchanged.
- [x] Stage ordinary Elizabeth, Julia and Lucy from shared roaming/mess-making into library Lego play after the rug and furniture are sorted. The focused girls/family setups still start with Lego out; the shared fart and tail-sweep clearing task is unchanged. Keep detailed character panels and the map key hidden by default; **I** reveals them for inspection.
- [x] Give Mistress a visible provisional household task — soup stirring at the applied kitchen hob, grounded in her cooking/preparing-for-visitors design note. This occupies her during shared play; it is not the introduction comic.
- [x] Add four required household props (two books, a teacup and a slipper) to the ordinary and family-inspection mess. Granny and Grandpa’s physical entry now ends the game: untidy house fails; a tidy house starts a greybox Mistress/Broichan kissing close-up with animated tongues. With pressure enabled, early tidying waits for the guests; with pressure OFF, completing every tidy objective immediately starts the same victory screen, without guest arrival — corrected 12 October 2026.
- [ ] Playtest/tune family arrivals, Grandmaster Pa’s speed/work rate, the rug’s pressure contribution, hoover start warning and the approximately 15-second Grandma reprieve. Current values and consequences are provisional in `CHARACTER_DESIGN.md`.
- [ ] Assemble the final story sequence and decide level structure. QA routes are inspection configurations, not finished levels. Grandma/Grandmaster Pa are Mistress’s parents; Granny/Grandpa are Master’s parents arriving by airport taxi; the yako fight caused the living-room mess. Mistress’s birthday is the presentation occasion outside the story.
- [ ] Develop Mistress’s later household reactions and the production treatment of the taxi conversation and Kisses ending. The current close-up and dialogue are greybox placeholders. Complete final likenesses, textures, voices, production animation and introduction comic separately.

## The girls

- [x] Have nearby free girls actively chase Broichan for cuddles throughout ordinary play, keeping the existing three-second opening holds, later F escapes and whole-cast 7/5/3-second release cooldowns. Before the Lego is cleared, prioritise pursuit over new sitting/acrobatics, notice Broichan farther away, move faster and briefly search his last visible position. Restore the gentler pursuit and optional activities after the last Lego block is tidied. Protected tasks and the Lego handoff retain priority — implemented 15 November 2026, extended 16 November 2026.
- [ ] Playtest the stronger early pursuit alongside tidying and Master's two phone reminders, then the return to gentler behaviour after Lego. `GIRLS_CUDDLE_CHASE_AGGRESSIVE` provisionally uses 420/560-unit notice/break-off ranges, 190-unit/second pursuit and 2.5 seconds of last-seen memory; ordinary later pursuit retains 240/330/140. Tune crowding and routes while keeping the existing cuddle durations and cooldowns.

- [x] Give Broichan a cooldown after each cuddle ends, determined by the girl who released him: Elizabeth 7 seconds, Julia 5, Lucy 3. Every girl must leave him alone during that window. Apply it after both automatic release and fart escapes; pause it with Controls and clear it on restart — completed 10 November 2026.
- [x] End every cuddle automatically after three active seconds. Once F is unlocked, it gives an earlier escape — implemented 19 November 2026.
- [ ] When Broichan farts during a cuddle, aim the cloud towards the girl holding him, regardless of which way he is facing.
- [x] Restart the applicable reaction cooldown when a fart hits. A hit on a girl grants her full cuddle grace (Elizabeth 7 seconds, Julia 5, Lucy 3), keeping any longer grace already running. Adults and cats already refresh their fart reactions — verified and updated 19 November 2026.
- [x] Have girls reached by a pre-emptive fart run away before a cuddle or other interaction starts. They sprint once their checked exit is safe — implemented 19 November 2026.
- [x] Show a small countdown ring beside the cuddling girl, shrinking with the actual automatic-release timer and displaying the seconds remaining. Use an F/ESCAPE badge for untimed cuddles; keep the three-second opening hold and later fart escape rule — completed 10 November 2026.

- [x] Move Julia’s Lego seat to the marked spot north of the reading chair. Verify a hands-off shove out toward the passage — implemented 23 November 2026.
- [x] Let the girls reposition and push Broichan out of tight Lego spots while he stays still. Check both swept paths, use a sideways grip when needed, and try a new angle after a stall. The chair, wall and shelving cases complete with no movement input at 30/60/120 fps — fixed 19 November 2026.
- [x] Avoid long waits before a Lego push: check a usable approach and paired exit, retain a shared checked route for oblique contact and release a no-progress approach after a provisional four seconds. Preserve collision, pending search, F escape and the leave-circle latch — corrected 16 November 2026.

- [x] Fix Broichan being jammed after a blocked Lego push: route the approaching girl around his collision body, keep angled contact and paired movement continuous, preserve held movement through release, and prevent repeated grabs until he walks out of the circle. Actual held movement after release and non-overlap are checked at 30/60/120 fps — corrected 12 October 2026.
- [x] Let Elizabeth, Julia and Lucy occasionally walk to a clear side of an applied chair, sofa or bed, sit briefly, and climb back off during their shared roaming. Skip overturned or cat-occupied furniture, wait for blocked exits, and let Lucy answer a cat call from her seat — completed 30 September 2026. Seat selection and timing are provisional.
- [x] Make the Lego HUD and T-key hint use the same activity-state rule as the sweep: Lucy counts as having left when she departs the game, even while still physically near the blocks — completed 30 September 2026.
- [x] Elizabeth, Julia and Lucy's room-tidying changes the item count: they clear 3, 4 and 3 room items respectively before returning to the shared house — completed 14 September 2026. Each then drops a cleanable book and can resume obstructing or cuddling Broichan.
- [x] Keep the Lego scatter clear of the applied reading chair and leave a collision-clear tail-sweep approach/path to the tub; check the full swept segment before movement or receipt. Preserve every block, accepted furniture and genuine visible-tail contact. Clearance/search spacing remains provisional — corrected 10 November 2026.
- [x] While the tail visibly touches Lego during an active sweep, move each block toward the tub at least as fast as Broichan’s current tail-first movement, including diagonals; retain a 45-unit/second minimum when he is still. A block stops when contact ends.

- [x] Start the normal camera follow sooner so Broichan has more visible room for jumps; widen edge margins with the provisional 0.35 dead-zone scale and retain zoom/cue/world-edge behaviour — implemented 16 November 2026.

## Cats

- [x] Improve the overhead cat drawing, including paired ears on opposite sides of the head, feline proportions and readable paws/tail; correct Dusky and Columbo to entirely black coats while retaining Momo’s black-and-white markings — implemented 16 November 2026.

- [x] Implement the optional “Pesky kitties” challenge from `kisses-story-plan (5).json`: three separate real slowdowns unlock its authored introduction/hints; one visible B recruits Lucy for all three cats, one at a time. Delivered cats remain busy in her bedroom until restart, with no Lucy ownership, roaming, slowdown or recollection. Retain optional progress across chapters; safely pause collection for Lego after finishing any held cat, then resume. Keep panels/replay and mandatory completion gates independent — implemented 16 November 2026 on `codex/optional-cat-challenge`.
- [ ] Signal Lucy’s agreement to collect the cats more clearly to the player — recorded 17 November 2026.
- [ ] Playtest optional cat-collection pacing, bedroom landing positions and congestion alongside the living-room and Lego tasks. Supplemental dialogue/retry configuration and shared navigation tuning remain provisional; preserve three distinct slowdown encounters, one B recruitment, busy delivered cats and optional completion.

- [x] Make cats already walking back to furniture flee when Broichan approaches; preserve their faster escape once triggered without restarting its route every frame. Add ordinary-play return coverage alongside the resting-floor-cat checks — corrected 10 November 2026.

- [x] Let either the automatic mega-fart or a later directed toot make every reached free cat meow loudly, get down through a clear furniture access and flee at the shared 360-unit/second escape speed. Respect walls, direction/range, blocked landings and Lucy’s ownership/busy cats; avoid the vacated furniture for six active seconds, without optional-collection credit or an early F unlock. Use a real 1.325-second CC0 cat meow, with shared mute/pause/reset handling. Inspect with `?scenario=girls&position=cat-fart` — implemented 17 November 2026; flee avoidance and sound gain remain provisional.

- [x] Keep Dusky on the enabled Red reading chair through the Lego chapter until the mega-fart, with a real meow and checked escape when it reaches him — implemented 19 November 2026.

- [ ] Add the bedroom cat party/dancing: once all three cats have arrived, show them dancing together while Broichan runs around the house. Optional collection and persistent busy bedroom cats are now implemented with resting placeholders; the party animation and detailed behaviour remain to design — recorded 12 October 2026, collection implemented 16 November 2026.

- [x] Lucy carries only one cat at a time; Broichan can call her only after clearing every Lego block. Called from Lego play, she returns the cat to Lego; from later activity, she takes it to her room. A second completed C call releases her current cat through a collision-clear point before she can collect another. The focused cats check records cats handled across releases.
- [x] Unlock Lucy’s held-C cat removal and optional B recruitment after the entire Lego chapter is complete. Earlier qualifying cat encounters count toward the optional task — implemented 19 November 2026.
- [x] Keep the living-room rug in the cats' shared resting pool but treat it as floor level, not a perch. Broichan's approach sends a rug cat to raised furniture; it only makes him slow and glance over once perched. Autonomous actors avoid a rug cat as a floor actor.
- [x] Implement Dusky, Columbo and Momo as three distinct greybox characters through one shared cat system — completed 17 September 2026; normal-game Lucy calling completed 18 September 2026; shared furniture-pool behaviour corrected and added to the furniture editor 22 September 2026. All three usually rest at suitable reachable, unoccupied spots from the same preference pool: the chosen living-room rest spots (including the rug, stove and Broichan's bed, but not the media sideboard by default), the reading-room chair, all dining chairs, all kitchen stools and all human beds. The editor's per-piece **Cats may rest here** control updates that one shared pool through the normal draft, undo, Apply, persistence and JSON import/export workflow. They retain character-specific floor-outing timing and reactions. Meeting Broichan on the floor makes the cat choose a suitable spot from that pool; at a raised perch Broichan slows and watches the cat nervously while passing. All three share the same obstruction and collision-safe route-recovery rules, with no separate puzzle powers, and each can still be selected by Broichan's held-C snort-and-whine call, physically reached by Lucy and carried to her Lego or bedroom activity. Final art, animation and supernatural story mechanics remain later work.
- [x] Make Broichan's cat interaction more realistic: near a raised cat he keeps moving at a provisional slower pace and turns his head toward it; Lucy's held-C call becomes available once the Lego is cleared — completed 29 September 2026.
- [x] Correct cat nervousness while running: cap sprint speed at the same provisional pace fraction used for walking, without repeatedly multiplying sprint momentum; releasing sprint returns to the existing walking pace — completed 30 September 2026.
- [ ] Playtest whether the full cast crowds the current house and tune actor timing or placements before considering a larger level. Keep the accepted furniture and house geometry unchanged for this pass.

## Broichan's bum-tache animation

- [x] Let the bum-tache get Master, Lucy, Grandmaster Pa and Grandma’s attention from any side, regardless of target facing. Retain Broichan’s aim, finite beam, obstruction and real reveal timing; supersedes the target-relative ±π/2 restriction — updated 17 November 2026.

- [ ] The bum-tache should point down — recorded 4 September 2026.
- [ ] Broichan should pout while flashing his bum-tache — recorded 4 September 2026.
- [ ] Replace the current organ-like synthesised bum-tache sound with a more recognisable choir sound — recorded 5 September 2026.

## Broichan's tail-sweep animation

- [x] Broichan moves backwards tail-first while T is held with WASD and keeps sweeping until T is released; visible-tail contact now activates Lego homing into the tub — updated 17 September 2026.
- [x] Aim F's rear and gas along Broichan's facing at key-down using the bum-tache turn; turn T's tail towards its starting heading, follow the tail-first WASD direction and turn back on release — completed 22 September 2026.

- [x] Reduce Broichan's tail-sweep effect area so Lego moves only when it touches the sampled visible tail curve — completed 17 September 2026.

These are pending tasks, not implemented changes. The broader character and progression specification remains in [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md).
