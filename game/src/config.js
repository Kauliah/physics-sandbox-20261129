// Tumbleworks — shared constants, materials, tools and missions.
// One job: the numbers and names every other module reads.

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GRAVITY = 980;
export const MAX_BODIES = 220;

export const MATERIALS = {
  wood:   { color: '#b07a3f', edge: '#7d5426', density: 1.0, restitution: 0.15, friction: 0.55 },
  metal:  { color: '#9aa7b5', edge: '#5f6d7d', density: 2.2, restitution: 0.25, friction: 0.35 },
  stone:  { color: '#8d8d94', edge: '#5c5c63', density: 2.6, restitution: 0.05, friction: 0.8 },
  rubber: { color: '#3e4a5a', edge: '#222b36', density: 0.8, restitution: 0.75, friction: 0.9 },
  crate:  { color: '#c89a4b', edge: '#8a6527', density: 0.7, restitution: 0.2, friction: 0.6 },
  cargo:  { color: '#e8b93c', edge: '#a67c14', density: 1.4, restitution: 0.3, friction: 0.5 },
  balloon:{ color: '#e4576b', edge: '#a92f40', density: 0.05, restitution: 0.4, friction: 0.2 },
};

export const TOOL_DEFS = [
  { id: 'beam',   label: 'Beam',   key: '1', group: 'build' },
  { id: 'box',    label: 'Box',    key: '2', group: 'build' },
  { id: 'ball',   label: 'Ball',   key: '3', group: 'build' },
  { id: 'wheel',  label: 'Wheel',  key: '4', group: 'build' },
  { id: 'rope',   label: 'Rope',   key: '5', group: 'build' },
  { id: 'spring', label: 'Spring', key: '6', group: 'build' },
  { id: 'pin',    label: 'Pin',    key: '7', group: 'build' },
  { id: 'erase',  label: 'Erase',  key: '8', group: 'build' },
  { id: 'crate',  label: 'Crate',  key: 'Q', group: 'spawn' },
  { id: 'boulder',label: 'Boulder',key: 'W', group: 'spawn' },
  { id: 'balloon',label: 'Balloon',key: 'E', group: 'spawn' },
];

export const MISSIONS = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    par: 8,
    brief: 'Build a bridge over the chasm and roll the golden cargo ball to the flag.',
    hint: 'Beams pinned to both banks hold the most weight. Springs sag — use short spans.',
  },
  {
    id: 'tower',
    name: 'Topple the Tower',
    par: 3,
    brief: 'Knock the stone tower down with a boulder. One good shot beats ten weak ones.',
    hint: 'Spawn a boulder high up, or drop one from the crane hook and let gravity work.',
  },
  {
    id: 'capsule',
    name: 'Sky Capsule',
    par: 6,
    brief: 'Lift the capsule to the sky flag. Balloons rise — tie them on and mind the wind.',
    hint: 'Rope a balloon to the capsule. Two balloons lift faster; a spring steadies the sway.',
  },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
