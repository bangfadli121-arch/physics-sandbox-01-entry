// input.js — mouse + keyboard for the sandbox. The canvas is scaled to
// the window, so every pointer position is mapped back into the fixed
// 1280x720 world before the tools see it.

/** toWorldPoint — convert a client (mouse) point to world coordinates. */
export function toWorldPoint(canvas, clientX, clientY, worldWidth, worldHeight) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = worldWidth / rect.width;
  const scaleY = worldHeight / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

/** fitCanvasToWindow — keep the 1280x720 world filling the window. */
export function fitCanvasToWindow(canvas, worldWidth, worldHeight) {
  const scale = Math.min(
    window.innerWidth / worldWidth,
    window.innerHeight / worldHeight,
  );
  const w = Math.floor(worldWidth * scale);
  const h = Math.floor(worldHeight * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - w) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - h) / 2)}px`;
}

/**
 * bindPointerInput — pointer events on the canvas, forwarded to callbacks.
 * Returns a detach function.
 */
export function bindPointerInput(canvas, handlers) {
  const onDown = (event) => {
    event.preventDefault();
    const p = toWorldPoint(canvas, event.clientX, event.clientY, 1280, 720);
    handlers.onDown(p.x, p.y, event);
  };
  const onMove = (event) => {
    const p = toWorldPoint(canvas, event.clientX, event.clientY, 1280, 720);
    handlers.onMove(p.x, p.y, event);
  };
  const onUp = (event) => {
    const p = toWorldPoint(canvas, event.clientX, event.clientY, 1280, 720);
    handlers.onUp(p.x, p.y, event);
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };
}

/**
 * bindKeyboardShortcuts — tool keys (1-0), rotate (R), pause (Space / P),
 * clear (C), tower (T), wrecking ball (B), gravity (G cycles), sound (M).
 */
export function bindKeyboardShortcuts(handlers) {
  const onKey = (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const toolKeys = {
      '1': 'grab', '2': 'box', '3': 'plank', '4': 'ball', '5': 'wheel',
      '6': 'metal', '7': 'stone', '8': 'glass', '9': 'rope', '0': 'bomb',
      'e': 'erase',
    };
    if (toolKeys[key]) { handlers.onTool(toolKeys[key]); return; }
    if (key === 'r') { handlers.onRotate(); return; }
    if (key === ' ' || key === 'p') { event.preventDefault(); handlers.onPause(); return; }
    if (key === 'c') { handlers.onClear(); return; }
    if (key === 't') { handlers.onTower(); return; }
    if (key === 'b') { handlers.onWreckingBall(); return; }
    if (key === 'g') { handlers.onGravityCycle(); return; }
    if (key === 'm') { handlers.onMute(); return; }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
