// Tumbleworks — the playfield: ground, chasm, tower, flags and spawn helpers.
// One job: build the static scene and the props each mission starts with.

import { WORLD_W, WORLD_H, mulberry32 } from './config.js';
import { PhysicsWorld, makeBox, makeCircle } from './physics.js';

export const GROUND_Y = 640;
export const CHASM = { x0: 560, x1: 780 };
export const FLAG_BRIDGE = { x: 900, y: GROUND_Y };
export const FLAG_SKY = { x: 1090, y: 150 };
export const TOWER_BASE = { x: 880, y: GROUND_Y };

export function buildWorld() {
  const physics = new PhysicsWorld();
  const statics = [];

  const ground = (x, y, w, h, tag = 'ground') => {
    const b = makeBox(x, y, w, h, 'stone', { isStatic: true, tag });
    b.material = 'stone';
    physics.add(b);
    statics.push(b);
    return b;
  };

  // Left bank, right bank, and the chasm between them.
  ground(CHASM.x0 / 2 - 40, GROUND_Y + 40, CHASM.x0 + 80, 80);
  ground((CHASM.x1 + WORLD_W) / 2 + 40, GROUND_Y + 40, WORLD_W - CHASM.x1 + 80, 80);
  // Chasm floor, far below, so a failed bridge really falls.
  ground((CHASM.x0 + CHASM.x1) / 2, 760, CHASM.x1 - CHASM.x0 + 60, 60, 'pit');
  // Walls and ceiling keep parts on the table.
  ground(-20, WORLD_H / 2, 40, WORLD_H * 2, 'wall');
  ground(WORLD_W + 20, WORLD_H / 2, 40, WORLD_H * 2, 'wall');

  // A wooden crane hook on the right bank: a handy anchor for ropes.
  const hook = makeBox(980, 120, 90, 16, 'metal', { isStatic: true, tag: 'hook' });
  physics.add(hook);
  statics.push(hook);
  const post = makeBox(1020, 200, 16, 180, 'metal', { isStatic: true, tag: 'hook' });
  physics.add(post);
  statics.push(post);

  const world = {
    physics,
    statics,
    scenery: makeScenery(),
    mission: null,
    towerBlocks: [],
    cargoBall: null,
    capsule: null,
    partsUsed: 0,
    startedAt: 0,
    won: false,
    wonAt: 0,
  };
  return world;
}

function makeScenery() {
  const rng = mulberry32(20261129);
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    clouds.push({ x: rng() * WORLD_W, y: 40 + rng() * 130, s: 0.7 + rng() * 0.9, v: 4 + rng() * 6 });
  }
  const hills = [];
  for (let i = 0; i < 5; i++) {
    hills.push({ x: i * 300 - 60, r: 180 + rng() * 120 });
  }
  return { clouds, hills };
}

export function resetMission(world, missionId) {
  world.physics.clearDynamic();
  world.joints = world.physics.joints;
  world.towerBlocks = [];
  world.cargoBall = null;
  world.capsule = null;
  world.partsUsed = 0;
  world.won = false;
  world.wonAt = 0;
  world.startedAt = world.physics.time;
  world.mission = missionId;

  if (missionId === 'bridge') {
    // Cargo ball waits on the left bank; the flag waits on the right.
    world.cargoBall = makeCircle(420, GROUND_Y - 24, 24, 'cargo', { tag: 'cargo' });
    world.physics.add(world.cargoBall);
    // A few starter planks so the player is building, not staring.
    const plank = makeBox(500, GROUND_Y - 10, 110, 14, 'wood', { angle: 0 });
    world.physics.add(plank);
  }
  if (missionId === 'tower') {
    buildTower(world);
  }
  if (missionId === 'capsule') {
    world.capsule = makeCircle(300, GROUND_Y - 24, 26, 'cargo', { tag: 'capsule' });
    world.physics.add(world.capsule);
    const crate = makeBox(200, GROUND_Y - 26, 52, 52, 'crate', { tag: 'prop' });
    world.physics.add(crate);
  }
  return world;
}

export function buildTower(world) {
  const levels = 6;
  for (let lvl = 0; lvl < levels; lvl++) {
    const y = GROUND_Y - 22 - lvl * 44;
    const w = lvl < 2 ? 3 : 2;
    for (let i = 0; i < w; i++) {
      const x = TOWER_BASE.x + (i - (w - 1) / 2) * 92;
      const block = makeBox(x, y, 88, 40, 'stone', { tag: 'tower' });
      world.physics.add(block);
      world.towerBlocks.push(block);
    }
    if (lvl % 2 === 1) {
      const cap = makeBox(TOWER_BASE.x, y - 32, 200, 14, 'wood', { tag: 'tower' });
      world.physics.add(cap);
      world.towerBlocks.push(cap);
    }
  }
}

export function spawnCrate(world, x, y) {
  const b = makeBox(x, y, 52, 52, 'crate', { tag: 'prop' });
  world.physics.add(b);
  world.partsUsed++;
  return b;
}

export function spawnBoulder(world, x, y) {
  const b = makeCircle(x, y, 34, 'stone', { tag: 'boulder' });
  b.vx = 0;
  world.physics.add(b);
  world.partsUsed++;
  return b;
}

export function spawnBalloon(world, x, y) {
  const b = makeCircle(x, y, 26, 'balloon', { tag: 'balloon', buoyancy: true });
  world.physics.add(b);
  world.partsUsed++;
  return b;
}
