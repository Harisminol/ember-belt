// Short-lived particles: mining sparks, engine trail puffs, explosion bits.
// A flat pool (no allocation in the hot loop beyond the spawn calls).

export function createParticles() {
  return { list: [] };
}

export function spawnSparks(particles, x, y, color, count, speed = 160) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.list.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.4 + Math.random() * 0.4,
      age: 0,
      size: 1.5 + Math.random() * 2.5,
      color,
      drag: 2.2,
    });
  }
}

export function spawnTrail(particles, x, y, color) {
  particles.list.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.45,
    age: 0,
    size: 3 + Math.random() * 3,
    color,
    drag: 0,
  });
}

export function spawnExplosion(particles, x, y) {
  const colors = ['#ff9f1c', '#ff4d2e', '#ffd166', '#e8ecf4'];
  for (let i = 0; i < 46; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 320;
    particles.list.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.6 + Math.random() * 0.9,
      age: 0,
      size: 2 + Math.random() * 4,
      color: colors[i % colors.length],
      drag: 1.4,
    });
  }
}

export function stepParticles(particles, dt) {
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.age += dt;
    if (p.age >= p.life) {
      list.splice(i, 1);
      continue;
    }
    const drag = Math.max(0, 1 - p.drag * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function drawParticles(ctx, particles, cam) {
  for (const p of particles.list) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
