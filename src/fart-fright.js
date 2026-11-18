// A short, cancellable reaction to his own unexpected noise. The simulation
// owns elapsed time; movement always goes through the caller's live collision.
export const FART_FRIGHT = Object.freeze({ startleSeconds: 0.28, chaseSeconds: 1.65,
  turns: 2, radius: 18 });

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

export function updateFartFright(player, dt, { ready = true, canTraverse = () => false,
  move = () => {} } = {}) {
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
  const before = { x: player.x, y: player.y };
  const previous = reaction.elapsed;
  const duration = FART_FRIGHT.startleSeconds + FART_FRIGHT.chaseSeconds;
  reaction.elapsed = Math.min(duration, reaction.elapsed + Math.max(0, dt));
  const from = Math.max(0, previous - FART_FRIGHT.startleSeconds);
  const to = Math.max(0, reaction.elapsed - FART_FRIGHT.startleSeconds);
  const angularSpeed = -Math.PI * 2 * FART_FRIGHT.turns / FART_FRIGHT.chaseSeconds;
  // Small checked arc steps keep corners/characters safe even on a slow frame.
  const steps = Math.max(1, Math.ceil((to - from) * Math.abs(angularSpeed) * FART_FRIGHT.radius / 3));
  for (let index = 0; index < steps; index++) {
    const a = reaction.startAngle + (from + (to - from) * index / steps) * angularSpeed;
    const b = reaction.startAngle + (from + (to - from) * (index + 1) / steps) * angularSpeed;
    const dx = FART_FRIGHT.radius * (Math.sin(a) - Math.sin(b));
    const dy = FART_FRIGHT.radius * (Math.cos(b) - Math.cos(a));
    const next = { x: player.x + dx, y: player.y + dy }, bend = { x: next.x, y: player.y };
    if (canTraverse(player, bend) && canTraverse(bend, next)) move(dx, dy);
    if (to > 0) player.facing = { x: Math.cos(b), y: Math.sin(b) };
  }
  player.velocity = dt > 0 ? { x: (player.x - before.x) / dt, y: (player.y - before.y) / dt } : { x: 0, y: 0 };
  if (reaction.elapsed >= duration) cancelFartFright(player);
  return true;
}

export function fartFrightPose(player) {
  const reaction = player?.fartFright;
  if (!reaction || reaction.pending) return null;
  if (reaction.elapsed < FART_FRIGHT.startleSeconds) return { kind: 'fright', amount: 1,
    recoil: Math.sin(Math.PI * reaction.elapsed / FART_FRIGHT.startleSeconds) };
  return { kind: 'tail-chase', amount: 1, elapsed: reaction.elapsed - FART_FRIGHT.startleSeconds,
    wag: Math.sin(reaction.elapsed * 22) * 6 };
}
