# Kisses — v66 greybox refresh

> Historical v66 record. The 11 September architectural-plan correction supersedes its geometry/source assumptions. Current authority: `floor_plan.pdf` with Master's bedroom-door, main-bathroom and kitchen exceptions in `FURNITURE_AUDIT.md`; current implementation and review: `src/house-plan.js` and `FURNITURE_AUDIT.md`.


4 September 2026. Scope: reconcile the playable greybox with the accepted house drawing; preserve existing mechanics and leave subsequent character work to `CHARACTER_DESIGN.md`.

## Source authority established before editing

The latest completed layout turn in **Create draft floor plan** (task `019df838-8b6d-75b1-8117-3a78cfe26152`, final turn `01a0668d-10bc-7173-8e04-077494e91de4`, 3 September) follows Master's “OK, go ahead” and records the v66 enlarged girls' beds. The active `level_layout_draft.svg` in this checkout and both registered worktrees (`2c74`, `ac75`) had the same SHA-256:

`d5dba0ef039244be8309567f0f154980a0d0bb95e6c4bc18cca4e1ed265cd1e1`

All three checkouts were at `ed3307d`; there is no configured Git remote. The character task and its refresh instruction supplied no later layout revision. The current character record was read from the requested `ac75` worktree and copied verbatim into this checkout.

The accepted master was already v66 here. Its architecture, bed sizes, principal floor regions, door/window positions, and other furniture placements did not require a version migration. A read-only SVG comparison checked 79 fixture/furniture entities: 73 matched individual primitives within coordinate rounding, five matched existing compound/path abstractions, and the reading chair omitted its rotation. The SVG visible heading is v66; its old internal XML title still says draft 59. This historical master metadata has been left untouched. The master's herringbone oak takes precedence over stale “straight planks” prose in the older layout notes.

## Drawing/data differences and changes

| Area | Before | Refreshed gameplay data |
| --- | --- | --- |
| Reading chair | Axis-aligned rectangle | The same `(118,1765,54,70)` rectangle, rotated 45 degrees around `(145,1800)`, in rendering, collision and sight occlusion |
| Kitchen/boot-lobby north passage | Dark brick began at x1182 | Brick continues to x1205, where the master starts dark brick |
| Doorway floor finishes | Room finishes changed at their boundaries | Authored carpet thresholds for the eight bedroom/en-suite doors, oak at the corridor exit, and slate at the two service doors |
| Mistress's patrol | Diagonal bedroom/corridor leg clipped the south jamb | Added `(270,758)` approach on both legs through the existing doorway |
| Lucy hiding exit | Release occurred two units inside the bed collider | Entry at `(365,1421)`; tunnel overlaps the north entry strip and releases on clear floor with two units of clearance |
| Sofa crawl exit | A finite keyboard tap could overshoot the short volume before release | Tunnel extends onto the existing clear north floor; both forward and backward exits remain available |
| Keyboard taps at narrow passages | A blocked 24-unit endpoint rejected the whole tap | Use the same at-most-five-unit collision steps as held movement; preserve the full tap distance on clear floor |
| Title/design references | Broichan's Big Tidy and unqualified old brief | Kisses; current character record linked and old brief marked superseded where conflicting |

Architecture and collision remain separate authored layers. No SVG or archived drawing was edited, parsed by the game, regenerated, committed or merged. Shared collision math supports the chair's orientation without an oversized axis-aligned bounding box. Other solid shapes retain their prior collision semantics. Walking/sprinting speeds, skid/impact response, carrying, sniffing, crawl depth slowdown, hiding controls and tolerance rules are unchanged.

All four loose objects and their distinct fixture-backed storage destinations remain reachable at their existing positions, so they were retained. Gameplay QA starts moved from hardcoded engine coordinates into `LEVEL_DATA.qaSpawns`. The forced-return destination remains on the permitted reading-room side of the corridor.

## Automated verification

Run `for check in scripts/verify-*.mjs; do node "$check" || break; done`.

All eleven regression scripts pass: circulation; collision response; crawl physics; hidden items; rotated layout collision; master-layout provenance; pressure; restricted bedroom wing; actual runtime layout interactions; sprint physics; representative tidy data. JavaScript syntax checks and `git diff --check` also pass.

Coverage includes 16 room zones, all 11 internal doorways, six main passages, both master-divider routes, four distinct storage destinations, physical patrol segments, Lucy's full north exit, both sofa exits including finite-tap clearance, and 711 standable floor/furniture-corner forced-return probes. The representative carried-item return completes in 4.78 seconds of simulated global time. These are automated results, not claims of browser play.

## Browser play

Completed a fresh default game from **0/4 to 4/4**, reaching the **HOUSE READY** overlay through ordinary browser keyboard actions. No item-state injection, teleports, scripted game-state edits or completion-scenario shortcut was used for this full run. The existing debug tolerance freeze was enabled, while patrol, detection, collisions and forced returns remained active. This demonstrates the complete tidying route; it does not establish that the route fits the normal unfrozen time budget.

The full run delivered the hidden sofa shoe to the boot-lobby shelf, Lucy's paperback to the library shelving, Elizabeth's towel through the bathroom doorway to its rail, and the master-room mug to the kitchen island. Broichan crossed the north reading/living, living/dining and kitchen/service passages, navigated the kitchen stools, and retained his items through repeated catches and completed physical returns with control restored.

Focused browser checks additionally verified Lucy's hiding entry, ordinary WASD movement and north escape while carrying; rejection of a shoe at the kitchen marker; the sofa's original-side exit while carrying; the south reading/living passage and library aisle; and contact with the reading chair's rotated edge. Both sofa exit directions were seen in play. The original-side/reading-chair check used the existing completion QA scenario, separately from the full default run. The tolerance clock was briefly resumed and refrozen during an earlier run; numerical tolerance and sprint/impact behaviour are covered by the automated suites, not claimed as a complete timed or sprint playthrough. Browser console checks returned no warnings or errors.

Browser play exposed the finite-tap sofa-volume issue and the all-or-nothing movement issue at the kitchen stools; both were fixed and checked again before the successful full run.

## Remaining boundaries

Furniture retains simple greybox shapes. Dining chairs, low nesting tables and overhead drying racks remain passable. A follow-up enabled circular collision for the piano stool at its existing position and size. Designated shower trays retain their prior walkability, and elliptical solids retain conservative circular collision. Exterior doors do not introduce an outdoor level. No unresolved discrepancy with the accepted master was found in the audited geometry. This refresh does not add character appearance, animation, powers, recruitment, Lego sweeping or the Kisses completion celebration.
