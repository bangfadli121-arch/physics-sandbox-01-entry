// render.js — everything the player sees: sky, hills, ground, textured
// materials, ropes, particles, the placement ghost and the challenge
// banner. The DOM toolbar lives in index.html; this file draws the canvas.

import { boxCorners } from './physics.js';

/** Material palettes: base fill, edge, and detail colours per material. */
const MATERIAL_STYLE = {
  wood:   { fill: '#b07a3e', dark: '#8a5a2b', light: '#d09a58', edge: '#6e4520' },
  metal:  { fill: '#8d9aa8', dark: '#5f6d7d', light: '#c3cfdb', edge: '#46525e' },
  stone:  { fill: '#9a938a', dark: '#6f6862', light: '#c2bbb2', edge: '#57504a' },
  rubber: { fill: '#3e4a5a', dark: '#2a3340', light: '#5d6f85', edge: '#1d242e' },
  glass:  { fill: '#a8d8e8', dark: '#6fb3c9', light: '#e2f4fa', edge: '#4d8ea3' },
  bomb:   { fill: '#2b2b33', dark: '#17171c', light: '#55555f', edge: '#000000' },
  gold:   { fill: '#ffd23e', dark: '#d9a400', light: '#ffe98a', edge: '#a67c00' },
};

/** drawScene — one full frame: background, bodies, ropes, particles, ghost. */
export function drawScene(ctx, world, view, options) {
  const W = world.width, H = world.height;
  ctx.save();
  drawSky(ctx, W, H, world.time);
  drawHills(ctx, W, H);
  drawGround(ctx, world, W, H);
  drawCrane(ctx, world);
  for (const rope of world.ropes) drawRope(ctx, rope);
  for (const body of world.bodies) {
    if (body.label === 'ground') continue;
    drawBody(ctx, body, world.time);
  }
  drawParticles(ctx, world.particles);
  if (options.ghost) drawGhost(ctx, options.ghost);
  if (options.grabLine) drawGrabLine(ctx, options.grabLine);
  drawChallengeBanner(ctx, world, options);
  ctx.restore();
}

function drawSky(ctx, W, H, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#a8d8f5');
  sky.addColorStop(0.8, '#d9ecf7');
  sky.addColorStop(1, '#f7ecd2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun with a soft halo, top-left.
  const sunX = 1080, sunY = 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
  halo.addColorStop(0, 'rgba(255, 236, 160, 0.9)');
  halo.addColorStop(1, 'rgba(255, 236, 160, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, Math.PI * 2); ctx.fill();
  // Slow-drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const drift = (time * 6) % 1400;
  drawCloud(ctx, 180 + drift * 0.4 - 200, 90, 1);
  drawCloud(ctx, 560 + drift * 0.3 - 160, 150, 0.7);
  drawCloud(ctx, 900 + drift * 0.5 - 260, 60, 0.85);
}

function drawCloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.arc(26, -8, 30, 0, Math.PI * 2);
  ctx.arc(56, 0, 24, 0, Math.PI * 2);
  ctx.arc(28, 10, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHills(ctx, W, H) {
  ctx.fillStyle = '#8fbf7f';
  ctx.beginPath();
  ctx.moveTo(0, H - 64);
  ctx.quadraticCurveTo(220, H - 190, 480, H - 90);
  ctx.quadraticCurveTo(760, H - 200, 1040, H - 100);
  ctx.quadraticCurveTo(1180, H - 140, W, H - 90);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7cb06e';
  ctx.beginPath();
  ctx.moveTo(0, H - 64);
  ctx.quadraticCurveTo(320, H - 130, 640, H - 70);
  ctx.quadraticCurveTo(960, H - 130, W, H - 80);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  // A few simple trees on the back hill.
  drawTree(ctx, 90, H - 108);
  drawTree(ctx, 1150, H - 118);
  drawTree(ctx, 1210, H - 100);
}

function drawTree(ctx, x, y) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 4, y, 8, 26);
  ctx.fillStyle = '#4e9e4e';
  ctx.beginPath(); ctx.arc(x, y - 8, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#63b863';
  ctx.beginPath(); ctx.arc(x - 8, y - 16, 13, 0, Math.PI * 2); ctx.fill();
}

function drawGround(ctx, world, W, H) {
  const gy = world.groundY;
  const soil = ctx.createLinearGradient(0, gy, 0, H);
  soil.addColorStop(0, '#8a6a45');
  soil.addColorStop(0.25, '#75573a');
  soil.addColorStop(1, '#5d4229');
  ctx.fillStyle = soil;
  ctx.fillRect(0, gy, W, H - gy);
  // Grass strip on top.
  ctx.fillStyle = '#58a34e';
  ctx.fillRect(0, gy, W, 12);
  ctx.fillStyle = '#6cbb5f';
  ctx.fillRect(0, gy, W, 4);
  // Grass tufts.
  ctx.strokeStyle = '#4c8f43';
  ctx.lineWidth = 2;
  for (let x = 14; x < W; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, gy + 2); ctx.lineTo(x - 4, gy - 8);
    ctx.moveTo(x + 8, gy + 2); ctx.lineTo(x + 12, gy - 7);
    ctx.stroke();
  }
  // Soil speckles.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 137) % W, y = gy + 22 + ((i * 53) % 36);
    ctx.fillRect(x, y, 5, 3);
  }
}

function drawCrane(ctx, world) {
  // The crane arm the wrecking ball hangs from, when one exists.
  const rope = world.ropes.find((r) => r.kind === 'crane');
  if (!rope) return;
  const ax = rope.anchor.x, ay = rope.anchor.y;
  ctx.save();
  ctx.strokeStyle = '#e8a13a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - 130, 0); ctx.lineTo(ax, 0); ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#c77f1e';
  ctx.fillRect(ax - 140, 0, 150, 10);
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath(); ctx.arc(ax, ay, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(ax, ay, 4, 0, Math.PI * 2); ctx.fill();
  // Crane cab.
  ctx.fillStyle = '#e8a13a';
  ctx.fillRect(ax - 168, 0, 44, 34);
  ctx.fillStyle = '#bfe3f5';
  ctx.fillRect(ax - 160, 6, 28, 18);
  ctx.restore();
}

/** drawBody — one part, with its material texture and a soft shadow. */
export function drawBody(ctx, body, time) {
  const style = MATERIAL_STYLE[body.material] || MATERIAL_STYLE.wood;
  ctx.save();
  // Soft ellipse shadow on the ground.
  const groundY = 656;
  const heightAbove = Math.max(0, groundY - body.y);
  if (heightAbove < 260) {
    const alpha = 0.22 * (1 - heightAbove / 260);
    ctx.fillStyle = `rgba(40, 30, 10, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(body.x, groundY + 4, (body.shape === 'circle' ? body.r : body.w / 2) * 0.9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    drawCircleBody(ctx, body, style, time);
  } else {
    drawBoxBody(ctx, body, style);
  }
  ctx.restore();
  // The gold star-block gets a star drawn on top, unrotated text-free.
  if (body.label === 'star-block') drawStarOnBody(ctx, body);
}

function drawCircleBody(ctx, body, style, time) {
  const r = body.r;
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  grad.addColorStop(0, style.light);
  grad.addColorStop(0.65, style.fill);
  grad.addColorStop(1, style.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = style.edge;
  ctx.stroke();
  if (body.material === 'rubber') {
    // Wheel hub + spokes, so spin is visible.
    ctx.fillStyle = style.light;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32);
      ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
  } else if (body.label === 'wrecking-ball') {
    // Steel ball: rivets + a chain link at the top.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = style.dark;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (body.material === 'bomb') {
    // Fuse + spark.
    ctx.strokeStyle = '#8a6a45';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(6, -r - 12, 14, -r - 10); ctx.stroke();
    const flicker = 3 + Math.sin(time * 22) * 1.5;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(14, -r - 10, flicker + 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(14, -r - 10, flicker, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.25, 0, Math.PI * 2); ctx.fill();
  } else {
    // Rubber ball highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoxBody(ctx, body, style) {
  const w = body.w, h = body.h;
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, style.light);
  grad.addColorStop(0.5, style.fill);
  grad.addColorStop(1, style.dark);
  ctx.fillStyle = grad;
  roundRect(ctx, -w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = style.edge;
  ctx.stroke();
  if (body.material === 'wood') {
    // Grain lines + nail heads.
    ctx.strokeStyle = 'rgba(110, 69, 32, 0.55)';
    ctx.lineWidth = 1.5;
    const lines = Math.max(1, Math.floor(h / 14));
    for (let i = 1; i <= lines; i++) {
      const y = -h / 2 + (h * i) / (lines + 1);
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, y);
      ctx.bezierCurveTo(-w / 6, y + 3, w / 6, y - 3, w / 2 - 6, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath(); ctx.arc(-w / 2 + 8, -h / 2 + 8, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w / 2 - 8, h / 2 - 8, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (body.material === 'metal') {
    // Rivets in the corners + a brushed band.
    ctx.fillStyle = style.light;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc((x * w) / 2 - x * 8, (y * h) / 2 - y * 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 6);
  } else if (body.material === 'stone') {
    // Speckles.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const n = Math.floor((w * h) / 900);
    for (let i = 0; i < n; i++) {
      const x = ((i * 47) % Math.max(1, w - 12)) - w / 2 + 6;
      const y = ((i * 31) % Math.max(1, h - 12)) - h / 2 + 6;
      ctx.fillRect(x, y, 4, 3);
    }
  } else if (body.material === 'glass') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, h / 2 - 6);
    ctx.lineTo(-w / 2 + 16, -h / 2 + 6);
    ctx.lineTo(-w / 2 + 24, -h / 2 + 6);
    ctx.lineTo(-w / 2 + 14, h / 2 - 6);
    ctx.closePath(); ctx.fill();
  } else if (body.material === 'gold') {
    ctx.strokeStyle = style.dark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
  }
}

function drawStarOnBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.fillStyle = '#fff7cc';
  ctx.strokeStyle = '#a67c00';
  ctx.lineWidth = 1.5;
  const r = 13;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** drawRope — a chain of segments, sagging naturally. */
function drawRope(ctx, rope) {
  const pts = rope.points;
  ctx.save();
  ctx.strokeStyle = rope.kind === 'crane' ? '#3a3a3a' : '#a9743f';
  ctx.lineWidth = rope.kind === 'crane' ? 5 : 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();
}

/** drawParticles — dust, shards, flames, smoke and flashes. */
function drawParticles(ctx, particles) {
  for (const p of particles) {
    const t = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.4));
    if (p.kind === 'flash') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'shard') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle || 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + (1 - t) * 0.8), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * t + 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

/** drawGhost — the translucent preview of the part about to be placed. */
function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle || 0);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2b6cb0';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ghost.shape === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, ghost.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
  }
  ctx.restore();
}

/** drawGrabLine — the spring line from the mouse to a grabbed body. */
function drawGrabLine(ctx, line) {
  ctx.save();
  ctx.strokeStyle = 'rgba(43, 108, 176, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(line.fromX, line.fromY);
  ctx.lineTo(line.toX, line.toY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath(); ctx.arc(line.fromX, line.fromY, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** drawChallengeBanner — the Collapse Test progress, drawn on the canvas. */
function drawChallengeBanner(ctx, world, options) {
  const test = options.collapseTest;
  if (!test || !test.active) return;
  const score = options.collapseScore || 0;
  const x = 20, y = world.height - 118, w = 300, h = 62;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 28, 40, 0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('COLLAPSE TEST', x + 14, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${score}% down`, x + 14, y + 42);
  // Progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + 130, y + 32, 150, 12, 6);
  ctx.fill();
  ctx.fillStyle = score >= 80 ? '#4ecb71' : '#ff9d2e';
  roundRect(ctx, x + 130, y + 32, Math.max(12, 150 * (score / 100)), 12, 6);
  ctx.fill();
  if (score >= 80) {
    ctx.fillStyle = '#4ecb71';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('TOWER DOWN!', x + 130, y + 58);
  }
  ctx.restore();
}

/** drawAimHint — small hint text under the toolbar area (first seconds). */
export function drawHintText(ctx, text, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 28, 40, 0.75)';
  ctx.font = '14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  roundRect(ctx, (1280 - w) / 2, y, w, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, y + 15);
  ctx.restore();
}
