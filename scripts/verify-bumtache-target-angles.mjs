import assert from 'node:assert/strict';
import { canJamesSeeReveal, jamesHeadOffset, jamesHeadPosition } from '../src/james-recruitment.js';
import { createCatChallenge, reactLucyToCatChallengeReveal } from '../src/cat-challenge.js';
import { createFamily, canPaSeeReveal, reactGrandmaToReveal } from '../src/family-system.js';
import { REVEAL_TIME } from '../src/broichan-actions.js';
import { bumtacheLightHitsCircle } from '../src/bumtache-light.js';
import { gameHarness } from './lib/game-harness.mjs';

const radians = degrees => degrees * Math.PI / 180;
const vector = angle => ({ x: Math.cos(angle), y: Math.sin(angle) });
const offsets = [-180, -135, -91, -90, -89, -45, 0, 45, 89, 90, 91, 135, 180];

function consumerVisibility({ degrees = 0, heading = 0, distance = 80, solids = [], player = {},
  direction = vector(heading), jamesMode = 'obstruct' } = {}) {
  const beam = vector(heading);
  const head = { x: beam.x * distance, y: beam.y * distance };
  const facing = vector(heading + Math.PI + radians(degrees));
  const body = { x: head.x - facing.x * 7, y: head.y - facing.y * 7, facing };
  const context = { origin: { x: 0, y: 0 }, direction, player, solids };
  const james = { ...body, mode: jamesMode, lyingAmount: jamesMode === 'lounging' ? 1 : 0, config:{} };
  const drawnHead = jamesHeadPosition(james);
  james.x += head.x - drawnHead.x;
  james.y += head.y - drawnHead.y;
  const lucy = { ...body, id: 'lucy', mode: 'mischief', leftPlayArea: true };
  const challenge = createCatChallenge({ cats: [{ id: 'cat' }] }); challenge.available = true;
  const family = createFamily();
  family.guestPhase = 'entrance';
  Object.assign(family.pa, body, { arrived: true, mode: 'waiting', recruited: true });
  Object.assign(family.grandma, body, { arrived: true, mode: 'helping-lorna' });
  return {
    James: canJamesSeeReveal(james, context),
    Lucy: Boolean(reactLucyToCatChallengeReveal(challenge, { girls: [lucy], legoStage: 'packed' }, context)),
    Pa: canPaSeeReveal(family, context),
    Grandma: Boolean(reactGrandmaToReveal(family, context)),
  };
}
for (let index=0;index<8;index++) for (const degrees of offsets) {
  const heading=index*Math.PI/4;
  for (const [name, visible] of Object.entries(consumerVisibility({ degrees, heading }))) {
    assert.equal(visible, true, `${name} accepts aimed light with audience facing ${degrees} degrees relative to beam heading ${index}.`);
  }
  assert.equal(consumerVisibility({ degrees, heading, jamesMode:'lounging' }).James, true,
    'Reclining James accepts the same aimed reveal from every side.');
}
for (const context of [
  { distance: 150 },
  { direction: { x:-1, y:0 } },
  { direction: { x:0, y:1 } },
  { solids: [{ type: 'rect', x: 39, y: -8, width: 2, height: 16 }] },
  { player: { crawlSpaceId: 'under-sofa' } },
]) for (const [name, visible] of Object.entries(consumerVisibility(context))) {
  assert.equal(visible, false, `${name}'s all-angle attention cannot bypass aim, range, walls or crawling gates.`);
}

// Drive real B input and the production player/reveal update. Holding the
// surrounding actors still proves the actual reveal works without a preliminary
// target gaze turn. Autonomous actors remain covered in the encounter verifiers.
const routes = { James: '?scenario=james&position=open', Lucy: '?stage=stealth&story=off', Pa: '?scenario=grandma-pa', Grandma:'?scenario=grandma-pa' };
const counter = {
  James: 'state.james.recruitmentCount', Lucy: 'state.catChallenge.recruitmentCount', Pa: 'state.family.pa.recruitmentCount',
  Grandma:'Number(state.family.grandma.calledForGuests)',
};
for (const fps of [30, 60, 120]) for (const name of Object.keys(routes)) {
  for (const degrees of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) {
    const game = await gameHarness(routes[name]);
    game.run(`state.status='playing';clearMovementKeys();
      Object.assign(state.player,{x:650,y:1730,facing:{x:1,y:0},velocity:{x:0,y:0},action:null,
        jump:null,furnitureSurface:null,crawlSpaceId:null,forcedReturn:null,impactRecovery:0,
        locomotion:{state:'stand',sit:0,crouch:0,run:0,moving:false,phase:0}});
      solids=[];
      if(${JSON.stringify(name)}!=='James')state.james=null;
      if(${JSON.stringify(name)}!=='Lucy')state.girls=null;
      if(!['Pa','Grandma'].includes(${JSON.stringify(name)}))state.family=null;`);
    const beforeItems = game.json('state.looseItems.map(item=>({id:item.id,state:item.state,ownerId:item.ownerId??null}))');
    const beforeMission = game.json('({livingRoom:state.livingRoomMission?.complete??null,phase:state.householdSequence?.phase??null})');
    game.key('b');
    game.run(`{
      const pose=actionPose({...state.player.action,elapsed:${Math.ceil(REVEAL_TIME * fps) / fps}});
      const anchors=broichanAnchors(state.player,pose,state.animationTime);
      const facing={x:Math.cos(Math.PI+${radians(degrees)}),y:Math.sin(Math.PI+${radians(degrees)})};
      const head={x:anchors.bum.x+80,y:anchors.bum.y};
      const offset=${name === 'James' ? jamesHeadOffset({ mode: 'obstruct' }) : 7};
      const body={x:head.x-facing.x*offset,y:head.y-facing.y*offset,facing};
      if(${JSON.stringify(name)}==='James')Object.assign(state.james,body,{mode:'obstruct',recruited:false,
        recruitmentCount:0,lyingAmount:0,onSofaPhone:false,opening:null,sofaRest:null});
      if(${JSON.stringify(name)}==='Lucy'){
        const lucy=state.girls.girls.find(girl=>girl.id==='lucy');
        Object.assign(lucy,body,{mode:'mischief',leftPlayArea:true});
        state.catChallenge.available=true;
      }
      if(${JSON.stringify(name)}==='Pa')Object.assign(state.family.pa,body,{mode:'waiting',arrived:true,recruited:false,recruitmentCount:0});
      if(${JSON.stringify(name)}==='Grandma'){
        state.family.pa.recruited=true;state.family.guestPhase='entrance';
        Object.assign(state.family.grandma,body,{mode:'helping-lorna',arrived:true,calledForGuests:false});
      }
    }`);
    assert.equal(game.run(counter[name]), 0, `${name} cannot respond to B keydown alone.`);
    const frames = Math.ceil(REVEAL_TIME * fps - 1e-9);
    for (let frame = 1; frame < frames; frame++) game.run(`updatePlayer(${1 / fps})`);
    assert.equal(game.run(counter[name]), 0, `${name} waits for the actual reveal at ${fps} fps.`);
    game.run(`updatePlayer(${1 / fps})`);
    assert.equal(game.run(counter[name]), 1,
      `${name} real reveal reaches a target facing ${degrees} degrees at ${fps} fps.`);
    assert.deepEqual(game.json('state.looseItems.map(item=>({id:item.id,state:item.state,ownerId:item.ownerId??null}))'), beforeItems,
      'A reveal cannot award delivery credit or change item ownership.');
    assert.deepEqual(game.json('({livingRoom:state.livingRoomMission?.complete??null,phase:state.householdSequence?.phase??null})'), beforeMission,
      'Target attention alone cannot complete a main objective.');
    game.keyUp('b');
  }
}

// Reproduce rear approaches on the applied house layout, with furniture solids.
for (const fps of [30, 60, 120]) {
  const sofa = await gameHarness('?stage=furniture');
  sofa.run(`{
    const { james, player } = state;
    Object.assign(player, { x: james.x + 22, y: james.y - 50, facing: { x: 0, y: 1 } });
  }`);
  assert.equal(sofa.run('canStandAt(state.player.x, state.player.y, state.player.radius)'), true);
  sofa.key('b');
  const { bum, bumDirection, master } = sofa.json(`({
    ...broichanAnchors(state.player, actionPose({ ...state.player.action, elapsed: ${REVEAL_TIME} }), state.animationTime),
    master: state.james
  })`);
  assert.ok(bumtacheLightHitsCircle(bum, bumDirection, master, 12));
  assert.equal(bumtacheLightHitsCircle(bum, bumDirection, jamesHeadPosition(master), 8), false, 'Master’s torso is lit from behind the sofa.');
  sofa.advance(.30, fps); sofa.keyUp('b');
  assert.equal(sofa.run('state.james.recruitmentCount'), 1, `A rear flash reaches Master on the sofa at ${fps} fps.`);

  const library = await gameHarness('?stage=stealth');
  library.run(`{
    const lucy = state.girls.girls.find(girl => girl.id === 'lucy');
    const chair = state.girls.config.seats.lucy.find(seat => seat.furnitureId === 'reading-chair');
    const approach = chair.approaches[0];
    const dx = chair.point.x - approach.x, dy = chair.point.y - approach.y;
    const length = Math.hypot(dx, dy);
    const facing = { x: dx / length, y: dy / length };
    Object.assign(lucy, chair.point, { facing, mode: 'seated-on-furniture', seat: { ...chair, approach, remaining: 2 } });
    Object.assign(state.player, approach, { facing });
    state.catChallenge.available = true;
  }`);
  assert.equal(library.run('canStandAt(state.player.x, state.player.y, state.player.radius)'), true);
  library.key('b');
  for (let frame = 0; frame < Math.ceil(REVEAL_TIME * fps); frame++) library.run(`updatePlayer(${1 / fps})`);
  library.keyUp('b');
  assert.equal(library.run('state.catChallenge.recruitmentCount'), 1, `A rear flash reaches seated Lucy at ${fps} fps.`);
}

console.log('Bum-tache target angles PASS: any facing, rear approaches to the sofa and Reading Room chair, aim/range/wall/crawl gates and real reveal timing at 30/60/120 fps.');
