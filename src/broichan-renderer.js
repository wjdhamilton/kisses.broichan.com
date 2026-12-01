import { locomotionPose, legChain, torsoMotion } from "./broichan-locomotion.js?v=12-startled-hop";
import { TAIL_SEGMENT_WEIGHTS } from "./canine-tail-data.js?v=1";
import { headTurnFrom } from './head-turn.js?v=1';

// Canvas character rig. Coordinates are visual only: the player's collision
// circle and movement facing remain owned by the game. `time` is in seconds.
const TAU = Math.PI * 2;
const TAIL_SWEEP_REACH = 24;
// Long muzzle within a broad Labrador skull, without an oversized head
// relative to the ribcage in the overhead reference photos.
const HEAD_LENGTH_SCALE = 0.88;
const HEAD_WIDTH_SCALE = 0.9;
const BODY_WIDTH_SCALE = 0.86;
const FUR = {
  outline: "#66412b",
  shadow: "#95572d",
  red: "#b77537",
  warm: "#c98b46",
  light: "#dca85e",
  ear: "#a96b34",
  muzzle: "#c79860",
  nose: "#765448",
};

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const angleDifference = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const mixAngle = (from, to, amount) => from + angleDifference(from, to) * amount;

function ellipse(ctx, x, y, rx, ry, fill, stroke = FUR.outline, width = 1.25, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

// Bend a fixed-length spine into an arc. x remains distance along the spine,
// not a stretched U outline; transverse offsets follow its rotating normal.
export function bendBodyPoint(x, y, presentation) {
  const curvature = clamp(presentation) * 2.2 / 26;
  if (curvature < 0.000001) return { x, y };
  const angle = x * curvature;
  return {
    x: Math.sin(angle) / curvature + y * Math.sin(angle),
    y: (Math.cos(angle) - 1) / curvature + y * Math.cos(angle),
  };
}

function coatPointOnSpine(x, y, bend, presentation) {
  const shoulder = ((x + 13) / 25) ** 2;
  return bendBodyPoint(x - bend * 6 * shoulder, y - bend * 8 * shoulder, presentation);
}

// Sample the skin itself before bending. Warping Bézier control points instead
// distorts their tangents and can put a cusp in an otherwise smooth body.
export function bodyOutline(presentation, bend = 0) {
  return Array.from({ length: 256 }, (_, index) => {
    const angle = index * TAU / 256;
    const x = -0.5 + 12.5 * Math.cos(angle);
    // Narrow, lean shoulders taper into the neck; retain the tucked waist
    // and rounded haunches without changing spine length or joint anchors.
    const shoulderTaper = Math.exp(-(((x - 4) / 6) ** 2));
    const waist = Math.exp(-(((x + 5) / 3.5) ** 2));
    const y = BODY_WIDTH_SCALE * (7.9 - 1.1 * shoulderTaper - 1.25 * waist) * Math.sin(angle);
    return coatPointOnSpine(x, y, bend, presentation);
  });
}

function rig(player, pose = {}, time = 0) {
  const crawling = Boolean(player.crawlSpaceId);
  const lyingFlat = pose.kind === 'lie-flat';
  const motion = locomotionPose(player, pose, time);
  if (lyingFlat) Object.assign(motion, { sit: 0, crouch: 1, run: 0, moving: false, action: true });
  const attacking = pose.kind === 'hoover-attack';
  const anticipating = pose.kind === 'anticipate';
  const startled = pose.kind === 'fright';
  if (startled) Object.assign(motion, { state: 'stand', sit: 0,
    crouch: 0.12 + (pose.recoil ?? 0) * 0.23 + (pose.landingSquash ?? 0),
    airborne: pose.airborne ?? 0, moving: false, action: true });
  if (anticipating) Object.assign(motion, { state: 'stand', sit: 0, crouch: 0, moving: false, action: true });
  if (attacking) Object.assign(motion, { state: 'stand', sit: 0, crouch: 0.2, moving: false, action: true });
  const sitting = motion.sit > 0.99;
  const sitAmount = motion.sit;
  const scale = (player.radius || 12) / 12;
  const visualFacing = attacking || lyingFlat ? pose.targetFacing : player.facing;
  const movementFacing = Math.atan2(visualFacing?.y ?? 0, visualFacing?.x ?? 1);
  const speed = Math.hypot(player.velocity?.x ?? 0, player.velocity?.y ?? 0);
  const amount = crawling || player.impactRecovery > 0 ? 0 : clamp(pose.amount ?? 0);
  const presentingRear = pose.kind === "bumtache" || pose.kind === "fart";
  const presentation = startled ? pose.curl ?? 0 : presentingRear ? amount : 0;
  const targetFacing = pose.targetFacing ?? player.facing ?? { x: 1, y: 0 };
  const targetAngle = Math.atan2(targetFacing.y, targetFacing.x);
  // B and F present the rear broadside towards the heading at key-down. T
  // instead turns the whole dog so his sweeping tail reaches that heading.
  // All three unwind towards the movement facing as their action ends.
  const facing = mixAngle(movementFacing,
    targetAngle + (pose.kind === "sweep" ? Math.PI : Math.PI / 2),
    presentingRear || pose.kind === "sweep" ? amount : 0);
  // Mirror ordinary left-facing poses instead of turning the top of the
  // drawing upside down. The directional actions keep their target-relative geometry.
  const handedness = !["bumtache", "fart", "sweep", "fright"].includes(pose.kind) && Math.cos(facing) < -0.000001 ? -1 : 1;
  const torso = startled ? { sway: 0, bob: (pose.hopHeight ?? 0) + (pose.recoil ?? 0) * 2, yaw: 0 }
    : anticipating ? { sway: Math.sin(time*18)*0.75, bob: (1+Math.sin(time*12))*0.4,
    yaw: Math.sin(time*18)*0.025 } : torsoMotion(motion);
  // Height projects vertically on screen; sway remains across the dog's back.
  const bodyOffset = {x:-Math.sin(facing)*torso.bob, y:torso.sway-handedness*Math.cos(facing)*torso.bob};
  if (startled && pose.arcOffset) {
    // Project the short curved hop into the same local space as torso lift.
    bodyOffset.x += Math.cos(facing) * pose.arcOffset.x + Math.sin(facing) * pose.arcOffset.y;
    bodyOffset.y += handedness * (-Math.sin(facing) * pose.arcOffset.x + Math.cos(facing) * pose.arcOffset.y);
  }
  const bend = pose.kind === "sweep" ? amount * 0.65 : 0;
  const glance = pose.kind === "sweep" ? amount : 0;
  const sniff = pose.kind === "sniff" ? amount : 0;
  const noseDip = sniff * 3 + (pose.sniff ?? 0) * 0.45 + (pose.kind === 'paw' ? amount * 1.5 : 0)
    + (lyingFlat ? 2 : 0);
  const head = {
    ...bendBodyPoint(11 - bend * 11 + motion.crouch * 2, -bend * 10, presentation),
    angle: presentation > 0
      ? angleDifference(facing, mixAngle(movementFacing, targetAngle, presentation))
      : -glance * 2.15 + (pose.sniff ?? 0) * 0.12,
    scale: 1 - sniff * 0.12,
  };
  if (startled) {
    head.angle = -(pose.headLead ?? 0) - 11 * presentation * 2.2 / 26;
    head.scale *= 1.06;
  }
  if (pose.kind === 'idle' && player.catGlance?.strength > 0) {
    const catAngle = Math.atan2(player.catGlance.y - player.y, player.catGlance.x - player.x);
    const waryTurn = headTurnFrom(facing, catAngle) * handedness;
    head.angle = mix(head.angle, waryTurn, player.catGlance.strength);
  }
  // The neck reaches forward and down; short snuffles are head movements,
  // not translations of the whole dog. Lower height projects screen-down.
  head.x += sniff * 2 + Math.sin(facing) * noseDip + (attacking ? pose.headReach * 3 : 0);
  const pant = anticipating ? (1 + Math.sin(time * 18)) / 2 : 0;
  head.mouthOpen = attacking ? pose.mouthOpen : anticipating ? 0.24 + pant * 0.32 : 0;
  head.tongue = anticipating ? 3.3 + pant * 0.8 : 0;
  if (anticipating) { head.x += 2; head.angle += Math.sin(time*9)*0.035; }
  // During a rear presentation the spine itself is curved. Measure the neck
  // turn from the direction of the coat at the shoulders, in the rig's space.
  let shoulders = 0;
  if (bend || presentation) {
    const back = coatPointOnSpine(10, 0, bend, presentation);
    const front = coatPointOnSpine(11, 0, bend, presentation);
    shoulders = Math.atan2(front.y - back.y, front.x - back.x);
  }
  head.angle = shoulders + headTurnFrom(shoulders, head.angle);
  head.y += handedness * Math.cos(facing) * noseDip;
  const rear = mix(-7, 0, sitAmount);
  const bum = {
    ...bendBodyPoint(rear - 5, 0.8 - presentation * 2, presentation),
    angle: Math.PI + presentation * Math.PI / 2,
  };
  return {
    freePaws: startled && motion.airborne > 0,
    crawling, lyingFlat, sitting, sitAmount, motion, torso, bodyOffset, scale, facing, handedness, speed, amount, bend, head, bum, presentation,
    stride: sitting ? 0 : clamp(speed / 215),
    stepDrive: !sitting && player.stepPhase != null
      ? Math.sin(Math.PI * player.stepPhase) * (player.stepSide ?? 1) : null,
    gait: time * (crawling ? 8 : 15),
    breadth: mix(1, 0.82, motion.crouch),
    rear,
  };
}

function worldPoint(player, r, point) {
  const shifted = torsoPoint(r, point);
  return {
    x: player.x + (Math.cos(r.facing) * shifted.x - Math.sin(r.facing) * shifted.y * r.handedness) * r.scale,
    y: player.y + (Math.sin(r.facing) * shifted.x + Math.cos(r.facing) * shifted.y * r.handedness) * r.scale,
  };
}

function torsoPoint(r, point) {
  return {x:Math.cos(r.torso.yaw)*point.x-Math.sin(r.torso.yaw)*point.y+r.bodyOffset.x,
    y:Math.sin(r.torso.yaw)*point.x+Math.cos(r.torso.yaw)*point.y+r.bodyOffset.y};
}

function supportedLeg(r, hip, chain) {
  // The shoulder/hip follows the torso; the planted paw stays on the ground.
  // Intermediate joints absorb the sway and rise, rather than floating the leg.
  return chain.map((point,index)=>{
    const base={x:hip.x+point.x,y:hip.y+point.y};
    const moved=torsoPoint(r,base);
    // A hopping dog has no planted paws: the complete tucked limb follows
    // the torso's rise and arc, then all four supports return on landing.
    const support=r.freePaws ? 1 : 1-index/(chain.length-1);
    return {x:point.x+(moved.x-base.x)*support,y:point.y+(moved.y-base.y)*support};
  });
}

function anchorsForRig(player, r) {
  const noseAngle = r.facing + r.handedness * (r.torso.yaw + r.head.angle);
  const bumAngle = r.facing + r.handedness * (r.torso.yaw + r.bum.angle);
  return {
    mouth: worldPoint(player, r, {
      x: r.head.x + Math.cos(r.head.angle) * 13 * r.head.scale * HEAD_LENGTH_SCALE,
      y: r.head.y + Math.sin(r.head.angle) * 13 * r.head.scale * HEAD_LENGTH_SCALE,
    }),
    bum: worldPoint(player, r, r.bum),
    noseDirection: { x: Math.cos(noseAngle), y: Math.sin(noseAngle) },
    bumDirection: { x: Math.cos(bumAngle), y: Math.sin(bumAngle) },
    bodyDirection: { x: Math.cos(r.facing+r.handedness*r.torso.yaw), y: Math.sin(r.facing+r.handedness*r.torso.yaw) },
  };
}

/** Shared visual geometry for attachment, recruitment aiming and light. */
export function broichanAnchors(player, pose = {}, time = 0) {
  return anchorsForRig(player, rig(player, pose, time));
}

// Concealment tests the drawn haunches, body, muzzle and tail, rather than
// granting invisibility as soon as the small movement circle enters a bed.
export function broichanCrawlSightPoints(player, pose = {}, time = 0) {
  const r = rig(player, pose, time);
  const anchors = anchorsForRig(player, r);
  const tail = tailShape(r, pose);
  return [player, ...bodyOutline(0).filter((_, index) => index % 16 === 0).map(point => worldPoint(player, r, point)),
    anchors.bum, anchors.mouth, worldPoint(player, r, tail.root), worldPoint(player, r, tail.tip)];
}

/** The visible tail and the full area it can sweep around its root. */
export function sweepTailGeometry(player, pose = {}, time = 0) {
  const r = rig(player, pose, time);
  const shape = tailShape(r, pose);
  // Sample the centre of the curved silhouette drawn by drawTail().
  const localStart = { x: shape.root.x + 2, y: shape.root.y };
  const localControl1 = { x: shape.centre.x - 0.5, y: shape.centre.y - 0.15 };
  const localControl2 = { ...shape.tip };
  const arc = Array.from({ length: 9 }, (_, index) => {
    const t = index / 8;
    const u = 1 - t;
    return worldPoint(player, r, {
      x: u ** 3 * localStart.x + 3 * u ** 2 * t * localControl1.x
        + 3 * u * t ** 2 * localControl2.x + t ** 3 * shape.tip.x,
      y: u ** 3 * localStart.y + 3 * u ** 2 * t * localControl1.y
        + 3 * u * t ** 2 * localControl2.y + t ** 3 * shape.tip.y,
    });
  });
  const root = worldPoint(player, r, shape.root);
  const tip = arc.at(-1);
  const length = Math.hypot(tip.x - root.x, tip.y - root.y) || 1;
  const heading = r.facing + r.handedness * r.torso.yaw;
  return {
    root,
    tip,
    arc,
    direction: { x: (tip.x - root.x) / length, y: (tip.y - root.y) / length },
    rear: { x: -Math.cos(heading), y: -Math.sin(heading) },
    reach: TAIL_SWEEP_REACH * r.scale,
    active: pose.sweepActive && shape.sweeping >= 0.95,
  };
}

// Five fixed-length links follow the reference rig's Tail1–Tail6 proportions.
// Joint angles are authored for a raised Labrador tail, not copied from the
// husky's curled rest pose. Bend and lift are distributed along the chain.
export function raisedTailGeometry(player, pose = {}, time = 0) {
  const r = rig(player, pose, time);
  const { bum, bumDirection } = anchorsForRig(player, r);
  const flatRoot = worldPoint(player, r, bendBodyPoint(r.rear - 4, 0, r.presentation));
  const points = [{
    x: mix(flatRoot.x, bum.x - bumDirection.x * 2 * r.scale, r.presentation),
    y: mix(flatRoot.y, bum.y - bumDirection.y * 2 * r.scale, r.presentation),
    z: r.presentation * r.scale,
  }];
  const awayAngle = Math.atan2(-bumDirection.y, -bumDirection.x);
  const pitch = [25, 35, 50, 70, 90];
  const curve = [0, 55, 65, 30, 0];
  for (let i = 0; i < TAIL_SEGMENT_WEIGHTS.length; i++) {
    const length = TAIL_SEGMENT_WEIGHTS[i] * 18 * r.scale;
    const wag = Math.sin(time * (r.speed > 20 ? 7 : 3)) * 0.12 * i / 4;
    const angle = mixAngle(r.facing + r.handedness * (r.torso.yaw + Math.PI + wag), awayAngle, r.presentation)
      + curve[i] * Math.PI / 180 * r.presentation;
    const elevation = pitch[i] * Math.PI / 180 * r.presentation;
    const previous = points.at(-1);
    points.push({
      x: previous.x + Math.cos(angle) * Math.cos(elevation) * length,
      y: previous.y + Math.sin(angle) * Math.cos(elevation) * length,
      z: previous.z + Math.sin(elevation) * length,
    });
  }
  return points;
}

export function projectedRaisedTail(player, pose = {}, time = 0) {
  const { bumDirection } = broichanAnchors(player, pose, time);
  // Show height folded back over the rump, retaining the side curve. This
  // keeps the silhouette behind the tache even for a northern audience.
  return raisedTailGeometry(player, pose, time).map(({ x, y, z }) => ({
    x: x - bumDirection.x * z * 0.8,
    y: y - bumDirection.y * z * 0.8,
  }));
}

export function raisedTailOutlineCurve(player, pose = {}, time = 0) {
  const joints = projectedRaisedTail(player, pose, time);
  const points = [];
  for (let i = 0; i < joints.length - 1; i++) {
    const a = joints[i], b = joints[i + 1];
    const before = joints[Math.max(0, i - 1)], after = joints[Math.min(joints.length - 1, i + 2)];
    for (let j = 0; j < 8; j++) {
      const t = j / 8, t2 = t*t, t3 = t2*t;
      const point = {};
      for (const axis of ["x", "y"]) {
        const tangentA = i === 0 ? b[axis]-a[axis] : (b[axis]-before[axis])/2;
        const tangentB = i === joints.length-2 ? b[axis]-a[axis] : (after[axis]-a[axis])/2;
        point[axis] = (2*t3-3*t2+1)*a[axis] + (t3-2*t2+t)*tangentA
          + (-2*t3+3*t2)*b[axis] + (t3-t2)*tangentB;
      }
      points.push(point);
    }
  }
  return [...points, joints.at(-1)];
}

function drawRaisedTail(ctx, player, pose, time) {
  const points = raisedTailOutlineCurve(player, pose, time);
  const scale = (player.radius || 12) / 12;
  const edges = [[], []];
  for (let index = 0; index < points.length; index++) {
    const t = index / (points.length - 1);
    const point = points[index];
    const before = points[Math.max(0,index-1)], after = points[Math.min(points.length-1,index+1)];
    const tangent = {x:after.x-before.x,y:after.y-before.y};
    const length = Math.hypot(tangent.x, tangent.y) || 1;
    const width = mix(3.3, 0.65, t) * scale;
    for (const [side, sign] of [[0, -1], [1, 1]]) {
      edges[side].push({ x: point.x - sign * tangent.y / length * width,
        y: point.y + sign * tangent.x / length * width });
    }
  }
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  const outline = [...edges[0], ...edges[1].reverse()];
  ctx.moveTo(outline[0].x, outline[0].y);
  for (const point of outline.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fillStyle = FUR.warm;
  ctx.fill();
  ctx.lineWidth = 0.85 * scale;
  ctx.strokeStyle = FUR.outline;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.lineWidth = 0.55 * scale;
  ctx.strokeStyle = FUR.light;
  ctx.stroke();
  ctx.restore();
}

function drawLeg(ctx, hipX, hipY, chain, side) {
  const joints = chain.map((point) => ({x:hipX + point.x, y:hipY + point.y}));
  const paw = joints.at(-1);
  ctx.beginPath();
  ctx.moveTo(joints[0].x, joints[0].y);
  for (const joint of joints.slice(1)) ctx.lineTo(joint.x, joint.y);
  ctx.lineWidth = 4.7;
  ctx.strokeStyle = FUR.outline;
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = side < 0 ? FUR.shadow : FUR.warm;
  ctx.stroke();
  ellipse(ctx, paw.x + 0.9, paw.y, 3.2, 2.05, FUR.light, FUR.outline, 0.65);
  ctx.strokeStyle = FUR.shadow;
  ctx.lineWidth = 0.65;
  for (const offset of [-0.8, 0.8]) {
    ctx.beginPath();
    ctx.moveTo(paw.x + 2, paw.y + offset);
    ctx.lineTo(paw.x + 2.8, paw.y + offset);
    ctx.stroke();
  }
}

function tailShape(r, pose) {
  const lift = pose.kind === "bumtache" || pose.kind === "fart" ? r.amount : clamp(pose.tailLift ?? 0);
  const sweeping = pose.kind === "sweep" ? r.amount : 0;
  const sweep = clamp(pose.sweep ?? 0, -1, 1);
  const wag = pose.wag ?? (r.motion.moving ? Math.sin(r.motion.phase * TAU) * mix(3, 1, r.motion.run) : 0);
  const root = bendBodyPoint(r.rear - 4, 0, pose.kind === 'fright' ? r.presentation : lift);
  const rootX = root.x;
  const rootY = root.y;
  // A long, tapering otter tail, kept rounded rather than fox-like and bushy.
  let tipX = rootX - mix(14, 9, r.sitAmount) + sweeping * Math.abs(sweep) * 7;
  let tipY = rootY + wag * (1 - lift) * (1 - sweeping) - lift * 12 + sweep * sweeping * 19 + r.sitAmount * 7;
  let centreX = rootX - 7 - lift * 3;
  let centreY = mix(tipY * 0.55, rootY + 4, lift);
  if (pose.kind === 'fright') {
    const angle = -(r.rear - 4) * r.presentation * 2.2 / 26;
    tipX = rootX - Math.cos(angle) * 14; tipY = rootY - Math.sin(angle) * 14;
    centreX = rootX - Math.cos(angle) * 7; centreY = rootY - Math.sin(angle) * 7;
  }
  return { lift, sweeping, root, tip: { x: tipX, y: tipY }, centre: { x: centreX, y: centreY } };
}

function drawTail(ctx, r, pose, time) {
  const { lift, sweeping, root, tip, centre } = tailShape(r, pose);
  const rootX = root.x, rootY = root.y;
  const tipX = tip.x, tipY = tip.y;
  const centreX = centre.x, centreY = centre.y;
  ctx.beginPath();
  ctx.moveTo(rootX + 2, rootY - 3.5);
  ctx.bezierCurveTo(centreX, centreY - 3.8, tipX - 1, tipY - 1.5, tipX, tipY);
  ctx.bezierCurveTo(tipX + 1, tipY + 1.5, centreX - 1, centreY + 3.5, rootX + 2, rootY + 3.5);
  ctx.closePath();
  ctx.fillStyle = lift > 0.4 ? FUR.warm : FUR.red;
  ctx.fill();
  ctx.strokeStyle = FUR.outline;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rootX - 1, rootY - 1.5);
  ctx.quadraticCurveTo(centreX, centreY - 2, tipX + 1, tipY);
  ctx.strokeStyle = FUR.light;
  ctx.lineWidth = 0.65;
  ctx.stroke();

  if (pose.sweepActive && sweeping >= 0.95) {
    ctx.save();
    ctx.strokeStyle = `rgba(247, 222, 165, ${sweeping * 0.65})`;
    ctx.lineWidth = 1.4;
    for (const distance of [TAIL_SWEEP_REACH - 4, TAIL_SWEEP_REACH]) {
      ctx.beginPath();
      ctx.arc(rootX, rootY, distance, Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawMoustache(ctx, r) {
  const amount = r.presentation;
  if (amount < 0.15) return;
  ctx.save();
  ctx.globalAlpha *= clamp((amount - 0.15) / 0.6);
  ctx.translate(r.bum.x, r.bum.y);
  ctx.rotate(r.bum.angle + Math.PI / 2);
  // A deliberate handlebar silhouette: the joke must read at gameplay zoom.
  ellipse(ctx, 0, 0.4, 7.5, 5.7, "#e9b573", FUR.outline, 0.8);
  ctx.fillStyle = "#542616";
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(2.5, -3.5, 4.5, 2, 7, -1.5);
    ctx.bezierCurveTo(8.1, -4.5, 5.7, -5, 5.6, -2.8);
    ctx.bezierCurveTo(4, -4.5, 9.2, -5.8, 8.8, -1.2);
    ctx.bezierCurveTo(8.7, 3.8, 3, 5, 0, 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawHead(ctx, r) {
  const { head } = r;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(head.angle);
  ctx.scale(head.scale * HEAD_LENGTH_SCALE, head.scale * HEAD_WIDTH_SCALE * mix(1, 0.88, r.motion.crouch));
  // The collar sits behind the skull, following the head through sniffing
  // and the over-shoulder turn. Dark braid and pale crossings match photos.
  ctx.beginPath();
  ctx.moveTo(-5, -6.3);
  ctx.quadraticCurveTo(-9, 0, -5, 6.3);
  ctx.strokeStyle = "#343b39";
  ctx.lineWidth = 2.25;
  ctx.stroke();
  ctx.lineWidth = 0.65;
  ctx.strokeStyle = "#adb2a0";
  for (let i = 0; i < 7; i++) {
    const y = -5.5 + i * 1.8;
    const x = -7 + y*y * 0.047;
    ctx.beginPath(); ctx.moveTo(x-0.55,y-0.45); ctx.lineTo(x+0.55,y+0.45); ctx.stroke();
  }
  // Adult proportions: restrained crown and cheeks, with a longer muzzle
  // bridge. Keep a broad Labrador nose rather than a pointed snout.
  ctx.beginPath();
  ctx.moveTo(-6.6, 0);
  ctx.bezierCurveTo(-6.7,-4.5,-3.4,-5.9,0,-5.65);
  ctx.bezierCurveTo(3.2,-5.5,4.6,-3.55,7.5,-3.3);
  ctx.bezierCurveTo(10,-3.2,12.5,-3.2,12.6,0);
  ctx.bezierCurveTo(12.5,3.2,10,3.2,7.5,3.3);
  ctx.bezierCurveTo(4.6,3.55,3.2,5.5,0,5.65);
  ctx.bezierCurveTo(-3.4,5.9,-6.7,4.5,-6.6,0);
  ctx.closePath(); ctx.fillStyle="#b77b3e"; ctx.fill();
  ctx.strokeStyle=FUR.outline; ctx.lineWidth=0.85; ctx.stroke();

  // The photographs show three distinct forms: rounded skull, broad brow
  // and an inset muzzle bridge. Model those surfaces with unoutlined colour
  // planes rather than a single pale cone from the forehead to the nose.
  ctx.beginPath(); ctx.moveTo(-5.95,0);
  ctx.bezierCurveTo(-5.95,-3.65,-3.4,-5.1,-0.8,-4.85);
  ctx.bezierCurveTo(1.1,-4.7,2.1,-3.4,2.85,-2.25);
  ctx.quadraticCurveTo(3.45,-1.35,3.8,0);
  ctx.quadraticCurveTo(3.45,1.35,2.85,2.25);
  ctx.bezierCurveTo(2.1,3.4,1.1,4.7,-0.8,4.85);
  ctx.bezierCurveTo(-3.4,5.1,-5.95,3.65,-5.95,0);
  ctx.closePath(); ctx.fillStyle="#c88c46"; ctx.fill();

  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    // The forehead rises above each eye, then drops into the cheek. Leave
    // a copper channel between the brows instead of drawing a dark mask.
    ctx.beginPath(); ctx.moveTo(-4.6,0.35);
    ctx.bezierCurveTo(-4.5,2.9,-2.5,4.35,-0.35,4.15);
    ctx.bezierCurveTo(1.05,4.05,1.65,3.25,2.35,2.2);
    ctx.quadraticCurveTo(1.45,1.5,0.3,0.9);
    ctx.quadraticCurveTo(-2.4,0.05,-4.6,0.35);
    ctx.closePath(); ctx.fillStyle="#d29a52"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(1.1,2.4);
    ctx.bezierCurveTo(2.2,2.15,3.65,2.75,4.75,3.25);
    ctx.quadraticCurveTo(5.35,2.55,6.15,2.35);
    ctx.bezierCurveTo(4.25,2.1,3.3,1.45,2.55,1.35);
    ctx.quadraticCurveTo(2,1.85,1.1,2.4);
    ctx.closePath(); ctx.fillStyle="#a76d38"; ctx.fill();
    ctx.restore();
  }
  // A short fur groove describes the crown without continuing as a stripe
  // over the muzzle. It terminates at the brow's change of plane (the stop).
  ctx.beginPath(); ctx.moveTo(-4.5,0);
  ctx.bezierCurveTo(-3.4,-0.15,-1.5,0.1,0.55,0);
  ctx.strokeStyle="#b47a3e"; ctx.lineWidth=0.35; ctx.stroke();

  // Muzzle sides and jowls carry the lighter fur; the raised bridge stays
  // copper like the frontal photo. The broad nose and outline are retained.
  ctx.beginPath(); ctx.moveTo(3.75,-1.7);
  ctx.bezierCurveTo(5.45,-2.2,6.75,-3.05,9.35,-2.95);
  ctx.quadraticCurveTo(12.4,-2.5,12.6,0);
  ctx.quadraticCurveTo(12.4,2.5,9.35,2.95);
  ctx.bezierCurveTo(6.75,3.05,5.45,2.2,3.75,1.7);
  ctx.quadraticCurveTo(4.1,0,3.75,-1.7);
  ctx.closePath(); ctx.fillStyle="#ba8a53"; ctx.fill();
  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    ctx.beginPath(); ctx.moveTo(5.6,2.15);
    ctx.bezierCurveTo(6.95,2.7,8.25,3.05,9.7,2.75);
    ctx.quadraticCurveTo(10.55,2.1,10.2,1.45);
    ctx.bezierCurveTo(8.35,1.25,6.95,1.7,5.6,2.15);
    ctx.closePath(); ctx.fillStyle="#d0a46c"; ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ctx.moveTo(3.25,0);
  ctx.quadraticCurveTo(3.9,-0.6,4.25,-1.2);
  ctx.bezierCurveTo(5.8,-1.35,7.6,-1.7,9.45,-1.85);
  ctx.quadraticCurveTo(10.25,0,9.45,1.85);
  ctx.bezierCurveTo(7.6,1.7,5.8,1.35,4.25,1.2);
  ctx.quadraticCurveTo(3.9,0.6,3.25,0);
  ctx.closePath(); ctx.fillStyle="#bd8040"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(4.15,0);
  ctx.bezierCurveTo(5.45,-0.2,7.25,-0.25,8.8,-0.4);
  ctx.strokeStyle="#cc9450"; ctx.lineWidth=0.65; ctx.stroke();

  // Soft folded ears lie against the back of his cheeks. They are broad at
  // the attachment and finish in rounded lobes, not outward-pointing fins.
  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    ctx.beginPath(); ctx.moveTo(-3.9,4.1);
    ctx.bezierCurveTo(-6.8,4.2,-9.1,6.4,-7,7.8);
    ctx.bezierCurveTo(-4.6,8.6,-0.9,7.1,0.3,5.25);
    ctx.quadraticCurveTo(-0.4,4,-3.9,4.1);
    ctx.fillStyle=FUR.ear;ctx.fill();ctx.strokeStyle=FUR.outline;ctx.lineWidth=0.7;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-4.7,4.9);ctx.quadraticCurveTo(-6,6.2,-5.4,7.2);
    ctx.strokeStyle=FUR.warm;ctx.lineWidth=0.85;ctx.stroke();
    ctx.restore();
  }
  // Readable brown eyes with a dark rim and catchlight; keep the soft brow.
  for (const side of [-1,1]) {
    ellipse(ctx,2.35,side*3.95,1.35,0.7,FUR.shadow,null,0,side*-0.3);
    ellipse(ctx,2.8,side*3.85,0.94,1.14,"#342a22",null);
    ellipse(ctx,2.85,side*3.85,0.62,0.81,"#82613e",null);
    ellipse(ctx,2.97,side*3.85,0.3,0.48,"#30261e",null);
    ellipse(ctx,3.12,side*3.59,0.25,0.3,"#f6e3be",null);
    ctx.beginPath();ctx.moveTo(0.8,side*4.5);ctx.quadraticCurveTo(2.2,side*4.7,3.3,side*4.2);
    ctx.strokeStyle=FUR.light;ctx.lineWidth=0.5;ctx.stroke();
    ctx.beginPath();ctx.moveTo(6.5,side*2.8);ctx.quadraticCurveTo(8.3,side*3.05,9.6,side*2.5);
    ctx.strokeStyle="#a97749";ctx.lineWidth=0.45;ctx.stroke();
  }
  // A brief opening bark followed by a closing jaw makes each attempted
  // bite readable without translating the dog's collision body.
  if (head.mouthOpen > 0.04) {
    const opening = head.mouthOpen;
    ellipse(ctx, 9.6, 2.2 + opening, 4.4, opening * 3.8, '#492c28', FUR.outline, 0.7);
    ellipse(ctx, 9.1, 3.6 + opening * 3.5, 4.3, 1.25, FUR.muzzle, FUR.outline, 0.65);
    ctx.fillStyle = '#f8ead1';
    for (const x of [7.5, 10.5]) {
      ctx.beginPath(); ctx.moveTo(x - 0.7, 1.4); ctx.lineTo(x + 0.7, 1.4);
      ctx.lineTo(x, 2.3 + opening); ctx.closePath(); ctx.fill();
    }
  }
  if (head.tongue > 0) {
    // The root overlaps the muzzle and sits under the nose, so the pink
    // tongue reads as attached rather than a separate lower-jaw prop.
    const tip = 2 + head.tongue;
    ctx.beginPath(); ctx.moveTo(7.8, 1.7);
    ctx.bezierCurveTo(7.5, 3.1, 7.7, tip - 0.7, 8.5, tip);
    ctx.bezierCurveTo(9.2, tip + 0.6, 10.4, tip + 0.3, 10.9, tip - 0.7);
    ctx.quadraticCurveTo(11.6, 3.1, 10.9, 1.7);
    ctx.closePath(); ctx.fillStyle = '#dc8799'; ctx.fill();
    ctx.strokeStyle = '#985669'; ctx.lineWidth = 0.45; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9.3, 2.8);
    ctx.quadraticCurveTo(9.6, 3.8, 9.3, tip - 0.7);
    ctx.strokeStyle = '#b9657b'; ctx.lineWidth = 0.3; ctx.stroke();
  }
  // Broichan's nose has a rosy brown centre and dark nostrils.
  ellipse(ctx,10.7,0,2.35,2.85,FUR.nose,"#4b382e",0.65);
  ellipse(ctx,10.35,-0.3,1.1,1.8,"#98705b",null);
  for(const side of [-1,1]) ellipse(ctx,11.35,side*1.65,0.72,0.58,"#322820",null,0,side*0.35);
  ctx.beginPath();ctx.moveTo(11.8,0);ctx.lineTo(12.6,0);
  ctx.strokeStyle="#47372b";ctx.lineWidth=0.55;ctx.stroke();

  ctx.restore();
}

/** Draw the dog, returning the same world geometry as broichanAnchors(). */
export function drawBroichanBody(ctx, { player, pose = {}, time = 0 }) {
  const r = rig(player, pose, time);
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(r.facing);
  ctx.scale(r.scale, r.scale * r.handedness);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (!player.jump) ellipse(ctx, -1, r.lyingFlat ? 0 : 2, r.sitting ? 13 : 19,
    r.crawling || r.lyingFlat ? 8 : 10.5, "rgba(38, 23, 14, 0.23)", null);
  if (r.speed > 241 && !r.sitting && !r.lyingFlat) {
    ctx.strokeStyle = "rgba(255, 232, 195, 0.55)";
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-18, side * 12);
      ctx.lineTo(-27, side * 12);
      ctx.stroke();
    }
  }

  // Walk and gallop follow the source rig's separate joint curves. Seated
  // hind legs fold beside the haunches; moving paws track beneath the flanks.
  const hipWidth = r.motion.action ? 6.2 : mix(mix(4.7,7,r.motion.crouch),6.2,r.sitAmount);
  for (const side of [-1, 1]) {
    const rearHip = bendBodyPoint(r.rear, side * hipWidth * r.breadth, r.presentation);
    const frontHip = bendBodyPoint(6 - r.bend * 6, side * hipWidth * r.breadth - r.bend * 4, r.presentation);
    drawLeg(ctx, rearHip.x, rearHip.y, supportedLeg(r,rearHip,legChain(r.motion, false, side)), side);
    const frontLeg = legChain(r.motion, true, side);
    if (r.lyingFlat) {
      frontLeg[1] = { x: 5, y: side * 4 };
      frontLeg[2] = { x: 12, y: side * 3 };
    } else if (pose.kind === 'paw' && side < 0) {
      // The other three paws stay planted as this one reaches forward.
      const reach = r.amount * r.sitAmount;
      frontLeg[1].x += reach * 5;
      frontLeg[2].x += reach * 12;
      frontLeg[2].y -= reach * 2;
    }
    drawLeg(ctx, frontHip.x, frontHip.y, supportedLeg(r,frontHip,frontLeg), side);
  }

  ctx.save();
  ctx.translate(r.bodyOffset.x,r.bodyOffset.y);
  ctx.rotate(r.torso.yaw);
  if (pose.kind !== "bumtache" && pose.kind !== "fart") drawTail(ctx, r, pose, time);
  ctx.save();
  ctx.scale(1, r.breadth);
  const p = r.presentation;
  const seatedPoint = (point) => ({ x:12 + (point.x - 12) * mix(1, 0.68, r.sitAmount),
    y:point.y * (1 + r.sitAmount * 0.1 * (12 - point.x) / 25) });
  const outline = bodyOutline(p, r.bend).map(seatedPoint);
  ctx.beginPath();
  ctx.moveTo(outline[0].x, outline[0].y);
  for (const point of outline.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fillStyle = "#94582f";
  ctx.fill();
  ctx.lineWidth = 0.95;
  ctx.strokeStyle = FUR.outline;
  ctx.stroke();
  // Shaded flanks rise into a lighter back. All colour planes follow the
  // same skin deformation, so the volume survives the bent action poses.
  for (const [inset,colour] of [[0.94,"#a56734"],[0.83,"#b87839"],[0.69,"#c88a44"],[0.52,"#d29851"]]) {
    const plane = bodyOutline(0,r.bend).map(point=>seatedPoint(
      bendBodyPoint(point.x*0.86,point.y*inset-0.3,p)
    ));
    ctx.beginPath(); ctx.moveTo(plane[0].x,plane[0].y);
    for(const point of plane.slice(1))ctx.lineTo(point.x,point.y);
    ctx.closePath();ctx.fillStyle=colour;ctx.fill();
  }
  const coatPoint = (u, v) => seatedPoint(coatPointOnSpine(u, v * BODY_WIDTH_SCALE, r.bend, p));
  const coatPatch=(x,y,rx,ry,colour)=>{
    ctx.beginPath();
    for(let i=0;i<=64;i++) {
      const angle=i*TAU/64;
      const point=coatPoint(x+Math.cos(angle)*rx,y+Math.sin(angle)*ry);
      if(i===0)ctx.moveTo(point.x,point.y);else ctx.lineTo(point.x,point.y);
    }
    ctx.closePath();ctx.fillStyle=colour;ctx.fill();
  };
  // His darker dorsal fur separates the two rounded sides of the back.
  // Nested translucent shapes soften the ridge rather than drawing a stripe.
  for(const width of [1.9,1.45,1.0])coatPatch(-1,0,9,width,"rgba(104, 60, 30, 0.22)");
  for(const side of [-1,1])for(const inset of [1,0.75,0.5]) {
    coatPatch(2.5,side*3.1,3.5*inset,1.15*inset,"rgba(245, 190, 115, 0.17)");
    coatPatch(-7.1,side*2.4,2.7*inset,1.05*inset,"rgba(235, 170, 91, 0.16)");
  }
  // Short directional fur marks on the back; deterministic so sitting is still.
  ctx.lineWidth=0.3;ctx.strokeStyle="#b97b3c";
  for(let row=-2;row<=2;row++)for(let col=0;col<7;col++) {
    const x=-8+col*2.4, y=row*1.4+Math.sin(col*2+row)*0.3;
    const furPoint=(u,v)=>{
      const shoulder=((u+13)/25)**2;
      return seatedPoint(bendBodyPoint(u-r.bend*6*shoulder,v*BODY_WIDTH_SCALE-r.bend*8*shoulder,p));
    };
    const a=furPoint(x,y);
    const b=furPoint(x+1.3,y+0.15);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  ctx.restore();

  // The raised tail is painted last, above the face of the moustache.
  if (pose.kind === "bumtache") {
    drawMoustache(ctx, r);
  }
  drawHead(ctx, r);
  ctx.restore();
  ctx.restore();

  if (pose.kind === "bumtache" || pose.kind === "fart") drawRaisedTail(ctx, player, pose, time);

  return anchorsForRig(player, r);
}

/** Draw behind the dog: glorious light projects from his bum towards his audience. */
export function drawBroichanGlory(ctx, { player, pose = {}, time = 0 }) {
  const glory = clamp(pose.glory ?? 0);
  if (glory <= 0 || player.crawlSpaceId || player.impactRecovery > 0) return;
  const r = rig(player, pose, time);
  const anchors = anchorsForRig(player, r);
  ctx.save();
  ctx.translate(anchors.bum.x, anchors.bum.y);
  ctx.rotate(Math.atan2(anchors.bumDirection.y, anchors.bumDirection.x));
  ctx.scale(r.scale, r.scale);
  ctx.globalAlpha *= glory;
  const beam = ctx.createLinearGradient(0, 0, BUMTACHE_LIGHT.length, 0);
  beam.addColorStop(0, "rgba(255, 255, 220, 0.98)");
  beam.addColorStop(0.2, "rgba(255, 241, 175, 0.75)");
  beam.addColorStop(0.7, "rgba(255, 224, 126, 0.28)");
  beam.addColorStop(1, "rgba(255, 211, 102, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -BUMTACHE_LIGHT.startHalfWidth);
  ctx.lineTo(BUMTACHE_LIGHT.length, -BUMTACHE_LIGHT.endHalfWidth);
  ctx.lineTo(BUMTACHE_LIGHT.length, BUMTACHE_LIGHT.endHalfWidth);
  ctx.lineTo(0, BUMTACHE_LIGHT.startHalfWidth);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 23);
  glow.addColorStop(0, "rgba(255, 255, 224, 0.95)");
  glow.addColorStop(0.2, "rgba(255, 225, 112, 0.65)");
  glow.addColorStop(1, "rgba(255, 211, 102, 0)");
  ellipse(ctx, 0, 0, 23, 23, glow, null);
  ctx.strokeStyle = "rgba(255, 250, 214, 0.84)";
  ctx.lineWidth = 1.6;
  for (let ray = 0; ray < 7; ray += 1) {
    const angle = -0.34 + ray / 6 * 0.68;
    const inner = 9;
    const outer = 45 + 9 * Math.sin(ray * 2 + time * 3);
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}
import { BUMTACHE_LIGHT } from "./bumtache-light.js?v=3-any-target-angle";
