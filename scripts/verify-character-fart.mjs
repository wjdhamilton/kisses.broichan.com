import assert from 'node:assert/strict';
import { reactHouseholdToFart, HOUSEHOLD_FART } from '../src/household-fart.js';
import { characterNames } from '../src/character-names.js';
import { createJames } from '../src/james-recruitment.js';
import { createFamily } from '../src/family-system.js';
import { createGirlsEncounter, emitFart, updateGirls } from '../src/girls-encounter.js';
import { gameHarness } from './lib/game-harness.mjs';

assert.equal(characterNames("James and Lorna visit Pa. JAMES / LORNA / PA"),
  "Master and Mistress visit Grandmaster Pa. MASTER / MISTRESS / GRANDMASTER PA");
assert.equal(characterNames(characterNames("Pa and James")), 'Grandmaster Pa and Master');
const options = { origin:{x:0,y:0}, direction:{x:1,y:0}, solids:[] };
for (const mode of ['lounging','obstruct','restoring','storing','distracted','household-task','reaction']) {
  const james=createJames({spawn:{x:70,y:0}});
  Object.assign(james,{mode,carryingId:'owned-mug',targetFurnitureId:'F29',recruited:false});
  const before=structuredClone(james);
  assert.deepEqual(reactHouseholdToFart({james},options),[james]);
  assert.equal(james.fartReaction.text,"Oh, Broichan, that's foul!");
  assert.equal(james.fartReaction.remaining,HOUSEHOLD_FART.seconds);
  const {fartReaction,fartReactionCount,...unchanged}=james;
  assert.deepEqual(unchanged,before,'A complaint cannot recruit, move, cancel work or drop inventory.');
}
{
  const family=createFamily({});
  for(const actor of [family.pa,family.grandma,family.granny,family.grandpa])
    Object.assign(actor,{arrived:true,x:80,y:0,mode:'working'});
  const lorna={id:'lorna-household',x:80,y:0,radius:16,mode:'cooking'};
  assert.equal(reactHouseholdToFart({family,lorna},options).length,5);
  assert.equal(lorna.mode,'cooking'); assert.equal(family.pa.mode,'working');
  family.grandpa.arrived=false;
  assert.equal(reactHouseholdToFart({family,lorna},{...options,radial:true}).length,4);
}
{
  const james=createJames({spawn:{x:70,y:0},startLying:true,lyingOnSolidId:'sofa'});
  const sofa={id:'sofa',type:'rect',x:60,y:-30,width:50,height:60};
  assert.equal(reactHouseholdToFart({james},{...options,solids:[sofa]}).length,1,'His own sofa cannot hide the smell.');
  const wall={id:'wall',type:'rect',x:30,y:-100,width:5,height:200};
  assert.equal(reactHouseholdToFart({james},{...options,solids:[sofa,wall]}).length,0);
  assert.equal(reactHouseholdToFart({james},{...options,direction:{x:-1,y:0}}).length,0);
  assert.equal(reactHouseholdToFart({james},{...options,direction:{x:-1,y:0},radial:true}).length,1);
}
for(const fps of [30,60,120]) {
  for(const mode of ['playing','mischief','tidying','going-to-room','chasing-cuddle']) {
    const girls=createGirlsEncounter({fartSupply:Infinity,cuddleEnabled:false,girls:[
      {id:'elizabeth',label:'Elizabeth',spawn:{x:70,y:0},roomItems:20,messDropCount:0}],
      roomRoutes:{elizabeth:[{x:170,y:0}]},lego:[]});
    Object.assign(girls.girls[0],{mode,leftPlayArea:mode!=='playing'});
    girls.cuddleReleaseRemaining=1;
    assert.equal(emitFart(girls,options).affected.length,1,`Unengaged ${mode} girl must react.`);
    assert.equal(girls.girls[0].mode,'reacting');
    assert.equal(girls.cuddleReleaseRemaining,5,'A pre-emptive fart restarts the shared cooldown.');
    assert.equal(girls.cuddleReleasedCount,0,'A pre-emptive hit must not invent an interrupted cuddle.');
    const step = () => updateGirls(girls,1/fps,{solids:[],canActorStand:()=>true,
      canActorTraverse:()=>true,planRoute:(_actor,target)=>[{...target}]});
    for(let frame=0;frame<fps;frame++) step();
    assert.ok(girls.girls[0].x>125,'She physically runs away on the checked route.');
  }
  // Exercise the actual ordinary input and pause/restart paths, rather than only the helper.
  const game=await gameHarness('?stage=stealth&story=off');
  game.run(`Object.assign(state.player,{x:1750,y:1500,facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
    Object.assign(state.james,{x:1840,y:1500,mode:'obstruct',recruited:false,onSofaPhone:false,bedroomWatch:null});`);
  game.key('f'); game.advance(.4,fps); game.keyUp('f');
  assert.equal(game.run('state.james.fartReaction?.text'),"Oh, Broichan, that's foul!");
  assert.equal(game.run('state.player.fartFright'),null,'Reaching an adult is a target, so there is no self-fright.');
  assert.equal(game.run('state.james.recruited'),false);
  game.run('setControlsOpen(true)'); const remaining=game.run('state.james.fartReaction.remaining');
  game.advance(2,fps);assert.equal(game.run('state.james.fartReaction.remaining'),remaining);
  game.run('setControlsOpen(false);resetGame()');assert.equal(game.run('state.james.fartReaction'),undefined);
}

{
  const encounter = createGirlsEncounter({ fartSupply: Infinity, lego: [], girls: [
    {id:'lucy',label:'Lucy',spawn:{x:70,y:0}},
    {id:'julia',label:'Julia',spawn:{x:90,y:0}},
  ] });
  assert.equal(emitFart(encounter,options).affected.length,2);
  assert.equal(encounter.cuddleReleaseRemaining,5,'Two simultaneous hits refresh one shared cooldown.');
  const miss = emitFart(encounter,{...options,direction:{x:-1,y:0}});
  assert.equal(miss.affected.length,0);
  assert.equal(encounter.cuddleReleaseRemaining,5,'A missed fart cannot change the existing protection.');
  encounter.girls[1].y=300;
  encounter.cuddleReleaseRemaining=2;
  assert.equal(emitFart(encounter,options).affected.length,1);
  assert.equal(encounter.cuddleReleaseRemaining,5,'A hit on Lucy refreshes the same five-second cooldown.');
}
for(const fps of [30,60,120]) {
  const game=await gameHarness('?stage=lego&story=off');
  game.run(`Object.assign(state.player,{x:1750,y:1500,facing:{x:1,y:0},velocity:{x:0,y:0},action:null});
    Object.assign(state.james,{x:1840,y:1500,mode:'obstruct',onSofaPhone:false,bedroomWatch:null});`);
  game.key('f');game.advance(.5,fps);game.keyUp('f');
  assert.equal(game.run('state.james.fartReaction'),undefined,'Locked F cannot reach an unengaged adult.');
  assert.equal(game.run('state.girls.fartUnlocked'),false);
  game.run(`Object.assign(state.legoChapter,{phase:'return',returnRemaining:.01,stomach:1});`);
  game.advance(.1,fps);
  assert.equal(game.run('state.james.fartReaction?.text'),"Oh, Broichan, that's foul!",
    'The actual automatic event reaches an unengaged adult too.');
  assert.equal(game.run('state.girls.fartUnlocked'),false,'Hitting an adult cannot replace reaching a Lego girl.');
}
console.log('Character fart PASS: roaming/working/seated adults and girls, real directed F, radial reach, walls, jobs/ownership, names, pause/restart at 30/60/120 fps.');
