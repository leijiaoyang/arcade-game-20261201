// Lumen Trawler — keyboard + mouse input. One job: turn device events into game intents.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Movement vector from WASD / arrows, normalised.
    moveX: 0,
    moveY: 0,
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
    // Edge-triggered intents, consumed by the game loop each frame.
    pressedPulse: false,
    pressedStart: false,
    pressedRestart: false,
    pressedPause: false,
    pressedMute: false,
    consumePulse() { const v = this.pressedPulse; this.pressedPulse = false; return v; },
    consumeStart() { const v = this.pressedStart; this.pressedStart = false; return v; },
    consumeRestart() { const v = this.pressedRestart; this.pressedRestart = false; return v; },
    consumePause() { const v = this.pressedPause; this.pressedPause = false; return v; },
    consumeMute() { const v = this.pressedMute; this.pressedMute = false; return v; },
  };

  function refreshMove() {
    const x = (keys.has('arrowright') || keys.has('d') ? 1 : 0)
      - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
    const y = (keys.has('arrowdown') || keys.has('s') ? 1 : 0)
      - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    input.moveX = x / len;
    input.moveY = y / len;
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    refreshMove();
    if (k === ' ') input.pressedPulse = true;
    if (k === 'enter') input.pressedStart = true;
    if (k === 'r') input.pressedRestart = true;
    if (k === 'p') input.pressedPause = true;
    if (k === 'm') input.pressedMute = true;
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    refreshMove();
  });
  window.addEventListener('blur', () => { keys.clear(); input.mouseDown = false; refreshMove(); });

  function mousePos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }
  canvas.addEventListener('mousedown', (e) => {
    const p = mousePos(e);
    input.mouseDown = true;
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.pressedPulse = true;
  });
  window.addEventListener('mousemove', (e) => {
    const p = mousePos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  return input;
}
