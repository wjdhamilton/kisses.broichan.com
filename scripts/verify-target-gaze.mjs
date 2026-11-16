import assert from 'node:assert/strict';
import { canTargetSeeBumtacheSource } from '../src/bumtache-light.js';
import { canJamesSeeReveal } from '../src/james-recruitment.js';
import { createCatChallenge, reactLucyToCatChallengeReveal } from '../src/cat-challenge.js';
import { createFamily, canPaSeeReveal, reactGrandmaToReveal } from '../src/family-system.js';
import { REVEAL_TIME } from '../src/broichan-actions.js';
import { gameHarness } from './lib/game-harness.mjs';

const radians = degrees => degrees * Math.PI / 180;
const vector = angle => ({ x: Math.cos(angle), y: Math.sin(angle) });
const offsets = [-91, -90, -89, -45, 0, 45, 89, 90, 91, 180];
const visibleOffset = degrees => Math.abs(degrees) <= 90;

// Rotate the target, rather than widening Broichan's outgoing light. Both
// exact side boundaries must agree for every target heading and vector scale.
for (let heading = 0; heading < 8; heading++) for (const degrees of offsets) {
  const angle = heading * Math.PI / 4;
  const head = { x: 123, y: -47 };
  const relative = vector(angle + radians(degrees));
  for (const scale of [.01, 1, 1000]) {
    const forward = vector(angle);
    forward.x *= scale; forward.y *= scale;
    const source = { x: head.x + relative.x * 80, y: head.y + relative.y * 80 };
    assert.equal(canTargetSeeBumtacheSource(head, forward, source), visibleOffset(degrees),
      `Target heading ${heading}, source ${degrees} degrees and forward scale ${scale}.`);
  }
}
for (const [head, forward, source] of [
  [null, { x: 1, y: 0 }, { x: 1, y: 0 }],
  [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
  [{ x: NaN, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0 }],
  [{ x: 0, y: 0 }, { x: Infinity, y: 0 }, { x: 1, y: 0 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: Infinity }],
]) assert.equal(canTargetSeeBumtacheSource(head, forward, source), false, 'Invalid target geometry cannot grant visibility.');
assert.equal(canTargetSeeBumtacheSource({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }), true);

function consumerVisibility({ degrees = 0, distance = 80, solids = [], player = {} } = {}) {
  const head = { x: distance, y: 0 };
  const facing = vector(Math.PI + radians(degrees));
  const body = { x: head.x - facing.x * 7, y: head.y - facing.y * 7, facing };
  const context = { origin: { x: 0, y: 0 }, direction: { x: 1, y: 0 }, player, solids };
  const james = { ...body, mode: 'obstruct' };
  const lucy = { ...body, id: 'lucy', mode: 'mischief', leftPlayArea: true };
  const challenge = createCatChallenge({ cats: [{ id: 'cat' }] }); challenge.available = true;
  const family = createFamily({ endsOnGuestArrival: false });
  Object.assign(family.pa, body, { arrived: true, mode: 'waiting', recruited: true });
  Object.assign(family.grandma, body, { arrived: true, mode: 'helping-lorna' });
  return {
    James: canJamesSeeReveal(james, context),
    Lucy: Boolean(reactLucyToCatChallengeReveal(challenge, { girls: [lucy], legoStage: 'packed' }, context)),
    Pa: canPaSeeReveal(family, context),
    Grandma: Boolean(reactGrandmaToReveal(family, context)),
  };
}
for (const degrees of offsets) for (const [name, visible] of Object.entries(consumerVisibility({ degrees }))) {
  assert.equal(visible, visibleOffset(degrees), `${name} shares the target's inclusive forward half-plane.`);
}
for (const context of [
  { distance: 150 },
  { solids: [{ type: 'rect', x: 39, y: -8, width: 2, height: 16 }] },
  { player: { crawlSpaceId: 'under-sofa' } },
]) for (const [name, visible] of Object.entries(consumerVisibility(context))) {
  assert.equal(visible, false, `${name}'s target-gaze rule cannot bypass range, walls or crawling gates.`);
}

// Drive real B input and the production player/reveal update. Holding the
// surrounding actors still isolates the target-view boundary from autonomous
// gaze turns, which otherwise legitimately look towards a nearby Broichan.
const routes = { James: '?scenario=james&position=open', Lucy: '?stage=rug', Pa: '?scenario=grandma-pa' };
const counter = {
  James: 'state.james.recruitmentCount', Lucy: 'state.catChallenge.recruitmentCount', Pa: 'state.family.pa.recruitmentCount',
};
for (const fps of [30, 60, 120]) for (const name of Object.keys(routes)) {
  for (const degrees of [-91, -90, -89, 0, 89, 90, 91]) {
    const game = await gameHarness(routes[name]);
    game.run(`state.status='playing';clearMovementKeys();
      Object.assign(state.player,{x:650,y:1730,facing:{x:1,y:0},velocity:{x:0,y:0},action:null,
        jump:null,furnitureSurface:null,crawlSpaceId:null,forcedReturn:null,impactRecovery:0,
        locomotion:{state:'stand',sit:0,crouch:0,run:0,moving:false,phase:0}});
      solids=[];
      if(${JSON.stringify(name)}!=='James')state.james=null;
      if(${JSON.stringify(name)}!=='Lucy')state.girls=null;
      if(${JSON.stringify(name)}!=='Pa')state.family=null;`);
    const beforeItems = game.json('state.looseItems.map(item=>({id:item.id,state:item.state,ownerId:item.ownerId??null}))');
    const beforeMission = game.json('({livingRoom:state.livingRoomMission?.complete??null,phase:state.householdSequence?.phase??null})');
    game.key('b');
    game.run(`{
      const pose=actionPose({...state.player.action,elapsed:${Math.ceil(REVEAL_TIME * fps) / fps}});
      const anchors=broichanAnchors(state.player,pose,state.animationTime);
      const facing={x:Math.cos(Math.PI+${radians(degrees)}),y:Math.sin(Math.PI+${radians(degrees)})};
      const head={x:anchors.bum.x+80,y:anchors.bum.y};
      const body={x:head.x-facing.x*7,y:head.y-facing.y*7,facing};
      if(${JSON.stringify(name)}==='James')Object.assign(state.james,body,{mode:'obstruct',recruited:false,
        recruitmentCount:0,lyingAmount:0,onSofaPhone:false,opening:null,sofaRest:null});
      if(${JSON.stringify(name)}==='Lucy'){
        const lucy=state.girls.girls.find(girl=>girl.id==='lucy');
        Object.assign(lucy,body,{mode:'mischief',leftPlayArea:true});
        state.catChallenge.available=true;
      }
      if(${JSON.stringify(name)}==='Pa')Object.assign(state.family.pa,body,{mode:'waiting',arrived:true,recruited:false,recruitmentCount:0});
    }`);
    assert.equal(game.run(counter[name]), 0, `${name} cannot respond to B keydown alone.`);
    const frames = Math.ceil(REVEAL_TIME * fps - 1e-9);
    for (let frame = 1; frame < frames; frame++) game.run(`updatePlayer(${1 / fps})`);
    assert.equal(game.run(counter[name]), 0, `${name} waits for the actual reveal at ${fps} fps.`);
    game.run(`updatePlayer(${1 / fps})`);
    assert.equal(game.run(counter[name]), Number(visibleOffset(degrees)),
      `${name} real reveal uses target-relative ${degrees} degrees at ${fps} fps.`);
    assert.deepEqual(game.json('state.looseItems.map(item=>({id:item.id,state:item.state,ownerId:item.ownerId??null}))'), beforeItems,
      'A reveal cannot award delivery credit or change item ownership.');
    assert.deepEqual(game.json('({livingRoom:state.livingRoomMission?.complete??null,phase:state.householdSequence?.phase??null})'), beforeMission,
      'Target attention alone cannot complete a main objective.');
    game.keyUp('b');
  }
}

console.log('Target gaze PASS: inclusive ±90° target-relative sight in eight headings, finite geometry, shared James/Lucy/Pa/Grandma visibility, range/wall/crawl gates and real B reveal timing/ownership at 30/60/120 fps.');
