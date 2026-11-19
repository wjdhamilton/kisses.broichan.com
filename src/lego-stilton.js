// Ordinary-play chapter. Presentation only observes these gameplay events.
export const LEGO_STILTON_CONFIG = Object.freeze({
  hamper: Object.freeze({ x: 1510, y: 1580 }),
  searchRadius: 68, eatKey: 'e', eatRate: 0.14, strainRate: 0.36,
  settleRate: 0.5, eatSeconds: 35, returnSeconds: 10,
  gurgleSeconds: 1.25, waitDistance: 48, fartRadius: 240, fogSeconds: 3.2,
  returnWalkSpeed: 215, returnRepathSeconds: 0.2, returnRoomMargin: 75,
  retchSeconds: 0.65, lickSeconds: 2.4, cleanupReach: 42,
  scentFollowRetrySeconds: 0.5, scentRepathSeconds: 0.35, scentRepathDistance: 36,
});

export function createLegoChapter({ hamper = LEGO_STILTON_CONFIG.hamper } = {}) {
  return { phase: 'waiting', currentSubtaskId: null, events: [], hamper: { ...hamper },
    scentTrail: [], scentPath: [], scentGuide: null, scentRetry: 0, scentFollow: null, scentFollowRetry: 0,
    discovered: false, progress: 0, strain: 0, eatingElapsed: 0, returnRemaining: 0,
    spill: null, returnApproach: null,
    waiting: false, attempts: 0, automaticFarts: 0, fartUnlocked: false,
    pushCountAtStart: 0, hintLevel: 0, gurgleRemaining: 0, fog: [], lastResult: null };
}

function event(chapter, taskId, type) {
  if (!chapter.events.some(entry => entry.taskId === taskId && entry.type === type)) chapter.events.push({ taskId, type });
}
function phase(chapter, next, taskId) {
  chapter.phase = next; chapter.currentSubtaskId = taskId; chapter.hintLevel = 0;
  if (taskId) event(chapter, taskId, 'start');
}

export function canSearchHamper(chapter, player, { clear = true } = {}) {
  return Boolean(chapter && clear && !player.jump && !player.furnitureSurface && !player.crawlSpaceId
    && !player.forcedReturn && !(player.impactRecovery > 0)
    && Math.hypot(player.x - chapter.hamper.x, player.y - chapter.hamper.y) <= LEGO_STILTON_CONFIG.searchRadius);
}

export function searchStiltonHamper(chapter, player, context = {}) {
  if (!canSearchHamper(chapter, player, context)) return false;
  if (chapter.phase === 'waiting' || chapter.phase === 'try') {
    context.onMessage?.('Grandpa’s Christmas hamper. Broichan has household work to do before investigating the cheese.');
    return true;
  }
  if (!['find', 'retry'].includes(chapter.phase)) return false;
  if (!chapter.discovered) {
    chapter.discovered = true;
    event(chapter, 'lego-find', 'complete');
  }
  chapter.progress = 0; chapter.strain = 0; chapter.eatingElapsed = 0;
  chapter.returnRemaining = 0; chapter.waiting = false; chapter.attempts += 1;
  chapter.gurgleRemaining = 0;
  phase(chapter, 'eat', 'lego-eat');
  context.onMessage?.(`Hold ${LEGO_STILTON_CONFIG.eatKey.toUpperCase()} to eat; release it to keep the Stilton down. Let the nausea fall before taking another mouthful.`);
  return true;
}

export function addStiltonFog(chapter, origin) {
  if (chapter) chapter.fog.push({ x: origin.x, y: origin.y, age: 0,
    duration: LEGO_STILTON_CONFIG.fogSeconds, radius: LEGO_STILTON_CONFIG.fartRadius });
}

export function updateLegoChapter(chapter, dt, {
  girls, player, ready = false, eating = false, licking = false, inReadingRoom = false,
  allGirlsReachable = false, besideGirls = false, outsideLego = true, remainingLego = 0, blockers = 0,
  spillPoint = () => player, onCleanupComplete = () => {},
  onAutomaticFart = () => false, onGurgle = () => {}, onMessage = () => {},
} = {}) {
  if (!chapter || !Number.isFinite(dt) || dt < 0) return;
  const config = LEGO_STILTON_CONFIG;
  for (const cloud of chapter.fog) cloud.age += dt;
  chapter.fog = chapter.fog.filter(cloud => cloud.age < cloud.duration);
  if (chapter.phase === 'waiting' && ready && girls?.legoStage === 'out') {
    chapter.pushCountAtStart = girls.playCirclePushFinishedCount ?? 0;
    event(chapter, 'lego', 'start'); phase(chapter, 'try', 'lego-try');
  }
  if (chapter.phase === 'try' && (girls?.playCirclePushFinishedCount ?? 0) > chapter.pushCountAtStart
    && girls.lastPlayCircleRelease?.finished && girls.lastPlayCircleRelease.contacted
    && girls.lastPlayCircleRelease.moved > 0) {
    event(chapter, 'lego-try', 'complete'); phase(chapter, 'find', 'lego-find');
    onMessage('Pushed away! Hold C to sniff and follow the blue scent to Grandpa’s Christmas hamper in the boot lobby.');
  }
  if (chapter.phase === 'eat') {
    chapter.eatingElapsed += dt;
    // The player's held input is cleared by every pause/blur/restart. There
    // are no wall-clock callbacks and no automatic bites after a pause.
    chapter.progress = Math.min(1, chapter.progress + (eating ? config.eatRate * dt : 0));
    chapter.strain = Math.max(0, Math.min(1, chapter.strain + (eating ? config.strainRate : -config.settleRate) * dt));
    chapter.gurgleRemaining -= dt;
    if (chapter.gurgleRemaining <= 0 && dt > 0) {
      chapter.gurgleRemaining = config.gurgleSeconds;
      onGurgle(Math.max(chapter.progress, chapter.strain));
    }
    if (chapter.strain >= 1 - 1e-8 || chapter.eatingElapsed >= config.eatSeconds - 1e-8) {
      chapter.lastResult = chapter.strain >= 1 - 1e-8 ? 'eating-nausea' : 'eating-timeout';
      const { x, y } = spillPoint();
      chapter.spill = { x, y, retchRemaining: config.retchSeconds, lickRemaining: config.lickSeconds };
      chapter.progress = 0; chapter.strain = 0; chapter.waiting = false;
      phase(chapter, 'cleanup', 'lego-eat');
      onMessage('Too disgusting! Broichan has been sick. Hold C beside the puddle to lick it up before trying again.');
    } else if (chapter.progress >= 1 - 1e-8) {
      chapter.progress = 1; chapter.returnRemaining = config.returnSeconds;
      event(chapter, 'lego-eat', 'complete'); phase(chapter, 'return', 'lego-move');
      onMessage(`Critical mass! Reach the Reading Room in ${config.returnSeconds} seconds. Broichan will walk up to the girls from there.`);
    }
    return;
  }
  if (chapter.phase === 'cleanup') {
    const spill = chapter.spill;
    if (spill.retchRemaining > 0) {
      spill.retchRemaining = Math.max(0, spill.retchRemaining - dt);
    } else if (licking) {
      spill.lickRemaining = Math.max(0, spill.lickRemaining - dt);
      if (spill.lickRemaining <= 1e-8) {
        chapter.spill = null;
        phase(chapter, 'retry', 'lego-eat');
        onCleanupComplete();
        onMessage('All licked up. Press C at the hamper to try the Stilton again.');
      }
    }
    return;
  }
  if (chapter.phase === 'return') {
    chapter.returnRemaining = Math.max(0, chapter.returnRemaining - dt);
    chapter.waiting = Boolean(inReadingRoom && outsideLego && besideGirls && allGirlsReachable && !player.jump && !player.furnitureSurface
      && !player.crawlSpaceId && !player.forcedReturn && !(player.impactRecovery > 0)
      && !girls?.playCirclePush && !girls?.cuddledBy);
    if (chapter.returnRemaining <= 1e-8) {
      chapter.returnRemaining = 0; chapter.automaticFarts += 1;
      const success = onAutomaticFart(chapter.waiting);
      chapter.waiting = false;
      if (success) {
        chapter.fartUnlocked = true; girls.fartUnlocked = true;
        chapter.lastResult = 'girls-cleared';
        // Reactions and checked routes must actually carry the girls away
        // before the move subtask completes and tail sweeping becomes usable.
        phase(chapter, 'departing', 'lego-move');
        onMessage('An apocalyptic trump! F is now available for smaller directed toots. Face any girls still playing and press F, then hold T + WASD to sweep.');
      } else {
        chapter.lastResult = 'missed-return'; phase(chapter, 'retry', 'lego-move');
        onMessage('It escaped here! Hold C to sniff the blue scent back to the boot-lobby hamper for another helping. F stays locked until the girls are sent away.');
      }
    }
  }
  if (chapter.phase === 'departing' && blockers === 0) {
    event(chapter, 'lego-move', 'complete'); phase(chapter, 'sweep', 'lego-sweep');
  }
  if (chapter.phase === 'sweep' && remainingLego === 0) {
    event(chapter, 'lego-sweep', 'complete'); event(chapter, 'lego', 'complete');
    phase(chapter, 'complete', null);
  }
}

export function legoChapterGuidance(chapter, progress, content) {
  if (!chapter || ['waiting', 'complete'].includes(chapter.phase)) return null;
  const task = content.tasks.find(entry => entry.id === chapter.currentSubtaskId);
  const hintLevel = Math.max(0, Math.min(2, progress?.hintLevels?.[task?.id] ?? chapter.hintLevel));
  const fallback = {
    try: 'Go into the Lego circle and hold T + WASD to try tidying. The girls may have something to say.',
    find: 'Hold C to sniff and follow the blue scent to Grandpa’s Christmas hamper in the boot lobby.',
    eat: `Hold ${LEGO_STILTON_CONFIG.eatKey.toUpperCase()} to eat; release to settle your stomach. Fill the green-blue stomach without filling the nausea bar.`,
    cleanup: 'Hold C beside the puddle until Broichan has licked it up. Then try the Stilton again at the hamper.',
    retry: chapter.lastResult === 'missed-return'
      ? 'The first fart missed the girls. Hold C to sniff the blue scent to the boot-lobby hamper and retry. F is still locked.'
      : 'Hold C to sniff the blue scent to the boot-lobby hamper and retry. Eat in short bursts and release to keep it down.',
    return: chapter.waiting ? 'Broichan is standing eagerly beside the girls, tail wagging. His fart will happen automatically when the countdown ends.'
      : 'Reach the Reading Room and Broichan will walk over to the girls. The first fart is automatic, with F still locked.',
    departing: 'Give the girls room to leave. If anyone is still playing, face her and press F for a smaller directed toot. Then sweep.',
    sweep: 'Hold T + WASD and move tail-first so the visible wagging tail touches every remaining block.',
  }[chapter.phase];
  const authored = task?.hints?.[hintLevel]?.trim();
  return { title: chapter.phase === 'cleanup' ? 'Lick up the Stilton puddle' : task?.objective?.trim() || task?.label || 'Clear the Lego',
    hint: ['cleanup', 'retry', 'return', 'departing'].includes(chapter.phase) ? fallback : authored || fallback,
    hintLevel, taskId: chapter.currentSubtaskId };
}
