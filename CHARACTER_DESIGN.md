# Kisses — agreed character and behaviour design

Recorded 4 September 2026 from James's character-design task, `01a06bd3-bf5b-7401-a082-b8ea70965b45`.

This is the current design record. Implementation status is recorded separately below; the full cast and encounters are not yet implemented or playtested. It supersedes conflicting character, recruitment, progression and premise statements in the older `game_design.md`. The game is called **Kisses**, not Broichan's Big Tidy.

## Scope and premise

- There are only three levels. Keep the game short, understandable and funny for Lorna, who is not particularly interested in computer games.
- Broichan is the sole directly controlled character. He is very clever: he recruits people and exploits their natural behaviour, without selecting NPCs and issuing task orders.
- Do not carry forward the old XP economy, character tiers, recruitment costs or point-and-click command system. James has specifically allowed training that strengthens farting; its small-scale implementation remains undecided.
- At the start, Lorna prays to Jesus for help. Our Lord empowers Broichan to understand and help her. The bum-tache is one of these granted powers. Detailed opening staging belongs in its separate task.
- Lorna does not realise Broichan is helping her during the first two levels.

## Broichan's appearance and animation

- He is a **fox-red Labrador**. The current grey/blue placeholder colour is wrong.
- He needs a visible, articulated tail and a body that can bend round, with a head that can look back over his shoulder.
- Sweeping and bum-tache poses must remain readable from the normal overhead view.
- The bum-tache bends his existing Labrador body without elongating it into a sausage-dog shape. The implemented bend uses a fixed-length curved spine and a continuously sampled body outline, avoiding kinked curve joins.
- Looking back is an automatic part of sweeping and bum-tache, **not a separately controlled movement** (James's correction during implementation).
- Ordinary movement has four animation states: sitting when stationary, walking, running and crouching. Sitting must be still, including the tail. Under furniture he stays crouched when stopped. Walking and running need distinct canine gaits. Visual transitions must not delay movement input.
- He carries ordinary loose items in his mouth. Lego is cleared using his tail.
- Cats intimidate him and can obstruct his route. A nearby operating hoover provokes him to attack; recruitment never gives him direct control of the hoover.

## Bum-tache and recruitment

- Broichan flashes the moustache-shaped hair around his bottom to recruit a character.
- When B is pressed, his current facing direction determines the audience direction X. He plants his feet, turns side-on to X, curls his body so both his nose and bum point towards X, and lifts his tail to present it. The raised tail folds away from X over his rump. Its visible silhouette must always point away from the target, including when the target is north; it must not resemble another nose growing out of the tache. This supersedes the earlier instruction to point the tail base towards X. The tache must not occlude the tail.
- The glorious light **emits from his bum towards X**, accompanied by an angelic **"aaaah!"** It is not a shaft shining down onto him. This is a special power granted by Our Lord. The aaaah should arrive promptly as the presentation settles, without a noticeable pause.
- The target visibly notices. Once involved, the character acts according to their own nature; Broichan does not assign tools, destinations or tasks.
- Bum-tache and farting are distinct actions: the display recruits, the fart drives people away or releases him from cuddles.
- Exact controls, targeting, timing and following behaviour are still prototype decisions.

## Farting, Lego and tail sweeping

- In at least one level, the girls have made a mess playing with Lego in the reading room. Broichan must fart to make them clear the play area before he can clear up; they remain in the level and go to tidy their own rooms.
- This encounter is where the fart skill first becomes available and is demonstrated. Do not introduce a mandatory fart elsewhere first.
- Broichan then looks back and sweeps the blocks with his tail. Do not substitute collecting each Lego block in his mouth.
- Farting emits a visible green gas cloud. Characters react with lines such as **"Broichan, that's disgusting!"** and move away. Voices and accents will be developed later; temporary text is sufficient for the greybox.
- Fart supply is limited. Strength can increase through training. A bigger fart clears space more effectively, but if it pollutes the kitchen it can chase Lorna away and reduce her window of tolerance.
- The girls also cuddle Broichan. Farting makes them release him, giving the limited resource more than one use.
- Still undecided: supply/replenishment, training method, strength selection, gas reach and duration, and where the swept blocks must end up to count as tidy. The provisional sweep control is hold **T** plus **WASD** to back tail-first while sweeping continuously.
- Prototype requirements proposed in this task: provide enough supply for the first demonstration; make gas spread readable and respect walls; prevent permanent trapping in cuddles before unlocking farting or when supply is empty. The exact release fallback is not settled.

## Character behaviour

### Lorna

She pursues her own activity (cooking, preparing for visitors, anticipating her evening) and takes on unfinished housework when necessary. Her behaviour is especially useful in the first two levels because she does not know Broichan is helping. Avoid early acknowledgments that imply otherwise.

In levels where she brings out the hoover, warn the player. Having to hoover makes her window of tolerance shrink faster; Broichan attacking makes matters worse again. A recruited helper hoovering instead helps her tolerance. Exact numerical effects remain to be designed.

### Lucy and the cats

Broichan recruits Lucy to deal with a cat blocking his way. She picks it up and takes it to her bedroom for cuddles; the cat does not simply flee to another spot.

The implemented greybox interaction is contextual rather than a general NPC command: when Broichan is close to an eligible obstructing cat, holding **Space** for 0.6 seconds escalates his sniff into loud snorting and whining. The nearest cat is selected and locked by stable ID for that call. Lucy hears him from her current activity, walks through the house to that specific cat, picks it up affectionately, carries it to her bedroom and resumes what she was doing.

Lucy loves the cats and is sensitive to suggestions that she is unkind to them. Show affection and some acceptance from the cat, not a wholly resistant animal or cruelty. A dignified, resigned passenger settling into affection is a possible comic treatment, not a fixed animation.

The cats have supernatural powers. Their heroic exploits can create the mess. Their power contrasts comically with being carried off for cuddles, without making Lucy the villain.

### James

- **Unrecruited:** always gets in the way.
- **Recruited:** becomes imperfect but useful help. Usually puts a chosen item away without supervision, but occasionally becomes stuck pondering it in an inconvenient place.
- Flashing the bum-tache again interrupts a stuck pondering stupor and gets him moving.
- After completing a delivery, he may stop to look at his mobile phone and need reactivating with the bum-tache. The phone is a character behavior shared by ordinary play and the dedicated test scenario.
- Make both low-frequency failures and their recovery visible. Randomness selects between clear authored behaviours at activity boundaries; it does not produce invisible command failures.

### Pa

A competent practical helper. Broichan gets him involved, and Pa notices and tackles the work himself. He may independently hoover, helping Lorna while creating a hazard for Broichan. No progression tier is required to justify him.

### Grandma

Chatty; can keep arriving guests talking at the entrance. James suggested approximately **15 extra seconds** as an initial value. Treat this as a bounded reprieve, not an indefinitely renewable delay. Exact interaction with the pressure model remains to be implemented.

### Elizabeth and Julia

Elizabeth reads. Julia does acrobatics in the living room. The first implemented greybox routine has Julia approach the applied grey sofa from the north, forward-roll north-to-south over its back, land sitting on it, pause, stand from its south side and continue roaming. Both naturally get in the way. The girls also play with Lego and cuddle Broichan; farting clears the immediate play area or secures his release. After the Lego fart encounter Elizabeth, Julia and Lucy remain in the level and walk to their own bedrooms. They tidy 3, 4 and 3 items respectively, reducing the level's remaining-item count, then return through the shared house, drop cleanable items, alternate local random wandering with randomly chosen collision-aware destinations beyond the library and can cuddle Broichan again.

## Level completion: Kisses

When a level is achieved, Broichan runs over to Lorna, knocks her down and licks her furiously. She wriggles and waves her arms like an upturned turtle, shouting **"Broichan, get off!!"**

This is the signature reward sequence and explains the title. The level has already been won; her protests are part of the celebration, not a new tolerance failure. Detailed animation and voice performance remain to be built.

## Scenario context, not detailed level design

The scenario discussion identified three seeds: James's late notice that his parents are arriving for a week; Wednesday prayer group arriving at 10; and a hoped-for film and takeaway disrupted by the cats' supernatural battle. Ordering is not fixed here.

For the film/takeaway scenario, James specified Lorna initially in the bathtub, the girls away at Christian camp until morning, James returning in time for dinner, and the cats battling a supernatural fox **in the living room**. Broichan is outside on the lawn, aware of the tumult, rather than asleep indoors. This was considered as a possible first level. Do not develop or lock its opening in this character task.

## Implementation sequence and testing boundary

1. Refresh the greybox against the latest accepted layout in a separate task using `GREYBOX_REFRESH_INSTRUCTION.md`.
2. Make Broichan recognisably fox-red and articulate his head, body and tail.
3. Prototype the bum-tache pose, light, angelic sound and one character's recruitment response.
4. Prototype the reading-room encounter: girls playing → fart unlock/demonstration → girls go to their rooms → tail sweeps Lego to its agreed destination → Lucy answers Broichan's call and removes an obstructing cat.
5. Test James's recruitment, distraction and re-recruitment separately, then the other character interactions and success celebration.

Test readable poses, useful recruitment, gas boundaries, resource exhaustion/cuddle escape, Lego completion, and the ability to finish an encounter. Use small encounters before detailed level assembly. Record verification with each implementation-status section below.

## First character implementation — 4 September 2026

James subsequently authorised branch creation and implementation with “OK, off you go then”. Work is on `codex/broichan-character`. Layout data remains unchanged, so this can be combined with the separate layout-refresh work later.

Implemented: fox-red articulated Labrador, automatic over-shoulder glance/body bend, tail lifting/sweeping, bum-tache reveal/light, temporary synthesised /ah/ cue, B/T controls and buttons, mute, interruption and integration with carrying/crawling/sitting. Looking back has no separate key or button. Existing movement/collision logic and collision radius remain in place.

Directional refinement: B remembers the original audience direction, rotates Broichan broadside and points both nose and rear towards it. The beam is emitted from the rear, directed outwards. Nose/bum/body geometry and the actual drawn beam are checked across eight directions by `verify-bumtache-direction.mjs`; north/east presentations were inspected in the browser. Carried items follow the turned nose. The raised tail folds away from the audience and draws above the rump. Its height is illustrated away from the audience in the overhead view, keeping its visible tip behind the tache in every facing direction. The temporary audio cue is now 20 ms after the pose settles, with a 100 ms attack.

Further correction: the broadside bend keeps his current body length. Walking starts immediately on key-down at its ordinary speed. Tap detection happens only on release, without delaying held movement. A quick release within 140 ms finishes a four-world-unit step only when the press has not already moved him that far; distance already walked counts towards those four units. The remaining distance animates over a short stride, and a new held input takes over immediately. This replaces the earlier forced 180 ms opening stride. A completed held walk adds no tap on release. The body, immediate input and tap completion are covered by `verify-compact-pose-and-taps.mjs`.

Verified: nine regression scripts pass; browser inspection confirms poses/light, audio scheduling, held-item attachment/drop, pause, movement interruption, and pose rejection under furniture followed by restoration on exit. The sound is a temporary synthesised choir; its timbre awaits James's listening review.

Not yet implemented: James or other recruits, farting/resources/training, Lego sweeping physics, full level encounters or the Kisses completion sequence. The next character is James for recruitment/help/distraction/re-recruitment testing.

### Locomotion implementation

Walk and Gallop leg curves are extracted from the CC0 Quaternius Husky rig, with separate shoulder/elbow/paw and hip/stifle/hock/paw chains. They drive the existing 2D drawing; no 3D renderer is introduced. See `assets/animation-reference/README.md` for source and extraction provenance. Sitting and crouching are authored adaptations, with shorter Walk-derived steps while crouched. Visual sit/stand transitions take approximately 160 ms without gating movement. Gait phase advances by actual travelled distance; sitting and stationary crouching freeze it. B/T take priority over seated idle. `character-motion-review.html` provides an enlarged comparison of the four locomotion states plus sniffing and the bum-tache tail with pause and facing controls. This is the first movement pass; The first photo-based appearance pass is recorded below.

Movement refinement from James’s overhead photographs: keep upright walking and running paws close beneath the flanks, not splayed like a lizard. Crouching deliberately uses a wider, splayed bent-leg stance. The body must sway sideways and rise/fall with each gait. Shoulder/hip sway, elevation and yaw are now extracted alongside the leg curves, with a stronger running bound and subdued crouching motion. The head, tail and carried-mouth anchor follow the torso; leg roots follow it while paws stay grounded. Sitting remains still.

Running-to-walking refinement: releasing Shift while a direction remains held must decelerate the actual velocity gradually to walking speed, with surface-dependent braking and gait blending driven by that speed. At 1.00× wood friction, wood retains momentum longer than brick; the restored slider scales wood braking. Releasing direction during this slowdown preserves sprint coasting. Ordinary walking still starts immediately. Sprint intent selects the running gait in every heading as soon as Broichan moves. The movement comparison now includes a “Slow to a walk” control.

Left/right symmetry correction: ordinary left-facing poses mirror the corresponding right-facing poses horizontally, including footwork, torso sway, vertical bounce and mouth attachments. The earlier 180-degree rotation reversed sway against the screen-vertical bounce and made leftward running visibly flatter. Height now projects consistently through the mirrored transform. B/T retain their audience-relative geometry. `scripts/verify-locomotion-mirroring.mjs` checks the transformed drawing geometry and anchors for 1,152 paired poses across sitting, walking, running, crouching and transitions, including diagonal headings.

Bedroom-wing return: when Lorna sends Broichan back, he runs along the collision-aware return route at a configured speed of 355 world units/second. Forced return explicitly selects the gallop, including shortened waypoint approaches without Shift input. Arrival ends the running state and restores player control at the safe doorway.

### Integration with the refreshed main branch

The character branch was fast-forwarded to main at `7b5c9f1`, then the saved character changes were reapplied and overlapping edits reconciled. The refreshed v66 gameplay geometry, rotated-chair collision, patrol route and hiding exits are retained. Controls again includes the saved **Lorna enabled** switch (off by default) and **Wood friction** slider (3.35× default). The newer four-unit animated taps, immediate held movement, run-to-walk deceleration, mirrored gaits, B/T actions and running forced return are preserved. Wood friction now also scales run-to-walk braking. The original layout record remains in `LAYOUT_REFRESH.md`; its historical six-unit tap description is superseded by the character refinement above.

### Sniffing and curved bum-tache tail

Space now plays a 1.35-second authored sniff: head lowering, short nose movements and a return to the standing pose. It plays for a successful reveal or an empty search. Sniffing overlays a slower walk (100 world units/second, versus the ordinary 215), including footwork and torso motion, and allows steering and short taps. Walking and running both decelerate towards this pace using floor physics. When Space is pressed during a run, momentum is retained and the existing floor physics decelerates him to walking speed before the sniff animation clock starts. Held Shift is overridden until the sniff finishes, then resumes running if still held. A second Space still enters a revealed crawl opening without waiting. The carried-mouth anchor follows the head.

The CC0 reference has six tail joints (Tail1–Tail6). Their relative link lengths are extracted into `src/canine-tail-data.js`; the raised pose rotates these fixed-length links and draws a smooth, tapered curve through their projected positions. Lift is distributed from the base to a vertical final link, with a visible side bend. The silhouette remains folded away from the audience in all eight tested directions and draws above the tache. The source supplies a rig, not anatomical movement limits; these presentation angles are authored, not a claim of a validated canine range of motion.

The movement study includes looping enlarged sniff and bum-tache cards. `verify-sniff-and-tail.mjs` checks sniff motion, mirroring and cancellation, all six joints, fixed segment lengths across the lift and a visibly curved rearward projection. Runtime checks cover walking and tap preservation, gradual braking before sniffing in four headings, held-Shift override/resumption, and sniff-to-crawl entry.

### First photo-based appearance pass

James authorised this pass after providing seven photos. The renderer remains a stylised overhead drawing, with the existing animation rig and gameplay collision radius.

- Photo 2 (`9F76B292-0707-4671-8C3C-A2C2D656E6B1_1_105_c.jpeg`) guides the full shoulders/ribcage, tucked waist, rounded haunches, close ears and visible collar.
- Photo 4 (`7C9EBEA2-4B99-4E13-864C-D8200F316FE0_1_105_c.jpeg`) guides his lean standing proportions and the tail's taper and length.
- Photo 7 (`884B4F35-4D49-4189-854A-8F5819206C72_1_105_c.jpeg`) guides the warm copper coat, softer lighter muzzle, brown-pink nose with dark nostrils, brown eyes and woven dark collar with pale crossings.

The body now has a shaped waist and ribcage instead of an ellipse. The head is one continuous skull/muzzle silhouette, with rounded folded ears and smaller eyes. Its length is scaled relative to its width to avoid an oversized head. The mouth attachment uses the same scale. Thinner outlines, low-contrast coat shading and deterministic short fur marks replace the thick outline and bright stripe. The ordinary tail has a fuller root and shorter rounded taper; the raised tail retains its six-joint curve and vertical tip. The photographed white chest marking is underneath, not a white patch on the overhead back.

All details follow the existing body/head transforms. Physics, action timing, controls, collision and the master layout are unchanged by this appearance pass. `character-motion-review.html` now includes tail sweep and a Game size / Enlarged / Detail selector, alongside the facing and pause controls. Browser inspection covered the actual game scale and enlarged movement, sniff, bum-tache and sweep poses. Existing checks cover mirror symmetry, fixed spinal length, directional attachments, tail geometry, locomotion and the gameplay interaction routes. The likeness remains open to James's visual review.

Appearance correction: James found the first pass too broad around the shoulders. The front-body outline is now about one fifth narrower at its fullest shoulder section, tapering into the neck while retaining the haunches, fixed spine and animation anchors. Coat shading follows this revised outline.

Back-shading correction: James found the coat too flat. Darker flanks and dorsal fur now contrast with lighter shoulder and haunch planes, giving the back visible volume. These layered shapes follow the same skin deformation through bum-tache and sweeping; the narrowed outline is retained.

Adult-head refinement: James found the head too puppy-like. The head is now slightly longer and narrower, with a less domed crown, longer muzzle bridge, ears tucked closer to the cheeks and smaller eyes/highlights. The substantial brown-pink nose and gentle expression remain. Mouth attachment shares the revised length scale for carrying and turned poses.

Eye refinement: the reduced eyes became dots at gameplay scale. They are now slightly larger, with a warmer visible iris, dark pupil/rim and clearer catchlight, retaining the adult skull and muzzle proportions.

Muzzle proportion correction from overhead photos 2 and 5: retain the near-equal muzzle/skull lengths and blunt nose, but narrow the bridge and middle of the muzzle below the eyes. The mid-muzzle half-width is reduced from 3.8 to 3.3 local units; muzzle shading and cheek contours follow it. Nose, eye size and mouth attachment stay as accepted.

Facial-form refinement: James's seated frontal photo (photo 1, supplied again as a screenshot) shows a clearer distinction between the head, forehead and muzzle. Shaped crown and brow planes now sit above soft cheek/stop shadows. A short central fur groove ends at the brow; a narrower copper bridge leads into the blunt nose, with lighter fur confined to the muzzle sides and jowls. These surfaces replace the single pale muzzle patch without hard internal outlines. The accepted outer proportions, readable eyes and mouth attachment are retained. The motion study was inspected across locomotion, sniffing and turned action poses; the 1,152-pose drawing/attachment mirror check passes.

Further lean-body correction: James still found the torso too broad in the game. Torso width is reduced another 14%, preserving its length and shoulder/waist taper; dorsal shading and fur marks follow that width. Upright leg roots and the seated stance are brought closer underneath him, with less seated haunch spread. Crouching retains its deliberately splayed legs. The head proportions are retained.

Running reversal correction: James reported an instantaneous vertical reversal in the playable game. The tested velocity traces were equal across axes, but the body heading was assigned immediately from input, so it flipped before momentum had finished braking. Running/momentum turns now rotate at a bounded 14 radians/second (about 0.22 seconds for an about-turn), while ordinary walking and movement from rest retain immediate facing. Existing surface-dependent velocity braking is retained. The runtime regression now checks actual Shift/WASD events, velocity and body heading together in all four reversals on clear wood/brick patches at 30/60/120 fps, using the default 3.35 wood friction. This verifies the removed heading snap; the original direction-specific velocity discrepancy was not reproduced.

## James recruitment implementation — 4 September 2026

Implemented on `codex/james-recruitment`, created from clean local `main` at `52900ee` and fast-forwarded into `main` at `5484858`. The separate `ac75` worktree's pending TODO edits were copied into this branch without altering that worktree. The accepted master drawing, `src/level-data.js`, Broichan's renderer/actions/movement and the Lorna/friction controls are retained.

James is a simple blue-shirted overhead human with a physical collision body. The current placeholder uses one consistent fair, light-peach Caucasian skin palette with a lighter outline; a recognisable likeness of James remains later character-art work. Unrecruited, he stands in the way and drifts into a nearby moving Broichan's route. A visible bum-tache reveal recruits him: he turns, lights up, speaks, then selects loose work autonomously. The existing action's single reveal event supplies the actual drawn bum position and light direction; key-down alone does not recruit. Recruitment tests James's rendered head against the finite 120-unit light cone and retains solid-wall/furniture occlusion. Standing, pondering or distracted James must also be looking towards the source. On the sofa his head rests at the east end but his face turns west towards his feet, so a clear cone from the west activates him. Recruitment preserves this body orientation rather than swapping his head and feet. When standing, pondering or distracted, he notices a nearby visible Broichan and looks towards him. This makes approaching into view usable without selecting James or issuing a command.

James begins lying east-west on the grey living-room sofa with his feet pointing west. Broichan approaching or moving nearby does not wake him. A visible bum-tache reveal activates and recruits him on the sofa; after the reaction he gets onto the playable floor and starts helping. Once recruited, he walks at 105 world units per second and usually claims a loose item silently, then takes it directly to the correct destination without further input. Each pickup has an 18% chance of making him stop 18–38 world units into that delivery route. The failure is discarded unless at least 70 world units of clear journey remain beyond the combined James and destination radii, and the same clearance is checked when the stop triggers. An item picked up close to where it lives is therefore put away normally. The stopping point varies with the item and route. This is a stuck state rather than a mandatory delay: a visible bum-tache reveal preserves the carried item and gets him moving again.

The bum-tache activation point is 0.26 seconds after pressing B: the dedicated bum-tache settle is 0.24 seconds and the reveal follows 0.02 seconds later. That reveal starts the bum-tache display timer and temporary synthesised /ah/ cue together. Audio analysis of James's supplied reference recording places the voiced word at approximately 0.87–1.47 seconds; the full file's 2.56-second duration includes lead-in and trailing room noise. Broichan holds the fully pointed pose and light for that 0.60-second voiced duration, while the cue starts and finishes with the display, then returns to normal over 0.16 seconds. James subsequently judged its timbre organ-like; replacement with a recognisable choir remains follow-up work. This preserves the accepted drawn reveal, cancellation rules and the timing of Broichan's other actions.

The Canvas camera begins centred on Broichan. It supports Broichan-centred zoom from 65% to 225% using an ordinary two-finger vertical slide over the map. Each zoom change centres the view on Broichan rather than the pointer. Zoom changes only the view transform: world positions, movement, collision, sight, interaction ranges and master-layout geometry remain unchanged.

The marked reading-room chair has a provisional runtime playability override: it is slightly smaller and tucked farther into the south-west corner to leave Broichan a clear route below the stairs. The accepted v66 master-layout record remains unchanged while this placement is playtested.

James walks at 105 world units per second. Routine pickups are silent. A rare pondering failure occurs at a variable point 18–38 world units after pickup, but only while at least 70 world units of clear journey remain beyond the combined James and destination radii; he then admits he does not know where the item goes. A nearby item is put away normally even if its pondering roll succeeds. After every completed delivery, the completed-item message remains visible during a short pause. If work remains, a separate 40% roll may then make James stop where he is and look at his mobile phone. The timing is unpredictable, while the phone is clearly visible in both hands and the state is labelled without recolouring James. Phone use earns no tidy progress and persists until another reveal. That reveal makes him put the phone away and restores autonomous useful work. Later pickups and deliveries make fresh rolls, so James can normally be left to work but cannot be trusted without occasional observation. The regression harness injects a fixed random sequence to cover both failure and uninterrupted-autonomy paths without making browser play deterministic. This behavior belongs to James and is shared by ordinary play and the dedicated test scenario; it has no authored dependence on the house layout.

The dedicated `?scenario=james` encounter contains eight different reading items scattered around the shared rooms and uses the existing library shelving destination. Their placements are authored in `src/james-scenario.js`, separate from master geometry. The larger workload makes James's usually autonomous help and occasional failures observable without relying on long searches through the narrow service-room doorways. Practice starts with the timer frozen; `?scenario=james&position=passage&pressure=1` preserves the same setup but starts Lorna and the tolerance clock for time-pressure tuning. The window starts falling immediately; each stored item slows its continuing drain without restoring tolerance already lost. Controls provides a saved numeric **James full-mess time** in seconds, defaulting to 30 for this level, which changes the live drain without refilling the bar. All saved practice controls remain available. Resuming a manually frozen timer closes the controls panel and returns directly to play, because gameplay and its clock pause while that panel is open. In the normal game James chooses from its existing loose items. Hidden/revealed furniture items remain Broichan's investigation work. Both actors use one shared claim/drop/store transition: a carried item has one explicit owner, only that owner can release or complete it, and storage consumes ownership once. Storage now tests the carried item's visible position and requires its whole logical bound to enter the destination marker; Broichan's body may remain outside. Actual stored-item state drives the existing progress and pressure calculation. Broichan can still finish items himself.

Prototype decisions retained for later review: James's greybox likeness, exact timing/range and future placement within final layouts. This scene does not add NPC commands, tool assignment, XP, hoover tolerance modifiers, automatic dog attacks on hoovers or other cast encounters. The downward-pointing bum-tache and Broichan pouting while flashing remain pending alongside Lucy's-bed entry/concealment work in `TODO.md`.

### Recruitment validation

The full encounter was played in the browser at `http://127.0.0.1:4177/?scenario=james`, served with an explicit directory pointing to this checkout. Keyboard play confirmed physical obstruction, the initial golden reaction, carrying and stationary pondering, a successful stupor interruption and real delivery. The earlier wrong-hoover demonstration was removed in favour of James's mobile-phone distraction. A fresh browser play confirmed that he stopped with his phone after two real deliveries, made no progress while distracted, responded visibly to a correctly aimed bum-tache and then independently put away a third item. The expanded preview visibly showed the eight scattered items and `0 / 8`; James's recruitment response was already visible 0.33 seconds after the B input. The runtime regression drives the same game update and input functions through all eight one-time deliveries, verifies all nine encounter milestones and resets to eight loose items with unrecruited James.

James now checks the full combined character radius before leaving the sofa. If Broichan occupies the standing space, James remains lying down, is labelled as waiting to get up and says “Get out of the way! You are a snorter!” He begins the existing get-up animation as soon as the landing is clear. This prevents the transition from creating an overlap that neither character can escape.

Browser play exposed an expensive search when Broichan completely blocked the narrow passage. James's navigation now searches incrementally, capped at 24 nodes and a 3 ms search budget per frame, with cached static walkability. He tells Broichan “Excuse me” or “Get out of the way”, retains physical collision, and resumes when Broichan steps aside. The navigation uses the existing floor-bridge admission padding while checking James's full 17-unit radius against actual walls and furniture; applying a larger radius again to the already padded bridge regions had incorrectly disconnected a clear doorway. Continuous swept-circle checks prevent near-tangent furniture shortcuts from selecting routes that movement cannot traverse. No master geometry was changed.

All 20 `scripts/verify-*.mjs` checks pass. The new `verify-james-recruitment.mjs` covers the complete autonomous loop, both ownership-race orders, correct destination and one-time completion, head-cone intersection, standing and sofa gaze, occlusion including thin walls and rotated furniture, real B reveal timing and cancellation, repeat suppression, settings pause, reset, a physical obstacle detour and bounded blocked-passage recovery. It checks that ordinary play and the dedicated scenario share the same phone-distraction behavior. Existing layout, hidden-item, pressure, Lorna return, carrying, locomotion, B/T, sniffing, tail and movement checks continue to pass. The independent substantive review found an accidental-pickup risk in the practice setup; the atlas was moved clear of Broichan's initial sidestep before the final playthrough.

### Position comparisons

Three repeatable QA placements run the same character logic and eight-item ownership rules while ordinary behaviour uses fresh random rolls. `position=passage` begins with James lying on the grey living-room sofa, feet west and face turned towards them; Broichan starts in the marked clear position west of the sofa, where the rendered light reaches James's head. Only the bum-tache activates him, after which he gets up and starts the route towards the library. `position=open` begins on the living-room rug, separating the actors and items; James visibly chooses longer routes around accepted furniture. `position=wall` starts James and Broichan on opposite sides of the living/dining divider. The tempting initial flash is rejected, and walking north around the divider allows an ordinary successful recruitment from its clear side. These are comparison tools for James's behavior, not levels or fixed final placements.

Browser comparison exposed two targeting edge cases. Recruitment now tests James's drawn head against the same finite trapezoidal cone used by the Canvas renderer, rather than approximating his whole body with a wider angle. James must face the source while upright; while lying east-west on the sofa he looks west towards his feet. Solid occlusion remains, so the wall variant still rejects its blocked initial flash. Final level placement and the preferred amount of route distance remain open design choices.

## Girls encounter implementation status — 14 September 2026

The focused `?scenario=girls` prototype now implements the first recorded sequence without treating it as a finished level: Elizabeth, Julia and Lucy begin in a collision-clear inward-facing triangle around the browser-annotated reading-room play point, with twelve visible scenario-owned Lego blocks concentrated between them and the provisional tub at its separately annotated shelving position. If Broichan enters the circle before the initial fart, the nearest playing girl walks to him, takes hold, pushes him physically to a collision-clear point beyond the circle edge and releases him there before returning to her place; both actors travel together and Broichan's controls are locked during the restraint. This introduces no special escape rule. His ordinary **F** fart remains available during the push and, as elsewhere in the encounter, every girl reached by its bounded rearward cloud reacts and leaves the Lego game. Broichan's provisional fart action has an unlimited birthday-day supply; genuinely reached girls clear the Lego area, traverse the house and tidy 3, 4 and 3 bedroom items; and holding **T** keeps the tail sweeping while **WASD** backs Broichan tail-first. Releasing **T** ends the action. Lego seeks the tub at 45 world units per second only while it is physically touching the sampled curve of the visible tail during an active wag. It stops as soon as contact is lost, including between passes or whenever **T** is released, so ordinary pieces require several genuine tail contacts. The initial playing/reaction states prevent sweeping, but girls who later return to wander as background characters do not disable it; an active cuddle still requires **F** before Broichan can act. The three actors retain stable IDs, remain rendered and collidable throughout, follow collision-valid room and return routes, and wait visibly rather than crossing Broichan or solid geometry. The ten room items reduce the live tidy count. Once finished, the girls alternate local random motion with randomly selected collision-aware destinations in the library, living room, kitchen and far service end, dropping a cleanable book, mug and shoe along their routes before remaining available to cuddle Broichan again. Julia can divert to the actual applied grey sofa for the north-to-south roll, sit and stand sequence, so furniture edits update the routine's dependent coordinates. Lucy remains summonable from any roaming location and plans to the cat from her current position. Gas reaction and rendering both respect solid walls and furniture. Opening Controls pauses the encounter, furniture Apply rebuilds it from fresh scenario data, and R restores its deterministic initial state.

The same prototype includes a scenario-owned cat physically obstructing the reading/living passage. From Lucy's initial play state, and later from her tidying or roaming location, Broichan can stand near the cat and hold **Space** for 0.6 seconds. His ordinary sniff escalates into a synthesised loud pair of snorts and a rising whine; releasing Space early cancels the appeal. Lucy walks from her current position, collects the cat affectionately, carries it back to her bedroom and resumes the appropriate activity. The cat stays in the level for cuddles but no longer blocks the passage. The encounter completes only after both the Lego and this cat sequence are finished.

The secondary `?scenario=girls&position=cuddle` start demonstrates Lucy temporarily restraining Broichan and releasing him when he farts. The underlying behavior is shared and verified for Elizabeth and Julia as well. A new cuddle cannot begin once no fart remains, which is the provisional no-trap fallback. This is affectionate obstruction, not damage or combat.

Prototype values remain explicitly provisional: actor radius and route speed, 2.5–6.5-second destination intervals, the 28% Julia couch choice and 1.15/1.6/0.65-second flip/sit/stand phases, unlimited birthday-day supply, gas reach/spread/duration, reaction timing, 2.4 seconds per room item, the 3/4/3 workloads, one path-triggered item drop each, cuddle range, Lego size, sweep contact width/speeds, the 0.6-second Lucy-call hold, all encounter coordinates, and the tub itself. No accepted architecture or furniture data changed. Elizabeth's fuller reading behaviour, a broader catalogue of girl-created mess and acrobatics, fart training/strength/progression outside the birthday level, kitchen and Lorna consequences, final character art/audio, complete level assembly and the Kisses victory sequence remain future work.

`scripts/verify-girls-encounter.mjs` exercises the real modules and game input/update path: exact identities and distinct rendering, player/solid collision, the gradual play-circle approach/restraint/paired push/release and ordinary all-girls fart reaction during it, F timing and cancellation, finite and expiring wall-blocked gas, multi-target and missed reactions, physical and recoverable room routes across the accepted layout, collision-aware destination roaming beyond the library, Julia's applied-sofa flip/sit/stand sequence, Lucy summons from a roaming location, local random wandering without a patrol loop, cuddle/release for all three, the exhausted-supply fallback, scenario-owned Lego, inactive/blocked/incremental sweeping, contextual held-Space summoning, early-release cancellation, cat obstruction/pickup/carrying, call-audio structure, completion, deterministic restart, pause and 30/60/120 fps consistency. The complete existing regression suite remains the integration gate for ordinary play, James, furniture editing, Lorna, movement, actions and item ownership.

## Three-cat implementation status — 17 September 2026

Three cats now exist as separate characters through one reusable system and configuration table. **Dusky** is the original reading-room cat: a watchful grey tabby with longer rests, a hold-ground hiss and preferred reading/living positions. **Columbo** is a sociable ginger cat with broad tail/body rings, shorter rests, a greeting chirp and a stronger tendency to choose a nearby character as a social destination. **Momo** is a restless tuxedo cat with high-contrast white chest/face markings, the fastest pace, short rests, ping-pong location choice and a retreat reaction. Names, palettes, major markings and live mode labels are deliberately oversized for the current overhead greybox; none is final production artwork.

Their gameplay effect is deliberately identical. Every grounded cat has the same radius and participates in the same player collision/contact response; while awaiting Lucy, each also drives Broichan back through the same guard rule. A carried cat temporarily leaves the floor-obstacle set; after Lucy places it at its own collision-clear bedroom spot it is grounded and physical again, without continuing the guard response. Individual data changes character expression only—appearance, speech, speed, timing, sociability, reaction style and preferred/resting locations—not puzzle mechanics.

Cats use the existing accepted house and furniture collision, never alter furniture or dependent geometry, and route only to points that admit their full radius. They treat Broichan, other cats, girls and floor-level James as moving obstacles. Stable ordering, side-step yielding, route replanning and bounded destination abandonment prevent a temporary obstruction or face-to-face encounter from becoming a permanent wait. Girls and James were brought onto the same live-actor avoidance expectation so they replan around cats and one another instead of walking through them or waiting only for Broichan.

Normal play now creates Lucy alongside James and the three cats without changing its loose-item objective. Holding Space for 0.6 seconds near any eligible cat makes Broichan snort and whine for her, locks that cat by ID, and sends Lucy from her current position. She searches alternate approach sides, must physically reach the selected cat before pickup, carries that same actor, settles it at its own bedroom spot and becomes available for the next call. Releasing Space early cancels the call; attempting another while Lucy is busy produces a truthful waiting message.

The deterministic `?scenario=cats` inspection exposes the same interaction with all three real configurations nearby, freezes pressure and omits unrelated Lego, fart and cuddle mechanics. Its HUD exposes IDs, modes, positions, blockers, settled count and Lucy's locked target. `?scenario=girls` still uses Dusky at the original reading-room placement and preserves Lucy's play/tidying/roaming response; the separate cuddle start remains cat-free.

`scripts/verify-cats.mjs` is the focused data, rendering, collision, accepted-layout spawn/movement, blocked-route recovery, deterministic state and per-cat Lucy lifecycle check. `scripts/verify-girls-encounter.mjs` retains the original encounter assertions against the shared Dusky implementation and exercises the real held-Space path in normal play, while the complete `scripts/verify-*.mjs` run remains the regression gate. Grandma, Pa, the supernatural-cat story mechanics, final textures, final animation and the introduction comic remain outside this implementation.
