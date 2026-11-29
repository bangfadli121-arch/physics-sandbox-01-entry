// physics.js — the 2D rigid-body engine of Physics Sandbox.
// Everything here is written for this game: circles and boxes (oriented
// rectangles) with gravity, SAT collision, friction, restitution, stable
// stacking, sleeping, and point-mass rope chains for the wrecking ball.
// No external engine is used, so every behaviour below is ours to tune.

export const GRAVITY_DEFAULT = 1400; // px / s^2, tuned for a 1280x720 world

/** Small 2D vector helpers. Kept tiny so the hot loop stays readable. */
export function vec2(x = 0, y = 0) { return { x, y }; }
export function vecAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vecSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vecScale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vecDot(a, b) { return a.x * b.x + a.y * b.y; }
export function vecCross(a, b) { return a.x * b.y - a.y * b.x; }
export function vecLength(a) { return Math.hypot(a.x, a.y); }
export function vecNormalize(a) {
  const l = vecLength(a) || 1;
  return { x: a.x / l, y: a.y / l };
}
export function vecRotate(a, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}
export function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

/**
 * makeBody — one physical part. `shape` is 'circle' ({r}) or 'box' ({w, h}).
 * `material` picks density / friction / restitution from MATERIALS below.
 * `fixed` pins the body in place (ground, anchors, platforms).
 */
export const MATERIALS = {
  wood:   { density: 0.9,  friction: 0.55, restitution: 0.08, label: 'Wood' },
  metal:  { density: 1.8,  friction: 0.35, restitution: 0.18, label: 'Metal' },
  stone:  { density: 2.4,  friction: 0.75, restitution: 0.02, label: 'Stone' },
  rubber: { density: 0.7,  friction: 0.95, restitution: 0.62, label: 'Rubber' },
  glass:  { density: 1.1,  friction: 0.15, restitution: 0.25, label: 'Glass' },
  bomb:   { density: 1.2,  friction: 0.5,  restitution: 0.1,  label: 'Bomb' },
  gold:   { density: 1.4,  friction: 0.4,  restitution: 0.3,  label: 'Gold' },
};

let nextBodyId = 1;

export function makeBody(options) {
  const mat = MATERIALS[options.material || 'wood'];
  const shape = options.shape || 'box';
  const w = options.w || 60, h = options.h || 60, r = options.r || 30;
  const area = shape === 'circle' ? Math.PI * r * r : w * h;
  const mass = options.fixed ? 0 : area * mat.density / 1000;
  const inertia = shape === 'circle'
    ? 0.5 * mass * r * r
    : (mass * (w * w + h * h)) / 12;
  return {
    id: nextBodyId++,
    shape,
    w, h, r,
    material: options.material || 'wood',
    friction: mat.friction,
    restitution: mat.restitution,
    x: options.x || 0, y: options.y || 0,
    angle: options.angle || 0,
    vx: options.vx || 0, vy: options.vy || 0,
    angVel: options.angVel || 0,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia, invInertia: inertia > 0 ? 1 / inertia : 0,
    fixed: !!options.fixed,
    sleepTimer: 0,
    sleeping: false,
    // Rendering / gameplay extras, not physics:
    label: options.label || '',
    hue: options.hue ?? null,       // optional tint override
    grabbed: false,                  // held by the mouse
    dead: false,                     // removed by a bomb / eraser
    bornAt: options.bornAt || 0,     // world time when spawned
    breakable: options.material === 'glass',
  };
}

/** createWorld — the simulation container: bodies, ropes, ground, time. */
export function createWorld(width, height) {
  return {
    width, height,
    gravity: GRAVITY_DEFAULT,
    time: 0,
    bodies: [],
    ropes: [],
    particles: [],
    groundY: height - 64,
    paused: false,
    slowMotion: false,
    impacts: [], // recent hard hits, for sound / shake / particles
    stats: { collisions: 0, maxImpact: 0 },
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
}

/** Box corners in world space, in order. */
export function boxCorners(body) {
  const hw = body.w / 2, hh = body.h / 2;
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  const local = [
    { x: -hw, y: -hh }, { x: hw, y: -hh },
    { x: hw, y: hh }, { x: -hw, y: hh },
  ];
  return local.map((p) => ({
    x: body.x + p.x * c - p.y * s,
    y: body.y + p.x * s + p.y * c,
  }));
}

/** Box edge axes (unit normals) for the SAT test. */
export function boxAxes(body) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectOntoAxis(points, axis) {
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const d = vecDot(p, axis);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

/** Circle vs box: closest point on the box to the circle centre. */
function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const localX = dx * c - dy * s, localY = dx * s + dy * c;
  const qx = clamp(localX, -box.w / 2, box.w / 2);
  const qy = clamp(localY, -box.h / 2, box.h / 2);
  const closestLocal = { x: qx, y: qy };
  const inside = localX === qx && localY === qy;
  let depth, normal;
  if (inside) {
    // Centre inside the box: push out along the shallowest axis.
    const px = box.w / 2 - Math.abs(localX), py = box.h / 2 - Math.abs(localY);
    const axisLocal = px < py
      ? { x: localX >= 0 ? 1 : -1, y: 0 }
      : { x: 0, y: localY >= 0 ? 1 : -1 };
    depth = (px < py ? px : py) + circle.r;
    normal = vecRotate(axisLocal, box.angle);
  } else {
    const diffLocal = vecSub({ x: localX, y: localY }, closestLocal);
    const dist = vecLength(diffLocal);
    if (dist >= circle.r) return null;
    depth = circle.r - dist;
    normal = vecRotate(vecNormalize(diffLocal), box.angle);
  }
  const contactLocal = vecRotate(closestLocal, box.angle);
  const contact = { x: box.x + contactLocal.x, y: box.y + contactLocal.y };
  return { a: circle, b: box, normal, depth, contact };
}

/** Box vs box with the separating-axis test. */
function collideBoxBox(a, b) {
  const axes = [...boxAxes(a), ...boxAxes(b)];
  const cornersA = boxCorners(a), cornersB = boxCorners(b);
  let minOverlap = Infinity, bestAxis = null;
  for (const axis of axes) {
    const pa = projectOntoAxis(cornersA, axis);
    const pb = projectOntoAxis(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = axis; }
  }
  // Normal must point from A to B.
  const toB = vecSub({ x: b.x, y: b.y }, { x: a.x, y: a.y });
  if (vecDot(bestAxis, toB) < 0) bestAxis = vecScale(bestAxis, -1);
  // Contact point: the average of the corners that actually penetrate the
  // other box. A midpoint of the two centres would lever a stack apart;
  // the real contact patch keeps towers standing.
  const contact = boxBoxContactPoint(a, b, cornersA, cornersB);
  return { a, b, normal: bestAxis, depth: minOverlap, contact };
}

/** Is world point p inside box (in the box's own frame)? */
function pointInBox(p, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = p.x - box.x, dy = p.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= box.w / 2 && Math.abs(ly) <= box.h / 2;
}

/** Average of penetrating corners, or the centres' midpoint as a fallback. */
function boxBoxContactPoint(a, b, cornersA, cornersB) {
  const pts = [];
  for (const p of cornersA) if (pointInBox(p, b)) pts.push(p);
  for (const p of cornersB) if (pointInBox(p, a)) pts.push(p);
  if (pts.length === 0) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

/** Circle vs circle. */
function collideCircleCircle(a, b) {
  const d = vecSub({ x: b.x, y: b.y }, { x: a.x, y: a.y });
  const dist = vecLength(d);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return null;
  return {
    a, b,
    normal: vecScale(d, 1 / dist),
    depth: minDist - dist,
    contact: { x: a.x + d.x * (a.r / minDist), y: a.y + d.y * (a.r / minDist) },
  };
}

/** Find a contact between two bodies, or null. */
export function findContact(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    if (hit) hit.normal = vecScale(hit.normal, -1); // normal must point A -> B
    return hit;
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    // collideCircleBox returns the outward normal of the box, which already
    // points from the box (A) to the circle (B).
    const hit = collideCircleBox(b, a);
    if (!hit) return null;
    return { a, b, normal: hit.normal, depth: hit.depth, contact: hit.contact };
  }
  return collideBoxBox(a, b);
}

/**
 * resolveContact — positional correction plus an impulse with friction and
 * restitution at the contact point, including angular kick. `impactSpeed`
 * is returned so the caller can spawn particles / sound / shake.
 */
export function resolveContact(world, contact) {
  const { a, b, normal, depth } = contact;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return 0;
  // Positional correction (split by inverse mass, slight slop allowed).
  const percent = 0.8, slop = 0.5;
  const correction = vecScale(normal, (Math.max(depth - slop, 0) / totalInv) * percent);
  a.x -= correction.x * a.invMass; a.y -= correction.y * a.invMass;
  b.x += correction.x * b.invMass; b.y += correction.y * b.invMass;

  const ra = vecSub(contact.contact, { x: a.x, y: a.y });
  const rb = vecSub(contact.contact, { x: b.x, y: b.y });
  const va = { x: a.vx - a.angVel * ra.y, y: a.vy + a.angVel * ra.x };
  const vb = { x: b.vx - b.angVel * rb.y, y: b.vy + b.angVel * rb.x };
  const relVel = vecSub(vb, va);
  const velAlongNormal = vecDot(relVel, normal);
  if (velAlongNormal > 0) return 0; // separating already

  const restitution = Math.min(a.restitution, b.restitution);
  const raCrossN = vecCross(ra, normal);
  const rbCrossN = vecCross(rb, normal);
  const denom = totalInv
    + raCrossN * raCrossN * a.invInertia
    + rbCrossN * rbCrossN * b.invInertia;
  const impactSpeed = -velAlongNormal;
  let j = (-(1 + restitution) * velAlongNormal) / denom;
  const impulse = vecScale(normal, j);
  a.vx -= impulse.x * a.invMass; a.vy -= impulse.y * a.invMass;
  a.angVel -= a.invInertia * vecCross(ra, impulse);
  b.vx += impulse.x * b.invMass; b.vy += impulse.y * b.invMass;
  b.angVel += b.invInertia * vecCross(rb, impulse);

  // Friction impulse along the tangent.
  const tangent = vecNormalize({ x: -normal.y, y: normal.x });
  const velAlongTangent = vecDot(relVel, tangent);
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = (-velAlongTangent) / denom;
  jt = clamp(jt, -j * mu, j * mu);
  const frictionImpulse = vecScale(tangent, jt);
  a.vx -= frictionImpulse.x * a.invMass; a.vy -= frictionImpulse.y * a.invMass;
  a.angVel -= a.invInertia * vecCross(ra, frictionImpulse);
  b.vx += frictionImpulse.x * b.invMass; b.vy += frictionImpulse.y * b.invMass;
  b.angVel += b.invInertia * vecCross(rb, frictionImpulse);

  world.stats.collisions++;
  if (impactSpeed > world.stats.maxImpact) world.stats.maxImpact = impactSpeed;
  return impactSpeed;
}

/** Keep a body inside the world and resting on the ground. */
function collideWithBounds(world, body) {
  const floor = world.groundY;
  const top = 8, left = 8, right = world.width - 8;
  const radius = body.shape === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
  if (body.fixed) return;
  if (body.shape === 'circle') {
    if (body.y + body.r > floor) {
      body.y = floor - body.r;
      if (body.vy > 0) { body.vy = -body.vy * body.restitution; body.vx *= 0.985; }
      if (Math.abs(body.vy) < 24) body.vy = 0;
    }
    if (body.y - body.r < top) { body.y = top + body.r; if (body.vy < 0) body.vy = 0; }
    if (body.x - body.r < left) { body.x = left + body.r; if (body.vx < 0) body.vx = Math.abs(body.vx) * body.restitution; }
    if (body.x + body.r > right) { body.x = right - body.r; if (body.vx > 0) body.vx = -Math.abs(body.vx) * body.restitution; }
  } else {
    // Cheap AABB-ish floor clamp for boxes using their lowest corner.
    const corners = boxCorners(body);
    let lowest = -Infinity;
    for (const c of corners) if (c.y > lowest) lowest = c.y;
    if (lowest > floor) {
      body.y -= lowest - floor;
      if (body.vy > 0) { body.vy = -body.vy * body.restitution; body.vx *= 0.985; body.angVel *= 0.9; }
      if (Math.abs(body.vy) < 24) body.vy = 0;
    }
    if (body.x < left + radius * 0.4) { body.x = left + radius * 0.4; if (body.vx < 0) body.vx = 0; }
    if (body.x > right - radius * 0.4) { body.x = right - radius * 0.4; if (body.vx > 0) body.vx = 0; }
    if (body.y < top) { body.y = top; if (body.vy < 0) body.vy = 0; }
  }
}

/** Let a slow, supported body fall asleep so stacks stop jittering. */
function updateSleep(body, dt) {
  if (body.fixed || body.grabbed) { body.sleeping = false; body.sleepTimer = 0; return; }
  const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angVel) * 20;
  if (speed < 14) {
    body.sleepTimer += dt;
    if (body.sleepTimer > 0.9) {
      body.sleeping = true;
      body.vx = 0; body.vy = 0; body.angVel = 0;
    }
  } else {
    body.sleepTimer = 0;
    body.sleeping = false;
  }
}

function wakeNeighbours(world, body) {
  for (const other of world.bodies) {
    if (other === body || !other.sleeping) continue;
    const dx = other.x - body.x, dy = other.y - body.y;
    if (dx * dx + dy * dy < 130 * 130) { other.sleeping = false; other.sleepTimer = 0; }
  }
}

/**
 * stepWorld — advance the simulation by dt seconds. Substeps keep fast
 * bodies (the wrecking ball, bombs) from tunnelling through thin planks.
 */
export function stepWorld(world, dt) {
  if (world.paused) return;
  const substeps = 3;
  const h = dt / substeps;
  for (let s = 0; s < substeps; s++) {
    world.time += h;
    for (const body of world.bodies) {
      if (body.fixed || body.sleeping || body.grabbed) continue;
      body.vy += world.gravity * h;
      // Mild air drag so things settle instead of sliding forever.
      body.vx *= (1 - 0.02 * h * 60 / 60);
      body.vy *= (1 - 0.001);
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.angVel * h;
      body.angVel *= (1 - 0.25 * h);
    }
    // Rope chains (verlet points + distance constraints).
    for (const rope of world.ropes) stepRope(world, rope, h);
    // Pairwise contacts.
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.fixed && b.fixed) continue;
        const contact = findContact(a, b);
        if (!contact) continue;
        const impact = resolveContact(world, contact);
        if (impact > 90) {
          wakeNeighbours(world, a); wakeNeighbours(world, b);
          world.impacts.push({ x: contact.contact.x, y: contact.contact.y, speed: impact, at: world.time });
        }
      }
    }
    for (const body of world.bodies) {
      collideWithBounds(world, body);
      updateSleep(body, h);
    }
  }
  // Trim the impact log so it never grows unbounded.
  if (world.impacts.length > 40) world.impacts.splice(0, world.impacts.length - 40);
}

// ---- Ropes ----------------------------------------------------------------

/**
 * makeRope — a chain of verlet points from an anchor to a body. The first
 * point is pinned to `anchor` (a world point or a fixed body), the last
 * point is glued to `attachBody`. Used for the wrecking ball and for
 * player-built rope bridges.
 */
export function makeRope(world, options) {
  const segments = options.segments || 10;
  const start = options.anchor;
  const end = { x: options.attachBody.x, y: options.attachBody.y };
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
      px: start.x + (end.x - start.x) * t,
      py: start.y + (end.y - start.y) * t,
      pinned: i === 0,
    });
  }
  const rope = {
    points,
    segmentLength: Math.hypot(end.x - start.x, end.y - start.y) / segments,
    anchor: start,
    attachBody: options.attachBody,
    kind: options.kind || 'rope',
  };
  world.ropes.push(rope);
  return rope;
}

/** One verlet step for a rope, with several constraint passes. */
export function stepRope(world, rope, dt) {
  const g = world.gravity * dt * dt;
  for (const p of rope.points) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * 0.995, vy = (p.y - p.py) * 0.995;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy + g;
  }
  // Glue the last point to its body, and drag the body with the rope.
  const last = rope.points[rope.points.length - 1];
  const body = rope.attachBody;
  if (body && !body.fixed) {
    last.x = body.x; last.y = body.y;
    last.px = body.x; last.py = body.y;
  } else if (body) {
    last.x = body.x; last.y = body.y;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < rope.points.length - 1; i++) {
      const a = rope.points[i], b = rope.points[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (dist - rope.segmentLength) / dist;
      const wa = a.pinned ? 0 : 0.5, wb = b.pinned ? 0 : 0.5;
      // The last point is glued to a body: move the body instead of the
      // point — toward the previous point when the segment is stretched.
      if (i === rope.points.length - 2 && body && !body.fixed) {
        const pullX = dx * diff * 0.5, pullY = dy * diff * 0.5;
        body.x -= pullX; body.y -= pullY;
        a.x += pullX; a.y += pullY;
        continue;
      }
      a.x += dx * diff * wa * 2 * 0.5; a.y += dy * diff * wa * 2 * 0.5;
      b.x -= dx * diff * wb * 2 * 0.5; b.y -= dy * diff * wb * 2 * 0.5;
    }
    // Re-pin the anchor.
    rope.points[0].x = rope.anchor.x; rope.points[0].y = rope.anchor.y;
  }
  // Keep the hanging body on its rope: when the rope is taut, kill any
  // velocity pointing away from the anchor, so the ball swings on a
  // circle instead of stretching the rope and falling through it.
  if (body && !body.fixed) {
    const dx = body.x - rope.anchor.x, dy = body.y - rope.anchor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ropeLength = rope.segmentLength * (rope.points.length - 1);
    if (dist > ropeLength * 0.98) {
      const nx = dx / dist, ny = dy / dist;
      const radialVel = body.vx * nx + body.vy * ny;
      if (radialVel > 0) { body.vx -= nx * radialVel; body.vy -= ny * radialVel; }
      // Pull the body back onto the circle.
      const excess = dist - ropeLength;
      body.x -= nx * excess * 0.5; body.y -= ny * excess * 0.5;
    }
  }
}

/** Remove a rope from the world (cut with the eraser). */
export function removeRope(world, rope) {
  const i = world.ropes.indexOf(rope);
  if (i >= 0) world.ropes.splice(i, 1);
}
