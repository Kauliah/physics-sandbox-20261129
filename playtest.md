# Tumbleworks — playtest log

Run: Sun 29 Nov 2026, headless Chromium (chromium-1255), `node serve.ts` on :8080,
viewport 1280x720, harness `/tmp/tumble-shot.js` (Playwright, throwaway).

## Results (final run, after the circle-box normal fix)

- Console errors: 0. Page errors: 0. Failed requests: 0.
- Network requests: 55, all `http://localhost:8080/...` (index.html + 9 local
  ES modules, no external origin). No request leaves the machine.
- FPS: 58–61 in live play.
- Load: title screen shows, mission defaults to "Bridge the Gap".
- Click dismisses the title. Toolbar Ball button (real click) places a ball;
  debug-handle spawns of box / ball / crate appear and settle on the ground
  (resting y 555–633, none lost through the floor).
- Boom at (900, 400): explosion particles + ring, bodies thrown, none tunnels
  out of the world (speed cap 2000 px/s + y > 900 cleanup).
- Tower mission: boulder dropped on the tower → "Tower down: 16/17 blocks",
  mission won, score 2467, banner shown.
- Bridge mission: cargo ball moved past the flag → mission won, banner shown,
  total score 4967.
- Capsule mission: verified via the `?shot=end` staged scene (capsule at the
  sky flag, balloons roped on, confetti, banner) and by the HUD progress text
  "Capsule 19px from the sky flag".

## Bug found and fixed during testing

- Circle-vs-box collision normal pointed the wrong way (box→circle instead of
  circle→box), so balls and boxes fell straight through the ground and the
  plank slid off into the chasm. Fixed in `game/src/physics.js` (normal flip),
  plus box-box contact now uses the overlapping corners instead of the
  centres' midpoint, and friction now uses post-impulse velocities.
  Re-tested: cargo ball rests at y=616, plank stays at (500, 633).

## Screenshots

- `1-play.jpg` — bridge built across the chasm, cargo ball + wheel vehicle on
  it, balloon at the crane hook, toolbar + HUD visible.
- `2-start.jpg` — title screen over a starter build.
- `3-collapse.jpg` — stone tower mid-collapse after the boulder hit + boom.
- `4-end.jpg` — "MISSION COMPLETE!" banner, capsule at the sky flag with two
  balloons and confetti, finished bridge below.
- All 1280x720 JPEG, each under 256 KiB, real renders of the game.
