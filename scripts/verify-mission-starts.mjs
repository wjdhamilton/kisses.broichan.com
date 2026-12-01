import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameHarness } from './lib/game-harness.mjs';
import { chooseStilton, steerStilton } from './lib/stilton-flight.mjs';

const stages = ['rug', 'furniture', 'lego', 'stealth', 'hoover'];
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /aria-label="Jump to a level"/);
for (const stage of stages) assert.ok(html.includes(`href="?stage=${stage}"`), `Missing reachable ${stage} link.`);
assert.match(html, /href="\?stage=stilton">Stinky Stilton mini-game</);

const playerStart = '({x:state.player.x,y:state.player.y,facing:state.player.facing})';
for (const fps of [30, 60, 120]) {
  const opening = await gameHarness('');
  opening.until("state.status==='playing'", 20, fps);
  const openingSofaStart = opening.json(playerStart);
  for (const [index, stage] of stages.entries()) {
    const h = await gameHarness(`?stage=${stage}`);
    assert.equal(h.run('state.status'), 'playing');
    assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
    assert.equal(h.run('state.family.visitorElapsed'), 0);
    assert.equal(h.run('state.player.carryingId'), null);
    if (stage === 'rug') {
      assert.deepEqual(h.json(playerStart), openingSofaStart,
        'Clear the rug starts where Broichan sits after the opening.');
      assert.equal(h.run('state.livingRoomMission.phase'), 'rug');
      assert.equal(h.run('state.james.opening'), null, 'The checkpoint goes straight to the rug task.');
    }
    assert.equal(h.run('state.girls.girls.length'), 3);
    assert.equal(h.run('state.cats.cats.length'), 3);
    assert.equal(h.run('state.lorna.mode'), 'cooking');
    assert.equal(h.run('furnitureRemaining()'), index >= 2 ? 0 : 6);
    assert.equal(h.run('legoRemaining(state.girls)'), index >= 3 ? 0 : 12);
    assert.equal(h.run('girlsFartAvailable(state.girls)'), index >= 3,
      'The player-facing Lego start must keep F locked until its automatic Stilton fart.');
    assert.equal(h.run('Boolean(state.legoChapter)'), index <= 2,
      'Rug, furniture and Lego starts all retain the mandatory Stilton chapter.');
    assert.equal(h.run('state.family.pa.arrived'), index >= 3);
    assert.equal(h.run('state.bedroomStealth.phase'), index === 4 ? 'delivered' : 'waiting-for-pa');
    if (index >= 1) assert.equal(h.run("state.livingRoomMission.itemIds.every(id=>state.looseItems.find(item=>item.id===id).state==='stored')"), true);
    // Restored collision footprints must match their applied homes, not just
    // change a progress counter while leaving displaced furniture in the way.
    if (index >= 2) assert.equal(h.run(`state.furnitureRestoration.jobs.every(job =>
      JSON.stringify(furniture.find(item=>item.id===job.id))===JSON.stringify(job.homeEntity))`), true);
    const initial = h.json('({phase:state.livingRoomMission.phase,seq:state.householdSequence.phase,items:state.looseItems.map(i=>[i.id,i.state]),player:{x:state.player.x,y:state.player.y}})');
    h.advance(.5, fps);
    h.key('r', { shiftKey: true }); h.keyUp('r');
    assert.deepEqual(h.json('({phase:state.livingRoomMission.phase,seq:state.householdSequence.phase,items:state.looseItems.map(i=>[i.id,i.state]),player:{x:state.player.x,y:state.player.y}})'), initial, 'Restart must keep the selected starting level.');
    if (stage === 'lego') {
      const supply = h.run('state.girls.fartSupply');
      h.key('f'); h.advance(2, fps); h.keyUp('f');
      assert.equal(h.run('state.player.action'), null, 'The Lego menu start cannot start an immediate F pose.');
      assert.equal(h.run('state.girls.gasClouds.length'), 0, 'The menu start cannot bypass the first automatic fart.');
      assert.equal(h.run('state.girls.fartSupply'), supply);
      assert.equal(h.run('girlsBlockingLegoSweep(state.girls)'), 3);
      // Retain the existing downstream manual-F/family assertions from an
      // explicit post-Stilton fixture. verify-lego-start exercises the real
      // menu-start push, kitchen panels, eating and automatic unlock first.
      h.run("Object.assign(state.legoChapter,{phase:'sweep',currentSubtaskId:'lego-sweep',fartUnlocked:true});state.girls.fartUnlocked=true");
      // Move within directed-toot range of Julia's west-side Lego seat.
      h.run('Object.assign(state.player,{x:230,y:1790,facing:{x:-1,y:0}})');
      assert.equal(h.run('canStandAt(state.player.x,state.player.y,state.player.radius)'), true);
      h.key('f'); h.advance(2, fps); h.keyUp('f');
      assert.equal(h.run('girlsBlockingLegoSweep(state.girls)'), 0, 'The Lego start must retain real fart/play-circle behaviour.');
      h.run('for(const block of state.girls.lego)block.tidy=true;updateMission(0)');
      h.advance(1 / fps, fps); h.run('updateMission(0)');
      assert.equal(h.run('state.householdSequence.parentsReady'), true, 'A skipped start must continue into the ordinary later missions.');
    }
    if (stage === 'stealth') {
      h.advance(.1, fps); h.key('b'); h.advance(1.3, fps); h.keyUp('b');
      assert.equal(h.run('state.bedroomStealth.phase'), 'retrieving');
      assert.ok(h.run('state.james.bedroomWatch'), 'Pa recruitment must release the shared James watcher.');
      assert.equal(h.run('state.family.hoover.mode'), 'off');
    }
    if (stage === 'hoover') {
      h.until("state.family.hoover.mode==='finished'", 90, fps);
      assert.equal(h.run('state.bedroomStealth.deliveries'), 1);
      assert.equal(h.run('state.player.carryingId'), null);
    }
  }
  const stilton = await gameHarness('?stage=stilton', { storyPanels: true });
  const ready = '({player:{x:state.player.x,y:state.player.y},chapter:state.legoChapter,story:state.story})';
  const initial = stilton.json(ready);
  assert.equal(initial.chapter.phase, 'hamper', 'The shortcut opens the hamper at the first playable step.');
  assert.equal(initial.chapter.discovered, true);
  assert.equal(initial.chapter.progress, 0);
  assert.equal(initial.chapter.returnRemaining, 0);
  assert.equal(initial.chapter.flight, null);
  assert.equal(initial.story.active, null, 'The shortcut opens directly onto the produce.');
  assert.equal(stilton.run('canStandAt(state.player.x,state.player.y,state.player.radius) && canSearchHamper(state.legoChapter,state.player)'), true);
  assert.equal(stilton.run('state.livingRoomMission.complete'), true);
  assert.equal(stilton.run('girlsBlockingLegoSweep(state.girls)'), 3);
  assert.equal(stilton.run('legoRemaining(state.girls)'), 12);
  assert.equal(stilton.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(stilton.run('state.family.pa.arrived || state.family.grandma.arrived'), false);
  stilton.advance(.2, fps);
  assert.equal(stilton.run('state.legoChapter.phase'), 'hamper', 'The selection does not time out while the player looks.');
  stilton.key('ArrowDown'); stilton.keyUp('ArrowDown');
  assert.equal(stilton.run('state.legoChapter.hamperChoice.selected'), 2, 'The shortcut is ready to browse immediately.');
  stilton.key('r', { shiftKey: true }); stilton.keyUp('r');
  assert.deepEqual(stilton.json(ready), initial, 'Restart opens the fresh hamper.');

  chooseStilton(stilton);
  assert.equal(stilton.run('storyPanelsPending()'), false, 'Choosing the wedge does not repeat the shortcut introduction.');
  steerStilton(stilton, fps);
  assert.equal(stilton.run('state.legoChapter.phase'), 'return');
  assert.equal(stilton.run('state.legoChapter.returnRemaining'), 10);
  assert.equal(stilton.run('girlsFartAvailable(state.girls)'), false);
  assert.equal(stilton.run('state.story.queue[0]?.taskId'), 'lego-move', 'The later return panel still plays normally.');
}
for (const search of ['', '?stage=unknown', '?scenario=girls&stage=hoover', '?scenario=girls&stage=stilton']) {
  const h = await gameHarness(search);
  assert.equal(h.run('missionStartRank'), 0, 'Invalid starts and focused scenarios must retain their original setup.');
}
console.log('Mission starts PASS: visible navigation, earlier-work credit with applied geometry, usable F/B paths, ordinary progression, Pa hoover release, full cast, clear spawning and selected-stage restart at 30/60/120 fps.');
