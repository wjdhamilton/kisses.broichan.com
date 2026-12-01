import assert from 'node:assert/strict';
import { gameHarness as sharedGameHarness } from './lib/game-harness.mjs';
import { localSeatFront } from '../src/house-finishes.js';
import { furnitureLocalVector } from '../src/furniture-placements.js';
import { MAX_HEAD_TURN, personHeadings } from '../src/head-turn.js';
import { actionPose, FART_EMIT_TIME, startAction } from '../src/broichan-actions.js';
import {
  GIRLS_PROTOTYPE,
  GIRL_FUTURE_TRAITS,
  beginLucyCall,
  beginPlayCirclePush,
  canCallLucy,
  catNeedsLucy,
  createGirlsEncounter,
  requestGirlsLego,
  advanceLegoTip,
  emitFart,
  girlsFartAvailable,
  gasTouchesGirl,
  gasVisibleDistance,
  girlById,
  girlsInPlayArea,
  girlsBlockingLegoSweep,
  girlsRestrainingPlayer,
  legoRemaining,
  lucyCallAvailability,
  roomItemsRemaining,
  sweepLego,
  tryStartCuddle,
  updateGirls,
  updatePlayCirclePush,
} from '../src/girls-encounter.js';
import { GIRLS_SCENARIOS, girlsScenario } from '../src/girls-scenario.js';
import { GIRL_PALETTES, drawGirl, drawGirlsEncounter, drawCuddleCountdown } from '../src/girls-renderer.js';
import { CAT_PROTOTYPE, catById, createCatSystem, reactPlayerToCats, seededCatRandom, settleCatWithLucy } from '../src/cat-system.js';
import { catsScenario, placeCatsScenario } from '../src/cats-scenario.js';
import { sweepTailGeometry } from '../src/broichan-renderer.js';
import { planPoint } from '../src/house-plan.js';
import { BROICHAN_CALL_DURATION, broichanCallSchedule } from '../src/broichan-call-audio.js';
import { DIRECT_IMPACT_RECOVERY_SECONDS } from '../src/collision-response.js';
import { DEFAULT_LEVEL_DATA } from '../src/furniture-defaults.js';
import { SPRINT_SPEED, WALK_SPEED } from '../src/movement-physics.js';
import { findForcedReturnRoute } from '../src/restricted-wing.js';

const ids = GIRLS_SCENARIOS.reading.girls.map(girl => girl.id);
const girlsCatConfig = placeCatsScenario(catsScenario('girls'), [
  ...DEFAULT_LEVEL_DATA.layers.furniture,
  ...DEFAULT_LEVEL_DATA.layers.fixedFixtures,
]);
const girlsCatId = girlsCatConfig.requiredCatIds[0];
const createGirlsCats = () => createCatSystem(girlsCatConfig);
const girlsCat = system => catById(system, girlsCatId);
assert.deepEqual(ids, ['elizabeth', 'julia', 'lucy']);
assert.deepEqual(Object.keys(GIRL_FUTURE_TRAITS), ids);
assert.deepEqual([GIRLS_PROTOTYPE.messDropMinDistance, GIRLS_PROTOTYPE.messDropMaxDistance], [24, 48],
  'Returned girls should create their wandering mess after roughly half the previous travel distance.');
assert.equal(girlsScenario('missing'), GIRLS_SCENARIOS.reading);
assert.equal(girlsScenario('cuddle-timer').preLegoCuddleSeconds, 3);
assert.equal(girlsScenario('cuddle-timer').cuddleGirlId, 'lucy');

// Opening cuddles cost bounded playing time, without the later fart escape.
for (const fps of [30, 60, 120]) for (const id of ids) {
  const opening = createGirlsEncounter(girlsScenario('houseOpening'));
  const girl = girlById(opening, id);
  girl.mode = 'roaming-to-destination';
  const player = { x: girl.x + 29, y: girl.y, radius: 14, impactRecovery: 0 };
  assert.equal(girlsFartAvailable(opening), false);
  const before = JSON.stringify({ supply: opening.fartSupply, girls: opening.girls, gas: opening.gasClouds });
  assert.equal(emitFart(opening, { origin: player, direction: { x: -1, y: 0 } }).emitted, false);
  assert.equal(JSON.stringify({ supply: opening.fartSupply, girls: opening.girls, gas: opening.gasClouds }), before,
    'Locked farting cannot consume supply, move a girl or create gas.');
  opening.fartSupply = 0;
  assert.equal(tryStartCuddle(opening, player, id), true, 'A timed cuddle remains escapable with no fart supply.');
  const position = { x: girl.x, y: girl.y };
  for (let frame = 0; frame < fps * 3 - 1; frame++) updateGirls(opening, 1 / fps, { playerBusy: true });
  assert.equal(opening.cuddledBy, id, 'The opening cuddle must last the full three seconds.');
  assert.deepEqual({ x: girl.x, y: girl.y }, position, 'A cuddling girl stays physically in place.');
  requestGirlsLego(opening);
  assert.equal(opening.cuddledBy, id, 'Completing furniture must not shorten an existing cuddle.');
  updateGirls(opening, 1 / fps, { playerBusy: true, planRoute: () => null });
  assert.equal(opening.cuddledBy, null);
  assert.equal(opening.cuddleReleasedCount, 1);
  assert.equal(girlsFartAvailable(opening), false, 'Gathering is still before Lego play.');
  girl.mode = 'mischief'; opening.legoStage = 'packed';
  assert.equal(tryStartCuddle(opening, player, id), false, 'Release grace prevents immediate recapture.');
  opening.legoStage = 'tipping';
  assert.equal(girlsFartAvailable(opening), false);
  opening.legoStage = 'out';
  assert.equal(girlsFartAvailable(opening), true);
}
{
  const opening = createGirlsEncounter(girlsScenario('houseOpening'));
  const girl = opening.girls[0];
  assert.equal(tryStartCuddle(opening, { x: girl.x + 80, y: girl.y }, girl.id), false,
    'Keeping distance avoids the opening cuddle.');
  assert.equal(tryStartCuddle(opening, { x: girl.x + 29, y: girl.y }, girl.id, {
    solids: [{ type: 'rect', x: girl.x + 13, y: girl.y - 20, width: 3, height: 40 }],
  }), false, 'Girls cannot catch Broichan through a wall.');
}
console.log('Opening cuddle PASS: locked shared farting, roaming contact, three-second release at 30/60/120 fps, stage transition, distance/wall avoidance and release grace.');

// All three girls share the same cooldown after a cuddle ends.
assert.equal(GIRLS_PROTOTYPE.cuddleReleaseGrace, 5);
const seconds = 5;
for (const fps of [30, 60, 120]) for (const timed of [true, false]) for (const releaseId of ids) {
  const encounter = createGirlsEncounter(timed ? girlsScenario('houseOpening')
    : { ...GIRLS_SCENARIOS.reading, cuddleEnabled: true });
  const girl = girlById(encounter, releaseId);
  girl.mode = 'mischief';
  const player = { x: girl.x - 29, y: girl.y, radius: 14, impactRecovery: 0 };
  assert.equal(tryStartCuddle(encounter, player, girl.id), true);
  if (timed) {
    for (let frame = 0; frame < fps * 3; frame++) updateGirls(encounter, 1 / fps, { playerBusy: true });
  } else {
    // Isolate the fart escape from reactions by other girls.
    for (const candidate of encounter.girls) if (candidate !== girl) candidate.y += 500;
    assert.ok(emitFart(encounter, { origin: player, direction: { x: -1, y: 0 }, solids: [] }).affected
      .some(candidate => candidate.id === girl.id));
  }
  assert.equal(encounter.cuddledBy, null);
  assert.equal(encounter.cuddleReleaseRemaining, seconds);
  assert.equal(encounter.cuddleDuration, null, 'Release clears the countdown duration.');
  const readyGirls = () => encounter.girls.forEach((candidate, index) => {
    const angle = index * 2 * Math.PI / encounter.girls.length;
    Object.assign(candidate, { x: player.x + Math.cos(angle) * 29,
      y: player.y + Math.sin(angle) * 29, mode: 'mischief' });
  });
  for (let frame = 0; frame < fps * seconds; frame++) {
    readyGirls();
    for (const candidate of encounter.girls) assert.equal(tryStartCuddle(encounter, player, candidate.id), false,
      `No girl may recapture Broichan during the shared cooldown after ${releaseId}’s cuddle.`);
    updateGirls(encounter, 1 / fps, { playerBusy: true, isWalkable: () => false, planRoute: () => null });
  }
  readyGirls();
  assert.equal(encounter.cuddleReleaseRemaining, 0, 'Each cooldown must expire at its exact duration at every frame rate.');
  assert.equal(tryStartCuddle(encounter, player, encounter.girls[1].id), true,
    'Another girl can start a fresh cuddle once the shared cooldown has elapsed.');
}
{
  const game = await gameHarness('?stage=rug');
  game.advance(60);
  game.run('state.girls.cuddleReleaseRemaining=5');
  game.key('h'); game.keyUp('h'); game.advance(2);
  assert.equal(game.run('state.girls.cuddleReleaseRemaining'), 5, 'Controls pauses the cooldown with play.');
  game.key('h'); game.keyUp('h'); game.advance(1);
  assert.ok(Math.abs(game.run('state.girls.cuddleReleaseRemaining') - 4) < 1e-8);
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.girls.cuddleReleaseRemaining'), 0, 'Restart clears the previous run’s cooldown.');
  assert.equal(game.run('state.girls.bedroomHoldRemaining'), 60, 'Restart restores the bedroom hold.');
}

// The small ring reads real release state, empties with the timer, remains
// legible at different zoom levels, and never invents a timer for F escapes.
function countdownDrawing(encounter, player, scale = 1) {
  const arcs = [], text = [];
  const context = new Proxy({ arc(...args) { arcs.push(args); }, fillText(value) { text.push(value); } },
    { get(target, key) { return key in target ? target[key] : () => {}; } });
  const drawn = drawCuddleCountdown(context, { encounter, player, scale });
  return { drawn, arcs, text };
}
for (const fps of [30, 60, 120]) {
  const encounter = createGirlsEncounter(girlsScenario('houseOpening'));
  const girl = encounter.girls[0]; girl.mode = 'mischief';
  const player = { x: girl.x - 29, y: girl.y, radius: 14 };
  assert.equal(countdownDrawing(encounter, player).drawn, false);
  assert.equal(tryStartCuddle(encounter, player, girl.id), true);
  assert.equal(encounter.cuddleDuration, 3);
  const full = countdownDrawing(encounter, player);
  assert.deepEqual(full.text, ['3', 'RELEASE']);
  assert.ok(Math.abs(full.arcs[1][4] - full.arcs[1][3] - Math.PI * 2) < 1e-8);
  assert.ok(full.arcs[0][0] > girl.x, 'Place the badge away from Broichan’s body.');
  for (const scale of [.65, 2.25]) assert.ok(Math.abs(countdownDrawing(encounter, player, scale).arcs[0][2] * scale - 13) < 1e-8);
  for (let frame = 0; frame < fps; frame++) updateGirls(encounter, 1 / fps, { playerBusy: true });
  const two = countdownDrawing(encounter, player);
  assert.deepEqual(two.text, ['2', 'RELEASE']);
  assert.ok(Math.abs((two.arcs[1][4] - two.arcs[1][3]) / (Math.PI * 2) - 2 / 3) < 1e-8);
  for (let frame = 0; frame < fps; frame++) updateGirls(encounter, 1 / fps, { playerBusy: true });
  assert.deepEqual(countdownDrawing(encounter, player).text, ['1', 'RELEASE']);
  for (let frame = 0; frame < fps; frame++) updateGirls(encounter, 1 / fps, { playerBusy: true });
  assert.equal(countdownDrawing(encounter, player).drawn, false, 'The ring disappears on release.');
}
{
  const encounter = createGirlsEncounter({ ...GIRLS_SCENARIOS.reading, cuddleEnabled: true });
  const girl = encounter.girls[0]; girl.mode = 'mischief';
  const player = { x: girl.x - 29, y: girl.y, radius: 14 };
  assert.equal(tryStartCuddle(encounter, player, girl.id), true);
  const cue = countdownDrawing(encounter, player);
  assert.deepEqual(cue.text, ['3', 'RELEASE']);
  assert.equal(cue.arcs.length, 2, 'An F-enabled cuddle shows its automatic release countdown too.');
  emitFart(encounter, { origin: player, direction: { x: -1, y: 0 } });
  assert.equal(countdownDrawing(encounter, player).drawn, false);
}
{
  const game = await gameHarness('?stage=rug');
  game.advance(60);
  game.run("state.girls.cuddledBy='elizabeth';state.girls.cuddleRemaining=2;state.girls.cuddleDuration=3;state.girls.girls.find(g=>g.id==='elizabeth').mode='cuddling'");
  game.key('h'); game.keyUp('h'); game.advance(1);
  assert.equal(game.run('state.girls.cuddleRemaining'), 2, 'Pausing freezes the release countdown.');
  game.key('h'); game.keyUp('h'); game.advance(.5);
  assert.ok(Math.abs(game.run('state.girls.cuddleRemaining') - 1.5) < 1e-8);
  game.run('updateHud()');
  assert.match(game.element('#status-text').textContent, /Released in 2s/);
  game.key('r', { shiftKey: true }); game.keyUp('r');
  assert.equal(game.run('state.girls.cuddleDuration'), null);
  assert.equal(game.run('state.girls.cuddledBy'), null);
}
{
  const game = await gameHarness('?scenario=girls&position=cuddle-timer');
  game.advance(.1);
  assert.equal(game.run('state.girls.cuddledBy'), 'lucy');
  assert.equal(game.run('state.girls.cuddleDuration'), 3);
  assert.ok(game.run('state.girls.cuddleRemaining > 2.8'));
  game.until('!state.girls.cuddledBy', 4);
  assert.equal(game.run('state.girls.cuddleReleaseRemaining'), 5);
  game.key('r', { shiftKey: true }); game.keyUp('r'); game.advance(.1);
  assert.equal(game.run('state.girls.cuddledBy'), 'lucy', 'The timer inspection resets deterministically.');
}

for (const fps of [30, 60, 120]) {
  const staged = createGirlsEncounter({ ...girlsScenario('houseOpening'), cuddleEnabled: false });
  assert.equal(staged.legoStage, 'packed');
  assert.equal(girlsBlockingLegoSweep(staged), 0);
  const drawnBlocks = [];
  const drawing = new Proxy({
    fillRect(x, y, width, height) { if(width===12&&height===8)drawnBlocks.push({x,y}); },
    measureText: text => ({ width: String(text).length * 6 }),
  }, { get: (target, name) => target[name] ?? (()=>{}) });
  drawGirlsEncounter(drawing, { encounter: staged });
  assert.equal(drawnBlocks.length, 0, 'Packed Lego must not render as floor clutter.');
  const packedPositions = staged.lego.map(piece=>({x:piece.x,y:piece.y,tidy:piece.tidy}));
  assert.equal(sweepLego(staged, { player:{x:0,y:0}, pose:{kind:'sweep'},
    tail:{active:true,arc:staged.lego.map(piece=>({x:piece.x,y:piece.y}))},dt:1 }), 0,
    'Even a tail crossing every configured block cannot sweep packed Lego.');
  assert.deepEqual(staged.lego.map(piece=>({x:piece.x,y:piece.y,tidy:piece.tidy})), packedPositions);
  for (const piece of staged.lego) piece.tidy = true;
  assert.equal(legoRemaining(staged), 12, 'Packing away future work is not tidying credit.');
  const before = staged.girls.map(girl=>({x:girl.x,y:girl.y}));
  assert.equal(requestGirlsLego(staged), true);
  assert.equal(requestGirlsLego(staged), false, 'Library assembly is one-shot.');
  assert.deepEqual(staged.girls.map(girl=>({x:girl.x,y:girl.y})), before,
    'Requesting Lego cannot teleport the girls back from roaming.');
  const lucy = staged.girls[0];
  lucy.x += 100;
  let blocked = true;
  const context = { player:{x:9999,y:9999,radius:14}, solids:[],
    planRoute: (girl,target)=>blocked&&girl.id==='lucy'?null:[{...target}], isWalkable:()=>true };
  for(let frame=0;frame<2*fps;frame++)updateGirls(staged,1/fps,context);
  assert.equal(staged.legoStage, 'gathering', 'A blocked girl must delay assembly instead of appearing in the library.');
  assert.equal(lucy.x, lucy.spawn.x+100, 'Rejected routes must wait without wandering away.');
  blocked=false;
  let gatherFrames=0, sawSprint=false;
  for(;gatherFrames<fps&&staged.legoStage==='gathering';gatherFrames++) {
    const from=staged.girls.map(girl=>({x:girl.x,y:girl.y}));
    updateGirls(staged,1/fps,context);
    for(const [index,girl] of staged.girls.entries()){
      const travel=Math.hypot(girl.x-from[index].x,girl.y-from[index].y);
      assert.ok(travel<=GIRLS_PROTOTYPE.legoGatherSpeed/fps+1e-7, 'Library return stays within checked sprint speed.');
      sawSprint ||= travel>GIRLS_PROTOTYPE.girlSpeed/fps+1e-7;
    }
  }
  assert.equal(GIRLS_PROTOTYPE.legoGatherSpeed,SPRINT_SPEED);
  assert.equal(sawSprint,true,'The girls actually sprint, rather than just increasing the speed limit.');
  assert.ok(gatherFrames/fps<.6,'A clear 100-unit return cannot leave the player waiting at walking pace.');
  assert.equal(staged.legoStage, 'tipping', 'Releasing the blocked route must let all girls assemble.');
  assert.equal(staged.girls.every(girl=>girl.mode==='playing'), true);
  assert.equal(staged.lego.every(piece=>!piece.tidy), true);
  assert.equal(GIRLS_PROTOTYPE.legoTipSeconds,.25);
  advanceLegoTip(staged,GIRLS_PROTOTYPE.legoTipSeconds);
  assert.equal(staged.legoStage, 'out');
  assert.equal(staged.lego.every(piece=>piece.x===piece.position.x&&piece.y===piece.position.y), true);
  drawGirlsEncounter(drawing,{encounter:staged});
  assert.equal(drawnBlocks.length,12, 'The tipped blocks must become visible floor clutter.');
  assert.equal(requestGirlsLego(staged),false,'Later updates cannot tip the same blocks again.');
}
console.log('Girls staged Lego PASS: packed rendering/workload, no early sweeping, one-shot physical assembly, blocked-route recovery and visible tipping at 30/60/120 fps.');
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
const seatClips = [];
const seatDrawing = new Proxy({ clip(rule) { seatClips.push(rule); },
  measureText: value => ({ width: value.length * 6 }) },
{ get(target, key) { return key in target ? target[key] : () => {}; } });
drawGirlsEncounter(seatDrawing, { encounter: {
  tub: null, lego: [], gasClouds: [], girls: [{
    id: 'elizabeth', label: 'Elizabeth', x: 20, y: 20,
    facing: { x: 1, y: 0 }, mode: 'seated-on-furniture', speechRemaining: 0,
    seat: { furnitureId: 'chair' },
  }],
}, furnitureItems: [
  { id: 'chair', kind: 'chair', rect: { x: 0, y: 0, width: 40, height: 40 } },
  { id: 'table', kind: 'table', rect: { x: 22, y: 0, width: 50, height: 40 } },
] });
assert.deepEqual(seatClips, ['evenodd'],
  'A higher overlapping table must hide the seated girl behind it.');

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

// The same run should give the same stride in any direction and at any frame
// rate. A blocked route must let the hair settle even while the run task is active.
const runningStrides = [];
for (const id of ['elizabeth', 'lucy']) {
  for (const [fps, angle] of [[30, 0], [60, Math.PI / 2], [120, Math.PI * 1.25]]) {
    const encounter = createGirlsEncounter(compactConfig());
    const girl = girlById(encounter, id);
    girl.mode = 'going-to-room';
    girl.fartFleeing = true;
    girl.route = [{ x: girl.x + 500 * Math.cos(angle), y: girl.y + 500 * Math.sin(angle) }];
    for (let frame = 0; frame < fps / 2; frame++) updateGirls(encounter, 1 / fps);
    const { phase, strength } = girl.stride;
    runningStrides.push({ phase, strength });
    assert.ok(phase > 0 && strength > 0.9, 'Actual running builds a full stride.');
    updateGirls(encounter, 1 / fps, { isWalkable: () => false });
    assert.ok(girl.stride.strength > 0 && girl.stride.strength < strength, 'Loose hair settles over several frames.');
    for (let frame = 0; frame < fps / 2; frame++) updateGirls(encounter, 1 / fps, { isWalkable: () => false });
    assert.equal(girl.stride.phase, phase, 'A blocked runner cannot take new steps.');
    assert.equal(girl.stride.strength, 0);
  }
}
for (const stride of runningStrides) {
  assert.ok(Math.abs(stride.phase - runningStrides[0].phase) < 1e-8);
  assert.ok(Math.abs(stride.strength - runningStrides[0].strength) < 1e-8);
}

const guardedCircle = createGirlsEncounter(compactConfig({
  playCircle: { centre: { x: 0, y: 0 }, radius: 40 },
  girls: [
    { id: 'elizabeth', label: 'Elizabeth', spawn: { x: 50, y: 0 } },
    { id: 'julia', label: 'Julia', spawn: { x: 100, y: 100 } },
    { id: 'lucy', label: 'Lucy', spawn: { x: 140, y: 100 } },
  ],
}));
function pushContext(encounter, player) {
  const canActorStand = (actor, point, { ignoreActorIds = [] } = {}) => {
    const others = [player, ...encounter.girls].filter(other => other !== actor
      && !ignoreActorIds.includes(other === player ? 'player' : other.id));
    return others.every(other => distance(point, other) >= actor.radius + other.radius - 0.001);
  };
  const canTraverse = (actor, from, to) => {
    const samples = Math.max(1, Math.ceil(distance(from, to) / 2));
    return Array.from({ length: samples }, (_, index) => {
      const t = (index + 1) / samples;
      return canActorStand(actor, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    }).every(Boolean);
  };
  return {
    player, solids: [], isWalkable: () => true, canActorStand,
    canPlayerStand: (point, radius, ignoredGirlId) => encounter.girls
      .filter(girl => girl.id !== ignoredGirlId).every(girl => distance(point, girl) >= radius + girl.radius - 0.001),
    planRoute: (actor, target) => findForcedReturnRoute({ start: actor,
      returnData: { safeReturnPoint: target, navigation: { bounds: { x: -220, y: -220, width: 520, height: 520 }, cellSize: 6 } },
      isWalkable: point => canActorStand(actor, point), canTraverse: (from, to) => canTraverse(actor, from, to) }),
  };
}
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
  const before = { x: protest.girl.x, y: protest.girl.y };
  updatePlayCirclePush(guardedCircle, 1 / 60, pushContext(guardedCircle, intrudingPlayer));
  assert.ok(distance(protest.girl, before) <= GIRLS_PROTOTYPE.playCircleApproachSpeed / 60 + 0.001);
  for (const girl of guardedCircle.girls) assert.ok(distance(girl, intrudingPlayer) >= girl.radius + intrudingPlayer.radius - 0.001,
    'The approach must go around Broichan, never through his body.');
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

const blockedCircle = createGirlsEncounter(compactConfig({
  playCircle: { centre: { x: 0, y: 0 }, radius: 40 },
  girls: [
    { id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 50, y: 0 }, exitDelay: 0 },
    { id: 'julia', label: 'Julia', colour: '#fff', spawn: { x: 100, y: 100 }, exitDelay: 0 },
    { id: 'lucy', label: 'Lucy', colour: '#fff', spawn: { x: 120, y: 100 }, exitDelay: 0 },
  ],
}));
const blockedPushPlayer = { x: 10, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
const blockedProtest = beginPlayCirclePush(blockedCircle, blockedPushPlayer, { canStand: () => true });
assert.equal(blockedProtest.girl.id, 'elizabeth');
// Let her choose a clear pushing side before the other girl walks into it.
// An initially avoidable obstruction now correctly chooses another direction.
updatePlayCirclePush(blockedCircle, 1 / 60, pushContext(blockedCircle, blockedPushPlayer));
const secondGirlBlocker = girlById(blockedCircle, 'julia');
const blockedExitDistance = blockedPushPlayer.radius + secondGirlBlocker.radius + 1;
secondGirlBlocker.x = blockedPushPlayer.x + blockedCircle.playCirclePush.direction.x * blockedExitDistance;
secondGirlBlocker.y = blockedPushPlayer.y + blockedCircle.playCirclePush.direction.y * blockedExitDistance;
assert.ok(distance(secondGirlBlocker, blockedPushPlayer) >= secondGirlBlocker.radius + blockedPushPlayer.radius,
  'The persistent second-girl fixture must begin clear of Broichan.');
assert.ok(distance(secondGirlBlocker, blockedProtest.girl) >= secondGirlBlocker.radius + blockedProtest.girl.radius,
  'The persistent second-girl fixture must begin clear of the restraining girl.');
let blockedReleaseMessage = '';
for (let frame = 0; frame < 240 && girlsRestrainingPlayer(blockedCircle); frame += 1) {
  updatePlayCirclePush(blockedCircle, 1 / 60, {
    ...pushContext(blockedCircle, blockedPushPlayer),
    onMessage: message => { blockedReleaseMessage = message; },
  });
  for (const girl of blockedCircle.girls) assert.ok(distance(girl, blockedPushPlayer) >= girl.radius + blockedPushPlayer.radius - 0.001,
    'A blocked push must release Broichan without leaving a girl overlapping him.');
}
assert.equal(girlsRestrainingPlayer(blockedCircle), false,
  'A persistent second-girl blocker must release Broichan instead of locking controls forever.');
assert.equal(blockedProtest.girl.mode, 'returning-from-push');
assert.equal(blockedPushPlayer.velocity.x, 0);
assert.equal(blockedPushPlayer.velocity.y, 0);
assert.ok(blockedCircle.playCircleReleaseRemaining > 0,
  'A short release grace must prevent another girl immediately reclaiming an obstructed push.');
assert.match(blockedReleaseMessage, /lets go because the way out is blocked/);
assert.equal(beginPlayCirclePush(blockedCircle, blockedPushPlayer, { canStand: () => true }).started, false,
  'The blocked-release grace must leave a real window in which Broichan can walk clear.');
updateGirls(blockedCircle, 3, { ...pushContext(blockedCircle, blockedPushPlayer) });
assert.equal(blockedCircle.playCircleReleaseRemaining, 0);
assert.equal(beginPlayCirclePush(blockedCircle, blockedPushPlayer, { canStand: () => true }).started, true,
  'After the full release grace, a dog still inside must receive another checked push.');
assert.equal(blockedCircle.playCircleMustExit, false, 'The release grace must not grant permanent immunity inside.');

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
assert.equal(girlsBlockingLegoSweep(open), 3);
const departing = createGirlsEncounter(compactConfig({
  playCircle: { centre: { x: 60, y: 0 }, radius: 60 },
}));
for (const girl of departing.girls) { girl.mode = 'going-to-room'; girl.leftPlayArea = true; }
assert.equal(girlsInPlayArea(departing), 3,
  'A girl can remain physically close to the Lego immediately after leaving its game.');
assert.equal(girlsBlockingLegoSweep(departing), 0,
  'Departure, including Lucy’s, must immediately unlock the tail sweep and its guidance.');
const seatConfig = compactConfig({
  girls: [{ id: 'elizabeth', label: 'Elizabeth', spawn: { x: 0, y: 0 },
    initialMode: 'mischief', roomItems: 0, messDropCount: 0 }],
  seats: { elizabeth: [{ furnitureId: 'test-chair', point: { x: 100, y: 0 },
    approaches: [{ x: 60, y: 0 }, { x: 140, y: 0 }] }] },
  furnitureSitChance: 1, random: () => 0,
  roamTargets: [], couchAcrobatics: null,
});
const seatEncounter = createGirlsEncounter(seatConfig);
const seatPlayer = { x: -100, y: 0, radius: 14 };
const seatContext = {
  player: seatPlayer, isWalkable: () => true,
  solids: [{ id: 'test-chair', type: 'rect', x: 80, y: -20, width: 40, height: 40 }],
  planRoute: (_girl, point) => [{ ...point }],
  seatAvailable: () => true,
};
for (let frame = 0; frame < 180 && seatEncounter.girls[0].mode !== 'seated-on-furniture'; frame += 1) {
  updateGirls(seatEncounter, 1 / 60, seatContext);
}
assert.equal(seatEncounter.girls[0].mode, 'seated-on-furniture',
  'A girl must walk to an applied furniture access and climb onto its seat.');
assert.deepEqual({ x: seatEncounter.girls[0].x, y: seatEncounter.girls[0].y }, { x: 100, y: 0 });
// Entering a chair from a different side cannot reverse the settled body.
const chair = { id: 'reading-chair', rotationDegrees: 45 };
const front = furnitureLocalVector(chair, localSeatFront(chair));
const readingChairContext = { ...seatContext, solids: [{ ...seatContext.solids[0], id: chair.id }] };
assert.ok(Math.abs(front.x - Math.SQRT1_2) < 1e-8 && Math.abs(front.y + Math.SQRT1_2) < 1e-8);
for (const id of ids) {
  for (const approach of seatConfig.seats.elizabeth[0].approaches) {
    const seated = createGirlsEncounter({ ...seatConfig,
      girls: [{ ...seatConfig.girls[0], id, spawn: approach }],
      seats: { [id]: [{ furnitureId: chair.id, point: { x: 100, y: 0 }, facing: front, approaches: [approach] }] },
    });
    const girl = seated.girls[0];
    for (let i = 0; i < 180 && girl.mode !== 'seated-on-furniture'; i++) updateGirls(seated, 1 / 60, readingChairContext);
    assert.equal(girl.mode, 'seated-on-furniture', `${id} must reach the chair from x=${approach.x}.`);
    assert.deepEqual(girl.facing, front);
    for (const delta of [-Math.PI, -0.2, 0, 0.2, Math.PI]) {
      const target = -Math.PI / 4 + delta;
      girl.facing = { x: Math.cos(target), y: Math.sin(target) };
      const { body, turn } = personHeadings(girl);
      assert.ok(Math.abs(body + Math.PI / 4) < 1e-8);
      assert.ok(Math.abs(Math.abs(turn) - Math.min(Math.abs(delta), MAX_HEAD_TURN)) < 1e-8);
    }
  }
}
seatPlayer.x = 60;
for (let frame = 0; frame < 420 && seatEncounter.girls[0].seat; frame += 1) {
  updateGirls(seatEncounter, 1 / 60, seatContext);
}
assert.equal(seatEncounter.girls[0].seat, null,
  'A blocked exit must recover through another clear side.');
assert.equal(seatEncounter.girls[0].x, 140);
assert.equal(seatEncounter.girls[0].mode, 'mischief');
const seatedLucyEncounter = createGirlsEncounter({ ...GIRLS_SCENARIOS.reading,
  girls: [GIRLS_SCENARIOS.reading.girls.find(girl => girl.id === 'lucy')], lego: [] });
const seatedLucy = girlById(seatedLucyEncounter, 'lucy');
seatedLucy.mode = 'seated-on-furniture';
seatedLucy.leftPlayArea = true;
seatedLucy.x = 250; seatedLucy.y = 900;
seatedLucy.seat = { furnitureId: 'test-chair', point: { x: 250, y: 900 },
  approach: { x: 210, y: 900 }, approaches: [{ x: 210, y: 900 }],
  elapsed: 0, remaining: 10 };
const seatedLucyCats = createGirlsCats();
const seatedCat = girlsCat(seatedLucyCats);
const seatedCallPlayer = { x: seatedCat.x - 10, y: seatedCat.y, radius: 14 };
const plannedSeatOrigins = [];
assert.equal(beginLucyCall(seatedLucyEncounter, seatedLucyCats, seatedCallPlayer), true);
const seatedCallContext = { player: seatedCallPlayer, cats: seatedLucyCats, callHeld: true,
  isWalkable: () => true, solids: [], canActorStand: () => true,
  planRoute: (girl, target, options = {}) => {
    plannedSeatOrigins.push(options.start ?? { x: girl.x, y: girl.y });
    return [{ ...target }];
  } };
updateGirls(seatedLucyEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, seatedCallContext);
assert.equal(seatedLucy.mode, 'climbing-off-seat',
  'Lucy must descend from furniture before walking to a summoned cat.');
assert.deepEqual(plannedSeatOrigins[0], seatedLucy.seat.approach,
  'The cat route must begin at Lucy’s floor access, not inside the furniture collider.');
updateGirls(seatedLucyEncounter, GIRLS_PROTOTYPE.furnitureClimbSeconds, seatedCallContext);
assert.equal(seatedLucy.mode, 'going-to-cat');
assert.equal(seatedLucy.seat, null);
assert.equal(legoRemaining(open), 2);
const direction = { x: 1, y: 0 };
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], []), true);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, { x: -1, y: 0 }, open.girls[0], []), false);
assert.equal(gasTouchesGirl({ x: 0, y: 0 }, direction, open.girls[0], [{ type: 'rect', x: 24, y: -20, width: 2, height: 40 }]), false);
assert.ok(gasVisibleDistance({ x: 0, y: 0 }, direction, [{ type: 'rect', x: 48, y: -20, width: 4, height: 40 }]) < 48,
  'The visible cloud must stop before a solid wall or furniture obstacle.');
const unlimitedFarts = createGirlsEncounter(GIRLS_SCENARIOS.reading);
for (let use = 0; use < 20; use += 1) {
  assert.equal(emitFart(unlimitedFarts, { origin: { x: 0, y: 0 }, direction, solids: [] }).emitted, true);
}
assert.equal(unlimitedFarts.fartSupply, Infinity, 'Prototype farting must be unlimited.');
const immediateLucy = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const immediateLucyCats = createGirlsCats();
const immediateLucyCat = girlsCat(immediateLucyCats);
const fartCarryEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
const fartCarryCats = createGirlsCats();
const fartCarryLucy = girlById(fartCarryEncounter, 'lucy');
const fartCarryCat = girlsCat(fartCarryCats);
fartCarryCat.mode = 'carried';
fartCarryCat.surface = 'carried';
fartCarryCat.carriedBy = 'lucy';
assert.equal(settleCatWithLucy(fartCarryCats, fartCarryCat.id,
  fartCarryEncounter.config.lucyLegoDestination), true);
assert.equal(fartCarryCat.surface, 'floor', 'Lucy must first have the cat beside the Lego.');
assert.ok(emitFart(fartCarryEncounter, {
  origin: { x: fartCarryLucy.x - 30, y: fartCarryLucy.y }, direction: { x: 1, y: 0 },
  cats: fartCarryCats, solids: [],
}).affected.includes(fartCarryLucy));
assert.equal(fartCarryCat.mode, 'carried', 'Lucy must pick up the Lego cat when the fart sends her away.');
assert.equal(fartCarryLucy.carriedToRoomCatId, fartCarryCat.id);
for (let frame = 0; frame < 3600 && fartCarryLucy.mode !== 'tidying'; frame += 1) {
  updateGirls(fartCarryEncounter, 1 / 60, {
    cats: fartCarryCats, player: { x: -100, y: -100, radius: 14 },
    isWalkable: () => true, solids: [],
  });
  if (fartCarryCat.mode === 'carried') assert.ok(distance(fartCarryCat, fartCarryLucy) < 2,
    'The cat must travel with Lucy throughout her room-bound route.');
}
assert.equal(fartCarryLucy.mode, 'tidying', 'Lucy must still reach her bedroom after the fart.');
assert.equal(fartCarryCat.mode, 'cuddling-in-room');
assert.equal(fartCarryCat.surface, 'furniture', 'Lucy must settle the cat in her bedroom.');
assert.equal(fartCarryLucy.carriedToRoomCatId, null);
const immediateCallingPoint = {
  x: immediateLucyCat.x - CAT_PROTOTYPE.lucyCallRange + 4,
  y: immediateLucyCat.y,
  radius: 14,
};
assert.equal(immediateLucy.girls.find(girl => girl.id === 'lucy').mode, 'playing');
assert.equal(lucyCallAvailability(immediateLucy, immediateLucyCats, immediateCallingPoint).status, 'lego-first');
assert.equal(canCallLucy(immediateLucy, immediateLucyCats, immediateCallingPoint), false,
  'Lucy must finish the Lego before answering a cat call.');
assert.equal(beginLucyCall(immediateLucy, immediateLucyCats, immediateCallingPoint), false);
immediateLucy.lego.forEach(piece => { piece.tidy = true; });
assert.equal(canCallLucy(immediateLucy, immediateLucyCats, immediateCallingPoint), true,
  'The call must unlock once the Lego is clear, even if Lucy is still beside it.');
assert.equal(beginLucyCall(immediateLucy, immediateLucyCats, immediateCallingPoint), true);
updateGirls(immediateLucy, CAT_PROTOTYPE.lucyCallHold + 0.01, {
  cats: immediateLucyCats, player: immediateCallingPoint, callHeld: true, solids: [], isWalkable: () => true,
});
const immediatelySummonedLucy = immediateLucy.girls.find(girl => girl.id === 'lucy');
assert.equal(immediatelySummonedLucy.mode, 'going-to-cat');
assert.equal(immediatelySummonedLucy.leftPlayArea, true);
assert.deepEqual(immediatelySummonedLucy.route, immediateLucyCat.lucyPlayApproachRoute,
  'A Lucy summoned from the Lego game must use the direct clear shared-area route.');

const roamingLucyEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
roamingLucyEncounter.lego.forEach(piece => { piece.tidy = true; });
const roamingLucyCats = createGirlsCats();
const roamingLucyCat = girlsCat(roamingLucyCats);
const roamingLucy = roamingLucyEncounter.girls.find(girl => girl.id === 'lucy');
roamingLucy.mode = 'roaming-to-destination';
roamingLucy.leftPlayArea = false;
roamingLucy.x = 900;
roamingLucy.y = 900;
const roamingLucyCaller = {
  x: roamingLucyCat.x - CAT_PROTOTYPE.lucyCallRange + 4,
  y: roamingLucyCat.y,
  radius: 14,
};
assert.equal(beginLucyCall(roamingLucyEncounter, roamingLucyCats, roamingLucyCaller), true,
  'Lucy must remain summonable while roaming elsewhere in the shared house.');
const dynamicLucyRoute = [{ x: 600, y: 900 }, { x: 400, y: 1000 }];
updateGirls(roamingLucyEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
  cats: roamingLucyCats, player: roamingLucyCaller, callHeld: true, solids: [], isWalkable: () => true,
  planRoute: () => dynamicLucyRoute,
});
assert.equal(roamingLucy.mode, 'going-to-cat');
assert.deepEqual(roamingLucy.route, dynamicLucyRoute,
  'A summoned roaming Lucy must plan from her current location rather than using a bedroom-only route.');
const blockedApproachEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
blockedApproachEncounter.lego.forEach(piece => { piece.tidy = true; });
const blockedApproachCats = createGirlsCats();
const blockedApproachCat = girlsCat(blockedApproachCats);
const blockedApproachLucy = blockedApproachEncounter.girls.find(girl => girl.id === 'lucy');
blockedApproachLucy.mode = 'roaming-to-destination';
blockedApproachLucy.x = 900;
blockedApproachLucy.y = 900;
const blockedApproachPlayer = {
  x: blockedApproachCat.x,
  y: blockedApproachCat.y,
  radius: 14,
};
assert.equal(beginLucyCall(blockedApproachEncounter, blockedApproachCats, blockedApproachPlayer), true);
const attemptedCatTargets = [];
updateGirls(blockedApproachEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
  cats: blockedApproachCats, player: blockedApproachPlayer, callHeld: true, solids: [], isWalkable: () => true,
  planRoute: (_girl, target) => {
    attemptedCatTargets.push(target);
    return distance(target, blockedApproachPlayer) < GIRLS_PROTOTYPE.girlRadius + blockedApproachPlayer.radius
      ? null : [{ x: 850, y: 900 }, target];
  },
});
assert.equal(blockedApproachLucy.mode, 'going-to-cat');
assert.ok(attemptedCatTargets.length > 1,
  'Lucy must try another approach when Broichan occupies the cat’s furniture access point.');
assert.notDeepEqual(blockedApproachLucy.route, blockedApproachCat.lucyApproachRoute,
  'A roaming Lucy must not fall back to a bedroom-authored route from elsewhere in the house.');
assert.ok(distance(blockedApproachLucy.route.at(-1), blockedApproachPlayer)
  >= GIRLS_PROTOTYPE.girlRadius + blockedApproachPlayer.radius);

const unreachableCatEncounter = createGirlsEncounter(GIRLS_SCENARIOS.reading);
unreachableCatEncounter.lego.forEach(piece => { piece.tidy = true; });
const unreachableCats = createGirlsCats();
const unreachableCat = girlsCat(unreachableCats);
const unreachableLucy = unreachableCatEncounter.girls.find(girl => girl.id === 'lucy');
unreachableLucy.mode = 'mischief';
const unreachablePlayer = {
  x: unreachableCat.x - CAT_PROTOTYPE.lucyCallRange + 4,
  y: unreachableCat.y,
  radius: 14,
};
assert.equal(beginLucyCall(unreachableCatEncounter, unreachableCats, unreachablePlayer), true);
let routeBlockedMessages = 0;
updateGirls(unreachableCatEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
  cats: unreachableCats, player: unreachablePlayer, callHeld: true, solids: [], isWalkable: () => true,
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

const blockedAcrobatics = createGirlsEncounter(compactConfig({
  random: () => 0,
  girls: [{ id: 'julia', label: 'Julia', colour: '#fff', spawn: { x: 0, y: 0 }, exitDelay: 0 }],
  roamTargets: [],
  couchAcrobatics: {
    girlIds: ['julia'], chance: 1,
    approach: { x: 0, y: 20 }, seated: { x: 0, y: 45 }, stand: { x: 0, y: 70 }, direction: { x: 0, y: 1 },
  },
}));
const blockedJulia = blockedAcrobatics.girls[0];
blockedJulia.mode = 'mischief';
blockedJulia.leftPlayArea = false;
blockedJulia.roamActivityRemaining = 0;
const openCouchContext = {
  player: { x: -200, y: -200, radius: 14 }, solids: [], isWalkable: () => true,
  planRoute: (_girl, target) => [target],
};
for (let frame = 0; frame < 120 && blockedJulia.mode !== 'couch-flipping'; frame += 1) {
  updateGirls(blockedAcrobatics, 1 / 60, openCouchContext);
}
assert.equal(blockedJulia.mode, 'couch-flipping');
const persistentCouchBlocker = {
  ...openCouchContext,
  blockerAt: (_girl, point) => point.y > 20.001 ? { id: 'player' } : null,
};
for (let frame = 0; frame < 180 && blockedJulia.mode !== 'mischief'; frame += 1) {
  updateGirls(blockedAcrobatics, 1 / 60, persistentCouchBlocker);
}
assert.equal(blockedJulia.mode, 'mischief',
  'Julia must abandon a persistently blocked sofa route instead of waiting forever.');
assert.deepEqual({ x: blockedJulia.x, y: blockedJulia.y }, { x: 0, y: 20 },
  'A blocked sofa routine must recover to its clear approach point.');
assert.equal(blockedJulia.acrobatics, null);
assert.equal(blockedJulia.waitingForRoute, false);
assert.equal(blockedJulia.blockedById, null);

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

// A background visitor must eventually choose somewhere else when another
// actor permanently occupies her goal. Narrow-corridor yielding deliberately
// makes small valid steps, so resetting blockedFor alone cannot hide the stall.
{
  const blocker = { id: 'aardvark-blocker', x: 180, y: 0, radius: 14 };
  const config = compactConfig({
    random: () => 0,
    girls: [{ id: 'elizabeth', label: 'Elizabeth', colour: '#fff', spawn: { x: 0, y: 0 }, messDropCount: 0 }],
    roamTargets: [
      { id: 'occupied', label: 'the occupied room', position: { x: 180, y: 0 } },
      { id: 'clear', label: 'the clear room', position: { x: -180, y: 0 } },
    ],
  });
  const context = {
    player: { x: -500, y: -500, radius: 14 }, solids: [],
    isWalkable: position => Math.abs(position.y) <= 1,
    canActorStand: (actor, position) => distance(position, blocker) >= actor.radius + blocker.radius,
    blockerAt: (actor, position) => distance(position, blocker) < actor.radius + blocker.radius ? blocker : null,
    planRoute: (_actor, target) => target.x === blocker.x ? null : [{ ...target }],
  };
  const encounter = createGirlsEncounter(config);
  const girl = encounter.girls[0];
  Object.assign(girl, { mode: 'roaming-to-destination', roamTargetId: 'occupied',
    route: [{ x: 180, y: 0 }], routeTarget: { x: 180, y: 0 }, routeIndex: 0 });
  let turnedAway = false;
  for (let frame = 0; frame < 12 * 60; frame += 1) {
    updateGirls(encounter, 1 / 60, context);
    assert.ok(distance(girl, blocker) >= girl.radius + blocker.radius - 1e-6,
      'Abandoning an occupied background goal must retain physical actor collision.');
    if (girl.roamTargetId === 'clear' && girl.x < 100) { turnedAway = true; break; }
  }
  assert.ok(turnedAway, 'Yielding jitter must not prevent a blocked background visitor choosing and walking to another room.');

  for (const mode of ['going-to-room', 'going-to-cat', 'carrying-cat', 'returning-to-play', 'returning-from-push']) {
    const mandatory = createGirlsEncounter(config);
    const actor = mandatory.girls[0];
    Object.assign(actor, { mode, x: 150, route: [{ x: 180, y: 0 }],
      routeTarget: { x: 180, y: 0 }, routeIndex: 0 });
    for (let frame = 0; frame < 8 * 60; frame += 1) updateGirls(mandatory, 1 / 60, context);
    assert.equal(actor.mode, mode, `${mode} must keep its task while waiting for an occupied route.`);
    assert.deepEqual(actor.routeTarget, { x: 180, y: 0 });
  }

  const rejected = createGirlsEncounter(config);
  Object.assign(rejected.girls[0], { mode: 'mischief', roamActivityRemaining: 0 });
  updateGirls(rejected, 1 / 60, context);
  assert.equal(rejected.girls[0].roamTargetId, 'occupied');
  for (let frame = 0; frame < 4 * 60 && rejected.girls[0].roamTargetId !== 'clear'; frame += 1) {
    updateGirls(rejected, 1 / 60, context);
  }
  assert.equal(rejected.girls[0].roamTargetId, 'clear',
    'A destination rejected before departure must also be excluded from the next choice.');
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
  const fixedPose = { kind: 'sweep', amount: 1, sweep: 0.5, held: true, sweepActive: true };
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

  // Tail-first input moves Broichan at 100 units/s axially and faster on a
  // diagonal. Keep the tail on this block for one frame and check that its
  // tub-ward speed does not lag behind either physical movement speed.
  for (const velocity of [{ x: 100, y: 0 }, { x: 100, y: 100 }]) {
    Object.assign(sweep.lego[0], contactPoint, { scoot: null, tidy: false });
    player.velocity = velocity;
    const before = distance(sweep.lego[0], sweep.tub.position);
    sweepLego(sweep, { player, pose: fixedPose, tail: fixedTail, dt: 1 / fps, solids: [] });
    const moved = before - distance(sweep.lego[0], sweep.tub.position);
    assert.ok(Math.abs(moved - Math.hypot(velocity.x, velocity.y) / fps) < 1e-8,
      `${fps} fps Lego must match Broichan's ${Math.hypot(velocity.x, velocity.y)} units/s sweep speed.`);
  }
  player.velocity = { x: 0, y: 0 };
}

const sweepPlayer = { x: 0, y: 0, radius: 14, facing: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, impactRecovery: 0 };
const directionalPose = { kind: 'sweep', amount: 1, sweep: 0, held: true, sweepActive: true };
const directionalTail = sweepTailGeometry(sweepPlayer, directionalPose);
const sweepPositions = [-1, 1].map(side => ({
  x: directionalTail.root.x + 10 * directionalTail.rear.x - side * 20 * directionalTail.rear.y,
  y: directionalTail.root.y + 10 * directionalTail.rear.y + side * 20 * directionalTail.rear.x,
}));
const wideSweep = createGirlsEncounter(compactConfig({
  legoTub: { id: 'tub', position: { x: 100, y: 80 }, radius: 24 },
  lego: sweepPositions.map((position, index) => ({ id: String(index), position })),
}));
for (const girl of wideSweep.girls) { girl.mode = 'tidying'; girl.leftPlayArea = true; }
sweepLego(wideSweep, { player: sweepPlayer, pose: directionalPose, tail: directionalTail, dt: 1 / 30 });
assert.ok(wideSweep.lego.every((piece, index) => distance(piece, sweepPositions[index]) > 0),
  'Both edges of the visible sweep move Lego in the same frame, even as the wag crosses its neutral position.');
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
  ...directionalTail, root: { x: 400, y: 400 },
};
sweepLego(incremental, {
  player: sweepPlayer, pose: directionalPose, tail: activeTailAway, dt: 0.2, solids: [],
});
assert.deepEqual({ x: incremental.lego[0].x, y: incremental.lego[0].y }, afterContact,
  'An active sweep only moves blocks that are still in reach.');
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
      active: true, reach: 24, rear: { x: 1, y: 0 },
      root: { x: piece.x - 5, y: piece.y },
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
const compactCatId = 'cat';
const compactCats = createCatSystem({
  id: 'compact-cats', deterministic: true, seed: 7, requiredCatIds: [compactCatId],
  cats: [{
    id: compactCatId, label: 'cat', spawn: { x: 0, y: 0 }, cuddleSpot: { x: 110, y: 0 },
    preferredLocations: [{ x: 40, y: 0 }],
    furnitureRestSpots: [{
      id: 'test-chair', furnitureId: 'test-chair', label: 'chair', perch: { x: 0, y: -12 },
      accessPoints: [{ x: 0, y: 0 }], facing: { x: 1, y: 0 },
    }],
    cuddleFurnitureSpot: {
      id: 'test-daybed', furnitureId: 'test-daybed', label: 'daybed', perch: { x: 110, y: -12 },
      accessPoints: [{ x: 110, y: 0 }], facing: { x: 1, y: 0 },
    },
    reactionStyle: 'hold-ground', reactionText: 'Hiss!', roamEnabled: false,
    initialSurface: 'furniture', initialMode: 'resting', initialTimer: Infinity,
    lucyApproachRoute: [{ x: 20, y: 0 }], lucyReturnRoute: [{ x: 110, y: 0 }],
  }],
});
const compactCat = catById(compactCats, compactCatId);
const catEncounter = createGirlsEncounter(compactConfig({
  girls: ids.map((id, index) => ({
    id, label: id, colour: '#fff', spawn: { x: 70 + index * 20, y: 0 }, initialMode: 'tidying',
  })),
  requiredCatIds: [compactCatId],
}));
catEncounter.lego.forEach(piece => { piece.tidy = true; });
for (const girl of catEncounter.girls) girl.roomItemsRemaining = 2;
const callingPlayer = { x: 0, y: 40, radius: 14 };
const catIntruder = { x: 30, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
let catWarning = '';
const catDefense = reactPlayerToCats(compactCats, catIntruder, {
  onMessage: message => { catWarning = message; },
});
assert.equal(catDefense.cat.id, compactCatId, 'Broichan must notice the perched cat.');
assert.ok(catDefense.pace < 1, 'Broichan must slow down near the perched cat.');
assert.equal(catIntruder.x, 30, 'The encounter must not displace Broichan.');
assert.match(catWarning, /Hold C nearby to call Lucy/);
assert.equal(compactCat.warningRemaining, 1);
assert.equal(compactCats.catIntrusions, 1);
assert.ok(distance(catIntruder, compactCat) <= CAT_PROTOTYPE.lucyCallRange);
catEncounter.girls.find(girl => girl.id === 'lucy').mode = 'tidying';
assert.equal(canCallLucy(catEncounter, compactCats, catIntruder), true,
  'Lucy must remain summonable near the perched cat.');
const compactCatModeBeforeFart = compactCat.mode;
emitFart(catEncounter, { origin: { x: -20, y: 0 }, direction: { x: 1, y: 0 }, solids: [] });
assert.equal(compactCat.mode, compactCatModeBeforeFart, 'Farting must not remove or pacify the cat.');
assert.equal(catNeedsLucy(compactCats), true);
assert.equal(canCallLucy(catEncounter, compactCats, callingPlayer), true);
assert.equal(beginLucyCall(catEncounter, compactCats, callingPlayer), true);
updateGirls(catEncounter, CAT_PROTOTYPE.lucyCallHold / 2,
  { cats: compactCats, player: callingPlayer, callHeld: true, solids: [], isWalkable: () => true });
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'reacting',
  'A tidying girl also reacts before a later Lucy call commits.');
updateGirls(catEncounter, 0.01,
  { cats: compactCats, player: callingPlayer, callHeld: false, solids: [], isWalkable: () => true });
assert.equal(catEncounter.lucyCall, null, 'Releasing C early must cancel the appeal.');
let summoned = 0;
beginLucyCall(catEncounter, compactCats, callingPlayer);
updateGirls(catEncounter, CAT_PROTOTYPE.lucyCallHold + 0.01, {
  cats: compactCats, player: callingPlayer, callHeld: true, solids: [], isWalkable: () => true,
  onLucySummoned: () => { summoned += 1; },
});
assert.equal(summoned, 1);
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'going-to-cat');
const whileLucyApproaches = { x: 30, y: 0, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(reactPlayerToCats(compactCats, whileLucyApproaches)?.cat.id, compactCatId,
  'Broichan must remain wary until Lucy physically reaches and collects the cat.');
for (let frame = 0; frame < 300 && compactCat.mode !== 'cuddling-in-room'; frame += 1) {
  updateGirls(catEncounter, 1 / 60,
    { cats: compactCats, player: { x: -100, y: -100, radius: 14 }, callHeld: false, solids: [], isWalkable: () => true });
}
assert.equal(catNeedsLucy(compactCats), false, 'Lucy must remove the cat from the obstruction.');
assert.equal(compactCat.mode, 'cuddling-in-room');
assert.equal(compactCat.surface, 'furniture', 'Lucy must settle the collected cat on its room furniture.');
const afterCollection = { x: compactCat.x, y: compactCat.y, radius: 14, velocity: { x: 0, y: 0 } };
assert.equal(reactPlayerToCats(compactCats, afterCollection), null,
  'The nervous slowdown must disappear after Lucy has collected the cat.');
assert.equal(catEncounter.girls.find(girl => girl.id === 'lucy').mode, 'tidying',
  'Lucy must resume tidying after taking the cat to her room.');

// Run the real game input/update path for F, pause, telemetry and restart.
async function gameHarness(search = '?scenario=girls') {
  // Use a fixed documented stream for ordinary-game rolls; focused scenario
  // configurations and fixtures retain their own explicitly supplied RNGs.
  return sharedGameHarness(search, { random: seededCatRandom(1), seed: 1 });
}

function finishOrdinaryOpening(game) {
  game.run('for(let frame=0;frame<20*60&&state.status==="opening";frame++)update(1/60)');
  assert.equal(game.run('state.status'), 'playing');
}

const departedGuidanceGame = await gameHarness();
assert.equal(departedGuidanceGame.run('state.girls.girls.every(g=>g.mode==="playing")'), true);
departedGuidanceGame.run(`for (const girl of state.girls.girls) {
  girl.mode='going-to-room'; girl.leftPlayArea=true;
} updateHud()`);
assert.equal(departedGuidanceGame.element('#girls-readout').dataset.girlsRemaining, '0',
  'The HUD must count remaining Lego players rather than nearby girls who have left.');
departedGuidanceGame.key('t');
assert.doesNotMatch(departedGuidanceGame.run('state.message'), /still playing here/,
  'The real T-key hint must recognise Lucy and the other girls leaving the Lego.');
departedGuidanceGame.keyUp('t');

const cuddleRaceGame = await gameHarness('?scenario=girls');
const cuddleRaceSetup = JSON.parse(cuddleRaceGame.run(`(() => {
  const cat=state.cats.cats[0],lucy=state.girls.girls.find(girl=>girl.id==='lucy');
  const playerDistance=${CAT_PROTOTYPE.lucyCallRange - 4},cuddleDistance=${GIRLS_PROTOTYPE.cuddleRange - 3};
  let choice=null;
  for(let playerIndex=0;playerIndex<64&&!choice;playerIndex+=1){
    const playerAngle=playerIndex*Math.PI*2/64;
    const playerPoint={x:cat.x+Math.cos(playerAngle)*playerDistance,y:cat.y+Math.sin(playerAngle)*playerDistance};
    if(!canStandAt(playerPoint.x,playerPoint.y,state.player.radius,{ignoredActorIds:[cat.id,lucy.id]}))continue;
    for(let lucyIndex=0;lucyIndex<64;lucyIndex+=1){
      const lucyAngle=lucyIndex*Math.PI*2/64;
      const lucyPoint={x:playerPoint.x+Math.cos(lucyAngle)*cuddleDistance,
        y:playerPoint.y+Math.sin(lucyAngle)*cuddleDistance};
      if(Math.hypot(lucyPoint.x-cat.x,lucyPoint.y-cat.y)<lucy.radius+cat.radius)continue;
      if(canAutonomousStand(lucy,lucyPoint,{ignoreActorIds:['player',cat.id]})){
        choice={playerPoint,lucyPoint}; break;
      }
    }
  }
  if(!choice)return JSON.stringify({found:false});
  Object.assign(state.player,choice.playerPoint,{velocity:{x:0,y:0},impactRecovery:0});
  Object.assign(lucy,choice.lucyPoint,{mode:'mischief',leftPlayArea:false,
    roamActivityRemaining:99,wanderPause:99});
  return JSON.stringify({
    found:true,
    playerClear:canStandAt(state.player.x,state.player.y,state.player.radius,{ignoredActorIds:[cat.id,lucy.id]}),
    lucyClear:canAutonomousStand(lucy,lucy,{ignoreActorIds:['player',cat.id]}),
    playerCatDistance:Math.hypot(state.player.x-cat.x,state.player.y-cat.y),
    playerLucyDistance:Math.hypot(state.player.x-lucy.x,state.player.y-lucy.y),
  });
})()`));
assert.equal(cuddleRaceSetup.found, true,
  'The accepted layout needs a clear calling point where Lucy can also begin a cuddle.');
assert.equal(cuddleRaceSetup.playerClear, true);
assert.equal(cuddleRaceSetup.lucyClear, true);
assert.ok(cuddleRaceSetup.playerCatDistance <= CAT_PROTOTYPE.lucyCallRange);
assert.ok(cuddleRaceSetup.playerLucyDistance <= GIRLS_PROTOTYPE.cuddleRange);
cuddleRaceGame.key('c');
assert.equal(cuddleRaceGame.run('state.player.action?.kind'), 'sniff',
  'C immediately sniffs while the Lego prerequisite still prevents a Lucy call.');
assert.equal(cuddleRaceGame.run('state.girls.lucyCall'), null);
cuddleRaceGame.run('update(0.1)');
assert.equal(cuddleRaceGame.run('state.girls.cuddledBy'), 'lucy',
  'The real regression setup must let Lucy begin a collision-valid cuddle after the unavailable call.');
assert.equal(cuddleRaceGame.run("state.girls.girls.find(girl=>girl.id==='lucy').mode"), 'cuddling');
cuddleRaceGame.run(`update(${CAT_PROTOTYPE.lucyCallHold})`);
cuddleRaceGame.keyUp('c');
assert.equal(cuddleRaceGame.run('state.girls.lucyCall'), null,
  'Holding C during a cuddle must not bypass the Lego prerequisite or queue a deferred call.');
assert.equal(cuddleRaceGame.run("state.girls.girls.find(girl=>girl.id==='lucy').mode"), 'cuddling',
  'The unavailable call must not reassign a cuddling Lucy to the cat while Broichan remains locked.');
assert.equal(cuddleRaceGame.run('state.girls.cuddledBy'), 'lucy');
assert.equal(cuddleRaceGame.run('state.cats.cats[0].callAttention'), false,
  'The unavailable call must not leave selected-cat attention.');
assert.equal(cuddleRaceGame.run('state.player.jump'), null,
  'Releasing C must not invoke Space jumping.');

const game = await gameHarness();
assert.deepEqual(JSON.parse(game.run('JSON.stringify(state.girls.girls.map(g=>g.id))')), ids);
const catsGame = await gameHarness('?scenario=cats');
assert.equal(catsGame.run('state.originalItemCount'), 3,
  'The cat scenario must use its three Lucy collections as tidy objectives.');
assert.equal(catsGame.run('state.cats.cats.length'), 3);
assert.equal(catsGame.run('state.girls.girls.length'), 1);
assert.equal(catsGame.run('state.girls.girls[0].id'), 'lucy');
assert.equal(catsGame.run('state.status'), 'playing');
catsGame.run('updateHud()');
assert.equal(catsGame.element('#progress-value').textContent, '0 / 3');
assert.equal(catsGame.element('#cats-readout').dataset.catIds,
  'reading-room-cat,ginger-cat,tuxedo-cat');
assert.match(catsGame.element('#status-text').textContent, /Dusky, Columbo and Momo/);
assert.match(catsGame.element('#girls-readout').textContent, /0 \/ 3 cats helped/);
assert.doesNotMatch(catsGame.element('#girls-readout').textContent, /Lego|room items|dropped items/i,
  'The focused cats HUD must omit unrelated girls-encounter objectives.');
const catsScenarioTrace = () => JSON.parse(catsGame.run(`(() => {
  for (let frame = 0; frame < 180; frame += 1) update(1 / 60);
  return JSON.stringify({
    cats: state.cats.cats.map(cat => ({ id: cat.id, mode: cat.mode, x: cat.x, y: cat.y })),
    lucy: state.girls.girls.map(girl => ({ id: girl.id, mode: girl.mode, x: girl.x, y: girl.y })),
  });
})()`));
const firstCatsScenarioTrace = catsScenarioTrace();
catsGame.run('resetGame()');
assert.deepEqual(catsScenarioTrace(), firstCatsScenarioTrace,
  'Restarting the focused cats scenario must reproduce both cat and Lucy behaviour.');

// Reproduce the ordinary-play failure with Columbo already collected beside
// the Lego, then use the real F input and accepted house route.
const columboFartGame = await gameHarness('');
finishOrdinaryOpening(columboFartGame);
columboFartGame.advance(60);
assert.equal(columboFartGame.run('requestGirlsLego(state.girls)'), true);
columboFartGame.until('state.girls.legoStage === "out"', 60);
// This cat-transport regression uses later F after the automatic Stilton gate;
// retain active girls and Columbo to test that subsequent shared reaction.
columboFartGame.run(`Object.assign(state.legoChapter,{
  phase:'sweep',currentSubtaskId:'lego-sweep',fartUnlocked:true});state.girls.fartUnlocked=true`);
const columboFartState = columboFartGame.run('state');
const columboAtLego = columboFartState.cats.cats.find(cat => cat.id === 'ginger-cat');
columboAtLego.mode = 'carried';
columboAtLego.surface = 'carried';
columboAtLego.carriedBy = 'lucy';
assert.equal(settleCatWithLucy(columboFartState.cats, columboAtLego.id,
  columboFartState.girls.config.lucyLegoDestination), true);
assert.equal(columboAtLego.surface, 'floor');
assert.equal(columboFartGame.run(`(() => {
  const lucy = state.girls.girls.find(girl => girl.id === 'lucy');
  state.player.x = lucy.x + 60;
  state.player.y = lucy.y;
  state.player.velocity = { x: 0, y: 0 };
  state.player.facing = { x: -1, y: 0 };
  return canStandAt(state.player.x, state.player.y, state.player.radius);
})()`), true);
columboFartGame.key('f');
columboFartGame.run(`update(${FART_EMIT_TIME + 0.01})`);
columboFartGame.keyUp('f');
assert.equal(columboFartGame.run("state.girls.girls.find(girl => girl.id === 'lucy').mode"), 'reacting');
assert.equal(columboAtLego.mode, 'carried', 'Real F input must make Lucy take Columbo from the Lego.');
assert.equal(columboAtLego.carriedBy, 'lucy');
columboFartGame.run(`for (let frame = 0; frame < 3600 &&
  state.cats.cats.find(cat => cat.id === 'ginger-cat').mode !== 'cuddling-in-room'; frame += 1) {
    update(1 / 60);
  }`);
assert.equal(columboAtLego.mode, 'cuddling-in-room');
assert.equal(columboAtLego.surface, 'furniture',
  'Columbo must end on Lucy’s bedroom furniture, not cuddling on the library floor.');
assert.equal(columboFartGame.run("state.girls.girls.find(girl => girl.id === 'lucy').carriedToRoomCatId"), null);
assert.equal(columboFartGame.run('state.status'), 'playing');

const normalGame = await gameHarness('');
finishOrdinaryOpening(normalGame);
normalGame.run('updateHud()');
assert.equal(normalGame.run('state.girls.config.id'), 'house-cats',
  'Ordinary play must instantiate Lucy as the cat helper.');
assert.equal(normalGame.run('state.girls.girls.length'), 3,
  'Ordinary shared play keeps Lucy, Elizabeth and Julia active together.');
assert.equal(normalGame.run('state.girls.girls.map(girl => girl.id).sort().join()'), 'elizabeth,julia,lucy');
assert.equal(normalGame.run('state.girls.girls[0].id'), 'lucy');
assert.equal(normalGame.run('state.cats.cats.length'), 3);
assert.equal(normalGame.run('state.cats.requiredCatIds.length'), 3,
  'All three normal-game cats must be callable.');
assert.deepEqual(normalGame.json('requiredItems().filter(item=>!item.playerOnly).map(item=>item.id).sort()'),
  ['house-atlas', 'house-slipper', 'house-storybook', 'house-teacup',
    'loose-mug', 'loose-paperback'],
  'Two loose items and all four household props remain required.');
assert.equal(normalGame.run('requiredItems().length'), 7,
  'The bedroom retrieval adds one required object to the six existing props.');
assert.equal(normalGame.run('requiredItems().find(item=>item.playerOnly).state'), 'misplaced',
  'The later retrieval cannot be picked up before Pa requests it.');
assert.equal(normalGame.run('state.originalItemCount'), 20,
  'Ordinary play counts twelve Lego blocks, six household props, the spill and the retrieval object.');
assert.equal(normalGame.run('state.girls.girls.every(girl=>girl.mode==="in-bedroom")'), true,
  'The girls begin ordinary play in their bedrooms.');
assert.equal(normalGame.run('state.girls.legoStage'), 'packed');
assert.equal(normalGame.run('legoRemaining(state.girls)'), 12);
assert.equal(normalGame.run('furnitureRemaining()'), 6,
  'The living-room aftermath joins ordinary play while the library task remains active.');
assert.equal(normalGame.element('#progress-value').textContent, '0 / 26');
assert.equal(normalGame.element('#girls-readout').hidden, false,
  'Detailed girl status stays available when the player opens character details.');
assert.equal(normalGame.element('#info-toggle').attributes['aria-pressed'], undefined);
normalGame.key('i');
assert.equal(normalGame.element('#info-toggle').attributes['aria-pressed'], 'true',
  'The detailed panels can be shown on demand.');
normalGame.key('i');
assert.equal(normalGame.element('#info-toggle').attributes['aria-pressed'], 'false');
assert.match(normalGame.element('#cats-readout').textContent, /Dusky.*Columbo.*Momo/s);
assert.match(normalGame.element('#cats-readout').textContent, /help with cats after the library task/i);

const normalPlayerHome = JSON.parse(normalGame.run('JSON.stringify({x:state.player.x,y:state.player.y})'));
const normalCatIds = JSON.parse(normalGame.run('JSON.stringify(state.cats.requiredCatIds)'));
const placeNormalCaller = catId => normalGame.run(`(() => {
  const cat=state.cats.cats.find(candidate=>candidate.id===${JSON.stringify(catId)});
  cat.mode='resting'; cat.activityTimer=Infinity; cat.route=[]; cat.routeIndex=0; cat.routeTarget=null;
  const radius=${CAT_PROTOTYPE.lucyCallRange - 4};
  for(let index=0;index<32;index+=1){
    const angle=index*Math.PI*2/32;
    const point={x:cat.x+Math.cos(angle)*radius,y:cat.y+Math.sin(angle)*radius};
    const holding=state.cats.cats.some(candidate=>candidate.cuddledByLucy||candidate.carriedBy==='lucy');
    if(canStandAt(point.x,point.y,state.player.radius,{ignoredActorIds:[cat.id]})
      && (holding||lucyCallAvailability(state.girls,state.cats,point).cat?.id===cat.id)){
      state.player.x=point.x; state.player.y=point.y; state.player.velocity={x:0,y:0};
      return true;
    }
  }
  return false;
})()`);
const moveNormalPlayerHome = () => normalGame.run(`state.player.x=${normalPlayerHome.x};
  state.player.y=${normalPlayerHome.y}; state.player.velocity={x:0,y:0}`);

assert.equal(placeNormalCaller(normalCatIds[2]), true,
  'Momo needs a clear calling point away from the sofa’s separate hidden-shoe interaction.');
assert.equal(normalGame.run('lucyCallAvailability(state.girls,state.cats,state.player).status'), 'lego-pending');
normalGame.key('c');
assert.match(normalGame.element('#status-text').textContent, /help with cats after.*Lego task/i,
  'C near a cat must explain why Lucy is not yet available.');
normalGame.keyUp('c');
assert.equal(normalGame.run('state.girls.lucyCall'), null,
  'An early C press must not queue a Lucy call behind the Lego prerequisite.');
// The cat-call checks begin after the real shared library assembly/tipping.
moveNormalPlayerHome();
normalGame.advance(60);
assert.equal(normalGame.run('requestGirlsLego(state.girls)'), true);
normalGame.until('state.girls.legoStage === "out"', 60);
normalGame.run('state.girls.lego.forEach(piece=>{piece.tidy=true})');
assert.equal(placeNormalCaller(normalCatIds[0]), true, 'Dusky needs a clear normal-game calling point.');
assert.equal(normalGame.run('lucyCallAvailability(state.girls,state.cats,state.player).status'), 'lego-first',
  'A zero block tally alone does not open the call before the chapter completion event.');
normalGame.key('c'); normalGame.keyUp('c');
assert.equal(normalGame.run('state.girls.lucyCall'), null, 'No early request or cat reservation is queued.');
normalGame.run("state.legoChapter.phase='complete';updateMission(0);skipStory()");
assert.equal(normalGame.run('lucyCallAvailability(state.girls,state.cats,state.player).status'), 'available');
normalGame.key('c');
assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).callAttention`), true,
  'C must immediately keep the selected cat available during the contextual call hold.');
normalGame.listeners.get('blur')();
assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).callAttention`), false,
  'Cancelling a pending C hold must release the cat’s attention.');
assert.equal(normalGame.run('state.girls.lucyCall'), null, 'A cancelled pending hold must not summon Lucy.');
assert.equal(normalGame.run('state.player.jump'), null, 'Losing focus must not launch a jump.');
normalGame.run('updateHud()');
assert.match(normalGame.element('#cats-readout').textContent, /Hold C near a cat.*Lucy/i);
normalGame.key('c');
assert.match(normalGame.element('#status-text').textContent, /Hold C.*Lucy/i,
  'Real C input must begin Broichan’s call in ordinary play.');
normalGame.run(`update(${CAT_PROTOTYPE.lucyCallHold / 2})`);
normalGame.keyUp('c');
normalGame.run('update(1/60)');
assert.equal(normalGame.run('state.girls.lucyCall'), null,
  'Releasing C before the hold completes must cancel the normal-game call.');
assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).callAttention`), false);

assert.equal(placeNormalCaller(normalCatIds[0]), true);
normalGame.key('c');
normalGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).reservedByLucy`), true,
  'The selected cat must remain reserved while its incremental approach is pending.');
assert.equal(normalGame.run('state.girls.lucyCall?.committed||Boolean(state.girls.girls[0].catTask)'), true);
normalGame.keyUp('c');
normalGame.until('state.girls.girls[0].mode==="going-to-cat"', 15, 60);
assert.equal(normalGame.run('state.girls.girls[0].mode'), 'going-to-cat');
assert.equal(normalGame.run('state.girls.girls[0].catTask.targetCatId'), normalCatIds[0],
  'The normal-game held call must lock the selected cat by ID.');
normalGame.keyUp('c');

normalGame.key('c');
assert.match(normalGame.element('#status-text').textContent, /already helping with a cat/i,
  'Retrying beside Lucy’s reserved target must report that she is busy instead of falling through to a sniff.');
normalGame.keyUp('c');

assert.equal(placeNormalCaller(normalCatIds[1]), true);
normalGame.key('c');
assert.match(normalGame.element('#status-text').textContent, /already helping with a cat/i,
  'Calling while Lucy is occupied must report that she is busy instead of falling through to an ordinary sniff.');
normalGame.keyUp('c');
moveNormalPlayerHome();
normalGame.run(`for(let frame=0;frame<3600&&state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).mode!=='cuddling-in-room';frame+=1)update(1/60)`);
assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[0])}).mode`), 'cuddling-in-room',
  'Lucy must finish carrying Dusky back to the Lego when called from play.');
assert.equal(normalGame.run('state.girls.girls[0].mode'), 'playing',
  'Lucy must resume Lego play after returning with the cat.');
assert.ok(normalGame.run(`Math.hypot(state.cats.cats[0].x-state.girls.config.playCircle.centre.x,
  state.cats.cats[0].y-state.girls.config.playCircle.centre.y) < state.girls.config.playCircle.radius+30`),
  'The cat must visibly end up beside the Lego, not in Lucy’s bedroom.');

for (const [index, catId] of normalCatIds.slice(1).entries()) {
  assert.equal(placeNormalCaller(catId), true, `${catId} needs a clear normal-game calling point.`);
  normalGame.key('c');
  assert.match(normalGame.element('#status-text').textContent, /let .* go/i,
    'A new call must first release Lucy’s current cat.');
  normalGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
  normalGame.keyUp('c');
  assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(normalCatIds[index])}).cuddledByLucy`), false,
    `The previous cat must be free before Lucy can collect another: ${normalGame.run('JSON.stringify({message:state.message,call:state.girls.lucyCall,lego:legoRemaining(state.girls),lucy:state.girls.girls[0].mode,player:state.player,cat:state.cats.cats.find(cat=>cat.cuddledByLucy)})')}`);
  assert.equal(normalGame.run('state.cats.cats.filter(cat=>cat.cuddledByLucy||cat.carriedBy==="lucy").length'), 0);
  assert.equal(placeNormalCaller(catId), true);
  normalGame.key('c');
  normalGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
  normalGame.run('for(let frame=0;frame<180&&!state.girls.girls[0].catTask;frame+=1)update(1/60)');
  const normalCallState = JSON.parse(normalGame.run(`JSON.stringify({
    status:state.status, message:state.message, lucyMode:state.girls.girls[0].mode,
    target:state.girls.girls[0].catTask?.targetCatId??null,
    call:state.girls.lucyCall, cat:state.cats.cats.find(candidate=>candidate.id===${JSON.stringify(catId)}),
    approaches:(()=>{
      const lucy=state.girls.girls[0];
      const cat=state.cats.cats.find(candidate=>candidate.id===${JSON.stringify(catId)});
      const dx=cat.x-state.player.x,dy=cat.y-state.player.y,length=Math.hypot(dx,dy)||1;
      const away={x:dx/length,y:dy/length},clearance=lucy.radius+cat.radius+4;
      return [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI].map(offset=>{
        const direction={x:away.x*Math.cos(offset)-away.y*Math.sin(offset),y:away.x*Math.sin(offset)+away.y*Math.cos(offset)};
        const point={x:cat.x+direction.x*clearance,y:cat.y+direction.y*clearance};
        return {point,clear:canAutonomousStand(lucy,point),blocker:dynamicBlockerAt(lucy,point)?.id??null,
          floor:hasFloorAt(point.x,point.y,lucy.radius),solid:hitsSolid(point.x,point.y,lucy.radius),
          route:planGirlRoute(lucy,point)?.length??null};
      });
    })(),
  })`));
  assert.equal(normalCallState.target, catId,
    `Normal Lucy call did not lock ${catId}: ${JSON.stringify(normalCallState)}`);
  normalGame.keyUp('c');
  moveNormalPlayerHome();
  normalGame.run(`for(let frame=0;frame<3600&&state.cats.cats.find(cat=>cat.id===${JSON.stringify(catId)}).mode!=='cuddling-in-room';frame+=1)update(1/60)`);
  assert.equal(normalGame.run(`state.cats.cats.find(cat=>cat.id===${JSON.stringify(catId)}).mode`), 'cuddling-in-room',
    'Lucy must be reusable for every normal-game cat.');
}
assert.equal(normalGame.run('state.status'), 'playing');
assert.equal(normalGame.run('completedItems().length'), 0,
  'Cat collection must not silently complete ordinary loose items.');

const normalCompletionGame = await gameHarness('');
finishOrdinaryOpening(normalCompletionGame);
normalCompletionGame.run(`state.looseItems.filter(item=>item.required).forEach(item=>{item.state='stored'}); checkCompletion()`);
assert.equal(normalCompletionGame.run('state.status'), 'playing',
  'Putting away the loose items must still leave the dirty rug for Pa.');
normalCompletionGame.run("state.family.hoover.mode = 'finished'; checkCompletion()");
assert.equal(normalCompletionGame.run('state.status'), 'playing',
  'The dirty library Lego must still keep the ordinary objective open.');
normalCompletionGame.run("state.girls.lego.forEach(piece=>{piece.tidy=true}); checkCompletion()");
assert.equal(normalCompletionGame.run('state.status'), 'playing',
  'The overturned living-room furniture must still prevent a tidy house.');
assert.equal(normalCompletionGame.run('state.furnitureRestoration.jobs.every(job=>restoreMissionFurniture(job,state.james))'), true,
  'Restoring each piece in the unobstructed shared world must count as real work.');
normalCompletionGame.run('checkCompletion()');
assert.equal(normalCompletionGame.run('state.status'), 'playing',
  'A tidy house must wait for the taxi before the ending plays.');
normalCompletionGame.run('updateMission(0)');
normalCompletionGame.until('state.girls.legoStage === "out" && state.status === "playing"', 90);
assert.equal(normalCompletionGame.run('state.cameraCue'), null, 'The ordinary Lego cue returns control after the spill.');
assert.equal(normalCompletionGame.run('state.status'), 'playing');
normalCompletionGame.run("state.looseItems.filter(item=>item.required).forEach(item=>{item.state='stored'});state.girls.lego.forEach(piece=>{piece.tidy=true})");
normalCompletionGame.run("setLornaEnabled(true); state.family.config.granny.arrivalSeconds=0; state.family.config.grandpa.arrivalSeconds=0; update(1/60)");
assert.equal(normalCompletionGame.run('state.family.guestPhase'), 'entrance');
assert.equal(normalCompletionGame.run('state.status'), 'playing', 'Taxi arrival gives Broichan time to finish the spill.');
normalCompletionGame.run("state.cottageCheese.phase='clean';state.family.entryRemaining=0.01;update(1/60)");
assert.equal(normalCompletionGame.run('state.status'), 'success',
  'A tidy house wins when the guests enter, without requiring every cat to be moved.');
assert.equal(normalCompletionGame.run("state.cats.cats.every(cat=>cat.mode!=='cuddling-in-room')"), true);

const authoredRouteFailures = JSON.parse(game.run(`(() => {
  const encounter = state.girls;
  const cats = state.cats;
  state.girls = null;
  state.cats = null;
  const probes = [
    { point: girlsConfig.playerSpawn, radius: state.player.radius },
    ...girlsConfig.girls.map(girl => ({ point: girl.spawn, radius: encounter.girls[0].radius })),
    ...girlsConfig.lego.map(piece => ({ point: piece.position, radius: encounter.lego[0].radius })),
    ...Object.values(girlsConfig.roomRoutes).flat().map(point => ({ point, radius: encounter.girls[0].radius })),
    ...Object.values(girlsConfig.returnRoutes).flat().map(point => ({ point, radius: encounter.girls[0].radius })),
    ...activeCatsConfig.cats.flatMap(cat => [cat.spawn, ...(cat.preferredLocations ?? []),
      ...(cat.furnitureRestSpots ?? []).flatMap(spot => spot.accessPoints ?? []),
      ...(cat.cuddleFurnitureSpot?.accessPoints ?? []), ...(cat.spawnFallbacks ?? []), cat.cuddleSpot,
      ...(cat.lucyApproachRoute ?? []), ...(cat.lucyPlayApproachRoute ?? []), ...(cat.lucyReturnRoute ?? [])]
      .filter(Boolean).map(point => ({ point, radius: cats.cats[0].radius }))),
    ...girlsConfig.roamTargets.map(target => ({ point: target.position, radius: encounter.girls[0].radius })),
    ...[girlsConfig.couchAcrobatics.approach, girlsConfig.couchAcrobatics.stand]
      .map(point => ({ point, radius: encounter.girls[0].radius })),
  ];
  const blocked = probes.filter(({ point, radius }) => !canStandAt(point.x, point.y, radius))
    .map(({ point, radius }) => ({ x: Math.round(point.x), y: Math.round(point.y), floor: hasFloorAt(point.x, point.y, radius),
      solids: solids.filter(solid => circleTouchesSolid(point.x, point.y, radius, solid)).map(solid => solid.id) }));
  state.girls = encounter;
  state.cats = cats;
  return JSON.stringify(blocked);
})()`));
assert.deepEqual(authoredRouteFailures, [],
  `All authored actor, Lego and route points must be on clear default-layout floor: ${JSON.stringify(authoredRouteFailures)}`);
assert.equal(game.element('#debug-timer-toggle').hidden, true);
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

// Reproduce a crowded blocked intervention in the real accepted library. A
// second girl blocks the chosen exit after selection; Broichan must walk away.
for (const fps of [30, 60, 120]) {
  const jam = await gameHarness();
  jam.run(`Object.assign(state.player,state.girls.playCircle.centre,{velocity:{x:0,y:0}});update(1/${fps});
    const push=state.girls.playCirclePush;
    const blocker=state.girls.girls.find(girl=>girl.id!==push.girlId&&girl.id==='julia');
    const clearance=state.player.radius+blocker.radius;
    const blockedPoint={x:state.player.x+push.direction.x*clearance,y:state.player.y+push.direction.y*clearance};
    if(!canAutonomousStand(blocker,blockedPoint))throw new Error('Blocked contact fixture must be on clear floor');
    Object.assign(blocker,blockedPoint);`);
  assert.equal(jam.run('state.girls.playCirclePush.girlId'), 'lucy');
  const escape = jam.run(`[['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]].find(([key,x,y])=>
    canPlayerTraverse(state.player,{x:state.player.x+x*48,y:state.player.y+y*48},state.player.radius))?.[0]`);
  assert.ok(escape, 'The released player needs a genuine clear route out of the crowd.');
  const start = JSON.parse(jam.run('JSON.stringify({x:state.player.x,y:state.player.y})'));
  jam.key(escape); // Keep this key held through the whole restraint and release.
  const overlaps = () => jam.run(`state.girls.girls.some(girl=>
    Math.hypot(girl.x-state.player.x,girl.y-state.player.y)<girl.radius+state.player.radius-0.001)`);
  for (let frame = 0; frame < fps * 12 && jam.run('Boolean(state.girls.playCirclePush)'); frame += 1) {
    jam.run(`update(1/${fps})`);
    assert.equal(overlaps(), false, 'A blocked approach must never leave Broichan inside a girl’s collision body.');
  }
  assert.equal(jam.run('Boolean(state.girls.playCirclePush)'), false);
  assert.equal(jam.run('state.girls.playCircleMustExit'), true);
  assert.equal(jam.run('playerControlLocked()'), false);
  assert.deepEqual(JSON.parse(jam.run('JSON.stringify({x:state.player.x,y:state.player.y})')), start,
    'A held key cannot move Broichan while Lucy still has hold of him.');
  for (let frame = 0; frame < fps; frame += 1) {
    jam.run(`update(1/${fps})`);
    assert.equal(overlaps(), false);
  }
  jam.keyUp(escape);
  const end = JSON.parse(jam.run('JSON.stringify({x:state.player.x,y:state.player.y})'));
  assert.ok(distance(start, end) > 25, 'The same held movement key must resume after release without needing another press.');
  assert.equal(jam.run('state.girls.playCircleIntrusions'), 1);

  const fartWhileHeld = await gameHarness();
  fartWhileHeld.run(`Object.assign(state.player,state.girls.playCircle.centre,{velocity:{x:0,y:0}});update(1/${fps})`);
  assert.ok(fartWhileHeld.run('Boolean(state.girls.playCirclePush)'));
  fartWhileHeld.key('d'); fartWhileHeld.key('f');
  for (let frame = 0; frame < Math.ceil(FART_EMIT_TIME * fps) + 1; frame += 1) fartWhileHeld.run(`update(1/${fps})`);
  assert.equal(fartWhileHeld.run('state.girls.gasClouds.length'), 1,
    'Holding a movement key during restraint must not cancel the available F escape action.');
  fartWhileHeld.keyUp('f'); fartWhileHeld.keyUp('d');
}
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
assert.equal(game.run('state.girls.fartSupply'), Infinity, 'The real prototype encounter must not spend fart supply.');
game.run('updateHud()');
assert.doesNotMatch(game.element('#girls-readout').textContent, /FARTS|∞|unlimited/i,
  'Unlimited farting must not be displayed as a HUD resource.');
const pausedAt = game.run('state.animationTime');
game.run('controlsPanel.hidden=false; update(1)');
assert.equal(game.run('state.animationTime'), pausedAt, 'Controls must pause the real encounter update.');
game.run('controlsPanel.hidden=true');
game.key('r', { shiftKey: true });
assert.equal(game.run('state.girls.fartSupply'), Infinity, 'R must restore unlimited prototype farting.');
assert.equal(game.run('state.girls.girls.every(g=>g.mode==="playing")'), true);

const routedGame = await gameHarness();
routedGame.key('f');
routedGame.run(`update(${FART_EMIT_TIME + 0.01})`);
routedGame.run('for(let frame=0;frame<2400&&state.girls.girls.some(g=>g.mode!=="tidying");frame+=1)update(1/60)');
const routedModes = JSON.parse(routedGame.run('JSON.stringify(state.girls.girls.map(g=>({id:g.id,mode:g.mode,x:g.x,y:g.y,routeIndex:g.routeIndex,waiting:g.waitingForRoute})))'));
assert.equal(routedGame.run('state.girls.girls.every(g=>g.mode==="tidying")'), true,
  `All three girls must traverse the real accepted layout and remain in their own rooms: ${JSON.stringify(routedModes)}`);
assert.equal(routedGame.run('canStandAt(state.cats.cats[0].x,state.cats.cats[0].y,state.player.radius)'), true,
  'A perched cat must guard its clear furniture access point without becoming a floor actor.');
assert.equal(routedGame.run(`(() => {
  state.player.x = state.cats.cats[0].x - 62;
  state.player.y = state.cats.cats[0].y;
  return canStandAt(state.player.x,state.player.y,state.player.radius);
})()`), true, 'Broichan needs a clear calling position near the cat.');
routedGame.run('state.girls.lego.forEach(piece=>{piece.tidy=true})');
routedGame.key('c');
routedGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
routedGame.keyUp('c');
routedGame.until('state.girls.girls.find(g=>g.id==="lucy").mode==="going-to-cat"', 15, 60);
assert.equal(routedGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Holding real C input near the cat must summon Lucy.');
routedGame.keyUp('c');
routedGame.run('state.player.x=state.cats.cats[0].x+48; state.player.y=state.cats.cats[0].y');
routedGame.run('for(let frame=0;frame<3000&&state.cats.cats[0].mode!=="cuddling-in-room";frame+=1)update(1/60)');
assert.equal(routedGame.run('state.cats.cats[0].mode'), 'cuddling-in-room',
  'Lucy must carry the cat through the real house route to her room.');
assert.equal(routedGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'tidying');

const catGuardGame = await gameHarness();
catGuardGame.run('state.girls.lego.forEach(piece=>{piece.tidy=true})');
catGuardGame.run(`state.girls.girls.forEach(g=>{g.mode='tidying';g.leftPlayArea=true});
  state.player.x=state.cats.cats[0].x-30; state.player.y=state.cats.cats[0].y;
  state.player.velocity={x:0,y:0}; update(1/60)`);
assert.equal(catGuardGame.run('state.player.x-state.cats.cats[0].x'), -30,
  'A perched cat must not eject Broichan from its clear floor access.');
assert.ok(catGuardGame.run('state.player.catGlance?.strength') > 0,
  'Broichan must visibly track the perched cat with his head.');
assert.match(catGuardGame.run('state.cats.cats[0].speech'), /hiss/i,
  'The original reading-room cat must retain its hissing reaction.');
assert.match(catGuardGame.element('#status-text').textContent, /Dusky.*call Lucy/i);
assert.equal(catGuardGame.run('state.cats.catIntrusions'), 1);
const guardedStart = catGuardGame.run('state.player.x');
catGuardGame.run("beginMovementPress('a'); update(1/60); endMovementPress('a',false)");
const guardedTravel = guardedStart - catGuardGame.run('state.player.x');
assert.ok(guardedTravel > 0, 'Broichan must be able to pass a perched cat.');
const catFreeGame = await gameHarness();
catFreeGame.run(`state.girls.girls.forEach(g=>{g.mode='tidying';g.leftPlayArea=true});
  state.player.x=state.cats.cats[0].x-30; state.player.y=state.cats.cats[0].y;
  state.player.velocity={x:0,y:0}; state.cats.cats[0].mode='carried';
  state.cats.cats[0].surface='carried'`);
const freeStart = catFreeGame.run('state.player.x');
catFreeGame.run("beginMovementPress('a'); update(1/60); endMovementPress('a',false)");
const freeTravel = freeStart - catFreeGame.run('state.player.x');
assert.ok(guardedTravel < freeTravel,
  `Broichan must move more slowly near the cat (${guardedTravel} versus ${freeTravel}).`);
const sprintCatGame = await gameHarness();
const sprintNearCat = JSON.parse(sprintCatGame.run(`(() => {
  state.girls.girls.forEach(g=>{g.mode='tidying';g.leftPlayArea=true});
  const cat=state.cats.cats[0];
  state.player.x=cat.x-30; state.player.y=cat.y;
  state.player.velocity={x:-SPRINT_SPEED,y:0};
  state.player.wasSprinting=true;
  heldKeys.add('shift'); beginMovementPress('a');
  const speeds=[];
  for(let frame=0;frame<12;frame+=1){
    state.player.x=cat.x-30; state.player.y=cat.y;
    updatePlayer(1/60);
    speeds.push(Math.hypot(state.player.velocity.x,state.player.velocity.y));
  }
  heldKeys.delete('shift');
  updatePlayer(1/60);
  const walkingAfterSprint=Math.hypot(state.player.velocity.x,state.player.velocity.y);
  return JSON.stringify({speeds,walkingAfterSprint,wasSprinting:state.player.wasSprinting});
})()`));
assert.ok(sprintNearCat.speeds.every(speed => Math.abs(speed - SPRINT_SPEED * CAT_PROTOTYPE.nervousPace) < 0.01),
  'Cat-paced sprinting must retain the intended speed instead of compounding the slowdown each frame.');
assert.ok(Math.abs(sprintNearCat.walkingAfterSprint - WALK_SPEED * CAT_PROTOTYPE.nervousPace) < 0.01,
  'Releasing sprint near a cat must return to the unchanged nervous walking pace.');
assert.equal(sprintNearCat.wasSprinting, false);
assert.ok(sprintNearCat.speeds[0] > sprintNearCat.walkingAfterSprint,
  'Running past a cat must remain faster than walking past it.');
catGuardGame.key('c');
catGuardGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
catGuardGame.keyUp('c');
catGuardGame.until('state.girls.girls.find(g=>g.id==="lucy").mode==="going-to-cat"', 15, 60);
assert.equal(catGuardGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Only the Lucy call should begin removing the guarded cat.');
catGuardGame.keyUp('c');

const immediateCallGame = await gameHarness();
immediateCallGame.run('state.girls.lego.forEach(piece=>{piece.tidy=true})');
immediateCallGame.run(`state.player.x=state.cats.cats[0].x-${CAT_PROTOTYPE.lucyCallRange - 4};
  state.player.y=state.cats.cats[0].y; state.player.velocity={x:0,y:0}`);
immediateCallGame.key('c');
assert.match(immediateCallGame.element('#status-text').textContent, /Hold C.*Lucy/i,
  'C keydown near the cat must immediately start Lucy’s call without a jump threshold.');
immediateCallGame.run(`update(${CAT_PROTOTYPE.lucyCallHold + 0.01})`);
immediateCallGame.keyUp('c');
immediateCallGame.until('state.girls.girls.find(g=>g.id==="lucy").mode==="going-to-cat"', 15, 60);
assert.equal(immediateCallGame.run('state.girls.girls.find(g=>g.id==="lucy").mode'), 'going-to-cat',
  'Lucy must answer from her initial playing state.');
assert.equal(immediateCallGame.run('state.girls.girls.find(g=>g.id==="lucy").leftPlayArea'), true);
immediateCallGame.keyUp('c');
immediateCallGame.run('state.player.x=state.cats.cats[0].x+100; state.player.y=state.cats.cats[0].y');
immediateCallGame.run('for(let frame=0;frame<3000&&state.cats.cats[0].mode!=="cuddling-in-room";frame+=1)update(1/60)');
assert.equal(immediateCallGame.run('state.cats.cats[0].mode'), 'cuddling-in-room',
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
  'mischief','roaming-to-destination','approaching-couch','couch-flipping','couch-sitting','couch-standing-up',
  'approaching-seat','climbing-onto-seat','seated-on-furniture','climbing-off-seat'
].includes(g.mode))`), true);
backgroundGame.run('for(let frame=0;frame<1200;frame+=1)update(1/60)');
assert.equal(backgroundGame.run('state.girls.girls.every(g=>Number.isFinite(g.x)&&Number.isFinite(g.y))'), true,
  'Long-running house roaming and couch acrobatics must preserve valid actor positions.');
assert.equal(backgroundGame.run(`(() => {
  state.girls.config.furnitureSitChance=1;
  state.girls.config.couchAcrobatics=null;
  let visited=false;
  for(let frame=0;frame<7200&&!visited;frame+=1){
    update(1/60);
    visited=state.girls.girls.some(g=>g.mode==='seated-on-furniture');
  }
  return visited;
})()`), true, 'At least one girl must reach and sit on actual applied house furniture.');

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
assert.ok(heldSweepGame.run('state.player.facing.y') < -0.99,
  'Releasing T must turn Broichan forward along the latest tail-first direction.');
heldSweepGame.run('update(0.08)');
assert.ok(heldSweepGame.run('actionPose(state.player.action).amount') > 0
  && heldSweepGame.run('actionPose(state.player.action).amount') < 1,
  'A long-held T must unwind visibly rather than snap back when released.');
heldSweepGame.run('update(0.12)');
assert.equal(heldSweepGame.run('state.player.action'), null,
  'Releasing T must finish the sweep even if a movement key remains held.');
heldSweepGame.keyUp('w');

const movingLegoGame = await gameHarness('?scenario=girls');
movingLegoGame.run(`state.girls.girls.forEach(girl=>{girl.mode='mischief';girl.leftPlayArea=true})`);
movingLegoGame.key('t');
movingLegoGame.run('update(0.35)');
movingLegoGame.key('w');
movingLegoGame.run('update(1/60)');
const realContact = movingLegoGame.run(`(() => {
  const pose=actionPose(state.player.action);
  const tail=sweepTailGeometry(state.player,pose,state.animationTime);
  if(!tail.active)return false;
  Object.assign(state.girls.lego[0],tail.arc[3],{scoot:null,tidy:false});
  return true;
})()`);
assert.equal(realContact, true, 'The real held T pose must expose an active tail contact.');
const movingBlockBefore = JSON.parse(movingLegoGame.run('JSON.stringify({player:{x:state.player.x,y:state.player.y},block:{x:state.girls.lego[0].x,y:state.girls.lego[0].y},tub:state.girls.tub.position})'));
movingLegoGame.run('update(1/60)');
movingLegoGame.keyUp('w'); movingLegoGame.keyUp('t');
const movingBlockAfter = JSON.parse(movingLegoGame.run('JSON.stringify({player:{x:state.player.x,y:state.player.y},block:{x:state.girls.lego[0].x,y:state.girls.lego[0].y},tub:state.girls.tub.position})'));
const actualBacking = distance(movingBlockBefore.player, movingBlockAfter.player);
const actualBlock = distance(movingBlockBefore.block, movingBlockBefore.tub)
  - distance(movingBlockAfter.block, movingBlockAfter.tub);
assert.ok(actualBacking > 0 && actualBlock + 1e-8 >= actualBacking,
  `A genuinely contacted Lego block must keep up with Broichan's real tail-first step: ${actualBlock} versus ${actualBacking}.`);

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

console.log('Girls encounter PASS: physical play-circle restraint/release, Lego departure guidance, applied-furniture seating and blocked exits, seated Lucy cat calls, ordinary all-girls fart reaction, collision-aware whole-house roaming, Julia couch flips, persistent room routes, cat carrying, physical gas/cuddle rules, directional Lego sweeping, DOM telemetry, pause and restart.');
