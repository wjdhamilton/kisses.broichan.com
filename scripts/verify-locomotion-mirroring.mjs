import assert from "node:assert/strict";
import { drawBroichanBody, broichanAnchors } from "../src/broichan-renderer.js";

// Record actual drawing geometry after Canvas transforms, so testing the
// shared gait data alone cannot hide a direction-dependent projection error.
function render(player) {
  let matrix = [1, 0, 0, 1, 0, 0];
  const stack = [], points = [];
  const multiply = ([a,b,c,d,e,f]) => {
    const [g,h,i,j,k,l] = matrix;
    matrix = [g*a+i*b,h*a+j*b,g*c+i*d,h*c+j*d,g*e+i*f+k,h*e+j*f+l];
  };
  const point = (x,y) => {
    const [a,b,c,d,e,f] = matrix;
    points.push({x:a*x+c*y+e,y:b*x+d*y+f});
  };
  const ctx = {
    save(){stack.push([...matrix]);}, restore(){matrix=stack.pop();},
    translate(x,y){multiply([1,0,0,1,x,y]);},
    scale(x,y){multiply([x,0,0,y,0,0]);},
    rotate(a){multiply([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},
    moveTo:point, lineTo:point,
    bezierCurveTo(...args){for(let i=0;i<args.length;i+=2)point(args[i],args[i+1]);},
    quadraticCurveTo(...args){for(let i=0;i<args.length;i+=2)point(args[i],args[i+1]);},
    ellipse(x,y,rx,ry,rotation,start,end){
      for(let i=0;i<=8;i++){
        const t=start+(end-start)*i/8, u=rx*Math.cos(t),v=ry*Math.sin(t);
        point(x+u*Math.cos(rotation)-v*Math.sin(rotation),y+u*Math.sin(rotation)+v*Math.cos(rotation));
      }
    },
    beginPath(){}, closePath(){}, fill(){}, stroke(){},
  };
  const anchors = drawBroichanBody(ctx,{player,time:1});
  assert.deepEqual(anchors,broichanAnchors(player,{},1));
  assert.equal(stack.length,0);
  return {points,anchors};
}

const centre={x:100,y:100};
let comparisons=0;
for(const [state,speed,run,crouch,sit] of [
  ["sit",0,0,0,1], ["walk",215,0,0,0], ["run",355,1,0,0],
  ["crouch",40,0,1,0], ["run",285,.5,0,0], ["walk",215,0,0,.5],
]) {
  for(const angle of [-Math.PI/4,0,Math.PI/4]) for(let frame=0;frame<64;frame++) {
    const player={...centre,radius:12,crawlSpaceId:crouch?"review":null,
      locomotion:{state,phase:frame/64,sit,crouch,run,moving:speed>0}};
    const facing={x:Math.cos(angle),y:Math.sin(angle)};
    const right=render({...player,facing,velocity:{x:facing.x*speed,y:facing.y*speed}});
    const left=render({...player,facing:{x:-facing.x,y:facing.y},velocity:{x:-facing.x*speed,y:facing.y*speed}});
    const reflected = (a,b,origin,label) => assert.ok(
      Math.hypot(a.x+b.x-2*origin.x,a.y-b.y)<1e-8,
      `${state}, phase ${frame}/64, heading ${angle}: ${label} must mirror horizontally`);
    assert.equal(right.points.length,left.points.length);
    right.points.forEach((p,i)=>reflected(p,left.points[i],centre,`drawn point ${i}`));
    for(const key of ["mouth","bum"]) reflected(right.anchors[key],left.anchors[key],centre,key);
    for(const key of ["noseDirection","bumDirection","bodyDirection"])
      reflected(right.anchors[key],left.anchors[key],{x:0,y:0},key);
    comparisons++;
  }
}
console.log(`Locomotion mirroring PASS: ${comparisons} paired poses, all drawn geometry and attachments; sitting, walking, running, crouching and transitions in horizontal and diagonal headings.`);
