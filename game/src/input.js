// Keyboard + mouse input. Held keys give a thrust vector; one-shot presses
// (confirm, pause, scan, mute, restart) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.
// The mouse aim is reported in canvas pixels; the loop converts it to world
// coordinates with the camera.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const THRUST_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const mouse = { x: 640, y: 360, down: false, rightDown: false };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (THRUST_KEYS.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      actions |= ACTION_SCAN;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (event.button === 2) {
      mouse.rightDown = true;
      actions |= ACTION_SCAN;
    } else if (event.button === 0) {
      mouse.down = true;
      actions |= ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (event.button === 2) mouse.rightDown = false;
    else if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function thrust() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  return {
    thrust,
    /** Mouse aim in canvas pixels. */
    mouse,
    /** True while the left button or Space is held: the mining beam fires. */
    beamHeld() {
      return mouse.down || keys.has('Space');
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
