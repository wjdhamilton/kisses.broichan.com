import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameHarness } from './lib/game-harness.mjs';
import { drawStiltonHamper, drawStiltonFog, drawStiltonScent, drawStiltonSpill, drawStiltonFinalCountdown,
  drawStiltonFlight, drawStiltonKaboom, drawStiltonMeter, STILTON_SCENT_STYLE } from '../src/stilton-presentation.js';
import { createStiltonFlight, stiltonTubeAt, STILTON_FLIGHT } from '../src/stilton-challenge.js';
import { createStiltonAudio, STILTON_SOUND } from '../src/stilton-audio.js';

// Inspect native canvas commands rather than substituting another renderer.
function drawingFixture() {
  const calls = [], gradients = [], textDraws = [];
  const context = new Proxy({}, {
    get: (target, name) => target[name] ?? ((...args) => {
      calls.push([name, ...args]);
      for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${name} has finite coordinates.`);
      if (name === 'fillText') textDraws.push({ text: args[0], x: args[1], y: args[2], maxWidth: args[3],
        font: target.font, colour: target.fillStyle, alignment: target.textAlign, baseline: target.textBaseline });
      if (name === 'createLinearGradient' || name === 'createRadialGradient') {
        const gradient = { kind: name, args, stops: [], addColorStop(at, colour) { this.stops.push([at, colour]); } };
        gradients.push(gradient); return gradient;
      }
      if (name === 'measureText') return { width: String(args[0]).length * 6 };
    }),
    set(target, name, value) { target[name] = value; calls.push(['set', name, value]); return true; },
  });
  return { context, calls, gradients, textDraws };
}

{
  const { context, calls } = drawingFixture();
  const hamper = { x: 1260, y: 1553.3333333333, active: true, discovered: true, time: 1 };
  const before = structuredClone(hamper);
  drawStiltonHamper(context, hamper);
  assert.deepEqual(hamper, before, 'Drawing cannot discover the hamper or change challenge state.');
  assert.ok(calls.some(call => call[0] === 'translate' && call[1] === hamper.x && call[2] === hamper.y));
  const labels = calls.filter(call => call[0] === 'fillText').map(call => call[1]);
  assert.ok(labels.includes("GRANDPA'S HAMPER"));
  assert.ok(labels.some(label => label.includes('C') && label.includes('TRY AGAIN')), 'The local retry remains visible at the real hamper.');
}

for (const [width, height] of [[1000, 800], [360, 640]]) {
  const { context, calls } = drawingFixture();
  const flight = { ...createStiltonFlight(1), distance: 1100, y: 0.1, started: true };
  const options = { width, height, flight };
  const before = structuredClone(options);
  drawStiltonFlight(context, options);
  assert.deepEqual(options, before, 'Drawing leaves the flight and its checkpoint untouched.');
  const render = (changes, controller = false) => {
    const fixture = drawingFixture();
    drawStiltonFlight(fixture.context, { ...options, controller, flight: { ...flight, ...changes } });
    return fixture;
  };
  const hasText = (fixture, text) => fixture.textDraws.some(draw => draw.text === text);
  const usesPaint = (trace, colour) => trace.some(([op, style, value]) => op === 'set' && style === 'fillStyle' && value === colour);
  const labels = calls.filter(call => call[0] === 'fillText').map(call => call[1]);
  assert.ok(labels.includes('Down the gullet') && labels.includes('Sphincters 1 / 3') && labels.includes('Wall hits 0 / 3'));
  assert.ok(labels.includes('II'), 'The next muscle ring is marked at its physical opening.');
  assert.ok(calls.filter(call => call[0] === 'fillText').every(call => call[2] >= 0 && call[2] < width && call[3] > 0 && call[3] < height));
  const geometry = trace => trace.filter(([kind]) => ['lineTo', 'bezierCurveTo', 'ellipse', 'translate'].includes(kind));
  assert.deepEqual(geometry(render({}).calls), geometry(calls), 'A paused frame reproduces the same walls and wedge.');
  const wedgePosition = trace => trace.filter(([name]) => name === 'translate').at(-1).slice(1);
  const [chipX, chipY] = wedgePosition(calls);
  const moved = render({ distance: flight.distance + 25, y: -0.2 });
  const [newChipX, newChipY] = wedgePosition(moved.calls);
  assert.equal(newChipX, chipX);
  assert.ok(newChipY < chipY, 'Steering upward raises the visible wedge.');
  const ready = createStiltonFlight();
  assert.ok(hasText(render(ready), 'Press Space to swallow the wedge.'));
  assert.ok(hasText(render(ready, true), 'Press ✕ to swallow the wedge.'));
  assert.ok(hasText(render(createStiltonFlight(1)), 'Press Space to try again.'));
  const collision = render({ wallHits: 2, hitFlash: 0.3 });
  assert.ok(hasText(collision, 'Wall hits 2 / 3') && hasText(collision, 'Wall hit! Steer back into the opening.'));

  const atExit = { distance: STILTON_FLIGHT.length, y: stiltonTubeAt(STILTON_FLIGHT.length).centre, gatesPassed: 3 };
  const approaching = render({ ...atExit, distance: atExit.distance - 100 });
  assert.ok(approaching.gradients.some(gradient => gradient.stops.some(([, colour]) => colour === '#9152ce')), 'The purple pants are visible down the gullet before the wedge drops.');
  assert.ok(!usesPaint(approaching.calls, '#e7f3a08f'), 'There are no boiling bubbles before arrival.');
  const falling = render({ ...atExit, stomachTime: STILTON_FLIGHT.fallSeconds - 0.02 });
  assert.ok(hasText(falling, 'Broichan’s stomach') && usesPaint(falling.calls, '#ffdf87'));
  assert.ok(!usesPaint(falling.calls, '#e7f3a08f'), 'The wedge is still above quiet acid.');
  const boiling = render({ ...atExit, stomachTime: STILTON_FLIGHT.fallSeconds + 0.3 });
  assert.ok(hasText(boiling, 'That did it. The acid is boiling!'));
  assert.ok(usesPaint(boiling.calls, '#e7f3a08f') && usesPaint(boiling.calls, '#ecf6a0'),
    'The surface splashes and the acid bubbles after the simulated landing.');
  for (const [remaining, displayed] of [[10, '10'], [9.999, '10'], [2.25, '3'], [1.001, '2'], [0.001, '1'], [0, '0']]) {
    const countdown = drawingFixture();
    countdown.context.textBaseline = 'middle';
    const options = { width, height, phase: 'return', progress: 1, remaining,
      message: 'Panting and wagging…', controls: 'The first fart is automatic · F locked' };
    const before = structuredClone(options);
    drawStiltonMeter(countdown.context, options);
    assert.deepEqual(options, before, 'Drawing a paused countdown cannot advance its timer or chapter state.');
    const labels = countdown.textDraws.map(draw => draw.text);
    assert.ok(labels.includes('Farting in…') && labels.includes('SECONDS'), 'The large countdown names its automatic event and unit.');
    const digit = countdown.textDraws.find(draw => draw.text === displayed);
    assert.ok(digit, `The ${remaining}-second countdown shows ${displayed}, rounding up until its real expiry.`);
    assert.ok(Number(digit.font.match(/([\d.]+)px/)[1]) >= 36, 'Countdown digits are prominent, at least 36px.');
    assert.equal(digit.alignment, 'center');
    assert.ok(countdown.textDraws.every(draw => draw.baseline === 'alphabetic'),
      'The meter resets an inherited world-label baseline so its large digits and labels do not overlap.');
    assert.equal(digit.colour, remaining <= 5 ? '#ffd38c' : '#f2ffd9', 'The last five seconds have a distinct urgent colour.');
    assert.ok(digit.x > width / 2 && digit.x < width && digit.y > 0 && digit.y < height,
      'The prominent deadline stays in the top-right meter on desktop and portrait.');
    assert.ok(labels.includes('Panting and wagging…') && labels.includes(options.controls), 'The countdown retains the current objective and F gate.');
    const firstDraw = structuredClone(countdown.textDraws);
    countdown.textDraws.length = 0;
    drawStiltonMeter(countdown.context, options);
    assert.deepEqual(countdown.textDraws, firstDraw, 'Repeated drawing during a pause preserves the displayed countdown.');
  }
  calls.length = 0; drawStiltonMeter(context, { width, height, visible: false });
  assert.equal(calls.length, 0, 'An inactive stomach meter draws nothing.');
  for (const [remaining, digit] of [[3.1, null], [3, '3'], [2.01, '3'], [2, '2'], [1, '1'], [0, null]]) {
    const countdown = drawingFixture();
    drawStiltonFinalCountdown(countdown.context, { width, height, remaining });
    if (digit === null) assert.equal(countdown.calls.length, 0, 'Only the last 3–2–1 is centred.');
    else {
      const label = countdown.textDraws[0];
      assert.deepEqual([label.text, label.x, label.y, label.alignment, label.baseline],
        [digit, width / 2, height / 2, 'center', 'middle'], 'The timer draws a centred final digit on desktop and portrait.');
      assert.ok(Number(label.font.match(/([\d.]+)px/)[1]) >= 90, 'The final countdown remains prominent.');
    }
  }
}

{
  const puddle = drawingFixture();
  drawStiltonSpill(puddle.context, { x: 30, y: 40, progress: 0.5, retchProgress: 1 });
  assert.ok(puddle.calls.some(call => call[0] === 'translate' && call[1] === 30 && call[2] === 40),
    'The failed attempt displays a puddle on the actual floor position.');
  assert.ok(puddle.textDraws.some(draw => draw.text === 'HOLD C · LICK UP'));
  assert.ok(puddle.calls.some(call => call[0] === 'fillRect' && call[3] === 17), 'The lick-up progress is visible beside the puddle.');
}

{
  const states = [0, 0.65, 1.4, 2.9].map(age => {
    const fixture = drawingFixture();
    drawStiltonFog(fixture.context, { x: 317, y: 629, age, radius: 240, duration: 3.2 });
    const gradient = fixture.gradients.find(item => item.kind === 'createRadialGradient');
    const fogOrigin=fixture.calls.find(call => call[0] === 'translate');
    assert.equal(fogOrigin[1],317);assert.ok(fogOrigin[2]<=629);
    assert.ok(age===0 ? fogOrigin[2]===629 : fogOrigin[2]<629,
      'The cloud starts at the actual fart position and then drifts upward, independently of facing.');
    assert.ok(fixture.calls.some(call => call[0] === 'arc' && call[1] === 0 && call[2] === 0 && call[4] === 0 && call[5] === Math.PI * 2),
      'The smoke-bomb footprint is a complete circle.');
    assert.equal(fixture.calls.some(call => call[0] === 'stroke' || call[0] === 'strokeRect'), false,
      'The soft fog has no visible boundary ring or other stroked outline.');
    assert.equal(gradient.stops.at(-1)[1], 'rgba(73,146,53,0)',
      'The circular cloud fades to a transparent edge rather than a hard border.');
    assert.ok(fixture.gradients.length>16,'Many feathered volumes build the billowing smoke.');
    assert.ok(fixture.gradients.every(layer=>layer.stops.at(-1)[1].endsWith(',0)')),
      'Every billow fades to transparency, without a hard disc boundary.');
    assert.equal(fixture.calls.some(call=>call[0]==='set'&&call[1]==='fillStyle'&&typeof call[2]==='string'),false,
      'The cloud has no flat-filled circular puffs.');
    const centres=fixture.calls.filter(call=>call[0]==='translate').slice(1).map(call=>Math.hypot(call[1],call[2]));
    assert.ok(Math.max(...centres)-Math.min(...centres)>gradient.args[5]*.3,
      'Billows fill the cloud interior as well as its edges, rather than sitting on a ring.');
    const paused=drawingFixture();drawStiltonFog(paused.context,{x:317,y:629,age,radius:240,duration:3.2});
    assert.equal(JSON.stringify(paused.calls),JSON.stringify(fixture.calls),'Paused age freezes every curl and billow.');
    return { radius: gradient.args[5], alpha: Number(gradient.stops[0][1].match(/,([0-9.]+)\)/)[1]) };
  });
  assert.ok(states[0].radius < states[1].radius && states[1].radius < states[2].radius, 'Green fog visibly expands.');
  assert.equal(states[2].radius, 240); assert.equal(states[3].radius, 240);
  assert.ok(states[3].alpha < states[2].alpha, 'The expanded cloud fades away.');
  for (const age of [-1, 3.2, 5]) {
    const fixture = drawingFixture(); drawStiltonFog(fixture.context, { x: 317, y: 629, age, duration: 3.2 });
    assert.equal(fixture.calls.length, 0, 'Expired/not-yet-emitted clouds draw nothing.');
  }
}

{
  const options = { route: [{ x: 317, y: 629 }, { x: 400, y: 629 }, { x: 400, y: 740 }], time: 0.5 };
  const scentAt = settings => {
    const fixture = drawingFixture();
    drawStiltonScent(fixture.context, settings);
    return fixture;
  };
  const wisps = fixture => fixture.calls.flatMap(([operation, x, y], index, calls) => {
    if (operation !== 'translate') return [];
    const [, angle] = calls[index + 1], [, length, width] = calls[index + 2];
    return [{ x, y, angle, length, width }];
  });
  const channels = colour => colour.slice(5, -1).split(',').map(Number);
  const opacity = colour => channels(colour)[3];
  const before = structuredClone(options), scent = scentAt(options);
  assert.deepEqual(options, before, 'Scent rendering cannot change the checked route or its animation clock.');
  assert.equal(scent.calls.some(([call]) => ['stroke', 'strokeRect', 'moveTo', 'lineTo'].includes(call)), false,
    'The waft has no hard centreline, outline or arrow polygons, including at bends.');
  assert.ok(scent.gradients.every(gradient => gradient.kind === 'createRadialGradient'
    && opacity(gradient.stops.at(-1)[1]) === 0), 'Each blue wisp feathers to total transparency.');
  assert.equal(scent.calls.some(([call, property, value]) =>
    call === 'set' && property === 'fillStyle' && typeof value === 'string'), false,
  'There are no flat-coloured directional cues.');
  const opacities = scent.gradients.map(gradient => opacity(gradient.stops[0][1]));
  assert.ok(Math.max(...opacities) - Math.min(...opacities) > .035,
    'Wisps and lighter gaps vary the density along the route.');
  assert.equal(scent.calls[0][0], 'save'); assert.equal(scent.calls.at(-1)[0], 'restore');
  assert.equal(scent.calls.filter(call => call[0] === 'save').length, scent.calls.filter(call => call[0] === 'restore').length,
    'Scent drawing restores its own and every local wisp transform.');
  assert.ok(wisps(scent).some(wisp => wisp.length > 40 && wisp.width > 20)
    && wisps(scent).some(wisp => wisp.x < 380 && Math.abs(wisp.y - 629) > 7),
  'Broad anisotropic wisps waft to the sides of the route.');
  assert.equal(JSON.stringify(scentAt(options).calls), JSON.stringify(scent.calls),
    'The same passed time yields identical scent while paused.');
  assert.notDeepEqual(wisps(scentAt({ ...options, time: 1 })), wisps(scent),
    'Advancing the active time changes the wisps’ positions and shapes.');
  for (const route of [[], [{ x: 317, y: 629 }], [{ x: 317, y: 629 }, { x: 317, y: 629 }]]) {
    assert.deepEqual(scentAt({ route, time: 1 }).calls, [], 'An empty or zero-length route draws no scent.');
  }

  const route = [{ x: 0, y: 629 }, { x: 2000, y: 629 }];
  const wispColours = from => {
    const fixture = scentAt({ route, time: .5, from });
    return wisps(fixture).map((wisp, index) => {
      const [red, , blue, alpha] = channels(fixture.gradients[index].stops[0][1]);
      return { ...wisp, alpha, blueContrast: blue - red };
    });
  };
  const distant = wispColours({ x: 0, y: 629 });
  const farWisps = distant.filter(wisp => wisp.x > 300 && wisp.x < 700);
  assert.ok(Math.max(...farWisps.map(wisp => wisp.alpha)) > .18,
    'The trail is clearer even away from the hamper.');
  const nearSource = distant.find(wisp => wisp.x > 1880);
  assert.ok(nearSource.blueContrast > farWisps[0].blueContrast,
    'The blue deepens along the route toward the hamper.');
  const midApproach = wispColours({ x: 1400, y: 629 }).find(wisp => wisp.x === nearSource.x);
  const closeApproach = wispColours({ x: 1750, y: 629 }).find(wisp => wisp.x === nearSource.x);
  for (const channel of ['alpha', 'blueContrast']) {
    assert.ok(nearSource[channel] < midApproach[channel] && midApproach[channel] < closeApproach[channel],
      `The same wisp gains ${channel === 'alpha' ? 'opacity' : 'blue saturation'} as Broichan approaches.`);
  }
  const startingWisp = wisps(scentAt({ route, time: 0 })).find(wisp => wisp.x > 1500 && wisp.x < 1540);
  for (const fps of [30, 60, 120]) {
    for (const seconds of [1 / fps, .5, 1, 2]) {
      const full = wisps(scentAt({ route, time: seconds }));
      for (const speed of [0, 190, 355]) {
        const x = speed * seconds;
        const visible = wisps(scentAt({ route, time: seconds, from: { x, y: 629 } }));
        assert.ok(visible.every(wisp => wisp.x - Math.hypot(wisp.length * Math.cos(wisp.angle),
          wisp.width * Math.sin(wisp.angle)) >= x - 1e-7),
        'Even the feathered edges stop at Broichan as the trail shortens.');
        assert.deepEqual(visible.filter(wisp => wisp.x > x + 110), full.filter(wisp => wisp.x > x + 110),
          'Running does not move or rescale any wisp still well ahead.');
        assert.ok(visible.some(wisp => Math.abs(wisp.x - (startingWisp.x - seconds * STILTON_SCENT_STYLE.driftSpeed)) < 1e-7),
          'A wisp drifts along the route at the same speed across frame rates and player speeds.');
      }
    }
  }
  const suffix = [{ x: 400, y: 629 }, { x: 400, y: 1000 }];
  const fullRoute = [{ x: 0, y: 629 }, ...suffix], beforeRoute = structuredClone(fullRoute);
  const passedCorner = scentAt({ route: fullRoute, from: { x: 410, y: 800 }, time: 2 });
  assert.deepEqual(fullRoute, beforeRoute, 'Cropping the drawing never edits the cached navigation route.');
  assert.ok(wisps(passedCorner).every(wisp => wisp.y >= 800),
    'After a corner only the remaining leg toward the hamper stays visible.');
  for (const from of [{ x: 400, y: 1000 }, { x: 400, y: 1200 }]) {
    assert.deepEqual(scentAt({ route: fullRoute, from, time: 2 }).calls, [],
      'At or past the hamper the route leaves no scent behind him.');
  }
  const rounded = wisps => wisps.map(wisp => Object.values(wisp).map(value => Number(value.toFixed(7))));
  const full = wisps(scentAt({ route: fullRoute, time: 2 }));
  const cropped = wisps(scentAt({ route: suffix, time: 2 }));
  assert.deepEqual(rounded(full.filter(wisp => wisp.y > 745)), rounded(cropped.filter(wisp => wisp.y > 745)),
    'Passing a waypoint preserves the hamper-anchored phase of the remaining wisps.');
  const straight = scentAt({ route: [{ x: 0, y: 100 }, { x: 400, y: 100 }], time: 1 });
  const subdivided = scentAt({ route: Array.from({ length: 41 }, (_, index) => ({ x: index * 10, y: 100 })), time: 1 });
  assert.deepEqual(rounded(wisps(subdivided)), rounded(wisps(straight)),
    'Short navigation segments cannot restart the waft or produce saw teeth.');
  const corner = wisps(scentAt({ route: [{ x: 0, y: 100 }, { x: 120, y: 100 }, { x: 120, y: 220 }], time: 1 }));
  for (let index = 1; index < corner.length; index++) assert.ok(Math.hypot(corner[index].x - corner[index - 1].x,
    corner[index].y - corner[index - 1].y) < 48, 'Neighbouring wafts follow a continuous path around the right-angle turn.');
  assert.ok(corner.some(wisp => wisp.angle > .35 && wisp.angle < 1.2),
    'The smoke curls around the corner instead of snapping between segment headings.');
}

{
  const frames = [0, 0.2, 0.5, 1.1, 1.8].map(age => {
    const fixture = drawingFixture(), options = { x: 317, y: 629, age, duration: 3.2, radius: 240 };
    const before = structuredClone(options);
    drawStiltonKaboom(fixture.context, options);
    assert.deepEqual(options, before);
    assert.equal(fixture.textDraws.map(draw=>draw.text).join(''),'KABOOM!');
    assert.equal(fixture.calls.some(call=>['fill','lineTo','moveTo','closePath'].includes(call[0])),false,
      'The lettering has no opaque star, polygon or backing shape.');
    const fog=drawingFixture();drawStiltonFog(fog.context,options);
    const origin=fixture.calls.find(call=>call[0]==='translate');
    assert.deepEqual(origin,fog.calls.find(call=>call[0]==='translate'),'Text and fog share the same upward drift.');
    const radius=fog.gradients[0].args[5];
    const glyphs=fixture.calls.filter(call=>call[0]==='translate').slice(1);
    assert.equal(glyphs.length,7);
    for(const glyph of glyphs) {
      assert.ok(Math.hypot(glyph[1],glyph[2])>radius,'Letters stay outside the cloud perimeter.');
      assert.ok(glyph[2]<0,'Letters wrap around the upper edge, leaving the centre visible.');
    }
    assert.ok(glyphs[0][2]>glyphs[3][2]&&glyphs.at(-1)[2]>glyphs[3][2],'The text forms an arch.');
    assert.equal(fixture.calls[0][0], 'save'); assert.equal(fixture.calls.at(-1)[0], 'restore');
    const paused = drawingFixture(); drawStiltonKaboom(paused.context, options);
    assert.deepEqual(paused.calls, fixture.calls, 'Paused cloud age freezes the rising lettering too.');
    return {font:Number(fixture.textDraws[0].font.match(/([\d.]+)px/)[1]),
      top:origin[2]+glyphs[3][2],width:glyphs.at(-1)[1]-glyphs[0][1]};
  });
  assert.ok(frames[0].font<frames[1].font&&frames[1].font<frames[2].font&&frames[2].font===frames[3].font,
    'KABOOM grows rapidly to a readable comic size.');
  for(let i=1;i<frames.length;i++) {
    assert.ok(frames[i].top<frames[i-1].top,'The word travels upward with the cloud.');
    assert.ok(frames[i].width>=frames[i-1].width,'Letter spacing expands around the growing rim.');
  }
  for (const age of [-1, 2.2, 3.2]) {
    const fixture = drawingFixture(); drawStiltonKaboom(fixture.context, { x: 317, y: 629, age });
    assert.equal(fixture.calls.length, 0, 'The lettering expires before the lingering green fog.');
  }
}

const previousAudioContext = globalThis.AudioContext, contexts = [], nodes = [];
const fartBytes = readFileSync(new URL('../assets/audio/stilton-fart.wav', import.meta.url));
assert.equal(fartBytes.toString('ascii', 0, 4), 'RIFF'); assert.equal(fartBytes.toString('ascii', 8, 12), 'WAVE');
assert.equal(fartBytes.readUInt16LE(20), 1); assert.equal(fartBytes.readUInt16LE(22), 1);
assert.equal(fartBytes.readUInt32LE(24), 48000); assert.equal(fartBytes.readUInt16LE(34), 16);
assert.equal(fartBytes.readUInt32LE(40) / 2 / 48000, STILTON_SOUND.fartDuration);
assert.equal(fartBytes.readInt16LE(44), 0); assert.equal(fartBytes.readInt16LE(fartBytes.length - 2), 0);
let peak = 0, power = 0;
for (let offset = 44; offset < fartBytes.length; offset += 2) {
  const value = fartBytes.readInt16LE(offset); peak = Math.max(peak, Math.abs(value)); power += value * value;
}
assert.ok(peak > 30000 && peak < 32000, 'The actual recording has a prominent, unclipped normalized peak.');
assert.ok(Math.sqrt(power / ((fartBytes.length - 44) / 2)) > 4000, 'The bundled WAV contains an audible recording.');
const tootBytes = readFileSync(new URL('../assets/audio/broichan-toot.wav', import.meta.url));
assert.equal(tootBytes.readUInt16LE(22), 1); assert.equal(tootBytes.readUInt32LE(24), 48000);
assert.equal(tootBytes.readUInt32LE(40) / 2 / 48000, STILTON_SOUND.tootDuration);
assert.equal(tootBytes.readInt16LE(44), 0); assert.equal(tootBytes.readInt16LE(tootBytes.length - 2), 0);
assert.ok(STILTON_SOUND.tootDuration < STILTON_SOUND.fartDuration && STILTON_SOUND.tootVolume < STILTON_SOUND.fartVolume / 2);
let tootPeak = 0;
for (let offset=44;offset<tootBytes.length;offset+=2) tootPeak=Math.max(tootPeak,Math.abs(tootBytes.readInt16LE(offset)));
assert.ok(tootPeak > 20000 && tootPeak < peak * .8, 'The short recording has a quieter unclipped peak.');
const decodedRecording = { duration: STILTON_SOUND.fartDuration };
const pantBytes = readFileSync(new URL('../assets/audio/broichan-pant.wav', import.meta.url));
assert.equal(pantBytes.readUInt16LE(22), 1);
assert.equal(pantBytes.readUInt32LE(24), 48000);
assert.equal(pantBytes.readInt16LE(44), 0);
assert.equal(pantBytes.readInt16LE(pantBytes.length - 2), 0);
let pantPower = 0;
for (let offset = 44; offset < pantBytes.length; offset += 2) pantPower += pantBytes.readInt16LE(offset) ** 2;
const pantLevel = STILTON_SOUND.pantVolume * Math.sqrt(pantPower / ((pantBytes.length - 44) / 2));
const fartLevel = STILTON_SOUND.fartVolume * Math.sqrt(power / ((fartBytes.length - 44) / 2));
assert.ok(pantLevel > 0 && pantLevel < fartLevel / 4, 'The panting loop should sit well below the trump in the mix.');
const decodedPant = { duration: pantBytes.readUInt32LE(40) / 2 / 48000 };
const decodedToot = { duration: STILTON_SOUND.tootDuration };
const meowBytes = readFileSync(new URL('../assets/audio/cat-fart-meow.wav', import.meta.url));
assert.equal(meowBytes.readUInt16LE(22),1); assert.equal(meowBytes.readUInt32LE(24),48000);
assert.equal(meowBytes.readUInt32LE(40)/2/48000,STILTON_SOUND.meowDuration);
assert.equal(meowBytes.readInt16LE(44),0); assert.equal(meowBytes.readInt16LE(meowBytes.length-2),0);
const decodedMeow = { duration: STILTON_SOUND.meowDuration };
function voiceFixture(filename) {
  const bytes = readFileSync(new URL(`../assets/audio/${filename}`, import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt32LE(24), 48000);
  assert.equal(bytes.readInt16LE(44), 0);
  assert.equal(bytes.readInt16LE(bytes.length - 2), 0);
  return { filename, bytes, decoded: { duration: bytes.readUInt32LE(40) / 2 / 48000 } };
}
const girlTakes = Object.fromEntries(['elizabeth', 'julia', 'lucy'].map(id =>
  [id, [1, 2].map(take => voiceFixture(`${id}-chase-${take}.wav`))]));
const masterWarnings = ['master-warning-1.wav', 'master-warning-2.wav'].map(voiceFixture);
const masterPraise = voiceFixture('master-good-dog.wav');
const masterQuestion = voiceFixture('master-what-do-you-want.wav');
const recordingFixtures = [
  { filename: 'stilton-fart.wav', bytes: fartBytes, decoded: decodedRecording },
  { filename: 'broichan-pant.wav', bytes: pantBytes, decoded: decodedPant },
  { filename: 'broichan-toot.wav', bytes: tootBytes, decoded: decodedToot },
  { filename: 'cat-fart-meow.wav', bytes: meowBytes, decoded: decodedMeow },
  ...Object.values(girlTakes).flat(),
  ...masterWarnings,
  masterPraise,
  masterQuestion,
];
function bytesFor(url) {
  const file = new URL(url).pathname.split('/').at(-1);
  const recording = recordingFixtures.find(fixture => fixture.filename === file);
  assert.ok(recording, `Unexpected recording URL: ${url}`);
  return recording.bytes;
}
let fetches = 0, decodes = 0;
const recordingResponse = (bytes = fartBytes) => ({ ok: true,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const fetchAudio = async url => {
  fetches++;
  return recordingResponse(bytesFor(url));
};
class AudioParamFixture {
  value = 0; events = [];
  setValueAtTime(...args) { this.events.push(['set', ...args]); }
  exponentialRampToValueAtTime(...args) { this.events.push(['exponential', ...args]); }
  linearRampToValueAtTime(...args) { this.events.push(['linear', ...args]); }
}
class AudioNodeFixture {
  gain = new AudioParamFixture(); frequency = new AudioParamFixture(); Q = new AudioParamFixture();
  starts = []; stops = []; connections = [];
  constructor(kind) { this.kind = kind; nodes.push(this); }
  connect(other) { this.connections.push(other); return other; }
  disconnect() { this.disconnected = true; }
  start(...args) { this.starts.push(args); }
  stop(...args) { this.stops.push(args); }
}
class AudioContextFixture {
  currentTime = 10; sampleRate = 200; state = 'suspended'; destination = {};
  constructor() { contexts.push(this); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new AudioNodeFixture('gain'); }
  createOscillator() { return new AudioNodeFixture('oscillator'); }
  createBufferSource() { return new AudioNodeFixture('recording'); }
  createBiquadFilter() { return new AudioNodeFixture('filter'); }
  decodeAudioData(bytes) {
    const decodedBytes = Buffer.from(bytes);
    const recording = recordingFixtures.find(fixture => fixture.bytes.equals(decodedBytes));
    assert.ok(recording, 'Decode receives a bundled effect.');
    decodes++;
    return Promise.resolve(recording.decoded);
  }
}

try {
  globalThis.AudioContext = AudioContextFixture;
  let random = 0.25;
  const audio = createStiltonAudio({ fetchAudio, random: () => random });
  assert.equal(audio.gurk(), false);
  assert.equal(contexts.length, 0, 'Constructing the game must not create an audio context.');
  assert.equal(audio.fart(), false); assert.equal(audio.toot(), false); assert.equal(audio.meow(), false); assert.equal(audio.gurgle(), false);
  assert.equal(audio.setPanting(true), false);
  assert.equal(audio.gag(), false);
  assert.equal(audio.girlChase('julia'), false);
  assert.equal(audio.masterWarning(), false);
  assert.equal(audio.masterGoodDog(), false);
  assert.equal(audio.masterQuestion(), false);
  assert.equal(contexts.length, 0, 'Automatic sounds cannot queue before the first trusted gesture.');
  await audio.preloadMasterQuestion();
  assert.equal(fetches, 1, 'Starting the opening warms only Master’s question.');
  await Promise.all([audio.unlock(), audio.unlock()]);
  assert.equal(contexts.length, 1); assert.equal(fetches, recordingFixtures.length);
  assert.equal(decodes, recordingFixtures.length,
    'Concurrent trusted gestures share each fetched/decoded recording.');
  assert.equal(nodes.length, 0, 'Unlocking never replays missed effects.');
  assert.equal(audio.fart(), true); assert.equal(audio.activeCount, 1);
  const fartSources = nodes.filter(node => node.starts.length);
  assert.equal(fartSources.length, 1, 'A fart plays exactly one real recording.');
  assert.equal(fartSources[0].buffer, decodedRecording);
  assert.equal(fartSources[0].kind, 'recording');
  assert.equal(nodes.some(node => node.kind === 'oscillator'), false, 'No oscillator may substitute for the real fart.');
  assert.equal(fartSources[0].loop ?? false, false, 'The recording plays once, without artificial looping.');
  assert.ok(fartSources.every(node => node.starts[0][0] === 10 && node.stops[0][0] === 10 + STILTON_SOUND.fartDuration));
  const fartGain = nodes.find(node => node.kind === 'gain');
  assert.equal(fartGain.gain.value, STILTON_SOUND.fartVolume, 'The recording retains its natural envelope at the configured loud gain.');
  audio.stop(); assert.equal(audio.activeCount, 0);
  assert.ok(nodes.every(node => node.disconnected), 'Stopping releases every audio connection.');
  assert.ok(fartSources.every(node => node.stops.at(-1).length === 0), 'Pause stops sound immediately rather than leaving scheduled audio.');
  const pantStart = nodes.length;
  assert.equal(audio.setPanting(true), true);
  audio.setPanting(true);
  const pantNodes = nodes.slice(pantStart);
  const pantSources = pantNodes.filter(node => node.kind === 'recording');
  assert.equal(pantSources.length, 1, 'Each gameplay update keeps the same panting loop alive.');
  assert.equal(pantSources[0].buffer, decodedPant);
  assert.equal(pantSources[0].loop, true);
  const pantGain = pantNodes.find(node => node.kind === 'gain').gain;
  assert.equal(pantGain.value, STILTON_SOUND.pantVolume);
  audio.setMix({ effects: 0.5, pant: 0.2, fart: 0.8 });
  assert.equal(pantGain.value, 0.1, 'The running pant preview follows both mixer levels without restarting.');
  audio.setPanting(false);
  assert.equal(audio.activeCount, 0);
  assert.equal(pantSources[0].disconnected, true);
  const beforeMixedFart = nodes.length;
  assert.equal(audio.fart(), true);
  assert.equal(nodes.slice(beforeMixedFart).find(node => node.kind === 'gain').gain.value, 0.4);
  audio.stop();
  audio.setMix({ effects: 1, pant: STILTON_SOUND.pantVolume, fart: STILTON_SOUND.fartVolume });
  audio.setPanting(true);
  audio.setMuted(true);
  assert.equal(audio.activeCount, 0, 'Muting stops a running panting loop.');
  assert.equal(audio.setPanting(true), false);
  audio.setMuted(false);
  assert.equal(audio.gurgle(0.7), true); assert.equal(audio.activeCount, 1);
  const gurgleSources = nodes.filter(node => node.starts.length && !node.disconnected);
  assert.ok(gurgleSources.some(node => node.type === 'triangle'), 'Eating has its own gurgling voice.');
  for (const source of gurgleSources) source.onended();
  assert.equal(audio.activeCount, 0, 'Natural sound completion releases its nodes.');
  assert.equal(audio.gurk(), true);
  const gurkSources = nodes.filter(node => node.starts.length && !node.disconnected);
  assert.equal(gurkSources.length, 2);
  assert.ok(gurkSources.every(node => node.stops[0][0] === 10 + STILTON_SOUND.gurkDuration));
  assert.ok(STILTON_SOUND.gurkDuration < STILTON_SOUND.gurgleDuration);
  audio.stop();
  audio.setMuted(true);
  assert.equal(audio.gurk(), false);
  audio.setMuted(false);
  const beforeGag = nodes.length;
  assert.equal(audio.gag(), true);
  const gag = nodes.slice(beforeGag).find(node => node.kind === 'oscillator');
  assert.equal(gag.type, 'sawtooth', 'The warning has a distinct strained squeak.');
  assert.deepEqual(gag.stops, [[10 + STILTON_SOUND.gagDuration]]);
  audio.stop();
  assert.equal(audio.activeCount, 0, 'Pausing also stops the gag warning immediately.');
  const beforeToot=nodes.length;
  assert.equal(audio.toot(), true);
  const tootNodes=nodes.slice(beforeToot), tootSource=tootNodes.find(node=>node.kind==='recording');
  assert.equal(tootSource.buffer, decodedToot, 'A later toot uses its own real recording.');
  assert.equal(tootSource.stops[0][0], 10+STILTON_SOUND.tootDuration);
  assert.equal(tootNodes.find(node=>node.kind==='gain').gain.value, STILTON_SOUND.tootVolume);
  audio.stop(); assert.equal(audio.activeCount, 0);
  const beforeMeows=nodes.length;
  assert.equal(audio.meow(3),true);
  const meowNodes=nodes.slice(beforeMeows),meowSources=meowNodes.filter(node=>node.kind==='recording');
  assert.equal(meowSources.length,3,'Each affected cat gets one recorded voice.');
  assert.ok(meowSources.every(node=>node.buffer===decodedMeow));
  assert.deepEqual(meowSources.map(node=>node.starts[0][0]),[10,10.07,10.14]);
  const summedGain=meowNodes.filter(node=>node.kind==='gain').reduce((sum,node)=>sum+node.gain.value,0);
  assert.ok(Math.abs(summedGain-STILTON_SOUND.meowVolume)<1e-9,'Multiple meows share headroom instead of clipping.');
  audio.stop();assert.equal(audio.activeCount,0,'Pause also stops pending and playing meows.');
  for (const [id, takes] of Object.entries(girlTakes)) {
    const firstChase = nodes.length;
    random = 0.25;
    assert.equal(audio.girlChase(id), true);
    random = 0.75;
    assert.equal(audio.girlChase(id), true);
    const chaseVoices = nodes.slice(firstChase).filter(node => node.kind === 'recording');
    assert.deepEqual(chaseVoices.map(node => node.buffer), takes.map(take => take.decoded),
      `Each random draw selects exactly one of ${id}’s supplied recordings.`);
    assert.deepEqual(chaseVoices[0].stops.at(-1), [], 'A new chase replaces the same girl’s still-playing line.');
    assert.equal(audio.activeCount, 1);
    audio.setMuted(true);
    assert.deepEqual(chaseVoices[1].stops.at(-1), []);
    assert.equal(audio.girlChase(id), false);
    audio.setMuted(false);
  }
  const beforeMaster = nodes.length;
  random = 0.25;
  assert.equal(audio.masterWarning(), true);
  random = 0.75;
  assert.equal(audio.masterWarning(), true);
  assert.equal(audio.masterGoodDog(), true);
  assert.equal(audio.masterQuestion(), true);
  const masterVoices = nodes.slice(beforeMaster).filter(node => node.kind === 'recording');
  assert.deepEqual(masterVoices.map(node => node.buffer),
    [...masterWarnings.map(take => take.decoded), masterPraise.decoded, masterQuestion.decoded],
    'Master chooses one warning, and uses distinct recordings for the praise and opening question.');
  assert.ok(masterVoices.slice(0, 3).every(node => node.disconnected),
    'Master’s own lines replace each other instead of overlapping.');
  assert.equal(audio.activeCount, 1);
  audio.stop();
  assert.equal(audio.fart(), true); audio.setMuted(true);
  assert.equal(audio.activeCount, 0); assert.equal(audio.muted, true);
  assert.equal(audio.fart(), false); assert.equal(audio.toot(), false); assert.equal(audio.meow(), false); assert.equal(audio.gurgle(), false);
  assert.equal(audio.gag(), false);
  audio.setMuted(false); contexts[0].state = 'suspended';
  const previousNodeCount = nodes.length;
  assert.equal(audio.fart(), false); assert.equal(audio.toot(), false); assert.equal(audio.meow(), false); assert.equal(audio.gurgle(), false);
  await audio.unlock(); assert.equal(nodes.length, previousNodeCount, 'Resuming a browser context cannot replay an earlier automatic sound.');
  assert.equal(fetches, recordingFixtures.length, 'Pause and resume reuse all warmed recordings.');
  assert.equal(audio.fart(), true); await audio.dispose();
  assert.equal(audio.activeCount, 0); assert.equal(contexts[0].state, 'closed');
  let attempts = 0;
  const retry = createStiltonAudio({ fetchAudio: async url => {
    if (++attempts === 1) throw new Error('temporary network failure'); return fetchAudio(url);
  } });
  await retry.unlock();
  const beforeMissing = nodes.length;
  assert.equal(retry.fart(), false, 'A missing sample cannot substitute a synthesized fart or block play.');
  assert.equal(nodes.length, beforeMissing, 'A failed sample load does not schedule any audio.');
  await retry.unlock(); assert.equal(retry.fart(), true, 'Later input can retry loading the real recording.');
  await retry.dispose();
  const finishFetch=[];
  const late = createStiltonAudio({ fetchAudio: url => new Promise(resolve => { finishFetch.push({url,resolve}); }) });
  const loading = late.unlock(); await Promise.resolve(); await late.dispose();
  const beforeLate = nodes.length;
  for(const {url,resolve} of finishFetch) resolve(recordingResponse(bytesFor(url)));
  assert.equal(await loading, false, 'Disposal invalidates a pending decode/unlock.');
  assert.equal(late.fart(), false); assert.equal(nodes.length, beforeLate, 'Late loading cannot resurrect a disposed sound.');
} finally {
  globalThis.AudioContext = previousAudioContext;
}

// Exercise the production callbacks used by panels, Controls, editing, blur
// and Restart. The harness replaces browser scheduling, not game pause logic.
{
  const fixture = drawingFixture();
  const game = await gameHarness('?stage=rug', { drawing: fixture.context });
  game.run(`globalThis.stiltonStops=0;globalThis.stiltonFarts=0;
    stiltonAudio.stop=()=>{stiltonStops++};stiltonAudio.fart=()=>{stiltonFarts++;return true};`);
  for (const callback of ['pauseForStory()', 'setControlsOpen(true)', 'setFurnitureEditing(true)', 'resetGame()']) {
    const before = game.run('stiltonStops'); game.run(callback);
    assert.ok(game.run('stiltonStops') > before, `${callback} stops chapter effects.`);
  }
  game.run('setFurnitureEditing(false)');
  const beforeBlur = game.run('stiltonStops'); game.listeners.get('blur')();
  assert.ok(game.run('stiltonStops') > beforeBlur, 'Losing focus stops chapter effects.');
  const beforeHidden = game.run('stiltonStops');
  game.setDocumentHidden(true);
  assert.ok(game.run('stiltonStops') > beforeHidden, 'The real hidden-tab handler stops chapter effects.');
  game.setDocumentHidden(false);
  game.run('setFurnitureEditing(false);setControlsOpen(false);skipStory();recordFartEffect({x:317,y:629})');
  assert.equal(game.run('stiltonFarts'), 1, 'An emitted fart starts exactly one sound.');
  assert.deepEqual(game.json('state.legoChapter.fog.at(-1)'), { x: 317, y: 629, age: 0, duration: 3.2, radius: 240 },
    'The effect records its actual emission position, separately from later player movement.');
  game.run("Object.assign(state.legoChapter,{phase:'hamper',hamperChoice:{selected:0,sniffed:[],note:''}});draw()");
  assert.ok(fixture.textDraws.some(({ text }) => text === 'Grandpa’s Christmas hamper'),
    'The actual scene draws the open hamper during food selection.');
  assert.ok(fixture.textDraws.some(({ text }) => text === "GRANDPA'S HAMPER"));
  fixture.textDraws.length = 0;
  game.run(`Object.assign(state.legoChapter,{phase:'eat',progress:0,
    flight:{distance:960,y:0.1,velocity:0,wallHits:1,hitFlash:0.2,started:true,gatesPassed:1,stomachTime:null}});draw()`);
  const sceneLabels = fixture.textDraws.map(draw => draw.text);
  assert.ok(!sceneLabels.includes("GRANDPA'S HAMPER"), 'The full-screen cutaway skips the house drawing pass.');
  assert.ok(sceneLabels.includes('Sphincters 1 / 3') && sceneLabels.includes('Wall hits 1 / 3'),
    'The actual scene draws the active oesophagus flight and wall-hit count.');
  fixture.textDraws.length = 0;
  game.run("state.legoChapter.phase='return';state.legoChapter.progress=1;state.legoChapter.returnRemaining=10;draw()");
  assert.ok(fixture.textDraws.some(draw => draw.text === 'Farting in…'), 'The actual return scene names the automatic countdown.');
  assert.ok(fixture.textDraws.map(draw => draw.text).join('').includes('KABOOM!'), 'The actual mega-fart scene renders its comic burst.');
  assert.ok(fixture.gradients.some(gradient => gradient.kind === 'createRadialGradient'), 'The actual scene draws emitted smoke.');
  assert.ok(fixture.textDraws.some(draw => draw.text === '10' && Number(draw.font.match(/([\d.]+)px/)[1]) >= 36),
    'The actual scene displays the ten-second deadline prominently.');
  fixture.textDraws.length = 0;
  game.run('state.legoChapter.returnRemaining=2.2;draw()');
  const centre = game.json('({x:canvasMetrics().width/2,y:canvasMetrics().height/2})');
  assert.ok(fixture.textDraws.some(draw => draw.text === '3' && draw.x === centre.x && draw.y === centre.y),
    'The actual scene draws the final timer at the viewport centre.');
  fixture.textDraws.length = 0;
  game.run("state.legoChapter.phase='cleanup';state.legoChapter.spill={x:320,y:620,retchRemaining:.3,lickRemaining:2};draw()");
  assert.ok(fixture.textDraws.some(draw => draw.text === 'STILTON PUDDLE' && draw.x === 320),
    'The actual scene shows retching and the puddle at its gameplay position.');
  fixture.calls.length=0;
  game.run(`state.legoChapter.phase='complete';state.legoChapter.fog=[];state.legoChapter.spill=null;state.girls.gasClouds=[];
    state.girls.fartUnlocked=true;state.girls.legoStage='out';state.status='playing';clearMovementKeys();
    Object.assign(state.player,activeLevel.qaSpawns.library,{action:null,velocity:{x:0,y:0}});
    globalThis.stiltonToots=0;stiltonAudio.toot=()=>{stiltonToots++;return true};
    performCharacterAction('fart');updatePlayer(.33);state.girls.gasClouds.at(-1).age=.3;draw()`);
  assert.equal(game.run('stiltonToots'), 1); assert.equal(game.run('stiltonFarts'), 1,
    'Later F uses the quieter toot, while the mega-fart sound remains separate.');
  assert.equal(game.run('state.legoChapter.fog.length'), 0, 'Later F cannot create another circular mega cloud.');
  assert.equal(fixture.calls.filter(call=>call[0]==='fillText').map(call=>call[1]).join('').includes('KABOOM!'),false,
    'A later small toot cannot trigger the mega-fart comic burst.');
  assert.ok(fixture.calls.some(call=>call[0]==='createRadialGradient')
    && fixture.calls.some(call=>call[0]==='clip'),
    'The smaller directed plume uses feathered gas volumes within its checked footprint.');
  game.run('setSoundMuted(true)'); assert.equal(game.run('stiltonAudio.muted'), true);
  game.run('resetGame()'); assert.equal(game.run('stiltonAudio.muted'), true, 'Restart retains the master mute preference.');
  assert.equal(game.run('state.legoChapter.fog.length'), 0, 'Restart discards transient smoke.');
}
const gameSource = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
assert.match(gameSource, /onPause:\s*pauseForStory/, 'Story editor and preview pauses use the tested sound-stop callback.');
console.log('Stilton presentation PASS: open hamper, continuous gullet, marked sphincters, cheese steering, pre-impact stomach contents, splash and boil; prominent automatic countdown, hamper retry cue, scent and fart effects; real CC0 WAVs, synthesized gurgle and squeak, pause/mute/disposal and gameplay sound hooks.');
