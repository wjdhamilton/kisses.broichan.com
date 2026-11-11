// Provisional presentation rhythm, driven by the existing attack timer rather
// than wall time. Bark sound, opening jaws and the following snap share it.
export const HOOVER_ATTACK = Object.freeze({ barkInterval: 0.6, barkDuration: 0.18 });

export function hooverAttackPose(family, player, target) {
  if (!family || !(family.attackRemaining > 0) || !player || !target) return null;
  const duration = family.attackDuration > 0 ? family.attackDuration : family.config.hooverAttackSeconds ?? 2.4;
  const elapsed = Math.max(0, duration - family.attackRemaining);
  const barkIndex = Math.min(Math.ceil(duration / HOOVER_ATTACK.barkInterval) - 1,
    Math.floor((elapsed + 1e-8) / HOOVER_ATTACK.barkInterval));
  const phase = Math.max(0, elapsed - barkIndex * HOOVER_ATTACK.barkInterval);
  const length = Math.hypot(target.x - player.x, target.y - player.y);
  return {
    kind: 'hoover-attack', amount: 1, elapsed, barkIndex,
    targetFacing: length > 1e-6 ? { x: (target.x - player.x) / length, y: (target.y - player.y) / length }
      : { ...player.facing },
    mouthOpen: phase < HOOVER_ATTACK.barkDuration ? Math.sin(Math.PI * phase / HOOVER_ATTACK.barkDuration) : 0,
    headReach: Math.max(0, 1 - Math.abs(phase - 0.22) / 0.16),
  };
}
