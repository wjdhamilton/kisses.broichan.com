// A short, cancellable reaction to his own unexpected noise. The simulation
// owns elapsed time. The little hop turns in place, leaving collision/ownership
// untouched rather than sending him running in circles.
export const FART_FRIGHT = Object.freeze({ startleSeconds: 0.1, turnSeconds: 0.24,
  lookSeconds: 0.24, hopHeight: 7, headLead: 1.2, curl: 0.5, arc: 4 });
const smooth = value => value * value * (3 - 2 * value);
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

export function updateFartFright(player, dt, { ready = true, onStart } = {}) {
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
    onStart?.();
  }
  const duration = FART_FRIGHT.startleSeconds + FART_FRIGHT.turnSeconds + FART_FRIGHT.lookSeconds;
  reaction.elapsed = Math.min(duration, reaction.elapsed + Math.max(0, dt));
  const turn = turnProgress(reaction), eased = smooth(turn);
  const angle = reaction.startAngle - Math.PI * 2 * eased;
  player.facing = { x: Math.cos(angle), y: Math.sin(angle) };
  player.velocity = { x: 0, y: 0 };
  if (reaction.elapsed >= duration) cancelFartFright(player);
  return true;
}

export function fartFrightPose(player) {
  const reaction = player?.fartFright;
  if (!reaction || reaction.pending) return null;
  const turn = turnProgress(reaction);
  const startle = Math.min(1, reaction.elapsed / FART_FRIGHT.startleSeconds);
  const airborne = turn > 0 && turn < 1 ? Math.sin(Math.PI * turn) : 0;
  const arc = airborne * FART_FRIGHT.arc;
  const landing = Math.max(0, Math.min(1,
    (reaction.elapsed - FART_FRIGHT.startleSeconds - FART_FRIGHT.turnSeconds) / 0.06));
  return { kind: 'fright', amount: 1, phase: reaction.elapsed < FART_FRIGHT.startleSeconds
    ? 'startle' : turn < 1 ? 'hop' : 'look',
    recoil: reaction.elapsed < FART_FRIGHT.startleSeconds
      ? Math.sin(Math.PI * reaction.elapsed / FART_FRIGHT.startleSeconds) : 0,
    // Head leads while the feet are still planted; the curling body catches
    // up in the air. All lift/tuck disappears on the same landing frame.
    headLead: FART_FRIGHT.headLead * smooth(startle) * (1 - smooth(turn)),
    curl: 0.16 * smooth(startle) * (1 - turn) + FART_FRIGHT.curl * airborne,
    airborne, hopHeight: airborne * FART_FRIGHT.hopHeight,
    arcOffset: { x: Math.sin(reaction.startAngle) * arc, y: -Math.cos(reaction.startAngle) * arc },
    landingSquash: Math.sin(Math.PI * landing) * 0.18 };
}
