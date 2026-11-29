// Tumbleworks — deterministic screenshot scenes: the same query always
// builds the same picture. One job: stage each named shot, then freeze it.

import { mulberry32 } from './config.js';
import { makeBox, makeCircle } from './physics.js';
import { resetMission, buildTower, spawnBalloon } from './world.js';
import { beamBetween } from './tools.js';
import { burst, confetti } from './render.js';

// Run the world forward n fixed steps without rendering between them.
export function stepN(world, n) {
  for (let i = 0; i < n; i++) world.physics.step(1 / 60);
}

function plankBridge(world) {
  // A real bridge: three flat beams spanning the chasm, pinned at both ends.
  const p = world.physics;
  const spans = [[545, 640], [640, 730], [730, 795]];
  const beams = [];
  for (const [x0, x1] of spans) {
    const b = beamBetween(world, x0, 632, x1, 632);
    if (!b) continue;
    p.pinToWorld(b, x0, 632);
    p.pinToWorld(b, x1, 632);
    beams.push(b);
  }
  const crate = makeBox(700, 596, 52, 52, 'crate', { tag: 'prop' });
  p.add(crate);
  const ball = makeCircle(580, 596, 22, 'rubber');
  ball.vx = 130;
  p.add(ball);
  return { beams, crate, ball };
}

export function applyShot(world, view, name, seed) {
  const rng = mulberry32(seed || 7);
  view.showTitle = false;
  view.banner = null;
  view.paused = false;

  if (name === 'start') {
    resetMission(world, 'bridge');
    view.showTitle = true;
    // A tidy little starter build behind the title: a small tower and a ball.
    const p = world.physics;
    p.add(makeBox(1050, 618, 64, 44, 'wood'));
    p.add(makeBox(1050, 574, 64, 44, 'wood'));
    p.add(makeCircle(1050, 530, 22, 'rubber'));
    p.add(makeBox(180, 618, 90, 44, 'crate', { tag: 'prop' }));
    return;
  }

  if (name === 'play') {
    resetMission(world, 'bridge');
    plankBridge(world);
    // A wheel vehicle rolling in from the left, a balloon overhead.
    const wheel1 = makeCircle(300, 610, 26, 'rubber', { tag: 'wheel' });
    const wheel2 = makeCircle(380, 610, 26, 'rubber', { tag: 'wheel' });
    const chassis = makeBox(340, 580, 120, 16, 'metal');
    world.physics.add(wheel1);
    world.physics.add(wheel2);
    world.physics.add(chassis);
    world.physics.pinBodies(chassis, 300, 580, wheel1, 300, 610);
    world.physics.pinBodies(chassis, 380, 580, wheel2, 380, 610);
    wheel1.vx = 160; wheel2.vx = 160; chassis.vx = 160;
    spawnBalloon(world, 950, 300);
    stepN(world, 45);
    return;
  }

  if (name === 'collapse') {
    resetMission(world, 'tower');
    // A boulder arcs in from the left and the tower is already coming down.
    const boulder = makeCircle(420, 300, 34, 'stone', { tag: 'boulder' });
    boulder.vx = 520; boulder.vy = 60;
    world.physics.add(boulder);
    stepN(world, 55);
    world.physics.explode(860, 520, 200, 9000);
    burst(view.particles, 860, 520, 26, '#ff9d2e', 320);
    burst(view.particles, 860, 520, 18, '#8d8d94', 220);
    stepN(world, 22);
    return;
  }

  if (name === 'end') {
    resetMission(world, 'capsule');
    // Capsule already at the sky flag, balloons tied on, confetti falling.
    const cap = world.capsule;
    cap.x = 1090; cap.y = 150; cap.vx = 0; cap.vy = 0;
    const bal1 = spawnBalloon(world, 1040, 90);
    const bal2 = spawnBalloon(world, 1140, 90);
    world.physics.addRope(cap, cap.x - 10, cap.y - 20, bal1, bal1.x, bal1.y + 20);
    world.physics.addRope(cap, cap.x + 10, cap.y - 20, bal2, bal2.x, bal2.y + 20);
    // A finished bridge below with the cargo ball past the flag.
    plankBridge(world);
    if (world.cargoBall) { world.cargoBall.x = 940; world.cargoBall.y = 610; }
    confetti(view.particles, 1090, 150);
    view.banner = {
      title: 'MISSION COMPLETE!',
      sub: 'Sky Capsule reached the flag — 3 stars, 1,840 points',
      stars: '★ ★ ★',
    };
    stepN(world, 12);
    return;
  }

  // Unknown shot name: plain sandbox.
  resetMission(world, 'bridge');
}
