// world.js — what lives in the sandbox: spawning parts, the preset builds
// (tower, bridge, cart, rocket), the wrecking ball, bombs, and the
// "Collapse Test" challenge score. It owns the world state; physics.js
// owns how that state moves.

import {
  addBody, createWorld, makeBody, makeRope, removeBody, removeRope,
  vecLength,
} from './physics.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

/** createSandboxWorld — a fresh world with ground, walls and a starter scene. */
export function createSandboxWorld() {
  const world = createWorld(WORLD_WIDTH, WORLD_HEIGHT);
  // The ground is a fixed body so parts can rest and stack on it.
  addBody(world, makeBody({
    shape: 'box', w: WORLD_WIDTH + 200, h: 64,
    x: WORLD_WIDTH / 2, y: world.groundY + 32,
    material: 'stone', fixed: true, label: 'ground',
  }));
  return world;
}

// ---- Spawning ---------------------------------------------------------------

/** spawnPart — drop one build part at a point, in the player's chosen tool. */
export function spawnPart(world, kind, x, y, angle = 0) {
  let body = null;
  switch (kind) {
    case 'box':
      body = makeBody({ shape: 'box', w: 64, h: 64, x, y, angle, material: 'wood' });
      break;
    case 'ball':
      body = makeBody({ shape: 'circle', r: 30, x, y, material: 'rubber' });
      break;
    case 'plank':
      body = makeBody({ shape: 'box', w: 120, h: 20, x, y, angle, material: 'wood' });
      break;
    case 'metal':
      body = makeBody({ shape: 'box', w: 80, h: 80, x, y, angle, material: 'metal' });
      break;
    case 'stone':
      body = makeBody({ shape: 'box', w: 70, h: 70, x, y, angle, material: 'stone' });
      break;
    case 'wheel':
      body = makeBody({ shape: 'circle', r: 26, x, y, material: 'rubber' });
      break;
    case 'glass':
      body = makeBody({ shape: 'box', w: 56, h: 56, x, y, angle, material: 'glass' });
      break;
    case 'gold':
      body = makeBody({ shape: 'box', w: 44, h: 44, x, y, angle, material: 'gold', label: 'star-block' });
      break;
    case 'bomb':
      body = makeBody({ shape: 'circle', r: 22, x, y, material: 'bomb', label: 'bomb' });
      break;
    default:
      return null;
  }
  return addBody(world, body);
}

// ---- Preset builds ----------------------------------------------------------

/**
 * buildTower — stack a wooden tower with a gold star-block on top. The
 * Collapse Test scores how much of it the player knocks down.
 * Returns the tower bodies so the challenge can track them.
 */
export function buildTower(world, cx, baseY, floors = 5) {
  const tower = [];
  const plankW = 150, plankH = 18, blockW = 34, blockH = 44;
  for (let f = 0; f < floors; f++) {
    const y = baseY - f * (blockH + plankH) - blockH / 2;
    const left = makeBody({ shape: 'box', w: blockW, h: blockH, x: cx - 52, y, material: 'wood' });
    const right = makeBody({ shape: 'box', w: blockW, h: blockH, x: cx + 52, y, material: 'wood' });
    addBody(world, left); addBody(world, right);
    tower.push(left, right);
    const plank = makeBody({
      shape: 'box', w: plankW, h: plankH,
      x: cx, y: y - blockH / 2 - plankH / 2, material: 'wood',
    });
    addBody(world, plank);
    tower.push(plank);
  }
  const star = makeBody({
    shape: 'box', w: 46, h: 46, x: cx,
    y: baseY - floors * (blockH + plankH) - 24, material: 'gold', label: 'star-block',
  });
  addBody(world, star);
  tower.push(star);
  return tower;
}

/** buildBridge — a plank bridge between two stone pillars, for rope tests. */
export function buildBridge(world, x0, x1, y) {
  const built = [];
  const pillarL = makeBody({ shape: 'box', w: 50, h: 190, x: x0, y: y + 80, material: 'stone', fixed: false });
  const pillarR = makeBody({ shape: 'box', w: 50, h: 190, x: x1, y: y + 80, material: 'stone', fixed: false });
  addBody(world, pillarL); addBody(world, pillarR);
  built.push(pillarL, pillarR);
  const span = x1 - x0 - 50;
  const count = Math.max(3, Math.round(span / 62));
  // A fixed scaffold beam under the deck, so the planks rest as a real
  // bridge instead of raining down between the pillars.
  const beam = makeBody({
    shape: 'box', w: span + 60, h: 14, x: (x0 + x1) / 2, y: y + 8,
    material: 'metal', fixed: true, label: 'beam',
  });
  addBody(world, beam);
  built.push(beam);
  for (let i = 0; i < count; i++) {
    const plank = makeBody({
      shape: 'box', w: 64, h: 16,
      x: x0 + 25 + (span * (i + 0.5)) / count, y,
      material: 'wood',
    });
    addBody(world, plank);
    built.push(plank);
  }
  return built;
}

/**
 * buildCart — a little two-wheel cart the player can push, roll down a
 * ramp, or launch. Wheels are real circles; the body is a wooden crate.
 */
export function buildCart(world, x, y) {
  const built = [];
  const crate = makeBody({ shape: 'box', w: 110, h: 56, x, y: y - 46, material: 'wood' });
  const wheelL = makeBody({ shape: 'circle', r: 24, x: x - 38, y, material: 'rubber' });
  const wheelR = makeBody({ shape: 'circle', r: 24, x: x + 38, y, material: 'rubber' });
  addBody(world, crate); addBody(world, wheelL); addBody(world, wheelR);
  built.push(crate, wheelL, wheelR);
  return built;
}

/** buildRamp — a fixed tilted plank to roll things down. */
export function buildRamp(world, x, y, angle) {
  const ramp = makeBody({
    shape: 'box', w: 300, h: 22, x, y, angle,
    material: 'metal', fixed: true, label: 'ramp',
  });
  return addBody(world, ramp);
}

// ---- Wrecking ball ----------------------------------------------------------

/**
 * summonWreckingBall — hang a heavy steel ball from a crane arm at the top
 * of the screen. `pull` sets how far back the ball starts, so the first
 * swing already has momentum. Returns { ball, rope }.
 */
export function summonWreckingBall(world, anchorX, anchorY, pull = 260) {
  const ball = makeBody({
    shape: 'circle', r: 42, x: anchorX - pull, y: anchorY + 180,
    material: 'metal', label: 'wrecking-ball',
  });
  addBody(world, ball);
  const rope = makeRope(world, {
    anchor: { x: anchorX, y: anchorY },
    attachBody: ball, segments: 12, kind: 'crane',
  });
  return { ball, rope };
}

/** releaseWreckingBall — cut the crane rope; the ball drops free. */
export function releaseWreckingBall(world, wreckingBall) {
  if (!wreckingBall) return;
  removeRope(world, wreckingBall.rope);
}

/** removeWreckingBall — take the ball and its rope out of the world. */
export function removeWreckingBall(world, wreckingBall) {
  if (!wreckingBall) return;
  removeRope(world, wreckingBall.rope);
  removeBody(world, wreckingBall.ball);
}

// ---- Bombs ------------------------------------------------------------------

/**
 * detonateBomb — a radial blast: every body near the bomb is shoved away
 * from the centre, with a burst of particles and a flash. Returns the
 * bodies that were hit, for the score.
 */
export function detonateBomb(world, bomb, onBlast) {
  const RADIUS = 260, POWER = 90000;
  const hit = [];
  for (const body of [...world.bodies]) {
    if (body.fixed || body === bomb) continue;
    const dx = body.x - bomb.x, dy = body.y - bomb.y;
    const dist = vecLength({ x: dx, y: dy }) || 1;
    if (dist > RADIUS) continue;
    const falloff = 1 - dist / RADIUS;
    const push = (POWER * falloff) / Math.max(body.mass, 0.4);
    body.vx += (dx / dist) * push * 0.016;
    body.vy += (dy / dist) * push * 0.016 - 260 * falloff;
    body.angVel += (Math.random() - 0.5) * 14 * falloff;
    body.sleeping = false; body.sleepTimer = 0;
    hit.push(body);
  }
  removeBody(world, bomb);
  if (onBlast) onBlast(bomb.x, bomb.y, RADIUS);
  return hit;
}

// ---- Collapse Test challenge ------------------------------------------------

/**
 * startCollapseTest — snapshot the tower's heights; the score is the share
 * of tower parts that have fallen or moved far from where they started.
 */
export function startCollapseTest(towerParts) {
  return {
    startTime: 0,
    parts: towerParts.map((b) => ({ body: b, x: b.x, y: b.y })),
    finished: false,
  };
}

/** collapseScore — 0..100: how much of the tower has been knocked down. */
export function collapseScore(test) {
  if (!test || test.parts.length === 0) return 0;
  let fallen = 0;
  for (const p of test.parts) {
    if (p.body.dead) { fallen++; continue; }
    const moved = Math.hypot(p.body.x - p.x, p.body.y - p.y);
    const dropped = p.body.y - p.y;
    if (moved > 90 || dropped > 70 || Math.abs(p.body.angle) > 0.9) fallen++;
  }
  return Math.round((fallen / test.parts.length) * 100);
}

/** countStandingParts — tower parts still roughly where they started. */
export function countStandingParts(test) {
  if (!test) return 0;
  let standing = 0;
  for (const p of test.parts) {
    if (p.body.dead) continue;
    if (Math.hypot(p.body.x - p.x, p.body.y - p.y) < 60) standing++;
  }
  return standing;
}

// ---- Cleanup ----------------------------------------------------------------

/** clearDynamicBodies — remove everything the player built, keep the ground. */
export function clearDynamicBodies(world) {
  for (const body of [...world.bodies]) {
    if (!body.fixed) removeBody(world, body);
  }
  world.ropes.length = 0;
  world.particles.length = 0;
  world.impacts.length = 0;
}

/** countParts — how many buildable parts are in the world right now. */
export function countParts(world) {
  return world.bodies.filter((b) => !b.fixed).length;
}
