// Tumbleworks — everything the player sees: sky, terrain, materials with
// texture, joints, force effects, particles and the title / win banners.
// One job: draw the world state onto the canvas, nothing else.

import { WORLD_W, WORLD_H, MATERIALS } from './config.js';
import { GROUND_Y, CHASM, FLAG_BRIDGE, FLAG_SKY } from './world.js';

export function createParticles() {
  return [];
}

export function burst(particles, x, y, n, color, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80,
      life: 0.5 + Math.random() * 0.6, max: 1.1, color,
      r: 2 + Math.random() * 4,
    });
  }
}

export function confetti(particles, x, y) {
  const colors = ['#e8b93c', '#e4576b', '#4fae62', '#4a90d9', '#f28c2e'];
  for (let i = 0; i < 90; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 300, y: y - Math.random() * 120,
      vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 160,
      life: 1.2 + Math.random(), max: 2.2,
      color: colors[i % colors.length], r: 3 + Math.random() * 3,
    });
  }
}

function drawSky(ctx, world, t) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#7ec3ee');
  g.addColorStop(0.55, '#bfe3f7');
  g.addColorStop(1, '#f6e8c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Sun with a soft halo.
  ctx.save();
  ctx.fillStyle = '#ffd94d';
  ctx.shadowColor = '#ffd94d';
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of world.scenery.clouds) {
    const cx = ((c.x + t * c.v) % (WORLD_W + 200)) - 100;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 34 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling green hills behind the playfield.
  ctx.fillStyle = '#8fbf7a';
  for (const h of world.scenery.hills) {
    ctx.beginPath();
    ctx.arc(h.x, GROUND_Y + 90, h.r, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#79ab66';
  ctx.beginPath();
  ctx.arc(700, GROUND_Y + 110, 320, Math.PI, 0);
  ctx.fill();
}

function drawGround(ctx) {
  // Dirt body with a grassy top edge.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
  ctx.fillStyle = '#5a3c22';
  for (let x = 0; x < WORLD_W; x += 46) {
    ctx.fillRect(x + 12, GROUND_Y + 26, 20, 8);
    ctx.fillRect(x + 30, GROUND_Y + 58, 14, 7);
  }
  ctx.fillStyle = '#57a047';
  ctx.fillRect(0, GROUND_Y - 6, CHASM.x0, 14);
  ctx.fillRect(CHASM.x1, GROUND_Y - 6, WORLD_W - CHASM.x1, 14);
  // Chasm walls: warn the player the drop is real.
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(CHASM.x0 - 6, GROUND_Y, 6, 90);
  ctx.fillRect(CHASM.x1, GROUND_Y, 6, 90);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(CHASM.x0, GROUND_Y + 90, CHASM.x1 - CHASM.x0, WORLD_H - GROUND_Y - 90);
  // Chasm floor, deep down.
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(CHASM.x0 - 20, 748, CHASM.x1 - CHASM.x0 + 40, 14);
}

function drawFlag(ctx, x, y, color, label) {
  ctx.save();
  ctx.strokeStyle = '#5b4632';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 74);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 74);
  ctx.lineTo(x + 44, y - 62);
  ctx.lineTo(x, y - 50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + 22);
  ctx.restore();
}

function woodGrain(ctx, b) {
  ctx.strokeStyle = 'rgba(90,55,15,0.55)';
  ctx.lineWidth = 1.5;
  const step = 16;
  for (let y = -b.h / 2 + 6; y < b.h / 2 - 2; y += step) {
    ctx.beginPath();
    ctx.moveTo(-b.w / 2 + 4, y);
    ctx.bezierCurveTo(-b.w / 4, y + 3, b.w / 4, y - 3, b.w / 2 - 4, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,55,15,0.8)';
  ctx.beginPath(); ctx.arc(-b.w / 2 + 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.w / 2 - 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawBody(ctx, b) {
  const m = MATERIALS[b.material] || MATERIALS.wood;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = m.color;
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2;
  if (b.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (b.tag === 'wheel' || b.material === 'rubber') {
      ctx.fillStyle = '#d7dee8';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#222b36';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * b.r * 0.4, Math.sin(a) * b.r * 0.4);
        ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
      }
      ctx.stroke();
    } else if (b.tag === 'balloon') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.22, b.r * 0.34, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = m.edge;
      ctx.beginPath(); ctx.moveTo(0, b.r); ctx.lineTo(0, b.r + 14); ctx.stroke();
    } else {
      // A spin marker so rolling reads on screen.
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.8, 0); ctx.stroke();
    }
    if (b.tag === 'cargo' || b.tag === 'capsule') {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(b.r)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.tag === 'cargo' ? '★' : '▲', 0, 1);
    }
  } else {
    ctx.beginPath();
    ctx.rect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.fill();
    ctx.stroke();
    if (b.material === 'wood') woodGrain(ctx, b);
    if (b.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-b.w / 2 + 6, -b.h / 2 + 5, b.w - 12, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(-b.w / 2 + 6, b.h / 2 - 10, b.w - 12, 4);
    }
    if (b.material === 'crate') {
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2); ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2); ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
    }
    if (b.material === 'metal') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 3, b.w - 8, 3);
    }
  }
  ctx.restore();
}

function jointAnchor(j, side) {
  const body = side === 'a' ? j.a : j.b;
  const ox = side === 'a' ? j.ax : j.bx;
  const oy = side === 'a' ? j.ay : j.by;
  if (!body) return { x: ox, y: oy };
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + ox * c - oy * s, y: body.y + ox * s + oy * c };
}

function drawJoints(ctx, world) {
  for (const j of world.physics.joints) {
    const pa = jointAnchor(j, 'a');
    const pb = jointAnchor(j, 'b');
    if (j.kind === 'rope') {
      ctx.strokeStyle = '#7a5a33';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y);
      const sag = Math.min(18, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.08);
      ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
      ctx.stroke();
    } else if (j.kind === 'spring') {
      ctx.strokeStyle = '#c94f6d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = pa.x + (pb.x - pa.x) * t;
        const y = pa.y + (pb.y - pa.y) * t + (i % 2 === 0 ? 0 : 7) * (i > 0 && i < segs ? 1 : 0);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (j.kind === 'pin') {
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8b93c';
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGhost(ctx, ghost, dragLine) {
  if (dragLine) {
    ctx.save();
    ctx.strokeStyle = 'rgba(43,43,51,0.7)';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dragLine.x0, dragLine.y0); ctx.lineTo(dragLine.x1, dragLine.y1); ctx.stroke();
    ctx.setLineDash([]);
    const len = Math.hypot(dragLine.x1 - dragLine.x0, dragLine.y1 - dragLine.y0);
    ctx.fillStyle = '#2b2b33';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${Math.round(len)}px`, dragLine.x1 + 8, dragLine.y1 - 8);
    ctx.restore();
  }
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ghost.ok === false ? '#d94f4f' : '#4fae62';
  ctx.strokeStyle = '#2b2b33';
  ctx.lineWidth = 2;
  ctx.translate(ghost.x, ghost.y);
  if (ghost.kind === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, ghost.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.rotate(ghost.angle || 0);
    ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
  }
  ctx.restore();
}

function drawParticles(ctx, particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, world, view) {
  const t = world.physics.time;
  drawSky(ctx, world, t);
  drawGround(ctx);
  drawFlag(ctx, FLAG_BRIDGE.x, FLAG_BRIDGE.y, '#e8b93c', 'FLAG');
  drawFlag(ctx, FLAG_SKY.x, FLAG_SKY.y, '#4fae62', 'SKY FLAG');

  // Wind streaks when the wind is on.
  if (world.physics.windOn) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 120 + i * 90;
      const x = ((t * 260 + i * 260) % (WORLD_W + 200)) - 100;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 70, y); ctx.stroke();
    }
    ctx.restore();
  }

  for (const b of world.physics.bodies) {
    if (b.tag === 'ground' || b.tag === 'wall' || b.tag === 'pit') continue;
    drawBody(ctx, b);
  }
  drawJoints(ctx, world);
  drawGhost(ctx, view.ghost, view.dragLine);
  drawParticles(ctx, view.particles, view.dt);

  // Explosion rings, fading.
  for (const ring of view.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.life / ring.max);
    ctx.strokeStyle = '#ff9d2e';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (view.showTitle) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,26,40,0.55)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('TUMBLEWORKS', WORLD_W / 2, 250);
    ctx.font = '28px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('a physics sandbox — build it, break it, beat it', WORLD_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Drag beams, stack crates, rope balloons — then finish all three missions.', WORLD_W / 2, 350);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Click anywhere to start building', WORLD_W / 2, 410);
    ctx.restore();
  }

  if (view.banner) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,26,40,0.82)';
    const w = 560, h = 150;
    ctx.fillRect(WORLD_W / 2 - w / 2, 150, w, h);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.strokeRect(WORLD_W / 2 - w / 2, 150, w, h);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(view.banner.title, WORLD_W / 2, 205);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText(view.banner.sub, WORLD_W / 2, 245);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(view.banner.stars, WORLD_W / 2, 282);
    ctx.restore();
  }
}
