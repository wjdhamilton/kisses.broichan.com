# Kisses — playable greybox

Pending work and playtest observations: [project TODO list](TODO.md).

Run it locally with:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open `http://localhost:4173/`.

The game is dependency-free HTML/CSS/ES modules. `src/level-data.js` contains independent data layers for v66 architecture, fixed fixtures, furniture, collision geometry, loose objects, storage destinations, and interaction points. It deliberately does not load or parse `level_layout_draft.svg` at runtime. The corrected v65 drawing is archived as `level_layout_draft_v65.svg`; earlier versions remain archived separately.

The game uses the full browser viewport. Lorna's window of tolerance runs across the top, with compact tidy progress and live action feedback over the playfield. A permanent held-item slot at the top-left matches the HUD height; it is visibly empty until it displays the carried item's recognisable world icon and name. The controls panel is hidden by default; press `H` or click the corner help icon to show it. Opening the panel pauses movement and the internal pressure clock until it is closed.

Controls: WASD to move, held Shift to sprint, `Space` to sniff or enter a revealed crawl opening, `Q` to drop the item in Broichan's mouth, `R` to restart, and `H` to show or hide controls. Sprinting uses anisotropic traction for a 25 kg Broichan: strong longitudinal grip shortens braking and about-turns, while weaker lateral grip preserves cornering skid. Wooden floors preserve more sideways velocity than brick. Three items can be collected by running over them; the shoe begins hidden beneath the grey living-room sofa, counts as remaining mess from the start, and must be sniffed out and retrieved by crawling. WASD remains unchanged under furniture, although movement slows with sofa depth. Carry each item to its highlighted storage marker. A wrong storage place rejects the item visibly.

Sprint collisions use the obstacle contact normal only at impact. Glancing hits preserve tangent movement and deflect Broichan along the obstacle, with a longer slide on wood than brick. A high-speed impact within ±45 degrees of the obstacle normal rebounds Broichan, makes him drop any carried item, and leaves him sitting under spinning stars before control returns. More oblique or sideways contacts do not stun him. Walking retains its forgiving corner-slide response.

Lorna's pressure is `remaining item count / proportion of original level time left`. The four-item greybox starts at pressure 4 and fails when pressure exceeds 8. The internal level clock exists only to calculate that time proportion: there is no separate player-facing timer or timer failure.

The Controls panel now includes **Wood friction** (0.25×–6.00×; default 3.35×, with 1.00× reproducing the original grip). Higher values shorten sprint braking and sideways skid on oak and herringbone oak, without changing sprint acceleration, top speed, ordinary walking or other floors. The value applies immediately and is saved in browser storage across restarts and refreshes. **Lorna enabled** starts off for control experiments: her patrol, detection, forced returns and tolerance countdown/failure are disabled. Switching her off cancels an active forced return in place; switching her on restores the normal rules. Her setting is also saved. Close Controls to resume play, and report the displayed friction value when choosing a setting.

For a quick success and hidden-item regression, use `?scenario=completion` (3/4 complete with only the hidden shoe remaining). For a failure-path check, enable Lorna and use `?scenario=tolerance` (deliberately tight pressure threshold).


The 4 September layout refresh retains the accepted v66 master unchanged. See [LAYOUT_REFRESH.md](LAYOUT_REFRESH.md) for source evidence, the exact drawing/data differences, and regression versus browser-play results. [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md) is the current character/progression record and supersedes the older game brief; character appearance, powers, recruitment, Lego sweeping and the Kisses celebration remain subsequent work.

The reading chair has the master's 45-degree orientation in both rendering and collision. Shared shape queries live in `src/collision-geometry.js`; walking, sprint response, patrol visibility and regression checks use the same oriented footprint. Keyboard taps use small collision steps like held movement, using a short six-unit step (one quarter of the previous distance) while allowing partial progress towards obstacles; crawl taps are also one quarter of their previous distance. Door threshold finishes are authored separately from walls, portals and walkable bridges. Gameplay positions remain in `src/level-data.js`, including QA starts.

When enabled, Lorna patrols the restricted bedroom wing. A sighting returns Broichan physically to the reading-room side of the corridor doorway while retaining a carried item. Space at Lucy's north bed edge allows hiding; the same world-relative WASD controls apply underneath. Use `?scenario=restricted`, `?scenario=hide`, or `?scenario=hide-carry` for focused checks. The Help panel's **Debug: freeze tolerance timer** pauses only tolerance countdown/failure, leaving patrols and returns active.

Run all regression checks with:

```sh
for check in scripts/verify-*.mjs; do node "$check" || break; done
```
