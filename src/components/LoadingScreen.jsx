import { site } from '../data/palette';
import { useEffect, useRef, useState } from 'react';
import { P_PATH, D_PATH } from './Logo';
import { getMedia } from '../data/projectAssets';
import { projects } from '../data/projects';
import { reducedMotion } from '../lib/motion';

/*
 * The logo arrives as loose pieces. They drift into place while the page loads, and a visitor
 * can catch them with the pointer to build it faster, or click to knock it apart.
 */
const CELL = 2;
const seen = () => {
  try { return sessionStorage.getItem('pd-booted') === '1'; } catch { return false; }
};
const GLYPH_W = 58, GLYPH_H = 32;

/** The finished logo drawn once at screen size; every loose piece is a square cut out of it. */
const drawLogo = (px, white) => {
  const c = document.createElement('canvas');
  c.width = GLYPH_W * px; c.height = GLYPH_H * px;
  const g = c.getContext('2d');
  g.scale(px, px);
  if (white) g.fillStyle = '#ffffff';
  else {
    const p = g.createLinearGradient(0, 0, 0, 32);
    p.addColorStop(0, '#ffffff'); p.addColorStop(1, site.ice);
    g.fillStyle = p;
  }
  g.fill(new Path2D(P_PATH), 'evenodd');
  if (!white) {
    const d = g.createLinearGradient(30, 0, 58, 32);
    d.addColorStop(0, site.ice); d.addColorStop(0.5, site.accent); d.addColorStop(1, site.accent);
    g.fillStyle = d;
  }
  g.fill(new Path2D(D_PATH), 'evenodd');
  if (!white) {
    g.globalCompositeOperation = 'source-atop';
    const shine = g.createLinearGradient(0, 0, 0, 32);
    shine.addColorStop(0, 'rgba(255,255,255,.45)'); shine.addColorStop(0.45, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(60,10,30,.18)');
    g.fillStyle = shine;
    g.fillRect(0, 0, GLYPH_W, GLYPH_H);
  }
  return c;
};

const cellsOf = () => {
  const px = 8, data = drawLogo(px, true).getContext('2d').getImageData(0, 0, GLYPH_W * px, GLYPH_H * px).data;
  const cells = [];
  for (let y = 0; y < GLYPH_H; y += CELL) {
    for (let x = 0; x < GLYPH_W; x += CELL) {
      let ink = false;
      for (let j = 0; j < CELL * px && !ink; j += 1) {
        for (let i = 0; i < CELL * px && !ink; i += 1) ink = data[((y * px + j) * GLYPH_W * px + x * px + i) * 4 + 3] > 8;
      }
      if (ink) cells.push({ gx: x, gy: y, x: x + CELL / 2 - 29, y: y + CELL / 2 - 16 });
    }
  }
  return cells;
};

const LoadingScreen = ({ onDone }) => {
  const [skip] = useState(() => reducedMotion() || window.location.hash.length > 2);
  const [phase, setPhase] = useState(skip ? 'gone' : 'loading');
  const canvas = useRef(null);
  const count = useRef(null);
  const finish = useRef(() => {});
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (skip) { done.current(); return undefined; }
    const el = canvas.current;
    const ctx = el.getContext('2d');
    const pieces = cellsOf();
    const total = pieces.length;
    const length = seen() ? 1500 : 3000;
    let W = 0, H = 0, unit = 1, px = 1, dpr = 1, logo = null, flash = null, ox = 0, oy = 0, frame = 0, start = 0, last = 0, ready = false, left = 0, waves = [], gone = 0;
    const pointer = { x: -999, y: -999 };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      el.width = W * dpr; el.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Whole device pixels per unit, so finished pieces meet without seams.
      px = Math.max(1, Math.floor(Math.min((W * 0.78) / 58, (H * 0.4) / 32, 13) * dpr));
      unit = px / dpr;
      logo = drawLogo(px); flash = drawLogo(px, true);
      ox = Math.round((W / 2 - 29 * unit) * dpr) / dpr; oy = Math.round((H * 0.46 - 16 * unit) * dpr) / dpr;
    };
    resize();
    pieces.forEach((b, i) => {
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.75;
      Object.assign(b, {
        px: W / 2 + Math.cos(a) * r * W * 0.6, py: H / 2 + Math.sin(a) * r * H * 0.62,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        spin: Math.random() * 6, on: false, flash: 0, turn: (b.x + 29) / 58 * 0.7 + Math.random() * 0.3, i,
      });
    });

    // Real work behind the show: fonts, the 3D scene and the first covers.
    const image = (src) => new Promise((r) => { const im = new Image(); im.onload = r; im.onerror = r; im.src = src; });
    Promise.all([
      document.fonts?.ready,
      import('../lib/heroScene').catch(() => {}),
      ...projects.slice(0, 8).map((p) => image(getMedia(p.id).cover.src)),
    ]).then(() => { ready = true; });

    const leave = () => {
      if (gone) return;
      gone = performance.now();
      try { sessionStorage.setItem('pd-booted', '1'); } catch { /* private mode */ }
      pieces.forEach((b) => {
        const dx = b.px - W / 2, dy = b.py - H / 2, d = Math.hypot(dx, dy) || 1;
        const f = 900 + Math.random() * 1500;
        b.vx = (dx / d) * f; b.vy = (dy / d) * f;
      });
      setPhase('leaving');
      done.current();
    };
    finish.current = leave;

    const tick = (now) => {
      if (!start) start = last = now;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const age = now - start;
      let p = Math.min(1, age / length);
      if (!ready && age < 6000) p = Math.min(p, 0.86);
      ctx.clearRect(0, 0, W, H);
      const size = unit * CELL;
      let built = 0;
      const sweep = left ? (now - left - 350) / 520 : -1;
      waves = waves.filter((w) => now - w.t < 700);

      pieces.forEach((b) => {
        const hx = ox + (b.x + 29) * unit, hy = oy + (b.y + 16) * unit;
        const dx = b.px - pointer.x, dy = b.py - pointer.y, d = Math.hypot(dx, dy) || 1;
        if (!gone) {
          if (!b.on && (b.turn < p || d < 90)) { b.on = true; b.flash = 1; }
          if (left) {
            // Everything is here: lock into the exact logo, whatever the pointer does.
            const k = 1 - Math.exp(-16 * dt);
            b.px += (hx - b.px) * k; b.py += (hy - b.py) * k; b.vx = b.vy = 0;
          } else if (b.on) {
            b.vx += (hx - b.px) * 95 * dt; b.vy += (hy - b.py) * 95 * dt;
            b.vx *= Math.exp(-11 * dt); b.vy *= Math.exp(-11 * dt);
            if (d < 70 && Math.hypot(b.px - hx, b.py - hy) < 60) { b.vx += (dx / d) * (70 - d) * 40 * dt; b.vy += (dy / d) * (70 - d) * 40 * dt; }
          } else {
            b.vx += Math.cos(now / 900 + b.i) * 30 * dt; b.vy += Math.sin(now / 800 + b.i * 2) * 30 * dt;
          }
          if (!left) waves.forEach((w) => {
            const wx = b.px - w.x, wy = b.py - w.y, wd = Math.hypot(wx, wy) || 1, edge = (now - w.t) * 0.9;
            if (Math.abs(wd - edge) < 60) { b.vx += (wx / wd) * 5200 * dt; b.vy += (wy / wd) * 5200 * dt; b.flash = 0.8; }
          });
        }
        b.px += b.vx * dt; b.py += b.vy * dt;
        b.flash = Math.max(0, b.flash - dt * 1.8);
        const home = Math.hypot(b.px - hx, b.py - hy);
        if (b.on && home < 14) built += 1;
        const rot = b.on ? Math.min(1, home / 220) * b.spin : b.spin + now / 1400;
        const lit = Math.max(b.flash, sweep > 0 ? Math.max(0, 1 - Math.abs((b.x + b.y * 0.5 + 40) / 80 - sweep) * 6) : 0);
        const settled = b.on && !gone && home < 0.6;
        const s = size * (gone ? 1 + (now - gone) / 330 : 1);
        const cut = CELL * px;
        ctx.save();
        ctx.translate(settled ? hx : b.px, settled ? hy : b.py);
        if (!settled) ctx.rotate(rot);
        const alpha = gone ? Math.max(0, 1 - (now - gone) / 750) : b.on ? 1 : 0.75;
        ctx.globalAlpha = alpha;
        ctx.drawImage(logo, b.gx * px, b.gy * px, cut, cut, -s / 2, -s / 2, s, s);
        if (lit > 0.01) {
          ctx.globalAlpha = alpha * lit * 0.85;
          ctx.drawImage(flash, b.gx * px, b.gy * px, cut, cut, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
      });

      if (count.current && !gone) count.current.textContent = Math.round((built / total) * 100);
      if (!gone && !left && ready && built >= total * 0.985) left = now;
      if (!gone && ((left && now - left > 1150) || age > 9000)) leave();
      if (gone && now - gone > 850) { setPhase('gone'); return; }
      frame = requestAnimationFrame(tick);
    };

    const move = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; };
    const down = (e) => { move(e); if (!gone) waves.push({ x: e.clientX, y: e.clientY, t: performance.now() }); };
    const key = (e) => { if (e.key === 'Escape') leave(); };
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    frame = requestAnimationFrame(tick);
    // A background tab gets no frames, so make sure the site still opens.
    const safety = setTimeout(() => { leave(); setTimeout(() => setPhase('gone'), 900); }, 12000);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(safety);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('keydown', key);
      el.removeEventListener('pointerdown', down);
    };
  }, [skip]);

  if (phase === 'gone') return null;
  return (
    <div className={`boot ${phase === 'leaving' ? 'is-leaving' : ''}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <p className="sr" role="status">Loading</p>
      <div className="boot-text" aria-hidden="true">
        <p className="boot-count"><span ref={count}>0</span>%</p>
        <p>Catch the pieces to build it faster. Click to shake it up.</p>
      </div>
      <button type="button" className="boot-skip" onClick={() => finish.current()}>Skip</button>
    </div>
  );
};

export default LoadingScreen;
