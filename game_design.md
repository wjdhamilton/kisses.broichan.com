# Kisses — original game brief

Status: historical gameplay brief. [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md) supersedes conflicting premise, character, recruitment and progression ideas here, including the old XP economy. The game is called **Kisses**. See [LAYOUT_REFRESH.md](LAYOUT_REFRESH.md) for the current greybox implementation and validation. The architecturally dimensioned reference is `level_layout_draft.svg` v66; the corrected v65 drawing is archived as `level_layout_draft_v65.svg`. Gameplay decisions in this document must not be used to reinterpret the house geometry.

Layout-refresh instruction retained for reference: [GREYBOX_REFRESH_INSTRUCTION.md](GREYBOX_REFRESH_INSTRUCTION.md).

## Premise

Each level begins with the house in a mess and particular guests due to arrive soon. Mistress finds the situation increasingly stressful. Broichan, her dog, is the playable character and must help his mistress tidy the house before the guests arrive.

The tone is domestic comedy under time pressure. The exact action Mistress takes when her window of tolerance reaches zero is still to be decided.

## Core Objective

Tidy all required loose items by returning each one to the place where it belongs.

The basic object loop is:

1. Locate a loose item in the house.
2. Run over it so Broichan automatically picks it up in his mouth.
3. Carry it to its proper destination, or drop it with `Q` when changing items.
4. Deposit it and receive progress and experience where appropriate.

Each loose-item type therefore needs a defined home destination. Levels may use different subsets of objects, rooms, destinations, and complications.

## Pressure And Failure

Mistress's window of tolerance is the single player-facing pressure system. It begins draining immediately. Its drain rate is proportional to the fraction of required items still loose: putting an item away slows the continuing drain, but does not refill any tolerance already lost. Completing the tidy stops the drain and wins the level.

Each level retains an internal horizon and a level-specific pressure threshold as tuning inputs. Together they set how long a completely untidied level takes to empty the window; progress stretches that time by reducing the live drain rate. The clock and rate are not separate player-facing failure conditions. The greybox begins with four items and uses a provisional threshold of eight.

## Progression

Every new level adds complexity while also giving Broichan new options. Complexity can come from more rooms, more loose items, less time, new mess sources, blocked routes, difficult helpers, or guest-specific requirements.

Successful play awards experience points. Experience can be spent on:

- Recruiting supporting characters.
- Training or improving supporting characters where applicable.
- Unlocking or improving Broichan's skills and special moves.

The exact costs, experience curve, and whether spending choices persist between levels remain open design questions.

## Characters

### Broichan

Broichan is the sole directly controlled playable character. He collects loose objects in his mouth, carries them to their proper destinations, recruits help, and gains special moves as the game develops.

One example special move is the **bum tash**: Broichan flashes the twirly moustache-shaped hair around his bottom at the girls to provoke a useful reaction. Its precise effect, targeting rules, cooldown, and unlock point are still to be designed.

### Mistress

Mistress is Broichan's mistress and is not the playable character. Her stress is represented by the window-of-tolerance system. Events in the house can shrink that window, and Broichan's progress or later abilities may potentially protect or restore it.

### The Girls

The girls continue making the house messy and act as active complications rather than static obstacles. Broichan's special moves may persuade, distract, or otherwise cause them to behave differently.

### The Cats

Cats intimidate Broichan and prevent him from passing them. Their positions create route-planning problems, and the player must discover ways to avoid, move, distract, or otherwise get around them.

### Master

Master is available relatively early. He can help but is unreliable and difficult to train, making his orders less predictable or less consistently successful than those given to advanced helpers.

### Grandma

Grandma is very chatty. She can delay arriving guests at the front door, effectively buying Broichan more tidying time.

### Grandmaster Pa

Grandmaster Pa is an advanced supporting character. He is capable of performing most tidying tasks reliably and should require meaningful progression before recruitment.

## Controls

### Broichan

- Directly overhead camera.
- WASD movement.
- Automatic pickup when Broichan runs over an eligible loose item.
- `Space` makes Broichan sniff for nearby concealed items. Once an item is revealed, the same button lets him enter a designated furniture crawl opening. Under furniture, normal WASD controls remain unchanged; he cannot sprint, and movement falls continuously with depth. He can reverse out or accept the increasing time cost and squeeze through the far side.
- `Q` drops the carried item so Broichan can change items.
- The permanent held-item slot at the top-left shows the same recognisable icon as the carried world object, with its name underneath.
- Opening the controls panel pauses movement and Mistress's internal pressure clock.
- Walking collisions retain a forgiving edge slide. Sprint collisions respond to impact angle: glancing hits deflect Broichan while preserving tangent movement, especially on wood. A high-speed impact within ±45 degrees of the obstacle normal rebounds him, makes him drop any carried item, briefly leaves him sitting, and shows spinning stars. More oblique or sideways contacts do not stun him.
- Movement traction is anisotropic: Broichan has strong longitudinal grip for accelerating, braking, and about-turns, but weaker lateral grip when changing direction. Wood retains more lateral skid than brick without making straight-line reversals excessively long.
- Additional keyboard controls for special moves.

The first concealed-item test uses the loose shoe beneath the grey living-room sofa. It remains part of the initial mess count while hidden, and the two-exit crawl tunnel is authored as gameplay data without changing the accepted sofa geometry.

### Supporting Characters

Supporting characters use point-and-click orders:

1. Select the character.
2. Select a tool or action where required.
3. Select the object, destination, or other target.

Character ability and reliability determine whether an order can be attempted and how successfully it is carried out.

## First Prototype Boundary

The first playable greybox should prove the smallest complete version of the loop:

- Broichan moves through a directly overhead representation of the accepted house plan.
- Walls, fixed furniture, and closed-off areas provide collision boundaries.
- Doorways and passages remain navigable.
- At least one loose object can be collected automatically and delivered to its defined storage destination.
- A visible window-of-tolerance meter combines remaining mess with the proportion of level time left and can trigger failure.
- Broichan can complete the level by putting away all required loose objects.

Supporting characters, cats, girls, experience spending, and special moves can then be introduced incrementally without changing the foundation of the movement and tidying loop.

## Open Design Questions

- What does Mistress do when her window of tolerance reaches zero?
- Which events reduce tolerance, and can Broichan restore it?
- Does depositing every item award experience, or only completing objectives and levels?
- What is the bum tash's first concrete gameplay effect?
- Which character, obstacle, and special move should each level introduce?
- What makes Master unreliable in a way that is funny and tactically legible rather than arbitrary?
- How are support-character commands presented when using keyboard-only controls?
