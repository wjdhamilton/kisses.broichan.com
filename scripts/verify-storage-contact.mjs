import assert from 'node:assert/strict';
import { gameHarness } from './lib/game-harness.mjs';
import { itemTouchesDestination } from '../src/item-ownership.js';

const target = { position: { x: 100, y: 100 }, radius: 25 };
const token = { radius: 11 };
assert.equal(itemTouchesDestination(token, target, { x: 136, y: 100 }), true);
assert.equal(itemTouchesDestination(token, target, { x: 136.01, y: 100 }), false);
assert.equal(itemTouchesDestination(token, target, { x: 120, y: 100 }), true,
  'The screenshot case, with the book centre inside but its edge outside, must register.');

for (const fps of [30, 60, 120]) {
  const game = await gameHarness('?scenario=carry');
  const destinations = game.json('layers.storageDestinations');
  for (const destination of destinations) {
    let approaches = 0;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      game.run(`{
        const item=state.looseItems.find(item=>item.id==='loose-shoe');
        globalThis.contactItem=item;
        Object.assign(item,{state:'carried',ownerId:'player',type:${JSON.stringify(destination.accepts[0])},
          correctStorageId:${JSON.stringify(destination.id)}});
        Object.assign(state.player,{x:125,y:1350,carryingId:item.id,facing:{x:${Math.cos(angle)},y:${Math.sin(angle)}},
          velocity:{x:0,y:0},wasSprinting:false});
        const offset=playerCarriedItemPose().position;
        const dx=offset.x-state.player.x,dy=offset.y-state.player.y;
        state.player.x=${destination.position.x} - ${Math.cos(angle)}*(${destination.radius}+item.radius-2)-dx;
        state.player.y=${destination.position.y} - ${Math.sin(angle)}*(${destination.radius}+item.radius-2)-dy;
      }`);
      if (!game.run(`canStandAt(state.player.x,state.player.y,state.player.radius)
        && !isSightBlocked(playerCarriedItemPose().position,${JSON.stringify(destination.position)},solids)`)) continue;
      approaches++;
      assert.equal(game.run(`Math.hypot(playerCarriedItemPose().position.x-${destination.position.x},
        playerCarriedItemPose().position.y-${destination.position.y})+contactItem.radius>${destination.radius}`), true,
      'Exercise visible edge overlap rather than full containment.');
      // The production update, at each supported frame rate, must consume the
      // existing ownership exactly once without a separate drop command.
      game.run(`update(${1 / fps})`);
      assert.equal(game.run('contactItem.state'), 'stored', `${destination.id}, angle ${angle}, ${fps} fps`);
      assert.equal(game.run('state.player.carryingId'), null);
      assert.equal(game.run('contactItem.ownerId'), null);
    }
    assert.ok(approaches >= 2, `${destination.id} needs multiple real clear-floor approaches.`);
  }

  // Isolate the same books contact with a thin or rotated obstruction. These
  // use ordinary items, which previously lacked the Dyson's occlusion check.
  for (const type of ['rect', 'rotated-rect']) {
    game.run(`{
      const destination=layers.storageDestinations.find(d=>d.accepts.includes('book'));
      Object.assign(contactItem,{state:'carried',ownerId:'player',type:'book',correctStorageId:destination.id});
      Object.assign(state.player,{carryingId:contactItem.id,x:destination.position.x-65,y:destination.position.y,
        facing:{x:1,y:0},velocity:{x:0,y:0}});
      globalThis.contactPoint=playerCarriedItemPose().position;
      // Also overlap a wrong target to ensure it cannot mask the correct one.
      layers.storageDestinations.unshift({id:'qa-wrong',accepts:['shoe'],radius:50,position:{...destination.position}});
      solids.push({id:'qa-storage-screen',type:${JSON.stringify(type)},rotationDegrees:20,
        x:(contactPoint.x+destination.position.x)/2-1,y:destination.position.y-15,width:2,height:30});
      maybeStore();
    }`);
    assert.equal(game.run('contactItem.state'), 'carried', 'No through-obstacle delivery.');
    assert.equal(game.run('state.player.carryingId===contactItem.id'), true);
    game.run("solids.splice(solids.findIndex(s=>s.id==='qa-storage-screen'),1);maybeStore();");
    assert.equal(game.run('contactItem.state'), 'stored', 'Correct touching target wins over a wrong overlapping marker.');
    game.run("layers.storageDestinations.shift()");
  }
}
console.log('Storage contact PASS: visible overlap and exact contact boundary, all four targets from clear-floor approaches at 30/60/120 fps, exclusive ownership, thin/rotated occlusion and overlapping-target priority.');
