// Tumbleworks — the build tools: what a click or a drag does on the canvas.
// One job: turn pointer input into bodies, joints and deletions.

import { makeBox, makeCircle } from './physics.js';
import { spawnBoulder, spawnBalloon, spawnCrate } from './world.js';
import { clamp } from './config.js';

export function createToolState() {
  return {
    active: 'beam',
    rotate: 0,
    dragStart: null,
    dragBody: null,
    dragPoint: null,
    hover: { x: 0, y: 0, inside: false },
    dragging: false,
  };
}

// A beam is a wooden plank stretched between the drag's start and end.
export function beamBetween(world, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 24) return null;
  const beam = makeBox((x0 + x1) / 2, (y0 + y1) / 2, Math.min(len, 320), 14, 'wood', {
    angle: Math.atan2(dy, dx),
  });
  world.physics.add(beam);
  world.partsUsed++;
  return beam;
}

export function placePart(world, tool, x, y, rotate) {
  const p = world.physics;
  let body = null;
  if (tool === 'box') body = makeBox(x, y, 64, 64, 'wood', { angle: rotate });
  else if (tool === 'ball') body = makeCircle(x, y, 22, 'rubber');
  else if (tool === 'wheel') body = makeCircle(x, y, 28, 'rubber', { tag: 'wheel' });
  else if (tool === 'crate') return spawnCrate(world, x, y);
  else if (tool === 'boulder') return spawnBoulder(world, x, y);
  else if (tool === 'balloon') return spawnBalloon(world, x, y);
  if (body) {
    p.add(body);
    world.partsUsed++;
  }
  return body;
}

// Begin a drag for rope / spring / pin tools. Returns what the drag grabbed.
export function dragStart(world, tool, x, y) {
  const body = world.physics.bodyAt(x, y);
  if (tool === 'pin') {
    if (!body) return null;
    const existing = world.physics.joints.find((j) => j.kind === 'pin' && j.a === body);
    if (existing) {
      world.physics.joints = world.physics.joints.filter((j) => j !== existing);
      return { kind: 'unpinned', body };
    }
    world.physics.pinToWorld(body, x, y);
    world.partsUsed++;
    return { kind: 'pinned', body };
  }
  if (tool === 'rope' || tool === 'spring') {
    return { kind: tool, body, x, y };
  }
  return null;
}

// Finish a rope / spring drag: join the grabbed point to the release point.
export function dragEnd(world, tool, grab, x, y) {
  if (!grab || (tool !== 'rope' && tool !== 'spring')) return null;
  const p = world.physics;
  const target = p.bodyAt(x, y);
  if (tool === 'rope') {
    if (grab.body && target && target !== grab.body) {
      p.addRope(grab.body, grab.x, grab.y, target, x, y);
    } else if (grab.body) {
      // Rope to a fixed point in the world (a crane hook, a wall, thin air).
      const j = { kind: 'rope', a: grab.body, b: null, ax: grab.x - grab.body.x, ay: grab.y - grab.body.y, bx: x, by: y };
      j.max = Math.hypot(x - grab.x, y - grab.y) || 10;
      p.joints.push(j);
    } else {
      return null;
    }
  } else {
    if (grab.body && target && target !== grab.body) {
      p.addSpring(grab.body, grab.x, grab.y, target, x, y);
    } else if (grab.body) {
      const j = {
        kind: 'spring', a: grab.body, b: null,
        ax: grab.x - grab.body.x, ay: grab.y - grab.body.y, bx: x, by: y,
        rest: Math.hypot(x - grab.x, y - grab.y) || 10, stiff: 0.12, damp: 0.02,
      };
      p.joints.push(j);
    } else {
      return null;
    }
  }
  world.partsUsed++;
  return true;
}

export function eraseAt(world, x, y) {
  const body = world.physics.bodyAt(x, y);
  if (!body) return false;
  world.physics.remove(body);
  if (world.cargoBall === body) world.cargoBall = null;
  if (world.capsule === body) world.capsule = null;
  return true;
}

// Ghost outline for the tool under the cursor: {kind, x, y, w, h, r, angle, ok}.
export function ghostFor(tool, x, y, rotate) {
  if (tool === 'box') return { kind: 'box', x, y, w: 64, h: 64, angle: rotate, ok: y < 640 };
  if (tool === 'ball') return { kind: 'circle', x, y, r: 22, ok: true };
  if (tool === 'wheel') return { kind: 'circle', x, y, r: 28, ok: true };
  if (tool === 'crate') return { kind: 'box', x, y, w: 52, h: 52, angle: 0, ok: true };
  if (tool === 'boulder') return { kind: 'circle', x, y, r: 34, ok: true };
  if (tool === 'balloon') return { kind: 'circle', x, y, r: 26, ok: true };
  return null;
}

export function snap(v) {
  return Math.round(v / 10) * 10;
}

export function clampToWorld(x, y) {
  return { x: clamp(x, 20, 1260), y: clamp(y, 20, 700) };
}
