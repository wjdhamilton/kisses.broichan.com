// A short, cancellable reaction to his own unexpected noise. The simulation
// owns elapsed time. The little hop turns in place, leaving collision/ownership
// untouched rather than sending him running in circles.
export const FART_FRIGHT = Object.freeze({ startleSeconds: 0.1, turnSeconds: 0.24,
  lookSeconds: 0.24, hopHeight: 7 });
const turnProgress = reaction => Math.max(0, Math.min(1,
  (reaction.elapsed - FART_FRIGHT.startleSeconds) / FART_FRIGHT.turnSeconds));

export function startFartFright(player) {
  if (!player || player.fartFright) return false;
  player.fartFright = { elapsed: 0, pending: true, startAngle: 0 };
  player.fartFrightCount = (player.fartFrightCount ?? 0) + 1;
  player.action = null;
  return true;
}

export function cancelFartFright(player) {
  if (!player?.fartFright) return;
  if (!player.fartFright.pending) player.velocity = { x: 0, y: 0 };
  player.fartFright = null;
}

export function updateFartFright(player, dt, { ready = true } = {}) {
  const reaction = player?.fartFright;
  if (!reaction) return false;
  if (!ready) {
    if (!reaction.pending) cancelFartFright(player);
    return Boolean(player.fartFright);
  }
  if (reaction.pending) {
    reaction.pending = false;
    reaction.startAngle = Math.atan2(player.facing.y, player.facing.x);
    player.velocity = { x: 0, y: 0 }; player.wasSprinting = false;
  }
  const duration = FART_FRIGHT.startleSeconds + FART_FRIGHT.turnSeconds + FART_FRIGHT.lookSeconds;
  reaction.elapsed = Math.min(duration, reaction.elapsed + Math.max(0, dt));
  const turn = turnProgress(reaction), eased = turn * turn * (3 - 2 * turn);
  const angle = reaction.startAngle - Math.PI * eased;
  player.facing = { x: Math.cos(angle), y: Math.sin(angle) };
  player.velocity = { x: 0, y: 0 };
  if (reaction.elapsed >= duration) cancelFartFright(player);
  return true;
}

export function fartFrightPose(player) {
  const reaction = player?.fartFright;
  if (!reaction || reaction.pending) return null;
  const turn = turnProgress(reaction);
  return { kind: 'fright', amount: 1, phase: reaction.elapsed < FART_FRIGHT.startleSeconds
    ? 'startle' : turn < 1 ? 'hop' : 'look',
    recoil: reaction.elapsed < FART_FRIGHT.startleSeconds
      ? Math.sin(Math.PI * reaction.elapsed / FART_FRIGHT.startleSeconds) : 0,
    hopHeight: Math.sin(Math.PI * turn) * FART_FRIGHT.hopHeight };
}
