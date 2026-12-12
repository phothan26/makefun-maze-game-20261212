// Keyboard and mouse input. Held keys drive smooth movement; pressed keys
// queue one-shot actions (echo ping, use, pause, mute, restart) that the
// game state consumes. Clicks are handed to the caller with canvas
// coordinates so on-screen buttons and click-to-ping share one path.

export function makeInput(canvas, onClick) {
  const held = new Set();
  const pressedQueue = [];

  const movementKeys = new Set([
    'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd',
  ]);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (movementKeys.has(key) || key === ' ') event.preventDefault();
    if (!event.repeat) {
      held.add(key);
      pressedQueue.push(key);
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    onClick(x, y);
  });

  return {
    /** Movement wish: x/y in -1..1 plus hurry, from arrows or WASD. */
    movementWish() {
      let x = 0;
      let y = 0;
      if (held.has('arrowleft') || held.has('a')) x -= 1;
      if (held.has('arrowright') || held.has('d')) x += 1;
      if (held.has('arrowup') || held.has('w')) y -= 1;
      if (held.has('arrowdown') || held.has('s')) y += 1;
      const hurrying = held.has('shift');
      const length = Math.hypot(x, y);
      if (length > 0) { x /= length; y /= length; }
      return { x, y, hurrying };
    },
    /** Drain one-shot key presses since the last frame. */
    takePresses() {
      return pressedQueue.splice(0, pressedQueue.length);
    },
    /** Test hook: pretend a key was pressed (used by scripted play-tests). */
    pressForTest(key) {
      pressedQueue.push(key);
    },
    holdForTest(key, down) {
      if (down) held.add(key);
      else held.delete(key);
    },
  };
}
