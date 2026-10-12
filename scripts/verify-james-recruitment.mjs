import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as recruitment from '../src/james-recruitment.js';
import { circleTouchesSolid, entityCollider } from '../src/collision-geometry.js';
import { REVEAL_TIME, actionPose, advanceAction, startAction } from '../src/broichan-actions.js';
import { broichanAnchors } from '../src/broichan-renderer.js';
import { claimItem, releaseItem, storeItem } from '../src/item-ownership.js';
import { LEVEL_DATA } from '../src/level-data.js';
import { JAMES_SCENARIOS, createJamesScenarioItems, jamesScenario } from '../src/james-scenario.js';
import { drawJames, JAMES_PALETTE } from '../src/james-renderer.js';

assert.deepEqual([...recruitment.JAMES_BLOCKED_REMARKS], ['Excuse me.', 'Get out of the way.']);
assert.equal(recruitment.JAMES_PHONE_REMARKS.length, 6);
assert.ok(recruitment.JAMES_PHONE_REMARKS.includes('Ooh!'));
assert.equal(recruitment.JAMES_RECRUITMENT.speed, 105);
assert.doesNotMatch([...recruitment.JAMES_PHONE_REMARKS, ...recruitment.JAMES_BLOCKED_REMARKS].join(' '),
  /cushion|tassel|room to pass/i);

function renderedSkin(mode, { lying = false, carried = false } = {}) {
  const fills = [];
  const outlines = [];
  const labelFills = [];
  const labelTextFills = [];
  let shape = null;
  const isSkinShape = (candidate) => Boolean(candidate) &&
    ((candidate.rx === 3 && candidate.ry === 3) || (candidate.rx === 7.8 && candidate.ry === 7) ||
    (candidate.rx === 8 && candidate.ry === 7) || (candidate.rx === 2.2 && candidate.ry === 2.4));
  const context = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 0.4,
    globalCompositeOperation: 'multiply', filter: 'sepia(1)',
    save() {}, restore() {}, translate() {}, rotate() {}, moveTo() {}, lineTo() {},
    fillText(text) { if (String(text).startsWith('JAMES ·')) labelTextFills.push(this.fillStyle); }, strokeText() {},
    measureText: text => ({ width: text.length * 6 }),
    beginPath() { shape = null; },
    ellipse(x, y, rx, ry) { shape = { rx, ry }; },
    arc() { shape = null; }, roundRect(x, y, width, height) { shape = { kind: 'roundRect', height }; },
    fill() {
      if (isSkinShape(shape)) fills.push(this.fillStyle);
      if (shape?.kind === 'roundRect' && shape.height === 17) labelFills.push(this.fillStyle);
    },
    stroke() { if (isSkinShape(shape)) outlines.push(this.strokeStyle); },
  };
  const james = {
    x: 0, y: 0, facing: { x: 1, y: 0 }, mode,
    reactionRemaining: mode === 'reaction' ? 1 : 0,
    lyingAmount: lying ? 1 : 0, speechRemaining: 0, speech: '',
    moving: mode === 'seeking', travelledDistance: 5,
    carryingId: carried ? 'rendered-book' : null,
  };
  const items = carried ? [{ id: 'rendered-book' }] : [];
  drawJames(context, { james, items, time: 0.2, drawItem() {} });
  return { fills, outlines, labelFills, labelTextFills, context };
}

for (const [mode, options] of [
  ['lounging', { lying: true }], ['reaction', {}], ['seeking', {}],
  ['pondering', { carried: true }], ['storing', { carried: true }], ['distracted', {}],
]) {
  const rendered = renderedSkin(mode, options);
  assert.ok(rendered.fills.length >= 3, `${mode} must render visible skin.`);
  assert.deepEqual([...new Set(rendered.fills)], [JAMES_PALETTE.skin], `${mode} changed James's skin fill.`);
  assert.deepEqual([...new Set(rendered.outlines)], [JAMES_PALETTE.skinOutline], `${mode} changed James's skin outline.`);
  assert.equal(rendered.context.globalAlpha, 1, `${mode} inherited a tinted alpha.`);
  assert.equal(rendered.context.globalCompositeOperation, 'source-over', `${mode} inherited tinted compositing.`);
  assert.equal(rendered.context.filter, 'none', `${mode} inherited a colour filter.`);
  if (mode !== 'reaction') {
    assert.deepEqual(rendered.labelFills, [JAMES_PALETTE.label], `${mode} changed James's label colour.`);
    assert.deepEqual(rendered.labelTextFills, [JAMES_PALETTE.labelText], `${mode} changed James's label text colour.`);
  }
}

// Run the real game update/input/ownership functions. This deliberately does
// not stand in for the separately recorded browser playthrough.
async function gameHarness(search = '?scenario=james', randomValues = [0.1, 0.5, 0.1, 0.9, 0.9, 0.9]) {
  const drawing = new Proxy({}, { get: () => () => {} });
  const elements = new Map();
  const listeners = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, style: {}, dataset: {}, textContent: '', value: '',
      classList: { toggle() {} }, listeners: {}, setAttribute() {},
      addEventListener(type, callback) { this.listeners[type] = callback; },
      getContext: () => drawing,
      getBoundingClientRect: () => ({ width: 1000, height: 800 }),
    });
    return elements.get(id);
  };
  const gameUrl = new URL('../src/game.js', import.meta.url);
  const original = readFileSync(gameUrl, 'utf8');
  const importPattern = /^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];\n/gm;
  const bindings = {};
  for (const match of original.matchAll(importPattern)) {
    const exports = await import(new URL(match[2].split('?')[0], gameUrl));
    assert.match(match[1].trim(), /^\{[\s\S]*\}$/, 'The test harness expects named game imports.');
    for (const name of match[1].replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean)) {
      const [imported, local = imported] = name.split(/\s+as\s+/);
      assert.ok(imported in exports, `Missing game dependency ${imported}.`);
      bindings[local] = exports[imported];
    }
  }
  const testMath = Object.create(Math);
  testMath.random = () => randomValues.shift() ?? 0.9;
  const sandbox = vm.createContext({
    ...bindings, Math: testMath, URLSearchParams, performance: { now: () => 0 }, requestAnimationFrame() {},
    window: { location: { search }, addEventListener: (type, fn) => listeners.set(type, fn),
      localStorage: { getItem: () => null, setItem() {} } },
    document: { querySelector: element, querySelectorAll: () => [] },
  });
  vm.runInContext(original.replace(importPattern, ''), sandbox);
  const run = source => vm.runInContext(source, sandbox);
  const key = (type, name, repeat = false) => listeners.get(type)({
    key: name, code: `Key${name.toUpperCase()}`, repeat,
    target: { tagName: 'CANVAS' }, preventDefault() {},
  });
  const step = (seconds = 1 / 60) => run(`update(${seconds})`);
  const until = (predicate, seconds = 40) => {
    for (let frame = 0; frame < seconds * 60; frame++) {
      if (run(predicate)) return;
      step();
    }
    assert.fail(`Game did not reach ${predicate}: ${run('JSON.stringify({james:state.james,player:state.player})')}`);
  };
  return { run, key, step, until, element };
}

const point = (x, y) => ({ x, y });
const bounds = { x: 0, y: 0, width: 500, height: 500 };
function fixture(overrides = {}) {
  const randomValues = [...(overrides.randomValues ?? [0.1, 0.1, 0.9, 0.9])];
  const { randomValues: ignoredRandomValues, ...configOverrides } = overrides;
  const config = {
    spawn: point(100, 100), facing: point(-1, 0),
    navigation: { bounds, cellSize: 12 }, speed: recruitment.JAMES_RECRUITMENT.speed,
    random: () => randomValues.shift() ?? 0.9,
    positionRandom: () => 0.5,
    ...configOverrides,
  };
  const james = recruitment.createJames(config);
  const items = [
    { id: 'first-book', label: 'First book', type: 'book', radius: 8, required: true,
      state: 'loose', position: point(160, 100), correctStorageId: 'bookshelf' },
    { id: 'second-book', label: 'Second book', type: 'book', radius: 8, required: true,
      state: 'loose', position: point(160, 300), correctStorageId: 'bookshelf' },
  ];
  const destinations = [{ id: 'bookshelf', label: 'bookshelf', accepts: ['book'],
    position: point(420, 100), radius: 30 }];
  const player = { x: 30, y: 30, radius: 10, carryingId: null };
  const messages = [];
  const context = { items, destinations, player, solids: [], bounds, config,
    isWalkable: (position, radius) => position.x >= radius && position.y >= radius
      && position.x <= bounds.width - radius && position.y <= bounds.height - radius,
    onMessage: message => messages.push(message) };
  const step = (dt = 1 / 60) => recruitment.updateJames(james, dt, context);
  const until = (predicate, seconds = 40) => {
    for (let frame = 0; frame < seconds * 60; frame++) {
      if (predicate()) return;
      step();
    }
    assert.fail(`James did not reach the expected state: ${JSON.stringify(james)}`);
  };
  const flash = () => {
    james.facing = point(-1, 0);
    return recruitment.reactJamesToReveal(james, {
      origin: point(james.x - 50, james.y), direction: point(1, 0), player,
      solids: context.solids,
    });
  };
  return { james, items, destinations, player, messages, context, step, until, flash };
}

// James's drawn head must intersect the actual light cone, he must be looking
// towards its source, and solids use their true shape.
{
  const { james } = fixture();
  const visible = (overrides = {}) => recruitment.canJamesSeeReveal(james, {
    origin: point(50, 100), direction: point(1, 0), solids: [], ...overrides,
  });
  assert.equal(visible(), true, 'A nearby audience looking at the reveal must see it.');
  assert.equal(visible({ origin: point(-500, 100) }), false, 'Flashes must have a bounded range.');
  assert.equal(visible({ direction: point(-1, 0) }), false, 'The beam must point towards James.');
  assert.equal(visible({ direction: point(0, 1) }), false, 'James must be inside the reveal cone.');
  assert.equal(visible({ origin: point(82, 130), direction: point(0, -1) }), true,
    'A close target visibly intersecting the cone should not fail only because its centre is outside it.');
  james.facing = point(1, 0);
  assert.equal(visible(), false, 'Standing James cannot see a flash behind his back.');
  james.mode = 'lounging';
  james.lyingAmount = 1;
  assert.equal(visible(), true,
    'On the sofa James looks west towards his feet, so a light cone from the west must activate him.');
  james.mode = 'obstruct';
  james.lyingAmount = 0;
  james.facing = point(-1, 0);
  for (const solid of [
    { type: 'rect', x: 74, y: 70, width: 0.2, height: 60 },
    { type: 'rotated-rect', x: 74, y: 70, width: 2, height: 60, rotationDegrees: 45 },
    { type: 'circle', x: 75, y: 100, radius: 9 },
  ]) {
    assert.equal(visible({ solids: [solid] }), false, `Reveal passes through ${solid.type}.`);
    assert.equal(recruitment.reactJamesToReveal(james, {
      origin: point(50, 100), direction: point(1, 0), solids: [solid],
    }), null, 'A blocked flash cannot change recruitment state.');
    assert.equal(james.mode, 'obstruct');
  }
  james.x = 80;
  james.y = 85;
  assert.equal(visible({ origin: point(50, 85), solids: [
    { type: 'rotated-rect', x: 70, y: 70, width: 40, height: 4, rotationDegrees: 45 },
  ] }), true, 'The empty corner of a rotated furniture bounding box must not block sight.');
}
console.log('James visibility PASS: rendered head cone, standing/sofa gaze, thin walls, circles and true rotated furniture.');

// Phone use must not turn James's rendered body as Broichan circles him.
for (const seated of [false, true]) {
  const { james, player, context, step } = fixture();
  Object.assign(james, { mode: 'distracted', onSofaPhone: seated,
    lyingAmount: seated ? 1 : 0, opening: seated ? { sofaId: 'phone-sofa' } : null });
  const phoneFacing = { ...james.facing };
  for (let i = 0; i < 16; i++) {
    Object.assign(player, point(james.x + Math.cos(i * Math.PI / 8) * 60,
      james.y + Math.sin(i * Math.PI / 8) * 60));
    for (let frame = 0; frame < 30; frame++) step();
    assert.deepEqual(james.facing, phoneFacing, `${seated ? 'Seated' : 'Standing'} phone use tracks Broichan.`);
    assert.equal(james.mode, 'distracted');
  }
  assert.equal(recruitment.reactJamesToReveal(james, { ...context,
    origin: point(150, 100), direction: point(-1, 0) }), null,
    'Walking behind James cannot turn him to see an otherwise invisible reveal.');
  assert.ok(recruitment.reactJamesToReveal(james, { ...context,
    origin: point(50, 100), direction: point(1, 0) }),
    'A genuine visible reveal must still interrupt his phone.');
  assert.equal(james.mode, 'reaction');
  assert.equal(james.recoveryCount, 1);
}
console.log('James phone gaze PASS: stable seated/standing pose while Broichan circles, rear reveal rejected, visible reveal interrupts.');

{
  const { james, player, context, step, until } = fixture({
    spawn: point(100, 100), standPoint: point(100, 140),
    startLying: true, facing: point(1, 0), randomValues: [0.9, 0.9],
  });
  Object.assign(player, { x: 100, y: 140, radius: 10 });
  assert.ok(recruitment.reactJamesToReveal(james, {
    origin: point(50, 100), direction: point(1, 0), player, solids: context.solids,
  }));
  assert.deepEqual(james.facing, point(1, 0),
    'The sofa reaction must not swap James’s east head and west feet.');
  until(() => james.mode === 'getting-up');
  for (let frame = 0; frame < 2 * 60; frame++) step();
  assert.equal(james.mode, 'getting-up', 'James must wait rather than standing inside Broichan.');
  assert.equal(james.waitingToStand, true);
  assert.equal(james.lyingAmount, 1);
  assert.deepEqual(point(james.x, james.y), point(100, 100));
  assert.equal(james.speech, 'Get out of the way! You are a snorter!');
  Object.assign(player, { x: 200, y: 200 });
  until(() => james.mode === 'seeking', 3);
  assert.equal(james.waitingToStand, false);
  assert.equal(james.lyingAmount, 0);
  assert.ok(Math.hypot(james.x - player.x, james.y - player.y) >= james.radius + player.radius,
    'James must finish standing with a full combined-radius gap from Broichan.');
}
console.log('James sofa exit PASS: an occupied landing keeps him on the sofa until Broichan moves.');

{
  const { james, player, context, step, until } = fixture({
    spawn: point(100, 100), standPoint: point(100, 140),
    startLying: true, facing: point(1, 0), randomValues: [0.9, 0.9],
  });
  Object.assign(player, { x: 220, y: 220, radius: 10 });
  const cat = { id: 'landing-cat', x: 100, y: 140, radius: 13 };
  context.dynamicActors = [cat];
  assert.ok(recruitment.reactJamesToReveal(james, {
    origin: point(50, 100), direction: point(1, 0), player, solids: context.solids,
  }));
  until(() => james.mode === 'getting-up');
  for (let frame = 0; frame < 2 * 60; frame++) step();
  assert.equal(james.waitingToStand, true,
    'James must reserve his get-up path against a cat, not materialise through it.');
  Object.assign(cat, { x: 220, y: 180 });
  until(() => james.mode === 'seeking', 3);
  assert.ok(Math.hypot(james.x - cat.x, james.y - cat.y) >= james.radius + cat.radius,
    'James must finish standing clear of the moved cat.');
}
console.log('James cat-aware sofa exit PASS: a live cat blocks and releases the get-up path safely.');

{
  const { james, player, context, until } = fixture({
    spawn: point(100, 100), standPoint: point(100, 140),
    startLying: true, facing: point(1, 0), randomValues: [0.9, 0.9],
  });
  Object.assign(player, { x: 220, y: 220, radius: 10 });
  const cat = { id: 'settled-cat', x: 100, y: 140, radius: 13 };
  context.dynamicActors = [cat];
  assert.ok(recruitment.reactJamesToReveal(james, {
    origin: point(50, 100), direction: point(1, 0), player, solids: context.solids,
  }));
  until(() => james.mode === 'getting-up');
  until(() => james.mode === 'seeking', 8);
  assert.notDeepEqual(james.getUpDestination, point(100, 140),
    'A persistently occupied landing needs an alternate clear position.');
  assert.ok(Math.hypot(james.x - cat.x, james.y - cat.y) >= james.radius + cat.radius,
    'James must get up without overlapping the settled cat.');
}
console.log('James sofa recovery PASS: a persistent cat cannot trap him on the sofa.');

{
  const { james, player, items, step, until, flash } = fixture({ randomValues: [0.9, 0.9] });
  Object.assign(player, { x: 130, y: 100, radius: 10 });
  assert.ok(flash());
  let leftDirectLine = false;
  for (let frame = 0; frame < 20 * 60 && items[0].state === 'loose'; frame += 1) {
    step();
    if (Math.abs(james.y - 100) > 1) leftDirectLine = true;
  }
  until(() => items[0].state !== 'loose');
  assert.equal(leftDirectLine, true, 'James must route around Broichan rather than waiting on the direct line.');
  assert.ok(Math.hypot(james.x - player.x, james.y - player.y) >= james.radius + player.radius,
    'James must keep his full collision clearance while going around Broichan.');
}
console.log('James live-obstacle route PASS: he detours around Broichan.');

{
  const { layers } = LEVEL_DATA;
  const entities = [...layers.fixedFixtures, ...layers.furniture];
  const greySofa = entityCollider(entities.find(entity => entity.id === 'living-grey-sofa'));
  const solids = [
    ...layers.collisionGeometry.structuralSolids.map(shape => ({ type: 'rect', ...shape })),
    ...[...layers.collisionGeometry.closedFixtureIds, ...layers.collisionGeometry.furnitureSolidIds]
      .map(id => ({ id, ...entityCollider(entities.find(entity => entity.id === id)) })),
  ];
  const floors = [...layers.collisionGeometry.walkableRegions,
    ...layers.collisionGeometry.doorwayBridges.map(bridge => bridge.rect)];
  const onFloor = point => floors.some(rectangle => point.x >= rectangle.x + 12 &&
    point.x <= rectangle.x + rectangle.width - 12 && point.y >= rectangle.y + 12 &&
    point.y <= rectangle.y + rectangle.height - 12);
  for (const config of Object.values(JAMES_SCENARIOS)) {
    const placements = [
      [config.playerSpawn, 12, 'Broichan'],
      ...(config.standPoint ? [[config.standPoint, 17, 'James standing']] : [[config.spawn, 17, 'James']]),
      ...createJamesScenarioItems(config).map(item => [item.position, item.radius, item.label]),
    ];
    for (const [position, radius, label] of placements) {
      assert.ok(onFloor(position), `${config.id} ${label} placement must be on playable floor.`);
      assert.ok(!solids.some(solid => circleTouchesSolid(position.x, position.y, radius, solid)),
        `${config.id} ${label} placement overlaps a solid.`);
    }
    if (config.startLying) {
      assert.ok(circleTouchesSolid(config.spawn.x, config.spawn.y, 17, greySofa),
        `${config.id} James must begin on the grey sofa.`);
      assert.deepEqual(config.facing, point(1, 0), 'James’s head rests at the east end so his feet point west.');
    }
  }
  for (const id of ['passage', 'open']) {
    const config = JAMES_SCENARIOS[id];
    const james = recruitment.createJames(config);
    if (config.standPoint && !config.startLying) Object.assign(james, config.standPoint, { mode: 'obstruct', lyingAmount: 0 });
    const player = { ...config.playerSpawn, radius: 12, facing: { ...config.playerFacing }, velocity: point(0, 0),
      crawlSpaceId: null, forcedReturn: null, impactRecovery: 0 };
    const action = advanceAction(startAction('bumtache', player), REVEAL_TIME).action;
    const anchors = broichanAnchors(player, actionPose(action), REVEAL_TIME);
    assert.equal(recruitment.canJamesSeeReveal(james, {
      origin: anchors.bum, direction: anchors.bumDirection, player, solids,
    }), true, `${id} opening should offer a clear recruitment view.`);
  }
  const wall = JAMES_SCENARIOS.wall;
  assert.equal(recruitment.canJamesSeeReveal(recruitment.createJames(wall), {
    origin: wall.playerSpawn, direction: point(-1, 0), player: wall.playerSpawn, solids,
  }), false, 'The wall comparison must block the tempting initial flash.');
  assert.equal(jamesScenario('unknown'), JAMES_SCENARIOS.passage, 'Unknown position should retain the standard setup.');
}
console.log('James positions PASS: three clear authored setups, two immediate sightlines and one genuinely wall-blocked opening.');

{
  const test = fixture();
  const { james, items, step, until, flash } = test;
  assert.ok(flash(), 'Initial reveal must produce a visible reaction message.');
  assert.equal(james.mode, 'reaction');
  until(() => james.mode === 'pondering');
  assert.equal(james.carryingId, items[0].id);
  assert.equal(items[0].state, 'carried');
  assert.equal(items[0].ownerId, 'james');
  const ponderingPosition = point(james.x, james.y);
  for (let frame = 0; frame < 30 * 60; frame++) step();
  assert.deepEqual(point(james.x, james.y), ponderingPosition, 'Pondering must visibly stop his movement.');
  assert.equal(james.mode, 'pondering', 'An occasional pondering failure stays stuck until Broichan intervenes.');
  assert.equal(james.completedCount, 0, 'Merely picking up or pondering an item is not tidying progress.');
  assert.ok(flash(), 'A second flash must visibly interrupt the stupor.');
  assert.equal(james.stuporInterruptions, 1);
  const interruptCount = james.stuporInterruptions;
  for (let repeat = 0; repeat < 10; repeat++) flash();
  assert.equal(james.stuporInterruptions, interruptCount, 'Repeated reveals during one reaction must be idempotent.');
  until(() => Math.hypot(james.x - ponderingPosition.x, james.y - ponderingPosition.y) > 8, 3);
  until(() => items[0].state === 'stored');
  assert.equal(james.carryingId, null);
  assert.equal(items[0].ownerId, null);
  assert.equal(james.completedCount, 1);
  assert.equal(james.mode, 'after-store', 'James must finish the useful delivery before noticing the distraction.');
  assert.equal(james.speech, 'First book put away.', 'The completed delivery needs its own visible beat.');
  for (let frame = 0; frame < 30; frame++) step();
  assert.equal(james.mode, 'after-store', 'The distraction must not overwrite the completed delivery immediately.');
  assert.equal(james.milestones.distracted, false);
  until(() => james.mode === 'distracted');
  assert.ok(james.milestones.distracted);
  assert.ok(recruitment.JAMES_PHONE_REMARKS.includes(james.speech),
    'Phone distraction dialogue must come from the Scrabble-related remark set.');
  assert.doesNotMatch(james.speech, /cushion|tassel/i);
  const distractedPosition = point(james.x, james.y);
  for (let frame = 0; frame < 15 * 60; frame++) step();
  assert.equal(james.mode, 'distracted', 'The phone distraction must persist until another reveal.');
  assert.deepEqual(point(james.x, james.y), distractedPosition);
  assert.equal(items[1].state, 'loose', 'Looking at the phone must not count as useful tidying.');
  assert.equal(james.completedCount, 1);
  assert.ok(flash(), 'A new flash must visibly recover James from his phone.');
  assert.equal(james.recoveryCount, 1);
  for (let repeat = 0; repeat < 10; repeat++) flash();
  assert.equal(james.recoveryCount, 1, 'Repeated reveals must not duplicate the recovery.');
  until(() => items[1].state === 'stored');
  assert.equal(james.completedCount, 2);
  assert.equal(james.carryingId, null);
  assert.equal(items.filter(item => item.state === 'stored').length, 2);
  assert.ok(james.milestones.resumedUsefulHelp);
  for (let frame = 0; frame < 600; frame++) { if (frame % 30 === 0) flash(); step(); }
  assert.equal(james.completedCount, 2, 'Idle flashes must never store the same item again.');
}
console.log('James encounter PASS: recruitment, carried stupor, immediate interruption, useful storage, phone distraction and useful recovery.');

{
  const { james, flash, until } = fixture({ randomValues: [0.9, 0.9] });
  flash();
  until(() => james.carryingId !== null);
  assert.equal(james.mode, 'storing');
  assert.equal(james.speechRemaining, 0, 'Routine pickups should not announce the item James is carrying.');
}
console.log('James pickup dialogue PASS: ordinary pickups are silent while failure and completion beats remain visible.');

{
  const ponderRun = (positionRandom) => {
    const { james, destinations: [destination], flash, until } = fixture({
      randomValues: [0.1], positionRandom: () => positionRandom,
    });
    flash();
    until(() => james.carryingId !== null);
    const pickupDistance = james.travelledDistance;
    until(() => james.mode === 'pondering');
    return {
      offset: james.travelledDistance - pickupDistance,
      position: point(james.x, james.y),
      destinationClearance: Math.hypot(james.x - destination.position.x, james.y - destination.position.y)
        - james.radius - destination.radius,
    };
  };
  const early = ponderRun(0);
  const late = ponderRun(0.999999);
  assert.ok(early.offset >= 17 && early.offset <= 20,
    `The earliest ponder should happen shortly after pickup: ${early.offset}.`);
  assert.ok(late.offset >= 37 && late.offset <= 40,
    `The latest ponder should still happen shortly after pickup: ${late.offset}.`);
  assert.ok(Math.hypot(early.position.x - late.position.x, early.position.y - late.position.y) > 15,
    'Pondering must not use one fixed authored location.');
  assert.ok(early.destinationClearance >= 69 && late.destinationClearance >= 69,
    'James must still have a substantial journey to the destination when he ponders.');
}
console.log('James pondering route PASS: a rare stuck ponder begins shortly after pickup at a variable, non-storage position.');

{
  const { james, items, flash, until } = fixture({ randomValues: [0.1] });
  items[0].position = point(365, 100);
  items[1].state = 'stored';
  flash();
  until(() => items[0].state === 'stored');
  assert.equal(james.milestones.pondering, false,
    'A pondering roll must be discarded when James picks up an item close to its destination.');
}
console.log('James nearby-storage PASS: he puts an item away when he already knows and has reached where it lives.');

{
  const { james, items, flash, until } = fixture({ randomValues: [0.9, 0.9, 0.9] });
  flash();
  until(() => items.every(item => item.state === 'stored'));
  assert.equal(james.stuporInterruptions, 0, 'Ordinary items must not require a follow-up flash.');
  assert.equal(james.recoveryCount, 0, 'A useful run may finish without James checking his phone.');
  assert.equal(james.completedCount, 2);
}
console.log('James autonomy PASS: most work completes without supervision, while rare pondering remains interruptible.');

for (const [firstOwner, nextOwner] of [['player', 'james'], ['james', 'player']]) {
  const { items: [item], destinations: [destination] } = fixture();
  const first = { ...destination.position, carryingId: null };
  const next = { ...destination.position, carryingId: null };
  assert.equal(claimItem(first, item, firstOwner), true);
  assert.equal(claimItem(next, item, nextOwner), false, 'Only one actor may acquire an item.');
  assert.equal(releaseItem(next, item, nextOwner, point(200, 200)), false, 'An unrelated actor cannot drop another carrier item.');
  assert.equal(storeItem(next, item, nextOwner, destination, destination.position), false, 'An unrelated actor cannot complete another carrier item.');
  assert.equal(storeItem(first, item, firstOwner, { ...destination, id: 'wrong-shelf' }, destination.position), false);
  assert.equal(storeItem(first, item, firstOwner, { ...destination, accepts: ['shoe'] }, destination.position), false);
  assert.equal(storeItem(first, item, firstOwner, destination,
    point(destination.position.x + destination.radius - item.radius + 0.01, destination.position.y)), false,
    'A partly overlapping item cannot be stored.');
  assert.equal(storeItem(first, item, firstOwner, { ...destination, position: point(1, 1) }, destination.position), false,
    'An owned item cannot be stored remotely.');
  assert.equal(releaseItem(first, item, firstOwner, point(210, 210)), true);
  assert.equal(item.state, 'loose');
  assert.equal(item.ownerId, null);
  assert.equal(first.carryingId, null);
  assert.equal(claimItem(next, item, nextOwner), true, 'Dropped items must be available to the other actor.');
  assert.equal(storeItem(next, item, nextOwner, destination,
    point(destination.position.x + destination.radius - item.radius, destination.position.y)), true,
    'An item stores when its whole logical bound reaches the destination boundary.');
  assert.equal(item.state, 'stored');
  assert.equal(item.ownerId, null);
  assert.equal(next.carryingId, null);
  assert.equal(storeItem(next, item, nextOwner, destination, destination.position), false, 'Completion must consume ownership once.');
  assert.equal(claimItem(first, item, firstOwner), false, 'Completed items cannot return to a carrier.');
  next.carryingId = item.id;
  assert.equal(storeItem(next, item, nextOwner, destination, destination.position), false, 'A stale carrier reference cannot duplicate storage.');
}
console.log('Shared ownership PASS: competing claims in both orders, ownership-checked drops, correct local storage and idempotent completion.');

{
  const pressureGame = await gameHarness('?scenario=james&position=passage&pressure=1');
  const { run, step, element } = pressureGame;
  assert.equal(run('tuning.lornaEnabled'), true, 'The James pressure route must start Lorna without relying on saved settings.');
  assert.equal(run('state.debugTimerFrozen'), false, 'The James pressure route must start with its tolerance clock running.');
  assert.equal(run('state.toleranceFullLoadSeconds'), 30, 'The James pressure route must use the editable seconds default.');
  const timeBefore = run('state.timeLeft');
  const toleranceBefore = run('state.tolerance');
  const drainBefore = run('state.toleranceDrainRate');
  step(1);
  assert.ok(run('state.timeLeft') < timeBefore, 'The dedicated pressure route must consume real encounter time.');
  assert.ok(run('state.tolerance') < toleranceBefore, 'The tolerance bar must fall immediately.');
  const accumulatedTolerance = run('state.tolerance');
  run('state.looseItems[0].state="stored"; state.looseItems[0].ownerId=null');
  step(0);
  assert.equal(run('state.tolerance'), accumulatedTolerance, 'Progress must not recharge accumulated tolerance.');
  assert.ok(run('state.toleranceDrainRate') < drainBefore, 'Progress must slow the continuing tolerance drain.');
  element('#james-tolerance-seconds').value = '120';
  element('#james-tolerance-seconds').listeners.change();
  assert.equal(run('state.toleranceFullLoadSeconds'), 120, 'The seconds field must update the live encounter.');
  assert.equal(run('state.tolerance'), accumulatedTolerance, 'Changing the seconds field must not refill tolerance.');
}
console.log('James pressure PASS: identical encounter setup with an immediate tolerance drain that slows without recharging after progress.');

{
  const ordinaryGame = await gameHarness('');
  const prototypeGame = await gameHarness('?scenario=james');
  assert.equal(ordinaryGame.run('state.james.config.distractionChance'), 0.12,
    'Ordinary furniture work must use the reduced phone-distraction roll.');
  assert.equal(ordinaryGame.run('state.james.config.distractionAfterFurniture'), 3);
  assert.equal(ordinaryGame.run('state.james.config.distractionLimit'), 1);
  assert.equal(ordinaryGame.run('state.james.workDistractionCount'), 0,
    'His initial phone pose must not spend the work interruption budget.');
  assert.equal(prototypeGame.run('state.james.config.distractionChance'), 0.4,
    'The dedicated item-helper QA retains its frequent failure inspection tuning.');
}
console.log('James integration PASS: shared phone behavior with bounded ordinary furniture tuning and dedicated item-helper QA tuning.');



{
  const game = await gameHarness();
  const { run, key, step, until } = game;
  assert.equal(run('state.james.mode'), 'lounging');
  assert.equal(run('requiredItems().length'), 8, 'The dedicated encounter needs enough real items to observe James over time.');
  assert.equal(run('completedItems().length'), 0);
  assert.equal(run('tuning.lornaEnabled'), false);
  assert.equal(run('state.james.lyingAmount'), 1);
  assert.ok(run('state.james.facing.x > 0 && Math.abs(state.james.facing.y) < 0.001'),
    'James’s head must rest at the east end so his feet point west on the sofa.');

  run(`function standWhereJamesCanSee() {
    clearMovementKeys(); state.player.action=null; state.player.velocity={x:0,y:0};
    const gaze=state.james.mode==='lounging'
      ? {x:-state.james.facing.x,y:-state.james.facing.y}
      : state.james.facing;
    for(const distance of [104,96,88,80,72,64,56]) {
      for(let i=0;i<32;i++) {
        const angle=Math.atan2(gaze.y,gaze.x)+(i%2 ? 1:-1)*Math.ceil(i/2)*Math.PI/32;
        const x=state.james.x+Math.cos(angle)*distance, y=state.james.y+Math.sin(angle)*distance;
        if(!canStandAt(x,y,state.player.radius)) continue;
        Object.assign(state.player,{x,y,facing:{x:-Math.cos(angle),y:-Math.sin(angle)}});
        return;
      }
    }
    throw new Error('No clear player position in James audience direction');
  }`);

  key('keydown', 'a');
  for (let frame = 0; frame < 90; frame++) step();
  key('keyup', 'a');
  assert.equal(run('state.james.mode'), 'lounging', 'Approaching alone must not activate James.');
  assert.equal(run('state.james.lyingAmount'), 1);
  assert.equal(run('state.james.recruitmentCount'), 0);

  run('resetGame()');
  run('standWhereJamesCanSee()');
  key('keydown', 'b');
  step(REVEAL_TIME - 0.01);
  assert.equal(run('state.james.mode'), 'lounging', 'The unrevealed part of the animation must not activate him.');
  step(0.02);
  assert.equal(run('state.james.mode'), 'reaction', 'The actual reveal must activate and recruit James on the sofa.');
  assert.equal(run('state.james.recruitmentCount'), 1);
  assert.ok(run('state.james.facing.x > 0 && Math.abs(state.james.facing.y) < 0.001'),
    'Recruitment must preserve the sofa body orientation with James’s head at the east end.');
  until('state.james.mode === "seeking"', 4);
  assert.equal(run('state.james.lyingAmount'), 0, 'Recruited James must get off the sofa before starting work.');
  for (let frame = 0; frame < 90; frame++) { key('keydown', 'b', true); step(); }
  assert.equal(run('state.james.recruitmentCount'), 1, 'Held B must not generate repeated recruitment events.');

  run('resetGame()');
  run('standWhereJamesCanSee()');
  key('keydown', 'b');
  step(REVEAL_TIME / 2);
  key('keydown', 'd');
  for (let frame = 0; frame < 40; frame++) step();
  key('keyup', 'd');
  assert.equal(run('state.james.recruitmentCount'), 0, 'Movement cancelling a pre-reveal pose must not recruit.');

  for (const blocker of [
    { id: 'reveal-test-wall', type: 'rect', x: JAMES_SCENARIOS.passage.spawn.x-45, y: JAMES_SCENARIOS.passage.spawn.y-39, width: 0.2, height: 80 },
    { id: 'reveal-test-chair', type: 'rotated-rect', x: JAMES_SCENARIOS.passage.spawn.x-46, y: JAMES_SCENARIOS.passage.spawn.y-39, width: 2, height: 80, rotationDegrees: 15 },
  ]) {
    run('resetGame()');
    run(`standWhereJamesCanSee(); solids.push(${JSON.stringify(blocker)})`);
    key('keydown', 'b');
    for (let frame = 0; frame < 40; frame++) step();
    assert.equal(run('state.james.recruitmentCount'), 0, 'The actual rendered reveal origin cannot recruit through a solid.');
    run('solids.pop()');
  }

  run('resetGame()');
  run('standWhereJamesCanSee()');
  key('keydown', 'b');
  step(0.1);
  run('setControlsOpen(true)');
  const paused = run('JSON.stringify({james:state.james,items:state.looseItems,action:state.player.action,time:state.animationTime})');
  for (let frame = 0; frame < 600; frame++) step();
  assert.equal(run('JSON.stringify({james:state.james,items:state.looseItems,action:state.player.action,time:state.animationTime})'), paused,
    'Opening controls must pause the whole encounter including reveal and helper clocks.');
  run('setControlsOpen(false)');
  until('state.james.mode === "reaction"', 1);
  run(`Object.assign(state.player,${JSON.stringify({x:JAMES_SCENARIOS.passage.spawn.x+95,y:JAMES_SCENARIOS.passage.spawn.y})}); state.player.action=null; state.player.velocity={x:0,y:0}`);
  until('state.james.mode === "pondering"');
  assert.equal(run('completedItems().length'), 0);
  const carriedId = run('state.james.carryingId');
  assert.equal(run(`state.looseItems.find(item=>item.id===${JSON.stringify(carriedId)}).ownerId`), 'james');
  run('Object.assign(state.player,{x:state.james.x,y:state.james.y}); maybePickUp()');
  assert.notEqual(run('state.player.carryingId'), carriedId, 'Broichan cannot steal the item carried by James.');
  assert.equal(run('state.james.carryingId'), carriedId);
  run('if (state.player.carryingId) releaseCarriedItem()');

  run('standWhereJamesCanSee()');
  const stoppedAt = run('JSON.stringify({x:state.james.x,y:state.james.y})');
  key('keydown', 'b');
  until('state.james.stuporInterruptions === 1', 2);
  run(`Object.assign(state.player,${JSON.stringify(JAMES_SCENARIOS.passage.standPoint)}); state.player.action=null; state.player.velocity={x:0,y:0}`);
  until(`JSON.stringify({x:state.james.x,y:state.james.y}) !== ${JSON.stringify(stoppedAt)}`, 3);
  run('if (state.player.carryingId) releaseCarriedItem()');
  until('completedItems().length === 1');
  assert.equal(run('state.james.completedCount'), 1);
  until('state.james.mode === "distracted"');
  for (let frame = 0; frame < 600; frame++) step();
  assert.equal(run('state.james.mode'), 'distracted');
  assert.equal(run('completedItems().length'), 1, 'Phone use cannot increase actual tidying progress.');
  run('standWhereJamesCanSee()');
  key('keydown', 'b');
  until('state.james.recoveryCount === 1', 2);
  run('if (state.player.carryingId) releaseCarriedItem()');
  run(`Object.assign(state.player,${JSON.stringify(JAMES_SCENARIOS.passage.standPoint)}); state.player.action=null; state.player.velocity={x:0,y:0}`);
  until('state.status === "success"', 180);
  assert.equal(run('completedItems().length'), 8);
  assert.equal(run('state.james.completedCount'), 8);
  assert.equal(run('state.player.carryingId'), null);
  assert.equal(run('state.james.carryingId'), null);
  assert.equal(run('state.looseItems.every(item=>item.state==="stored" && item.ownerId===null)'), true);
  key('keydown', 'b');
  step(10);
  assert.equal(run('completedItems().length'), 8, 'Repeated input after completion cannot duplicate progress.');
  run('resetGame()');
  assert.equal(run('state.status'), 'playing');
  assert.equal(run('state.james.mode'), 'lounging');
  assert.equal(run('state.james.recruitmentCount'), 0);
  assert.equal(run('completedItems().length'), 0);
  assert.equal(run('state.looseItems.every(item=>item.state==="loose" && item.ownerId===null)'), true);

  run('Object.assign(state.player,state.looseItems[0].position); maybePickUp()');
  const playerItem = run('state.player.carryingId');
  assert.ok(playerItem, 'The ownership race must start with Broichan holding a real encounter book.');
  run('standWhereJamesCanSee()');
  key('keydown', 'b');
  until('state.james.recruitmentCount === 1', 2);
  run('Object.assign(state.player,{x:700,y:1700}); state.player.action=null');
  until('state.james.carryingId !== null');
  assert.notEqual(run('state.james.carryingId'), playerItem, 'James must choose a different loose item when Broichan owns his first target.');
  assert.equal(run('state.player.carryingId'), playerItem);
  assert.equal(run(`state.looseItems.find(item=>item.id===${JSON.stringify(playerItem)}).ownerId`), 'player');
  run(`(()=>{const destination=layers.storageDestinations.find(candidate=>candidate.id===
    state.looseItems.find(item=>item.id===state.player.carryingId).correctStorageId);
    Object.assign(state.player,{x:destination.position.x+31,y:destination.position.y,facing:{x:-1,y:0},action:null});})()`);
  assert.ok(run(`(()=>{const destination=layers.storageDestinations.find(candidate=>candidate.id===
    state.looseItems.find(item=>item.id===state.player.carryingId).correctStorageId);
    return Math.hypot(state.player.x-destination.position.x,state.player.y-destination.position.y)>destination.radius;})()`),
    'Broichan should remain outside the drop-off marker in this regression setup.');
  assert.ok(run(`(()=>{const item=state.looseItems.find(candidate=>candidate.id===state.player.carryingId);
    const destination=layers.storageDestinations.find(candidate=>candidate.id===item.correctStorageId);
    const position=playerCarriedItemPose().position;
    return Math.hypot(position.x-destination.position.x,position.y-destination.position.y)+item.radius<=destination.radius;})()`),
    'The whole carried item should be inside the drop-off marker.');
  run('maybeStore()');
  assert.equal(run('completedItems().length'), 1);
  assert.equal(run('state.james.completedCount'), 0, 'Broichan storage must not be credited again as helper work.');
  assert.equal(run('state.player.carryingId'), null);
  run('maybeStore()');
  assert.equal(run('completedItems().length'), 1);
}
console.log('James runtime PASS: sofa rise, real B reveal timing/cancellation/walls, physical obstruction, pause, competing ownership, rare stuck ponder, post-delivery phone use, recovery, actual completion and reset.');


{
  const test = fixture({ randomValues: [0.9, 0.9] });
  const { james, items, context, step, flash } = test;
  const wall = { id: 'route-wall', type: 'rect', x: 230, y: 0, width: 30, height: 320 };
  context.solids = [wall];
  flash();
  let travelled = 0;
  let wentAroundWall = false;
  for (let frame = 0; frame < 40 * 60 && items[0].state !== 'stored'; frame++) {
    const previous = point(james.x, james.y);
    step();
    const distance = Math.hypot(james.x - previous.x, james.y - previous.y);
    travelled += distance;
    assert.ok(distance <= recruitment.JAMES_RECRUITMENT.speed / 60 + 1e-7,
      'A helper must move at its walking speed, without teleporting.');
    assert.equal(circleTouchesSolid(james.x, james.y, james.radius, wall), false,
      'The route must keep the whole person outside the obstacle.');
    if (james.y > wall.y + wall.height + james.radius) wentAroundWall = true;
  }
  assert.equal(items[0].state, 'stored', `James must find a route to storage around the blocking wall: ${JSON.stringify(james)}`);
  assert.ok(wentAroundWall && travelled >= 599.9,
    `Storage must be reached by physically travelling around the wall: wentAround=${wentAroundWall}, travelled=${travelled}.`);
}
console.log('James routing PASS: full-body obstacle clearance, bounded per-frame movement and an actual detour to storage.');

{
  const { james, items, context, step, flash } = fixture({ randomValues: [0.9, 0.9] });
  const wall = { id: 'route-wall', type: 'rect', x: 230, y: 0, width: 30, height: 320 };
  const farCat = { id: 'far-moving-cat', x: 450, y: 450, radius: 13 };
  context.solids = [wall];
  context.dynamicActors = [farCat];
  flash();
  let storedFrame = null;
  for (let frame = 0; frame < 40 * 60 && storedFrame === null; frame += 1) {
    farCat.x = 440 + Math.sin(frame / 9) * 10;
    farCat.y = 440 + Math.cos(frame / 11) * 10;
    step();
    if (items[0].state === 'stored') storedFrame = frame;
  }
  assert.notEqual(storedFrame, null,
    'A moving cat elsewhere in the house must not continuously restart James\'s incremental route search.');
  assert.ok(storedFrame < 40 * 60, 'James must retain bounded progress around the wall with a moving cat present.');
}
console.log('James moving-cat route PASS: unrelated cat motion cannot starve incremental navigation.');
