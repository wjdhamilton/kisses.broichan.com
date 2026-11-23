// Ordinary-play chapter. Presentation only observes these gameplay events.
export const LEGO_STILTON_CONFIG = Object.freeze({
  hamper: Object.freeze({ x: 1510, y: 1580 }),
  searchRadius: 68, eatKey: 'e', bitesTotal: 8, throatCapacity: 2,
  swallowSeconds: 0.85, biteInterval: 0.32, gagSeconds: 0.55,
  eatSeconds: 35, returnSeconds: 10, waitDistance: 60, fartRadius: 240, fogSeconds: 3.2,
  returnWalkSpeed: 215, returnRepathSeconds: 0.2, returnRoomMargin: 75, returnWaitMargin: 18,
  retchSeconds: 0.65, lickSeconds: 2.4, cleanupReach: 42,
  scentRepathSeconds: 0.35, scentRepathDistance: 36,
});

export function createLegoChapter({ hamper = LEGO_STILTON_CONFIG.hamper } = {}) {
  return { phase: 'waiting', currentSubtaskId: null, events: [], hamper: { ...hamper },
    scentTrail: [], scentPath: [], scentGuide: null, scentRetry: 0,
    discovered: false, progress: 0, swallowedBites: 0, queuedBites: 0,
    swallowRemaining: 0, swallowFromMouth: false, biteRemaining: 0, gagElapsed: 0, eatingElapsed: 0, returnRemaining: 0,
    spill: null, returnApproach: null,
    waiting: false, attempts: 0, automaticFarts: 0, fartUnlocked: false,
    pushCountAtStart: 0, hintLevel: 0, fog: [], lastResult: null };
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
  if (chapter.lastResult === 'missed-return') {
    chapter.swallowedBites = 0; chapter.progress = 0;
  }
  chapter.eatingElapsed = 0;
  chapter.returnRemaining = 0; chapter.waiting = false; chapter.attempts += 1;
  phase(chapter, 'eat', 'lego-eat');
  const key = LEGO_STILTON_CONFIG.eatKey.toUpperCase();
  context.onMessage?.(`Tap ${key} for a bite or hold it to eat repeatedly. Release it when Broichan gags so he can swallow.`);
  return true;
}

function canTakeBite(chapter) {
  const { bitesTotal, throatCapacity } = LEGO_STILTON_CONFIG;
  return chapter.queuedBites <= throatCapacity && chapter.swallowedBites + chapter.queuedBites < bitesTotal;
}

export function takeStiltonBite(chapter, onGag) {
  if (chapter?.phase !== 'eat' || !canTakeBite(chapter)) return;
  const config = LEGO_STILTON_CONFIG;
  if (chapter.queuedBites === 0) {
    chapter.swallowRemaining = config.swallowSeconds;
    chapter.swallowFromMouth = true;
  }
  chapter.queuedBites += 1;
  chapter.biteRemaining = config.biteInterval;
  if (chapter.queuedBites > config.throatCapacity) onGag?.();
}

function advanceSwallowing(chapter, dt, { eating, onGulp, onGag }) {
  const config = LEGO_STILTON_CONFIG;
  const epsilon = 1e-8;
  let remaining = dt;
  // Step to the next bite or gulp so their order is independent of frame rate.
  while (remaining > epsilon) {
    const repeats = eating && canTakeBite(chapter);
    if (repeats && chapter.biteRemaining <= epsilon) {
      takeStiltonBite(chapter, onGag);
      continue;
    }
    const blocked = eating && chapter.queuedBites > config.throatCapacity;
    const swallowing = !blocked && chapter.queuedBites > 0;
    const step = Math.min(remaining, repeats ? chapter.biteRemaining : Infinity,
      blocked ? config.gagSeconds - chapter.gagElapsed : Infinity,
      swallowing ? chapter.swallowRemaining : Infinity);
    remaining -= step;
    chapter.biteRemaining = Math.max(0, chapter.biteRemaining - step);
    if (blocked) {
      chapter.gagElapsed += step;
      if (chapter.gagElapsed >= config.gagSeconds - epsilon) return 'eating-nausea';
    }
    if (swallowing) {
      chapter.swallowRemaining -= step;
      if (chapter.swallowRemaining <= epsilon) {
        chapter.queuedBites -= 1;
        chapter.swallowedBites += 1;
        chapter.progress = chapter.swallowedBites / config.bitesTotal;
        chapter.gagElapsed = 0;
        chapter.swallowRemaining = chapter.queuedBites ? config.swallowSeconds : 0;
        chapter.swallowFromMouth = false;
        onGulp(chapter.progress);
        if (chapter.swallowedBites === config.bitesTotal) return 'swallowed';
      }
    }
    if (eating && chapter.biteRemaining <= epsilon) takeStiltonBite(chapter, onGag);
  }
  return null;
}

export function addStiltonFog(chapter, origin) {
  if (chapter) chapter.fog.push({ x: origin.x, y: origin.y, age: 0,
    duration: LEGO_STILTON_CONFIG.fogSeconds, radius: LEGO_STILTON_CONFIG.fartRadius });
}

export function updateLegoChapter(chapter, dt, {
  girls, player, ready = false, eating = false, licking = false, inReadingRoom = false,
  allGirlsReachable = false, besideGirls = false, outsideLego = true, remainingLego = 0, blockers = 0,
  spillPoint = () => player, onCleanupComplete = () => {},
  onAutomaticFart = () => false, onGurgle = () => {}, onGag = () => {}, onMessage = () => {},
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
    onMessage('Pushed away! Hold C to reveal the blue scent and follow it with WASD to Grandpa’s Christmas hamper in the boot lobby.');
  }
  if (chapter.phase === 'eat') {
    if (chapter.eatingElapsed === 0 && chapter.queuedBites === 0 && !eating) return;
    const active = Math.min(dt, Math.max(0, config.eatSeconds - chapter.eatingElapsed));
    chapter.eatingElapsed += active;
    const result = advanceSwallowing(chapter, active, { eating, onGulp: onGurgle, onGag });
    if (result === 'swallowed') {
      chapter.returnRemaining = config.returnSeconds;
      event(chapter, 'lego-eat', 'complete'); phase(chapter, 'return', 'lego-move');
      onMessage(`Critical mass! Reach the Reading Room in ${config.returnSeconds} seconds. Broichan will walk up to the girls from there.`);
    } else if (result === 'eating-nausea' || chapter.eatingElapsed >= config.eatSeconds - 1e-8) {
      chapter.lastResult = result ?? 'eating-timeout';
      const { x, y } = spillPoint();
      chapter.spill = { x, y, retchRemaining: config.retchSeconds, lickRemaining: config.lickSeconds };
      chapter.queuedBites = 0; chapter.swallowRemaining = 0; chapter.swallowFromMouth = false;
      chapter.biteRemaining = 0; chapter.gagElapsed = 0;
      chapter.waiting = false;
      phase(chapter, 'cleanup', 'lego-eat');
      onMessage('Broichan was sick. Hold C beside the puddle to lick it up, then return to the hamper. His swallowed bites still count.');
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
        onMessage('All licked up. Press C at the hamper to finish the Stilton.');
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
        onMessage('It escaped here! Hold C to reveal the scent, then use WASD to return to the hamper. F stays locked until the girls are sent away.');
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
    find: 'Hold C to reveal the blue scent. Follow it with WASD to Grandpa’s Christmas hamper in the boot lobby.',
    eat: `Tap ${LEGO_STILTON_CONFIG.eatKey.toUpperCase()} for a bite or hold to keep eating. Two mouthfuls fit safely. Release when he gags so he can swallow.`,
    cleanup: 'Hold C beside the puddle to lick it up. Go back to the hamper to eat the remaining bites.',
    retry: chapter.lastResult === 'missed-return'
      ? 'The first fart missed the girls. Hold C to reveal the scent and use WASD to get back to the hamper. F is still locked.'
      : 'Hold C to reveal the scent and use WASD to return to the hamper. The bites Broichan has swallowed still count.',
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
