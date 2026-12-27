/*
 * What happens to a message once it is sent. Its words turn to light and gather into a paper lantern, the lantern
 * catches, crosses to the lake, settles on the water and drifts out among the lanterns that are already there. Its glow
 * draws in as it nears them, so they keep their own white light.
 *
 * One 2D canvas over the window. Every glow is a small picture painted once and stamped from then on, so a frame costs
 * a few hundred stamps and no gradients.
 */
import dark from '../art/letter/lantern-dark.webp';
import lit from '../art/letter/lantern-lit.webp';
import { getWorld } from './world';
import { play } from './sound';
import { sky } from './sky';

const TINTS = { gold: '255, 206, 122', amber: '255, 142, 56', rose: '255, 92, 128', jade: '122, 232, 206' };
const NEAR = [0.642, 0.9], FAR = [0.62, 0.722];     // where it touches the water, and where it comes to rest
const FOOT = 0.9;                                   // how far down its own picture the lantern meets the water
const WET = { w: 64, h: 88, air: 16 };               // the size its reflection is painted at, and the room it has to sway
const LIT = 1.25, FLY = 1.75, DOWN = 4.35, REST = 22; // seconds

const clamp = (v) => Math.min(1, Math.max(0, v)), soft = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
const out = (v) => 1 - (1 - clamp(v)) ** 3, mix = (a, b, k) => a + (b - a) * k;

const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
let kit = null;
/** Fetches the lantern and paints the glows, ahead of time. */
export const readyLetter = () => {
  if (kit) return kit;
  const get = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => done(i), () => done(i)); i.onerror = fail; i.src = src; });
  kit = Promise.all([get(dark), get(lit)]).then(([a, b]) => {
    const glow = {};
    Object.entries(TINTS).forEach(([name, c]) => {
      glow[name] = paint(128, 128, (g) => {
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        // Close to how light really falls off: a bright heart and a long, faint skirt.
        for (let i = 0; i <= 10; i += 1) { const k = i / 10; r.addColorStop(k, `rgba(${c}, ${((1 - k) ** 2.6).toFixed(3)})`); }
        g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      });
    });
    glow.spark = paint(32, 32, (g) => {
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255, 252, 240, 1)'); r.addColorStop(0.28, 'rgba(255, 240, 206, .85)'); r.addColorStop(1, 'rgba(255, 214, 150, 0)');
      g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    });
    // A band of light with soft edges, for the wave that leaves the flame and the rings on the water.
    glow.ring = paint(256, 256, (g) => {
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      [[0.55, 0], [0.8, 0.1], [0.905, 0.62], [0.925, 1], [0.945, 0.5], [1, 0]].forEach(([k, a2]) => r.addColorStop(k, `rgba(255, 196, 120, ${a2})`));
      g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    });
    // What the lake shows of it: the lit lantern upside down, small and so soft, fading with its depth. `wet` is where the water moves it.
    const image = paint(WET.w, WET.h, (c, w, h) => {
      c.imageSmoothingQuality = 'high';
      c.save(); c.translate(0, h); c.scale(1, -1); c.drawImage(b, 0, 0, b.naturalWidth, b.naturalHeight * (FOOT - 0.03), 0, 0, w, h); c.restore();
      const fade = c.createLinearGradient(0, 0, 0, h);
      for (let i = 0; i <= 8; i += 1) fade.addColorStop(i / 8, `rgba(0, 0, 0, ${((1 - i / 8) ** 1.3).toFixed(3)})`);
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = fade; c.fillRect(0, 0, w, h);
    });
    return { dark: a, lit: b, glow, image, wet: paint(WET.w + WET.air * 2, WET.h, () => {}), ratio: b.naturalHeight / b.naturalWidth };
  });
  kit.catch(() => { kit = null; });
  return kit;
};

/**
 * @param canvas  covers the window
 * @param rects   where the words were, on screen
 * @param still   no journey: the lantern is simply there on the water
 * @param onDown  it is on the water now, behind everything on the page
 */
export const sendLetter = (canvas, { rects = [], heart, still, onDown }) => {
  const g = canvas.getContext('2d');
  let raf = 0, dead = false, K = null, t0 = 0, last = 0, W = 0, H = 0, k = 1, stage = 0, skip = false;
  const small = sky.w < 900, words = [], embers = [], rings = [], tail = [];
  const size = () => {
    // Glows need no more than this many pixels, whatever the screen has.
    const d = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (sky.w * sky.h)));
    W = sky.w; H = sky.h; k = d;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  };
  const at = (p) => getWorld()?.place(p[0], p[1], 0.4) || [W * 0.6, H * 0.8];
  /** Height of the lantern when it floats at v, following the perspective of the others. */
  const tall = (v) => { const a = at([0.6, 0]), b = at([0.6, 1]); return (b[1] - a[1]) * 0.162 * Math.max(0.02, v - 0.586) * 1.95; };
  const stamp = (name, x, y, r, a, ry = r) => { if (a > 0.004 && r > 0.3) { g.globalAlpha = Math.min(1, a); g.drawImage(K.glow[name], x - r, y - ry, r * 2, ry * 2); } };

  size();
  const area = rects.reduce((n, r) => n + r.width * r.height, 0) || 1;
  rects.forEach((r) => {
    for (let i = Math.ceil(((small ? 110 : 170) * r.width * r.height) / area); i > 0; i -= 1) {
      const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height;
      words.push({ x, y, cx: x + (Math.random() - 0.5) * 260, cy: y - 40 - Math.random() * 190, at: Math.random() * 0.42 + (y / H) * 0.16, long: 0.62 + Math.random() * 0.4, r: 3 + Math.random() * 7, w: Math.random() * 6.3 });
    }
  });
  const ember = (x, y, vx, vy, big = 1) => {
    if (embers.length > 150) return;
    const n = Math.random();
    embers.push({ x, y, vx, vy, t: 0, long: 0.9 + Math.random() * 1.3, r: (3 + Math.random() * 9) * big, c: n < 0.5 ? 'gold' : n < 0.8 ? 'rose' : 'jade', w: Math.random() * 6.3 });
  };

  const big = Math.min(small ? 190 : 250, sky.h * 0.3);
  /** Where the lantern is, how tall and how tilted, t seconds in. */
  const pose = (t) => {
    if (t < FLY) return { x: heart[0], y: heart[1] + Math.sin(t * 2.2) * 3 - soft((t - LIT) / 0.8) * 10, h: big * mix(0.72, 1, out(t / 1.15)), tilt: Math.sin(t * 1.7) * 0.02 };
    const near = at(NEAR), h1 = tall(NEAR[1]);
    if (t < DOWN) {
      const u = soft((t - FLY) / (DOWN - FLY)), v = 1 - u, sway = Math.sin(u * Math.PI);
      const a = [heart[0], heart[1] - 10], b = [heart[0] - W * 0.05, heart[1] - H * 0.17], c = [near[0] + W * 0.05, mix(heart[1], near[1], 0.42)], d = [near[0], near[1] - h1 * (FOOT - 0.5)];
      const on = (i) => v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i];
      return { x: on(0), y: on(1), h: mix(big, h1, u ** 0.8), tilt: Math.sin(t * 2.1) * 0.05 * sway - 0.06 * sway };
    }
    const u = 1 - (1 - clamp((t - DOWN) / (REST - DOWN))) ** 2.2, p = [mix(NEAR[0], FAR[0], u), mix(NEAR[1], FAR[1], u)], q = at(p), h = tall(p[1]);
    const settle = Math.exp(-(t - DOWN) * 1.3), bob = Math.sin((t - DOWN) * 3.4) * settle * 0.09 + Math.sin(t * 1.3) * 0.012;
    return { x: q[0], y: q[1] - h * (FOOT - 0.5) + bob * h, h, tilt: Math.sin(t * 1.05) * 0.018 + Math.cos((t - DOWN) * 3.1) * settle * 0.05, water: q[1] };
  };

  const lantern = (p, on) => {
    const w = p.h / K.ratio;
    g.save(); g.translate(p.x, p.y); g.rotate(p.tilt);
    g.globalCompositeOperation = 'source-over';
    if (on < 1) { g.globalAlpha = p.a; g.drawImage(K.dark, -w / 2, -p.h / 2, w, p.h); }
    if (on > 0) { g.globalAlpha = p.a * on; g.drawImage(K.lit, -w / 2, -p.h / 2, w, p.h); }
    g.restore();
  };
  /** Its light on the lake: the lantern itself upside down, swaying slowly as one piece, and a long warm path under it. */
  const mirror = (p, t, a) => {
    const w = p.h / K.ratio, c = K.wet.getContext('2d'), wide = K.wet.width;
    g.globalCompositeOperation = 'lighter';
    stamp('amber', p.x, p.water + p.h * 0.05, p.h * 0.95, 0.42 * a, p.h * 0.26);
    stamp('rose', p.x, p.water + p.h * 0.75, p.h * 0.5, 0.3 * a, p.h * 1.7);
    stamp('gold', p.x, p.water + p.h * 0.5, p.h * 0.34, 0.42 * a, p.h * 1.25);
    // Put together apart from the picture and laid over it once, so that no seams or flicker show between its rows.
    c.clearRect(0, 0, wide, WET.h);
    for (let y = 0; y < WET.h; y += 2) {
      const f = y / WET.h, x = (Math.sin(f * 7 - t * 0.9) * 1.1 + Math.sin(f * 15 + t * 0.55) * 0.6) * (0.3 + f * 2);
      c.globalAlpha = 0.92 + 0.08 * Math.sin(f * 20 - t * 0.8);
      c.drawImage(K.image, 0, y, WET.w, 2, WET.air + x, y, WET.w, 2);
    }
    g.globalAlpha = a * 0.62;
    g.drawImage(K.wet, p.x - (w * wide) / WET.w / 2, p.water, (w * wide) / WET.w, p.h * 1.35);
  };

  const frame = (now) => {
    raf = 0;
    if (dead) return;
    if (!t0) { t0 = now; last = now; }
    const t = still ? REST + 4 : (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) raf = requestAnimationFrame(frame);
    // Once it has come to rest, every other frame is plenty.
    skip = t > REST && !still && !skip;
    if (skip) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);

    const p = pose(t), on = soft((t - LIT) / 0.3), flick = 1 + (Math.sin(t * 9.1) * 0.035 + Math.sin(t * 23.7) * 0.025) * mix(1, 0.3, soft((t - DOWN) / 1.5)), flash = t > LIT ? Math.exp(-(t - LIT) * 2.3) : 0;
    p.a = soft((t - 0.42) / 0.5);
    if (stage === 0 && t >= LIT) {
      stage = 1;
      if (!still) { play('light'); for (let i = 0; i < 34; i += 1) { const a = Math.random() * 6.3, s = 60 + Math.random() * 190; ember(p.x, p.y, Math.cos(a) * s, Math.sin(a) * s - 30, 1.2); } }
    }
    if (stage === 1 && t >= DOWN) {
      stage = 2;
      if (!still) {
        play('node', 2);
        [0, 0.32, 0.7].forEach((wait) => rings.push({ t: -wait, r: 5.2, a: 0.75 }));
        getWorld()?.drop(p.x / W, (p.water + 4) / H, 1);
        for (let i = 0; i < 18; i += 1) ember(p.x + (Math.random() - 0.5) * p.h, p.water, (Math.random() - 0.5) * 150, -40 - Math.random() * 90, 0.8);
      }
      onDown?.();
    }
    g.globalCompositeOperation = 'lighter';

    // Rings on the water.
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const q = rings[i]; q.t += dt;
      if (q.t > 2.6) rings.splice(i, 1);
      else if (q.t > 0 && p.water) {
        const u = q.t / 2.6, r = p.h * (0.4 + out(u) * q.r * 0.6);
        stamp('ring', p.x, p.water, r, q.a * (1 - u) ** 2, r * 0.17);
      }
    }
    if (p.water) mirror(p, t, on);

    // A veil of light behind it, all the way over.
    if (t > FLY - 0.2 && t < DOWN + 1.2) { tail.unshift([p.x, p.y, p.h]); if (tail.length > 30) tail.pop(); } else tail.pop();
    for (let i = tail.length - 1; i > 1; i -= 1) { const f = 1 - i / 30, [x, y, h] = tail[i]; stamp(i % 3 ? 'amber' : 'rose', x, y + h * 0.16, h * (0.16 + f * 0.34), 0.13 * f); }

    const power = on * flick, reach = mix(1, 0.5, soft((t - FLY - 0.7) / 1.3));
    stamp('rose', p.x, p.y, p.h * (1.9 * reach + flash * 0.9), power * (0.26 + flash * 0.2));
    stamp('amber', p.x, p.y + p.h * 0.04, p.h * (1.15 * mix(0.4, 1, reach) + flash * 0.7), power * (0.62 + flash * 0.4));
    // Light gathers in the paper before the flame takes.
    if (t < LIT + 0.3) stamp('jade', p.x, p.y, p.h * 0.95, soft((t - 0.35) / 0.9) * 0.55 * (1 - on));
    if (flash > 0.02) {
      [[0, 1.5, 0.34], [0.16, 1.05, 0.22]].forEach(([wait, size2, power2]) => {
        const u = (t - LIT - wait) / 1.15;
        if (u <= 0 || u >= 1) return;
        stamp('ring', p.x, p.y, p.h * (0.4 + out(u) * size2), (1 - u) ** 2 * power2 * on);
      });
    }
    lantern(p, on);
    g.globalCompositeOperation = 'lighter';
    stamp('gold', p.x, p.y + p.h * 0.05, p.h * 0.62, power * (0.2 + flash * 0.65));

    // The words, from cool to warm on the way.
    if (t < 1.6) words.forEach((q) => {
      const u = (t - q.at) / q.long;
      if (u <= 0 || u >= 1) return;
      const e = u * u * (2.2 - 1.2 * u), v = 1 - e, wob = Math.sin(t * 7 + q.w) * 7 * v;
      const x = v * v * q.x + 2 * v * e * q.cx + e * e * p.x + wob, y = v * v * q.y + 2 * v * e * q.cy + e * e * p.y, a = Math.min(1, u * 7) * (1 - u ** 6);
      stamp('jade', x, y, q.r * 1.9, a * (1 - e) * 0.9); stamp('amber', x, y, q.r * 1.9, a * e * 0.9); stamp('spark', x, y, q.r * 0.42, a);
    });

    if (stage === 1 && t > FLY && Math.random() < dt * 62) ember(p.x + (Math.random() - 0.5) * p.h * 0.5, p.y + p.h * 0.28, (Math.random() - 0.5) * 34, 6 - Math.random() * 30);
    if (stage === 2 && t < REST && Math.random() < dt * 1.7) ember(p.x + (Math.random() - 0.5) * p.h * 0.4, p.y - p.h * 0.45, (Math.random() - 0.5) * 9, -14 - Math.random() * 16, Math.min(0.7, p.h / 90));
    for (let i = embers.length - 1; i >= 0; i -= 1) {
      const q = embers[i]; q.t += dt;
      if (q.t >= q.long) { embers.splice(i, 1); continue; }
      const drag = Math.exp(-dt * 1.9); q.vx *= drag; q.vy = q.vy * drag - 9 * dt;
      q.x += (q.vx + Math.sin(q.t * 3 + q.w) * 9) * dt; q.y += q.vy * dt;
      const u = q.t / q.long, a = Math.min(1, u * 9) * (1 - u) ** 1.5 * (0.75 + 0.25 * Math.sin(q.t * 17 + q.w));
      stamp(q.c, q.x, q.y, q.r * 1.7, a * 0.75); stamp('spark', q.x, q.y, q.r * 0.3, a);
    }
  };

  readyLetter().then((ready) => { if (dead) return; K = ready; raf = requestAnimationFrame(frame); }, () => onDown?.());
  return () => { dead = true; cancelAnimationFrame(raf); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); };
};
