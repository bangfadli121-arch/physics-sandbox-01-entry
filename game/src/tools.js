// tools.js — the build toolbar: which tool is active, what each tool does
// on click / drag, and the demo buttons (Tower, Wrecking Ball, Cart,
// Collapse Test, Clear). The DOM buttons live in index.html; this file
// wires them to the world.

import { makeBody, addBody, removeBody, removeRope } from './physics.js';
import {
  buildBridge, buildCart, buildRamp, buildTower, clearDynamicBodies,
  detonateBomb, spawnPart, startCollapseTest, summonWreckingBall,
  removeWreckingBall, countParts,
} from './world.js';
import { spawnBlast, spawnConfetti } from './particles.js';
import { playBoom, playChime, playPop } from './audio.js';

/** TOOL_DEFS — every build tool: id, label, hint, and part it spawns. */
export const TOOL_DEFS = [
  { id: 'grab',   label: 'Grab',   hint: 'Drag parts around, fling them!' },
  { id: 'box',    label: 'Box',    hint: 'Click to drop a wooden box' },
  { id: 'plank',  label: 'Plank',  hint: 'Click to drop a wooden plank (R rotates)' },
  { id: 'ball',   label: 'Ball',   hint: 'Click to drop a bouncy rubber ball' },
  { id: 'wheel',  label: 'Wheel',  hint: 'Click to drop a wheel — roll a cart!' },
  { id: 'metal',  label: 'Metal',  hint: 'Click to drop a heavy metal block' },
  { id: 'stone',  label: 'Stone',  hint: 'Click to drop a heavy stone block' },
  { id: 'glass',  label: 'Glass',  hint: 'Click to drop fragile glass (breaks!)' },
  { id: 'rope',   label: 'Rope',   hint: 'Drag from one part to another to tie them' },
  { id: 'bomb',   label: 'Bomb',   hint: 'Click to plant a bomb — it blows in 1.2s' },
  { id: 'erase',  label: 'Erase',  hint: 'Click a part to remove it' },
];

/** createToolState — the toolbar + demo state the main loop reads. */
export function createToolState() {
  return {
    activeTool: 'grab',
    placeAngle: 0,
    wreckingBall: null,
    collapseTest: null,
    collapseScore: 0,
    challengeCleared: false,
    bombs: [], // { body, fuse }
    mouse: { x: 0, y: 0, down: false, seen: false },
    grabbedBody: null,
    grabOffset: { x: 0, y: 0 },
    ropeStart: null,
    hint: 'Pick a tool, then click the sky to build!',
    hintUntil: 0,
  };
}

/** selectTool — switch the active tool and update the toolbar buttons. */
export function selectTool(tools, toolId, buttons) {
  tools.activeTool = toolId;
  const def = TOOL_DEFS.find((d) => d.id === toolId);
  if (def) tools.hint = def.hint;
  if (buttons) {
    for (const btn of buttons) {
      btn.classList.toggle('active', btn.dataset.tool === toolId);
    }
  }
}

/** ghostForTool — the preview shape shown under the cursor while placing. */
export function ghostForTool(tools) {
  const angle = tools.placeAngle;
  switch (tools.activeTool) {
    case 'box': return { shape: 'box', w: 64, h: 64, angle };
    case 'plank': return { shape: 'box', w: 120, h: 20, angle };
    case 'ball': return { shape: 'circle', r: 30 };
    case 'wheel': return { shape: 'circle', r: 26 };
    case 'metal': return { shape: 'box', w: 80, h: 80, angle };
    case 'stone': return { shape: 'box', w: 70, h: 70, angle };
    case 'glass': return { shape: 'box', w: 56, h: 56, angle };
    default: return null;
  }
}

/** findBodyAt — topmost dynamic body under a point (for grab / erase). */
export function findBodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed || b.label === 'ground') continue;
    if (bodyContainsPoint(b, x, y)) return b;
  }
  return null;
}

export function bodyContainsPoint(body, x, y) {
  if (body.shape === 'circle') {
    const dx = x - body.x, dy = y - body.y;
    return dx * dx + dy * dy <= body.r * body.r;
  }
  const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
  const dx = x - body.x, dy = y - body.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}

/**
 * handlePointerDown — a click or drag start in the world. Spawns parts,
 * grabs bodies, plants bombs, starts a rope, or erases — by active tool.
 */
export function handlePointerDown(world, tools, particles, sound, x, y) {
  const tool = tools.activeTool;
  if (tool === 'grab') {
    const body = findBodyAt(world, x, y);
    if (body) {
      tools.grabbedBody = body;
      body.grabbed = true;
      body.sleeping = false; body.sleepTimer = 0;
      body.vx = 0; body.vy = 0; body.angVel = 0;
      tools.grabOffset = { x: body.x - x, y: body.y - y };
    }
    return;
  }
  if (tool === 'erase') {
    const body = findBodyAt(world, x, y);
    if (body) {
      // Cut any rope attached to it, then remove it.
      for (const rope of [...world.ropes]) {
        if (rope.attachBody === body) removeRope(world, rope);
      }
      removeBody(world, body);
      playPop(sound);
    }
    return;
  }
  if (tool === 'rope') {
    const body = findBodyAt(world, x, y);
    if (body) tools.ropeStart = { body, x, y };
    return;
  }
  if (tool === 'bomb') {
    const bomb = spawnPart(world, 'bomb', x, y);
    if (bomb) {
      tools.bombs.push({ body: bomb, fuse: 1.2 });
      playPop(sound);
    }
    return;
  }
  const part = spawnPart(world, tool, x, y, tools.placeAngle);
  if (part) playPop(sound);
}

/** handlePointerMove — drag a grabbed body, or aim a rope. */
export function handlePointerMove(world, tools, x, y) {
  tools.mouse.x = x; tools.mouse.y = y;
  if (tools.grabbedBody) {
    const body = tools.grabbedBody;
    const targetX = x + tools.grabOffset.x;
    const targetY = y + tools.grabOffset.y;
    // Spring the body toward the cursor: strong, but still physical.
    body.vx = (targetX - body.x) * 18;
    body.vy = (targetY - body.y) * 18;
    body.x += body.vx * 0.016;
    body.y += body.vy * 0.016;
    body.angVel *= 0.9;
  }
}

/** handlePointerUp — release a grab, or finish tying a rope. */
export function handlePointerUp(world, tools, sound, x, y) {
  if (tools.grabbedBody) {
    const body = tools.grabbedBody;
    body.grabbed = false;
    // Fling: keep the last drag velocity so throws work.
    tools.grabbedBody = null;
    return;
  }
  if (tools.ropeStart) {
    const from = tools.ropeStart;
    const to = findBodyAt(world, x, y);
    if (to && to !== from.body) tieBodiesWithRope(world, from.body, to);
    tools.ropeStart = null;
  }
}

/** tieBodiesWithRope — hang a rope between two bodies' centres. */
export function tieBodiesWithRope(world, a, b) {
  // A rope needs a fixed anchor; use a's position as a floating anchor
  // that follows a, and glue the end to b. For the sandbox this reads as
  // a tether: a carries b around. The anchor object is live: updateTools
  // moves it to a's position every frame.
  const anchor = { x: a.x, y: a.y };
  const rope = {
    points: [],
    segmentLength: 0,
    anchor,
    attachBody: b,
    kind: 'tether',
    followBody: a,
  };
  const segments = 8;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    rope.points.push({
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
      px: a.x + (b.x - a.x) * t, py: a.y + (b.y - a.y) * t,
      pinned: i === 0,
    });
  }
  rope.segmentLength = Math.hypot(b.x - a.x, b.y - a.y) / segments;
  world.ropes.push(rope);
  return rope;
}

/** updateTools — fuses, tether anchors, and the collapse score, per frame. */
export function updateTools(world, tools, particles, sound, dt) {
  // Bomb fuses tick down, then blow.
  for (let i = tools.bombs.length - 1; i >= 0; i--) {
    const bomb = tools.bombs[i];
    if (bomb.body.dead) { tools.bombs.splice(i, 1); continue; }
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) {
      tools.bombs.splice(i, 1);
      const hit = detonateBomb(world, bomb.body, (x, y, r) => spawnBlast(particles, x, y, r));
      playBoom(sound);
      if (hit.length > 0) tools.hint = `BOOM! ${hit.length} parts sent flying!`;
    }
  }
  // Tether anchors follow their body.
  for (const rope of world.ropes) {
    if (rope.followBody) {
      rope.anchor.x = rope.followBody.x;
      rope.anchor.y = rope.followBody.y;
    }
  }
  // The live collapse score is recomputed by the main loop (it needs the
  // scorer from world.js); this function only handles fuses and tethers.
}

// ---- Demo buttons -----------------------------------------------------------

/** demoTower — clear the world and stack a fresh tower + gold star. */
export function demoTower(world, tools) {
  clearDynamicBodies(world);
  tools.wreckingBall = null;
  const tower = buildTower(world, 640, world.groundY, 5);
  tools.collapseTest = { ...startCollapseTest(tower), active: true };
  tools.collapseScore = 0;
  tools.challengeCleared = false;
  tools.hint = 'Tower built! Now smash it — try the Wrecking Ball.';
  return tower;
}

/** demoWreckingBall — swing the crane ball at whatever stands. */
export function demoWreckingBall(world, tools) {
  if (tools.wreckingBall) removeWreckingBall(world, tools.wreckingBall);
  tools.wreckingBall = summonWreckingBall(world, 300, 0, 300);
  tools.hint = 'Wrecking Ball incoming! Watch the tower fall.';
  return tools.wreckingBall;
}

/** demoCart — a cart on a ramp, ready to roll. */
export function demoCart(world, tools) {
  clearDynamicBodies(world);
  tools.wreckingBall = null;
  buildRamp(world, 300, 470, -0.42);
  const cart = buildCart(world, 300, 400);
  tools.hint = 'Cart on the ramp — grab it and give it a push!';
  return cart;
}

/** demoBridge — pillars + planks, ready for a rope. */
export function demoBridge(world, tools) {
  clearDynamicBodies(world);
  tools.wreckingBall = null;
  const bridge = buildBridge(world, 420, 860, 420);
  tools.hint = 'Bridge built! Drop balls on it — or tie it with Rope.';
  return bridge;
}

/** demoClear — empty the sandbox (ground stays). */
export function demoClear(world, tools) {
  clearDynamicBodies(world);
  tools.wreckingBall = null;
  tools.collapseTest = null;
  tools.collapseScore = 0;
  tools.challengeCleared = false;
  tools.hint = 'Clean slate. Build something wild!';
}

/** celebrateCollapse — confetti + chime the first time the tower falls. */
export function celebrateCollapse(world, tools, particles, sound) {
  if (tools.challengeCleared) return;
  tools.challengeCleared = true;
  spawnConfetti(particles, 640, 260);
  playChime(sound);
  tools.hint = 'TOWER DOWN! You cleared the Collapse Test!';
}

/** refreshCollapseScore — recompute the live score (called from main). */
export function refreshCollapseScore(tools, collapseScoreFn) {
  if (!tools.collapseTest) return 0;
  tools.collapseScore = collapseScoreFn(tools.collapseTest);
  return tools.collapseScore;
}

export { countParts };
