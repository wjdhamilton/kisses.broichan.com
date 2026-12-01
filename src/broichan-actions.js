// Poses are independent of position/collision. No action moves the dog or an NPC.
export const POSE_SETTLE_TIME = 0.38;
export const BUMTACHE_SETTLE_TIME = 0.24;
export const REVEAL_TIME = BUMTACHE_SETTLE_TIME + 0.02;
export const BUMTACHE_DISPLAY_DURATION = 0.6;
export const BUMTACHE_RETURN_TIME = 0.16;
export const BUMTACHE_DURATION = REVEAL_TIME + BUMTACHE_DISPLAY_DURATION + BUMTACHE_RETURN_TIME;
export const FART_EMIT_TIME = 0.32;
export const FART_DURATION = 0.92;
export const ACTION_DURATIONS = Object.freeze({ sweep: 1.85, bumtache: BUMTACHE_DURATION, sniff: 1.35, fart: FART_DURATION });
const RELEASE_TIME = 0.16;
const smooth = (value) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function canPerformAction(player) {
  return !player.jump && !player.furnitureSurface && !player.crawlSpaceId && !player.forcedReturn && !(player.impactRecovery > 0);
}

export function startAction(kind, player, { held = false } = {}) {
  if (!Object.hasOwn(ACTION_DURATIONS, kind) || !canPerformAction(player)) return null;
  const length = Math.hypot(player.facing.x, player.facing.y) || 1;
  return {
    kind, elapsed: 0, release: null, soundTriggered: false,
    held: kind === "sweep" && held,
    targetFacing: { x: player.facing.x / length, y: player.facing.y / length },
  };
}

export function actionPose(action) {
  if (!action) return { kind: "idle", amount: 0, sweep: 0, glory: 0 };
  const end = ACTION_DURATIONS[action.kind];
  const settleTime = action.kind === "sniff" ? 0.22
    : action.kind === "fart" ? FART_EMIT_TIME
    : action.kind === "bumtache" ? BUMTACHE_SETTLE_TIME
      : POSE_SETTLE_TIME;
  const returnTime = action.kind === "bumtache" ? BUMTACHE_RETURN_TIME : 0.4;
  const endEnvelope = action.kind === "sweep" && (action.held || action.wasHeld)
    ? 1 : smooth((end - action.elapsed) / returnTime);
  const amount = smooth(action.elapsed / settleTime) * endEnvelope;
  const release = action.release === null ? 1 : 1 - smooth(action.release / RELEASE_TIME);
  return {
    kind: action.kind,
    held: Boolean(action.held),
    targetFacing: action.targetFacing,
    amount: amount * release,
    sniff: action.kind === "sniff" ? Math.sin(Math.max(0, action.elapsed - 0.22) * Math.PI * 9) * amount * release : 0,
    sweep: action.kind === "sweep" ? Math.sin(Math.max(0, action.elapsed - 0.25) * Math.PI * 3) * amount * release : 0,
    sweepActive: action.kind === "sweep" && action.release === null && amount >= 0.95,
    glory: action.kind === "bumtache"
      ? smooth((action.elapsed - REVEAL_TIME) / 0.12) * smooth((end - action.elapsed) / BUMTACHE_RETURN_TIME) * release : 0,
  };
}

export function releaseAction(action) {
  return action && action.release === null
    ? { ...action, wasHeld: action.held, held: false, release: 0 } : action;
}

export function advanceAction(action, dt) {
  if (!action) return { action: null, reveal: false };
  const delta = Math.max(0, dt);
  const next = { ...action };
  if (next.release !== null) {
    next.release += delta;
    return { action: next.release >= RELEASE_TIME ? null : next, reveal: false };
  }
  next.elapsed += delta;
  if (next.kind === "sweep" && next.held) return { action: next, reveal: false };
  if (next.elapsed >= ACTION_DURATIONS[next.kind]) return { action: null, reveal: false };
  const reveal = next.kind === "bumtache" && !next.soundTriggered && next.elapsed >= REVEAL_TIME;
  if (reveal) next.soundTriggered = true;
  return { action: next, reveal };
}
