// Patch sizes and mouthfuls use the same quantity of food.
export const COTTAGE_CHEESE = Object.freeze({
  reach: 31, slowRate: 0.6, fastRate: 1.8, rampSeconds: 2, mouthfulLimit: 2.4,
  warnAt: 0.55, rearmAt: 0.35, settleSeconds: 1.5, retchSeconds: 0.85, tipSeconds: 0.7,
  patches: [[24, 34, 5], [73, 18, 3.3], [113, -22, 3.6], [161, 17, 3.4], [161, -56, 2.7]],
});

export const SPILL_MESSAGE = 'The airport taxi is here! Granny and Grandpa are still at the entrance. Mistress knocked over a big pot of Master’s cottage cheese and sauerkraut in the kitchen.';

export function createCottageCheese() {
  return { phase: 'waiting', patches: [], age: 0, queasiness: 0, mouthful: 0,
    licking: null, lickSeconds: 0, warned: false, retchRemaining: 0, needsRelease: false };
}

export function tipCottageCheese(spill, mistress, room, clear) {
  if (!spill || !['waiting', 'delivering'].includes(spill.phase)) return;
  const away = { x: -mistress.facing.x, y: -mistress.facing.y };
  const usable = p => p.x >= room.x + 14 && p.x <= room.x + room.width - 14
    && p.y >= room.y + 14 && p.y <= room.y + room.height - 14
    && Math.hypot(p.x - mistress.x, p.y - mistress.y) >= 30 && clear(p);
  for (const [forward, side, amount] of COTTAGE_CHEESE.patches) {
    const want = { x: mistress.x + forward * away.x - side * away.y,
      y: mistress.y + forward * away.y + side * away.x };
    const spaced = p => spill.patches.every(q => Math.hypot(q.x - p.x, q.y - p.y) >= 43);
    let point = want;
    if (!usable(want) || !spaced(want)) {
      point = null;
      let closest = Infinity;
      for (let y = room.y + 14; y <= room.y + room.height - 14; y += 12) {
        for (let x = room.x + 14; x <= room.x + room.width - 14; x += 12) {
          const gap = Math.hypot(x - want.x, y - want.y);
          if (gap < closest && usable({ x, y }) && spaced({ x, y })) {
            point = { x, y };
            closest = gap;
          }
        }
      }
    }
    // Mistress already stands on checked floor. If an edited kitchen leaves
    // only her own spot clear, the first portion lands at her feet.
    if (!point && !spill.patches.length) point = { x: mistress.x, y: mistress.y };
    if (point) spill.patches.push({ ...point, amount, remaining: amount });
    else {
      // A cramped edited kitchen can share a patch, retaining the whole pot.
      spill.patches[0].amount += amount;
      spill.patches[0].remaining += amount;
    }
  }
  spill.phase = 'spilled';
}

export function nearestCheesePatch(spill, player, visible) {
  if (spill?.phase !== 'spilled' || spill.retchRemaining > 0) return null;
  let nearest = null, reach = COTTAGE_CHEESE.reach;
  for (const patch of spill.patches) {
    const gap = Math.hypot(player.x - patch.x, player.y - patch.y);
    if (patch.remaining > 0 && gap <= reach && visible(patch)) {
      nearest = patch;
      reach = gap;
    }
  }
  return nearest;
}

// Integrate the rate over the hold so the same mouthful takes the same time
// at any frame rate. The tongue and head follow the same lick cadence.
function foodAt(seconds) {
  const { slowRate, fastRate, rampSeconds } = COTTAGE_CHEESE;
  const ramp = Math.min(seconds, rampSeconds);
  return slowRate * ramp + (fastRate - slowRate) * ramp * ramp / (2 * rampSeconds)
    + fastRate * (seconds - ramp);
}

export function cottageLickWave(spill) {
  return Math.sin(20 * foodAt(spill.lickSeconds));
}

export function updateCottageCheese(spill, dt, held, patch) {
  if (spill?.phase !== 'spilled') return;
  spill.age += dt;
  spill.licking = null;
  if (!held) spill.needsRelease = false;
  if (spill.retchRemaining > 0) {
    spill.retchRemaining = Math.max(0, spill.retchRemaining - dt);
    return;
  }
  if (!held || !patch || spill.needsRelease || spill.age < COTTAGE_CHEESE.tipSeconds) {
    spill.lickSeconds = 0;
    spill.queasiness = Math.max(0, spill.queasiness - dt / COTTAGE_CHEESE.settleSeconds);
    if (spill.queasiness <= COTTAGE_CHEESE.rearmAt) spill.warned = false;
    if (!spill.queasiness) spill.mouthful = 0;
    return;
  }
  spill.licking = patch;
  const before = spill.lickSeconds;
  spill.lickSeconds += Math.min(dt, spill.age - COTTAGE_CHEESE.tipSeconds);
  const eaten = Math.min(foodAt(spill.lickSeconds) - foodAt(before), patch.remaining);
  patch.remaining = Math.max(0, patch.remaining - eaten);
  if (patch.remaining < 1e-8) patch.remaining = 0;
  spill.mouthful += eaten;
  spill.queasiness += eaten / COTTAGE_CHEESE.mouthfulLimit;
  if (spill.queasiness >= 1 - 1e-8) {
    patch.remaining += spill.mouthful;
    patch.amount = Math.max(patch.amount, patch.remaining);
    spill.mouthful = 0;
    spill.queasiness = 0;
    spill.warned = false;
    spill.lickSeconds = 0;
    spill.licking = null;
    spill.sickPatch = patch;
    spill.retchRemaining = COTTAGE_CHEESE.retchSeconds;
    spill.needsRelease = true;
    return 'sick';
  }
  if (spill.patches.every(p => !p.remaining)) {
    spill.phase = 'clean';
    spill.licking = null;
    return 'clean';
  }
  if (!spill.warned && spill.queasiness >= COTTAGE_CHEESE.warnAt) {
    spill.warned = true;
    return 'gurk';
  }
}

export function cheeseHint(spill) {
  if (spill.retchRemaining > 0 || spill.needsRelease) return 'He’s brought it back up! Release C or Square, then take smaller mouthfuls.';
  if (spill.warned && spill.licking) return 'Gurk! Release C or Square before Broichan brings it back up!';
  return 'Walk around the kitchen floor. Hold C or Square beside each patch to lick it up. His licks get faster. Let go at the gurk.';
}
