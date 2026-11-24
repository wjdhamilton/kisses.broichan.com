import { isSightBlocked } from './visibility.js?v=1';

// Provisional active-play timings. A family setup can override individual values.
export const HOOVER_CHALLENGE = Object.freeze({
  key: 'v', radius: 72, windupSeconds: 0.7, barkWindow: 1.15, dodgeSeconds: 1.45,
  minDodge: 14, barkSeconds: 0.18, snapSeconds: 0.32, recoverySeconds: 0.6,
  retrySeconds: 0.55, boostSeconds: 1.5, speedMultiplier: 1.65,
});

// The optional bark beat in the saved family storyboard has no reading panels.
export const HOOVER_BARK_STORY = Object.freeze({
  id: 'subtask-11', label: 'Bark at the hoover to make sure it stays on task',
  objective: 'Help Grandmaster Pa make a brisk pass.', hints: [], intro: [], completion: [],
});

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createHooverChallenge() {
  return { phase: 'idle', remaining: 0, snapRemaining: 0, barkOrigin: null,
    miss: '', attempts: 0, successes: 0 };
}

function setPhase(challenge, phase, seconds = 0) {
  challenge.phase = phase;
  challenge.remaining = seconds;
  if (phase !== 'dodge') challenge.barkOrigin = null;
  if (phase !== 'recover') challenge.miss = '';
}

export function hooverHoldsPlayer(family) {
  const challenge = family?.hoover.challenge;
  return Boolean(challenge && (challenge.snapRemaining > 0 || challenge.phase === 'recover'));
}

function inBarkRange(family, player, solids) {
  const nozzle = family.hoover.position;
  return player && nozzle && !player.crawlSpaceId && distance(player, nozzle) <= family.config.hooverChallenge.radius
    && !isSightBlocked(player, nozzle, solids);
}

function missBark(challenge, tuning, reason) {
  challenge.miss = reason;
  setPhase(challenge, 'recover', tuning.recoverySeconds);
}

// Called once per fresh input. Recheck the live nozzle in case another action
// or a wall has taken Broichan out of the encounter since the last cue.
export function barkAtHoover(family, player, solids = []) {
  if (family?.hoover.mode !== 'operating' || !inBarkRange(family, player, solids)) return false;
  const { challenge } = family.hoover;
  if (!['windup', 'bark', 'rest'].includes(challenge.phase)) return false;
  const tuning = family.config.hooverChallenge;
  challenge.attempts += 1;
  challenge.snapRemaining = tuning.snapSeconds;
  if (challenge.phase === 'bark') {
    setPhase(challenge, 'dodge', tuning.dodgeSeconds);
    challenge.barkOrigin = { x: player.x, y: player.y };
  } else {
    missBark(challenge, tuning, challenge.phase === 'windup' ? 'early' : 'late');
  }
  return true;
}

export function updateHooverChallenge(family, dt, { player, playerBusy, solids = [] }) {
  const { hoover } = family;
  const { challenge } = hoover;
  const tuning = family.config.hooverChallenge;
  if (hoover.mode !== 'operating' || (playerBusy && challenge.phase !== 'boost')) {
    setPhase(challenge, 'idle');
    challenge.snapRemaining = 0;
    return;
  }
  challenge.snapRemaining = Math.max(0, challenge.snapRemaining - dt);
  challenge.remaining = Math.max(0, challenge.remaining - dt);
  switch (challenge.phase) {
    case 'dodge':
      // The nozzle can move away by itself. Only Broichan's own displacement
      // out of the live ring earns the brisk pass.
      if (player && distance(player, hoover.position) > tuning.radius
          && distance(player, challenge.barkOrigin) >= tuning.minDodge) {
        challenge.successes += 1;
        setPhase(challenge, 'boost', tuning.boostSeconds);
      } else if (!challenge.remaining) missBark(challenge, tuning, 'close');
      return;
    case 'boost':
    case 'recover':
    case 'rest':
      if (!challenge.remaining) setPhase(challenge, 'idle');
      return;
  }
  if (!inBarkRange(family, player, solids)) {
    setPhase(challenge, 'idle');
  } else if (challenge.phase === 'idle') {
    setPhase(challenge, 'windup', tuning.windupSeconds);
  } else if (!challenge.remaining) {
    if (challenge.phase === 'windup') setPhase(challenge, 'bark', tuning.barkWindow);
    else setPhase(challenge, 'rest', tuning.retrySeconds);
  }
}

export function hooverAttackPose(family, player, target) {
  const remaining = family?.hoover.challenge?.snapRemaining;
  if (!(remaining > 0) || !player || !target) return null;
  const { snapSeconds, barkSeconds } = family.config.hooverChallenge;
  const elapsed = Math.max(0, snapSeconds - remaining);
  const length = distance(target, player);
  return {
    kind: 'hoover-attack', amount: 1,
    targetFacing: length > 1e-6 ? { x: (target.x - player.x) / length, y: (target.y - player.y) / length }
      : { ...player.facing },
    mouthOpen: elapsed < barkSeconds ? Math.sin(Math.PI * elapsed / barkSeconds) : 0,
    headReach: Math.max(0, 1 - Math.abs(elapsed - barkSeconds * 1.22) / (barkSeconds * 0.89)),
  };
}

export function hooverCue(family, controller = false) {
  const { mode, challenge } = family.hoover;
  const name = family.config.retrieval?.hooverItem?.shortLabel ?? 'Hoover';
  if (mode === 'warning') return name + ' starting · wait for the ring';
  if (mode !== 'operating') return '';
  switch (challenge.phase) {
    case 'windup': return 'Get ready…';
    case 'bark': return (controller ? '○' : family.config.hooverChallenge.key.toUpperCase()) + ' · Bark now!';
    case 'dodge': return controller ? 'Dodge! Step out of the ring' : 'Dodge! WASD out of the ring';
    case 'boost': return 'Good dog! Brisk pass';
    case 'recover': return { early: 'Too soon! Wait for BARK', late: 'Too late! Try the next beat',
      close: 'Too close! Step out next time' }[challenge.miss];
    case 'rest': return 'Next bark coming…';
    default: return name + ' on · step in to bark';
  }
}
