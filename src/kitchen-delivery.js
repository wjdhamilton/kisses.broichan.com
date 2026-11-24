import { furnitureLocalPoint } from './furniture-placements.js?v=116-jump-flags';

export const MASTER_DINNER_LINE = "I've made us a big pot of cottage cheese and saurkraut to go with dinner!";
export const MISTRESS_YUK = 'yuk';
export const MISTRESS_POTS_LINE = 'Oh, Broichan, you never pick up your pots!';
export const KITCHEN_DELIVERY = Object.freeze({
  speed: 215, liftSeconds: 0.45, announceSeconds: 3.8, lowerSeconds: 0.55,
  yukSeconds: 1.6, maxExitWait: 4, potsLineSeconds: 3.4,
});

const within = (point, rect) => point.x >= rect.x && point.x <= rect.x + rect.width
  && point.y >= rect.y && point.y <= rect.y + rect.height;
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function createKitchenDelivery(table, mistress, kitchen, diningDoor) {
  const counter = mistress.potCounter, facing = mistress.facing;
  return {
    phase: 'fetch', elapsed: 0, announced: false, tipped: false, speechLeft: 0,
    source: furnitureLocalPoint(table, { u: 0.93, v: 0.04 }),
    pickup: furnitureLocalPoint(table, { u: 1, v: 0, offsetX: 15, offsetY: -24 }),
    counter, worktop: { x: counter.x - 36 * facing.x - 14 * facing.y,
      y: counter.y - 36 * facing.y + 14 * facing.x },
    entry: { x: diningDoor.x + diningDoor.width - 10, y: diningDoor.y + diningDoor.height / 2 },
    exit: { x: diningDoor.x + 8, y: diningDoor.y + diningDoor.height / 2 },
    tableId: table.id, counterId: mistress.fixtureId, kitchen,
    stand: null, approachIndex: 0, blockedSeconds: 0,
  };
}

function face(actor, target) {
  const dx = target.x - actor.x, dy = target.y - actor.y, length = Math.hypot(dx, dy);
  if (length) actor.facing = { x: dx / length, y: dy / length };
}

// The table and hob are solid. Find a free standing position within arm's
// reach of the pot on the applied piece, including when someone is in the way.
function serviceStand(delivery, preferred, pot, canServe) {
  if (delivery.stand && canServe(delivery.stand)) return delivery.stand;
  const angle = Math.atan2(preferred.y - pot.y, preferred.x - pot.x);
  for (let i = 0; i < 16; i++) {
    const n = (delivery.approachIndex + i) % 16;
    const offset = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * Math.PI / 8;
    const point = n === 0 ? preferred : { x: pot.x + 44 * Math.cos(angle + offset),
      y: pot.y + 44 * Math.sin(angle + offset) };
    if (canServe(point)) {
      delivery.approachIndex = n;
      delivery.stand = point;
      return point;
    }
  }
  return null;
}

export function dinnerPotPosition(delivery, master) {
  if (delivery.phase === 'fetch') return delivery.source;
  if (delivery.phase === 'leave' || delivery.phase === 'done') return delivery.counter;
  const hand = { x: master.x + 19 * master.facing.x, y: master.y + 19 * master.facing.y };
  if (delivery.phase === 'lift') return mix(delivery.source, hand,
    Math.min(1, delivery.elapsed / KITCHEN_DELIVERY.liftSeconds));
  if (delivery.phase === 'lower') return mix(hand, delivery.counter,
    Math.min(1, delivery.elapsed / KITCHEN_DELIVERY.lowerSeconds));
  return hand;
}

export function advanceKitchenDelivery(delivery, master, dt, { walk, canStand, onEvent }) {
  const phase = delivery.phase;
  delivery.elapsed += dt;
  delivery.speechLeft = Math.max(0, delivery.speechLeft - dt);
  function enter(next) {
    delivery.phase = next; delivery.elapsed = 0;
    delivery.stand = null; delivery.approachIndex = 0; delivery.blockedSeconds = 0;
  }
  if (phase === 'fetch' || phase === 'carry') {
    const fetching = phase === 'fetch';
    const pot = fetching ? delivery.source : delivery.counter;
    // Reach the real threshold first. A blockage farther round the island
    // should not leave Master standing back at the dining table.
    const entering = !fetching && !delivery.announced && !within(master, delivery.kitchen);
    const target = entering && canStand(delivery.entry) ? delivery.entry
      : serviceStand(delivery, fetching ? delivery.pickup : delivery.worktop, pot,
        point => canStand(point, pot, fetching ? delivery.tableId : delivery.counterId));
    const wasSearching = master.routePending;
    const reached = target && walk(target);
    delivery.blockedSeconds = master.moving || reached ? 0 : delivery.blockedSeconds + dt;
    if (!fetching && !delivery.announced && within(master, delivery.kitchen)) {
      delivery.announced = true; delivery.speechLeft = KITCHEN_DELIVERY.announceSeconds;
      onEvent('announce');
    }
    if (reached && !entering) {
      face(master, pot);
      if (fetching) { enter('lift'); onEvent('lift'); }
      else if (delivery.announced && !delivery.speechLeft) enter('lower');
    } else if (!entering && wasSearching && master.waitingForPath && !master.routePending && master.replanRemaining > 0) {
      delivery.stand = null; delivery.approachIndex = (delivery.approachIndex + 1) % 16;
    }
  } else if (phase === 'lift' && delivery.elapsed >= KITCHEN_DELIVERY.liftSeconds) {
    enter('carry');
  } else if (phase === 'lower' && delivery.elapsed >= KITCHEN_DELIVERY.lowerSeconds) {
    enter('leave'); onEvent('placed');
  } else if (phase === 'leave') {
    walk(delivery.exit);
    const outside = !within(master, delivery.kitchen);
    const waitOver = delivery.elapsed >= KITCHEN_DELIVERY.maxExitWait;
    if (delivery.elapsed >= KITCHEN_DELIVERY.yukSeconds && (outside || waitOver)) {
      // The pot is already in Mistress's reach, even if someone is blocking
      // Master's walk out. He can finish leaving while Broichan cleans up.
      if (!delivery.tipped) { delivery.tipped = true; onEvent('tip'); }
      if (outside) enter('done');
    }
  }
}
