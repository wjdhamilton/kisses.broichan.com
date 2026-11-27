import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';

const warning = 'Back back back! Get back you naughty snorter!';
const praise = "that's a good dog";
for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=stealth');
  game.run(`globalThis.masterLines = [];
    stiltonAudio.masterWarning = () => masterLines.push('warning');
    stiltonAudio.masterGoodDog = () => masterLines.push('praise');`);
  game.advance(.1, fps);
  game.key('b'); game.advance(1.3, fps); game.keyUp('b');
  assert.equal(game.run('state.bedroomStealth.phase'), 'retrieving');
  assert.equal(game.run('state.bedroomStealth.config.watch.dialogue.boundary'), warning);
  assert.equal(game.run('state.bedroomStealth.config.watch.dialogue.returned'), praise);
  game.run(`{
    const post=state.bedroomStealth.config.watch.waypoints[0];
    Object.assign(state.james,post.position,{mode:'watching-bedroom-wing',facing:{...post.facing},onSofaPhone:false,lyingAmount:0,route:[]});
    Object.assign(state.james.bedroomWatch,{started:true,waypointIndex:0,dwellRemaining:30,lastSeen:null});
    Object.assign(state.player,{x:125,y:1350,action:null,velocity:{x:0,y:0},crawlSpaceId:null});
    solids.push({id:'dialogue-return-block',type:'rect',x:80,y:1480,width:90,height:14});
    checkRestrictedDetection();
  }`);
  assert.ok(game.run('state.player.forcedReturn'));
  assert.equal(game.run('state.james.speech'), warning, 'The catch must use the requested words.');
  assert.equal(game.run('state.james.speechRemaining'), 0, 'The warning has no overhead bubble.');
  assert.equal(game.run('state.message'), warning, 'The visible status must also show James’s line.');
  assert.deepEqual(game.json('masterLines'), ['warning'], 'Master voices the catch once.');
  game.advance(.5, fps);
  assert.ok(game.run('state.player.forcedReturn'), 'The barrier must delay the physical return.');
  assert.equal(game.run('state.james.speech'), warning, 'James must not praise before Broichan returns.');
  assert.deepEqual(game.json('masterLines'), ['warning'], 'A blocked route cannot replay the warning or start praise.');
  game.run("solids.splice(solids.findIndex(solid=>solid.id==='dialogue-return-block'),1)");
  game.until('!state.player.forcedReturn', 20, fps);
  assert.equal(game.run('state.bedroomStealth.returns'), 1);
  assert.equal(game.run('state.james.speech'), praise);
  assert.equal(game.run('state.james.speechRemaining'), 0, 'The praise has no overhead bubble.');
  assert.equal(game.run('state.message'), praise);
  assert.deepEqual(game.json('masterLines'), ['warning', 'praise'], 'Master praises once at the doorway.');
  assert.equal(game.run('state.player.y'), game.run('state.bedroomStealth.config.forcedReturn.safeReturnPoint.y'));
  assert.equal(game.run('finishJamesBedroomReturn(state.james)'), false, 'Repeating completion must not replay praise.');
  assert.equal(game.run('state.james.speechRemaining'), 0);
  game.advance(.5, fps);
  assert.deepEqual(game.json('masterLines'), ['warning', 'praise']);
}
console.log('James boundary dialogue PASS: status text, no overhead bubbles, blocked-return timing, and one voice cue per transition at 30/60/120 fps.');
