import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { CAT_PROTOTYPE, createCatSystem, updateCats } from '../src/cat-system.js';
import { CAT_CHARACTERS } from '../src/cats-scenario.js';

// Let the ordinary cast choose its own outings/returns. Broichan then approaches
// a genuinely returning floor cat; do not manufacture the resting QA start that
// previously hid the missing transition. Keep all other actors in the world.
for (const search of ['', '?stage=lego']) {
  for (const fps of [30, 60, 120]) {
    const game = await gameHarness(search);
    const trace = game.json(`(() => {
      let cat = null, approach = null;
      for (let frame = 0; frame < ${fps * 45}; frame++) {
        update(1/${fps});
        cat = state.cats.cats.find(c => c.surface === 'floor'
          && c.mode === 'returning-to-furniture' && !c.fleeingFromPlayer && c.routeTarget
          && Math.hypot(c.x-c.routeTarget.x,c.y-c.routeTarget.y)>12);
        if (!cat) continue;
        const heading=Math.atan2(cat.y-cat.routeTarget.y,cat.x-cat.routeTarget.x);
        approach=Array.from({length:24},(_,i)=>({
          x:cat.x+Math.cos(heading+i*Math.PI/12)*55,
          y:cat.y+Math.sin(heading+i*Math.PI/12)*55,
        })).find(p=>canStandAt(p.x,p.y,state.player.radius));
        if(approach) break;
      }
      if(!cat||!approach) return {found:false,status:state.status};
      clearMovementKeys();
      Object.assign(state.player,approach,{velocity:{x:0,y:0},action:null});
      const before={mode:cat.mode,fleeing:cat.fleeingFromPlayer},start={x:cat.x,y:cat.y};
      update(1/${fps});
      const reacted=cat.fleeingFromPlayer && cat.reactionRemaining>0;
      const target=cat.furnitureRestSpots[cat.routeTarget?.furnitureSpotIndex];
      let unsafe=!staticActorStand(cat,cat),overlap=Boolean(dynamicBlockerAt(cat,cat)),speed=Math.hypot(cat.x-start.x,cat.y-start.y)*${fps},frames=0;
      while(cat.surface==='floor'&&frames++<${fps * 20}){
        const from={x:cat.x,y:cat.y};
        update(1/${fps});
        speed=Math.max(speed,Math.hypot(cat.x-from.x,cat.y-from.y)*${fps});
        unsafe ||= !staticActorStand(cat,cat);
        overlap ||= Boolean(dynamicBlockerAt(cat,cat));
      }
      return {found:true,before,reacted,speed,unsafe,overlap,
        raisedTarget:target && !target.groundLevel,
        surface:cat.surface,status:state.status,
        cast:{cats:state.cats.cats.length,girls:state.girls.girls.length,james:Boolean(state.james)}};
    })()`);
    const label=`${search || 'ordinary'} at ${fps} fps`;
    assert.equal(trace.found,true,`${label}: a natural return with a clear player approach is required.`);
    assert.deepEqual(trace.before,{mode:'returning-to-furniture',fleeing:false});
    assert.equal(trace.reacted,true,`${label}: an approaching dog must interrupt a normal furniture return with flight.`);
    assert.equal(trace.raisedTarget,true,`${label}: flee toward raised furniture, not another floor resting spot.`);
    assert.ok(trace.speed>CAT_PROTOTYPE.fleeSpeed*.9,`${label}: visibly accelerate into flight.`);
    assert.equal(trace.unsafe,false,`${label}: remain clear of solid geometry.`);
    assert.equal(trace.overlap,false,`${label}: remain clear of Broichan and the existing cast.`);
    assert.equal(trace.surface,'furniture',`${label}: reach a real perch without teleporting.`);
    assert.equal(trace.status,'playing');
    assert.deepEqual(trace.cast,{cats:3,girls:3,james:true});
  }
}

// Staying close during flight must not rebuild the route every frame or repeat
// the reaction. A reserved cat still belongs to Lucy's collection interaction.
for(const {id,label} of Object.values(CAT_CHARACTERS)) {
  const system=createCatSystem({cats:[{id,label,spawn:{x:0,y:0},
    initialSurface:'floor',initialMode:'resting',initialTimer:0,speed:60,
    preferredLocations:[],cuddleSpot:{x:0,y:0},
    furnitureRestSpots:[{id:'perch',furnitureId:'chair',perch:{x:650,y:0},
      accessPoints:[{x:600,y:0}],facing:{x:1,y:0}}]}]});
  const cat=system.cats[0];
  let plans=0,reactions=0;
  const context={planRoute:(_cat,target)=>{plans++;return [{...target}];},
    canStand:()=>true,onFurnitureRetreat:()=>reactions++};
  updateCats(system,1/60,context);
  assert.equal(cat.mode,'returning-to-furniture');
  assert.equal(cat.fleeingFromPlayer,false);
  cat.reservedByLucy=true;
  updateCats(system,1/60,{...context,player:{x:cat.x,y:55}});
  assert.equal(cat.fleeingFromPlayer,false,'A Lucy reservation must not be stolen by flight.');
  cat.reservedByLucy=false;
  for(let frame=0;frame<30;frame++){
    updateCats(system,1/60,{...context,player:{x:cat.x,y:55}});
  }
  assert.equal(cat.fleeingFromPlayer,true);
  assert.equal(reactions,1,'One approach must produce one flight reaction.');
  assert.equal(plans,2,'The normal return and flight each plan once; proximity must not reset a fleeing route.');
  assert.ok(cat.x>170,'The cat must make sustained progress while Broichan stays nearby.');
}

// A shifted cat routine can put a cat on Lucy's bed during stealth. At the
// actual hiding entrance Space must hide the dog, rather than start the nearby
// cat-call interaction. Keep the cat present and retain the hiding assertion.
{
  const game=await gameHarness('?scenario=stealth');
  game.run(`{
    const cat=state.cats.cats[0];
    cat.activeFurnitureSpotIndex=cat.furnitureRestSpots.findIndex(s=>s.furnitureId==='lucy-daybed');
    const spot=cat.furnitureRestSpots[cat.activeFurnitureSpotIndex];
    Object.assign(cat,spot.accessPoints[0],{surface:'furniture',mode:'resting',reservedByLucy:false});
    const hide=concealmentById.get('lucy-daybed-under');
    Object.assign(state.player,{x:hide.entryPoint.x,y:hide.entryRegion.y+10,action:null,velocity:{x:0,y:0}});
  }`);
  assert.equal(game.run("lucyCallAvailability(state.girls,state.cats,state.player).status"),'available',
    'The fixture must reproduce competing Space actions.');
  game.key(' ');game.advance(.2);game.keyUp(' ');
  assert.equal(game.run('state.player.crawlSpaceId'),'lucy-daybed-under',
    'A cat near the entrance must not prevent bedroom hiding.');
  assert.equal(game.run('state.cats.cats[0].reservedByLucy'),false);
}

console.log('Floor cat flight PASS: natural ordinary/Lego-stage returns accelerate on approach at 30/60/120 fps, reach raised perches, retain the cast and collision clearance, preserve Lucy reservations and avoid repeated flight resets; nearby cats cannot steal Space at a hiding entrance.');
