import { CANINE_MOTION } from "./canine-motion-data.js?v=2-torso";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const approach = (a, b, dt) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), dt / 0.16);

export function locomotionState(player, pose = {}, speed = Math.hypot(player.velocity?.x ?? 0, player.velocity?.y ?? 0)) {
  if (player.jump) return 'jump';
  if (player.crawlSpaceId) return "crouch";
  if (player.impactRecovery > 0) return "sit";
  if (pose.kind === 'anticipate' || pose.kind === 'fright') return 'stand';
  if (pose.kind === 'tail-chase') return 'walk';
  if (pose.kind === "bumtache" || pose.kind === "fart" || (pose.kind === "sweep" && !(pose.held && speed > 0.5))) return "stand";
  if (player.stepPhase != null || speed > 0.5) return player.sprinting || player.forcedReturn || speed > 241 ? "run" : "walk";
  if (pose.kind === "sniff") return "stand";
  return "sit";
}

export function advanceLocomotion(previous, player, pose, dt, distance) {
  const speed = dt > 0 ? distance / dt : 0;
  const state = locomotionState(player, pose, speed);
  const old = previous ?? { phase:0, sit:1, crouch:0, run:0 };
  const runTarget = (state === "run" || state === "walk")
    ? player.sprinting || player.forcedReturn ? 1 : clamp((speed - 215) / (355 - 215)) : 0;
  const strideLength = state === "crouch" ? 30 : mix(72,96,runTarget);
  return {
    state,
    phase: (old.phase + distance / strideLength) % 1,
    sit: approach(old.sit, state === "sit" ? 1 : 0, dt),
    crouch: approach(old.crouch, state === "crouch" ? 1 : 0, dt),
    run: approach(old.run, runTarget, dt),
    moving: distance > 0.00001,
  };
}

function sample(clip, key, phase) {
  const frames = CANINE_MOTION[clip].frames;
  const position = ((phase % 1 + 1) % 1) * frames.length;
  const index = Math.floor(position);
  const a = frames[index][key];
  const b = frames[(index + 1) % frames.length][key];
  return a.map((point, j) => point.map((value, axis) => mix(value, b[j][axis], position - index)));
}

export function locomotionPose(player, pose = {}, time = 0) {
  if (player.jump) {
    const progress = player.jump.elapsed / player.jump.duration;
    return { state: 'jump', sit: 0, crouch: 0, run: 1, phase: 0.35,
      moving: false, action: false, airborne: Math.sin(Math.PI * progress) };
  }
  const speed = Math.hypot(player.velocity?.x ?? 0, player.velocity?.y ?? 0);
  const state = locomotionState(player, pose);
  const moving = speed > 0.5 || player.stepPhase != null;
  const saved = player.locomotion;
  const action = pose.kind === 'anticipate' || pose.kind === 'fright' || pose.kind === "bumtache" || pose.kind === "fart" || (pose.kind === "sweep" && !pose.held) || (pose.kind === "sniff" && !moving);
  return {
    state: saved?.state ?? state,
    sit: action || pose.kind === "sniff" ? 0 : saved?.sit ?? Number(state === "sit"),
    crouch: saved?.crouch ?? Number(state === "crouch"),
    run: saved?.run ?? Number(state === "run"),
    // An individual tap completes one deliberate leg movement after release.
    phase: player.stepPhase != null ? player.stepPhase * 0.5 + (player.stepSide > 0 ? 0.5 : 0)
      : saved?.phase ?? (moving ? time * (state === "run" ? 3.7 : state === "crouch" ? 1 : 3) % 1 : 0),
    moving: action ? false : saved?.moving ?? moving,
    action,
  };
}

// Adapt the source hip/elbow/hock/paw chains to a readable overhead drawing.
// +forward is local x. Overhead photos show paws tracking beneath the flank;
// do not turn the source leg's vertical length into a large sideways spread.
export function legChain(motion, front, side) {
  const key = `${front ? "front" : "rear"}${side < 0 ? "L" : "R"}`;
  const walk = sample("walk", key, motion.phase);
  const run = sample("gallop", key, motion.phase);
  const neutral = front ? [[0,0],[-1,side*2],[0,side*4]]
    : [[0,0],[2,side*1],[-2,side*3],[0,side*4]];
  const seated = front ? [[0,0],[3,side*1.5],[6,side*2]]
    : [[0,0],[-3,side*3],[0,side*5],[3,side*5]];
  return walk.map((point, i) => {
    const raw = point.map((v, axis) => mix(v, run[i][axis], motion.run));
    const stride = mix(1, 0.45, motion.crouch);
    const active = motion.sit < 1 && !motion.action;
    let x = active ? raw[0] * 9 * stride : neutral[i][0];
    let y = active ? raw[1] * 4 + side * clamp(-raw[2], 0, 1.7) * 0.65 : neutral[i][1];
    // A low belly requires abducted, bent limbs; only upright gaits tuck in.
    y += side * motion.crouch * i / (walk.length - 1) * 4;
    x = mix(x, seated[i][0], motion.sit);
    y = mix(y, seated[i][1], motion.sit);
    const tuck = (motion.airborne ?? 0) * i / (walk.length - 1);
    x = mix(x, front ? -4 : 5, tuck);
    y = mix(y, side * 3, tuck);
    return { x, y };
  });
}

export function torsoMotion(motion) {
  if (motion.action || !motion.moving || motion.sit >= 1) return {sway:0, bob:0, yaw:0};
  const position = ((motion.phase % 1 + 1) % 1) * CANINE_MOTION.walk.torso.length;
  const index = Math.floor(position);
  const values = ["walk", "gallop"].map((name) => {
    const frames = CANINE_MOTION[name].torso;
    return frames[index].map((v, axis) => mix(v, frames[(index+1)%frames.length][axis], position-index));
  });
  const [sway, height, yaw] = values[0].map((v,i)=>mix(v,values[1][i],motion.run));
  const weight = 1 - motion.sit;
  return {
    sway: sway * 30 * weight * mix(1,0.65,motion.crouch),
    bob: height * 18 * weight * mix(1,0.15,motion.crouch),
    yaw: yaw * 1.8 * weight * mix(1,0.6,motion.crouch),
  };
}
