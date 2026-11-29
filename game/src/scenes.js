// scenes.js — the demo scenes the game can open with, chosen by the
// ?scene= query parameter. They exist so a screenshot (or a first-time
// player) immediately sees a sandbox in motion: a tower mid-collapse, a
// half-built bridge, a cart rolling down a ramp. Every scene is built with
// the same spawn functions the player uses — nothing is faked.

import { addBody, makeBody } from './physics.js';
import {
  buildBridge, buildCart, buildRamp, buildTower, spawnPart,
  summonWreckingBall, startCollapseTest,
} from './world.js';

/**
 * applyScene — build the named scene into the world. Returns a small
 * description the main loop uses (e.g. the collapse test to track).
 * Unknown names fall back to 'play'.
 */
export function applyScene(world, tools, sceneName) {
  switch (sceneName) {
    case 'tower-collapse': return sceneTowerCollapse(world, tools);
    case 'build': return sceneBuild(world, tools);
    case 'flight': return sceneFlight(world, tools);
    case 'play':
    default: return scenePlay(world, tools);
  }
}

/**
 * sceneTowerCollapse — the cover shot: a tall wooden tower with its gold
 * star-block, and a wrecking ball already swinging in from the left.
 * The ball is released with momentum so the tower starts falling within
 * about a second of load.
 */
function sceneTowerCollapse(world, tools) {
  const tower = buildTower(world, 700, world.groundY, 6);
  tools.collapseTest = { ...startCollapseTest(tower), active: true };
  // A second, smaller tower for depth.
  buildTower(world, 980, world.groundY, 3);
  // Loose balls and planks mid-air so the scene reads as "in motion".
  const ball1 = spawnPart(world, 'ball', 420, 300);
  if (ball1) { ball1.vx = 260; ball1.vy = -80; }
  const ball2 = spawnPart(world, 'ball', 520, 180);
  if (ball2) { ball2.vx = 200; ball2.vy = 40; }
  const plank = spawnPart(world, 'plank', 560, 420, 0.7);
  if (plank) { plank.vx = 180; plank.angVel = 2.2; }
  // The crane ball, pulled far back so the swing is dramatic.
  tools.wreckingBall = summonWreckingBall(world, 420, 0, 300);
  tools.wreckingBall.ball.vx = 120;
  tools.hint = 'Wrecking Ball vs Tower — the Collapse Test is live!';
  return { name: 'tower-collapse' };
}

/**
 * sceneBuild — a half-built structure: bridge pillars, stacked crates, a
 * cart, and loose parts waiting to be placed. The toolbar is the hero
 * here: the shot shows building, not just breaking.
 */
function sceneBuild(world, tools) {
  buildBridge(world, 380, 820, 430);
  buildTower(world, 1010, world.groundY, 3);
  buildCart(world, 220, world.groundY - 24);
  // A neat row of spare parts on the ground, like a builder's palette.
  spawnPart(world, 'box', 150, world.groundY - 32);
  spawnPart(world, 'plank', 150, world.groundY - 90, 0.12);
  spawnPart(world, 'metal', 240, world.groundY - 40);
  spawnPart(world, 'stone', 320, world.groundY - 35);
  spawnPart(world, 'glass', 1120, world.groundY - 28);
  spawnPart(world, 'ball', 1180, world.groundY - 30);
  tools.activeTool = 'plank';
  tools.hint = 'Build mode: pick a part from the toolbar and place it!';
  return { name: 'build' };
}

/**
 * sceneFlight — a cart launched off a ramp, mid-air with its wheels
 * spinning, plus a ball arcing over the tower. Motion + height.
 */
function sceneFlight(world, tools) {
  buildRamp(world, 330, 480, -0.42);
  const cart = buildCart(world, 330, 430);
  for (const part of cart) {
    part.vx = 620; part.vy = -420;
    part.angVel = 1.5;
  }
  buildTower(world, 880, world.groundY, 4);
  const ball = spawnPart(world, 'ball', 620, 200);
  if (ball) { ball.vx = 420; ball.vy = -160; }
  const plank = spawnPart(world, 'plank', 700, 260, 0.9);
  if (plank) { plank.vx = 380; plank.angVel = 3; }
  tools.hint = 'The cart is flying! Grab it mid-air and throw it back.';
  return { name: 'flight' };
}

/**
 * scenePlay — the default opening: a modest tower, a cart, and a few
 * loose parts, so a new player sees what to do in the first seconds.
 */
function scenePlay(world, tools) {
  buildTower(world, 640, world.groundY, 4);
  buildCart(world, 260, world.groundY - 24);
  spawnPart(world, 'ball', 950, world.groundY - 30);
  spawnPart(world, 'ball', 1010, world.groundY - 30);
  spawnPart(world, 'box', 1080, world.groundY - 32);
  // A fixed platform floating top-right, to drop things from.
  const shelf = makeBody({
    shape: 'box', w: 220, h: 18, x: 1050, y: 220,
    material: 'metal', fixed: true, label: 'shelf',
  });
  addBody(world, shelf);
  spawnPart(world, 'plank', 1050, 190, 0.05);
  tools.hint = 'Drag parts, drop them, smash the tower — it is your sandbox!';
  return { name: 'play' };
}
