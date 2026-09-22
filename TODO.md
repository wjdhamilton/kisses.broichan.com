# Kisses — project TODO

Each unchecked item describes work that is not implemented yet. Where an item refers to current behaviour, that behaviour is stated explicitly so the intended change remains clear.

## Content and pressure design

- [ ] List the categories of things that can be left lying around, and separately list the things that could be misplaced in the bedroom wing — recorded 5 September 2026.

- [ ] Decide how Lorna should interact with the window of tolerance beyond the implemented mess-driven drain: which events change it, how her behaviour responds as it narrows, and how the player reads that connection — recorded 5 September 2026.

## Controls and display

- [x] Make the house walls white — completed 17 September 2026.

- [ ] Add an in-game fullscreen mode and control — recorded 6 September 2026.

- [ ] PlayStation controller support — recorded 4 September 2026.

## Broichan movement and interaction

- [ ] Replace the fixed 1.35-second sniff with sniffing that continues for as long as the Space bar is held down — recorded 5 September 2026.

- [ ] Broichan should skid past items he hits obliquely while walking — recorded 5 September 2026.

- [ ] Carried items should not squash into Broichan's body when he walks them into a wall — recorded 5 September 2026.

- [ ] When Broichan runs into another character, both Broichan and that character should suffer a stun penalty — recorded 5 September 2026.

- [ ] **Lucy's bed: natural entry and lying-down concealment** — recorded 4 September 2026.
  - Current behaviour: pressing Space within the bed's hide zone teleports Broichan underneath it.
  - Lucy's bed is high enough for Broichan to walk underneath normally; entry should use continuous movement, without teleporting or requiring a crawl.
  - Lying down underneath should make him less visible to Lorna. Being underneath and lying down should be distinct states, rather than entry automatically granting full concealment.
  - When implemented, check walking in and out, lying down and getting up, and the resulting visibility to Lorna. Keep this distinct from the sofa crawl interaction and compatible with the planned hold-to-sniff control.

## James

- [ ] Replace James's simple greybox appearance with a recognisable likeness in a later character-art pass — recorded 5 September 2026.

## The girls

- [x] Elizabeth, Julia and Lucy's room-tidying changes the item count: they clear 3, 4 and 3 room items respectively before returning to the shared house — completed 14 September 2026. Each then drops a cleanable book and can resume obstructing or cuddling Broichan.

## Cats

- [x] Implement Dusky, Columbo and Momo as three distinct greybox characters through one shared cat system — completed 17 September 2026; normal-game Lucy calling completed 18 September 2026; furniture-resting behaviour corrected 22 September 2026. Each usually rests at an individual preferred furniture perch and makes occasional character-specific floor outings. Meeting Broichan on the floor makes the cat route back to the exact perch it left; at the perch Broichan backs away because he remembers previous nose swipes. All three share the same obstruction and collision-safe route-recovery rules, with no separate puzzle powers, and each can still be selected by Broichan's held-Space snort-and-whine call, physically reached by Lucy and carried to her room. Final art, animation and supernatural story mechanics remain later work.

## Broichan's bum-tache animation

- [ ] The bum-tache should point down — recorded 4 September 2026.
- [ ] Broichan should pout while flashing his bum-tache — recorded 4 September 2026.
- [ ] Replace the current organ-like synthesised bum-tache sound with a more recognisable choir sound — recorded 5 September 2026.

## Broichan's tail-sweep animation

- [x] Broichan moves backwards tail-first while T is held with WASD and keeps sweeping until T is released; visible-tail contact now activates Lego homing into the tub — updated 17 September 2026.

- [x] Reduce Broichan's tail-sweep effect area so Lego moves only when it touches the sampled visible tail curve — completed 17 September 2026.

These are pending tasks, not implemented changes. The broader character and progression specification remains in [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md).
