// Tumbleworks — missions: what counts as a win, and how many stars it earns.
// One job: read the world, decide the mission state, keep the score.

import { MISSIONS, clamp } from './config.js';
import { FLAG_BRIDGE, FLAG_SKY, GROUND_Y } from './world.js';

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

export function checkMission(world) {
  if (!world.mission || world.won) return null;
  const elapsed = world.physics.time - world.startedAt;

  if (world.mission === 'bridge') {
    const ball = world.cargoBall;
    if (ball && ball.x > FLAG_BRIDGE.x - 40 && ball.y < GROUND_Y + 10) {
      return finishMission(world, elapsed);
    }
  }
  if (world.mission === 'tower') {
    const blocks = world.towerBlocks;
    if (blocks.length > 0) {
      let toppled = 0;
      for (const b of blocks) {
        const moved = Math.hypot(b.x - b.startX, b.y - b.startY);
        if (moved > 55 || Math.abs(b.angle) > 0.9) toppled++;
      }
      if (toppled / blocks.length >= 0.7) return finishMission(world, elapsed);
    }
  }
  if (world.mission === 'capsule') {
    const cap = world.capsule;
    if (cap && Math.hypot(cap.x - FLAG_SKY.x, cap.y - FLAG_SKY.y) < 70) {
      return finishMission(world, elapsed);
    }
  }
  return null;
}

function finishMission(world, elapsed) {
  world.won = true;
  world.wonAt = world.physics.time;
  const def = missionById(world.mission);
  const parts = world.partsUsed;
  const stars = parts <= def.par ? 3 : parts <= def.par + 6 ? 2 : 1;
  const score = Math.max(100, 1000 + stars * 500 - parts * 25 - Math.floor(elapsed) * 2);
  return { mission: world.mission, stars, parts, elapsed, score };
}

export function missionProgress(world) {
  if (!world.mission) return '';
  if (world.mission === 'bridge') {
    const ball = world.cargoBall;
    if (!ball) return '';
    const pct = clamp(Math.round(((ball.x - 420) / (FLAG_BRIDGE.x - 420)) * 100), 0, 100);
    return `Cargo ${pct}% to the flag`;
  }
  if (world.mission === 'tower') {
    const blocks = world.towerBlocks;
    if (!blocks.length) return '';
    let toppled = 0;
    for (const b of blocks) {
      if (Math.hypot(b.x - b.startX, b.y - b.startY) > 55 || Math.abs(b.angle) > 0.9) toppled++;
    }
    return `Tower down: ${toppled}/${blocks.length} blocks`;
  }
  if (world.mission === 'capsule') {
    const cap = world.capsule;
    if (!cap) return '';
    const d = Math.round(Math.hypot(cap.x - FLAG_SKY.x, cap.y - FLAG_SKY.y));
    return `Capsule ${d}px from the sky flag`;
  }
  return '';
}
