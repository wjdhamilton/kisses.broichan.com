import assert from "node:assert/strict";
import { advanceLocomotion, locomotionPose, locomotionState, legChain, torsoMotion } from "../src/broichan-locomotion.js";
import { drawBroichanBody, broichanAnchors } from "../src/broichan-renderer.js";
import { CANINE_MOTION } from "../src/canine-motion-data.js";

const base = {x:100,y:100,radius:12,velocity:{x:0,y:0},facing:{x:1,y:0},impactRecovery:0};
assert.equal(locomotionState(base), "sit");
assert.equal(locomotionState({...base,velocity:{x:215,y:0}}), "walk");
assert.equal(locomotionState({...base,velocity:{x:355,y:0}}), "run");
assert.equal(locomotionState({...base,crawlSpaceId:"bed"}), "crouch", "A stopped dog must remain low under furniture.");
assert.equal(locomotionState(base,{kind:"bumtache",amount:1}), "stand", "B must override the seated idle pose.");
assert.equal(locomotionState(base,{kind:"sweep",amount:1}), "stand");
const backingSweepPlayer = {...base, velocity:{x:0,y:-100}};
const backingSweepPose = {kind:"sweep",amount:1,sweep:0.5,held:true};
assert.equal(locomotionState(backingSweepPlayer, backingSweepPose), "walk",
  "Holding T while moving must animate a backward walk instead of sliding on planted legs.");
assert.equal(locomotionPose(backingSweepPlayer, backingSweepPose).action, false,
  "A moving held sweep must keep the gait active beneath the upper-body sweep.");

for (const clip of Object.values(CANINE_MOTION)) {
  assert.equal(clip.frames.length,32);
  for (const frame of clip.frames) for (const chain of Object.values(frame)) for (const joint of chain) {
    assert.ok(joint.every(Number.isFinite), "All extracted source joints must be finite.");
  }
}

// A complete drawn sitting pose, including ears/tail, must remain motionless.
function drawing(player,time,pose={}) {
  const commands=[];
  const ctx=new Proxy({}, {get(target,key){return target[key] ?? ((...args)=>commands.push([key,...args]));},
    set(target,key,value){target[key]=value;commands.push([key,value]);return true;}});
  const anchors=drawBroichanBody(ctx,{player,pose,time});
  assert.deepEqual(anchors,broichanAnchors(player,pose,time), "Carried items must use the same mouth as the drawn dog.");
  for (const command of commands) for(const value of command) if(typeof value === "number") assert.ok(Number.isFinite(value));
  return commands;
}
assert.deepEqual(drawing(base,0),drawing(base,100),"Sitting must have no automatic movement or tail wag.");
const crouched={...base,crawlSpaceId:"bed"};
assert.deepEqual(drawing(crouched,0),drawing(crouched,100),"A stationary crouch must not keep stepping.");
assert.notDeepEqual(drawing(base,0),drawing(crouched,0),"Sitting and crouching must have different visible poses.");

for(const [speed,expected] of [[215,"walk"],[355,"run"],[40,"crouch"]]) {
  const player={...base,velocity:{x:speed,y:0},crawlSpaceId:expected==="crouch"?"bed":null};
  let expectedPhase;
  for(const fps of [30,60,144]) {
    let motion;
    for(let i=0;i<fps;i++)motion=advanceLocomotion(motion,player,{},1/fps,speed/fps);
    assert.equal(motion.state,expected);
    assert.equal(motion.sit,0);
    if(expectedPhase===undefined)expectedPhase=motion.phase;
    assert.ok(Math.abs(motion.phase-expectedPhase)<1e-9,"Gait timing must follow distance, not frame rate.");
    const stopped=advanceLocomotion(motion,player,{},1/fps,0);
    assert.equal(stopped.phase,motion.phase,"Blocked feet must not keep cycling without travelled distance.");
    player.locomotion=motion;
    drawing(player,1);
  }
}

const walk={state:"walk",sit:0,crouch:0,run:0,phase:0.23,moving:true,action:false};
const run={...walk,state:"run",run:1};
const torsoRanges={};
for(const [name,motion] of Object.entries({walk,run,crouch:{...walk,crouch:1}})) {
  const samples=[];
  for(let phase=0;phase<64;phase++) {
    const current={...motion,phase:phase/64};
    const body=torsoMotion(current);
    assert.ok(Object.values(body).every(Number.isFinite));
    samples.push(body);
    for(const front of [true,false]) for(const side of [-1,1]) {
      const chain=legChain(current,front,side);
      if(name === "crouch") {
        const upright=legChain({...current,crouch:0},front,side);
        assert.ok(side*(chain.at(-1).y-upright.at(-1).y)>3.5,"Crouching must splay the paws out beyond upright walking.");
      } else assert.ok(chain.every(joint=>Math.abs(joint.y)<3),"Upright gaits must keep their paws beneath the flank.");
    }
  }
  torsoRanges[name]=Object.fromEntries(["sway","bob","yaw"].map(key=>[key,Math.max(...samples.map(s=>s[key]))-Math.min(...samples.map(s=>s[key]))]));
}
assert.ok(torsoRanges.walk.sway>1 && torsoRanges.walk.bob>0.5 && torsoRanges.walk.yaw>0.05,
  "Walking must coordinate visible sideways sway, rise/fall and shoulder/hip rotation with the stride.");
assert.ok(torsoRanges.run.bob>torsoRanges.walk.bob*3,"Running must have a stronger bounding motion.");
assert.ok(torsoRanges.crouch.bob<torsoRanges.walk.bob*.3,"Crawling must remain low, without upright walking bounce.");
assert.deepEqual(torsoMotion({...run,action:true}),{sway:0,bob:0,yaw:0},"B/T must keep their established pose and aiming.");
assert.deepEqual(torsoMotion({...walk,moving:false}),{sway:0,bob:0,yaw:0},"A stationary body must not keep bobbing.");
assert.notDeepEqual(legChain(walk,true,-1),legChain(run,true,-1),"Running must use a different joint pattern, not a faster walk.");
assert.notDeepEqual(legChain(walk,true,-1),legChain({...walk,phase:.73},true,-1),"A walking leg must flex through its cycle.");
assert.notDeepEqual(legChain(walk,true,-1),legChain(walk,false,-1),"Forelegs and hind legs need different joint chains.");
let idle=advanceLocomotion({phase:.3,sit:0,crouch:0,run:0},base,{},.2,0);
assert.equal(idle.sit,1,"Broichan must settle into sitting promptly after stopping.");
assert.equal(idle.phase,.3);
console.log("Broichan locomotion PASS: four states, motionless sitting/stationary crouch, separate source walk/gallop, frame-independent distance timing, blocked-foot freeze, action priority and mouth attachments.");

for(let i=0;i<8;i++) {
  const angle=i*Math.PI/4;
  const player={...base,sprinting:true,facing:{x:Math.cos(angle),y:Math.sin(angle)},velocity:{x:12*Math.cos(angle),y:12*Math.sin(angle)}};
  assert.equal(locomotionState(player),"run","Sprint input must select running immediately in every direction, including negative x.");
  let motion;
  for(let frame=0;frame<12;frame++)motion=advanceLocomotion(motion,player,{},1/60,12/60);
  assert.equal(motion.state,"run");assert.equal(motion.run,1);
  drawing({...player,locomotion:motion},1);
}

const eager={kind:'anticipate',amount:1,wag:10,tailLift:.18};
assert.equal(locomotionState(base,eager),'stand');
assert.equal(locomotionPose({...base,locomotion:{state:'sit',sit:1}},eager).sit,0,
  'Anticipation overrides a previously seated idle without moving the collision body.');
const eagerBefore=JSON.stringify(base);
assert.notDeepEqual(drawing(base,0,eager),drawing(base,.1,{...eager,wag:-10}),
  'Eager standing has a visible wag/haunch shimmy and head animation.');
assert.equal(JSON.stringify(base),eagerBefore);
