# Broichan's Big Tidy — first playable greybox

Run it locally with:

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173/`.

The game is dependency-free HTML/CSS/ES modules. `src/level-data.js` contains independent data layers for v66 architecture, fixed fixtures, furniture, collision geometry, loose objects, storage destinations, and interaction points. It deliberately does not load or parse `level_layout_draft.svg` at runtime. The corrected v65 drawing is archived as `level_layout_draft_v65.svg`; earlier versions remain archived separately.

The game uses the full browser viewport. Lorna's window of tolerance runs across the top, with compact tidy progress and live action feedback over the playfield. A permanent held-item slot at the top-left matches the HUD height; it is visibly empty until it displays the carried item's recognisable world icon and name. The controls panel is hidden by default; press `H` or click the corner help icon to show it. Opening the panel pauses movement and the internal pressure clock until it is closed.

Controls: WASD to move, held Shift to sprint, `Space` to sniff or enter a revealed crawl opening, `Q` to drop the item in Broichan's mouth, `R` to restart, and `H` to show or hide controls. Sprinting uses anisotropic traction for a 25 kg Broichan: strong longitudinal grip shortens braking and about-turns, while weaker lateral grip preserves cornering skid. Wooden floors preserve more sideways velocity than brick. Three items can be collected by running over them; the shoe begins hidden beneath the grey living-room sofa, counts as remaining mess from the start, and must be sniffed out and retrieved by crawling. WASD remains unchanged under furniture, although movement slows with sofa depth. Carry each item to its highlighted storage marker. A wrong storage place rejects the item visibly.

Sprint collisions use the obstacle contact normal only at impact. Glancing hits preserve tangent movement and deflect Broichan along the obstacle, with a longer slide on wood than brick. A high-speed impact within ±45 degrees of the obstacle normal rebounds Broichan, makes him drop any carried item, and leaves him sitting under spinning stars before control returns. More oblique or sideways contacts do not stun him. Walking retains its forgiving corner-slide response.

Lorna's pressure is `remaining item count / proportion of original level time left`. The four-item greybox starts at pressure 4 and fails when pressure exceeds 8. The internal level clock exists only to calculate that time proportion: there is no separate player-facing timer or timer failure.

For a quick success and hidden-item regression, use `?scenario=completion` (3/4 complete with only the hidden shoe remaining). For a failure-path check, use `?scenario=tolerance` (deliberately tight pressure threshold).
