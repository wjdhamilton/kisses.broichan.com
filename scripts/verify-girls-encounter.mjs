import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { actionPose, FART_EMIT_TIME, startAction } from '../src/broichan-actions.js';
import {
  GIRLS_PROTOTYPE,
  GIRL_FUTURE_TRAITS,
  beginLucyCall,
  beginPlayCirclePush,
  canCallLucy,
  catNeedsLucy,
  createGirlsEncounter,
  emitFart,
  gasTouchesGirl,
  gasVisibleDistance,
  girlsInPlayArea,
  girlsRestrainingPlayer,
  legoRemaining,
  repelPlayerFromCat,
  roomItemsRemaining,
  sweepLego,
  tryStartCuddle,
  updateGirls,
  updatePlayCirclePush,
} from '../src/girls-encounter.js';
import { GIRLS_SCENARIOS, girlsScenario } from '../src/girls-scenario.js';
import { GIRL_PALETTES, drawGirl } from '../src/girls-renderer.js';
import { sweepTailGeometry } from '../src/broichan-renderer.js';
import { planPoint } from '../src/house-plan.js';
import { BROICHAN_CALL_DURATION, broichanCallSchedule } from '../src/broichan-call-audio.js';
import { DIRECT_IMPACT_RECOVERY_SECONDS } from '../src/collision-response.js';

const ids = GIRLS_SCENARIOS.reading.girls.map(girl => girl.id);
assert.deepEqual(ids, ['elizabeth', 'julia', 'lucy']);
assert.deepEqual(Object.keys(GIRL_FUTURE_TRAITS), ids);
assert.deepEqual([GIRLS_PROTOTYPE.messDropMinDistance, GIRLS_PROTOTYPE.messDropMaxDistance], [24, 48],
  'Returned girls should create their wandering mess after roughly half the previous travel distance.');
assert.equal(girlsScenario('missing'), GIRLS_SCENARIOS.reading);
assert.equal(GIRLS_SCENARIOS.reading.unlimitedFarts, true);
assert.equal(GIRLS_SCENARIOS.cuddle.unlimitedFarts, true);
assert.deepEqual(GIRLS_SCENARIOS.reading.girls.map(girl => girl.roomItems), [3, 4, 3]);
assert.equal(GIRLS_SCENARIOS.reading.lego.length, 12, 'The main girls encounter needs a substantial Lego scatter.');
assert.deepEqual(GIRLS_SCENARIOS.reading.legoTub.position, planPoint(246, 1075),
  'The provisional tub must use the browser-annotated library position.');
const annotatedPlayCentre = planPoint(214, 1127);
assert.deepEqual(GIRLS_SCENARIOS.reading.playCircle.centre, annotatedPlayCentre);
assert.equal(GIRLS_SCENARIOS.reading.playCircle.radius, 58);
assert.ok(GIRLS_SCENARIOS.reading.lego.every(piece => distance(piece.position, annotatedPlayCentre) <= 70),
  'The Lego must be concentrated around the annotated play area.');
for (let first = 0; first < GIRLS_SCENARIOS.reading.lego.length; first += 1) {
  for (let second = first + 1; second < GIRLS_SCENARIOS.reading.lego.length; second += 1) {
    assert.ok(distance(GIRLS_SCENARIOS.reading.lego[first].position, GIRLS_SCENARIOS.reading.lego[second].position)
      > GIRLS_PROTOTYPE.legoRadius * 2, 'Lego pieces must begin visibly separate.');
  }
}
for (let first = 0; first < GIRLS_SCENARIOS.reading.girls.length; first += 1) {
  const girl = GIRLS_SCENARIOS.reading.girls[first];
  const inward = {
    x: annotatedPlayCentre.x - girl.spawn.x,
    y: annotatedPlayCentre.y - girl.spawn.y,
  };
  assert.ok(inward.x * girl.facing.x + inward.y * girl.facing.y > 0,
    `${girl.id} must face inward towards the annotated Lego area.`);
  for (let second = first + 1; second < GIRLS_SCENARIOS.reading.girls.length; second += 1) {
    assert.ok(distance(GIRLS_SCENARIOS.reading.girls[first].spawn, GIRLS_SCENARIOS.reading.girls[second].spawn)
      > GIRLS_PROTOTYPE.girlRadius * 2, 'Girls must begin as separate physical actors.');
  }
}

const renderedColours = new Map();
for (const config of GIRLS_SCENARIOS.reading.girls) {
  const fills = [];
  const context = new Proxy({
    fillStyle: '', strokeStyle: '', font: '',
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, ellipse() {}, arc() {},
    fill() { fills.push(this.fillStyle); }, stroke() {}, fillRect() {}, roundRect() {},
    measureText: text => ({ width: text.length * 6 }), fillText() {},
  }, { get(target, key) { return key in target ? target[key] : () => {}; } });
  drawGirl(context, { girl: { ...config, x: 0, y: 0, facing: { x: 1, y: 0 }, mode: 'playing', speechRemaining: 0 }, time: 0 });
  renderedColours.set(config.id, fills);
  assert.ok(fills.includes(GIRL_PALETTES[config.id].clothing), `${config.id} must use her own readable palette.`);
}
assert.equal(new Set(ids.map(id => GIRL_PALETTES[id].clothing)).size, 3);

function compactConfig(overrides = {}) {
  return {
    id: 'test', label: 'test', instruction: 'test', fartSupply: 3, cuddleEnabled: false,
    cuddleGirlId: 'lucy', playerSpawn: { x: 0, y: 0 }, playerFacing: { x: 1, y: 0 },
    girls: ids.map((id, index) => ({ id, label: id, colour: '#fff', spawn: { x: 50 + index * 15, y: index * 5 }, exitDelay: 0 })),
    roomRoutes: Object.fromEntries(ids.map(id => [id, [{ x: 120, y: 0 }, { x: 160, y: 0 }]])),
    legoTub: { id: 'tub', label: 'tub', position: { x: -70, y: 0 }, radius: 24 },
    lego: [
      { id: 'one', colour: '#f00', position: { x: -30, y: -6 } },
      { id: 'two', colour: '#0f0', position: { x: -25, y: 6 } },
    ],
    ...overrides,
  };
}

const guardedCircle = createGirlsEncounter(compactConfig({
  playCircle: { centre: { x: 0, y: 0 }, radius: 40 },
}));
const intrudingPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
const blockedTargets = [];
let protestMessage = '';
const protest = beginPlayCirclePush(guardedCircle, intrudingPlayer, {
  canStand: point => {
    blockedTargets.push(point);
    return blockedTargets.length > 1;
  },
  onMessage: message => { protestMessage = message; },
});
assert.equal(protest.started, true, 'A girl must come to push an intruding Broichan out of the pre-fart play circle.');
assert.equal(blockedTargets.length, 2, 'A blocked direct shove must try a nearby clear point on the circle.');
assert.deepEqual({ x: intrudingPlayer.x, y: intrudingPlayer.y }, { x: 10, y: 0 },
  'Starting the intervention must not teleport Broichan to the circle edge.');
assert.equal(protest.girl.mode, 'restraining');
assert.equal(girlsRestrainingPlayer(guardedCircle), true);
assert.match(protestMessage, /coming to push Broichan out/);
assert.equal(guardedCircle.playCircleIntrusions, 1);
const pushStart = { x: intrudingPlayer.x, y: intrudingPlayer.y };
let sawGradualPush = false;
let heldInContact = true;
for (let frame = 0; frame < 600 && girlsRestrainingPlayer(guardedCircle); frame += 1) {
  updatePlayCirclePush(guardedCircle, 1 / 60, {
    player: intrudingPlayer,
    solids: [],
    isWalkable: () => true,
    canPlayerStand: () => true,
  });
  const travel = distance(intrudingPlayer, pushStart);
  if (travel > 0.01 && travel < distance(pushStart, protest.target) - 0.01) sawGradualPush = true;
  if (guardedCircle.playCirclePush?.phase === 'pushing') {
    heldInContact = heldInContact && Math.abs(distance(intrudingPlayer, protest.girl)
      - (intrudingPlayer.radius + protest.girl.radius)) < 0.01;
  }
}
assert.equal(sawGradualPush, true, 'Broichan and the restraining girl must move over time rather than teleporting.');
assert.equal(heldInContact, true, 'The girl must remain physically in contact while pushing Broichan.');
assert.equal(girlsRestrainingPlayer(guardedCircle), false);
assert.ok(distance(intrudingPlayer, guardedCircle.playCircle.centre)
  >= guardedCircle.playCircle.radius + intrudingPlayer.radius,
  'The girl must release Broichan completely beyond the play-circle edge.');
assert.equal(protest.girl.mode, 'returning-from-push');
intrudingPlayer.x = 200;
intrudingPlayer.y = 200;
for (let frame = 0; frame < 240 && protest.girl.mode !== 'playing'; frame += 1) {
  updateGirls(guardedCircle, 1 / 60, {
    player: intrudingPlayer, solids: [], isWalkable: () => true,
  });
}
assert.equal(protest.girl.mode, 'playing', 'After releasing Broichan, the girl must return to her place in the game.');
assert.ok(distance(protest.girl, protest.girl.spawn) < 0.01);
const outsidePlayer = { x: 100, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(beginPlayCirclePush(guardedCircle, outsidePlayer, { canStand: () => true }).started, false,
  'Broichan must be left alone outside the play circle.');
guardedCircle.girls.forEach(girl => { girl.mode = 'reacting'; });
const postFartPlayer = { x: 0, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(beginPlayCirclePush(guardedCircle, postFartPlayer, { canStand: () => true }).started, false,
  'The play-circle boundary must disappear once the fart reaction starts.');
assert.deepEqual({ x: postFartPlayer.x, y: postFartPlayer.y }, { x: 0, y: 0 });

const fartedRestraint = createGirlsEncounter(compactConfig({
  playCircle: { centre: { x: 0, y: 0 }, radius: 40 },
}));
const fartedPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(beginPlayCirclePush(fartedRestraint, fartedPlayer, { canStand: () => true }).started, true);
const fartedGirls = emitFart(fartedRestraint, {
  origin: { x: 0, y: 0 }, direction: { x: 1, y: 0 }, solids: [],
}).affected;
assert.deepEqual(fartedGirls.map(girl => girl.id), ids,
  'The ordinary fart must still reach and chase all three compactly arranged girls away.');
assert.equal(fartedRestraint.girls.every(girl => girl.mode === 'reacting'), true);
assert.equal(girlsRestrainingPlayer(fartedRestraint), false,
  'A restraining girl who reacts to the ordinary fart must leave with the others.');

const open = createGirlsEncounter(compactConfig());
const startPositions = open.girls.map(girl => ({ x: girl.x, y: girl.y }));
assert.equal(girlsInPlayArea(open), 3);
assert.equal(legoRemaining(open), 2);
const direction = { x: 1, y: 0 };
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], []), true);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, { x: -1, y: 0 }, open.girls[0], []), false);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], [{ type: 'rect', x: 24, y: -20, width: 2, height: 40 }]), false);
assert.ok(gasVisibleDistance({ x: 0, y: 0 }, direction, [{ type: 'rect', x: 48, y: -20, width: 4, height: 40 }]) < 48,
  'The visible cloud must stop before a solid wall or furniture obstacle.');
const birthdayFarts = createGirlsEncounter(GIRLS_SCENARIOS.reading);
for (let use = 0; use < 20; use += 1) {
  assert.equal(emitFart(birthdayFarts, { origin: { x: 0, y: 0 }, direction, solids: [] }).emitted, true);
}
assert.equal(birthdayFarts.fartSupply, Infinity, 'Birthday-day farting must be unlimited.');
const immediateLucy = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const immediateCallingPoint = {
  x: immediateLucy.cat.x - GIRLS_PROTOTYPE.lucyCallRange + 4,
  y: immediateLucy.cat.y,
  radius: 14,
};
assert.equal(immediateLucy.girls.find(girl => girl.id === 'lucy').mode, 'playing');
assert.equal(canCallLucy(immediateLucy, immediateCallingPoint), true,
  'Space near the cat must be available while Lucy is still playing at the start.');
assert.equal(beginLucyCall(immediateLucy, immediateCallingPoint), true);
updateGirls(immediateLucy, GIRLS_PROTOTYPE.lucyCallHold + 0.01, {
  player: immediateCallingPoint, callHeld: true, solids: [], isWalkable: () => true,
});
const immediatelySummonedLucy = immediateLucy.girls.find(girl => girl.id === 'lucy');
assert.equal(immediatelySummonedLucy.mode, 'going-to-cat');
assert.equal(immediatelySummonedLucy.leftPlayArea, true);
assert.deepEqual(immediatelySummonedLucy.route, GIRLS_SCENARIOS.reading.cat.lucyPlayApproachRoute,
  'A Lucy summoned from the Lego game must use the direct clear shared-area route.');
const roamingLucyEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const roamingLucy = roamingLucyEncounter.girls.find(girl => girl.id === 'lucy');
roamingLucy.mode = 'roaming-to-destination';
roamingLucy.leftPlayArea = false;
roamingLucy.x = 900;
roamingLucy.y = 900;
const roamingLucyCaller = {
  x: roamingLucyEncounter.cat.x - GIRLS_PROTOTYPE.lucyCallRange + 4,
  y: roamingLucyEncounter.cat.y,
  radius: 14,
};
assert.equal(beginLucyCall(roamingLucyEncounter, roamingLucyCaller), true,
  'Lucy must remain summonable while roaming elsewhere in the shared house.');
const dynamicLucyRoute = [{ x: 600, y: 900 }, { x: 400, y: 1000 }];
updateGirls(roamingLucyEncounter, GIRLS_PROTOTYPE.lucyCallHold + 0.01, {
  player: roamingLucyCaller, callHeld: true, solids: [], isWalkable: () => true,
  planRoute: () => dynamicLucyRoute,
});
assert.equal(roamingLucy.mode, 'going-to-cat');
assert.deepEqual(roamingLucy.route, dynamicLucyRoute,
  'A summoned roaming Lucy must plan from her current location rather than using a bedroom-only route.');
const blockedApproachEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const blockedApproachLucy = blockedApproachEncounter.girls.find(girl => girl.id === 'lucy');
blockedApproachLucy.mode = 'roaming-to-destination';
blockedApproachLucy.x = 900;
blockedApproachLucy.y = 900;
const blockedApproachPlayer = {
  x: GIRLS_SCENARIOS.reading.cat.lucyPlayApproachRoute.at(-1).x,
  y: GIRLS_SCENARIOS.reading.cat.lucyPlayApproachRoute.at(-1).y,
  radius: 14,
};
assert.equal(beginLucyCall(blockedApproachEncounter, blockedApproachPlayer), true);
const attemptedCatTargets = [];
updateGirls(blockedApproachEncounter, GIRLS_PROTOTYPE.lucyCallHold + 0.01, {
  player: blockedApproachPlayer, callHeld: true, solids: [], isWalkable: () => true,
  planRoute: (_girl, target) => {
    attemptedCatTargets.push(target);
    return distance(target, blockedApproachPlayer) < GIRLS_PROTOTYPE.girlRadius + blockedApproachPlayer.radius
      ? null : [{ x: 850, y: 900 }, target];
  },
});
assert.equal(blockedApproachLucy.mode, 'going-to-cat');
assert.ok(attemptedCatTargets.length > 1,
  'Lucy must try another side of the cat when Broichan occupies the authored approach point.');
assert.notDeepEqual(blockedApproachLucy.route, GIRLS_SCENARIOS.reading.cat.lucyApproachRoute,
  'A roaming Lucy must not fall back to a bedroom-authored route from elsewhere in the house.');
assert.ok(distance(blockedApproachLucy.route.at(-1), blockedApproachPlayer)
  >= GIRLS_PROTOTYPE.girlRadius + blockedApproachPlayer.radius);

const unreachableCatEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const unreachableLucy = unreachableCatEncounter.girls.find(girl => girl.id === 'lucy');
unreachableLucy.mode = 'mischief';
const unreachablePlayer = {
  x: unreachableCatEncounter.cat.x - GIRLS_PROTOTYPE.lucyCallRange + 4,
  y: unreachableCatEncounter.cat.y,
  radius: 14,
};
assert.equal(beginLucyCall(unreachableCatEncounter, unreachablePlayer), true);
let routeBlockedMessages = 0;
updateGirls(unreachableCatEncounter, GIRLS_PROTOTYPE.lucyCallHold + 0.01, {
  player: unreachablePlayer, callHeld: true, solids: [], isWalkable: () => true,
  planRoute: () => null,
  onLucyRouteBlocked: () => { routeBlockedMessages += 1; },
});
assert.equal(unreachableLucy.mode, 'mischief',
  'Lucy must keep her current safe activity rather than starting an invalid fallback route.');
assert.equal(unreachableLucy.waitingForRoute, false);
assert.equal(routeBlockedMessages, 1);
const gas = emitFart(open, { origin: { x: 0, y: 0 }, direction, solids: [] });
assert.equal(gas.emitted, true);
assert.equal(gas.affected.length, 3, 'One genuinely covering cloud may affect all three girls.');
assert.equal(open.fartSupply, 2);
assert.equal(open.gasClouds[0].maxDistance, GIRLS_PROTOTYPE.fartRange);
assert.ok(open.girls.every(girl => girl.mode === 'reacting'));
assert.deepEqual(open.girls.map(girl => girl.speech), ['That’s disgusting!', 'Urgh!', 'Broichan!'],
  'The girls use British rather than American reaction dialogue.');
const durationEncounter = createGirlsEncounter(compactConfig());
emitFart(durationEncounter, { origin: { x: 0, y: 0 }, direction, solids: [] });
updateGirls(durationEncounter, GIRLS_PROTOTYPE.fartDuration - 0.01,
  { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.equal(durationEncounter.gasClouds.length, 1, 'The gas must remain visible for its configured duration.');
updateGirls(durationEncounter, 0.02,
  { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.equal(durationEncounter.gasClouds.length, 0, 'The gas must expire instead of lingering indefinitely.');
const visibleReaction = createGirlsEncounter(compactConfig());
emitFart(visibleReaction, { origin: { x: 0, y: 0 }, direction, solids: [] });
const reactionStart = visibleReaction.girls.map(girl => ({ x: girl.x, y: girl.y }));
updateGirls(visibleReaction, GIRLS_PROTOTYPE.reactionDuration / 2, { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
assert.deepEqual(visibleReaction.girls.map(girl => ({ x: girl.x, y: girl.y })), reactionStart,
  'Reaction must be visible before departure.');
for (let frame = 0; frame < 600 && open.girls.some(girl => girl.mode !== 'tidying'); frame += 1) {
  updateGirls(open, 1 / 60, { player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true });
}
assert.equal(girlsInPlayArea(open), 0, 'Girls must physically complete their departure route.');
assert.ok(open.girls.every((girl, index) => distance(girl, startPositions[index]) > 50));
assert.ok(open.girls.every(girl => girl.mode === 'tidying'), 'Girls remain in the level tidying their rooms.');
assert.equal(roomItemsRemaining(open), 9);
const droppedBy = [];
const droppedAfterDistance = [];
for (let frame = 0; frame < 1200 && (open.girls.some(girl => girl.mode !== 'mischief')
  || open.messCreatedCount < open.messTarget); frame += 1) {
  updateGirls(open, 1 / 60, {
    player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
    onGirlDropsMess: girl => {
      droppedBy.push(girl.id);
      droppedAfterDistance.push(girl.wanderDistanceTravelled);
    },
  });
}
assert.equal(roomItemsRemaining(open), 0, 'Each girl must visibly finish her three-or-four-item room workload.');
assert.deepEqual(droppedBy.sort(), ids, 'Each girl must add one cleanable item while wandering.');
assert.ok(droppedAfterDistance.every(distance => distance >= GIRLS_PROTOTYPE.messDropMinDistance),
  'Mess must be dropped along the wandering path rather than immediately on return.');
assert.ok(open.girls.every(girl => girl.mode === 'mischief'));

const randomWander = createGirlsEncounter(compactConfig({ random: () => 0.5 }));
const wanderingElizabeth = randomWander.girls[0];
wanderingElizabeth.mode = 'mischief';
wanderingElizabeth.leftPlayArea = false;
const wanderStart = { x: wanderingElizabeth.x, y: wanderingElizabeth.y };
updateGirls(randomWander, 0.25, {
  player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
});
assert.ok(distance(wanderingElizabeth, wanderStart) > 0,
  'A returned girl must choose a random direction and wander without an authored patrol route.');
assert.equal(wanderingElizabeth.waitingForRoute, false);

const roaming = createGirlsEncounter(compactConfig({
  random: () => 0,
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 0, y: 0 }, exitDelay: 0 }],
  roamTargets: [{ id: 'living', label: 'the living room', position: { x: 180, y: 0 } }],
}));
const roamingElizabeth = roaming.girls[0];
roamingElizabeth.mode = 'mischief';
roamingElizabeth.leftPlayArea = false;
roamingElizabeth.roamActivityRemaining = 0;
updateGirls(roaming, 1 / 60, {
  player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
  planRoute: (_girl, target) => [{ x: 90, y: 0 }, target],
});
assert.equal(roamingElizabeth.mode, 'roaming-to-destination',
  'A background girl must deliberately choose a destination beyond her current room.');
for (let frame = 0; frame < 300 && roamingElizabeth.mode !== 'mischief'; frame += 1) {
  updateGirls(roaming, 1 / 60, {
    player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
    planRoute: (_girl, target) => [target],
  });
}
assert.ok(distance(roamingElizabeth, { x: 180, y: 0 }) < 2,
  'Room-to-room roaming must physically reach its selected destination.');

const acrobatics = createGirlsEncounter(compactConfig({
  random: () => 0,
  girls: [{ id: 'julia', label: 'Julia', colour: '#fff', spawn: { x: 0, y: 0 }, exitDelay: 0 }],
  roamTargets: [],
  couchAcrobatics: {
    girlIds: ['julia'], chance: 1,
    approach: { x: 0, y: 20 }, seated: { x: 0, y: 45 }, stand: { x: 0, y: 70 }, direction: { x: 0, y: 1 },
  },
}));
const acrobaticJulia = acrobatics.girls[0];
acrobaticJulia.mode = 'mischief';
acrobaticJulia.leftPlayArea = false;
acrobaticJulia.roamActivityRemaining = 0;
const acrobaticModes = new Set();
for (let frame = 0; frame < 360; frame += 1) {
  updateGirls(acrobatics, 1 / 60, {
    player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
    planRoute: (_girl, target) => [target],
  });
  acrobaticModes.add(acrobaticJulia.mode);
  if (acrobaticModes.has('couch-standing-up') && acrobaticJulia.mode === 'mischief') break;
}
assert.equal(acrobaticModes.has('approaching-couch'), true);
assert.equal(acrobaticModes.has('couch-flipping'), true);
assert.equal(acrobaticModes.has('couch-sitting'), true);
assert.equal(acrobaticModes.has('couch-standing-up'), true);
assert.equal(acrobaticJulia.mode, 'mischief');
assert.deepEqual({ x: acrobaticJulia.x, y: acrobaticJulia.y }, { x: 0, y: 70 },
  'Julia must flip north-to-south, sit on the couch, then stand beyond its front edge.');

const returnedCuddle = createGirlsEncounter(compactConfig({
  fartSupply: 9, cuddleEnabled: true, cuddleOnlyAfterRoomTidy: true,
}));
const returnedLucy = returnedCuddle.girls.find(girl => girl.id === 'lucy');
returnedLucy.mode = 'mischief';
returnedLucy.leftPlayArea = false;
assert.equal(tryStartCuddle(returnedCuddle, {
  x: returnedLucy.x, y: returnedLucy.y, radius: 14, impactRecovery: 0.4,
}, 'lucy'), false, 'A girl must not begin a cuddle while Broichan is stunned.');
assert.equal(tryStartCuddle(returnedCuddle, { x: returnedLucy.x, y: returnedLucy.y, radius: 14 }, 'lucy'), true,
  'A returned girl must be able to cuddle Broichan again.');
assert.equal(returnedCuddle.cuddledBy, 'lucy');

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

const blocked = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 }],
}));
emitFart(blocked, { origin: { x: 0, y: 0 }, direction, solids: [] });
for (let frame = 0; frame < 90; frame += 1) updateGirls(blocked, 1 / 60, {
  player: { x: 74, y: 0, radius: 14 }, solids: [], isWalkable: () => true,
});
assert.equal(blocked.girls[0].waitingForRoute, true, 'A blocked departure must wait visibly.');
const blockedPosition = { x: blocked.girls[0].x, y: blocked.girls[0].y };
for (let frame = 0; frame < 240 && blocked.girls[0].mode !== 'tidying'; frame += 1) updateGirls(blocked, 1 / 60, {
  player: { x: -200, y: 0, radius: 14 }, solids: [], isWalkable: () => true,
});
assert.equal(girlsInPlayArea(blocked), 0, 'The departure must recover when its route clears.');
assert.ok(distance(blocked.girls[0], blockedPosition) > 50);

for (const id of ids) {
  const detour = createGirlsEncounter(compactConfig({
    girls: [{ id, label: id, colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 }],
  }));
  const girl = detour.girls[0];
  girl.mode = 'roaming-to-destination';
  girl.route = [{ x: 160, y: 0 }];
  girl.routeTarget = { x: 160, y: 0 };
  const player = { x: 78, y: 0, radius: 14 };
  let replans = 0;
  const context = {
    player, solids: [], isWalkable: () => true,
    planRoute: (_actor, target) => {
      replans += 1;
      return [{ x: 50, y: 40 }, { x: target.x, y: 40 }, { ...target }];
    },
  };
  updateGirls(detour, 1 / 60, context);
  assert.equal(replans, 1, `${id} must request a new route when Broichan blocks her next step.`);
  assert.equal(girl.waitingForRoute, false);
  for (let frame = 0; frame < 360 && girl.mode === 'roaming-to-destination'; frame += 1) {
    updateGirls(detour, 1 / 60, context);
  }
  assert.equal(girl.mode, 'mischief', `${id} must complete the detour around Broichan.`);
  assert.ok(Math.hypot(girl.x - player.x, girl.y - player.y) >= girl.radius + player.radius,
    `${id} must never overlap Broichan while detouring.`);
}

const solidBlocked = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 }],
}));
solidBlocked.girls[0].mode = 'going-to-room';
solidBlocked.girls[0].route = solidBlocked.config.roomRoutes.elizabeth;
updateGirls(solidBlocked, 0.25, {
  player: { x: -200, y: 0, radius: 14 },
  solids: [{ type: 'rect', x: 58, y: -30, width: 5, height: 60 }],
  isWalkable: () => true,
});
assert.equal(solidBlocked.girls[0].x, 50, 'A departing girl must not walk through solid geometry.');
assert.equal(solidBlocked.girls[0].waitingForRoute, true);

const missed = createGirlsEncounter(compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: GIRLS_PROTOTYPE.fartRange + 40, y: 0 } }],
}));
assert.deepEqual(emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] }).affected, []);
assert.equal(missed.girls[0].mode, 'playing', 'A girl outside the cloud must not react.');
emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] });
emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] });
assert.equal(emitFart(missed, { origin: { x: 0, y: 0 }, direction, solids: [] }).emitted, false,
  'The finite supply must reject a fourth use.');

for (const girlId of ids) {
  const cuddle = createGirlsEncounter(compactConfig({ cuddleEnabled: true, cuddleGirlId: girlId }));
  const girl = cuddle.girls.find(candidate => candidate.id === girlId);
  const player = { x: girl.x - 20, y: girl.y, radius: 14 };
  assert.equal(tryStartCuddle(cuddle, player, girlId), true, `${girlId} should be able to cuddle Broichan.`);
  assert.equal(cuddle.cuddledBy, girlId);
  const released = emitFart(cuddle, { origin: { x: player.x, y: player.y }, direction: { x: -1, y: 0 }, solids: [] });
  assert.ok(released.affected.some(candidate => candidate.id === girlId));
  assert.equal(cuddle.cuddledBy, null, `${girlId} must release Broichan when reached by the fart.`);
}
const emptyCuddle = createGirlsEncounter(compactConfig({ cuddleEnabled: true, fartSupply: 0 }));
assert.equal(tryStartCuddle(emptyCuddle, { x: emptyCuddle.girls[2].x, y: emptyCuddle.girls[2].y }, 'lucy'), false,
  'A cuddle cannot begin without an available escape.');

for (const fps of [30, 60, 120]) {
  const sweep = createGirlsEncounter(compactConfig({ legoTub: { id: 'tub', label: 'tub', position: { x: 500, y: 500 }, radius: 24 } }));
  for (const girl of sweep.girls) { girl.mode = 'tidying'; girl.leftPlayArea = true; }
  const player = { x: 0, y: 0, radius: 14, facing: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, impactRecovery: 0 };
  assert.equal(sweepLego(sweep, { player, pose: { kind: 'idle', sweep: 1 }, dt: 1, solids: [] }), 0);
  const startingPose = actionPose(startAction('sweep', player));
  assert.equal(sweepLego(sweep, { player, pose: startingPose, tail: sweepTailGeometry(player, startingPose), dt: 1, solids: [] }), 0,
    'Starting T is not yet its active sweep window.');
  for (const girl of sweep.girls) { girl.mode = 'playing'; girl.leftPlayArea = false; }
  const fixedPose = { kind: 'sweep', amount: 1, sweep: 0.5, held: true };
  const fixedTail = sweepTailGeometry(player, fixedPose);
  assert.equal(sweepLego(sweep, { player, pose: fixedPose, tail: fixedTail, dt: 1, solids: [] }), 0,
    'Lego cannot be tidied while the girls remain in the play area.');
  for (const girl of sweep.girls) { girl.mode = 'mischief'; girl.leftPlayArea = false; }
  Object.assign(sweep.lego[0], fixedTail.arc[2], { scoot: null });
  assert.ok(sweepLego(sweep, { player, pose: fixedPose, tail: fixedTail, dt: 1 / fps, solids: [] }) > 0,
    'Returned girls wandering through the shared level must not disable the tail sweep.');
  for (const girl of sweep.girls) { girl.mode = 'tidying'; girl.leftPlayArea = true; }
  const contactPoint = fixedTail.arc[2];
  Object.assign(sweep.lego[0], contactPoint, { scoot: null });
  const beforeDistance = distance(sweep.lego[0], sweep.tub.position);
  const frameCount = Math.round(fps * 0.08);
  for (let frame = 0; frame < frameCount; frame += 1) {
    sweepLego(sweep, { player, pose: fixedPose, tail: fixedTail, dt: 1 / fps, solids: [] });
  }
  const approach = beforeDistance - distance(sweep.lego[0], sweep.tub.position);
  const expected = GIRLS_PROTOTYPE.sweepSpeed * frameCount / fps;
  assert.ok(Math.abs(approach - expected) < 1e-8, `${fps} fps must produce the same tub-ward displacement.`);
}

const sweepPlayer = { x: 0, y: 0, radius: 14, facing: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, impactRecovery: 0 };
const directionalPose = { kind: 'sweep', amount: 1, sweep: 0.5, held: true };
const directionalTail = sweepTailGeometry(sweepPlayer, directionalPose);
const incremental = createGirlsEncounter(compactConfig({
  legoTub: { id: 'tub', label: 'tub', position: { x: 100, y: 80 }, radius: 24 },
  lego: [
    { id: 'one', colour: '#f00', position: { ...directionalTail.arc[3] } },
    { id: 'two', colour: '#0f0', position: {
      x: directionalTail.tip.x + directionalTail.direction.x * 24,
      y: directionalTail.tip.y + directionalTail.direction.y * 24,
    } },
  ],
}));
for (const girl of incremental.girls) { girl.mode = 'tidying'; girl.leftPlayArea = true; }
const initialLego = incremental.lego.map(piece => ({ x: piece.x, y: piece.y }));
assert.ok(sweepLego(incremental, {
  player: sweepPlayer, pose: directionalPose, tail: directionalTail, dt: 0.1, solids: [],
}) > 0);
assert.equal(legoRemaining(incremental), 2, 'One short active sweep must move, not teleport, the Lego.');
assert.ok(distance(incremental.lego[0], initialLego[0]) > 0);
const afterContact = { x: incremental.lego[0].x, y: incremental.lego[0].y };
sweepLego(incremental, {
  player: sweepPlayer, pose: { kind: 'idle' }, tail: { ...directionalTail, active: false }, dt: 0.1, solids: [],
});
assert.deepEqual({ x: incremental.lego[0].x, y: incremental.lego[0].y }, afterContact,
  'A targeted block must pause when the tail is between wag passes or T is released.');
const activeTailAway = {
  active: true, halfWidth: directionalTail.halfWidth,
  root: { x: 400, y: 400 }, tip: { x: 420, y: 400 },
  arc: [{ x: 400, y: 400 }, { x: 420, y: 400 }],
};
sweepLego(incremental, {
  player: sweepPlayer, pose: directionalPose, tail: activeTailAway, dt: 0.2, solids: [],
});
assert.deepEqual({ x: incremental.lego[0].x, y: incremental.lego[0].y }, afterContact,
  'Even an activated block must not move during an active wag that does not touch it.');
assert.deepEqual({ x: incremental.lego[1].x, y: incremental.lego[1].y }, initialLego[1],
  'A block beyond the visible tail arc must not be affected by the old long corridor.');
const displacement = { x: incremental.lego[0].x - initialLego[0].x, y: incremental.lego[0].y - initialLego[0].y };
const initialTubDirection = {
  x: incremental.tub.position.x - initialLego[0].x,
  y: incremental.tub.position.y - initialLego[0].y,
};
const initialTubLength = Math.hypot(initialTubDirection.x, initialTubDirection.y);
initialTubDirection.x /= initialTubLength;
initialTubDirection.y /= initialTubLength;
assert.ok(displacement.x * initialTubDirection.x + displacement.y * initialTubDirection.y > 0,
  'An affected block must move towards the tub.');
assert.ok(Math.abs(displacement.x * initialTubDirection.y - displacement.y * initialTubDirection.x) < 1e-9,
  'Homing must follow the direct line to the tub.');
let contactWags = 0;
while (contactWags < 8 && !incremental.lego[0].tidy) {
  contactWags += 1;
  for (let frame = 0; frame < 33 && !incremental.lego[0].tidy; frame += 1) {
    const piece = incremental.lego[0];
    const contactingTail = {
      active: true, halfWidth: 4,
      root: { x: piece.x - 5, y: piece.y }, tip: { x: piece.x + 5, y: piece.y },
      arc: [{ x: piece.x - 5, y: piece.y }, { x: piece.x + 5, y: piece.y }],
    };
    sweepLego(incremental, {
      player: sweepPlayer, pose: directionalPose, tail: contactingTail, dt: 1 / 60, solids: [],
    });
  }
  const betweenWags = { x: incremental.lego[0].x, y: incremental.lego[0].y };
  sweepLego(incremental, {
    player: sweepPlayer, pose: directionalPose, tail: activeTailAway, dt: 0.12, solids: [],
  });
  assert.deepEqual({ x: incremental.lego[0].x, y: incremental.lego[0].y }, betweenWags,
    'The block must stop between genuine tail contacts.');
}
assert.equal(incremental.lego[0].tidy, true, 'Repeated active wags must guide a targeted clear-path block into the tub.');
assert.ok(contactWags >= 3 && contactWags <= 6,
  `A representative block should need a few genuine contacts, not one touch or a long grind; got ${contactWags} wags.`);
const collisionStopped = createGirlsEncounter(compactConfig({
  legoTub: { id: 'tub', label: 'tub', position: { x: -200, y: 0 }, radius: 24 },
}));
for (const girl of collisionStopped.girls) { girl.mode = 'tidying'; girl.leftPlayArea = true; }
Object.assign(collisionStopped.lego[0], directionalTail.arc[3], { scoot: null });
const beforeBlockedSweep = { x: collisionStopped.lego[0].x, y: collisionStopped.lego[0].y };
const blockedDirection = {
  x: collisionStopped.tub.position.x - collisionStopped.lego[0].x,
  y: collisionStopped.tub.position.y - collisionStopped.lego[0].y,
};
const blockedLength = Math.hypot(blockedDirection.x, blockedDirection.y);
blockedDirection.x /= blockedLength;
blockedDirection.y /= blockedLength;
const blockedNext = {
  x: collisionStopped.lego[0].x + blockedDirection.x * GIRLS_PROTOTYPE.sweepSpeed * 0.2,
  y: collisionStopped.lego[0].y + blockedDirection.y * GIRLS_PROTOTYPE.sweepSpeed * 0.2,
};
sweepLego(collisionStopped, {
  player: sweepPlayer, pose: directionalPose, tail: directionalTail, dt: 0.2,
  solids: [{ type: 'rect', x: blockedNext.x - 7, y: blockedNext.y - 7, width: 14, height: 14 }],
});
assert.deepEqual({ x: collisionStopped.lego[0].x, y: collisionStopped.lego[0].y }, beforeBlockedSweep,
  'Lego must stop instead of entering solid geometry.');

const callSchedule = broichanCallSchedule();
assert.equal(callSchedule.duration, BROICHAN_CALL_DURATION);
assert.ok(callSchedule.whine.toHz > callSchedule.whine.fromHz && callSchedule.snorts.length >= 2,
  'The call must contain an audible rising whine and multiple snorts.');
const catEncounter = createGirlsEncounter(compactConfig({
  girls: ids.map((id, index) => ({
    id, label: id, colour: '#fff', spawn: { x: 70 + index * 20, y: 0 }, initialMode: 'tidying',
  })),
  cat: {
    id: 'cat', label: 'cat', position: { x: 0, y: 0 },
    lucyApproachRoute: [{ x: 20, y: 0 }],
    lucyReturnRoute: [{ x: 110, y: 0 }],
  },
  requireCatRemoval: true,
}));
for (const girl of catEncounter.girls) girl.roomItemsRemaining = 2;
const callingPlayer = { x: 0, y: 40, radius: 14 };
const catIntruder = { x: 30, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
let catWarning = '';
const catDefense = repelPlayerFromCat(catEncounter, catIntruder, {
  canStand: () => true,
  onMessage: message => { catWarning = message; },
});
assert.equal(catDefense.pushed, true, 'The obstructing cat must drive Broichan out of its guarded area.');
assert.ok(distance(catIntruder, catEncounter.cat)
  >= GIRLS_PROTOTYPE.catGuardRadius + catIntruder.radius,
  'The cat must leave Broichan beyond its guarded edge.');
assert.match(catWarning, /Hold Space nearby to call Lucy/);
assert.equal(catEncounter.cat.warningRemaining, 2);
assert.equal(catEncounter.catIntrusions, 1);
assert.ok(distance(catIntruder, catEncounter.cat) <= GIRLS_PROTOTYPE.lucyCallRange,
  'The push must leave Broichan close enough to summon Lucy.');
catEncounter.girls.find(girl => girl.id === 'lucy').mode = 'tidying';
assert.equal(canCallLucy(catEncounter, catIntruder), true,
  'Lucy must remain summonable from the cat-safe side of the boundary.');
emitFart(catEncounter, { origin: { x: -20, y: 0 }, direction: { x: 1, y: 0 }, solids: [] });
assert.equal(catEncounter.cat.mode, 'obstructing', 'Farting must not remove or pacify the cat.');
assert.equal(catNeedsLucy(catEncounter), true);
assert.equal(canCallLucy(catEncounter, callingPlayer), true);
assert.equal(beginLucyCall(catEncounter, callingPlayer), true);
updateGirls(catEncounter, GIRLS_PROTOTYPE.lucyCallHold / 2,
  { player: callingPlayer, callHeld: true, solids: [], isWalkable: () => true });
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'tidying');
updateGirls(catEncounter, 0.01,
  { player: callingPlayer, callHeld: false, solids: [], isWalkable: () => true });
assert.equal(catEncounter.lucyCall, null, 'Releasing Space early must cancel the appeal.');
let summoned = 0;
beginLucyCall(catEncounter, callingPlayer);
updateGirls(catEncounter, GIRLS_PROTOTYPE.lucyCallHold + 0.01, {
  player: callingPlayer, callHeld: true, solids: [], isWalkable: () => true,
  onLucySummoned: () => { summoned += 1; },
});
assert.equal(summoned, 1);
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'going-to-cat');
const whileLucyApproaches = { x: 30, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(repelPlayerFromCat(catEncounter, whileLucyApproaches, { canStand: () => true }).pushed, true,
  'The cat boundary must remain until Lucy physically reaches and collects it.');
for (let frame = 0; frame < 300 && catEncounter.cat.mode !== 'cuddling-in-room'; frame += 1) {
  updateGirls(catEncounter, 1 / 60,
    { player: { x: -100, y: -100, radius: 14 }, callHeld: false, solids: [], isWalkable: () => true });
}
assert.equal(catNeedsLucy(catEncounter), false, 'Lucy must remove the cat from the obstruction.');
assert.equal(catEncounter.cat.mode, 'cuddling-in-room');
const afterCollection = { x: catEncounter.cat.x, y: catEncounter.cat.y, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(repelPlayerFromCat(catEncounter, afterCollection, { canStand: () => true }).pushed, false,
  'The guarded boundary must disappear after Lucy has collected the cat.');
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'tidying',
  'Lucy must resume tidying after taking the cat to her room.');

// Run the real game input/update path for F, pause, telemetry and restart.
async function gameHarness(search = '?scenario=girls') {
  const drawing = new Proxy({}, { get: () => () => {} });
  const elements = new Map();
  const listeners = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, style: {}, dataset: {}, textContent: '', value: '', disabled: false,
      classList: { toggle() {} }, setAttribute() {}, focus() {}, blur() {},
      addEventListener(type, callback) { this.listeners[type] = callback; }, listeners: {},
      getContext: () => drawing, getBoundingClientRect: () => ({ width: 1000, height: 800 }),
    });
    return elements.get(id);
  };
  element('#controls-panel').hidden = true;
  const gameUrl = new URL('../src/game.js', import.meta.url);
  const original = readFileSync(gameUrl, 'utf8');
  const importPattern = /^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];\n/gm;
  const bindings = {};
  for (const match of original.matchAll(importPattern)) {
    const exports = await import(new URL(match[2].split('?')[0], gameUrl));
    for (const name of match[1].replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean)) {
      const [imported, local = imported] = name.split(/\s+as\s+/);
      bindings[local] = exports[imported];
    }
  }
  const sandbox = vm.createContext({
    ...bindings, Math, URLSearchParams, performance: { now: () => 0 }, requestAnimationFrame() {},
    window: { location: { search }, addEventListener: (type, callback) => listeners.set(type, callback),
      localStorage: { getItem: () => null, setItem() {} } },
    document: { querySelector: element, querySelectorAll: () => [] },
  });
  vm.runInContext(original.replace(importPattern, ''), sandbox);
  const run = source => vm.runInContext(source, sandbox);
  const key = name => listeners.get('keydown')({ key: name, code: name === ' ' ? 'Space' : `Key${name.toUpperCase()}`, repeat: false,
    target: { tagName: 'CANVAS' }, preventDefault() {} });
  const keyUp = name => listeners.get('keyup')({ key: name, code: name === ' ' ? 'Space' : `Key${name.toUpperCase()}`,
    target: { tagName: 'CANVAS' }, preventDefault() {} });
  return { run, key, keyUp, element };
}

const game = await gameHarness();
assert.deepEqual(JSON.parse(game.run('JSON.stringify(state.girls.girls.map(g=>g.id))')), ids);
const authoredRouteFailures = JSON.parse(game.run(`(() => {
  const encounter = state.girls;
  state.girls = null;
  const probes = [
    { point: girlsConfig.playerSpawn, radius: state.player.radius },
    ...girlsConfig.girls.map(girl => ({ point: girl.spawn, radius: encounter.girls[0].radius })),
    ...girlsConfig.lego.map(piece => ({ point: piece.position, radius: encounter.lego[0].radius })),
    ...Object.values(girlsConfig.roomRoutes).flat().map(point => ({ point, radius: encounter.girls[0].radius })),
    ...Object.values(girlsConfig.returnRoutes).flat().map(point => ({ point, radius: encounter.girls[0].radius })),
    ...(girlsConfig.cat ? [girlsConfig.cat.position, ...girlsConfig.cat.lucyApproachRoute, ...girlsConfig.cat.lucyReturnRoute]
      .map(point => ({ point, radius: encounter.girls[0].radius })) : []),
    ...girlsConfig.roamTargets.map(target => ({ point: target.position, radius: encounter.girls[0].radius })),
    ...[girlsConfig.couchAcrobatics.approach, girlsConfig.couchAcrobatics.stand]
      .map(point => ({ point, radius: encounter.girls[0].radius })),
  ];
  const blocked = probes.filter(({ point, radius }) => !canStandAt(point.x, point.y, radius))
    .map(({ point, radius }) => ({ x: Math.round(point.x), y: Math.round(point.y), floor: hasFloorAt(point.x, point.y, radius),
      solids: solids.filter(solid => circleTouchesSolid(point.x, point.y, radius, solid)).map(solid => solid.id) }));
  state.girls = encounter;
  return JSON.stringify(blocked);
})()`));
assert.deepEqual(authoredRouteFailures, [],
  `All authored actor, Lego and route points must be on clear default-layout floor: ${JSON.stringify(authoredRouteFailures)}`);
assert.equal(game.run('state.debugTimerFrozen'), true);
assert.equal(game.run('state.looseItems.length'), 0, 'Scenario Lego must not enter mouth-item ownership.');
assert.equal(game.run('state.originalItemCount'), 22, 'The global count includes twelve Lego and ten room items.');
assert.equal(game.run('canStandAt(state.girls.girls[1].x, state.girls.girls[1].y, state.player.radius)'), false,
  'The real player collision path must treat girls as physical actors.');
assert.equal(game.run('girlsConfig.couchAcrobatics.furnitureId'), 'living-grey-sofa');
assert.equal(game.run('girlsConfig.couchAcrobatics.approach.y < girlsConfig.couchAcrobatics.seated.y'
  + ' && girlsConfig.couchAcrobatics.seated.y < girlsConfig.couchAcrobatics.stand.y'), true,
  'The baseline couch routine must travel north-to-south over the back and onto the seat.');
const realRoamRoutes = JSON.parse(game.run(`JSON.stringify(girlsConfig.roamTargets.map(target=>({
  id:target.id, routeLength:planGirlRoute(state.girls.girls[0],target.position)?.length??0
})))`));
assert.equal(realRoamRoutes.every(target => target.routeLength > 0), true,
  `Every configured shared-house destination must be reachable by a girl: ${JSON.stringify(realRoamRoutes)}`);

const boundaryGame = await gameHarness();
boundaryGame.run(`state.player.x=state.girls.playCircle.centre.x;
  state.player.y=state.girls.playCircle.centre.y;
  state.player.velocity={x:0,y:0}; update(1/60)`);
assert.equal(boundaryGame.run('Boolean(state.girls.playCirclePush)'), true,
  'The nearest girl must begin a physical intervention in the real house.');
assert.ok(boundaryGame.run('Math.hypot(state.player.x-state.girls.playCircle.centre.x,state.player.y-state.girls.playCircle.centre.y)')
  < boundaryGame.run('state.girls.playCircle.radius+state.player.radius'),
  'The intervention must not teleport Broichan straight to the edge.');
assert.equal(boundaryGame.run('state.girls.playCircleIntrusions'), 1);
assert.match(boundaryGame.element('#status-text').textContent, /coming to push Broichan out/);
boundaryGame.run('for(let frame=0;frame<900&&state.girls.playCirclePush;frame+=1)update(1/60)');
assert.equal(boundaryGame.run('Boolean(state.girls.playCirclePush)'), false,
  'The physical push must finish over time in the real house.');
assert.ok(boundaryGame.run('Math.hypot(state.player.x-state.girls.playCircle.centre.x,state.player.y-state.girls.playCircle.centre.y)')
  >= boundaryGame.run('state.girls.playCircle.radius+state.player.radius'),
  'The girl must release Broichan completely beyond the play-circle edge.');
assert.match(boundaryGame.element('#status-text').textContent, /releases Broichan outside the play circle/);
boundaryGame.run(`state.girls.girls.forEach(g=>{g.mode='reacting'});
  state.player.x=state.girls.playCircle.centre.x;
  state.player.y=state.girls.playCircle.centre.y; update(1/60)`);
assert.equal(boundaryGame.run('state.player.x'), boundaryGame.run('state.girls.playCircle.centre.x'),
  'The play-circle shove must be gone after the girls start reacting to the fart.');
assert.equal(boundaryGame.run('state.player.y'), boundaryGame.run('state.girls.playCircle.centre.y'));

game.run('updateHud()');
assert.equal(game.element('#girls-readout').dataset.girlIds, 'elizabeth,julia,lucy');
game.key('f');
game.run(`update(${FART_EMIT_TIME + 0.01})`);
assert.equal(game.run('state.girls.fartSupply'), Infinity, 'The real birthday encounter must not spend fart supply.');
game.run('updateHud()');
assert.doesNotMatch(game.element('#girls-readout').textContent, /FARTS|∞|unlimited/i,
  'Unlimited farting must not be displayed as a HUD resource.');
const pausedAt = game.run('state.animationTime');
game.run('controlsPanel.hidden=false; update(1)');
assert.equal(game.run('state.animationTime'), pausedAt, 'Controls must pause the real encounter update.');
game.run('controlsPanel.hidden=true');
game.key('r');
assert.equal(game.run('state.girls.fartSupply'), Infinity, 'R must restore unlimited birthday-day farting.');
assert.equal(game.run('state.girls.girls.every(g=>g.mode==="playing")'), true);

const routedGame = await gameHarness();
routedGame.key('f');
routedGame.run(`update(${FART_EMIT_TIME + 0.01})`);
routedGame.run('for(let frame=0;frame<2400&&state.girls.girls.some(g=>g.mode!=="tidying");frame+=1)update(1/60)');
const routedModes = JSON.parse(routedGame.run('JSON.stringify(state.girls.girls.map(g=>({id:g.id,mode:g.mode,x:g.x,y:g.y,routeIndex:g.routeIndex,waiting:g.waitingForRoute})))'));
assert.equal(routedGame.run('state.girls.girls.every(g=>g.mode==="tidying")'), true,
  `All three girls must traverse the real accepted layout and remain in their own rooms: ${JSON.stringify(routedModes)}`);
assert.equal(routedGame.run('canStandAt(state.girls.cat.x,state.girls.cat.y,state.player.radius)'), false,
  'The obstructing cat must use the real player collision path.');
assert.equal(routedGame.run(`(() => {
  state.player.x = girlsConfig.cat.position.x - 62;
  state.player.y = girlsConfig.cat.position.y;
  return canStandAt(state.player.x,state.player.y,state.player.radius);
})()`), true, 'Broichan needs a clear calling position near the cat.');
routedGame.key(' ');
routedGame.run(`update(${GIRLS_PROTOTYPE.lucyCallHold + 0.01})`);
assert.equal(routedGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Holding real Space input near the cat must summon Lucy.');
routedGame.keyUp(' ');
routedGame.run('state.player.x=state.girls.cat.x+48; state.player.y=state.girls.cat.y');
routedGame.run('for(let frame=0;frame<3000&&state.girls.cat.mode!=="cuddling-in-room";frame+=1)update(1/60)');
assert.equal(routedGame.run('state.girls.cat.mode'), 'cuddling-in-room',
  'Lucy must carry the cat through the real house route to her room.');
assert.equal(routedGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'tidying');

const catGuardGame = await gameHarness();
catGuardGame.run(`state.girls.girls.forEach(g=>{g.mode='tidying';g.leftPlayArea=true});
  state.player.x=state.girls.cat.x-30; state.player.y=state.girls.cat.y;
  state.player.velocity={x:0,y:0}; update(1/60)`);
assert.ok(catGuardGame.run('Math.hypot(state.player.x-state.girls.cat.x,state.player.y-state.girls.cat.y)')
  >= GIRLS_PROTOTYPE.catGuardRadius + catGuardGame.run('state.player.radius'),
  'The real house collision path must eject Broichan from the cat boundary.');
assert.match(catGuardGame.element('#status-text').textContent, /cat hisses.*call Lucy/i);
assert.equal(catGuardGame.run('state.girls.catIntrusions'), 1);
assert.ok(catGuardGame.run('Math.hypot(state.player.x-state.girls.cat.x,state.player.y-state.girls.cat.y)')
  <= GIRLS_PROTOTYPE.lucyCallRange,
  'The real shove point must remain inside Lucy-call range.');
catGuardGame.key(' ');
catGuardGame.run(`update(${GIRLS_PROTOTYPE.lucyCallHold + 0.01})`);
assert.equal(catGuardGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Only the Lucy call should begin removing the guarded cat.');
catGuardGame.keyUp(' ');

const immediateCallGame = await gameHarness();
immediateCallGame.run(`state.player.x=state.girls.cat.x-${GIRLS_PROTOTYPE.lucyCallRange - 4};
  state.player.y=state.girls.cat.y; state.player.velocity={x:0,y:0}`);
immediateCallGame.key(' ');
assert.match(immediateCallGame.element('#status-text').textContent, /Hold Space.*Lucy/i,
  'Real Space input near the cat must start Lucy’s call immediately.');
immediateCallGame.run(`update(${GIRLS_PROTOTYPE.lucyCallHold + 0.01})`);
assert.equal(immediateCallGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Lucy must answer from her initial playing state.');
assert.equal(immediateCallGame.run('state.girls.girls.find(g=>g.id==="lucy").leftPlayArea'), true);
immediateCallGame.keyUp(' ');
immediateCallGame.run('state.player.x=state.girls.cat.x+100; state.player.y=state.girls.cat.y');
immediateCallGame.run('for(let frame=0;frame<3000&&state.girls.cat.mode!=="cuddling-in-room";frame+=1)update(1/60)');
assert.equal(immediateCallGame.run('state.girls.cat.mode'), 'cuddling-in-room',
  'The initial-state Lucy call must complete over the real collision layout.');

const backgroundGame = await gameHarness();
backgroundGame.key('f');
backgroundGame.run(`update(${FART_EMIT_TIME + 0.01}); state.player.x=-500; state.player.y=-500`);
backgroundGame.run('for(let frame=0;frame<4200&&roomItemsRemaining(state.girls)>0;frame+=1)update(1/60)');
const roamedBeyondLibrary = backgroundGame.run(`(() => {
  let beyond=false;
  for(let frame=0;frame<2400&&(state.girls.messCreatedCount<state.girls.messTarget||!beyond);frame+=1){
    update(1/60);
    if(state.girls.girls.some(g=>g.x>${planPoint(371, 947).x + GIRLS_PROTOTYPE.girlRadius})) beyond=true;
  }
  return beyond;
})()`);
assert.equal(backgroundGame.run('roomItemsRemaining(state.girls)'), 0);
assert.equal(roamedBeyondLibrary, true,
  'Returned girls must use real collision-aware routes beyond the library into the shared house.');
assert.equal(backgroundGame.run('state.looseItems.length'), 3,
  'The wandering girls must add three ordinary, cleanable objects to the shared item system.');
assert.equal(JSON.stringify(backgroundGame.run('state.looseItems.map(item=>item.type).sort()')), JSON.stringify(['book', 'mug', 'shoe']));
assert.equal(backgroundGame.run('state.looseItems.every(item=>item.required&&item.correctStorageId)'), true);
assert.equal(backgroundGame.run(`(() => {
  const encounter=state.girls; state.girls=null;
  const clear=state.looseItems.every(item=>hasFloorAt(item.position.x,item.position.y,item.radius)&&!hitsSolid(item.position.x,item.position.y,item.radius));
  state.girls=encounter; return clear;
})()`), true, 'Every dropped book must land on clear, retrievable floor.');
assert.equal(backgroundGame.run('state.originalItemCount'), 25, 'Wandering mess increases the live total from 22 to 25.');
assert.equal(backgroundGame.run(`state.girls.girls.every(g=>[
  'mischief','roaming-to-destination','approaching-couch','couch-flipping','couch-sitting','couch-standing-up'
].includes(g.mode))`), true);
backgroundGame.run('for(let frame=0;frame<1200;frame+=1)update(1/60)');
assert.equal(backgroundGame.run('state.girls.girls.every(g=>Number.isFinite(g.x)&&Number.isFinite(g.y))'), true,
  'Long-running house roaming and couch acrobatics must preserve valid actor positions.');

const couchGame = await gameHarness();
const couchResult = JSON.parse(couchGame.run(`(() => {
  const julia=state.girls.girls.find(g=>g.id==='julia');
  state.girls.girls.filter(g=>g.id!=='julia').forEach(g=>{g.mode='tidying';g.leftPlayArea=true});
  julia.mode='mischief'; julia.leftPlayArea=false; julia.roamActivityRemaining=0;
  state.girls.random=()=>0; state.player.x=-500; state.player.y=-500;
  const seen=[];
  for(let frame=0;frame<3000;frame+=1){
    update(1/60);
    if(!seen.includes(julia.mode))seen.push(julia.mode);
    if(seen.includes('couch-standing-up')&&julia.mode==='mischief')break;
  }
  return JSON.stringify({seen,mode:julia.mode,routeIndex:julia.routeIndex,routeLength:julia.route?.length,
    waiting:julia.waitingForRoute,x:julia.x,y:julia.y,target:julia.route?.[julia.routeIndex]});
})()`));
const couchModes = couchResult.seen;
for (const mode of ['approaching-couch', 'couch-flipping', 'couch-sitting', 'couch-standing-up']) {
  assert.equal(couchModes.includes(mode), true,
    `The real applied sofa routine must include ${mode}; saw ${JSON.stringify(couchResult)}.`);
}

const overlappingStunGame = await gameHarness();
overlappingStunGame.run(`(() => {
  const girl=state.girls.girls[0];
  girl.mode='cuddling';
  state.girls.cuddledBy=girl.id;
  state.player.impactRecovery=${DIRECT_IMPACT_RECOVERY_SECONDS};
  state.player.impactBounceRemaining=0;
})()`);
overlappingStunGame.run('update(1)');
assert.equal(overlappingStunGame.run('state.player.impactRecovery'), 0,
  'An overlapping cuddle must not freeze Broichan in the stunned state.');
assert.equal(overlappingStunGame.run('state.girls.cuddledBy'), 'elizabeth',
  'Recovery ends the stun without silently cancelling the cuddle.');

const heldSweepGame = await gameHarness();
heldSweepGame.key('t');
heldSweepGame.run('update(3)');
assert.equal(heldSweepGame.run('state.player.action?.kind'), 'sweep');
assert.equal(heldSweepGame.run('state.player.action?.held'), true,
  'Holding T must keep sweeping beyond the one-shot animation duration.');
const beforeBackingY = heldSweepGame.run('state.player.y');
heldSweepGame.key('w');
heldSweepGame.run('update(0.1)');
assert.ok(heldSweepGame.run('state.player.y') < beforeBackingY,
  'W while T is held must move Broichan north.');
assert.ok(heldSweepGame.run('state.player.facing.y') > 0.99,
  'While moving north under T, Broichan must face south and back tail-first into the movement.');
assert.equal(heldSweepGame.run('state.player.action?.held'), true,
  'Movement must not interrupt a held tail sweep.');
heldSweepGame.keyUp('t');
heldSweepGame.run('update(0.2)');
assert.equal(heldSweepGame.run('state.player.action'), null,
  'Releasing T must finish the sweep even if a movement key remains held.');
heldSweepGame.keyUp('w');

const movingIntoSweepGame = await gameHarness();
movingIntoSweepGame.key('w');
movingIntoSweepGame.run('update(0.05)');
const beforeHeldTransition = movingIntoSweepGame.run('state.player.y');
movingIntoSweepGame.key('t');
movingIntoSweepGame.run('update(0.05)');
assert.ok(movingIntoSweepGame.run('state.player.y') < beforeHeldTransition,
  'Pressing T while already moving must preserve the held direction without a key-repeat delay.');
assert.ok(movingIntoSweepGame.run('state.player.facing.y') > 0.99);
movingIntoSweepGame.keyUp('t');
movingIntoSweepGame.keyUp('w');

const cancelledGame = await gameHarness();
cancelledGame.key('f');
cancelledGame.run(`update(${FART_EMIT_TIME / 2})`);
cancelledGame.key('w');
cancelledGame.run(`update(${FART_EMIT_TIME})`);
cancelledGame.keyUp('w');
assert.equal(cancelledGame.run('state.girls.fartSupply'), Infinity,
  'Movement before the emission moment must cancel F without spending supply.');

console.log('Girls encounter PASS: physical play-circle restraint/release, ordinary all-girls fart reaction, unlimited birthday-day farting, collision-aware whole-house roaming, Julia couch flips, persistent room routes, contextual held-Space Lucy call, cat carrying, physical gas/cuddle rules, directional Lego sweeping, DOM telemetry, pause and restart.');
