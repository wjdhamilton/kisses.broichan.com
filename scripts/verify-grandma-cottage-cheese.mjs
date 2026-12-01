import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameHarness } from './lib/game-harness.mjs';
import { REVEAL_TIME } from '../src/broichan-actions.js';
import { COTTAGE_CHEESE, createCottageCheese, tipCottageCheese } from '../src/cottage-cheese.js';
import { LEVEL_DATA } from '../src/level-data.js';
import { DEFAULT_LEVEL_DATA, DEFAULT_PLACEMENTS } from '../src/furniture-defaults.js';
import { furnitureLocalPoint, placementDocument, PLACEMENT_STORAGE_KEY } from '../src/furniture-placements.js';
import { GRANDPA_ENTRY_LINE } from '../src/family-system.js';
import { JAMES_BODY } from '../src/james-pose.js';
import { KITCHEN_DELIVERY, MASTER_DINNER_LINE, MASTER_SPILL_LINE, MISTRESS_POTS_LINE, MISTRESS_SPILL_LINE, MISTRESS_YUK } from '../src/kitchen-delivery.js';
import { DEFAULT_STORY_CONTENT, STORY_STORAGE_KEY } from '../src/story-content.js';

const near = (actual, want, message) => assert.ok(Math.abs(actual - want) < 1e-6, message);
const patches = 'state.cottageCheese.patches';
const remaining = patches + '.reduce((sum, p) => sum + p.remaining, 0)';
const actors = '({grandma:state.family.grandma,granny:state.family.granny,grandpa:state.family.grandpa})';
const snapshot = '({spill:state.cottageCheese,family:state.family,player:[state.player.x,state.player.y]})';
const projectPlan = readFileSync(new URL('../story/plan.json', import.meta.url), 'utf8');
assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /href="\?stage=grandma"[^>]*>[^<]*Grandma/);

{
  const game = await gameHarness('?stage=grandma');
  const start = game.json('clonePoint(state.player)');
  game.until("state.cottageCheese.delivery?.phase === 'fetch'", 1);
  assert.ok(game.run('Math.hypot(state.player.x - state.cottageCheese.delivery.source.x, state.player.y - state.cottageCheese.delivery.source.y) > 150'));
  game.until("state.cottageCheese.delivery.phase === 'carry'", 5);
  assert.deepEqual(game.json('clonePoint(state.player)'), start, 'Master picks up the bowl while Broichan stays at the spawn.');
  assert.equal(game.run('state.family.entryRemaining'), 40, 'The kitchen scene adds ten seconds and holds the entry clock.');
  game.run('Object.assign(state.player, { x: 1129, y: 1563 })');
  game.until('state.cottageCheese.delivery.passActors', 5);
  for (let frames = 0; game.run("state.cottageCheese.phase === 'delivering'"); frames++) {
    assert.ok(frames < 10 * 60, 'The spill happens even when Broichan stands in the doorway.');
    game.advance(1 / 60);
    assert.equal(game.run('staticActorStand(state.james, state.james)'), true, 'Master still walks on clear floor.');
  }
  assert.equal(game.run(patches + '.length'), 5);
}

// A cramped kitchen can keep the whole spill at Master's feet.
{
  const spill = createCottageCheese();
  const master = { x: 50, y: 50, facing: { x: -1, y: 0 } };
  tipCottageCheese(spill, master, { x: 31, y: 50 }, { x: 0, y: 0, width: 100, height: 100 }, () => false);
  assert.equal(spill.patches.length, 1);
  assert.deepEqual([spill.patches[0].x, spill.patches[0].y], [50, 50]);
  near(spill.patches[0].remaining, 18, 'A tight layout keeps the full amount of food.');
}

assert.equal(MASTER_DINNER_LINE, "I've made us a big pot of cottage cheese and saurkraut to go with dinner!");
assert.equal(MISTRESS_YUK, 'Yuk!');
assert.equal(MISTRESS_POTS_LINE, 'Oh, Broichan, you never pick up your pots!');

// An applied layout still determines the carry route. Broichan remains
// controllable while watching and may stand in the doorway after the trip.
{
  const table = DEFAULT_LEVEL_DATA.layers.furniture.find(piece => piece.id === 'dining-table');
  const hob = DEFAULT_LEVEL_DATA.layers.fixedFixtures.find(piece => piece.id === 'kitchen-west-hob-run');
  const layout = placementDocument(LEVEL_DATA, { ...DEFAULT_PLACEMENTS,
    [table.id]: { x: table.rect.x - 12, y: table.rect.y - 6 },
    [hob.id]: { x: hob.rect.x, y: hob.rect.y + 6 },
  });
  const saved = JSON.stringify({ draft: layout, applied: layout });
  const storage = new Map([[PLACEMENT_STORAGE_KEY, saved]]);
  const game = await gameHarness('?stage=grandma', { storage });
  game.until('state.cottageCheese.delivery?.phase==="carry"', 4);
  const source = furnitureLocalPoint(table, { u: .93, v: .04 });
  assert.deepEqual(game.json('state.cottageCheese.delivery.source'), { x: source.x - 12, y: source.y - 6 });
  const counter = game.json('createLornaHousehold({fixedFixtures:LEVEL_DATA.layers.fixedFixtures}).potCounter');
  assert.deepEqual(game.json('state.cottageCheese.delivery.counter'), { x: counter.x, y: counter.y + 6 });
  const x = game.run('state.player.x');
  game.key('d'); game.advance(.15); game.keyUp('d');
  assert.ok(game.run('state.player.x') > x + 8, 'The camera follows Master while Broichan keeps moving.');
  game.until('state.cottageCheese.delivery.phase==="trip"', 12);
  game.run('Object.assign(state.player,state.cottageCheese.delivery.exit)');
  game.until('state.cottageCheese.phase==="spilled"', KITCHEN_DELIVERY.dropSeconds + .1);
  assert.equal(game.run('state.cottageCheese.delivery.phase'), 'trip', 'The spill comes from the trip even with the doorway occupied.');
  const atDoor = game.run('state.player.x');
  game.key('a'); game.advance(.18); game.keyUp('a');
  assert.equal(game.run('state.cameraCue.kind'), 'spill');
  assert.ok(game.run('state.player.x') < atDoor - 8, 'Broichan can still walk as the pot tips.');
  assert.equal(storage.get(PLACEMENT_STORAGE_KEY), saved);
}

{
  const authored = structuredClone(DEFAULT_STORY_CONTENT);
  const finish = authored.tasks.find(task => task.id === 'finish');
  finish.intro[0].text = 'The family wave through the window.';
  finish.hints[1] = 'Give them time to tell Grandma about the journey.';
  const saved = JSON.stringify({version:1, draft:authored, applied:authored});
  const storage = new Map([[STORY_STORAGE_KEY, saved], ['kisses-story-plan-v1', projectPlan]]);
  const game = await gameHarness('?stage=grandma', { storage, storyPanels:true });
  game.until('state.story.active?.taskId==="finish"', 22, 60);
  assert.equal(game.run('state.story.active.panels[0].text'), finish.intro[0].text);
  game.run('advanceStory();requestMissionHint();updateHud()');
  assert.equal(game.element('#mission-hint-button').hidden, false);
  assert.ok(game.element('#mission-context').textContent.includes(finish.hints[1]));
  assert.match(game.element('#mission-hint').textContent, /Hold C or Square/);
  assert.equal(storage.get(STORY_STORAGE_KEY), saved);
  assert.equal(storage.get('kisses-story-plan-v1'), projectPlan);
  game.until('state.cottageCheese.delivery.phase==="done"', 12);
  assert.ok(game.run('state.james.x < state.cottageCheese.delivery.kitchen.x'),
    'The empty-handed Master walks back through the dining doorway.');
  walkNear(game, game.json(patches + '[0]'), 60);
  game.run('for(const p of state.cottageCheese.patches) p.remaining=0; state.cottageCheese.patches[0].remaining=.1');
  game.key('c'); game.until('state.status==="success"', 1); game.keyUp('c');
  game.run('syncStoryGuidance();updateHud()');
  assert.ok(game.element('#status-text').textContent.includes(MISTRESS_POTS_LINE));
  assert.equal(game.run('storyPanelsPending()'), false, 'The completion panel gives Mistress time to speak.');
  game.advance(KITCHEN_DELIVERY.potsLineSeconds); game.run('syncStoryGuidance()');
  game.advance(1);
  assert.equal(game.run('state.story.active.beat'), 'completion');
  assert.equal(storage.get(STORY_STORAGE_KEY), saved);
}

function flash(game, fps) {
  game.key('b');
  game.advance(REVEAL_TIME + 1/fps, fps);
  game.keyUp('b');
}

function readyKitchen(game, fps) {
  game.until('state.cottageCheese.phase==="spilled" && state.status==="playing" && !state.cameraCue', 20, fps);
  game.run('updateHud()');
}

function walkNear(game, target, fps) {
  const held = new Set();
  for (let step = 0; step < 36; step++) {
    if (game.run('Boolean(state.girls.cuddledBy)')) {
      for (const key of held) game.keyUp(key);
      held.clear();
      game.until('!state.girls.cuddledBy', 4, fps);
    }
    const { x, y } = game.json('({x:state.player.x,y:state.player.y})');
    const close = Math.hypot(target.x - x, target.y - y) < 23;
    const waypoint = close ? target : game.json(`(() => {
      const target = ${JSON.stringify(target)};
      if (canAutonomousTraverse(state.player, state.player, target)) return target;
      return planActorRoute(state.player, target)?.findLast(point =>
        canAutonomousTraverse(state.player, state.player, point)) ?? target;
    })()`);
    const dx = waypoint.x - x, dy = waypoint.y - y;
    const tolerance = waypoint.x === target.x && waypoint.y === target.y ? 6 : 2;
    for (const [key, needed] of [['d', dx > tolerance], ['a', dx < -tolerance], ['s', dy > tolerance], ['w', dy < -tolerance]]) {
      if (needed && !close && !held.has(key)) { game.key(key); held.add(key); }
      if ((!needed || close) && held.delete(key)) game.keyUp(key);
    }
    if (close) return;
    game.advance(0.06, fps);
  }
  assert.fail('Broichan could not reach ' + JSON.stringify(target) + ' from '
    + game.run('JSON.stringify({x:state.player.x,y:state.player.y,status:state.status,cuddle:state.girls?.cuddledBy})'));
}

function eatKitchenRoute(game, fps) {
  const spots = game.json(patches);
  let holds = 0;
  for (let pass = 0; pass < 4 && game.run(remaining) > 0; pass++) {
    for (const [index, spot] of spots.entries()) {
      const portion = patches + '[' + index + '].remaining';
      if (!game.run(portion)) continue;
      walkNear(game, spot, fps);
      game.until('state.cottageCheese.queasiness===0 && !state.girls.cuddledBy', 5, fps);
      game.key('c'); holds++;
      game.until('state.cottageCheese.warned || ' + portion + '===0 || state.girls.cuddledBy', 2.1, fps);
      if (game.run(portion) && game.run('state.cottageCheese.warned')) game.advance(.3, fps);
      game.keyUp('c');
      assert.equal(game.run('Boolean(state.cottageCheese.sickPatch)'), false);
    }
  }
  assert.equal(game.run('state.cottageCheese.phase'), 'clean');
  assert.ok(holds >= 11, 'All five heaps take at least eleven mouthfuls when the full pot is eaten.');
}

for (const fps of [30, 60, 120]) {
  const storage = new Map([['kisses-story-plan-v1', projectPlan]]);
  const pad = { mapping: 'standard', connected: true, index: 0, axes: [0,0,0,0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  const game = await gameHarness('?stage=grandma', { storage, navigator: { getGamepads: () => [pad] } });
  const square = down => { pad.buttons[2].pressed = down; game.run('gamepadInput.poll()'); };
  const clock = game.element('#guest-entry-clock'), time = game.element('#guest-entry-time');
  game.run('gamepadInput.poll(); const master=state.james');
  assert.ok(game.run("['speakMaster','speakMistress','speakGrandpa'].every(method => !(method in stiltonAudio))"),
    'The ordinary spill stage uses captions without synthesized voices.');
  game.advance(.1, fps);
  assert.equal(game.run('scenario'), null);
  assert.equal(game.run('state.family.guestPhase'), 'entrance');
  assert.equal(game.run('state.family.hoover.mode'), 'finished');
  assert.equal(game.run('state.bedroomStealth.deliveries'), 1);
  assert.equal(game.run('state.cottageCheese.phase'), 'delivering');
  assert.equal(game.run('state.cottageCheese.delivery.phase'), 'lift');
  assert.equal(game.run(patches + '.length'), 0);
  game.run('setLornaEnabled(true);updateHud()');
  assert.equal(clock.hidden, true);
  const doorsBeforeIntro = game.json('[state.family.entryRemaining,state.james.carryingId]');
  game.run('setControlsOpen(true)');
  const stopped = game.run('state.cottageCheese.delivery.elapsed');
  game.advance(2, fps);
  assert.equal(game.run('state.cottageCheese.delivery.elapsed'), stopped);
  game.run('setControlsOpen(false)');
  // Sample the shared actor all the way through the real doorway and round
  // the applied island. Every footstep must stay on house floor and clear solids.
  const trace = game.json(`(() => {
    const delivery=state.cottageCheese.delivery, room=delivery.kitchen;
    const bridge=layers.collisionGeometry.doorwayBridges.find(b=>b.id==='dining-kitchen-north-gap-bridge').rect;
    let previous=clonePoint(master), maxStep=0, clear=true, crossed=false;
    let announceFrames=0, replyFrames=0, dialogueStationary=true, lornaCentred=true;
    let carryAtTrip=false, finalStride=0;
    const startedOutside=master.x < room.x;
    for(let i=0; i < 18*${fps} && delivery.phase!=='trip'; i++){
      const before=master.travelledDistance;
      const wasSpeaking = ['announce', 'reply'].includes(delivery.phase);
      update(1/${fps});
      if (wasSpeaking) dialogueStationary &&= master.travelledDistance === before;
      if (master.speech === MASTER_DINNER_LINE && master.speechRemaining > 0) announceFrames++;
      if (state.lorna.kitchenSpeech?.text === MISTRESS_YUK) {
        updateHud();
        if (statusText.textContent === 'Lorna says, “Yuk!”') replyFrames++;
        const metrics = canvasMetrics(), view = viewFor(metrics);
        lornaCentred &&= Math.abs(state.lorna.x * view.scale + view.offsetX - metrics.width / 2) < 1e-6
          && Math.abs(state.lorna.y * view.scale + view.offsetY - metrics.height / 2) < 1e-6;
      }
      if (delivery.phase === 'trip') {
        const pot=dinnerPotPosition(delivery,master);
        carryAtTrip = Math.hypot(pot.x-master.x-master.facing.x*${JAMES_BODY.potReach},
          pot.y-master.y-master.facing.y*${JAMES_BODY.potReach}) < 1e-6
          && Math.hypot(pot.x-delivery.counter.x,pot.y-delivery.counter.y) > 25;
        finalStride = (master.travelledDistance-before)*${fps};
      }
      maxStep=Math.max(maxStep,Math.hypot(master.x-previous.x,master.y-previous.y));
      clear &&= canAutonomousStand(master,master);
      if(previous.x < room.x && master.x >= room.x) crossed ||= master.y >= bridge.y && master.y <= bridge.y+bridge.height;
      previous=clonePoint(master);
    }
    return {maxStep,clear,crossed,startedOutside,carryAtTrip,finalStride,
      announceFrames,replyFrames,dialogueStationary,lornaCentred};
  })()`);
  assert.ok(trace.startedOutside && trace.crossed && trace.clear);
  assert.ok(trace.maxStep <= KITCHEN_DELIVERY.speed/fps + 1e-6);
  assert.ok(trace.carryAtTrip);
  near(trace.finalStride, KITCHEN_DELIVERY.speed, 'Master is walking at full pace as he trips.');
  assert.equal(game.run('state.james===master'), true);
  assert.ok(trace.announceFrames >= KITCHEN_DELIVERY.announceSeconds * fps - 1);
  assert.ok(trace.replyFrames >= KITCHEN_DELIVERY.yukSeconds * fps - 1);
  assert.ok(trace.dialogueStationary && trace.lornaCentred, 'Master waits while the camera pans to Lorna and holds on her reply.');
  assert.equal(game.run('state.lorna.kitchenSpeech'), null, 'Her reply has finished when he trips.');
  assert.equal(game.run(patches + '.length'), 0);
  assert.notEqual(game.run('master.speech'), MASTER_SPILL_LINE);
  game.until('state.cottageCheese.phase==="spilled"', KITCHEN_DELIVERY.dropSeconds + .1, fps);
  assert.equal(game.run('state.cottageCheese.delivery.phase'), 'trip');
  assert.deepEqual(game.json('state.cottageCheese.origin'), game.json('dinnerPotPosition(state.cottageCheese.delivery,master)'));
  assert.match(game.run('state.message'), /Master tripped and spilled/);
  assert.equal(game.run('master.speech'), MASTER_SPILL_LINE);
  assert.equal(game.run('state.lorna.kitchenSpeech'), null);
  game.run('updateHud()');
  assert.equal(game.element('#status-text').textContent, 'Master says, “Oh no!!”');
  game.until(`state.lorna.kitchenSpeech?.text === ${JSON.stringify(MISTRESS_SPILL_LINE)}`, 1, fps);
  assert.equal(game.run('master.speechRemaining'), 0);
  game.run('updateHud()');
  assert.equal(game.element('#status-text').textContent, 'Mistress shouts, “Oh, come on!! Broichan tuts!”');
  readyKitchen(game, fps);
  assert.equal(game.run('state.lorna.kitchenSpeech.text'), MISTRESS_SPILL_LINE);
  assert.deepEqual(game.json('[state.family.entryRemaining,state.james.carryingId]'), doorsBeforeIntro);
  game.run('setLornaEnabled(false)');
  assert.equal(clock.hidden, false);
  assert.equal(clock.dataset.state, 'paused'); assert.equal(time.textContent, '0:40');
  assert.equal(game.run('state.cottageCheese.phase'), 'spilled');
  assert.equal(game.run('remainingObjectives()'), 1);
  assert.equal(game.run('state.looseItems.some(p => ["loose-shoe","loose-hand-towel"].includes(p.id))'), false);
  const spots = game.json(patches);
  assert.equal(spots.length, 5);
  assert.ok(spots.every(p => p.amount > COTTAGE_CHEESE.mouthfulLimit), 'Each heap takes multiple settled mouthfuls.');
  assert.ok(Math.hypot(spots[0].x-spots.at(-1).x, spots[0].y-spots.at(-1).y) > 2*COTTAGE_CHEESE.reach);
  assert.equal(game.run(patches + '.every(p => hasFloorAt(p.x,p.y,state.player.radius) && !hitsSolid(p.x,p.y,state.player.radius))'), true);
  assert.equal(game.run('houseIsTidy()'), false);
  walkNear(game, spots[0], fps);
  game.run('state.player.facing={x:state.family.grandma.x-state.player.x,y:state.family.grandma.y-state.player.y}');
  game.element('#guest-clock-start').listeners.click();
  assert.equal(clock.dataset.state, 'running'); assert.equal(game.element('#guest-clock-start').hidden, true);
  const outside = game.json('[state.family.granny,state.family.grandpa].map(a=>[a.x,a.y])');
  game.key('b'); game.advance(REVEAL_TIME/2, fps);
  assert.equal(game.run('state.family.grandma.calledForGuests'), false);
  game.advance(REVEAL_TIME/2 + 1/fps, fps); game.keyUp('b');
  assert.equal(game.run('state.family.grandma.mode'), 'to-guests');
  const sent = game.json('({x:state.family.grandma.x,y:state.family.grandma.y,time:state.family.entryRemaining})');
  const spentAtCall = game.run('state.family.reprieveUsed');
  assert.ok(spentAtCall > 0, 'The reprieve starts as soon as the call reaches Grandma.');
  game.run('updateHud()');
  assert.equal(clock.dataset.state, 'chat');
  assert.match(game.element('#guest-clock-note').textContent, /Grandma running to the entrance/);
  game.advance(1, fps);
  near(game.run('state.family.reprieveUsed') - spentAtCall, 1, 'Grandma spends the reprieve on her way to the guests.');
  assert.ok(game.run(`Math.hypot(state.family.grandma.x-${sent.x},state.family.grandma.y-${sent.y})`) > 50);
  near(game.run('state.family.entryRemaining'), sent.time, 'The entry clock holds during her run.');
  game.until('state.family.grandma.mode==="chatting"', 12, fps);
  game.run('updateHud()');
  assert.equal(clock.dataset.state, 'chat');
  const heldDisplay = time.textContent;
  const group = game.json(actors);
  assert.deepEqual([group.granny,group.grandpa].map(a=>[a.x,a.y]), outside, 'The guests wait at the taxi.');
  assert.equal(game.run('[state.family.granny,state.family.grandpa].every(a=>a.mode==="chatting" && !isSightBlocked(a,state.family.grandma,solids))'), true);
  assert.ok(group.grandma.travelledDistance > 400);
  for (const guest of [group.granny,group.grandpa]) assert.ok(Math.hypot(group.grandma.x-guest.x,group.grandma.y-guest.y) <= 95);
  const entryTime = game.run('state.family.entryRemaining');
  const full = game.run(remaining);
  square(true); game.advance(.5, fps);
  near(full - game.run(remaining), .375, 'The first half-second of Square starts with small licks.');
  const halfway = game.run(remaining);
  game.advance(.5, fps);
  near(halfway - game.run(remaining), .525, 'The next half-second of the same hold clears more food.');
  near(game.run('state.family.entryRemaining'), entryTime, 'Entry keeps waiting during the chat.');
  game.run('updateHud()');
  assert.equal(time.textContent, heldDisplay);
  assert.match(game.element('#guest-clock-note').textContent, /Grandma chatting · \d+s left/);
  square(false);
  for (const [open, close] of [
    ['setControlsOpen(true)', 'setControlsOpen(false)'],
    ['document.hidden=true;onGameVisibilityChange()', 'document.hidden=false;onGameVisibilityChange()'],
    ['setFurnitureEditing(true)', 'setFurnitureEditing(false)'],
    ["state.story.seen.push('finish:intro');replayCurrentStory('finish')", 'skipStory()'],
  ]) {
    game.run(open);
    game.run('updateHud()');
    if (!open.startsWith('document.hidden')) assert.equal(clock.hidden, true);
    const paused = game.json(snapshot);
    game.key('c'); game.keyUp('c'); game.advance(1, fps);
    assert.deepEqual(game.json(snapshot), paused, open + ' freezes cleanup, conversation and entry.');
    game.run(close);
  }
  game.advance(1.6, fps);
  game.run('setLornaEnabled(false)');
  assert.equal(clock.dataset.state, 'paused');
  const protectedTime = game.run('state.family.reprieveUsed');
  game.advance(2, fps);
  near(game.run('state.family.reprieveUsed'), protectedTime, 'Practice preserves unused chat.');
  // Digest a second safe mouthful, then overeat across two different patches.
  game.key('c'); game.advance(1.88, fps); game.keyUp('c'); game.advance(1.5, fps);
  const digested = full - game.run(remaining);
  game.key('c'); game.until(patches + '[0].remaining===0', 2, fps);
  assert.equal(game.run(patches + '[0].remaining'), 0);
  walkNear(game, spots[1], fps); // C remains held during real WASD movement.
  game.until('state.cottageCheese.retchRemaining>0', 2, fps);
  near(game.run(remaining), full - digested, 'Vomiting returns precisely the unsettled food to the floor.');
  assert.ok(game.run('state.cottageCheese.sickPatch.remaining > 2'));
  const retching = game.json('({x:state.player.x,y:state.player.y})');
  game.key('d'); game.advance(.25, fps); game.keyUp('d');
  assert.deepEqual(game.json('({x:state.player.x,y:state.player.y})'), retching, 'Broichan stops walking to be sick.');
  game.advance(1.25, fps);
  near(game.run(remaining), full - digested, 'Holding through the retch cannot start a new mouthful.');
  game.keyUp('c'); game.advance(0.1, fps);
  // Keep the previously stored teacup outstanding during cleanup.
  game.run(`{const cup=state.looseItems.find(i=>i.id==='house-teacup');
    Object.assign(cup,{state:'loose',ownerId:null,position:{x:state.player.x,y:state.player.y}});
    maybePickUp();}`);
  assert.equal(game.run('state.player.carryingId'), 'house-teacup');
  for (let index = 1; index < spots.length; index++) {
    walkNear(game, spots[index], fps);
    for (let bite = 0; bite < 8 && game.run(patches + '[' + index + '].remaining') > 0; bite++) {
      game.key('c'); game.advance(1.15, fps); game.keyUp('c'); game.advance(1, fps);
    }
    assert.equal(game.run(patches + '[' + index + '].remaining'), 0);
  }
  assert.equal(game.run('state.cottageCheese.phase'), 'clean');
  assert.equal(game.run('state.lorna.kitchenSpeech.text'), MISTRESS_POTS_LINE);
  assert.equal(game.run('state.status'), 'playing', 'Cleaning the spill cannot excuse a missing household item.');
  assert.equal(game.run('state.player.carryingId'), 'house-teacup', 'Licking and vomiting preserve mouth-item ownership.');
  game.run(`{const dest=layers.storageDestinations.find(d=>d.id==='kitchen-island-storage');
    Object.assign(state.player,{x:dest.position.x,y:dest.position.y-18,facing:{x:0,y:1}});
    maybeStore();}`);
  assert.equal(game.run('state.status'), 'success');
  assert.equal(game.run('state.ending.kind'), 'kisses');
  game.key('r',{shiftKey:true}); game.keyUp('r'); readyKitchen(game, fps);
  near(game.run(remaining), full, 'Restart restores every spilled portion.');
  assert.equal(game.run('state.family.grandma.calledForGuests'), false);
  assert.equal(game.run('state.family.reprieveUsed'), 0);
  assert.equal(game.run('state.cottageCheese.queasiness'), 0);
  assert.equal(game.run('state.cottageCheese.warned || state.family.milestones.entryWarning'), false);
  assert.equal(storage.get('kisses-story-plan-v1'), projectPlan);

  // A last-second call pauses entry while Grandma is still in the kitchen.
  game.run('setLornaEnabled(true);state.family.entryRemaining=9.84;updateHud()');
  assert.equal(clock.dataset.state, 'warning'); assert.equal(time.textContent, '0:09.9');
  game.run('toggleDebugTimer()');
  game.advance(.5, fps); game.run('updateHud()');
  assert.equal(clock.dataset.state, 'paused'); assert.equal(time.textContent, '0:09.9');
  assert.equal(game.element('#guest-clock-start').hidden, true);
  game.run('toggleDebugTimer();state.family.entryRemaining=1.6');
  game.until(`state.family.grandpa.speech === ${JSON.stringify(GRANDPA_ENTRY_LINE)}`, .1, fps);
  game.run('updateHud()');
  assert.equal(clock.dataset.state, 'urgent');
  assert.ok(game.element('#mission-context').textContent.includes(GRANDPA_ENTRY_LINE), 'The lobby line reaches the kitchen as a caption.');
  flash(game, fps);
  assert.equal(game.run('state.family.grandma.mode'), 'to-guests');
  const lateCallRemaining = game.run('state.family.entryRemaining');
  game.advance(2, fps);
  near(game.run('state.family.entryRemaining'), lateCallRemaining, 'The late call buys time before Grandma reaches the guests.');
  game.run('updateHud()');
  assert.equal(clock.dataset.state, 'chat');
  assert.match(time.textContent, /^0:0\d\.\d$/);
  game.until('state.family.guestPhase==="inside"', 15, fps);
  assert.equal(game.run('state.status'), 'failure');
  game.run('updateHud()'); assert.equal(clock.hidden, true);
  assert.match(game.run('state.message'), /come inside/);
  near(game.run('state.family.reprieveUsed'), 15, 'The late call still uses a single fifteen-second reprieve.');
  assert.ok(game.run('state.family.granny.travelledDistance > 0'), 'The guests physically step in from the entrance.');
  assert.ok(game.run('state.family.grandpa.travelledDistance > 0'));

  // The same door admits a tidy house under pressure, with Grandma optional.
  game.key('r',{shiftKey:true}); game.keyUp('r'); readyKitchen(game, fps);
  game.run('setLornaEnabled(false)');
  walkNear(game, game.json(patches + '[0]'), fps);
  game.run('setLornaEnabled(true)');
  game.run(`for(const p of state.cottageCheese.patches.slice(1))p.remaining=0;
    state.cottageCheese.patches[0].remaining=.5;state.family.entryRemaining=2;`);
  game.key('c'); game.advance(.7, fps); game.keyUp('c');
  assert.equal(game.run('houseIsTidy()'), true);
  assert.equal(game.run('state.status'), 'playing');
  game.until('state.family.guestPhase==="inside"', 2, fps);
  assert.equal(game.run('state.ending.kind'), 'kisses');
  assert.equal(game.run('state.family.reprieveUsed'), 0);

  const timed = await gameHarness('?stage=grandma');
  timed.run('setLornaEnabled(true)');
  readyKitchen(timed, fps);
  timed.advance(.75, fps);
  flash(timed, fps);
  eatKitchenRoute(timed, fps);
  const afterEating = timed.run('state.family.entryRemaining');
  assert.ok(afterEating > 0 && afterEating < 28, 'Eating and walking take a large part of the entry window.');
  timed.until('state.family.guestPhase==="inside"', 30, fps);
  assert.equal(timed.run('state.ending.kind'), 'kisses');
  near(timed.run('state.family.reprieveUsed'), 15, 'The complete route spends just one conversation.');

  // Even with the taxi already there and Pa's real passes complete, a piece
  // of clutter away from the rug delays the spill until Broichan puts it away.
  const hoover = await gameHarness('?stage=hoover');
  hoover.run(`setLornaEnabled(true);
    state.family.visitorElapsed = state.family.config.grandpa.arrivalSeconds;
    const cup = requiredItems().find(item => item.id === 'house-teacup');
    cup.playerOnly = true;
    for (const girl of state.girls.girls) girl.messDropRemaining = 0;`);
  hoover.until('state.family.guestPhase==="entrance"', 2, fps);
  assert.equal(hoover.run('state.cottageCheese.phase'), 'waiting');
  assert.equal(hoover.run('currentStoryTaskId()'), 'hoover');
  hoover.run('setLornaEnabled(false)');
  hoover.until('state.family.hoover.mode==="finished"', 60, fps);
  hoover.run(`for (const item of requiredItems()) {
      if (item !== cup) Object.assign(item, { state: 'stored', ownerId: null });
    }
    updateHud();`);
  hoover.advance(.5, fps);
  assert.equal(hoover.run('state.cottageCheese.phase'), 'waiting');
  assert.equal(hoover.run('state.cameraCue'), null);
  assert.equal(hoover.element('#mission-hint').textContent, 'Put away the remaining clutter around the house.');
  hoover.run('cup.position = clonePoint(state.player)');
  hoover.until('state.player.carryingId === cup.id', 1, fps);
  hoover.advance(.5, fps);
  assert.equal(hoover.run('cup.state'), 'carried');
  assert.equal(hoover.run('state.cottageCheese.phase'), 'waiting');
  assert.equal(hoover.run('state.cameraCue'), null);
  hoover.run(`{
    const destination = activeStorageDestinations().find(dest => dest.id === cup.correctStorageId);
    Object.assign(state.player, { x: destination.position.x, y: destination.position.y - 18, facing: { x: 0, y: 1 } });
  }`);
  hoover.until('state.cottageCheese.phase==="delivering"', 1, fps);
  assert.equal(hoover.run('cup.state'), 'stored');
  assert.equal(hoover.run('state.player.carryingId'), null);
  assert.equal(hoover.run('state.cameraCue'), null, 'Waiting for Master to start walking leaves the camera with Broichan.');
  hoover.until('state.james.mode === "kitchen-delivery" && state.james.moving', 30, fps);
  assert.equal(hoover.run('state.cottageCheese.delivery.phase'), 'fetch');
  const fetchCamera = hoover.run('state.cameraCue');
  assert.equal(fetchCamera?.kind, 'kitchen-delivery', 'The pan starts on Master’s first step toward the pot.');
  assert.deepEqual(hoover.json('state.cameraCue.target'), hoover.json('clonePoint(state.james)'));
  hoover.until('state.cottageCheese.delivery.phase === "lift"', 30, fps);
  assert.equal(hoover.run('state.cameraCue'), fetchCamera, 'Picking up the pot continues the same camera pan.');
  assert.deepEqual(hoover.json('state.cameraCue.target'), hoover.json('clonePoint(state.james)'));
  hoover.until('state.cottageCheese.phase==="spilled"', 60, fps);
  assert.equal(hoover.run('state.family.hoover.mode'), 'finished');
  assert.equal(hoover.run('state.family.guestPhase'), 'entrance');
  assert.equal(hoover.run('currentStoryTaskId()'), 'finish');

  const retry = await gameHarness('?stage=grandma');
  retry.until('state.cottageCheese.delivery?.phase === "announce"', 4, fps);
  assert.ok(retry.run('state.message').includes(MASTER_DINNER_LINE));
  retry.key('r',{shiftKey:true}); retry.keyUp('r'); retry.advance(.1, fps);
  assert.equal(retry.run(patches + '.length'), 0);
  assert.equal(retry.run('state.cottageCheese.delivery.phase'), 'lift', 'Restart starts a fresh delivery automatically.');
  readyKitchen(retry, fps);
  walkNear(retry, retry.json(patches + '[0]'), fps);
  retry.run('let gurks=0; stiltonAudio.gurk=()=>gurks++');
  retry.key('c');
  retry.until('gurks===1', 2, fps);
  retry.run('updateHud()');
  assert.match(retry.element('#mission-hint').textContent, /Gurk! Release C or Square/);
  const warningTime = retry.run('state.cottageCheese.lickSeconds');
  assert.ok(warningTime >= 1.32 && warningTime < 1.33 + 1/fps);
  retry.advance(.4, fps);
  retry.keyUp('c');
  const swallowed = retry.run(remaining);
  retry.advance(.1, fps);
  retry.key('c'); retry.advance(.1, fps); retry.keyUp('c');
  near(swallowed - retry.run(remaining), .063, 'Lifting the button resets the cadence.');
  assert.equal(retry.run('gurks'), 1, 'Feathering the button above the warning cannot repeat the sound.');
  retry.advance(1.5, fps);
  assert.equal(retry.run('state.cottageCheese.warned || state.cottageCheese.needsRelease'), false);
  assert.ok(retry.run(remaining) < full, 'Reacting to the gurk keeps the mouthful down.');
  flash(retry, fps); // Licking turned Broichan towards the floor patch.
  assert.equal(retry.run('state.family.grandma.calledForGuests'), false);
  assert.match(retry.run('state.message'), /Face her in the kitchen and press B or Triangle/);
  retry.key('r',{shiftKey:true}); retry.keyUp('r'); readyKitchen(retry, fps);
  walkNear(retry, retry.json(patches + '[0]'), fps);
  retry.key('c');
  retry.until('gurks===2', 2, fps);
  const atGurk = retry.run('state.cottageCheese.age');
  retry.until('state.cottageCheese.retchRemaining > 0', 3, fps);
  const reactionTime = retry.run('state.cottageCheese.age') - atGurk;
  assert.ok(Math.abs(reactionTime - .675) < 1/fps, 'The audible warning leaves time to release before the retch.');
  near(retry.run(remaining), full, 'An uninterrupted fresh mouthful comes all the way back up.');
  retry.key('r',{shiftKey:true}); retry.keyUp('r'); retry.keyUp('c');
  readyKitchen(retry, fps);
  assert.equal(retry.run('state.cottageCheese.needsRelease || state.cottageCheese.retchRemaining > 0'), false);
  near(retry.run(remaining), full, 'Restart during a retch resets both the stomach and the floor.');
  retry.run('Object.assign(state.player,state.family.config.pa.spawn)');
  retry.key('c'); retry.advance(.5, fps); retry.keyUp('c');
  near(retry.run(remaining), full, 'Holding C at the entrance cannot lick a kitchen patch.');
}
console.log('Grandma and the kitchen spill PASS: Master delivers supper, protected intro, countdown, real reveal and chat, five-heap walking route, paced C/Square cleanup, vomit, ownership, both endings, pause and restart at 30/60/120 fps.');
