// Tumbleworks — keyboard and mouse: the pointer on the canvas, the keys,
// and the toolbar buttons in the page. One job: turn raw input into calls
// the game loop understands.

import { TOOL_DEFS } from './config.js';
import { ensureAudio } from './audio.js';

export function createInput(canvas, handlers) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    keys: new Set(),
  };

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    const p = toWorld(e);
    input.mouse.x = p.x; input.mouse.y = p.y; input.mouse.down = true;
    canvas.setPointerCapture(e.pointerId);
    handlers.onPointerDown(p.x, p.y, e.button);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e);
    input.mouse.x = p.x; input.mouse.y = p.y;
    handlers.onPointerMove(p.x, p.y, input.mouse.down);
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = toWorld(e);
    input.mouse.down = false;
    handlers.onPointerUp(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) return;
    input.keys.add(e.key.toLowerCase());
    const def = TOOL_DEFS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
    if (def) { handlers.onTool(def.id); return; }
    if (e.key === ' ') { e.preventDefault(); handlers.onPause(); }
    else if (e.key.toLowerCase() === 'g') handlers.onGravity();
    else if (e.key.toLowerCase() === 'w') handlers.onWind();
    else if (e.key.toLowerCase() === 'b') handlers.onBoomAt(input.mouse.x, input.mouse.y);
    else if (e.key.toLowerCase() === 'r') handlers.onRotate();
    else if (e.key === 'Delete' || e.key === 'Backspace') handlers.onTool('erase');
    else if (e.key === 'Escape') handlers.onEscape();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));

  // Toolbar buttons: each button carries data-tool or data-action.
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ensureAudio();
      handlers.onTool(btn.dataset.tool);
    });
  });
  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ensureAudio();
      handlers.onAction(btn.dataset.action);
    });
  });

  return input;
}

export function markActiveTool(toolId) {
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === toolId);
  });
}
