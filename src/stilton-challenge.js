export const STILTON_FOODS = Object.freeze([
  Object.freeze({ id: 'shortbread', label: 'Paper packet', name: 'Shortbread', scent: 'Buttery and sweet. Far too pleasant.' }),
  Object.freeze({ id: 'chutney', label: 'Glass jar', name: 'Onion chutney', scent: 'Sharp and vinegary. A bit fierce, but it won’t do.' }),
  Object.freeze({ id: 'clementine', label: 'Round fruit', name: 'Clementine', scent: 'Bright and orangey. No use at all.' }),
  Object.freeze({ id: 'stilton', label: 'Wrapped wedge', name: 'Stinky Stilton', scent: 'Grandpa’s hand-ladled Stilton. It smells absolutely dreadful.' }),
]);

export const STILTON_FLIGHT = Object.freeze({
  length: 2520, speed: 220, gates: Object.freeze([600, 1350, 2100]), gateRadius: 84,
  fallSeconds: 1.15, boilSeconds: 2.45,
  chipRadius: 0.072, steerSpeed: 1.8, steeringResponse: 13,
  hitLimit: 3, hitCooldown: 0.48,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const FOOD_KEYS = Object.freeze({ w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] });

export function browseStiltonHamper(choice, key) {
  const direction = FOOD_KEYS[key];
  if (direction) {
    const column = clamp(choice.selected % 2 + direction[0], 0, 1);
    const row = clamp(Math.floor(choice.selected / 2) + direction[1], 0, 1);
    if (choice.selected !== row * 2 + column) choice.sniffAt = null;
    choice.selected = row * 2 + column;
    choice.note = choice.sniffed.includes(choice.selected) ? STILTON_FOODS[choice.selected].scent : '';
  } else if (key === 'c') {
    if (!choice.sniffed.includes(choice.selected)) choice.sniffed.push(choice.selected);
    choice.note = STILTON_FOODS[choice.selected].scent;
  } else if (key === 'e') {
    if (!choice.sniffed.includes(choice.selected)) choice.note = 'Sniff it with C first.';
    else if (STILTON_FOODS[choice.selected].id === 'stilton') {
      if (choice.sniffed.length === STILTON_FOODS.length) return true;
      choice.note = 'That smells promising. Give the others a sniff first.';
    }
    else choice.note = 'Broichan needs something much smellier.';
  }
  return false;
}

export function createStiltonFlight(gatesPassed = 0) {
  const { gates, gateRadius } = STILTON_FLIGHT;
  const distance = gatesPassed ? gates[gatesPassed - 1] + gateRadius : 0;
  return { distance, y: stiltonTubeAt(distance).centre, velocity: 0, wallHits: 0,
    hitFlash: 0, started: false, gatesPassed, stomachTime: null };
}

export function stiltonTubeAt(distance) {
  const { length, gates, gateRadius } = STILTON_FLIGHT;
  const d = clamp(distance, 0, length);
  const bend = Math.sin(Math.PI * d / length) ** 0.65;
  const exitRamp = clamp((d - (length - 300)) / 300, 0, 1);
  const exitBlend = exitRamp * exitRamp * (3 - 2 * exitRamp);
  const centre = (1 - exitBlend) * bend * (0.59 * Math.sin((d - 215) * 0.0042) + 0.09 * Math.sin(d * 0.008))
    - 0.42 * exitBlend;
  let halfWidth = 0.68 - 0.18 * exitBlend;
  // Each muscle tapers smoothly into the passage. Art and contact use these same boundaries.
  for (let i = 0; i < gates.length; i++) {
    const offset = Math.abs(d - gates[i]) / gateRadius;
    if (offset < 1) {
      halfWidth -= (0.34 + i * 0.02) * (1 + Math.cos(Math.PI * offset)) / 2;
      break;
    }
  }
  return { centre, halfWidth };
}

export function advanceStiltonFlight(flight, dt, steer, onWallHit) {
  if (!flight.started) return null;
  const config = STILTON_FLIGHT;
  const speed = config.speed;
  const targetVelocity = clamp(steer, -1, 1) * config.steerSpeed;
  let remaining = dt;
  while (remaining > 1e-8 && config.length - flight.distance > 1e-8) {
    const step = Math.min(remaining, 1 / 120, (config.length - flight.distance) / speed);
    flight.distance += speed * step;
    const blend = Math.exp(-config.steeringResponse * step);
    const velocityOffset = flight.velocity - targetVelocity;
    flight.y += targetVelocity * step + velocityOffset * (1 - blend) / config.steeringResponse;
    flight.velocity = targetVelocity + velocityOffset * blend;
    flight.hitFlash = Math.max(0, flight.hitFlash - step);
    const { centre, halfWidth } = stiltonTubeAt(flight.distance);
    const clearance = halfWidth - config.chipRadius;
    const offset = flight.y - centre;
    if (Math.abs(offset) > clearance) {
      const side = Math.sign(offset);
      flight.y = centre + side * clearance;
      flight.velocity = -side * 0.25;
      if (flight.hitFlash <= 1e-8) {
        flight.wallHits += 1;
        flight.hitFlash = config.hitCooldown;
        onWallHit(flight.wallHits);
        if (flight.wallHits >= config.hitLimit) return 'barf';
      }
    }
    const nextGate = config.gates[flight.gatesPassed];
    if (nextGate !== undefined && flight.distance >= nextGate + config.gateRadius) {
      flight.gatesPassed++;
      flight.wallHits = 0;
      flight.hitFlash = 0;
    }
    remaining -= step;
  }
  if (config.length - flight.distance > 1e-8) return null;
  flight.distance = config.length;
  flight.stomachTime = (flight.stomachTime ?? 0) + remaining;
  return flight.stomachTime >= config.fallSeconds + config.boilSeconds - 1e-8 ? 'settled' : null;
}
