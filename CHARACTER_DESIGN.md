# Kisses — agreed character and behaviour design

Recorded 4 September 2026 from James's character-design task, `01a06bd3-bf5b-7401-a082-b8ea70965b45`.

This is the current design record, not a claim that these behaviours are implemented or playtested. It supersedes conflicting character, recruitment, progression and premise statements in the older `game_design.md`. The game is called **Kisses**, not Broichan's Big Tidy.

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
- He carries ordinary loose items in his mouth. Lego is cleared using his tail.
- Cats intimidate him and can obstruct his route. A nearby operating hoover provokes him to attack; recruitment never gives him direct control of the hoover.

## Bum-tache and recruitment

- Broichan flashes the moustache-shaped hair around his bottom to recruit a character.
- He plants his feet, bends round to look back at the audience and lifts his tail to present it.
- A glorious ray of light illuminates its beauty, accompanied by an angelic **"aaaah!"** This is a special power granted by Our Lord.
- The target visibly notices. Once involved, the character acts according to their own nature; Broichan does not assign tools, destinations or tasks.
- Bum-tache and farting are distinct actions: the display recruits, the fart drives people away or releases him from cuddles.
- Exact controls, targeting, timing and following behaviour are still prototype decisions.

## Farting, Lego and tail sweeping

- In at least one level, the girls have made a mess playing with Lego in the reading room. Broichan must fart to make them leave before he can clear up.
- This encounter is where the fart skill first becomes available and is demonstrated. Do not introduce a mandatory fart elsewhere first.
- Broichan then looks back and sweeps the blocks with his tail. Do not substitute collecting each Lego block in his mouth.
- Farting emits a visible green gas cloud. Characters react with lines such as **"Broichan, that's disgusting!"** and move away. Voices and accents will be developed later; temporary text is sufficient for the greybox.
- Fart supply is limited. Strength can increase through training. A bigger fart clears space more effectively, but if it pollutes the kitchen it can chase Lorna away and reduce her window of tolerance.
- The girls also cuddle Broichan. Farting makes them release him, giving the limited resource more than one use.
- Still undecided: supply/replenishment, training method, strength selection, gas reach and duration, sweeping controls, and where the swept blocks must end up to count as tidy.
- Prototype requirements proposed in this task: provide enough supply for the first demonstration; make gas spread readable and respect walls; prevent permanent trapping in cuddles before unlocking farting or when supply is empty. The exact release fallback is not settled.

## Character behaviour

### Lorna

She pursues her own activity (cooking, preparing for visitors, anticipating her evening) and takes on unfinished housework when necessary. Her behaviour is especially useful in the first two levels because she does not know Broichan is helping. Avoid early acknowledgments that imply otherwise.

In levels where she brings out the hoover, warn the player. Having to hoover makes her window of tolerance shrink faster; Broichan attacking makes matters worse again. A recruited helper hoovering instead helps her tolerance. Exact numerical effects remain to be designed.

### Lucy and the cats

Broichan recruits Lucy to deal with a cat blocking his way. She picks it up and takes it to her bedroom for cuddles; the cat does not simply flee to another spot.

Lucy loves the cats and is sensitive to suggestions that she is unkind to them. Show affection and some acceptance from the cat, not a wholly resistant animal or cruelty. A dignified, resigned passenger settling into affection is a possible comic treatment, not a fixed animation.

The cats have supernatural powers. Their heroic exploits can create the mess. Their power contrasts comically with being carried off for cuddles, without making Lucy the villain.

### James

- **Unrecruited:** always gets in the way.
- **Recruited:** becomes imperfect but useful help. Picks something up, stops inconveniently to consider where it belongs, then eventually puts it away.
- He may independently start hoovering, but hoovers the wrong thing and needs re-recruiting with the bum-tache. What counts as the wrong thing remains to be staged.
- Make distraction and recruitment changes visible. Do not implement arbitrary random command failures.

### Pa

A competent practical helper. Broichan gets him involved, and Pa notices and tackles the work himself. He may independently hoover, helping Lorna while creating a hazard for Broichan. No progression tier is required to justify him.

### Grandma

Chatty; can keep arriving guests talking at the entrance. James suggested approximately **15 extra seconds** as an initial value. Treat this as a bounded reprieve, not an indefinitely renewable delay. Exact interaction with the pressure model remains to be implemented.

### Elizabeth and Julia

Elizabeth reads. Julia does acrobatics in the living room. Both naturally get in the way. The girls also play with Lego and cuddle Broichan; farting clears them out or secures his release.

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
4. Prototype the reading-room encounter: girls playing → fart unlock/demonstration → girls leave → tail sweeps Lego to its agreed destination.
5. Test James's recruitment, distraction and re-recruitment separately, then the other character interactions and success celebration.

Test readable poses, useful recruitment, gas boundaries, resource exhaustion/cuddle escape, Lego completion, and the ability to finish an encounter. Use small encounters before detailed level assembly. None of these new behaviours has been verified in play during this discussion.

The user authorised recording these decisions and refreshing the instruction on 4 September 2026. That is not permission to implement gameplay changes in this task. Obtain permission before subsequent file edits unless a later request authorises them.
