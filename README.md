# physics-sandbox-01-entry

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bangfadli121-arch/physics-sandbox-01-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bangfadli121-arch/physics-sandbox-01-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Physics Sandbox — a 2D physics playground in the browser. Build towers, bridges and carts from wooden boxes, planks, rubber balls, wheels, metal and stone, tie parts together with rope, then knock it all down with a swinging wrecking ball or a bomb. A custom-built physics engine (gravity, collisions, friction, stacking, rope chains) powers it all, with a Collapse Test challenge that scores how much of your tower you can bring down.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — everything is static files under `game/`.

## How to play

- **Build tools (toolbar or keys 1–0):** Grab, Box, Plank, Ball, Wheel, Metal, Stone, Glass, Rope, Bomb, Eraser.
- **Drag** parts with the mouse to move and fling them. **R** rotates the next part 45°. **Space** pauses.
- **Demo buttons:** Tower (build a tower + start the Collapse Test), Wrecking Ball (swing the crane ball), Cart & Ramp, Bridge, Clear All.
- **Gravity** cycles Moon → Earth → Heavy. **Collapse Test** scores 0–100% of the tower knocked down; 80%+ clears it.

## Layout

- `game/index.html` — page, toolbar and HUD.
- `game/src/physics.js` — the 2D rigid-body engine (circles, boxes, SAT, ropes).
- `game/src/world.js` — spawning, preset builds, wrecking ball, bombs, challenge score.
- `game/src/render.js` — sky, ground, textured materials, particles, banners.
- `game/src/tools.js` — toolbar tools, drag/rotate/erase, demo buttons.
- `game/src/input.js` — mouse + keyboard mapping.
- `game/src/scenes.js` — demo scenes (`?scene=tower-collapse|build|flight|play`).
- `game/src/particles.js` — dust, splinters, blasts, confetti.
- `game/src/audio.js` — synthesised WebAudio thuds, clacks, booms and chimes.
- `game/src/main.js` — bootstrap and game loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=muhammad-fadli&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
