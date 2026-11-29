// Tumbleworks — a small original 2D rigid-body engine, written for this game.
// Circles and boxes, gravity, stacking, friction, restitution, pin / spring /
// rope joints, explosions and wind. No library: every line below is ours.

import { GRAVITY, MATERIALS, clamp } from './config.js';

let nextId = 1;

export function makeCircle(x, y, r, material = 'wood', opts = {}) {
  const m = MATERIALS[material] || MATERIALS.wood;
  const mass = m.density * Math.PI * r * r * 0.001;
  return {
    id: nextId++, shape: 'circle', x, y, r, w: r * 2, h: r * 2,
    vx: 0, vy: 0, angle: 0, angVel: 0,
    mass, invMass: opts.isStatic ? 0 : 1 / mass,
    inertia: 0.5 * mass * r * r, invInertia: opts.isStatic ? 0 : 1 / (0.5 * mass * r * r),
    restitution: m.restitution, friction: m.friction,
    material, tag: opts.tag || '', isStatic: !!opts.isStatic,
    buoyancy: !!opts.buoyancy, startX: x, startY: y,
  };
}

export function makeBox(x, y, w, h, material = 'wood', opts = {}) {
  const m = MATERIALS[material] || MATERIALS.wood;
  const mass = m.density * w * h * 0.001;
  return {
    id: nextId++, shape: 'box', x, y, r: Math.hypot(w, h) / 2, w, h,
    vx: 0, vy: 0, angle: opts.angle || 0, angVel: 0,
    mass, invMass: opts.isStatic ? 0 : 1 / mass,
    inertia: mass * (w * w + h * h) / 12, invInertia: opts.isStatic ? 0 : 12 / (mass * (w * w + h * h)),
    restitution: m.restitution, friction: m.friction,
    material, tag: opts.tag || '', isStatic: !!opts.isStatic,
    buoyancy: !!opts.buoyancy, startX: x, startY: y,
  };
}

function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function project(corners, ax, ay) {
  let lo = Infinity, hi = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return { lo, hi };
}

export class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravity = { x: 0, y: GRAVITY };
    this.gravityFlip = 1;
    this.wind = 0;
    this.windOn = false;
    this.time = 0;
    this.impacts = []; // {x, y, speed} for sound + particles, filled each step
  }

  add(body) { this.bodies.push(body); return body; }
  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }
  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
    this.joints = [];
  }

  pinToWorld(body, px, py) {
    const j = { kind: 'pin', a: body, b: null, ax: px - body.x, ay: py - body.y, bx: px, by: py };
    this.joints.push(j);
    return j;
  }
  pinBodies(a, ax, ay, b, bx, by) {
    const j = { kind: 'pin', a, b, ax: ax - a.x, ay: ay - a.y, bx: bx - b.x, by: by - b.y };
    this.joints.push(j);
    return j;
  }
  addRope(a, ax, ay, b, bx, by) {
    const j = { kind: 'rope', a, b, ax: ax - a.x, ay: ay - a.y, bx: bx - b.x, by: by - b.y };
    j.max = Math.hypot((b ? bx : ax) - ax, (b ? by : ay) - ay) || 10;
    this.joints.push(j);
    return j;
  }
  addSpring(a, ax, ay, b, bx, by) {
    const j = {
      kind: 'spring', a, b,
      ax: ax - a.x, ay: ay - a.y, bx: bx - b.x, by: by - b.y,
      rest: Math.hypot((b ? bx : ax) - ax, (b ? by : ay) - ay) || 10,
      stiff: 0.12, damp: 0.02,
    };
    this.joints.push(j);
    return j;
  }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const dx = b.x - x, dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius + b.r) continue;
      const fall = 1 - d / (radius + b.r);
      const f = power * fall / b.mass;
      b.vx += (dx / d) * f;
      b.vy += (dy / d) * f - power * fall * 0.25 / b.mass;
      b.angVel += (Math.random() - 0.5) * 6 * fall;
    }
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.isStatic) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
      } else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
      }
    }
    return null;
  }

  step(dt) {
    this.time += dt;
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
  }

  substep(h) {
    this.impacts.length = 0;
    const windForce = this.windOn ? Math.sin(this.time * 0.7) * 260 : 0;
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.vy += this.gravity.y * this.gravityFlip * h;
      b.vx += (this.gravity.x + windForce * 0.02) * h;
      if (b.buoyancy) {
        b.vy -= this.gravity.y * 1.55 * h;
        b.vx *= (1 - 0.6 * h);
        b.vy *= (1 - 0.6 * h);
      }
      b.vx *= (1 - 0.02 * h);
      b.vy *= (1 - 0.005 * h);
      b.angVel *= (1 - 0.4 * h);
    }
    // Springs pull before integration.
    for (const j of this.joints) {
      if (j.kind !== 'spring') continue;
      const pa = anchorOf(j.a, j.ax, j.ay);
      const pb = j.b ? anchorOf(j.b, j.bx, j.by) : { x: j.bx, y: j.by };
      const dx = pb.x - pa.x, dy = pb.y - pa.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const stretch = d - j.rest;
      const fx = (dx / d) * stretch * j.stiff;
      const fy = (dy / d) * stretch * j.stiff;
      applyForceAt(j.a, pa, fx, fy);
      if (j.b) applyForceAt(j.b, pb, -fx, -fy);
    }
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
      // Cap speed so a hard boom can never tunnel a body through the ground.
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2000) { b.vx *= 2000 / sp; b.vy *= 2000 / sp; }
      if (b.angVel > 20) b.angVel = 20;
      if (b.angVel < -20) b.angVel = -20;
    }
    // Positional joints: pins and ropes, several passes for a stiff feel.
    for (let iter = 0; iter < 4; iter++) {
      for (const j of this.joints) {
        if (j.kind === 'spring') continue;
        solveJointPosition(j);
      }
    }
    // Collisions, impulse + positional correction.
    const contacts = findContacts(this.bodies);
    for (let iter = 0; iter < 3; iter++) {
      for (const c of contacts) solveContact(c, iter === 0, this.impacts);
    }
  }
}

function anchorOf(body, ox, oy) {
  if (!body) return { x: ox, y: oy };
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + ox * c - oy * s, y: body.y + ox * s + oy * c };
}

function applyForceAt(body, p, fx, fy) {
  if (!body || body.isStatic) return;
  body.vx += fx * body.invMass;
  body.vy += fy * body.invMass;
  const rx = p.x - body.x, ry = p.y - body.y;
  body.angVel += (rx * fy - ry * fx) * body.invInertia;
}

function solveJointPosition(j) {
  const pa = anchorOf(j.a, j.ax, j.ay);
  const pb = j.b ? anchorOf(j.b, j.bx, j.by) : { x: j.bx, y: j.by };
  let dx = pb.x - pa.x, dy = pb.y - pa.y;
  if (j.kind === 'rope') {
    const d = Math.hypot(dx, dy);
    if (d <= j.max || d === 0) return;
    const slack = d - j.max;
    dx = (dx / d) * slack; dy = (dy / d) * slack;
  }
  const wa = j.a && !j.a.isStatic ? j.a.invMass : 0;
  const wb = j.b && !j.b.isStatic ? j.b.invMass : 0;
  const sum = wa + wb;
  if (sum === 0) return;
  const ka = wa / sum, kb = wb / sum;
  if (j.a && !j.a.isStatic) {
    j.a.x += dx * ka; j.a.y += dy * ka;
    j.a.angle += clamp((j.ax * dy - j.ay * dx) * 0.0004 * ka, -0.02, 0.02);
  }
  if (j.b && !j.b.isStatic) {
    j.b.x -= dx * kb; j.b.y -= dy * kb;
    j.b.angle += clamp((j.bx * dy - j.by * dx) * 0.0004 * kb, -0.02, 0.02);
  }
}

function findContacts(bodies) {
  const out = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let k = i + 1; k < bodies.length; k++) {
      const a = bodies[i], b = bodies[k];
      if (a.isStatic && b.isStatic) continue;
      if (Math.abs(a.x - b.x) > a.r + b.r + 4 || Math.abs(a.y - b.y) > a.r + b.r + 4) continue;
      const c = collidePair(a, b);
      if (c) out.push(c);
    }
  }
  return out;
}

function collidePair(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return circleBox(a, b, false);
  if (a.shape === 'box' && b.shape === 'circle') return circleBox(b, a, true);
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const pen = a.r + b.r - d;
  if (pen <= 0) return null;
  const nx = d === 0 ? 1 : dx / d, ny = d === 0 ? 0 : dy / d;
  return { a, b, nx, ny, pen, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function circleBox(circle, box, swapped) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
  const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
  const cx = clamp(lx, -box.w / 2, box.w / 2);
  const cy = clamp(ly, -box.h / 2, box.h / 2);
  let dx = lx - cx, dy = ly - cy;
  let d = Math.hypot(dx, dy);
  let pen;
  if (d === 0) {
    // Circle centre inside the box: push out along the shallowest axis.
    const px = box.w / 2 - Math.abs(lx), py = box.h / 2 - Math.abs(ly);
    if (px < py) { dx = lx > 0 ? 1 : -1; dy = 0; pen = px + circle.r; }
    else { dx = 0; dy = ly > 0 ? 1 : -1; pen = py + circle.r; }
    d = 1;
  } else {
    pen = circle.r - d;
    if (pen <= 0) return null;
  }
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  // The normal must point from the circle (a) toward the box (b): the
  // opposite of the surface-to-centre direction computed above.
  const nx = -((dx / d) * wc - (dy / d) * ws);
  const ny = -((dx / d) * ws + (dy / d) * wc);
  const contact = {
    a: circle, b: box, nx, ny, pen,
    px: circle.x + nx * circle.r, py: circle.y + ny * circle.r,
  };
  return swapped ? { ...contact, a: box, b: circle, nx: -nx, ny: -ny } : contact;
}

function boxBox(a, b) {
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [];
  for (const box of [a, b]) {
    const c = Math.cos(box.angle), s = Math.sin(box.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestPen = Infinity, bestAxis = null;
  for (const ax of axes) {
    const pa = project(ca, ax.x, ax.y);
    const pb = project(cb, ax.x, ax.y);
    const overlap = Math.min(pa.hi, pb.hi) - Math.max(pa.lo, pb.lo);
    if (overlap <= 0) return null;
    if (overlap < bestPen) { bestPen = overlap; bestAxis = ax; }
  }
  let nx = bestAxis.x, ny = bestAxis.y;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: the middle of the overlapping corners, so a resting box
  // is pushed from underneath itself and not spun by a far-away point.
  const inside = [];
  const inBox = (p, box) => {
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const lx = (p.x - box.x) * c - (p.y - box.y) * s;
    const ly = (p.x - box.x) * s + (p.y - box.y) * c;
    return Math.abs(lx) <= box.w / 2 + 1 && Math.abs(ly) <= box.h / 2 + 1;
  };
  for (const p of ca) if (inBox(p, b)) inside.push(p);
  for (const p of cb) if (inBox(p, a)) inside.push(p);
  let px, py;
  if (inside.length > 0) {
    px = inside.reduce((s, p) => s + p.x, 0) / inside.length;
    py = inside.reduce((s, p) => s + p.y, 0) / inside.length;
  } else {
    px = (a.x + b.x) / 2; py = (a.y + b.y) / 2;
  }
  return { a, b, nx, ny, pen: bestPen, px, py };
}

function solveContact(c, record, impacts) {
  const { a, b } = c;
  const invA = a.invMass, invB = b.invMass;
  const sum = invA + invB;
  if (sum === 0) return;
  // Positional correction first, split by mass.
  const slop = 0.5, corr = Math.max(c.pen - slop, 0) * 0.6 / sum;
  a.x -= c.nx * corr * invA; a.y -= c.ny * corr * invA;
  b.x += c.nx * corr * invB; b.y += c.ny * corr * invB;
  // Velocity impulse at the contact point, with spin.
  const rax = c.px - a.x, ray = c.py - a.y;
  const rbx = c.px - b.x, rby = c.py - b.y;
  const vax = a.vx - a.angVel * ray, vay = a.vy + a.angVel * rax;
  const vbx = b.vx - b.angVel * rby, vby = b.vy + b.angVel * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn < 0) {
    const rest = Math.min(a.restitution, b.restitution);
    const rnA = rax * c.ny - ray * c.nx;
    const rnB = rbx * c.ny - rby * c.nx;
    const eff = sum + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
    const jimp = (-(1 + rest) * vn) / eff;
    const ix = c.nx * jimp, iy = c.ny * jimp;
    a.vx -= ix * invA; a.vy -= iy * invA;
    a.angVel -= (rax * iy - ray * ix) * a.invInertia;
    b.vx += ix * invB; b.vy += iy * invB;
    b.angVel += (rbx * iy - rby * ix) * b.invInertia;
    if (record && -vn > 140) impacts.push({ x: c.px, y: c.py, speed: -vn });
    // Friction, from the velocities after the normal impulse.
    const rvx2 = (b.vx - b.angVel * rby) - (a.vx - a.angVel * ray);
    const rvy2 = (b.vy + b.angVel * rbx) - (a.vy + a.angVel * rax);
    const tx = -c.ny, ty = c.nx;
    const vt = rvx2 * tx + rvy2 * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = clamp(-vt / eff, -Math.abs(jimp) * mu, Math.abs(jimp) * mu);
    const fx = tx * jt, fy = ty * jt;
    a.vx -= fx * invA; a.vy -= fy * invA;
    a.angVel -= (rax * fy - ray * fx) * a.invInertia;
    b.vx += fx * invB; b.vy += fy * invB;
    b.angVel += (rbx * fy - rby * fx) * b.invInertia;
  }
}
