// Keyboard and mouse state, gathered in one place so the simulation only
// ever reads a plain intent object: a move direction, a sprint flag, and the
// pass / shoot / switch actions with their press and release edges.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, rightDown: false };
  let passQueued = false;
  let switchQueued = false;
  let startQueued = false;
  let shootHeld = false;

  const down = (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyJ' || event.code === 'KeyX') passQueued = true;
    if (event.code === 'KeyK' || event.code === 'KeyQ' || event.code === 'Tab') {
      switchQueued = true;
      if (event.code === 'Tab') event.preventDefault();
    }
    if (event.code === 'Enter') startQueued = true;
    if (event.code === 'Space') {
      shootHeld = true;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  };
  const up = (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') shootHeld = false;
  };
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  const mouseMove = (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
  };
  const mouseDown = (event) => {
    mouseMove(event);
    if (event.button === 0) {
      mouse.down = true;
      shootHeld = true;
      startQueued = true;
    }
    if (event.button === 2) {
      mouse.rightDown = true;
      passQueued = true;
    }
  };
  const mouseUp = (event) => {
    if (event.button === 0) {
      mouse.down = false;
      shootHeld = false;
    }
    if (event.button === 2) mouse.rightDown = false;
  };
  const contextMenu = (event) => event.preventDefault();
  const blur = () => {
    keys.clear();
    shootHeld = false;
    mouse.down = false;
    mouse.rightDown = false;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('contextmenu', contextMenu);

  return {
    mouse,
    /** The human's intent for this step; pass/switch/start edges are consumed by reading them. */
    intent() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const intent = {
        moveX: x,
        moveY: y,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        pass: passQueued,
        switchPlayer: switchQueued,
        start: startQueued,
        shootHeld: shootHeld || mouse.down,
      };
      passQueued = false;
      switchQueued = false;
      startQueued = false;
      return intent;
    },
  };
}
