import { barkAtHoover, hooverHoldsPlayer, HOOVER_CHALLENGE } from '../src/hoover-attack.js';
import assert from 'node:assert/strict';
import {
  createFamily, familyActors, updateFamily, canPaSeeReveal, reactPaToReveal, reactGrandmaToReveal,
  hooverPosition, rugItemsRemaining, FAMILY_PROTOTYPE, GRANDPA_ENTRY_LINE,
} from '../src/family-system.js';
import { familyScenario, createFamilyScenarioItems, createHouseholdClutter } from '../src/family-scenario.js';
import { FAMILY_VISUAL_SIGNATURES, familyVisualSignature, drawFamily } from '../src/family-renderer.js';
import { LORNA_HOUSEHOLD_TASK, createLornaHousehold, drawLornaHousehold } from '../src/lorna-household.js';
import { claimItem, ownsItem, releaseItem, storeItem } from '../src/item-ownership.js';
import { JAMES_RECRUITMENT } from '../src/james-recruitment.js';
import { DEFAULT_LEVEL_DATA } from '../src/furniture-defaults.js';
import { planPoint } from '../src/house-plan.js';
import { circleTouchesSolid } from '../src/collision-geometry.js';
import { findForcedReturnRoute } from '../src/restricted-wing.js';
import { REVEAL_TIME, FART_EMIT_TIME } from '../src/broichan-actions.js';
import { toleranceForState } from '../src/pressure-model.js';
import { gameHarness } from './lib/game-harness.mjs';
import { drawKissesEnding } from '../src/kisses-ending.js';

const point = (x, y) => ({ x, y });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (actual, expected, message, epsilon = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `${message}: ${actual} versus ${expected}`);

function drawingContext() {
  const operations = [];
  const context = {
    operations, fillStyle: '', strokeStyle: '',
    fill() { operations.push({ kind: 'fill', value: this.fillStyle }); },
    stroke() { operations.push({ kind: 'stroke', value: this.strokeStyle }); },
    fillRect() { operations.push({ kind: 'fill', value: this.fillStyle }); },
    fillText(text) { operations.push({ kind: 'text', value: text }); },
    measureText(text) { return { width: String(text).length * 6 }; },
  };
  return new Proxy(context, { get: (target, key) => key in target ? target[key] : () => {} });
}

{
  const normal = familyScenario('normal', DEFAULT_LEVEL_DATA);
  const qa = familyScenario('qa', DEFAULT_LEVEL_DATA);
  assert.match(normal.pa.relation, /Mistress/);
  assert.match(normal.grandma.relation, /Mistress/);
  assert.match(normal.granny.relation, /Master/);
  assert.match(normal.grandpa.relation, /Master/);
  assert.equal(qa.pa.arrivalSeconds, 0);
  assert.equal(normal.pa.arrivalSeconds, 0);
  assert.equal(normal.grandma.arrivalSeconds, 0);
  assert.equal(normal.pa.arrivalTrigger, 'library-cleared');
  assert.equal(normal.grandma.arrivalTrigger, 'library-cleared');
  assert.equal(normal.fullLoadSeconds, 600);
  assert.equal(normal.granny.arrivalSeconds, 600);
  assert.equal(normal.grandpa.arrivalSeconds, 600.8);
  assert.equal(qa.granny.arrivalSeconds, 85);
  assert.equal(createHouseholdClutter(normal).length, 4);
  for (const setup of [normal, qa]) {
    for (const actor of [setup.pa, setup.grandma]) {
      assert.ok(actor.spawn.x > planPoint(979, 947).x && actor.spawn.x < planPoint(1190, 1030).x
        && actor.spawn.y >= planPoint(979, 947).y && actor.spawn.y < planPoint(1190, 1030).y,
        `${actor.id} must begin in the east boot lobby in both household setups.`);
    }
  }
  assert.equal(qa.paSpeed, normal.paSpeed);
  assert.ok(normal.paSpeed>82,'Grandmaster Pa must now walk faster than the former 82-unit pace.');
  assert.equal(normal.paSpeed,FAMILY_PROTOTYPE.paSpeed);
  assert.equal(normal.hooverSpeed,43,'Hoovering must retain its existing pace.');
  assert.equal(qa.reprieveSeconds, normal.reprieveSeconds);
  assert.deepEqual(createFamily(qa).config.hooverChallenge, createFamily(normal).config.hooverChallenge);
  const qaItems = createFamilyScenarioItems(qa);
  assert.equal(qaItems.length, 2);
  assert.equal(rugItemsRemaining(createFamily(qa), qaItems).length, qaItems.length,
    'Focused work props must be genuinely on the current rug.');
  const rug = DEFAULT_LEVEL_DATA.layers.furniture.find(item => item.id === 'living-rug');
  const moved = {
    ...DEFAULT_LEVEL_DATA,
    layers: { ...DEFAULT_LEVEL_DATA.layers, furniture: DEFAULT_LEVEL_DATA.layers.furniture.map(item =>
      item.id === rug.id ? { ...item, rect: { ...item.rect, x: item.rect.x + 24, y: item.rect.y + 18 } } : item) },
  };
  const movedConfig = familyScenario('qa', moved);
  for (let i = 0; i < qa.hooverPath.length; i += 1) {
    near(movedConfig.hooverPath[i].x - qa.hooverPath[i].x, 24, 'Hoover path follows the applied rug');
    near(movedConfig.hooverPath[i].y - qa.hooverPath[i].y, 18, 'Hoover path follows the applied rug');
  }
  near(movedConfig.pa.waitPoint.x - qa.pa.waitPoint.x, 0, 'Grandmaster Pa remains at the east lobby start');
}

// Ownership uses the same one-owner transitions for Grandmaster Pa, Master and Broichan.
// Exercise every order, including the winner trying to store twice and a loser
// attempting to release another actor's item.
for (const otherId of ['player', 'james']) {
  for (const firstId of ['pa', otherId]) {
    const secondId = firstId === 'pa' ? otherId : 'pa';
    const first = { id: firstId, carryingId: null };
    const second = { id: secondId, carryingId: null };
    const item = { id: 'race-book', type: 'book', state: 'loose', radius: 8,
      position: point(100, 100), ownerId: null, correctStorageId: 'shelf' };
    const shelf = { id: 'shelf', accepts: ['book'], position: point(400, 100), radius: 28 };
    assert.equal(claimItem(first, item, firstId), true);
    assert.equal(claimItem(second, item, secondId), false,
      `${secondId} must not steal an item already carried by ${firstId}.`);
    assert.equal(ownsItem(first, item, firstId), true);
    assert.equal(releaseItem(second, item, secondId, point(0, 0)), false);
    assert.equal(storeItem(first, item, firstId, { ...shelf, id: 'wrong-shelf' }, shelf.position), false);
    assert.equal(storeItem(first, item, firstId, shelf, point(363.99, 100)), false,
      'A carried item must touch its actual storage zone.');
    assert.equal(storeItem(first, item, firstId, shelf, shelf.position), true);
    assert.equal(storeItem(first, item, firstId, shelf, shelf.position), false,
      'A delivery can count only once.');
    assert.equal(item.ownerId, null);
    assert.equal(first.carryingId, null);
    assert.equal(second.carryingId, null);
  }
}

assert.equal(LORNA_HOUSEHOLD_TASK.provisional, true,
  'The visible household activity is an explicitly provisional design choice.');
assert.match(LORNA_HOUSEHOLD_TASK.description, /soup|saucepan/i);
const lorna = createLornaHousehold();
assert.equal(lorna.mode, 'cooking');
const lornaContext = drawingContext();
drawLornaHousehold(lornaContext, { lorna, time: 1 });
assert.ok(lornaContext.operations.some(operation => operation.kind === 'text'
  && /MISTRESS.*COOKING/.test(operation.value)), 'Mistress must have a visible activity label.');
assert.ok(lornaContext.operations.some(operation => operation.kind === 'text'
  && /Soup for the visitors/.test(operation.value)), 'The household task must explain her activity at play scale.');
const movedHob = { id: 'kitchen-west-hob-run', rect: { x: 100, y: 200, width: 40, height: 120 },
  rotationDegrees: 90 };
const movedLorna = createLornaHousehold({ fixedFixtures: [movedHob] });
near(movedLorna.preferredPosition.x, 120, 'Mistress follows the rotated applied hob');
near(movedLorna.preferredPosition.y, 302, 'Mistress stands clear of the rotated hob edge');
near(movedLorna.saucepan.x, 120, 'The saucepan remains on the rotated worktop');
near(movedLorna.saucepan.y, 268, 'The saucepan follows the applied worktop');

{
  const ids = ['pa', 'grandma', 'granny', 'grandpa'];
  assert.equal(new Set(ids.map(familyVisualSignature)).size, 4,
    'The four grandparents need distinguishable greybox identities.');
  assert.notEqual(FAMILY_VISUAL_SIGNATURES.pa.silhouette, FAMILY_VISUAL_SIGNATURES.grandma.silhouette);
  assert.notEqual(FAMILY_VISUAL_SIGNATURES.pa.clothing, FAMILY_VISUAL_SIGNATURES.grandma.clothing);
  const family = { ...createFamily(),
    ...Object.fromEntries(ids.map((id, index) => [id, { id,
      label: id[0].toUpperCase() + id.slice(1), x: 100 + index * 60, y: 100,
      facing: point(1, 0), arrived: true, mode: id === 'grandma' ? 'chatting' : 'waiting' }])) };
  for (const mode of ['off', 'warning', 'operating']) {
    family.hoover.mode = mode;
    const context = drawingContext();
    drawFamily(context, { family, time: 0.5 });
    for (const id of ids) {
      assert.ok(context.operations.some(operation => operation.kind === 'fill'
        && operation.value === FAMILY_VISUAL_SIGNATURES[id].clothing), `${id}'s own palette must be drawn.`);
      assert.ok(context.operations.some(operation => operation.kind === 'text'
        && operation.value.startsWith(id.toUpperCase())), `${id} must have a readable label.`);
    }
    assert.ok(context.operations.some(operation => operation.kind === 'text'
      && operation.value === 'GRANDMA · BUYING TIME'));
    if (mode !== 'off') assert.ok(context.operations.some(operation => operation.kind === 'text'
      && operation.value === (mode === 'warning' ? 'HOOVER STARTING · WAIT FOR THE RING' : 'HOOVER ON · STEP IN TO BARK')),
    'Warning and operation must expose distinct, truthful cues.');
  }
  Object.assign(family.hoover.challenge, { phase: 'recover', miss: 'early', remaining: 0.4 });
  const attacking = drawingContext();
  drawFamily(attacking, { family });
  assert.ok(attacking.operations.some(operation => operation.kind === 'text'
    && operation.value === 'TOO SOON! WAIT FOR BARK'));
  family.pa.arrived = false;
  const absent = drawingContext();
  drawFamily(absent, { family });
  assert.ok(!absent.operations.some(operation => operation.kind === 'text'
    && operation.value.startsWith('GRANDMASTER PA ·')), 'Characters must not render before collision-safe arrival.');
}

// Grandma changes the existing mess-weighted accounting, without replenishing
// tolerance or adding a second loss condition. Partial-frame expiry matters.
{
  const input = { remainingItems: 4, originalItems: 4, originalTime: 120,
    failureThreshold: 8, fullLoadSeconds: 100, currentTolerance: 61, elapsedSeconds: 2 };
  const ordinary = toleranceForState(input);
  const fullReprieve = toleranceForState({ ...input, reprieveSeconds: 2 });
  const partialReprieve = toleranceForState({ ...input, reprieveSeconds: 0.75 });
  near(ordinary.tolerance, 59, 'Ordinary full-load pressure still drains continuously');
  near(fullReprieve.tolerance, 61, 'A conversation preserves rather than restores tolerance');
  near(fullReprieve.drainRate, 0, 'HUD drain is zero during a complete reprieve frame');
  near(partialReprieve.tolerance, 59.75, 'The final part of a reprieve charges only unprotected time');
  near(partialReprieve.chargedSeconds, 1.25, 'Only the bounded protected interval is subtracted');
  assert.equal(toleranceForState({ ...input, currentTolerance: 0.5 }).failed, true);
  assert.equal(toleranceForState({ ...input, currentTolerance: 0.5, reprieveSeconds: 2 }).failed, false);
  assert.equal(toleranceForState({ ...input, currentTolerance: 0, remainingItems: 0 }).failed, false);
  assert.throws(() => toleranceForState({ ...input, reprieveSeconds: -1 }), RangeError);
  assert.throws(() => toleranceForState({ ...input, reprieveSeconds: Infinity }), RangeError);
}

function fixture({ clean = false, solids = [], config: overrides = {} } = {}) {
  const actor = (id, x, y, arrivalSeconds = 0) => ({ id, label: id,
    spawn: point(x, y), waitPoint: point(x, y), facing: point(-1, 0), arrivalSeconds });
  const config = {
    id: 'family-fixture', rug: { x: 160, y: 50, width: 200, height: 150 },
    pa: actor('pa', 100, 100), grandma: actor('grandma', 500, 300),
    granny: actor('granny', 555, 280, 4), grandpa: actor('grandpa', 555, 330, 4),
    paSpeed: 82, visitorSpeed: 70, reprieveSeconds: 15, chatRange: 95,
    hooverWarningSeconds: 3, hooverSpeed: 43,
    hooverPath: [point(180, 100), point(280, 100), point(280, 165), point(180, 165)],
    ...overrides,
  };
  const family = createFamily(config);
  const items = [point(180, 100), point(245, 150)].map((position, index) => ({
    id: `rug-book-${index}`, label: `Book ${index}`, type: 'book', radius: 8,
    correctStorageId: 'shelf', position, state: clean ? 'stored' : 'loose', ownerId: null, required: true,
  }));
  const destinations = [{ id: 'shelf', position: point(440, 100), radius: 30, accepts: ['book'] }];
  const player = { id: 'player', ...point(650, 450), radius: 12, carryingId: null };
  const messages = [];
  const context = { items, destinations, player, solids, dynamicActors: [], pressureRunning: true,
    onMessage: message => messages.push(message) };
  const bounds = { x: 0, y: 0, width: 700, height: 500 };
  context.canStand = (actor, target) => target.x >= actor.radius && target.y >= actor.radius
    && target.x <= bounds.width - actor.radius && target.y <= bounds.height - actor.radius
    && !context.solids.some(solid => circleTouchesSolid(target.x, target.y, actor.radius, solid))
    && [...familyActors(family), ...context.dynamicActors, player].every(other => other.id === actor.id
      || distance(other, target) >= actor.radius + other.radius - 0.001);
  context.canTraverse = (actor, from, to) => {
    const steps = Math.max(1, Math.ceil(distance(from, to) / 2));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      if (!context.canStand(actor, point(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t))) return false;
    }
    return true;
  };
  context.planRoute = (actor, target) => findForcedReturnRoute({ start: actor,
    returnData: { safeReturnPoint: target, navigation: { bounds, cellSize: 12 } },
    isWalkable: candidate => context.canStand(actor, candidate),
    canTraverse: (from, to) => context.canTraverse(actor, from, to),
  });
  const modes = new Set();
  let protectedSeconds = 0;
  const step = (dt = 1 / 60) => {
    const result = updateFamily(family, dt, context);
    modes.add(family.pa.mode);
    protectedSeconds += result.reprieveSeconds;
    assert.ok(result.reprieveSeconds >= 0 && result.reprieveSeconds <= dt + 1e-9);
    assert.ok(protectedSeconds <= 15 + 1e-7, 'The one conversation can protect at most 15 seconds.');
    for (const member of familyActors(family)) assert.ok(context.canStand(member, member),
      `${member.id} moved into a solid or another actor at ${member.x},${member.y}.`);
    for (const item of items.filter(item => item.state === 'carried')) {
      assert.equal([family.pa, player, ...context.dynamicActors]
        .filter(owner => owner.id === item.ownerId && owner.carryingId === item.id).length, 1,
      'Every carried item must have exactly one matching live owner.');
    }
    return result;
  };
  const advance = (seconds, fps = 60) => {
    for (let frame = 0; frame < Math.ceil(seconds * fps); frame += 1) step(1 / fps);
  };
  const until = (predicate, seconds = 60, fps = 60) => {
    for (let frame = 0; frame < seconds * fps && !predicate(); frame += 1) step(1 / fps);
    assert.ok(predicate(), `Family fixture stalled: ${JSON.stringify(family)}`);
  };
  const flash = () => {
    family.pa.facing = point(-1, 0);
    return reactPaToReveal(family, { origin: point(family.pa.x - 50, family.pa.y),
      direction: point(1, 0), player, solids: context.solids });
  };
  return { family, items, destinations, player, config, context, messages, step, advance, until, flash, modes };
}

{
  const test = fixture();
  const { family, config, context } = test;
  assert.equal(familyActors(family).length, 0, 'Absent characters must not collide or render.');
  assert.equal(test.flash(), null, 'An absent Grandmaster Pa cannot be recruited.');
  test.step();
  assert.deepEqual(familyActors(family).map(actor => actor.id), ['pa', 'grandma']);
  assert.ok(config.paSpeed < JAMES_RECRUITMENT.speed && config.paSpeed > 0,
    'The explicit slow-fixture override must remain supported.');
  family.pa.facing = point(-1, 0);
  const reveal = { origin: point(50, 100), direction: point(1, 0), player: test.player, solids: [] };
  assert.equal(canPaSeeReveal(family, reveal), true);
  assert.equal(canPaSeeReveal(family, { ...reveal, direction: point(-1, 0) }), false);
  assert.equal(canPaSeeReveal(family, { ...reveal, origin: point(-400, 100) }), false);
  assert.equal(canPaSeeReveal(family, { ...reveal,
    solids: [{ type: 'rect', x: 75, y: 60, width: 1, height: 80 }] }), false,
  'A wall must block Grandmaster Pa’s attention just as it blocks Master’s.');
  assert.ok(test.flash());
  assert.equal(family.pa.mode, 'reaction');
  assert.equal(test.flash(), null, 'B recruits Grandmaster Pa once; it does not order his next task.');
  test.until(() => family.hoover.mode === 'operating');
  assert.equal(test.items.every(item => item.state === 'stored'), true,
    'Grandmaster Pa must put every rug item in the correct storage before switching the hoover on.');
  assert.equal(family.pa.completedCount, 2);
  assert.ok(test.messages.some(message => /Hoover coming on/.test(message)));
  assert.ok(!test.modes.has('pondering') && !test.modes.has('distracted'),
    'Grandmaster Pa’s reliable work must never enter Master’s authored failures.');
  const dirtyStart = family.elapsed;
  test.until(() => family.hoover.mode === 'finished');
  assert.equal(family.hoover.completedCount, 1);
  const delivered = family.pa.completedCount;
  test.advance(4);
  assert.equal(family.pa.completedCount, delivered, 'Finished work cannot count deliveries twice.');
  assert.equal(family.hoover.completedCount, 1);
  const clean = fixture({ clean: true });
  clean.step(); clean.flash();
  clean.until(() => clean.family.hoover.mode === 'operating');
  assert.ok(clean.family.elapsed < dirtyStart - 4,
    'Clearing the rug before Grandmaster Pa arrives must save meaningful time before hoovering.');
  assert.equal(clean.family.pa.completedCount, 0);
  // A later dropped item resets work rather than letting the hoover pass through it.
  Object.assign(test.items[0], { state: 'loose', ownerId: null, position: point(220, 110) });
  test.step();
  assert.equal(family.hoover.mode, 'off');
  assert.equal(family.pa.mode, 'seeking');
  assert.equal(rugItemsRemaining(family, context.items).length, 1);
}

// Claim races through Grandmaster Pa's actual autonomous selection, rather than only the
// inventory helper: the losing actor must abandon its stale target safely.
for (const otherId of ['james', 'player']) {
  const test = fixture();
  test.step(); test.flash();
  test.until(() => test.family.pa.mode === 'seeking');
  const other = otherId === 'player' ? test.player
    : { id: 'james', x: 620, y: 350, radius: 17, carryingId: null };
  if (otherId === 'james') test.context.dynamicActors.push(other);
  test.family.pa.targetItemId = test.items[0].id;
  assert.equal(claimItem(other, test.items[0], otherId), true);
  test.items[0].position = point(other.x, other.y);
  test.until(() => test.family.pa.completedCount === 1);
  assert.equal(test.items[0].ownerId, otherId);
  assert.equal(other.carryingId, test.items[0].id);
  assert.equal(test.items[1].state, 'stored');
  assert.equal(test.family.pa.completedCount, 1,
    'Grandmaster Pa must only count the item he personally claimed and stored.');
}

{
  const test = fixture();
  Object.assign(test.player, test.config.pa.spawn);
  test.advance(2);
  assert.equal(test.family.pa.arrived, false, 'An occupied entry must defer Grandmaster Pa’s arrival.');
  assert.equal(test.family.pa.waitingForRoute, true);
  Object.assign(test.player, point(650, 450));
  test.step();
  assert.equal(test.family.pa.arrived, true, 'Freeing the entry must allow arrival without a reset.');
  test.flash();
  test.context.solids.push({ type: 'rect', x: 126, y: 0, width: 20, height: 500 });
  test.advance(5);
  assert.equal(test.family.pa.completedCount, 0, 'A fully blocked route must not fake a delivery.');
  assert.equal(test.family.hoover.mode, 'off', 'A blocked rug must not start hoovering.');
  assert.ok(test.family.pa.routeAttempts > 1, 'Blocked movement must actually retry its route.');
  test.context.solids.length = 0;
  test.until(() => test.family.pa.completedCount === 2);
  assert.equal(test.family.pa.recruitmentCount, 1,
    'Removing a route blocker must recover practical work without re-recruiting Grandmaster Pa.');
}

{
  const test = fixture();
  Object.assign(test.player, test.config.grandma.spawn);
  test.step();
  assert.equal(test.family.grandma.arrived, false, 'An occupied lobby spot delays Grandma safely.');
  test.flash();
  Object.assign(test.player, point(650, 450));
  test.step();
  assert.equal(test.family.grandma.arrived, true);
  assert.equal(test.family.grandma.mode, 'helping-lorna',
    'A delayed Grandma still goes to help Mistress after Grandmaster Pa has already been called.');
  assert.equal(test.family.grandma.speech, 'Lorna, what can I do to help?',
    'Grandma addresses Lorna by name when she reaches the kitchen.');
}

{
  const test = fixture({ clean: true });
  test.step(); test.flash();
  test.until(() => test.family.hoover.mode === 'warning');
  const warningStarted = test.family.elapsed;
  const warningRemaining = test.family.hoover.warningRemaining;
  test.advance(warningRemaining - 0.1);
  assert.equal(test.family.hoover.mode, 'warning', 'The visible warning must precede operation for its configured duration.');
  test.until(() => test.family.hoover.mode === 'operating');
  assert.ok(test.family.elapsed - warningStarted >= test.config.hooverWarningSeconds - 1e-6);
  const nozzle = hooverPosition(test.family);
  const candidate = [point(nozzle.x, nozzle.y + 55), point(nozzle.x, nozzle.y - 55), point(nozzle.x + 55, nozzle.y)]
    .find(position => test.context.canStand(test.player, position));
  assert.ok(candidate, 'The test needs a physical attack approach within the operating warning ring.');
  Object.assign(test.player, candidate);
  const sightWall = { type: 'rect', x: (nozzle.x + candidate.x) / 2 - 10,
    y: (nozzle.y + candidate.y) / 2 - 1, width: 20, height: 2 };
  // The first safe fixture approach is south of the head. A narrow barrier
  // between the two circles must block the reaction without moving either.
  test.context.solids.push(sightWall);
  test.step();
  assert.equal(barkAtHoover(test.family, test.player, test.context.solids), false, 'A wall blocks the bark.');
  test.context.solids.pop();
  test.context.playerBusy = true;
  test.step();
  assert.equal(test.family.hoover.challenge.phase, 'idle', 'A protected player receives no bark window.');
  test.context.playerBusy = false;
  test.step();
  assert.equal(test.family.hoover.challenge.phase, 'windup');
  assert.equal(test.family.hoover.challenge.attempts, 0, 'Entering the ring alone leaves the dog free.');
  assert.equal(barkAtHoover(test.family, test.player, test.context.solids), true);
  assert.equal(test.family.hoover.challenge.phase, 'recover', 'An early bark has a brief cost.');
  assert.equal(test.family.hoover.challenge.remaining, HOOVER_CHALLENGE.recoverySeconds);
  assert.equal(test.family.pa.recruitmentCount, 1);
  assert.equal(test.flash(), null, 'The hoover cannot be commanded off by a repeated bum-tache.');
  test.advance(0.5);
  assert.equal(test.family.hoover.challenge.attempts, 1, 'Remaining in the same approach must not retrigger every frame.');
  Object.assign(test.player, point(650, 450));
  test.until(() => !hooverHoldsPlayer(test.family));
  test.until(() => test.family.hoover.mode === 'finished');
}

for (const fps of [30, 60, 120]) {
  const test = fixture();
  test.advance(4.5, fps);
  assert.equal(test.family.reprieveStarted, false, 'Guests cannot be delayed before Grandma is called.');
  test.family.pa.recruited = true;
  test.family.grandma.mode = 'helping-lorna';
  test.family.grandma.facing = point(-1, 0);
  const call = { origin: point(test.family.grandma.x - 50, test.family.grandma.y),
    direction: point(1, 0), player: test.player, solids: [] };
  assert.ok(reactGrandmaToReveal(test.family, call));
  assert.equal(reactGrandmaToReveal(test.family, call), null, 'A second call cannot renew Grandma’s visit.');
  test.until(() => test.family.reprieveStarted, 2, fps);
  assert.equal(test.family.grandma.mode, 'chatting');
  test.advance(3.1, fps);
  assert.match(test.family.granny.speech, /hills from the plane/);
  test.advance(4, fps);
  assert.match(test.family.grandpa.speech, /suitcase/);
  test.advance(9, fps);
  near(test.family.reprieveUsed, 15, 'The bounded conversation is frame-rate independent', 1e-6);
  near(test.family.reprieveRemaining, 0, 'The delay runs out once');
  assert.equal(test.family.conversationComplete, true);
  const used = test.family.reprieveUsed;
  test.flash(); test.advance(5, fps);
  near(test.family.reprieveUsed, used, 'Recruitment and continued proximity cannot renew Grandma’s delay');
  assert.equal(test.step(30).reprieveSeconds, 0, 'A late long frame cannot recreate spent reprieve time.');
}
for (const fps of [30, 60, 120]) {
  const test = fixture({ config: { endsOnGuestEntry: true } });
  const doorLines = [];
  test.context.onEntryWarning = line => doorLines.push(line);
  test.advance(1, fps);
  test.family.pa.recruited = true;
  test.family.grandma.mode = 'helping-lorna';
  test.family.grandma.facing = point(-1, 0);
  const call = { origin: point(test.family.grandma.x - 50, test.family.grandma.y),
    direction: point(1, 0), player: test.player, solids: [] };
  assert.equal(reactGrandmaToReveal(test.family, call), null, 'Before the taxi arrives, a call leaves Grandma available.');
  assert.equal(test.family.grandma.calledForGuests, false);
  test.until(() => test.family.guestPhase === 'entrance', 5, fps);
  assert.ok(reactGrandmaToReveal(test.family, call));
  test.until(() => test.family.reprieveStarted, 2, fps);
  const pausedChat = { time: test.family.visitorElapsed, used: test.family.reprieveUsed,
    entry: test.family.entryRemaining, remaining: test.family.reprieveRemaining };
  test.context.pressureRunning = false;
  test.advance(20, fps);
  near(test.family.visitorElapsed, pausedChat.time, 'Practice freezes the visitor clock');
  near(test.family.reprieveUsed, pausedChat.used, 'Practice cannot spend Grandma’s pressure protection');
  near(test.family.reprieveRemaining, pausedChat.remaining, 'Practice preserves the remaining bounded reprieve');
  assert.equal(test.family.guestPhase, 'entrance');
  test.context.pressureRunning = true;
  test.advance(14, fps);
  near(test.family.entryRemaining, pausedChat.entry, 'The entry clock pauses throughout the conversation.');
  test.until(() => test.family.conversationComplete, 2, fps);
  near(test.family.reprieveUsed, 15, 'The actual conversation protects exactly the bounded period', 1e-6);
  assert.deepEqual(doorLines, [], 'The taxi and the conversation both precede Grandpa’s cue.');
  test.until(() => test.family.entryRemaining < 4.5, 30, fps);
  test.context.pressureRunning = false;
  test.advance(5, fps);
  assert.deepEqual(doorLines, [], 'Grandpa waits while entry is frozen.');
  test.context.pressureRunning = true;
  test.until(() => doorLines.length, 1, fps);
  assert.equal(test.family.guestPhase, 'entrance');
  near(test.family.entryRemaining, 4, 'Grandpa warns four active seconds before entry', 1/fps);
  assert.equal(test.family.grandpa.speech, GRANDPA_ENTRY_LINE);
  test.until(() => test.family.guestPhase === 'inside', 5, fps);
  assert.deepEqual(doorLines, [GRANDPA_ENTRY_LINE]);
  assert.ok(test.family.visitorElapsed >= 4 + 30 + 15 - 1/fps, 'The taxi stop and the conversation both precede entry.');
  assert.equal(reactGrandmaToReveal(test.family, call), null, 'A later call cannot repeat the delay.');
}
{
  const test = fixture();
  test.family.grandma.calledForGuests = true;
  test.until(() => test.family.reprieveStarted);
  const used = test.family.reprieveUsed;
  test.context.solids.push({ type: 'rect', x: 526, y: 270, width: 2, height: 70 });
  assert.equal(test.step().reprieveSeconds, 0, 'A wall cutting off the guests immediately ends protection.');
  assert.equal(test.family.conversationComplete, true);
  const after = test.family.entryRemaining;
  test.context.solids.pop();
  test.advance(1);
  near(test.family.entryRemaining, after - 1, 'Entry resumes when the conversation is cut short.');
  near(test.family.reprieveUsed, used, 'Restoring sight cannot start a second chat.');
}
{
  const test = fixture({ config: { reprieveSeconds: 300 } });
  test.family.grandma.calledForGuests = true;
  test.until(() => test.family.reprieveStarted);
  const result = test.step(30);
  assert.ok(result.reprieveSeconds <= 15);
  near(test.family.reprieveUsed, 15, 'Even oversized configuration/frames cannot create an unlimited delay');
}

console.log('Grandma/Grandmaster Pa module PASS: distinct visible characters and Mistress task; shared ownership races; reliable configurable rug clearing; warning, hoover, attack; blocked arrival/routes; bounded pressure reprieve at 30/60/120 fps.');

function assertActiveCast(game) {
  assert.ok(game.run('Boolean(state.family && state.james && state.girls && state.cats && state.lorna)'));
  assert.deepEqual(game.json('state.girls.girls.map(girl=>girl.id).sort()'), ['elizabeth', 'julia', 'lucy']);
  assert.equal(game.run('state.cats.cats.length'), 3);
  assert.equal(game.run('state.lorna.task.provisional'), true);
}

// Measure both production speeds through real family movement. The synthetic
// room keeps routes straight so arrival, pauses and actor congestion cannot
// masquerade as a speed change. Custom older fixture speeds remain overrides.
for (const fps of [30, 60, 120]) {
  const config = { ...familyScenario('normal'),
    pa: { spawn: point(100,100), waitPoint: point(500,100), arrivalSeconds: 0 },
    grandma: { arrivalSeconds: 10000 }, granny: { arrivalSeconds: 10000 }, grandpa: { arrivalSeconds: 10000 },
    hooverPath: [point(500,100)],
  };
  const family = createFamily(config);
  Object.assign(family.pa,{arrived:true,mode:'arriving'});
  const context = { player:point(1000,1000),items:[],destinations:[],pressureRunning:false,
    canStand:()=>true,planRoute:(_actor,target)=>[{...target}] };
  for(let frame=0;frame<fps;frame++) updateFamily(family,1/fps,context);
  near(family.pa.x-100,140,`${fps} fps: Grandmaster Pa's unobstructed walking speed`);
  Object.assign(family.pa,{x:100,y:100,recruited:true,mode:'hoovering',route:[],routeTarget:null,approachTarget:null});
  family.hoover.mode='operating';
  for(let frame=0;frame<fps;frame++) updateFamily(family,1/fps,context);
  near(family.pa.x-100,43,`${fps} fps: operating hoover keeps its previous speed`);
}

// Run the real update loop, auditing every family movement against the live
// accepted-layout solids and every other actor. Independently recompute each
// frame of tolerance from actual remaining work and the reprieve consumed.
function advanceChecked(game, seconds, fps = 30) {
  const result = game.json(`(() => {
    let failure=null, sawCatOuting=false;
    const dt=${1 / fps};
    for(let frame=0;frame<${Math.ceil(seconds * fps)};frame+=1){
      const beforeTolerance=state.tolerance, beforeUsed=state.family.reprieveUsed;
      const timerRunning=tuning.lornaEnabled&&!state.debugTimerFrozen;
      update(dt);
      sawCatOuting ||= state.cats.cats.some(cat=>cat.surface==='floor');
      for(const actor of [...familyActors(state.family),state.lorna]){
        const blocker=dynamicBlockerAt(actor,actor);
        if(hitsSolid(actor.x,actor.y,actor.radius)||!hasFloorAt(actor.x,actor.y,12)||blocker){
          failure={kind:'collision',id:actor.id,mode:actor.mode,x:actor.x,y:actor.y,blocker:blocker?.id};break;
        }
      }
      if(failure)break;
      for(const item of state.looseItems.filter(item=>item.state==='carried')){
        const owners=[state.player,state.james,state.family.pa].filter(actor=>actor?.id===item.ownerId&&actor.carryingId===item.id);
        if(owners.length!==1){failure={kind:'ownership',item:item.id,owner:item.ownerId};break;}
      }
      if(failure)break;
      if(state.status!=='playing'){failure={kind:'unexpected-end',status:state.status};break;}
      const protectedTime=timerRunning?state.family.reprieveUsed-beforeUsed:0;
      const charged=timerRunning?Math.max(0,dt-protectedTime):0;
      const originalWork=state.originalItemCount+1+(state.furnitureRestoration?.jobs.length??0);
      const fraction=Math.min(1,Math.max(0,remainingObjectives()/originalWork));
      const expected=Math.max(0,beforeTolerance-fraction*100/state.toleranceFullLoadSeconds*charged);
      if(Math.abs(expected-state.tolerance)>1e-7){failure={kind:'pressure',expected,actual:state.tolerance};break;}
    }
    return {failure,sawCatOuting,elapsed:state.family.elapsed,paMode:state.family.pa.mode};
  })()`);
  assert.equal(result.failure, null, `Real mixed-cast frame failed: ${JSON.stringify(result.failure)}`);
  return result;
}

const normal = await gameHarness('');
// Imported actor modules otherwise use native Math.random rather than the
// harness's deterministic generator, making this arrival fixture intermittent.
normal.run('state.girls.random=Math.random; state.cats.random=Math.random');
assertActiveCast(normal);
assert.equal(normal.run('state.timeLeft'), 600, 'Ordinary play starts with ten minutes.');
assert.equal(normal.run('state.toleranceFullLoadSeconds'), 600, 'Mistress gives the same budget at full mess.');
assert.equal(normal.run('state.family.config.granny.arrivalSeconds'), 600, 'The scheduled taxi uses the ten-minute budget.');
assert.equal(normal.element('#guest-entry-clock').hidden, false, 'The taxi clock is visible from the opening.');
assert.equal(normal.element('#guest-entry-time').textContent, '10:00');
assert.equal(normal.element('#guest-clock-label').textContent, 'Airport taxi arrives in');
assert.deepEqual(normal.json('requiredItems().filter(item=>!item.playerOnly).map(item=>item.id).sort()'),
  ['house-atlas', 'house-slipper', 'house-storybook', 'house-teacup',
    'loose-mug', 'loose-paperback'],
  'Ordinary play omits the bedroom towel and the shoe under the sofa.');
assert.equal(normal.run('requiredItems().length'), 7,
  'The later retrieval contributes one additional required object.');
assert.equal(normal.run('requiredItems().find(item=>item.playerOnly).state'), 'misplaced',
  'Grandmaster Pa’s retrieval starts dormant rather than bypassing the opening missions.');
assert.equal(normal.run('state.originalItemCount'), 20,
  'Ordinary play includes twelve library blocks, six household props, the spill and the retrieval object.');
assert.equal(normal.run('state.furnitureRestoration.jobs.length'), 6,
  'Ordinary play adds six furniture restoration jobs to the existing household cast.');
assert.equal(normal.run('remainingObjectives()'), 27,
  'The seven required props, twelve library blocks, spill, rug and six furniture jobs enter the same pressure system.');
assert.equal(normal.run('state.girls.girls.every(girl=>girl.mode==="mischief")'), true,
  'All three girls begin roaming with the Lego packed away.');
assert.equal(normal.run('state.girls.legoStage'), 'packed');
assert.equal(normal.run('state.girls.lego.length'), 12);
assert.equal(normal.run('rugItemsRemaining(state.family,state.looseItems).length'), 5,
  'Ordinary Grandmaster Pa must have useful real rug work, not only a scenario-specific implementation.');
normal.until('state.status === "playing"', 20);
normal.run('tuning.lornaEnabled=true');
advanceChecked(normal, 1);
assert.equal(normal.run('state.family.pa.arrived'), false,
  'Grandma and Grandmaster Pa must not appear at the start of ordinary play.');
assert.ok(normal.run('state.tolerance<100'), 'Ordinary configured family play must use live pressure.');
{
  const lego = await gameHarness('?stage=lego');
  const clock = lego.element('#guest-entry-clock'), time = lego.element('#guest-entry-time');
  const start = lego.element('#guest-clock-start');
  assert.equal(clock.hidden, false);
  assert.equal(clock.dataset.state, 'paused');
  lego.advance(2);
  lego.run('updateHud()');
  assert.equal(time.textContent, '10:00', 'Practice displays the time without spending it.');
  start.listeners.click();
  assert.equal(clock.dataset.state, 'running');
  assert.equal(start.hidden, true);
  lego.run('state.family.visitorElapsed = 210;');
  lego.advance(1);
  lego.run('updateHud()');
  assert.equal(lego.run('state.status'), 'playing');
  assert.equal(lego.run('state.family.guestPhase'), 'travelling', 'The old taxi deadline must not end the Lego chapter.');
  assert.equal(time.textContent, '6:29', 'The visible Lego countdown follows the running taxi clock.');
  lego.run('setControlsOpen(true)');
  lego.advance(2);
  lego.run('setControlsOpen(false)');
  assert.equal(time.textContent, '6:29', 'Controls pause the same countdown.');
  lego.run('state.family.visitorElapsed = 599.9');
  lego.advance(0.05);
  assert.equal(lego.run('state.family.granny.arrived'), false);
  lego.advance(0.9);
  lego.run('updateHud()');
  assert.equal(lego.run('state.family.guestPhase'), 'entrance', 'The scheduled taxi arrives after ten active minutes.');
  assert.equal(lego.run('state.status'), 'playing', 'The taxi still gives the player a chance to tidy.');
  assert.equal(time.textContent, '0:30');
  assert.equal(lego.element('#guest-clock-label').textContent, 'Guests come inside in');
  lego.run('resetGame()');
  assert.equal(time.textContent, '10:00');
}
normal.run('state.timeLeft=0');
advanceChecked(normal, 0.1);
assert.equal(normal.run('state.status'), 'playing', 'An elapsed arrival horizon must not become a second failure clock.');
normal.advance(38.5, 30);
assert.equal(normal.run('state.family.pa.arrived'), false, 'Ordinary Grandmaster Pa waits for the library task.');
normal.advance(1, 30);
assert.equal(normal.run('state.family.pa.arrived||state.family.grandma.arrived'), false,
  'Elapsed time alone cannot bring the parents in before the library task.');
normal.run(`for(const id of state.livingRoomMission.itemIds)state.looseItems.find(item=>item.id===id).state='stored';
  for(const job of state.furnitureRestoration.jobs)if(!restoreMissionFurniture(job,state.james))throw new Error('Blocked family-arrival fixture');
  updateMission(0)`);
normal.until('state.girls.legoStage==="out"', 60);
assert.equal(normal.run('state.status'), 'playing', 'The physical Lego handoff continues without a camera pause.');
assert.equal(normal.run('state.cameraCue'), null);
// Seed completed prior Stilton work for this family-arrival fixture. This
// does not read/skip panels or grant the Grandmaster Pa recruitment exercised below.
normal.run(`state.girls.lego.forEach(piece=>{piece.tidy=true});
  Object.assign(state.legoChapter,{phase:'complete',currentSubtaskId:null,fartUnlocked:true});
  state.girls.fartUnlocked=true;updateMission(0)`);
advanceChecked(normal, 1);
assert.equal(normal.run('state.family.pa.arrived&&state.family.grandma.arrived'), true,
  'Both parents physically appear when living-room and library work is complete.');

const qa = await gameHarness('?scenario=grandma-pa');
qa.run('state.family.config.endsOnGuestEntry=false');
assertActiveCast(qa);
assert.equal(qa.run('tuning.lornaEnabled'), true, 'The inspection must expose pressure without changing Controls.');
assert.equal(qa.run('state.family.config.id'), 'grandma-pa');
assert.equal(qa.run('state.debugTimerFrozen'), false);
assert.ok(qa.run('state.looseItems.some(item=>item.id.startsWith("family-"))'));
advanceChecked(qa, 8);
assert.equal(qa.run('state.family.pa.arrived'), true);
assert.equal(qa.run('state.family.grandma.arrived'), true);
assert.equal(qa.run('state.family.granny.arrived'), false);
const pausedSnapshot = qa.json('({family:state.family,cats:state.cats,girls:state.girls,james:state.james,tolerance:state.tolerance})');
qa.run('controlsPanel.hidden=false');
qa.advance(2);
assert.deepEqual(qa.json('({family:state.family,cats:state.cats,girls:state.girls,james:state.james,tolerance:state.tolerance})'), pausedSnapshot,
  'Controls must freeze actors, arrival, work, attack, conversation and pressure together.');
qa.run('controlsPanel.hidden=true');
qa.key('b');
qa.advance(REVEAL_TIME / 2);
assert.equal(qa.run('state.family.pa.recruited'), false, 'B cannot recruit before its visible reveal.');
qa.advance(REVEAL_TIME / 2 + 0.02);
assert.equal(qa.run('state.family.pa.recruited'), true, 'The real correctly aimed B input must recruit Grandmaster Pa.');
assert.equal(qa.run('state.family.grandma.speech'), 'I’ll help Lorna while you get on with that.');
qa.keyUp('b');
advanceChecked(qa, 37);
assert.ok(qa.run('state.family.pa.completedCount>=1'), 'Grandmaster Pa must genuinely deliver rug items through the real shared inventory.');
assert.equal(qa.run('state.family.grandma.mode'), 'helping-lorna',
  'Grandma must leave the only entrance and help Mistress in the kitchen after Grandmaster Pa is called.');
assert.equal(qa.run('state.family.reprieveStarted'), false,
  'The airport taxi alone cannot trigger Grandma’s delay before Broichan calls her.');
assert.equal(qa.run(`(() => {
  const grandma=state.family.grandma;
  const candidate={x:grandma.x+15,y:grandma.y+56};
  if(!canStandAt(candidate.x,candidate.y,state.player.radius))return false;
  Object.assign(state.player,candidate,{facing:{x:-0.26,y:-0.96},velocity:{x:0,y:0},action:null});
  return true;
})()`), true, 'Broichan needs a collision-clear kitchen position from which to call Grandma.');
qa.key('b'); qa.advance(REVEAL_TIME + 0.04); qa.keyUp('b');
assert.equal(qa.run('state.family.grandma.calledForGuests'), false,
  'A real early bum-tache in the kitchen leaves Grandma available for the arriving guests.');
assert.ok(qa.run('state.cats.cats.some(cat=>cat.activityCount>0)'),
  'The deterministic snapshot must include real cat activity, not only initial placements.');
const runtimeSnapshot = game => game.json('({family:state.family,cats:state.cats,girls:state.girls,james:state.james,lorna:state.lorna,items:state.looseItems,tolerance:state.tolerance})');
const firstTrace = runtimeSnapshot(qa);
qa.key('r', { shiftKey: true });
qa.run('state.family.config.endsOnGuestEntry=false');
advanceChecked(qa, 8);
qa.key('b'); qa.advance(REVEAL_TIME / 2); qa.advance(REVEAL_TIME / 2 + 0.02); qa.keyUp('b');
advanceChecked(qa, 37);
qa.run(`(() => {const grandma=state.family.grandma;
  Object.assign(state.player,{x:grandma.x+15,y:grandma.y+56,facing:{x:-0.26,y:-0.96},velocity:{x:0,y:0},action:null});})()`);
qa.key('b'); qa.advance(REVEAL_TIME + 0.04); qa.keyUp('b');
assert.deepEqual(runtimeSnapshot(qa), firstTrace,
  'Restarting QA must reproduce family, Master, all girls, all cats, items and pressure after real autonomous work.');

for (let batch = 0; batch < 60 && qa.run('state.family.hoover.mode') !== 'operating'; batch += 1) advanceChecked(qa, 1);
assert.equal(qa.run('state.family.hoover.mode'), 'operating');
assert.equal(qa.run('rugItemsRemaining(state.family,state.looseItems).length'), 0);
assert.equal(qa.run('state.family.pa.completedCount'), 4);
assert.equal(qa.run('state.family.pa.carryingId'), null);
assert.equal(qa.run('state.family.milestones.warned'), true);
const attackPlacement = qa.run(`(() => {
  const nozzle=state.family.hoover.position;
  for(let i=0;i<32;i+=1){
    const angle=i*Math.PI*2/32, candidate={x:nozzle.x+Math.cos(angle)*55,y:nozzle.y+Math.sin(angle)*55};
    if(canStandAt(candidate.x,candidate.y,state.player.radius)){
      Object.assign(state.player,candidate,{velocity:{x:0,y:0},action:null,impactRecovery:0});return true;
    }
  }return false;
})()`);
assert.equal(attackPlacement, true, 'The real hoover needs a physically clear approach to inspect Broichan’s reaction.');
advanceChecked(qa, 1 / 30);
assert.equal(qa.run('state.family.hoover.challenge.phase'), 'windup');
qa.key('v'); qa.keyUp('v');
assert.equal(qa.run('state.family.hoover.challenge.phase'), 'recover');
const attackStart = qa.json('({x:state.player.x,y:state.player.y,tolerance:state.tolerance})');
qa.key('d'); qa.key('b');
advanceChecked(qa, 0.5);
qa.keyUp('d'); qa.keyUp('b');
near(qa.run('state.player.x'), attackStart.x, 'Attacking the hoover consumes actual movement time');
near(qa.run('state.player.y'), attackStart.y, 'Hoover attack keeps Broichan occupied');
assert.equal(qa.run('state.player.action'), null, 'An occupied Broichan cannot use B to command the hoover.');
assert.ok(qa.run('state.tolerance') < attackStart.tolerance,
  `Useful time lost to the hoover still charges the one pressure model: ${JSON.stringify({start:attackStart.tolerance,end:qa.run('state.tolerance'),reprieve:qa.run('state.family.reprieveUsed'),elapsed:qa.run('state.family.elapsed')})}`);
qa.until('state.family.guestPhase==="entrance"', 90, 30);
qa.run(`{const grandma=state.family.grandma;
  Object.assign(state.player,{x:grandma.x+15,y:grandma.y+56,facing:{x:-0.26,y:-0.96},velocity:{x:0,y:0},action:null});}`);
qa.key('b'); qa.advance(REVEAL_TIME + 0.05); qa.keyUp('b');
assert.equal(qa.run('state.family.grandma.calledForGuests'), true);
for (let i=0; i<60 && qa.run('state.family.reprieveUsed') < 15-1e-8; i++) advanceChecked(qa, 0.5);
for (let batch = 0; batch < 35 && !qa.run('state.family.conversationComplete&&state.family.hoover.mode==="finished"'); batch += 1) advanceChecked(qa, 1);
assert.equal(qa.run('state.family.hoover.mode'), 'finished');
assert.equal(qa.run('state.family.conversationComplete'), true);
near(qa.run('state.family.reprieveUsed'), 15, 'The real entrance chat buys the promised bounded reprieve', 1e-6);
const afterChat = qa.run('state.tolerance');
advanceChecked(qa, 0.2);
assert.ok(qa.run('state.tolerance') < afterChat, 'Mess-driven pressure resumes when Grandma finishes chatting.');
qa.run('updateHud()');
assert.equal(qa.element('#family-readout').dataset.hoover, 'finished');
assert.match(qa.element('#family-readout').textContent, /Mistress’s parents/);
assert.match(qa.element('#family-readout').textContent, /Airport taxi here|Granny and Grandpa have come inside/);

console.log('Grandma/Grandmaster Pa runtime PASS: later ordinary arrival, revised household objectives and live all-cast pressure; real B timing; collision/ownership audit; deterministic reset after work; warning and time-costing attack; bounded inspection conversation; pause and HUD.');

// Compose the existing reading encounter with the ordinary family systems by
// configuration. This is deliberately a test assembly, not a new level/route.
const combined = await gameHarness('?scenario=grandma-pa');
combined.run('state.family.config.endsOnGuestEntry=false');
combined.run(`(() => {
  const config={...buildGirlsConfig('reading'),random:seededCatRandom(481)};
  state.girls=createGirlsEncounter(config);
  state.originalItemCount+=legoRemaining(state.girls)+roomItemsRemaining(state.girls);
  state.toleranceThreshold=Math.max(state.toleranceThreshold,state.originalItemCount+2);
  Object.assign(state.player,config.playerSpawn,{facing:{...config.playerFacing},velocity:{x:0,y:0}});
})()`);
assertActiveCast(combined);
assert.equal(combined.run('legoRemaining(state.girls)'), 12);
assert.equal(combined.run('roomItemsRemaining(state.girls)'), 10);
assert.equal(combined.run('remainingObjectives()'), 31,
  'The shared objective must count ordinary items, rug, Lego and room work when assembled together.');
combined.key('f');
combined.advance(FART_EMIT_TIME + 0.04);
combined.keyUp('f');
assert.equal(combined.run('state.girls.girls.every(girl=>girl.mode==="reacting")'), true,
  'The real F interaction must still reach all three girls with family, Master and all cats active.');
advanceChecked(combined, 14);
assert.equal(combined.run('state.girls.girls.every(girl=>girl.leftPlayArea)'), true,
  'All three girls must actually leave the play area after their visible reaction.');
assert.ok(combined.run('roomItemsRemaining(state.girls)<10'),
  'The full mixed cast must still let the girls reach bedrooms and reduce the tidy objective.');
assert.equal(combined.run('state.family.pa.arrived'), true);

// Reposition only test inputs; Grandmaster Pa still reacts through the same actual B path.
combined.run('Object.assign(state.player,state.family.config.playerSpawn,{facing:{...state.family.config.playerFacing},velocity:{x:0,y:0},action:null})');
advanceChecked(combined, 0.1);
combined.key('b'); combined.advance(REVEAL_TIME + 0.04); combined.keyUp('b');
assert.equal(combined.run('state.family.pa.recruited'), true);
combined.run(`state.james.recruited=true;state.james.mode='seeking';
  state.james.config.random=()=>0.9;state.james.config.positionRandom=()=>0.9`);
advanceChecked(combined, 2);

// Real held T and real visible-tail contact must work while both helpers work.
const tailSetup = combined.run(`(() => {
  const piece=state.girls.lego[0];
  for(let i=0;i<32;i+=1){
    const angle=i*Math.PI*2/32;
    const candidate={x:piece.x+Math.cos(angle)*34,y:piece.y+Math.sin(angle)*34};
    if(canStandAt(candidate.x,candidate.y,state.player.radius)){
      Object.assign(state.player,candidate,{facing:{x:Math.cos(angle),y:Math.sin(angle)},velocity:{x:0,y:0},action:null});
      return true;
    }
  }return false;
})()`);
assert.equal(tailSetup, true);
combined.key('t');
advanceChecked(combined, 0.5);
const tailContact = combined.run(`(() => {
  const tail=sweepTailGeometry(state.player,actionPose(state.player.action),state.animationTime);
  const contact=tail.arc.find(point=>!hitsSolid(point.x,point.y,state.girls.lego[0].radius));
  if(!contact)return false;
  Object.assign(state.girls.lego[0],contact,{scoot:null});return true;
})()`);
assert.equal(tailContact, true);
const beforeSweep = combined.json('({x:state.girls.lego[0].x,y:state.girls.lego[0].y})');
advanceChecked(combined, 0.2);
combined.keyUp('t');
const afterSweep = combined.json('({x:state.girls.lego[0].x,y:state.girls.lego[0].y})');
assert.ok(distance(beforeSweep, afterSweep) > 0,
  'Physical Lego sweeping must stay active while Grandmaster Pa and Master independently tidy.');
assert.ok(combined.run('legoRemaining(state.girls)') > 0,
  'The physical sweep should leave Lego for the Lucy-call prerequisite check.');
combined.run('state.girls.lego.forEach(piece=>{piece.tidy=true})');

const selectedCat = combined.run(`(() => {
  const cat=state.cats.cats.find(cat=>cat.id==='reading-room-cat');
  for(let i=0;i<48;i+=1){
    const angle=i*Math.PI*2/48;
    const candidate={x:cat.x+Math.cos(angle)*62,y:cat.y+Math.sin(angle)*62};
    if(canStandAt(candidate.x,candidate.y,state.player.radius)
        &&lucyCallAvailability(state.girls,state.cats,candidate).status==='available'){
      Object.assign(state.player,candidate,{velocity:{x:0,y:0},action:null});return cat.id;
    }
  }return null;
})()`);
assert.equal(selectedCat, 'reading-room-cat');
combined.key('c');
advanceChecked(combined, 0.9);
combined.keyUp('c');
assert.equal(combined.run('state.girls.lucyCall?.targetCatId'
  + '??state.girls.girls.find(girl=>girl.id==="lucy").catTask?.targetCatId'), selectedCat,
  'The real held-C call must retain its selected cat while the shared route search is pending.');
for (let batch = 0; batch < 150 && combined.run('state.girls.girls.find(girl=>girl.id==="lucy").catTask?.targetCatId') !== selectedCat; batch += 1) {
  advanceChecked(combined, 0.1);
}
assert.equal(combined.run('state.girls.girls.find(girl=>girl.id==="lucy").catTask?.targetCatId'), selectedCat,
  'The real held-C call must lock Dusky after Lego clears while family, Master and bedroom work coexist.');
combined.run('Object.assign(state.player,state.family.config.playerSpawn,{velocity:{x:0,y:0},action:null})');
for (let batch = 0; batch < 25 && !combined.run('state.cats.cats.find(cat=>cat.id==="reading-room-cat").carriedBy'); batch += 1) {
  advanceChecked(combined, 1);
}
assert.ok(combined.run('state.cats.cats.find(cat=>cat.id==="reading-room-cat").carriedBy'
  + '||state.cats.cats.find(cat=>cat.id==="reading-room-cat").mode==="cuddling-in-room"'),
  'Lucy must physically reach and pick up the locked cat in the full mixed cast.');
for (let batch=0;batch<35 && !combined.run('state.family.pa.completedCount+state.james.completedCount>0');batch+=1) {
  advanceChecked(combined, 1);
}
assert.ok(combined.run('state.family.pa.completedCount+state.james.completedCount>0'));
assert.ok(combined.run('roomItemsRemaining(state.girls)<10'));
assert.equal(combined.run('state.status'), 'playing', 'Unfinished Lego must keep the shared tidy objective open.');

// A nearby girl would ordinarily cuddle Broichan. The same configuration must
// defer that start while his hoover reaction already owns the movement lock.
combined.until("state.family.hoover.mode==='operating'", 100, 30);
combined.run(`{
  const nozzle=state.family.hoover.position;
  const approach=nearbyClearPoint({x:nozzle.x,y:nozzle.y+46},p=>canStandAt(p.x,p.y,state.player.radius)
    && Math.hypot(p.x-nozzle.x,p.y-nozzle.y)<65 && !isSightBlocked(p,nozzle,solids));
  if(!approach) throw new Error('No clear place beside the nozzle.');
  Object.assign(state.player,approach,{action:null,velocity:{x:0,y:0}});
}`);
combined.until("state.family.hoover.challenge.phase==='windup'", 1);
combined.key('v'); combined.keyUp('v');
assert.equal(combined.run('state.family.hoover.challenge.phase'), 'recover');
const cuddlePlacement = combined.run(`(() => {
  const girl=state.girls.girls.find(candidate=>candidate.id==='elizabeth');
  for(let i=0;i<48;i+=1){
    const angle=i*Math.PI*2/48;
    const candidate={x:state.player.x+Math.cos(angle)*30,y:state.player.y+Math.sin(angle)*30};
    if(canAutonomousStand(girl,candidate)){
      Object.assign(girl,candidate,{mode:'mischief',leftPlayArea:false,roamActivityRemaining:99,wanderPause:99});
      return true;
    }
  }return false;
})()`);
assert.equal(cuddlePlacement, true);
advanceChecked(combined, 0.1);
assert.equal(combined.run('state.girls.cuddledBy'), null,
  'Girls must not begin a cuddle during Broichan’s existing hoover attack.');
advanceChecked(combined, 0.65);
assert.equal(combined.run('state.girls.cuddledBy'), 'elizabeth',
  'The exact same close approach must remain eligible once the attack lock ends.');

console.log('Grandma/Grandmaster Pa combined-config PASS: real F, bedroom progress, T with physical Lego, held-C Lucy pickup, Master/Grandmaster Pa item work, live pressure and reciprocal cuddle/hoover locking in one shared update loop.');

// Later roaming mess must grow the existing objective safely even when adding
// one item would meet the old pressure threshold (28 loose/Lego/room tasks,
// one pending rug task, threshold 30). Exercise the production drop callback.
const growing = await gameHarness('?scenario=grandma-pa');
growing.run('state.family.config.endsOnGuestEntry=false');
growing.run(`(() => {
  const previousGirlsWork=legoRemaining(state.girls)+roomItemsRemaining(state.girls);
  state.girls=createGirlsEncounter({...buildGirlsConfig('reading'),random:seededCatRandom(715)});
  state.originalItemCount+=legoRemaining(state.girls)+roomItemsRemaining(state.girls)-previousGirlsWork;
  state.toleranceThreshold=32;
  state.tolerance=67;
})()`);
assert.equal(growing.run('state.originalItemCount'), 30);
assert.equal(growing.run('remainingObjectives()'), 31);
const originalHorizon = growing.run('state.toleranceFullLoadSeconds');
for (const [index, id] of ['elizabeth', 'julia', 'lucy'].entries()) {
  const before = growing.json('({tolerance:state.tolerance,required:requiredItems().length,remaining:remainingObjectives()})');
  growing.run(`addGirlMess(state.girls.girls.find(girl=>girl.id===${JSON.stringify(id)}),${index + 1})`);
  assert.equal(growing.run('requiredItems().length'), before.required + 1,
    `${id}'s later dropped item must enter the shared inventory exactly once.`);
  assert.equal(growing.run('remainingObjectives()'), before.remaining + 1,
    `${id}'s dropped item must add exactly one unfinished work unit.`);
  assert.equal(growing.run('state.originalItemCount'), 31 + index);
  assert.ok(growing.run('state.toleranceThreshold>state.originalItemCount+1'),
    'The pressure threshold must remain valid including the pending rug task.');
  near(growing.run('state.tolerance'), before.tolerance,
    'Adding mess must not replenish already-spent tolerance');
  near(growing.run('state.toleranceFullLoadSeconds'), originalHorizon,
    'Growing work must preserve the established full-load pressure horizon');
  assert.doesNotThrow(() => advanceChecked(growing, 1 / 30),
    'The live pressure update must not throw when new work reaches the old threshold.');
  assert.equal(growing.run('remainingObjectives()'), 32 + index);
  assert.ok(growing.run('state.tolerance') < before.tolerance,
    'Live pressure must continue draining after the later drop.');
}
console.log('Grandma/Grandmaster Pa later-mess PASS: all three real drop callbacks grow mixed-cast work past the old threshold without a crash, pressure recharge or horizon change.');

// Static navigation samples may be cached for the crowded house, but Apply
// must invalidate them. An actually moved solid must change walkability.
const edited = await gameHarness('');
const appliedWalkability = edited.json(`(() => {
  const actor={id:'cache-probe',radius:17};
  const rug=state.family.config.rug;
  let candidate=null;
  for(let x=Math.ceil((rug.x+30)/3)*3;x<rug.x+rug.width-30&&!candidate;x+=12){
    for(let y=Math.ceil((rug.y+30)/3)*3;y<rug.y+rug.height-30;y+=12){
      if(staticActorStand(actor,{x,y})){candidate={x,y};break;}
    }
  }
  if(!candidate)return {found:false};
  const sofa=furnitureById.get('living-grey-sofa');
  const before=staticActorStand(actor,candidate);
  const placements={...placementStore.applied,'living-grey-sofa':{
    ...(placementStore.applied['living-grey-sofa']??{}),
    x:candidate.x-sofa.rect.width/2,y:candidate.y-sofa.rect.height/2,
    width:sofa.rect.width,height:sofa.rect.height,rotationDegrees:0,
  }};
  applyFurnitureLayout(placements);
  return {found:true,before,after:staticActorStand(actor,candidate),
    actualSolid:hitsSolid(candidate.x,candidate.y,actor.radius),familyReset:state.family.elapsed===0};
})()`);
assert.equal(appliedWalkability.found, true);
assert.equal(appliedWalkability.before, true);
assert.equal(appliedWalkability.actualSolid, true, 'The test must genuinely move a solid onto the former clear sample.');
assert.equal(appliedWalkability.after, false, 'Navigation must reject the newly occupied sample after furniture Apply.');
assert.equal(appliedWalkability.familyReset, true);
console.log('Grandma/Grandmaster Pa furniture PASS: applied-rug dependent routes and static navigation cache invalidation after a real sofa move.');

// Pressure-free play must still win on completion. Check the shared ordinary
// and family QA paths, including work omitted by the visible loose-item count.
for (const fps of [30, 60, 120]) {
  for (const search of ['', '?scenario=grandma-pa']) {
    const practiceWin = await gameHarness(search);
    practiceWin.run('setLornaEnabled(false)');
    if (!search) practiceWin.until('state.status === "playing"', 18, fps);
    practiceWin.run(`
      for(const item of requiredItems()) item.state='stored';
      state.girls.legoStage='tipping';advanceLegoTip(state.girls,1);
      for(const block of state.girls.lego) block.tidy=true;
      for(const girl of state.girls.girls) {girl.roomItemsRemaining=0;girl.messDropRemaining=0;}
      for(const job of state.furnitureRestoration?.jobs ?? []) job.restored=true;
      state.family.hoover.mode='finished';
      if (state.cottageCheese) state.cottageCheese.phase='clean';
    `);
    const pendingWork = [
      ["requiredItems()[0].state='loose'", "requiredItems()[0].state='stored'", 'loose props'],
      ['state.girls.lego[0].tidy=false', 'state.girls.lego[0].tidy=true', 'Lego'],
      ['state.girls.girls[0].roomItemsRemaining=1', 'state.girls.girls[0].roomItemsRemaining=0', 'room chores'],
      ["state.family.hoover.mode='warning'", "state.family.hoover.mode='finished'", 'hoovering'],
    ];
    if (!search) pendingWork.push([
      'state.furnitureRestoration.jobs[0].restored=false',
      'state.furnitureRestoration.jobs[0].restored=true', 'furniture',
    ]);
    if (!search) pendingWork.push(["state.cottageCheese.phase='spilled'", "state.cottageCheese.phase='clean'", 'kitchen spill']);
    for (const [unfinished, finished, label] of pendingWork) {
      practiceWin.run(unfinished);
      assert.equal(practiceWin.run('checkCompletion()'), false, `Practice must still require ${label}.`);
      assert.equal(practiceWin.run('state.status'), 'playing');
      practiceWin.run(finished);
    }
    const tolerance = practiceWin.run('state.tolerance');
    const taxiTime = practiceWin.run('state.family.visitorElapsed');
    practiceWin.key('d');
    practiceWin.advance(1 / fps, fps);
    assert.equal(practiceWin.run('state.status'), 'success', 'A fully tidy practice house wins on its next update.');
    assert.equal(practiceWin.run('state.ending.kind'), 'kisses');
    assert.equal(practiceWin.run('state.family.granny.arrived||state.family.grandpa.arrived'), false,
      'Practice victory does not need or force a taxi arrival.');
    assert.match(practiceWin.run('state.message'), /^The house is tidy!/);
    assert.doesNotMatch(practiceWin.run('state.message'), /Granny and Grandpa arrive/);
    assert.equal(practiceWin.run('heldKeys.size'), 0, 'Victory stops held movement.');
    practiceWin.run('state.ending.elapsed=2');
    practiceWin.advance(1, fps);
    near(practiceWin.run('state.family.visitorElapsed'), taxiTime, 'The practice taxi remains paused at victory');
    near(practiceWin.run('state.tolerance'), tolerance, 'Practice victory does not spend pressure');
    assert.equal(practiceWin.run('state.ending.elapsed'), 2, 'Later simulation updates must not restart the ending.');
    practiceWin.keyUp('d');
    practiceWin.key('r', { shiftKey: true }); practiceWin.keyUp('r');
    assert.equal(practiceWin.run('state.ending'), undefined, 'Restart clears the victory overlay.');
    assert.equal(practiceWin.run('remainingObjectives()>0'), true);
  }
}
console.log('Practice victory PASS: all props, Lego, room chores, furniture, hoover and the ordinary kitchen spill gate the kisses ending at 30/60/120 fps.');

// With pressure enabled, tidying early is a prerequisite: it must not finish
// play before the visitors appear. Debug freezing preserves that rule.
for (const fps of [30, 60, 120]) {
  const practice = await gameHarness('?scenario=grandma-pa');
  practice.run('setLornaEnabled(false)');
  practice.advance(1, fps);
  practice.key('b'); practice.advance(REVEAL_TIME + 0.05, fps); practice.keyUp('b');
  assert.equal(practice.run('state.family.pa.recruited'), true);
  practice.advance(100, fps);
  assert.equal(practice.run('state.status'), 'playing', 'Practice cannot fail at the former taxi deadline.');
  assert.equal(practice.run('state.family.granny.arrived||state.family.grandpa.arrived'), false);
  near(practice.run('state.family.visitorElapsed'), 0, 'Practice must not bank time against a later taxi deadline');
  near(practice.run('state.tolerance'), 100, 'Practice must not drain pressure');
  assert.equal(practice.run('state.family.hoover.mode'), 'finished', 'Grandmaster Pa still works and hoovers in practice.');
  practice.run('setLornaEnabled(true); state.debugTimerFrozen=true');
  practice.advance(10, fps);
  near(practice.run('state.family.visitorElapsed'), 0, 'The debug timer freeze also freezes the taxi');
  practice.run('state.debugTimerFrozen=false');
  practice.advance(1, fps);
  near(practice.run('state.family.visitorElapsed'), 1, 'Enabling pressure starts from the saved taxi time', 1e-6);
  practice.run('setLornaEnabled(false)'); practice.advance(10, fps);
  near(practice.run('state.family.visitorElapsed'), 1, 'Toggling pressure off preserves its remaining taxi time', 1e-6);
  practice.run('state.family.config.granny.arrivalSeconds=1.5;state.family.config.grandpa.arrivalSeconds=1.8;setLornaEnabled(true)');
  practice.advance(0.4, fps);
  assert.equal(practice.run('state.status'), 'playing');
  assert.equal(practice.run('state.family.granny.arrived'), false, 'Re-enabling pressure must not cause immediate overdue arrival.');
  practice.advance(0.5, fps);
  assert.equal(practice.run('state.family.guestPhase'), 'entrance');
  assert.equal(practice.run('state.status'), 'playing', 'Taxi arrival alone cannot end the game.');
  practice.advance(30, fps);
  assert.equal(practice.run('state.status'), 'failure', 'An untidy house loses when the guests come inside.');
}
console.log('Family practice PASS: pressure-off and debug freeze pause taxi deadlines without stopping Grandmaster Pa, preserving time through toggles and retaining active-pressure loss at 30/60/120 fps.');

const unfinishedArrival = await gameHarness('?scenario=grandma-pa');
unfinishedArrival.run(`(() => {
  state.family.config.pa.arrivalSeconds=1000;
  state.family.config.grandma.arrivalSeconds=1000;
  state.family.config.granny.arrivalSeconds=0;
  state.family.config.grandpa.arrivalSeconds=0;
  update(1/60);
})()`);
assert.equal(unfinishedArrival.run('state.family.guestPhase'), 'entrance');
unfinishedArrival.until('state.family.guestPhase==="inside"', 31, 30);
assert.equal(unfinishedArrival.run('state.status'), 'failure');
assert.match(unfinishedArrival.run('state.message'), /Granny and Grandpa.*Game over/);

const tidyArrival = await gameHarness('?scenario=grandma-pa');
tidyArrival.run(`(() => {
  state.family.config.pa.arrivalSeconds=1000;
  state.family.config.grandma.arrivalSeconds=1000;
  for(const item of state.looseItems.filter(item=>item.required)) item.state='stored';
  for(const block of state.girls.lego) block.tidy=true;
  state.family.hoover.mode='finished';
  update(1/60);
})()`);
assert.equal(tidyArrival.run('state.status'), 'playing', 'A tidy house still waits for the guests.');
tidyArrival.run('state.debugTimerFrozen=true');
tidyArrival.advance(1);
assert.equal(tidyArrival.run('state.status'), 'playing', 'Debug freeze is not pressure-free practice.');
tidyArrival.run('state.debugTimerFrozen=false');
tidyArrival.run(`(() => {
  state.family.config.granny.arrivalSeconds=0;
  state.family.config.grandpa.arrivalSeconds=0;
  update(1/60);
})()`);
assert.equal(tidyArrival.run('state.family.guestPhase'), 'entrance');
tidyArrival.until('state.family.guestPhase==="inside"', 31, 30);
assert.equal(tidyArrival.run('state.status'), 'success');
assert.equal(tidyArrival.run('state.ending.kind'), 'kisses');
const kissCanvas = drawingContext();
drawKissesEnding(kissCanvas, 1000, 800, 1);
assert.ok(kissCanvas.operations.some(operation => operation.kind === 'text'
  && String(operation.value).includes('KISSES')));
assert.ok(kissCanvas.operations.filter(operation => operation.kind === 'stroke').length >= 4,
  'The frantic ending needs several visible tongue strokes.');
console.log('Grandma/Grandmaster Pa ending PASS: the taxi stops at the entrance, then guest entry ends in failure or kisses according to the remaining work.');

const entranceDelay = await gameHarness('?scenario=grandma-pa');
entranceDelay.key('b'); entranceDelay.advance(REVEAL_TIME + 0.05); entranceDelay.keyUp('b');
entranceDelay.until('state.family.grandma.mode==="helping-lorna"', 35, 30);
assert.equal(entranceDelay.run(`(() => {
  const grandma=state.family.grandma;
  const candidate={x:grandma.x+15,y:grandma.y+56};
  if(!canStandAt(candidate.x,candidate.y,state.player.radius))return false;
  Object.assign(state.player,candidate,{facing:{x:-0.26,y:-0.96},velocity:{x:0,y:0},action:null});
  return true;
})()`), true);
entranceDelay.key('b'); entranceDelay.advance(REVEAL_TIME + 0.05); entranceDelay.keyUp('b');
assert.equal(entranceDelay.run('state.family.grandma.calledForGuests'), false,
  'The early kitchen call spends no reprieve.');
entranceDelay.until('state.family.guestPhase==="entrance"', 90, 30);
entranceDelay.run(`{const g=state.family.grandma;
  Object.assign(state.player,{x:g.x+15,y:g.y+56,facing:{x:-0.26,y:-0.96},velocity:{x:0,y:0},action:null});}`);
entranceDelay.key('b'); entranceDelay.advance(REVEAL_TIME + 0.05); entranceDelay.keyUp('b');
assert.equal(entranceDelay.run('state.family.grandma.calledForGuests'), true);
entranceDelay.until('state.family.reprieveStarted', 12, 30);
assert.equal(entranceDelay.run('state.family.guestPhase'), 'entrance');
const toleranceBeforeDelay = entranceDelay.run('state.tolerance');
entranceDelay.advance(1, 30);
near(entranceDelay.run('state.tolerance'), toleranceBeforeDelay,
  'The real entrance conversation protects the existing pressure meter.');
entranceDelay.until('state.family.guestPhase==="inside"', 46, 30);
assert.equal(entranceDelay.run('state.status'), 'failure', 'Untidy guests enter after the single delay.');
near(entranceDelay.run('state.family.reprieveUsed'), 15,
  'The actual game charges at most one fifteen-second tolerance reprieve.', 1e-6);
console.log('Grandma/Grandmaster Pa arrival PASS: ordinary mission-triggered parent cue and one real conversation at the door before the QA guests come inside.');
