import assert from 'node:assert/strict';
import { startAction, actionPose, advanceAction, releaseAction } from '../src/broichan-actions.js';
import { broichanAnchors, raisedTailGeometry, raisedTailOutlineCurve } from '../src/broichan-renderer.js';
import { TAIL_SEGMENT_WEIGHTS } from '../src/canine-tail-data.js';

const player={x:0,y:0,radius:12,facing:{x:1,y:0},velocity:{x:0,y:0},carryingId:'shoe'};
const before=JSON.stringify(player);
let sniff=startAction('sniff',player), samples=[];
while(sniff){
  const result=advanceAction(sniff,1/120);
  sniff=result.action;
  assert.equal(result.reveal,false,'Sniffing must not trigger the angelic cue.');
  if(sniff){
    const pose=actionPose(sniff);
    const right=broichanAnchors(player,pose);
    const left=broichanAnchors({...player,facing:{x:-1,y:0}},pose);
    assert.ok(Math.hypot(right.mouth.x+left.mouth.x,right.mouth.y-left.mouth.y)<1e-8,'Sniffing must also mirror left/right.');
    samples.push({pose,mouth:right.mouth});
  }
}
assert.ok(Math.max(...samples.map(s=>s.pose.sniff))>.8 && Math.min(...samples.map(s=>s.pose.sniff))<-.8,'Sniffing needs distinct short nose movements.');
assert.ok(Math.max(...samples.map(s=>s.mouth.y))>2,'The sniffing head must lower towards the floor.');
assert.equal(JSON.stringify(player),before,'Sniffing cannot move the player or discard the carried item.');
assert.equal(advanceAction(releaseAction(startAction('sniff',player)),.2).action,null,'Movement must promptly interrupt sniffing.');

for(let direction=0;direction<8;direction++)for(let lift=0;lift<=20;lift++){
  const target={x:Math.cos(direction*Math.PI/4),y:Math.sin(direction*Math.PI/4)};
  const p={...player,facing:target};
  const pose={kind:'bumtache',amount:lift/20,targetFacing:target};
  const joints=raisedTailGeometry(p,pose,.4);
  assert.equal(joints.length,6,'Tail must retain all six source joints.');
  for(let i=1;i<joints.length;i++){
    const a=joints[i-1],b=joints[i];
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)-18*TAIL_SEGMENT_WEIGHTS[i-1])<1e-8,'Lifting must rotate tail links without stretching them.');
  }
  const curve=raisedTailOutlineCurve(p,pose,.4);
  assert.ok(curve.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.y)));
  if(lift===20){
    const base=curve[0],tip=curve.at(-1);
    const dx=tip.x-base.x,dy=tip.y-base.y;
    const bend=Math.max(...curve.map(q=>Math.abs((q.x-base.x)*dy-(q.y-base.y)*dx)/Math.hypot(dx,dy)));
    assert.ok(bend>1,'The visible raised tail must have a clear curve, not a straight nose-like spike.');
    for(let i=1;i<curve.length;i++)assert.ok((curve[i].x-curve[i-1].x)*target.x+(curve[i].y-curve[i-1].y)*target.y<0,'The entire tail curve must point away from the audience.');
  }
}
console.log('Sniff/tail PASS: mirrored head dips and snuffles, cancellation/carry preservation, six-joint fixed-length tail, visible smooth curve and rearward projection in eight directions.');
