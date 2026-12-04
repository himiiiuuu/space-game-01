// Keyboard and mouse input: one job, turn keys and clicks into the intents
// the game loop reads — thrust, turn, brake, scan, warp, pause, mute.
export function createInput() {
  return {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    keys: new Set(),
    click: null, // {x, y} in canvas pixels, consumed by the loop
    pressed: new Set(), // edge-triggered actions, consumed by the loop
  };
}

const KEYMAP = {
  ArrowUp: 'thrust',
  KeyW: 'thrust',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'brake',
  KeyS: 'brake',
};

const ACTION_KEYS = {
  KeyE: 'scan',
  Space: 'scan',
  KeyQ: 'warp',
  KeyF: 'autopilot',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
  KeyR: 'restart',
};

export function bindInput(input, canvas, onFirstGesture) {
  const down = (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    const held = KEYMAP[e.code];
    if (held) input[held] = true;
    const action = ACTION_KEYS[e.code];
    if (action) {
      input.pressed.add(action);
      if (action === 'scan') e.preventDefault(); // Space scrolls the page otherwise
    }
    onFirstGesture?.();
  };
  const up = (e) => {
    input.keys.delete(e.code);
    const held = KEYMAP[e.code];
    if (held) input[held] = [...input.keys].some((k) => KEYMAP[k] === held);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.thrust = input.left = input.right = input.brake = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
    onFirstGesture?.();
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// World position of a canvas click, given the camera.
export function clickToWorld(click, cam, canvas) {
  return {
    x: (click.x - canvas.width / 2) / cam.zoom + cam.x,
    y: (click.y - canvas.height / 2) / cam.zoom + cam.y,
  };
}
