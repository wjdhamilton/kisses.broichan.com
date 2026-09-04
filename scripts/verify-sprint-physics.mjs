import {
  PLAYER_MASS_KG,
  SPRINT_SPEED,
  WALK_SPEED,
  nextVelocity,
} from "../src/movement-physics.js";
import assert from "node:assert/strict";
import {advanceLocomotion} from "../src/broichan-locomotion.js";

function advance({ velocity, input, sprinting, material, seconds }) {
  const dt = 1 / 60;
  let result = { ...velocity };
  for (let elapsed = 0; elapsed < seconds; elapsed += dt) {
    result = nextVelocity({ velocity: result, input, sprinting, material, dt });
  }
  return result;
}

if (PLAYER_MASS_KG !== 25) throw new Error(`Expected a 25 kg Labrador; found ${PLAYER_MASS_KG} kg.`);

const walking = advance({ velocity: { x: 0, y: 0 }, input: { x: 1, y: 0 }, sprinting: false, material: "brick", seconds: 0.25 });
if (Math.abs(Math.hypot(walking.x, walking.y) - WALK_SPEED) > 0.01) throw new Error("Normal walking is no longer responsive.");

const walkingTurn = nextVelocity({ velocity: { x: 0, y: WALK_SPEED }, input: { x: 1, y: 0 }, sprinting: false, material: "oak", dt: 1 / 60 });
if (walkingTurn.x !== WALK_SPEED || walkingTurn.y !== 0) throw new Error("Walking still skids sideways during a direction change.");
const walkingStop = nextVelocity({ velocity: { x: WALK_SPEED, y: 0 }, input: { x: 0, y: 0 }, sprinting: false, material: "oak", dt: 1 / 60 });
if (walkingStop.x !== 0 || walkingStop.y !== 0) throw new Error("Walking still slides after input is released.");

const fullSprint = advance({ velocity: { x: 0, y: 0 }, input: { x: 1, y: 0 }, sprinting: true, material: "brick", seconds: 1 });
if (Math.abs(Math.hypot(fullSprint.x, fullSprint.y) - SPRINT_SPEED) > 0.01) throw new Error("Broichan cannot reach sprint speed on brick.");

const woodCorner = advance({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 1 }, sprinting: true, material: "oak", seconds: 0.25 });
const brickCorner = advance({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 1 }, sprinting: true, material: "brick", seconds: 0.25 });
if (!(woodCorner.x > brickCorner.x && Math.abs(woodCorner.y - brickCorner.y) < 0.01)) throw new Error("Wood does not create a wider lateral sprinting skid while preserving longitudinal drive.");

function aboutTurnStoppingDistance(material) {
  const dt = 1 / 120;
  let velocity = { x: SPRINT_SPEED, y: 0 };
  let distance = 0;
  for (let elapsed = 0; elapsed < 1; elapsed += dt) {
    velocity = nextVelocity({ velocity, input: { x: -1, y: 0 }, sprinting: true, material, dt });
    distance += Math.max(0, velocity.x) * dt;
    if (velocity.x <= 0) return distance;
  }
  throw new Error("Broichan did not stop during an about-turn.");
}

const woodAboutTurnDistance = aboutTurnStoppingDistance("oak");
const brickAboutTurnDistance = aboutTurnStoppingDistance("brick");
if (woodAboutTurnDistance > 50 || brickAboutTurnDistance > 50) {
  throw new Error(`About-turn braking still slides too far: wood ${woodAboutTurnDistance.toFixed(1)}, brick ${brickAboutTurnDistance.toFixed(1)}.`);
}

function skidFromSprint(material) {
  return nextVelocity({ velocity: { x: SPRINT_SPEED, y: 0 }, input: { x: 0, y: 0 }, sprinting: false, skidding: true, material, dt: 0.25 });
}
const woodSkid = skidFromSprint("herringbone-oak");
const brickSkid = skidFromSprint("brick");
if (!(woodSkid.x > brickSkid.x)) throw new Error("Wood does not preserve momentum longer than brick.");

// The tuning coefficient must affect the requested braking/skid, not speed,
// powered acceleration, walking or the grip of non-wood floors.
for (const material of ["oak", "herringbone-oak"]) {
  for (const input of [{x:0,y:0}, {x:-1,y:0}, {x:0,y:1}]) {
    const step = woodFriction => nextVelocity({velocity:{x:SPRINT_SPEED,y:0}, input,
      sprinting:true, skidding:true, material, dt:0.1, woodFriction});
    if (!(step(3).x < step(1).x && step(1).x < step(0.25).x)) throw new Error("Wood friction does not tune braking and sideways skid.");
  }
}
for (const options of [
  {material:"brick", velocity:{x:SPRINT_SPEED,y:0}, input:{x:0,y:1}, sprinting:true},
  {material:"oak", velocity:{x:0,y:0}, input:{x:1,y:0}, sprinting:true},
  {material:"oak", velocity:{x:WALK_SPEED,y:0}, input:{x:0,y:1}, sprinting:false},
]) {
  const step = woodFriction => JSON.stringify(nextVelocity({...options, dt:0.1, woodFriction}));
  if (step(0.25) !== step(6)) throw new Error("Wood tuning changes non-target movement.");
}

// Releasing Shift while retaining movement must decelerate, without changing
// the instant response of ordinary walking. Cover signed directions and fps.
for(const material of ["oak","brick","carpet"]) for(const fps of [30,60,144]) for(const sign of [-1,1]) {
  let velocity={x:sign*SPRINT_SPEED,y:0};
  let motion={state:"run",phase:0,sit:0,crouch:0,run:1,moving:true};
  let priorSpeed=SPRINT_SPEED;
  let previousRun=1;
  for(let frame=0;frame<fps;frame++) {
    velocity=nextVelocity({velocity,input:{x:sign,y:0},sprinting:false,slowingFromSprint:true,material,dt:1/fps});
    const speed=Math.hypot(velocity.x,velocity.y);
    if(frame===0) assert.ok(speed>WALK_SPEED && speed<SPRINT_SPEED,"Sprint-to-walk must reduce speed gradually from the first frame.");
    assert.ok(speed<=priorSpeed && speed>=WALK_SPEED,"Deceleration must be monotonic and settle exactly at walking speed.");
    motion=advanceLocomotion(motion,{velocity,sprinting:false}, {},1/fps,speed/fps);
    assert.ok(motion.run<=previousRun+1e-9,"The gallop must blend down with speed during deceleration.");
    priorSpeed=speed;previousRun=motion.run;
  }
  assert.equal(priorSpeed,WALK_SPEED);
  assert.ok(motion.run<1e-10);
}
const slowdown=material=>nextVelocity({velocity:{x:-SPRINT_SPEED,y:0},input:{x:-1,y:0},sprinting:false,material,dt:.1});
assert.ok(Math.abs(slowdown("oak").x)>Math.abs(slowdown("brick").x),"Wood must retain running momentum longer than brick during sprint-to-walk braking.");

console.log(
  `Sprint physics PASS: ${PLAYER_MASS_KG} kg mass, ${WALK_SPEED}/${SPRINT_SPEED} walk/sprint speeds, ` +
  `wood retains more lateral turning momentum than brick, and about-turn stopping distances are ` +
  `${woodAboutTurnDistance.toFixed(1)}/${brickAboutTurnDistance.toFixed(1)} world units on wood/brick.`,
);

for(const material of ["oak", "herringbone-oak"]) {
  const slow = woodFriction => nextVelocity({velocity:{x:SPRINT_SPEED,y:0},input:{x:1,y:0},sprinting:false,slowingFromSprint:true,material,dt:1/60,woodFriction}).x;
  assert.ok(slow(3.35)<slow(1) && slow(3.35)>WALK_SPEED, "Restored friction must tune gradual run-to-walk braking.");
}
