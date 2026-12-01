const BUTTON = Object.freeze({
  cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7,
  share: 8, options: 9, up: 12, down: 13, left: 14, right: 15,
});
const STICK_DEAD_ZONE = 0.24;
const SPRINT_STICK_DEAD_ZONE = 0.36;
const OCTANT_WIDTH = Math.PI / 4;
// Keep the current octant for five degrees beyond its normal boundary.
const SPRINT_HEADING_HOLD_COSINE = Math.cos(OCTANT_WIDTH / 2 + Math.PI / 36);
const diagonal = Math.SQRT1_2;
const SPRINT_HEADINGS = [
  { x: 1, y: 0 }, { x: diagonal, y: diagonal }, { x: 0, y: 1 }, { x: -diagonal, y: diagonal },
  { x: -1, y: 0 }, { x: -diagonal, y: -diagonal }, { x: 0, y: -1 }, { x: diagonal, y: -diagonal },
];
const CENTRE = Object.freeze({ x: 0, y: 0 });
const ARROW = { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright' };

function standardGamepad(navigator) {
  try {
    return Array.from(navigator?.getGamepads?.() ?? [])
      .find(pad => pad?.connected && pad.mapping === 'standard');
  } catch {
    // The browser may deny access to gamepads in this context.
    return null;
  }
}

function readMovement(pad, down) {
  const dpad = { x: Number(down('right')) - Number(down('left')), y: Number(down('down')) - Number(down('up')) };
  if (dpad.x || dpad.y) return dpad;
  const [x = 0, y = 0] = pad.axes;
  return Math.hypot(x, y) > STICK_DEAD_ZONE ? { x, y } : CENTRE;
}

function readSprintHeading(axes, previousHeading) {
  const x = axes[2] ?? 0, y = axes[3] ?? 0;
  const length = Math.hypot(x, y);
  if (length <= SPRINT_STICK_DEAD_ZONE) return CENTRE;
  const alignment = (x * previousHeading.x + y * previousHeading.y) / length;
  if (alignment >= SPRINT_HEADING_HOLD_COSINE) return previousHeading;
  const octant = Math.round(Math.atan2(y, x) / OCTANT_WIDTH);
  return SPRINT_HEADINGS[(octant + SPRINT_HEADINGS.length) % SPRINT_HEADINGS.length];
}

function directionOf({ x, y }) {
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'left' : 'right';
  if (y) return y < 0 ? 'up' : 'down';
  return null;
}

// Poll physical input every frame, including paused screens. Held actions are
// released on a context change and must be pressed again in the new context.
export function createGamepadInput(runtime) {
  let previous = null, previousDirection = null, previousMode = null, device = null;
  let movement = CENTRE, steer = 0, sprint = false, sniff = false, sweep = false;
  let neutralRequired = false, active = false;

  function clearSniff() {
    if (!sniff) return;
    sniff = false;
    runtime.releaseSniff();
  }

  function clearSweep() {
    if (!sweep) return;
    sweep = false;
    runtime.releaseSweep();
  }

  function clear() {
    neutralRequired ||= Boolean(movement.x || movement.y || steer);
    movement = CENTRE;
    steer = 0;
    sprint = false;
    clearSniff();
    clearSweep();
  }

  function poll() {
    const pad = standardGamepad(runtime.navigator);
    if (!pad) {
      if (device !== null) clear();
      active = false;
      device = previous = previousDirection = previousMode = null;
      return;
    }

    const down = name => Boolean(pad.buttons[BUTTON[name]]?.pressed);
    const buttons = Object.keys(BUTTON).filter(down);
    const mode = runtime.mode;
    const run = mode === 'play' ? readSprintHeading(pad.axes, sprint ? movement : CENTRE) : CENTRE;
    const stick = run === CENTRE ? readMovement(pad, down) : run;
    const direction = directionOf(stick);
    const identity = pad.index + ':' + pad.id;
    const sameDevice = identity === device;
    const changedMode = mode !== previousMode;
    const snapshot = previous;
    const pressed = name => sameDevice && !changedMode && down(name) && !snapshot.includes(name);
    const moved = Boolean(sameDevice && !changedMode && direction && !previousDirection);

    if (!sameDevice || changedMode) {
      clear();
      neutralRequired = Boolean(direction);
    } else if (!direction) {
      neutralRequired = false;
    }
    previous = buttons;
    previousDirection = direction;
    previousMode = mode;
    device = identity;
    if (mode === 'disabled') return;

    if (buttons.length || direction) active = true;
    if (moved || buttons.some(pressed)) runtime.onInput();

    if (mode === 'story') {
      if (pressed('circle')) runtime.skipStory();
      else if (pressed('cross') || (moved && ['right', 'down'].includes(direction))) runtime.advanceStory(1);
      else if (pressed('triangle')) runtime.tryOpeningBumtache?.();
      else if (moved) runtime.advanceStory(-1);
      return;
    }
    if (pressed('options') || (mode === 'controls' && pressed('circle'))) {
      runtime.showControls(mode !== 'controls');
      return;
    }
    if (mode === 'controls') {
      if (moved) runtime.moveControl(['up', 'left'].includes(direction) ? -1 : 1);
      else if (pressed('cross')) runtime.confirmControl();
      return;
    }
    if (mode === 'hamper') {
      if (moved) runtime.chooseHamperItem(ARROW[direction]);
      else if (pressed('square')) runtime.chooseHamperItem('c');
      else if (pressed('cross')) runtime.chooseHamperItem('e');
      return;
    }
    if (mode === 'flight') {
      if (pressed('cross')) runtime.startStiltonLump();
      steer = neutralRequired || Math.abs(stick.y) <= STICK_DEAD_ZONE ? 0 : stick.y;
      return;
    }
    if (mode !== 'play') return;

    const nextMovement = neutralRequired ? CENTRE : stick;
    if ((nextMovement.x || nextMovement.y) && !(movement.x || movement.y)) runtime.beginControllerMovement();
    movement = nextMovement;
    sprint = !neutralRequired && run !== CENTRE;
    if (!down('square')) clearSniff();
    if (!down('r2')) clearSweep();
    if (pressed('square')) { sniff = true; runtime.useDogAction(); }
    if (pressed('r2')) { sweep = true; runtime.performCharacterAction('sweep', { held: true }); }
    if (pressed('l1') || pressed('r1')) runtime.beginPlayerJump();
    if (pressed('triangle')) runtime.performCharacterAction('bumtache');
    if (pressed('cross')) runtime.performCharacterAction('fart');
    if (pressed('circle')) runtime.performCharacterAction('bark');
    if (pressed('l2')) runtime.dropCarriedItem();
    if (pressed('share')) runtime.requestMissionHint();
  }

  return {
    poll, clear, clearSniff,
    get active() { return active; },
    get movement() { return movement; },
    get steer() { return steer; },
    get sprint() { return sprint; },
    get sniff() { return sniff; },
    get sweep() { return sweep; },
  };
}
