export const STILTON_FOODS = Object.freeze([
  Object.freeze({ id: 'shortbread', label: 'Paper packet', name: 'Shortbread', scent: 'Buttery and sweet. Far too pleasant.' }),
  Object.freeze({ id: 'chutney', label: 'Glass jar', name: 'Onion chutney', scent: 'Sharp and vinegary. A bit fierce, but it won’t do.' }),
  Object.freeze({ id: 'clementine', label: 'Round fruit', name: 'Clementine', scent: 'Bright and orangey. No use at all.' }),
  Object.freeze({ id: 'stilton', label: 'Wrapped wedge', name: 'Stinky Stilton', scent: 'Grandpa’s hand-ladled Stilton. It smells absolutely dreadful.' }),
]);

export const STILTON_FLIGHT = Object.freeze({
  lumps: 3, length: 1050, speeds: Object.freeze([250, 275, 300]),
  chipRadius: 0.072, steerSpeed: 1.8, steeringResponse: 13,
  hitLimit: 3, hitCooldown: 0.48,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const TAU = Math.PI * 2;
const FOOD_KEYS = Object.freeze({ w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] });

export function browseStiltonHamper(choice, key) {
  const direction = FOOD_KEYS[key];
  if (direction) {
    const column = clamp(choice.selected % 2 + direction[0], 0, 1);
    const row = clamp(Math.floor(choice.selected / 2) + direction[1], 0, 1);
    choice.selected = row * 2 + column;
    choice.note = choice.sniffed.includes(choice.selected) ? STILTON_FOODS[choice.selected].scent : '';
  } else if (key === 'c') {
    if (!choice.sniffed.includes(choice.selected)) choice.sniffed.push(choice.selected);
    choice.note = STILTON_FOODS[choice.selected].scent;
  } else if (key === 'e') {
    if (!choice.sniffed.includes(choice.selected)) choice.note = 'Sniff it with C first.';
    else if (STILTON_FOODS[choice.selected].id === 'stilton') return true;
    else choice.note = 'Broichan needs something much smellier.';
  }
  return false;
}

export function createStiltonFlight(lump = 0, wallHits = 0) {
  return { lump, distance: 0, y: 0, velocity: 0, wallHits, hitFlash: 0, started: false };
}

export function stiltonTubeAt(lump, distance) {
  const t = clamp(distance / STILTON_FLIGHT.length, 0, 1);
  const bend = Math.sin(Math.PI * t) ** 0.8;
  const centre = bend * (0.58 * Math.sin(TAU * (1 + lump * 0.13) * t + 0.42 + lump * 0.57)
    + 0.14 * Math.sin(2 * TAU * t - lump * 0.8));
  const halfWidth = 0.45 - lump * 0.04 - 0.075 * bend * Math.sin(TAU * t + lump) ** 2;
  return { centre, halfWidth };
}

export function advanceStiltonFlight(flight, dt, steer, onWallHit) {
  if (!flight.started) return null;
  const config = STILTON_FLIGHT;
  const speed = config.speeds[flight.lump];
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
    const { centre, halfWidth } = stiltonTubeAt(flight.lump, flight.distance);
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
    remaining -= step;
  }
  return config.length - flight.distance <= 1e-8 ? 'gulp' : null;
}
