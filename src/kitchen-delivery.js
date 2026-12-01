import { furnitureLocalPoint } from './furniture-placements.js?v=116-jump-flags';
import { JAMES_BODY, jamesGripPosition } from './james-pose.js?v=1';

export const MASTER_DINNER_LINE = "I've made us a big pot of cottage cheese and saurkraut to go with dinner!";
export const MISTRESS_YUK = 'Yuk!';
export const MASTER_SPILL_LINE = 'Oh no!!';
export const MISTRESS_SPILL_LINE = 'Oh, come on!! Broichan tuts!';
export const MISTRESS_POTS_LINE = 'Oh, Broichan, you never pick up your pots!';
export const KITCHEN_DELIVERY = Object.freeze({
  speed: 215, blockedRetrySeconds: 1.5, liftSeconds: 0.45, announceAfter: 0.6, announceSeconds: 3.8,
  replyPanSeconds: 0.45, yukSeconds: 2.2, tripDistance: 50, dropSeconds: 0.23,
  tripSeconds: 0.65, spillCrySeconds: 0.85, spillReplySeconds: 2.5, potsLineSeconds: 3.4,
});

const within = (point, rect) => point.x >= rect.x && point.x <= rect.x + rect.width
  && point.y >= rect.y && point.y <= rect.y + rect.height;
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function createKitchenDelivery(table, mistress, kitchen, diningDoor) {
  const counter = mistress.potCounter, facing = mistress.facing;
  return {
    phase: 'fetch', elapsed: 0, kitchenSeconds: 0,
    source: furnitureLocalPoint(table, { u: 0.93, v: 0.04 }),
    pickup: furnitureLocalPoint(table, { u: 1, v: 0, offsetX: 15, offsetY: -24 }),
    counter, worktop: { x: counter.x - 36 * facing.x - 14 * facing.y,
      y: counter.y - 36 * facing.y + 14 * facing.x },
    entry: { x: diningDoor.x + diningDoor.width - 10, y: diningDoor.y + diningDoor.height / 2 },
    exit: { x: diningDoor.x + 8, y: diningDoor.y + diningDoor.height / 2 },
    tableId: table.id, counterId: mistress.fixtureId, kitchen,
    stand: null, approachIndex: 0, blockedSeconds: 0, approachPath: [], passActors: false, skipEntry: false,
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

export function kitchenTripAmount(delivery) {
  return delivery?.phase === 'trip' ? Math.sin(Math.PI * Math.min(1, delivery.elapsed / KITCHEN_DELIVERY.tripSeconds)) : 0;
}

export function dinnerPotPosition(delivery, master) {
  if (delivery.phase === 'fetch') return delivery.source;
  const hand = jamesGripPosition(master, kitchenTripAmount(delivery), JAMES_BODY.potReach);
  if (delivery.phase === 'lift') return mix(delivery.source, hand,
    Math.min(1, delivery.elapsed / KITCHEN_DELIVERY.liftSeconds));
  return hand;
}

export function advanceKitchenDelivery(delivery, master, dt, { walk, canStand, onEvent }) {
  const { phase, elapsed } = delivery;
  delivery.elapsed += dt;
  function setPhase(next) {
    delivery.phase = next; delivery.elapsed = 0;
  }
  function enter(next) {
    setPhase(next);
    delivery.stand = null; delivery.approachIndex = 0; delivery.blockedSeconds = 0;
    delivery.passActors = false; delivery.skipEntry = false;
  }
  if (phase === 'fetch' || phase === 'carry' || phase === 'approach') {
    const fetching = phase === 'fetch';
    const pot = fetching ? delivery.source : delivery.counter;
    // Reach the real threshold first. A blockage farther round the island
    // should not leave Master standing back at the dining table.
    const entering = !fetching && !within(master, delivery.kitchen);
    const useEntry = entering && !delivery.skipEntry && canStand(delivery.entry);
    const target = useEntry ? delivery.entry
      : serviceStand(delivery, fetching ? delivery.pickup : delivery.worktop, pot,
        point => canStand(point, pot, fetching ? delivery.tableId : delivery.counterId));
    if (!fetching) {
      // Remember the aisle he actually used so he can turn back in stride.
      // The walk controller checks each return step against the live house.
      if (!within(master, delivery.kitchen)) delivery.approachPath.length = 0;
      const last = delivery.approachPath.at(-1);
      if (!last || Math.hypot(master.x - last.x, master.y - last.y) >= 12) {
        delivery.approachPath.push({ x: master.x, y: master.y });
      }
    }
    const wasSearching = master.routePending;
    const reached = target && walk(target);
    delivery.blockedSeconds = master.moving || reached ? 0 : delivery.blockedSeconds + dt;
    if (phase === 'carry' && within(master, delivery.kitchen)) {
      delivery.kitchenSeconds += dt;
      if (delivery.kitchenSeconds >= KITCHEN_DELIVERY.announceAfter) {
        setPhase('announce');
        onEvent('announce');
        return;
      }
    }
    if (phase === 'approach' && delivery.stand
      && Math.hypot(master.x - delivery.stand.x, master.y - delivery.stand.y) <= KITCHEN_DELIVERY.tripDistance) {
      enter('trip');
      return;
    }
    if (reached && phase === 'fetch') {
      face(master, pot);
      enter('lift'); onEvent('lift');
    } else if (wasSearching && master.waitingForPath && !master.routePending && master.replanRemaining > 0) {
      if (useEntry) delivery.skipEntry = true;
      else { delivery.stand = null; delivery.approachIndex = (delivery.approachIndex + 1) % 16; }
    }
  } else if (phase === 'lift' && delivery.elapsed >= KITCHEN_DELIVERY.liftSeconds) {
    enter('carry');
  } else if (phase === 'announce' && delivery.elapsed >= KITCHEN_DELIVERY.announceSeconds - 1e-8) {
    setPhase('reply');
    onEvent('reply-pan');
  } else if (phase === 'reply') {
    const pan = KITCHEN_DELIVERY.replyPanSeconds;
    if (elapsed < pan && delivery.elapsed >= pan) onEvent('reply');
    if (delivery.elapsed >= pan + KITCHEN_DELIVERY.yukSeconds) {
      setPhase('approach');
      onEvent('resume');
    }
  } else if (phase === 'trip') {
    if (elapsed < KITCHEN_DELIVERY.dropSeconds && delivery.elapsed >= KITCHEN_DELIVERY.dropSeconds) {
      onEvent('spill');
    }
    if (delivery.elapsed >= KITCHEN_DELIVERY.tripSeconds) {
      enter('leave');
      walk(delivery.exit, delivery.approachPath.reverse());
    }
  } else if (phase === 'leave') {
    walk(delivery.exit);
    delivery.blockedSeconds = master.moving ? 0 : delivery.blockedSeconds + dt;
    if (!within(master, delivery.kitchen)) enter('done');
  }
}
