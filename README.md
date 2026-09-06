# Kisses — playable greybox

Current character and gameplay decisions are recorded in [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md). The completed layout-refresh instruction is retained at [GREYBOX_REFRESH_INSTRUCTION.md](GREYBOX_REFRESH_INSTRUCTION.md). Broichan's accepted character implementation is included through `52900ee`; James's recruitment encounter is on `codex/james-recruitment`.

## James's recruitment encounter

Open James practice with the **[sofa-to-library start](?scenario=james&position=passage)**, a **[spacious living-room start](?scenario=james&position=open)**, or **[opposite sides of a wall](?scenario=james&position=wall)**. All three scatter eight different reading items around the shared rooms and use the existing library destination without changing accepted geometry. The tolerance timer starts frozen. The saved Lorna switch and wood-friction slider still work. James also appears in the ordinary game; the other focused QA scenarios retain their existing setups.

1. James begins lying east-west on the grey sofa, with his feet pointing west. Approaching does not stir him. Face him and press **B**, staying still until the light appears. The bum-tache activates and recruits him; he reacts, gets off the sofa and chooses a book himself.
2. James usually carries a chosen item straight to its storage, so Broichan can leave him working. Each pickup has an 18% chance of sending him to the inconvenient pondering spot instead. That ponder is stuck until Broichan approaches in view and flashes **B**.
3. After each completed delivery, James pauses on the real tidy count. If more work remains, this dedicated prototype has a separate 28% chance that he wanders to the parked hoover and gets absorbed in vacuuming a **clean cushion's tassel**. Its visible tugging repeats without tidying anything. Flash **B** in his view to recover him. This hoover activity demonstrates the second reactivation loop; it is not intended for the main game.
4. A normal run of this prototype uses fresh random rolls, so neither demonstrated failure follows a fixed item sequence. **R** restarts the encounter. Broichan can carry and store the same books normally; shared ownership still prevents duplicate progress.

The light recruits only at the existing reveal moment when James's rendered head intersects its finite 120-world-unit trapezoidal cone. James must be looking towards it, with no wall or solid furniture in the way. Moving before the reveal cancels it. There are no task commands or tool assignments. Both carriers use the same exclusive item ownership and one-time completion rules. Ordinary play includes the implemented carried-item pondering state but excludes the prototype hoover behavior; James's mobile-phone distraction remains follow-up work in `TODO.md`.

Run `node scripts/verify-james-recruitment.mjs` for the full encounter and ownership/visibility/routing regressions. The test injects fixed rolls to cover both rare failures without making browser play deterministic. The complete regression command is below. The downward bum-tache, pouting animation and Lucy's-bed refinements remain in [TODO.md](TODO.md).

## Broichan character prototype

Broichan is now a fox-red Labrador with articulated legs, body, head and tail. Press **B** for the bum-tache: his current facing sets the audience direction, he turns side-on, bends so both nose and bum point towards the audience, and lifts his tail upright: the tail folds away from the audience over his rump, with its tip raised. Its overhead silhouette always points away from the target. The tail remains visible above the tache. Glorious light radiates out from his bum in that direction, accompanied by a temporary synthesised angelic “aaaah!”. The choir cue follows the settled pose by 20 ms, with a brisk 100 ms fade-in. Press **T** for a tail sweep. Looking back happens automatically inside these animations; it has no separate control.

The four locomotion states are now **sitting, walking, running and crouching**. When he stops, he settles into a still seated pose; under furniture he stays crouched instead. Walking uses extracted canine Walk joint curves, running uses the separate Gallop clip, and crouching uses shorter steps with bent, splayed legs. Gait phase follows actual distance travelled, so a blocked dog does not keep cycling his feet. Movement remains immediate; visual settling never locks the controls. Sitting has no idle tail wag. Sprint input selects the running gait as soon as he moves in any direction. Releasing Shift while continuing to move decelerates physically to walking speed using the floor traction; the gallop blends down with speed. At the original 1.00× friction setting, wood retains momentum longer than brick; the restored slider adjusts wood braking. The movement comparison includes a “Slow to a walk” control for inspecting this transition. The moving leg spacing follows Broichan’s overhead photos: upright walking and running paws track beneath his flanks, while crouching has a broad stance. His torso sways, rotates subtly and rises/falls with the source gait; running has a stronger bound, and crawling stays low. Grounded paws do not float with the torso.

Press **Space** to sniff: Broichan lowers his head, makes a few short nose movements and lifts it again over 1.35 seconds. He slows to a deliberate sniffing walk (100 world units/second, versus the usual 215), with smooth braking and steering throughout. Pressing Space while running uses the existing floor physics to slow him to a walk before the head animation starts. Sniffing overrides held Shift; running resumes afterwards if Shift remains held. A second Space can still enter a revealed crawl opening. The bum-tache tail now bends smoothly through six reference joints with fixed link lengths, folds away from the audience and finishes with a raised tip. Its angles are authored; the reference rig supplies proportions, not anatomical joint limits.

Compare the enlarged poses in [the movement study](character-motion-review.html). Walk/Gallop source, CC0 provenance and the repeatable extraction command are recorded in [the animation reference](assets/animation-reference/README.md). The source husky mesh is not used. Broichan's first photo-based appearance pass adds the shaped ribcage/waist, continuous Labrador head, soft ears, brown-pink nose, woven collar and warmer copper coat. Use the study's size selector to compare game scale with enlarged detail; all seven movement/action poses are available.

Both actions plant his feet. WASD interrupts with a short release into normal movement. Poses cannot start under furniture, during impact recovery or a forced return. Carried items follow his articulated mouth. Help pauses the pose and stops the sound; reset, interruption and failure also stop it. The on-screen buttons duplicate B/T, and **Sound on/off** mutes the choir. No external audio assets are loaded.

The bum-tache curves his existing body around a fixed-length spine instead of growing a long U-shaped torso. WASD now starts ordinary walking immediately on key-down; there is no 180 ms wait or forced opening tap stride. A quick release within 140 ms can finish a **4-world-unit step** (one eighth of a floor square), crediting any distance already walked. If he has already walked four units, no extra tap animation or displacement is added. The unfinished part animates smoothly after release, slowing under furniture to respect crawl speed. A new movement press interrupts that completion immediately. Sprinting remains immediate; actions and forced returns cancel pending steps.

Open `?scenario=character` for practice with the tolerance timer initially frozen. This uses the refreshed playable house and its saved Lorna/friction controls. The sweep currently demonstrates the animation only. James recruitment has its own encounter above; Lego movement, farting and the Kisses celebration are subsequent work.

Validation: the first prototype passed all nine regression scripts and browser checks for reveal/light, audio scheduling, sweep, movement interruption, pause, carrying/drop, and rejecting poses under Lucy's bed before re-enabling them on exit. The directional bum-tache refinement additionally passes `verify-bumtache-direction.mjs` across eight facing directions, with the existing action tests still passing; the outward beam and broadside pose were inspected in the browser facing north and east. James reviewed the temporary synthesised sound as organ-like; replacing it with a recognisable choir remains in `TODO.md`.

The compact-body/tap refinement passes `verify-compact-pose-and-taps.mjs` (constant spinal length, smooth visible contour, animated strides at 30/60/144 Hz, held input and immediate sprint), plus the existing direction/action/crawl/sprint tests. Browser inspection confirms the compact pose; Chrome measured a right tap from `(670, 1734)` to `(674, 1734)`.

Pending work: [project TODO list](TODO.md).

Run it locally with:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open `http://localhost:4173/`.

The game is dependency-free HTML/CSS/ES modules. `src/level-data.js` contains independent data layers for v66 architecture, fixed fixtures, furniture, collision geometry, loose objects, storage destinations, and interaction points. It deliberately does not load or parse `level_layout_draft.svg` at runtime. The corrected v65 drawing is archived as `level_layout_draft_v65.svg`; earlier versions remain archived separately.

The game uses the full browser viewport. Lorna's window of tolerance runs across the top, with compact tidy progress and live action feedback over the playfield. A permanent held-item slot at the top-left matches the HUD height; it is visibly empty until it displays the carried item's recognisable world icon and name. The controls panel is hidden by default; press `H` or click the corner help icon to show it. Opening the panel pauses movement and the internal pressure clock until it is closed.

Controls: WASD to move, held Shift to sprint, `Space` to sniff or enter a revealed crawl opening, `Q` to drop the item in Broichan's mouth, `R` to restart, and `H` to show or hide controls. Sprinting uses anisotropic traction for a 25 kg Broichan: strong longitudinal grip shortens braking and about-turns, while weaker lateral grip preserves cornering skid. The original 1.00× wood profile preserves more sideways velocity than brick; the slider adjusts this grip. Three items can be collected by running over them; the shoe begins hidden beneath the grey living-room sofa, counts as remaining mess from the start, and must be sniffed out and retrieved by crawling. WASD remains unchanged under furniture, although movement slows with sofa depth. Carry each item to its highlighted storage marker. A wrong storage place rejects the item visibly.

Sprint collisions use the obstacle contact normal only at impact. Glancing hits preserve tangent movement and deflect Broichan along the obstacle, with a longer slide on wood than brick. A high-speed impact within ±45 degrees of the obstacle normal rebounds Broichan, makes him drop any carried item, and leaves him sitting under spinning stars before control returns. More oblique or sideways contacts do not stun him. Walking retains its forgiving corner-slide response.

Lorna's pressure is `remaining item count / proportion of original level time left`. The four-item greybox starts at pressure 4 and fails when pressure exceeds 8. The internal level clock exists only to calculate that time proportion: there is no separate player-facing timer or timer failure.

The Controls panel now includes **Wood friction** (0.25×–6.00×; default 3.35×, with 1.00× reproducing the original grip). Higher values shorten sprint braking and sideways skid on oak and herringbone oak, without changing sprint acceleration, top speed, ordinary walking or other floors. **James full-mess time** is a numeric seconds field (default 30) that directly sets how long the full eight-item workload takes to empty the tolerance window; it updates the drain rate without refilling the bar. Both values apply immediately and are saved in browser storage. **Lorna enabled** starts off for control experiments: her patrol, detection, forced returns and tolerance countdown/failure are disabled. Switching her off cancels an active forced return in place; switching her on restores the normal rules. Her setting is also saved. Close Controls to resume play, and report the displayed values when choosing settings.

For a quick success and hidden-item regression, use `?scenario=completion` (3/4 complete with only the hidden shoe remaining). For a failure-path check, enable Lorna and use `?scenario=tolerance` (deliberately tight pressure threshold).


The 4 September layout refresh retains the accepted v66 master unchanged. See [LAYOUT_REFRESH.md](LAYOUT_REFRESH.md) for source evidence, the exact drawing/data differences, and regression versus browser-play results. [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md) is the current character/progression record and supersedes the older game brief. Broichan and James are integrated; the other recruits, Lego interaction and the Kisses celebration remain subsequent work.

The reading chair has the master's 45-degree orientation in both rendering and collision. Shared shape queries live in `src/collision-geometry.js`; walking, sprint response, patrol visibility and regression checks use the same oriented footprint. Keyboard taps use the newer animated four-unit completion described above, while allowing partial progress towards obstacles. Door threshold finishes are authored separately from walls, portals and walkable bridges. Gameplay positions remain in `src/level-data.js`, including QA starts.

When enabled, Lorna patrols the restricted bedroom wing. A sighting returns Broichan physically to the reading-room side of the corridor doorway while retaining a carried item. Space at Lucy's north bed edge allows hiding; the same world-relative WASD controls apply underneath. Use `?scenario=restricted`, `?scenario=hide`, or `?scenario=hide-carry` for focused checks. The Help panel's **Debug: freeze tolerance timer** pauses only tolerance countdown/failure, leaving patrols and returns active.

Run all regression checks with:

```sh
for check in scripts/verify-*.mjs; do node "$check" || break; done
```

Locomotion validation: `node scripts/verify-broichan-locomotion.mjs` checks the four states, completely still sitting/stationary crouching, distinct Walk/Gallop joint motion, frame-independent distance timing, action priority and carried-mouth attachments. Existing B direction/action and tap tests also pass.

Integration check: this character branch now includes main through `7b5c9f1`. The full regression suite covers the refreshed layout and practice controls together with the character actions, mirrored gaits, four-unit animated taps and gradual run-to-walk braking.

Sniff and tail checks: `node scripts/verify-sniff-and-tail.mjs` covers head motion, mirrored facing, interruption, constant tail-link lengths and the curved rearward silhouette in eight directions. The runtime layout check also exercises sniffing followed immediately by crawl entry.
