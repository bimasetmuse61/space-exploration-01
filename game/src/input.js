// Astra Cartographer — keyboard and mouse. One object holds the live state;
// the game loop reads it and the canvas click handler translates screen
// points into world points for autopilot targets.

export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: null },
  };

  const keyMap = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust',
    ArrowDown: 'brake', KeyS: 'brake',
  };

  window.addEventListener('keydown', (e) => {
    const action = keyMap[e.code];
    if (action) {
      input[action] = true;
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const action = keyMap[e.code];
    if (action) input[action] = false;
  });
  window.addEventListener('blur', () => {
    input.left = input.right = input.thrust = input.brake = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    // CSS may scale the canvas; translate into the canvas's own pixels.
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clicked = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  return input;
}

// One-shot keys: the loop drains them once per frame.
export function consumePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function consumeClick(input) {
  const c = input.mouse.clicked;
  input.mouse.clicked = null;
  return c;
}
