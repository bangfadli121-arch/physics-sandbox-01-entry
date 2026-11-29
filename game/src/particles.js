// particles.js — dust, splinters, sparks and blast flashes. Purely visual:
// particles never affect the physics, they just make impacts read true.

/** makeParticleSystem — a small pool of short-lived visual particles. */
export function makeParticleSystem() {
  return { list: [] };
}

const PARTICLE_COLORS = {
  dust: ['#cbb89a', '#b8a888', '#d8cbb2'],
  wood: ['#a9743f', '#8a5a2b', '#c08b4d', '#6e4520'],
  spark: ['#ffd76a', '#ff9d2e', '#fff3b0', '#ff6b2e'],
  smoke: ['#9a9a9a', '#7d7d7d', '#b5b5b5'],
  confetti: ['#ff5d5d', '#ffd23e', '#4ecb71', '#4ea8ff', '#c26bff'],
};

/** spawnImpactDust — a puff where two parts collided hard. */
export function spawnImpactDust(system, x, y, speed, material = 'wood') {
  const count = Math.min(14, 3 + Math.floor(speed / 60));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = 40 + Math.random() * Math.min(260, speed * 0.5);
    system.list.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - 60,
      life: 0.45 + Math.random() * 0.4,
      age: 0,
      size: 2 + Math.random() * 4,
      color: pickColor(material === 'metal' ? 'spark' : 'dust'),
      gravity: 500,
      kind: 'dust',
    });
  }
}

/** spawnSplinters — wooden shards when a plank takes a heavy hit. */
export function spawnSplinters(system, x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = 120 + Math.random() * 260;
    system.list.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - 140,
      life: 0.6 + Math.random() * 0.5,
      age: 0,
      size: 3 + Math.random() * 5,
      color: pickColor('wood'),
      gravity: 1400,
      kind: 'shard',
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 18,
    });
  }
}

/** spawnBlast — the fireball + smoke of a bomb going off. */
export function spawnBlast(system, x, y, radius) {
  for (let i = 0; i < 26; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = 60 + Math.random() * 420;
    system.list.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power,
      life: 0.35 + Math.random() * 0.45,
      age: 0,
      size: 4 + Math.random() * 9,
      color: pickColor('spark'),
      gravity: -160,
      kind: 'flame',
    });
  }
  for (let i = 0; i < 14; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = 30 + Math.random() * 120;
    system.list.push({
      x: x + Math.cos(angle) * radius * 0.4,
      y: y + Math.sin(angle) * radius * 0.4,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - 40,
      life: 0.9 + Math.random() * 0.8,
      age: 0,
      size: 8 + Math.random() * 14,
      color: pickColor('smoke'),
      gravity: -60,
      kind: 'smoke',
    });
  }
  // The white flash ring.
  system.list.push({
    x, y, vx: 0, vy: 0, life: 0.28, age: 0,
    size: radius, color: '#fff6d8', gravity: 0, kind: 'flash',
  });
}

/** spawnConfetti — celebration when the Collapse Test is cleared. */
export function spawnConfetti(system, x, y) {
  for (let i = 0; i < 60; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
    const power = 200 + Math.random() * 420;
    system.list.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power,
      life: 1.4 + Math.random() * 0.8,
      age: 0,
      size: 3 + Math.random() * 4,
      color: pickColor('confetti'),
      gravity: 620,
      kind: 'shard',
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 22,
    });
  }
}

function pickColor(kind) {
  const palette = PARTICLE_COLORS[kind] || PARTICLE_COLORS.dust;
  return palette[Math.floor(Math.random() * palette.length)];
}

/** updateParticles — age every particle, drop the dead ones. */
export function updateParticles(system, dt) {
  const list = system.list;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    if (p.age >= p.life) { list.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    p.vx *= (1 - 0.6 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.spin !== undefined) p.angle += p.spin * dt;
  }
  if (list.length > 500) list.splice(0, list.length - 500);
}
