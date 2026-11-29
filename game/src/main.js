// Tumbleworks — the entry point: the loop, the HUD, the wiring between
// input, tools, missions and rendering. One job: run the game.

import { WORLD_W, WORLD_H, MISSIONS, TOOL_DEFS } from './config.js';
import { buildWorld, resetMission, spawnBoulder, GROUND_Y } from './world.js';
import { createToolState, beamBetween, placePart, dragStart, dragEnd, eraseAt, ghostFor, snap, clampToWorld } from './tools.js';
import { checkMission, missionById, missionProgress } from './missions.js';
import { createInput, markActiveTool } from './input.js';
import { render, createParticles, burst } from './render.js';
import { applyShot, stepN } from './shots.js';
import { playThud, playClick, playPop, playBoom, playWin, playSnap, ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const world = buildWorld();
const tools = createToolState();
const particles = createParticles();

const view = {
  particles,
  rings: [],
  ghost: null,
  dragLine: null,
  showTitle: true,
  banner: null,
  paused: false,
  dt: 1 / 60,
  shot: shotName,
  totalScore: 0,
  wins: 0,
};

let fps = 0;
let frames = 0;
let fpsAt = performance.now();
let lastBannerAt = 0;

function setStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text;
  const live = document.getElementById('live');
  if (live) live.textContent = text;
}

function updateHud() {
  const el = (id) => document.getElementById(id);
  const mission = missionById(world.mission || 'bridge');
  if (el('hud-mission')) el('hud-mission').textContent = `Mission: ${mission.name}`;
  if (el('hud-objective')) el('hud-objective').textContent = mission.brief;
  if (el('hud-progress')) el('hud-progress').textContent = missionProgress(world);
  const dyn = world.physics.bodies.filter((b) => !b.isStatic).length;
  if (el('hud-parts')) el('hud-parts').textContent = `Parts: ${dyn} · Built: ${world.partsUsed}`;
  if (el('hud-score')) el('hud-score').textContent = `Score: ${view.totalScore}`;
  if (el('hud-fps')) el('hud-fps').textContent = `${fps} FPS`;
  if (el('hud-gravity')) el('hud-gravity').textContent = world.physics.gravityFlip < 0 ? 'Gravity: UP ▲' : 'Gravity: DOWN ▼';
  if (el('hud-wind')) el('hud-wind').textContent = world.physics.windOn ? 'Wind: ON ≋' : 'Wind: OFF';
  if (el('hud-paused')) el('hud-paused').textContent = view.paused ? 'PAUSED' : '';
}

function selectMission(id) {
  resetMission(world, id);
  view.banner = null;
  view.showTitle = false;
  setStatus(`${missionById(id).name} — ${missionById(id).brief}`);
  const sel = document.getElementById('mission-select');
  if (sel) sel.value = id;
  updateHud();
}

function boomAt(x, y) {
  world.physics.explode(x, y, 220, 14000);
  burst(particles, x, y, 30, '#ff9d2e', 380);
  burst(particles, x, y, 16, '#5b4632', 240);
  view.rings.push({ x, y, r: 20, life: 0.45, max: 0.45 });
  playBoom();
}

function onTool(id) {
  tools.active = id;
  tools.dragStart = null;
  tools.dragBody = null;
  markActiveTool(id);
  playClick();
  setStatus(`Tool: ${id}`);
}

const handlers = {
  onTool,
  onPause() {
    view.paused = !view.paused;
    view.showTitle = false;
    updateHud();
  },
  onGravity() {
    world.physics.gravityFlip *= -1;
    playPop();
    updateHud();
  },
  onWind() {
    world.physics.windOn = !world.physics.windOn;
    playPop();
    updateHud();
  },
  onBoomAt(x, y) { boomAt(x, y); },
  onRotate() {
    tools.rotate += Math.PI / 6;
    playSnap();
  },
  onEscape() {
    view.showTitle = true;
    view.banner = null;
  },
  onAction(action) {
    if (action === 'pause') handlers.onPause();
    else if (action === 'gravity') handlers.onGravity();
    else if (action === 'wind') handlers.onWind();
    else if (action === 'boom') boomAt(tools.hover.x || 640, tools.hover.y || 360);
    else if (action === 'reset') selectMission(world.mission || 'bridge');
    else if (action === 'title') { view.showTitle = true; view.banner = null; }
  },
  onPointerDown(x, y) {
    if (view.showTitle) {
      view.showTitle = false;
      ensureAudio();
      return;
    }
    const tool = tools.active;
    const p = clampToWorld(x, y);
    if (tool === 'beam' || tool === 'rope' || tool === 'spring') {
      tools.dragStart = { x: p.x, y: p.y };
      tools.grab = tool === 'beam' ? null : dragStart(world, tool, p.x, p.y);
      tools.dragging = true;
      return;
    }
    if (tool === 'pin') {
      dragStart(world, 'pin', p.x, p.y);
      playSnap();
      return;
    }
    if (tool === 'erase') {
      if (eraseAt(world, p.x, p.y)) playPop();
      return;
    }
    if (['box', 'ball', 'wheel', 'crate', 'boulder', 'balloon'].includes(tool)) {
      const placed = placePart(world, tool, snap(p.x), snap(p.y), tools.rotate);
      if (placed) playPop();
      return;
    }
  },
  onPointerMove(x, y, down) {
    tools.hover = { x, y, inside: true };
    if (down && tools.dragStart && tools.active === 'beam') {
      view.dragLine = { x0: tools.dragStart.x, y0: tools.dragStart.y, x1: x, y1: y };
    }
    if (down && tools.dragStart && (tools.active === 'rope' || tools.active === 'spring')) {
      view.dragLine = { x0: tools.dragStart.x, y0: tools.dragStart.y, x1: x, y1: y };
    }
  },
  onPointerUp(x, y) {
    const tool = tools.active;
    if (tools.dragStart && tool === 'beam') {
      const beam = beamBetween(world, tools.dragStart.x, tools.dragStart.y, x, y);
      if (beam) playSnap();
    }
    if (tools.dragStart && (tool === 'rope' || tool === 'spring')) {
      if (dragEnd(world, tool, tools.grab, x, y)) playSnap();
    }
    tools.dragStart = null;
    tools.grab = null;
    tools.dragging = false;
    view.dragLine = null;
  },
};

createInput(canvas, handlers);

const missionSelect = document.getElementById('mission-select');
if (missionSelect) {
  missionSelect.addEventListener('change', (e) => selectMission(e.target.value));
}

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  if (!bar) return;
  for (const group of ['build', 'spawn']) {
    const wrap = document.createElement('span');
    wrap.className = 'group';
    for (const def of TOOL_DEFS.filter((t) => t.group === group)) {
      const b = document.createElement('button');
      b.dataset.tool = def.id;
      b.textContent = `${def.label} [${def.key}]`;
      b.title = def.label;
      wrap.appendChild(b);
    }
    bar.appendChild(wrap);
  }
  const actions = [
    ['boom', '💥 Boom [B]'], ['gravity', '⇅ Gravity [G]'], ['wind', '≋ Wind [W]'],
    ['pause', '⏸ Pause [Space]'], ['reset', '↺ Reset'], ['title', '🏠 Title'],
  ];
  const wrap = document.createElement('span');
  wrap.className = 'group';
  for (const [action, label] of actions) {
    const b = document.createElement('button');
    b.dataset.action = action;
    b.textContent = label;
    wrap.appendChild(b);
  }
  bar.appendChild(wrap);
  // Wire the buttons created above (input.js wired only the ones present at load).
  bar.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onTool(btn.dataset.tool));
  });
  bar.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onAction(btn.dataset.action));
  });
  markActiveTool(tools.active);
}
buildToolbar();

// Mission select options, filled from the config so the list never drifts.
if (missionSelect) {
  for (const m of MISSIONS) {
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = m.name;
    missionSelect.appendChild(o);
  }
  missionSelect.value = 'bridge';
}

// --- Start state -----------------------------------------------------------
if (shotName) {
  applyShot(world, view, shotName, seed);
  view.paused = true; // freeze the staged scene so the screenshot is stable
  setStatus(`Shot: ${shotName}`);
} else {
  resetMission(world, 'bridge');
}
updateHud();

// --- Loop ------------------------------------------------------------------
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  frames++;
  if (now - fpsAt > 1000) {
    fps = frames;
    frames = 0;
    fpsAt = now;
    updateHud();
  }

  if (!view.paused) {
    acc += dt;
    const step = 1 / 60;
    let n = 0;
    while (acc >= step && n < 4) {
      world.physics.step(step);
      acc -= step;
      n++;
    }
    // Impact sounds + dust, throttled inside playThud.
    for (const hit of world.physics.impacts) {
      playThud(hit.speed);
      if (hit.speed > 320) burst(particles, hit.x, hit.y, 3, '#cbb98f', 120);
    }
    // Anything that fell clean out of the world is gone for good.
    for (const b of [...world.physics.bodies]) {
      if (!b.isStatic && b.y > 900) world.physics.remove(b);
    }
    const result = checkMission(world);
    if (result) {
      view.totalScore += result.score;
      view.wins++;
      view.banner = {
        title: 'MISSION COMPLETE!',
        sub: `${missionById(result.mission).name} — ${result.score} points in ${Math.round(result.elapsed)}s`,
        stars: '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars),
      };
      lastBannerAt = now;
      playWin();
      burst(particles, 640, 200, 60, '#ffd94d', 300);
      updateHud();
    }
  }

  // Rings fade even while paused.
  for (let i = view.rings.length - 1; i >= 0; i--) {
    view.rings[i].life -= dt;
    view.rings[i].r += 420 * dt;
    if (view.rings[i].life <= 0) view.rings.splice(i, 1);
  }

  // Ghost preview under the cursor.
  if (!view.paused && !view.showTitle && tools.hover.inside && !tools.dragging) {
    view.ghost = ghostFor(tools.active, snap(tools.hover.x), snap(tools.hover.y), tools.rotate);
  } else {
    view.ghost = null;
  }

  view.dt = dt;
  render(ctx, world, view);

  if (view.banner && now - lastBannerAt > 6000) {
    view.banner = null;
    lastBannerAt = 0;
  }
}
requestAnimationFrame(frame);

// Debug / play-test handle: the harness reads state and drives the game.
window.__tumbleworks = {
  get state() {
    return {
      mission: world.mission,
      won: world.won,
      parts: world.physics.bodies.filter((b) => !b.isStatic).length,
      partsUsed: world.partsUsed,
      score: view.totalScore,
      fps,
      paused: view.paused,
      showTitle: view.showTitle,
      bodies: world.physics.bodies.length,
      joints: world.physics.joints.length,
    };
  },
  selectMission,
  place(tool, x, y) { return placePart(world, tool, x, y, tools.rotate); },
  boom: boomAt,
  step(n) { stepN(world, n || 1); },
  world,
  view,
};
