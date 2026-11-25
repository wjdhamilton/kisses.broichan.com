# Furniture audit and corrected house layout

12 September 2026: Master accepted the finished editor arrangement and requested its import into the game files. [The exact 30-piece export](layouts/accepted-furniture.json) now supplies [the repository default](src/furniture-defaults.js), including explicit size and rotation changes. This accepted layer supersedes the corresponding baseline placements at runtime; the original measurements, layout and structural corrections remain intact. No furniture was repositioned or rounded during import. Browser drafts remain separate and are preserved.

11 September 2026. Complete seven-page return applied. [Returned annotated worksheet](output/architecture/returned-furniture-measurements-complete.pdf). Existing output PDFs are earlier snapshots and were not regenerated in this pass.

## Authority and scope

Master authorised correcting the greybox to the original architectural plan, then transferring the furniture with the supplied dimensions. The original [floor_plan.pdf](floor_plan.pdf), L(2-)003 revision G, governs the house structure, including windows, with Master's explicit exceptions: Elizabeth and Lucy retain the previous greybox corridor-door offsets, Julia's later browser marker puts her door at the centre of the west wall, the kitchen layout and main bathroom fittings follow the old greybox, and all structural walls use the same thin greybox thickness as Master subsequently specified. The former v66 drawing was a distorted derived model; it is now archived as [level_layout_draft_v66.svg](level_layout_draft_v66.svg). The current [layout drawing](level_layout_draft.svg) is generated from the same data the game uses.

**The architectural drawings check room and fitting dimensions; they do not authorise rearranging furniture.** Furniture placement follows the old greybox relationships, supplemented by Master's added pieces and later placement corrections. In particular, F67-F71 remain present; restoring an older placement does not mean reverting the inventory. F72 is the kitchen east-wall cupboard run requested in the later browser annotation.

All dimensions supplied by Master are **centimetres**. There is one house-wide scale: **0.75 game units per cm**, in both directions. The earlier library-specific calibration and vertical stretching have been removed. The original PDF is unchanged. The later wall-thickness correction uses the existing thin corridor-partition width throughout (about 16 cm at the game's scale). This is a consistent greybox setting, not a new measured wall dimension. My earlier claim that the exterior band represented a 49 cm wall was wrong. Traced wall/window outlines remain greybox approximations; the plan's small construction details are not fabrication geometry.

**Blank worksheet fields mean acceptable as is.** All unmarked freestanding dimensions are preserved, as are all other unmarked furnishing dimensions except the four built-in bays and the subsequent explicitly requested F01/F51/F60 refits listed below. Transferring furniture into the corrected rooms must preserve its placement relationships. The supplied identical-piece references now share dimensions while retaining individual IDs. F01-F66 remain stable; the five additional pieces are F67-F71. Photos and scans can follow with these IDs.

## House corrections

- Rebuilt room boundaries, wall segments, internal and external openings, and house windows from the architectural plan. Kitchen counter outlines are not treated as thick structural walls.
- Restored Elizabeth and Lucy's previous greybox corridor-door offsets. Julia's later browser marker overrides the earlier south-end position: her door is now centred on the west wall. The girls' en-suite doors remain separate.
- Retraced the girls' toilet, basin and shower footprints and the Julia/Lucy interlocking partitions. Master confirmed that the main bathroom differs from the plan: its old greybox toilet, basin and east-wall shower arrangement is restored, with F64 inside the shower and F66 recessed in the south wall. The obsolete bath has been removed.
- The bay east of Elizabeth's en-suite holds the **master bath**, as shown in the November reference photos. The shower tray sits on the west side of the master en-suite.
- Centred the master bed (F10) on the divider behind it (F08), correcting a 30 cm offset, and aligned the bedside tables (F11/F12) alongside it.
- Rebuilt the library stair enclosure and its approaches. The stair flight depth is 90 cm; its enclosing guards are separate from the flight depth.
- Updated collision, floor admission, storage approaches, hidden-item access, patrol/return routes, starts and Master's encounters to the corrected rooms.

## Four provisional built-in fits

F09, F14, F18 and F21 were old blocks whose dimensions did not fit the architectural bays. Their current footprints follow those bays **provisionally**; these are not new measurements supplied by Master. This exception was asked about separately and remains highlighted for review.

| ID | Treatment |
| --- | --- |
| F09 | Identifies the linen cupboard bay. Its shelves occupy the space, so the existing door is closed during play. |
| F14 | Elizabeth's cupboards fit the bay below the master bath. |
| F18 | Lower west cupboard bay, opening into Lucy's room. The earlier inventory incorrectly called it Julia's. |
| F21 | Upper east cupboard bay, opening into Julia's room. The earlier inventory incorrectly called it Lucy's. |

F18 and F21 retain their original physical bay IDs; only the room descriptions were corrected. Their historical runtime identifiers are retained to avoid breaking references. All 66 original IDs are present, plus F67-F71 from the complete returned worksheet.

## Library audit

### Room dimensions and shape

The architectural plan is authoritative. The combined library, stair and passage envelope in the corrected model is **430.3 cm wide** and approximately **502 cm north-to-south**. This is the entire block, including circulation and stairs; the plan separately labels the lower reading room as 10 square metres. The old 285-unit-wide block and its inconsistent scale have been replaced.

The stair is a separate fixed obstruction within that envelope. The west approach and both connections to the living room remain usable. The glazed west/south corner and the west corridor window are now represented.

### Entrances, passages and usable clearances

The bedroom-corridor doorway and the north and lower reading/living openings follow the plan. Master's real measurements govern the two furnished aisles: **114 cm** from the north boundary to the passage shelf front, and **142 cm** between the fronts of F02 and F03. The earlier estimate of 112 cm was derived from the wrong greybox geometry and is superseded.

The keyboard and stool fit beside the stair; the rotated reading chair clears the walls and shelves. Automated checks cross all internal doorways and find a usable crossing through each passage.

### Bookcases and other fixed furniture

F01 is the passage bookcase; its west end now reaches the west stair foot, as Master explicitly marked (about 301 cm total run). This later correction supersedes its unmarked inherited length. F01, F02 and F03 are built-ins. F02 and F03 are each **232 cm wide**. Their unmarked depths remain 31 game units (about 41 cm), which is an inherited approximation, not a new physical measurement. The shelves are placed inside the corrected room, with the 142 cm clear aisle between them. The passage shelf is positioned in the recess above the stair.

### Reading and music furniture

| ID | Applied measurement | Placement/detail |
| --- | --- | --- |
| F04 | 133 × 23 cm | Keyboard width runs north-south along the west side. |
| F05 | 28 cm diameter | Solid circular piano stool beside the keyboard. |
| F06 | 75 × 75 cm | Reading chair remains rotated 45 degrees, fully inside the room. |

No height, photograph, scan or identical-design relationship has been invented.

### Rendering, collision, sight blocking and storage

The game, generated drawing and furniture worksheet now use the same measured footprints. There is no hidden chair placement/size override. Bookcases, keyboard and chair block movement and sight using those footprints; the stool remains passable. The BOOKS destination is attached to F01, with a clear approach from the upper corridor. No library hiding or crawl volume has been added.

Elsewhere, shower trays and their simplified door/screen marks are passable. Solid sanitary fixtures block normally. The closed F09 door blocks movement and sight. Existing sofa and Lucy-bed crawl/hiding behaviour is retained at the new furniture positions.

### Architectural plan, runtime and browser differences

| Comparison | Current result |
| --- | --- |
| Original architectural plan vs old v66 | The old library stair, shell scale, missing windows and bedroom bathrooms were materially wrong. v66 is archived, not treated as structural authority. |
| Original plan vs corrected model | The house is traced at one consistent scale. Master's shower clarification, bedroom-door corrections and actual 114/142 cm aisle measurements supplement the drawing. Fixture shapes and construction detail remain simplified for the game. |
| Furniture in architectural plan vs game | Furniture comes from the greybox inventory, with all sizes and identical-piece references from Master's complete seven-page worksheet. The architectural drawing's illustrative beds/seating are not substituted for those accepted pieces. |
| Current generated drawing vs runtime | Both are generated/composed from the same architecture and measured furniture data; no second library geometry is applied in the browser. |
| Browser | Visually checked the library, bedroom bathroom arrangement and master shower connection. Master was recruited and delivered books through the revised route. Automated checks separately exercise complete item delivery, circulation, crawl exits and forced return. |

### Measurements or decisions required from Master

No further library measurement is needed to apply the returned page. Photos/scans can follow with F01-F06, and blanks remain acceptable. The four built-in bays elsewhere in the house remain provisional fits rather than user-confirmed measurements.

## Browser annotation corrections

The later browser corrections and chat clarifications take precedence over the initial plan trace. No output PDFs were regenerated.

| Comment | Result |
| --- | --- |
| 1 — utility cupboard | F63 runs east–west along the south wall, at its existing size. F60 now ends at its front instead of overlapping it; this explicitly requested fitted-run correction changes F60's length from 208 cm to about 170 cm. |
| 2 — main bathroom | Restored the old greybox fixture arrangement, as Master subsequently requested. The structural room stays at the architectural scale. The shower contains F64 at its north end; F66 keeps its footprint, rotated east–west and recessed into the south wall. |
| 3 — boot lobby block | F58 is the coat-hook rack. Master subsequently confirmed that it goes above the bench and asked to remove it for now. It is hidden in the game and generated plan; its ID is retained for later photos. |
| 4 — shoe shelf | F57 is 81 × 30 cm, matching the supplied measurement. |
| 5 — kitchen | Restored the old greybox wall connections: F50 meets the west partition near its north end, with its 260 cm side east–west and 122 cm depth. The five stools and mug destination follow it. F51 spans the south wall between the west partition and east return, retaining the supplied 58 cm depth. Its unmarked fitted length is now about 349 cm, derived from the corrected room, not a measurement supplied by Master. |
| 6/7 — dining dividers | Adjusted the wall ends to the plan-labelled 120 cm north passages and 87 cm living/dining south passage. |
| 8 — living sideboard | F31 is restored beside the library divider. The later wall-fit review removes the gap behind it while retaining its alignment along that divider. My move to the east wall came from the architectural illustration and was not authorised by Master. Its supplied 160 × 42 cm size is unchanged. |
| 9 — library divider | Extended both ends to the shelf-front/north aisle and the south endpoint traced on the plan. |
| 10 — library shelving | F01 reaches the west stair foot. All three shelf runs are recorded as built-ins; F02/F03 remain 232 cm wide and the 114/142 cm clear aisles are retained. |
| 11/12 — Lucy/Julia en-suites | Corrected the interlocking partition/bay edges and the shower, basin and toilet footprints. Recognisable sanitary symbols replace anonymous blocks. |
| 13 — Julia's door | Moved to the centre of the west wall at the marked position, overriding the earlier south-end door. |
| Later wall-thickness correction | Removed the thick exterior bands and normalised every structural wall to the existing thin-partition width. Window/door frames now fit the walls, with the room/furniture coordinates and confirmed library aisles retained. Measurement lines are not treated as wall edges. |
| Later F27 placement | The 75 × 75 cm red recliner is centred on the midpoint of the rug's east edge. |
| Later rug annotation | F25 is 290 cm east–west by 198 cm north–south, with its centre retained. |
| Later bathroom west-wall annotation | Restored the missing north extension beyond the bathroom doorway, about 64 cm long. The wall now ends at the plan's 120 cm north passage, matching the other kitchen partition. Its south endpoint, thickness and all furniture placements are unchanged. |
| Later kitchen cupboard annotation | Added F72 along the kitchen face of the bathroom west wall. It spans about 318 cm of wall, with provisional 58 cm depth matching the south kitchen cabinets. These are fitted/assumed dimensions, not new measurements supplied by Master. The north passage and clearance behind the island stools remain usable; every existing furniture record is unchanged. |
| Later kitchen hob annotation | Added F73 along the west kitchen partition between the island and south sink run, at the marked position. The worktop is about 190 cm long and provisionally 58 cm deep, with a schematic hob. It joins both existing runs without overlapping them. F72 and all earlier furniture placements are retained. |
| Later living-room circulation correction | Moved F26 south so its back edge follows the same **114 cm** north circulation line as F01 in the library. The sofa size, horizontal position and all other living-room furniture remain unchanged. |
| Later living-room window correction | Corrected W.G.006/W.G.007 on the south wall and the W.G.023 fixed pane on the north wall. W.G.006 and W.G.024 now use the plan's **217 cm** opening width, with aligned west jambs and **67.7 cm** separating piers. W.G.007 is approximately **172 cm** and W.G.023 approximately **59 cm**, derived from those jambs and the retained exterior doors. The 677 mm plan label is a wall pier, not a window width; the 2589 mm south dimension includes the door zone. Furniture, wall solids and doors are unchanged. No PDFs were regenerated. |
| Later girls' cupboard-front correction | Removed the spurious bedroom-facing walls across F14 (Elizabeth), F21 (Julia's east bay) and F18 (Lucy's west bay), as Master confirmed. Bedroom carpet continues into each bay. Bathroom back/side partitions remain; Julia's bathroom north wall meets the interlocking divider. Cupboard positions, dimensions and saved furniture drafts are unchanged. |
| Later library wall-flank and junction correction | Closed the small gaps where Lucy's corridor/east walls meet her south wall. Added the missing west end walls beside F01, F02 and F03 and the east end wall beside F03; the existing divider covers the east ends of F01/F02, extended to F02's full depth. The lower library/living passage now describes the clear opening between F02 and F03's wall ends. All shelf footprints, the 114/142 cm front aisles and saved furniture placements remain unchanged. |
| Living/dining wall returns | Photo 04 shows a return into the dining room at each end of the cabinet alcove. The 48 cm projection is estimated from F39. The plan's 120 cm north and 87 cm south openings remain clear. The original-layout cabinet pair fits between the returns, and ordinary play uses the accepted cabinet placements. |

Rugs and shower trays render beneath the furniture on them. The towel delivery point, the player's bed approach and one loose notebook were moved to clear the revised fittings. Browser checks cover the marked rooms; geometry checks cover all 71 IDs, all 47 supplied/shared measurements, the explicit refits, entrances, storage access, crawl exits and restricted-wing return routes.

The kitchen/sideboard follow-up was checked in the browser, with the full kitchen visible and F31 beside the library divider. The furniture, circulation, tidy-data, Master-recruitment and actual-runtime layout checks pass. F67/F68 remain between the confirmed corridor windows, F69 remains extended from Lucy's bed, and F70/F71 remain the added dining display cabinet and boot-lobby milk churn. F27 remains centred on the rug's east edge.

## Wall-fit review

Master approved the kitchen and requested a house-wide check of objects that should be against walls, explicitly protecting furniture on the south of the living room. Room geometry and every furniture dimension were retained. The following positional corrections close the gaps:

| Area | Corrections |
| --- | --- |
| Library | F04 keyboard meets the west wall; F05 stool follows the keyboard to retain their spacing. The three built-in shelves and the 114/142 cm aisles remain unchanged. |
| Master bedroom | F07 meets the west wall, F13 the east wall, and F10 meets the cupboard divider behind its head. The bedside tables retain their original arrangement. |
| Girls' bedrooms | F15/F16/F17 meet Elizabeth's south wall; F19/F20 meet Julia's north wall; F22/F23/F24 meet Lucy's south wall. F17/F20/F24 also meet the east wall. F69 moves with Lucy's bed and remains extended. |
| Corridor | F67/F68 meet the west wall and stay between their confirmed window pairs. |
| Living and dining | F31 meets the library divider; F33 meets the dining divider. F39/F70 meet the dining side of that divider, and the F40 cupboard-door marker meets its wall. |
| Boot lobby | F57 shoe shelf and F71 churn meet the north wall; F59 bench meets the south wall. F58 hooks are hidden as requested; their recorded location is above the bench. |
| Utility and bathroom | F60 meets the utility west wall while retaining its connection to F63. F64 and its shower tray move together to the north wall, keeping the cupboard inside the shower. F65 towel rail meets the west wall. Ceiling-mounted drying racks retain their positions. |

The kitchen, all south living-room furniture, the rug, sofa and east-edge recliner are protected by saved geometry checks. The wall attachments are checked explicitly, in addition to the existing dimension, circulation, item-delivery and crawl checks. The shoe and towel destinations follow their fixtures. No PDFs were regenerated.

## Using the item register

Use width, depth and height in cm. Width is across the front; depth is front-to-back. For round pieces, give the diameter. Put an existing ID in “Identical to” when two pieces share a design. Label images/scans with IDs such as `F06.jpg` or `F06.glb`. Use suffixes for separate components, and F74 onward for further unshown pieces.

## Item register

On Master's returned worksheet, blank cells mean acceptable as is. An empty Identical to field gives no new grouping instruction. Dimensions copied through an explicit identical-piece reference are shown below. F10 (master bed) remains the accepted blank 200 x 200 cm footprint, centred on F08; the architectural drawing's illustrative 180 x 200 cm bed has not replaced it.

### Library / reading / music

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | Passage bookcase |  |  |  |  |  | `library-bookcase` |
| F02 | North reading-room bookcase | 232 |  |  |  |  | `library-north-shelving` |
| F03 | South reading-room bookcase | 232 |  |  |  |  | `library-south-shelving` |
| F04 | Keyboard and stand | 133 | 23 |  |  |  | `reading-keyboard` |
| F05 | Piano stool | Diameter 28 |  |  |  |  | `reading-stool` |
| F06 | Red reading chair | 75 | 75 |  |  |  | `reading-chair` |

### Master bedroom / changing area

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F07 | West-wall storage | 100 | 30 |  |  |  | `master-west-storage` |
| F08 | Cupboard divider |  |  |  |  |  | `master-cupboard-divider` |
| F09 | Master linen cupboard |  |  |  |  |  | `master-cupboard-band` |
| F10 | Bed |  |  |  |  |  | `master-bed` |
| F11 | West bedside table |  |  |  |  |  | `master-bedside-west` |
| F12 | East bedside table |  |  |  |  |  | `master-bedside-east` |
| F13 | Changing-area chest | 75 | 37 |  |  |  | `master-changing-chest` |

### Elizabeth's bedroom

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F14 | Elizabeth: cupboards |  |  |  |  |  | `elizabeth-cupboards` |
| F15 | Elizabeth: bunk bed | 206 | 95 |  |  |  | `elizabeth-bunk` |
| F16 | Elizabeth: storage chest | 80 | 28 |  |  |  | `elizabeth-storage` |
| F17 | Elizabeth: shelving | 40 | 28 |  |  |  | `elizabeth-shelf` |

### Julia's bedroom

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F21 | Julia: cupboards (east bay) |  |  |  |  |  | `lucy-cupboards` |
| F19 | Julia: bunk bed | 206 | 95 |  | F15 |  | `julia-bunk` |
| F20 | Julia: shelving | 40 | 28 |  | F17 |  | `julia-shelf` |

### Lucy's bedroom

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F18 | Lucy: cupboards (west bay) |  |  |  |  |  | `julia-cupboards` |
| F22 | Lucy: raised daybed | 193 | 95 |  |  |  | `lucy-daybed` |
| F23 | Lucy: dresser | 96 | 37 |  |  |  | `lucy-desk` |
| F24 | Lucy: shelving | 40 | 28 |  | F17 |  | `lucy-shelf` |

### Living room

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F25 | Rug | 290 | 198 |  |  |  | `living-rug` |
| F26 | Grey sofa | 240 | 90 |  |  |  | `living-grey-sofa` |
| F27 | Red recliner | 75 | 75 |  | F06 |  | `living-red-recliner` |
| F28 | Green loveseat | 105 | 60 |  |  |  | `living-green-loveseat` |
| F29 | Black recliner | 82 | 55 |  |  |  | `living-black-recliner` |
| F30 | Black ottoman | 54 | 40 |  |  |  | `living-ottoman` |
| F31 | Media sideboard | 160 | 42 |  |  |  | `living-media-sideboard` |
| F32 | Stove | 38 | 45 |  |  |  | `living-stove` |
| F33 | Corner storage | 84 | 40 |  |  |  | `living-corner-storage` |
| F34 | Floral armchair A (east of pair) | 62 | 58 |  |  |  | `living-floral-chair-a` |
| F35 | Floral armchair B (west of pair) | 70 | 43 |  |  |  | `living-floral-chair-b` |
| F36 | Larger nesting table | 38 | 38 |  |  |  | `living-nesting-table-large` |
| F37 | Triangular nesting table | 40 | 46 |  |  |  | `living-nesting-table-small` |
| F38 | Broichan's bed |  |  |  |  |  | `broichan-bed` |

### Dining room

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F39 | Sideboard | 160 | 47 |  |  |  | `dining-display-cabinet` |
| F40 | Built-in cupboard (door marker) |  |  |  |  |  | `dining-cupboard-door` |
| F41 | Dining table | 230 | 109 |  |  |  | `dining-table` |
| F42 | Chair - west / north | 48 | 46 |  |  |  | `dining-chair-west-north` |
| F43 | Chair - west / middle | 48 | 46 |  | F42 |  | `dining-chair-west-middle` |
| F44 | Chair - west / south | 48 | 46 |  | F42 |  | `dining-chair-west-south` |
| F45 | Chair - east / north | 48 | 46 |  | F42 |  | `dining-chair-east-north` |
| F46 | Chair - east / middle | 48 | 46 |  | F42 |  | `dining-chair-east-middle` |
| F47 | Chair - east / south | 48 | 46 |  | F42 |  | `dining-chair-east-south` |
| F48 | Chair - north | 48 | 46 |  | F42 |  | `dining-chair-north` |
| F49 | Chair - south | 48 | 46 |  | F42 |  | `dining-chair-south` |

### Kitchen

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F50 | Island | 260 | 122 |  |  |  | `kitchen-island` |
| F51 | Sink and cabinet run |  | 58 |  |  |  | `kitchen-sink-run` |
| F52 | Stool - north / west |  |  |  |  |  | `kitchen-stool-north-west` |
| F53 | Stool - north / middle |  |  |  |  |  | `kitchen-stool-north-middle` |
| F54 | Stool - north / east |  |  |  |  |  | `kitchen-stool-north-east` |
| F55 | Stool - east / north |  |  |  |  |  | `kitchen-stool-east-north` |
| F56 | Stool - east / south |  |  |  |  |  | `kitchen-stool-east-south` |
| F72 | East-wall cupboard run (later browser addition) |  |  |  |  |  | `kitchen-east-cupboards` |
| F73 | West-wall worktop and hob (later browser addition) |  |  |  |  |  | `kitchen-west-hob-run` |

F72's current footprint is approximately 318 cm north-south by 58 cm deep. Its length fits the marked wall; depth provisionally matches F51. The blank register cells distinguish these modelling values from returned measurements.

F73's current footprint is approximately 190 cm north-south by 58 cm deep, fitting the gap between F50 and F51. Its depth provisionally matches F51. The hob graphic is a recognisable greybox symbol, not a confirmed appliance size or design.

### Boot lobby

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F57 | Boot lobby: shoe shelf | 81 | 30 |  |  |  | `boot-lobby-shoe-shelf` |
| F58 | Boot lobby: coat hooks |  |  |  |  |  | `boot-lobby-coat-hooks` |
| F59 | Boot lobby: bench | 200 | 31 |  |  |  | `boot-lobby-bench` |

### Utility

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F60 | Utility: sink and cabinet run |  |  |  |  |  | `utility-sink-run` |
| F61 | Utility: west drying rack |  |  |  |  |  | `utility-rack-west` |
| F62 | Utility: east drying rack |  |  |  |  |  | `utility-rack-east` |
| F63 | Utility: cupboard |  |  |  |  |  | `utility-cupboard` |

### Main bathroom

| Plan ID | Piece | Width cm | Depth cm | Height cm | Identical to ID | Image / scan | Runtime ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F64 | Bathroom: cupboard |  |  |  |  |  | `bathroom-cupboard` |
| F65 | Bathroom: towel rail |  |  |  |  |  | `bathroom-towel-rail` |
| F66 | Bathroom: south shelves |  |  |  |  |  | `bathroom-south-shelves` |

## Additional pieces

| New ID | Item and room | W x D x H (cm) | Identical to | Image / scan |
| --- | --- | --- | --- | --- |
| F67 | West corridor chest, between windows 2-3 from the north | 75 x 37 | F13 | |
| F68 | West corridor chest, between windows 4-5 from the north | 75 x 37 | F13 | |
| F69 | Lucy pull-out desk, extended north of the bed | 64 x 60 | | |
| F70 | Dining display cabinet, below F39 on the west wall | 80 x 38 | | |
| F71 | Boot-lobby milk churn, to the right of the shoe shelf | Body diameter 34; neck diameter 22 | | |


## Evidence and verification

On 28 September 2026, the user's complete browser export replaced the earlier inferred merge. [The version-3 default](layouts/accepted-furniture.json) now reproduces all 38 exported placements and 31 shared cat-resting choices exactly. Each of the eight dining chairs overlaps the dining-table footprint by roughly half its width or depth; the tabletop visually masks a cat perched behind it while collision and access still use the applied shapes. A saved browser draft/applied layout overrides repository defaults until the user restores the repository default and applies it.

- Structural source: [original plan](floor_plan.pdf); [source-backed geometry](src/house-plan.js).
- Furniture: [placements and stable IDs](src/furniture-layout.js); [supplied cm measurements](src/furniture-measurements.js); [complete returned worksheet](output/architecture/returned-furniture-measurements-complete.pdf).
- [Current composed data](src/level-data.js) supplies drawing, collision and gameplay positions. [Provenance checks](scripts/verify-master-layout.mjs) now validate the original PDF rather than the old SVG hash.
- All 20 repository verification scripts pass, including every room/door route, measured dimensions, hidden-item access and Master's full delivery scenario. Browser checks complement those automated checks; they are not described as a complete manual house playthrough.
- The complete return was visually read across all seven pages. The rug depth, corridor-chest locations and extended desk were clarified in chat. All 47 measured/shared-size instances are checked against an independent transcription in [returned measurements](scripts/fixtures/returned-furniture-measurements.json).
- Generated drawing/runtime contain 71 stable instance IDs. Existing PDFs were not regenerated; they remain snapshots from before this complete return.
- F37 has a simplified triangular outline within its 40 x 46 cm footprint; photos can refine the shape. Existing passable tables/chairs retain their gameplay behaviour. The milk churn shows its 34 cm body and 22 cm neck.
- Crawl volumes, shoe position and Mistress's patrol have been adjusted to the resized furniture, the extended desk, the corridor chests and the restored bedroom doors.
