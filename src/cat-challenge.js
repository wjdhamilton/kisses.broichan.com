import { bumtacheLightReachesActor } from './bumtache-light.js?v=4-target-body';
import { isCatBusyInBedroom } from './cat-system.js?v=20-character-fart';

// Approved optional activity from kisses-story-plan (5).json. The saved
// authoring plan is independent of this code-owned brief and its real gates.
export const CAT_CHALLENGE_STORY = Object.freeze({
  id: 'subtask-5', label: 'Pesky kitties',
  objective: 'An optional activity to bum-tache Lucy so that she moves the cats to her bedroom',
  hints: Object.freeze([
    'Perhaps someone else in the family could deal with the cats?',
    'One of the girls could help, but how do you ask them?',
    'Bumtache Lucy',
  ]),
  intro: Object.freeze([Object.freeze({ id: 'intro-6', title: 'Pesky kitties', speaker: '',
    text: "These cats are pests! You can't afford to creep past them when there's so much to do. See if someone will take care of them for you. ",
    artwork: 'house' })]),
  completion: Object.freeze([]),
});

export const CAT_CHALLENGE_CONFIG = Object.freeze({
  slowdownEncounters: 3,
  dialogue: Object.freeze({
    recruited: 'All right, Broichan. I’ll take the cats to my room, one at a time.',
    queued: 'I’ll take the cats to my room after the Lego.',
    working: 'I’m already taking care of the cats, Broichan!',
    complete: 'The cats are all busy in my room now.',
  }),
  guidance: Object.freeze({
    waiting: 'Lucy will finish any cat she is carrying, join the Lego, then carry on collecting.',
    collecting: 'Lucy is collecting the cats one at a time. Give her room to carry them home.',
    complete: 'All three cats are busy in Lucy’s bedroom.',
    reveal: 'Face Lucy in clear view and press B. Let the bum-tache reveal finish.',
  }),
});

export function createCatChallenge(cats) {
  return { catIds: (cats?.cats ?? []).map(cat => cat.id), slowdownCount: 0,
    encounterActive: false, available: false, recruited: false, complete: false,
    deliveredIds: [], phase: 'locked', recruitmentCount: 0 };
}

// Count a fresh interval of genuinely slowed floor movement. Standing near a
// cat, changing the nearest cat, jumping or sliding against a wall earns none.
export function updateCatChallenge(challenge, { nervous, moving = false, cats = null, unlocked = true } = {}) {
  if (!challenge) return;
  if (nervous === null) challenge.encounterActive = false;
  else if (nervous && nervous.pace < 1 && moving && !challenge.encounterActive) {
    challenge.encounterActive = true;
    challenge.slowdownCount += 1;
  }
  challenge.available = unlocked && (challenge.available
    || challenge.slowdownCount >= CAT_CHALLENGE_CONFIG.slowdownEncounters);
  challenge.deliveredIds = challenge.catIds.filter(id => isCatBusyInBedroom(cats?.cats.find(cat => cat.id === id)));
  challenge.complete = challenge.recruited && challenge.catIds.length > 0
    && challenge.deliveredIds.length === challenge.catIds.length;
  if (challenge.complete) challenge.phase = 'complete';
  else if (!challenge.recruited) challenge.phase = challenge.available ? 'available' : 'locked';
}

export function reactLucyToCatChallengeReveal(challenge, encounter, { origin, direction, player, solids = [] } = {}) {
  const lucy = encounter?.girls.find(girl => girl.id === 'lucy');
  if (!challenge?.available || encounter.catHelpUnlocked === false || !lucy || !origin || !direction || player?.crawlSpaceId
    || player?.jump || player?.furnitureSurface
    || ['cuddling', 'restraining', 'climbing-onto-seat', 'climbing-off-seat',
      'couch-flipping', 'couch-standing-up'].includes(lucy.mode)) return null;
  const facing = lucy.facing ?? { x: 1, y: 0 };
  const length = Math.hypot(facing.x, facing.y) || 1;
  const head = { x: lucy.x + facing.x / length * 7, y: lucy.y + facing.y / length * 7 };
  const seatId = lucy.mode === 'seated-on-furniture' ? lucy.seat?.furnitureId : null;
  if (!bumtacheLightReachesActor(lucy, head, { origin, direction, solids, seatId })) return null;
  const queued = ['gathering', 'tipping'].includes(encounter.legoStage)
    || (encounter.legoStage === 'out' && !lucy.leftPlayArea
      && ['playing', 'reacting', 'restraining', 'returning-from-push', 'returning-to-lego'].includes(lucy.mode));
  const newlyRecruited = !challenge.recruited;
  if (newlyRecruited) {
    challenge.recruited = true;
    challenge.recruitmentCount += 1;
    challenge.phase = queued ? 'waiting-for-lego' : 'collecting';
  }
  const dialogue = CAT_CHALLENGE_CONFIG.dialogue;
  const line = challenge.complete ? dialogue.complete : queued ? dialogue.queued
    : newlyRecruited ? dialogue.recruited : dialogue.working;
  lucy.speech = line; lucy.speechRemaining = 3;
  return line;
}

export function catChallengeGuidance(challenge, progress) {
  if (!challenge?.available) return null;
  const hintLevel = Math.max(0, Math.min(2, progress?.hintLevels?.[CAT_CHALLENGE_STORY.id] ?? 0));
  return { title: `Optional · Pesky kitties · ${challenge.deliveredIds.length}/${challenge.catIds.length}`,
    hint: challenge.complete ? CAT_CHALLENGE_CONFIG.guidance.complete
      : challenge.recruited ? CAT_CHALLENGE_CONFIG.guidance[challenge.phase === 'waiting-for-lego' ? 'waiting' : 'collecting']
        : hintLevel === 2 ? `${CAT_CHALLENGE_STORY.hints[2]}. ${CAT_CHALLENGE_CONFIG.guidance.reveal}`
          : CAT_CHALLENGE_STORY.hints[hintLevel],
    hintLevel, complete: challenge.complete };
}
