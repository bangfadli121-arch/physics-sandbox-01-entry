// main.js — bootstrap and game loop for Physics Sandbox.
// Wires the world, the toolbar, input, sound, particles and the HUD
// together, then runs the fixed-step simulation and draws every frame.

import { GRAVITY_DEFAULT, stepWorld } from './physics.js';
import { createSandboxWorld, countParts, collapseScore } from './world.js';
import { drawScene } from './render.js';
import {
  makeParticleSystem, spawnImpactDust, spawnSplinters, updateParticles,
} from './particles.js';
import {
  makeSoundEngine, unlockAudio, playThud, playClack,
} from './audio.js';
import {
  createToolState, selectTool, ghostForTool, handlePointerDown,
  handlePointerMove, handlePointerUp, updateTools, demoTower,
  demoWreckingBall, demoCart, demoBridge, demoClear, celebrateCollapse,
  TOOL_DEFS,
} from './tools.js';
import { applyScene } from './scenes.js';
import { bindPointerInput, bindKeyboardShortcuts, fitCanvasToWindow } from './input.js';

const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;

// Collect page errors for headless play-testing (read by the CDP driver).
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
const GRAVITY_STEPS = [700, 1400, 2400]; // Moon, Earth, Jupiter-ish
const GRAVITY_NAMES = ['Moon 0.5x', 'Earth 1x', 'Heavy 1.7x'];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_WIDTH;
canvas.height = WORLD_HEIGHT;

const world = createSandboxWorld();
const tools = createToolState();
const particles = makeParticleSystem();
const sound = makeSoundEngine();

let gravityIndex = 1;
let shake = 0; // screen-shake magnitude, decays every frame
let lastImpactAt = 0;

// ---- Scene ---------------------------------------------------------------

const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene') || 'play';
applyScene(world, tools, sceneName);

// ---- Toolbar (DOM) ---------------------------------------------------------

const toolbar = document.getElementById('toolbar');
const toolButtons = [];
for (const def of TOOL_DEFS) {
  const btn = document.createElement('button');
  btn.className = 'tool-btn';
  btn.dataset.tool = def.id;
  btn.type = 'button';
  btn.innerHTML = `<span class="tool-icon">${toolIcon(def.id)}</span><span class="tool-label">${def.label}</span>`;
  btn.title = def.hint;
  btn.addEventListener('click', () => {
    unlockAudio(sound);
    selectTool(tools, def.id, toolButtons);
    updateHud();
  });
  toolbar.appendChild(btn);
  toolButtons.push(btn);
}
selectTool(tools, sceneName === 'build' ? 'plank' : 'grab', toolButtons);

/** toolIcon — a tiny inline glyph per tool (no image files needed). */
function toolIcon(id) {
  const icons = {
    grab: '✋', box: '▣', plank: '▬', ball: '●', wheel: '◉',
    metal: '▦', stone: '◆', glass: '◇', rope: '〰', bomb: '💣', erase: '⌫',
  };
  return icons[id] || '•';
}

// ---- HUD -------------------------------------------------------------------

const hudParts = document.getElementById('hud-parts');
const hudScore = document.getElementById('hud-score');
const hudHint = document.getElementById('hud-hint');
const btnPause = document.getElementById('btn-pause');
const btnGravity = document.getElementById('btn-gravity');
const btnSound = document.getElementById('btn-sound');
const btnTower = document.getElementById('btn-tower');
const btnBall = document.getElementById('btn-ball');
const btnCart = document.getElementById('btn-cart');
const btnBridge = document.getElementById('btn-bridge');
const btnClear = document.getElementById('btn-clear');

function updateHud() {
  hudParts.textContent = `${countParts(world)} parts`;
  hudHint.textContent = tools.hint;
  btnPause.textContent = world.paused ? '▶ Play' : '⏸ Pause';
  btnGravity.textContent = `🌍 ${GRAVITY_NAMES[gravityIndex]}`;
  btnSound.textContent = sound.enabled ? '🔊 Sound on' : '🔇 Muted';
  const score = tools.collapseTest ? tools.collapseScore : null;
  hudScore.textContent = score === null ? 'Collapse: —' : `Collapse: ${score}%`;
  hudScore.classList.toggle('hot', score !== null && score >= 80);
}

btnPause.addEventListener('click', () => { togglePause(); });
btnGravity.addEventListener('click', () => { cycleGravity(); });
btnSound.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  if (sound.enabled) unlockAudio(sound);
  updateHud();
});
btnTower.addEventListener('click', () => { unlockAudio(sound); demoTower(world, tools); updateHud(); });
btnBall.addEventListener('click', () => { unlockAudio(sound); demoWreckingBall(world, tools); updateHud(); });
btnCart.addEventListener('click', () => { unlockAudio(sound); demoCart(world, tools); updateHud(); });
btnBridge.addEventListener('click', () => { unlockAudio(sound); demoBridge(world, tools); updateHud(); });
btnClear.addEventListener('click', () => { unlockAudio(sound); demoClear(world, tools); updateHud(); });

function togglePause() {
  world.paused = !world.paused;
  updateHud();
}

function cycleGravity() {
  gravityIndex = (gravityIndex + 1) % GRAVITY_STEPS.length;
  world.gravity = GRAVITY_STEPS[gravityIndex];
  for (const body of world.bodies) { body.sleeping = false; body.sleepTimer = 0; }
  tools.hint = `Gravity: ${GRAVITY_NAMES[gravityIndex]} — everything feels it!`;
  updateHud();
}

// ---- Input -----------------------------------------------------------------

bindPointerInput(canvas, {
  onDown(x, y) {
    unlockAudio(sound);
    tools.mouse.down = true;
    handlePointerDown(world, tools, particles, sound, x, y);
    updateHud();
  },
  onMove(x, y) { tools.mouse.seen = true; handlePointerMove(world, tools, x, y); },
  onUp(x, y) { tools.mouse.down = false; handlePointerUp(world, tools, sound, x, y); updateHud(); },
});

bindKeyboardShortcuts({
  onTool(id) { selectTool(tools, id, toolButtons); updateHud(); },
  onRotate() {
    tools.placeAngle += Math.PI / 4;
    tools.hint = 'Rotated 45° — click to place at this angle.';
    updateHud();
  },
  onPause() { togglePause(); },
  onClear() { demoClear(world, tools); updateHud(); },
  onTower() { demoTower(world, tools); updateHud(); },
  onWreckingBall() { demoWreckingBall(world, tools); updateHud(); },
  onGravityCycle() { cycleGravity(); },
  onMute() { sound.enabled = !sound.enabled; updateHud(); },
});

// ---- Impact feedback -------------------------------------------------------

function handleImpacts() {
  for (const impact of world.impacts) {
    if (impact.at <= lastImpactAt) continue;
    if (impact.speed > 420) {
      playThud(sound, impact.speed);
      spawnImpactDust(particles, impact.x, impact.y, impact.speed);
      shake = Math.min(10, shake + impact.speed / 160);
      if (impact.speed > 700) spawnSplinters(particles, impact.x, impact.y, 5);
    } else if (impact.speed > 180) {
      playClack(sound);
      spawnImpactDust(particles, impact.x, impact.y, impact.speed);
    }
  }
  if (world.impacts.length > 0) lastImpactAt = world.impacts[world.impacts.length - 1].at;
  // Collapse test: celebrate the first time the tower is 80% down.
  if (tools.collapseTest && tools.collapseTest.active) {
    tools.collapseScore = collapseScore(tools.collapseTest);
    if (tools.collapseScore >= 80) celebrateCollapse(world, tools, particles, sound);
  }
}

// ---- Main loop ---------------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const dt = world.slowMotion ? rawDt * 0.45 : rawDt;

  stepWorld(world, dt);
  updateTools(world, tools, particles, sound, dt);
  updateParticles(particles, dt);
  handleImpacts();

  // Draw, with screen shake while things are smashing.
  ctx.save();
  if (shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.86;
  } else {
    shake = 0;
  }
  const placeGhost = ghostForTool(tools);
  const ghost = tools.mouse.seen && placeGhost && tools.activeTool !== 'grab' && tools.activeTool !== 'erase' && tools.activeTool !== 'rope'
    ? { ...placeGhost, x: tools.mouse.x, y: tools.mouse.y }
    : null;
  const grabLine = tools.grabbedBody
    ? { fromX: tools.mouse.x, fromY: tools.mouse.y, toX: tools.grabbedBody.x, toY: tools.grabbedBody.y }
    : null;
  drawScene(ctx, world, null, {
    ghost,
    grabLine,
    collapseTest: tools.collapseTest,
    collapseScore: tools.collapseScore,
  });
  ctx.restore();

  updateHud();
  requestAnimationFrame(frame);
}

function resize() {
  fitCanvasToWindow(canvas, WORLD_WIDTH, WORLD_HEIGHT);
}
window.addEventListener('resize', resize);
resize();
updateHud();
requestAnimationFrame(frame);

// Expose a tiny debug hook for play-testing (not used by the game itself).
window.__sandbox = { world, tools, particles, GRAVITY_DEFAULT };
