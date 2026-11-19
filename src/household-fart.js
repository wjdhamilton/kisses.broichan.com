import { gasTouchesGirl } from './girls-encounter.js?v=66-stilton-followups';
import { familyActors } from './family-system.js?v=20-stilton-followups';
import { isSightBlocked } from './visibility.js?v=1';

export const HOUSEHOLD_FART = Object.freeze({ seconds: 3, reactions: Object.freeze({
  james: "Oh, Broichan, that's foul!",
  'lorna-household': 'Oh, Broichan! What a smell!',
  pa: 'Good grief, Broichan!', grandma: 'Oh, Broichan! That’s dreadful!',
  granny: 'Goodness, Broichan!', grandpa: 'Phew! Broichan!',
}) });

// A speech overlay leaves the real job, route, inventory and recruitment state
// intact, including sofa breaks, cooking, carrying and the running hoover.
export function reactHouseholdToFart({ james, lorna, family }, {
  origin, direction, solids = [], radial = false, radius = 240, onMessage,
} = {}) {
  const affected = [];
  for (const actor of [james, lorna, ...familyActors(family)].filter(Boolean)) {
    const sofaId = actor === james && (james.onSofaPhone || james.mode === 'lounging')
      ? (james.onSofaPhone ? (james.sofaRest ?? james.opening)?.sofaId : james.config.lyingOnSolidId) : null;
    const occluders = sofaId ? solids.filter(solid => solid.id !== sofaId) : solids;
    const reached = radial
      ? Math.hypot(actor.x - origin.x, actor.y - origin.y) <= radius + actor.radius
        && !isSightBlocked(origin, actor, occluders)
      : gasTouchesGirl(origin, direction, actor, occluders);
    if (!reached) continue;
    const text = HOUSEHOLD_FART.reactions[actor.id] ?? 'Oh, Broichan!';
    actor.fartReaction = { text, remaining: HOUSEHOLD_FART.seconds };
    actor.fartReactionCount = (actor.fartReactionCount ?? 0) + 1;
    affected.push(actor);
  }
  if (affected.length) onMessage?.(affected.map(actor => actor.fartReaction.text).join(' '));
  return affected;
}
