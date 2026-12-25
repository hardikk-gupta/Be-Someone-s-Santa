// Screen-space snow you can play with: flakes settle on top of the dock, build a ridge,
// and can be swept, scooped into snowballs and thrown.
const STEP = 4, COLOR = '#dce7f4';
export class Powder {
  constructor(canvas, dock) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.dock = dock; this.h = []; this.balls = []; this.bits = []; this.flakes = []; this.ledge = null; this.drag = null; this.quiet = false; this.tick = 0; this.size();
  }
  size() { const d = Math.min(1.25, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.c.width = this.W * d; this.c.height = this.H * d; this.x.setTransform(d, 0, 0, d, 0, 0); }
  measure() {
    const el = this.dock(), r = el.getBoundingClientRect(); if (el !== this.on) { this.on = el; this.h = []; this.balls = this.balls.filter(b => b.held); this.thin = r.width < 260; } if (r.width < 40) return;
    const n = Math.round(r.width / STEP) + 1;
    if (n !== this.h.length) this.h = Array.from({ length: n }, (_, i) => this.h.length ? this.h[Math.round(i * (this.h.length - 1) / (n - 1))] : this.drift(i / (n - 1)) * (this.thin ? .6 : 1));
    if (this.ledge && !this.seeded) { this.seeded = true; this.addBall(r.right - 46, r.top - 60, 15); this.addBall(r.right - 78, r.top - 50, 8); }
    this.ledge = { x: r.left, y: r.top, w: r.width };
  }
  drift(u) { return 2 + 11 * Math.exp(-(((u - .13) / .13) ** 2)) + 7 * Math.exp(-(((u - .3) / .07) ** 2)) + 9 * Math.exp(-(((u - .93) / .06) ** 2)) + 1.5 * Math.sin(u * 40); }
  addBall(x, y, r) { const b = { x, y, r, vx: 0, vy: 0, a: 0, rough: Array.from({ length: 11 }, () => .93 + Math.random() * .12) }; this.balls.push(b); if (this.balls.length > 7) this.balls.shift(); return b; }
  puff(x, y, n, vx = 0, vy = 0, s = 90) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: vx * .4 + (Math.random() - .5) * s * 2, vy: vy * .3 - Math.random() * s * 1.4, r: 1 + Math.random() * 2.4, t: .5 + Math.random() * .5 }); if (this.bits.length > 260) this.bits.splice(0, this.bits.length - 260); }
  top(x) { const l = this.ledge; if (!l || x < l.x || x > l.x + l.w) return null; const i = Math.min(this.h.length - 1, Math.max(0, Math.round((x - l.x) / STEP))); return l.y - this.edge(i); }
  edge(i) { const n = this.h.length - 1, e = Math.min(i, n - i) * STEP; return this.h[i] * Math.min(1, e / 14); }
  /** Pointer pressed: true when it took hold of snow. */
  grab(x, y) {
    let best = null; for (const b of this.balls) if (Math.hypot(b.x - x, b.y - y) < Math.max(b.r + 8, 24) && (!best || b.r > best.r)) best = b;
    const t = this.top(x), l = this.ledge;
    if (!best && t != null && y > t - 9 && y < l.y + 3 && l.y - t > 4) { best = this.addBall(x, y, 6); this.scoop(x, 14, best); }
    if (!best) return false; this.drag = { b: best, x, y, vx: 0, vy: 0 }; best.held = true; return true;
  }
  scoop(x, rad, ball) { const l = this.ledge; if (!l) return 0; let got = 0; const c = (x - l.x) / STEP, k = rad / STEP; for (let i = Math.max(0, Math.floor(c - k)); i <= Math.min(this.h.length - 1, c + k); i++) { const t = this.h[i] * .6 * (1 - Math.abs(i - c) / (k + 1)); this.h[i] -= t; got += t; } if (ball) ball.r = Math.min(26, Math.sqrt(ball.r * ball.r + got * 1.2)); return got; }
  move(x, y, vx, vy) {
    const d = this.drag, t = this.top(x), l = this.ledge;
    if (d) { d.vx = d.vx * .6 + vx * .4; d.vy = d.vy * .6 + vy * .4; d.x = x; d.y = y; d.at = performance.now(); if (t != null && Math.abs(y - l.y) < 22) this.scoop(x, 14, d.b); return; }
    if (t != null && y > t - 12 && y < l.y + 8 && Math.abs(vx) > 60) { // sweep: snow slides along with the pointer, some lifts off
      const got = this.scoop(x, 16), i = Math.round((x + Math.sign(vx) * 24 - l.x) / STEP);
      for (let k = -3; k <= 3; k++) if (this.h[i + k] != null) this.h[i + k] = Math.min(30, this.h[i + k] + got * .09);
      if (got > 1) this.puff(x, t, Math.min(6, got | 0), vx, -60, 60);
    }
    for (const f of this.flakes) { const q = Math.hypot(f.x - x, f.y - y); if (q < 80) { f.vx += vx * .25 * (1 - q / 80); f.vy += vy * .2 * (1 - q / 80); } }
  }
  drop() { const d = this.drag; if (!d) return; const b = d.b, live = performance.now() - (d.at || 0) < 90; b.held = false; b.vx = live ? Math.max(-1700, Math.min(1700, d.vx)) : 0; b.vy = live ? Math.max(-1700, Math.min(1700, d.vy)) : 0; this.drag = null; }
  gust(x, y, s) { for (const f of this.flakes) { const dx = f.x - x, dy = f.y - y, q = Math.hypot(dx, dy) + 20; if (q < 420) { f.vx += dx / q * s * (1 - q / 440); f.vy += dy / q * s * (1 - q / 440); } } }
  step(dt) {
    if (this.tick++ % 6 === 0) this.measure(); const l = this.ledge, want = this.quiet ? 0 : this.W < 600 ? 22 : 44;
    while (this.flakes.length < want) this.flakes.push({ x: Math.random() * this.W, y: Math.random() * this.H * .7, vx: 0, vy: 0, r: 1 + Math.random() * 1.7, s: 26 + Math.random() * 34, p: Math.random() * 6 });
    this.flakes.length = Math.min(this.flakes.length, want);
    for (const f of this.flakes) {
      f.p += dt; f.vx *= 1 - 2.2 * dt; f.vy *= 1 - 2.2 * dt; f.x += (f.vx + Math.sin(f.p) * 9 + 5) * dt; f.y += (f.vy + f.s) * dt;
      const t = this.top(f.x); if (t != null && f.y > t && f.y < l.y + 14) { const i = Math.round((f.x - l.x) / STEP); for (const [k, a] of [[-2, .1], [-1, .25], [0, .4], [1, .25], [2, .1]]) if (this.h[i + k] < 20) this.h[i + k] += a * f.r * .8; f.y = this.H + 9; }
      if (f.y > this.H || f.x > this.W + 30 || f.x < -30) Object.assign(f, { x: Math.random() * this.W, y: -8, vx: 0, vy: 0 });
    }
    if (this.tick % 20 === 0) for (let i = 1; i < this.h.length - 1; i++) { const m = (this.h[i - 1] + this.h[i + 1]) / 2; if (Math.abs(this.h[i] - m) > 1.6) this.h[i] += (m - this.h[i]) * .3; }
    for (const b of this.balls) {
      if (b.held) { const d = this.drag, px = b.x; b.x += (d.x - b.x) * Math.min(1, dt * 24); b.y += (d.y - b.y) * Math.min(1, dt * 24); b.a += (b.x - px) / b.r; continue; }
      b.vy += 1900 * dt; const oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / b.r;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .4; } if (b.x > this.W - b.r) { b.x = this.W - b.r; b.vx = -Math.abs(b.vx) * .4; }
      const t = this.top(b.x);
      if (t != null && b.y + b.r > t + 3 && oy < l.y) {
        const hit = b.vy; b.y = t + 3 - b.r; if (hit > 900) { b.dead = true; this.puff(b.x, b.y, 26, b.vx, 0, 170); this.scoop(b.x, -1); const i = Math.round((b.x - l.x) / STEP); for (let k = -6; k <= 6; k++) if (this.h[i + k] != null) this.h[i + k] = Math.min(28, this.h[i + k] + b.r * .22 * (1 - Math.abs(k) / 7)); }
        else { if (hit > 160) this.puff(b.x, t, 4); b.vy = hit > 160 ? -hit * .22 : 0; b.vx *= 1 - 2.4 * dt; if (Math.abs(b.vx) < 5) b.vx = 0; }
      }
      if (b.y > this.H - 4) { b.dead = true; this.puff(b.x, this.H - 4, 22, b.vx, 0, 170); }
      for (const o of this.balls) if (o !== b && !o.held && !o.dead) { const dx = b.x - o.x, dy = b.y - o.y, q = Math.hypot(dx, dy) || 1, m = b.r + o.r; if (q < m) { const p = (m - q) / 2, nx = dx / q; b.x += nx * p; o.x -= nx * p; const s = (b.vx - o.vx) * .5; b.vx -= s * .8; o.vx += s * .8; } }
    }
    this.balls = this.balls.filter(b => !b.dead);
    for (const p of this.bits) { p.t -= dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.bits = this.bits.filter(p => p.t > 0);
    this.draw();
  }
  draw() {
    const c = this.x, l = this.ledge; c.clearRect(0, 0, this.W, this.H); c.fillStyle = COLOR;
    for (const f of this.flakes) { c.globalAlpha = .35 + f.r * .2; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); } c.globalAlpha = 1;
    if (l) { c.beginPath(); c.moveTo(l.x + 4, l.y + 9); for (let i = 0; i < this.h.length; i += 2) { const x = l.x + Math.min(l.w - 4, Math.max(4, i * STEP)), e = Math.min(i, this.h.length - 1 - i) * STEP, corner = e < 12 ? 7 * (1 - e / 12) ** 2 : 0; c.lineTo(x, l.y - this.edge(i) + corner); } c.lineTo(l.x + l.w - 4, l.y + 9); c.fill(); }
    for (const b of this.balls) {
      const P = b.rough.map((k, i) => { const a = b.a + i / b.rough.length * Math.PI * 2; return [b.x + Math.cos(a) * b.r * k, b.y + Math.sin(a) * b.r * k]; }), n = P.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const g = c.createRadialGradient(b.x - b.r * .3, b.y - b.r * .4, b.r * .2, b.x, b.y, b.r * 1.15); g.addColorStop(0, '#f7faff'); g.addColorStop(.7, '#d9e5f3'); g.addColorStop(1, '#8ea9cc'); c.fillStyle = g;
      c.beginPath(); c.moveTo(...mid(P[n - 1], P[0])); for (let i = 0; i < n; i++) c.quadraticCurveTo(...P[i], ...mid(P[i], P[(i + 1) % n])); c.fill();
    }
    c.fillStyle = COLOR; for (const p of this.bits) { c.globalAlpha = Math.min(1, p.t * 2.5); c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
}
