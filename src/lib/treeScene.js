/*
 * The living part of a skill tree. The tree itself is a picture rendered in 3D (scripts/trees.py); each frame draws only
 * the light on top of it: the way to the chosen skill with sparks climbing it, and a few falling petals. When a tree opens
 * it grows: the roots spread, wood creeps along every branch, and blossom opens round each skill the light has reached.
 */
import { gpu } from './gpu';
import { calm } from './settings';
import { limbs, nodes } from '../data/skillTree';

const files = require.context('../art/tree', false, /-(wide|square|vine)\.webp$/), AIR = 44;
const urlOf = (limb, kind) => files(`./${limb}-${kind}.webp`);
const ready = new Map();

/** The picture of one tree, fetched once. It is unpacked away from the page, which would otherwise stop when the tree starts to grow. */
const pictureOf = (limb, kind) => {
  const url = urlOf(limb, kind);
  if (!ready.has(url)) {
    const img = new Image(), show = (src) => { img.src = src; return img.decode().catch(() => {}); };
    img.alt = '';
    ready.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(async (b) => { const [soft] = await Promise.all([createImageBitmap(b), show(URL.createObjectURL(b))]); return { img, soft }; })
      .catch(async () => { await show(url); return { img, soft: img }; }));
  }
  return ready.get(url);
};
const kindNow = () => (window.innerWidth < 620 ? 'vine' : window.innerWidth < 900 || window.innerWidth / window.innerHeight > 1.5 ? 'wide' : 'square');
/** Fetches the first tree early, so that it is there when the page opens. */
export const prefetchTree = () => pictureOf(limbs[0].id, kindNow());

let rehearsed = false;
/**
 * Draws a little of everything a growing tree is made of, off the page. The first time takes the graphics chip a moment:
 * the picture is handed over and each way of drawing is prepared. Behind the loading screen nobody sees it wait.
 */
export const rehearseTree = async () => {
  if (rehearsed || !gpu().on || !window.createImageBitmap) return;
  rehearsed = true;
  const { soft } = await prefetchTree(), kind = kindNow(), W = kind === 'vine' ? 420 : 1240, H = kind === 'vine' ? 900 : 700;
  const sheets = [[W / 4, H / 4], [W, H], [W, H]].map(([w, h]) => Object.assign(document.createElement('canvas'), { width: w, height: h })), [m, skin, ctx] = sheets.map((c) => c.getContext('2d'));
  const ball = (c, stops) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); };
  const line = (c) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(20, 20); c.lineTo(60, 90); c.lineTo(140, 60); c.stroke(); };
  m.strokeStyle = '#000'; m.shadowColor = '#000'; m.shadowBlur = 4; m.lineWidth = 8;
  m.save(); m.translate(90, 90); m.scale(40, 24); ball(m, [[0, 'rgba(0,0,0,1)'], [0.62, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); m.restore();
  line(m); m.shadowBlur = 0; m.globalAlpha = 0.5; m.fillRect(0, 0, W, H);
  skin.imageSmoothingQuality = 'high'; skin.drawImage(sheets[0], 0, 0, W, H);
  skin.globalCompositeOperation = 'source-in'; skin.drawImage(soft, 0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; ctx.strokeStyle = '#8fd8c4'; ctx.lineWidth = 3; line(ctx);
  ctx.save(); ctx.translate(200, 200); ctx.scale(24, 24); ball(ctx, [[0, 'rgba(255, 252, 238, .95)'], [0.28, '#8fd8c4aa'], [1, '#8fd8c400']]); ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#dbe9e4'; ctx.beginPath(); ctx.ellipse(300, 200, 4, 2, 0.6, 0, 7); ctx.fill();
  // Asking for a copy makes the browser really draw it, without holding the page.
  (await Promise.all(sheets.map((c) => createImageBitmap(c)))).forEach((b) => b.close());
};

// A share of the time goes to the branches, the rest to the last of the blossom.
const BRANCHES = 0.74, CURVE = 1.7;
export const GROW = 2.3, REGROW = 1.7;
const front = (p) => 1 - (1 - Math.min(1, p / BRANCHES)) ** CURVE;
/** When the growing wood reaches a skill, in seconds. */
export const arrival = (reach, first) => 0.12 + (first ? GROW : REGROW) * BRANCHES * (1 - (1 - Math.min(1, reach)) ** (1 / CURVE));

export function createTree(canvas, holder) {
  const ctx = canvas.getContext('2d');
  let plan = null, mine = [], chosen = null, over = null, grown = 0, lit = 0, time = 0, last = 0, raf = 0, dead = false, dpr = 1, petals = [], up = false, first = true, picture = null, soft = null;
  const cover = document.createElement('canvas'), skin = cover.getContext('2d'), mask = document.createElement('canvas'), m = mask.getContext('2d'), M = 0.25;

  /** Part of a line, ending exactly at its share. */
  const polyline = (c, pts, share = 1) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); const w = Math.min(1, share) * (pts.length - 1), n = Math.floor(w); for (let i = 1; i <= n; i += 1) c.lineTo(pts[i][0], pts[i][1]); if (n < pts.length - 1) { const a = pts[n], b = pts[n + 1]; c.lineTo(a[0] + (b[0] - a[0]) * (w - n), a[1] + (b[1] - a[1]) * (w - n)); } };
  const trace = (pts, share = 1) => polyline(ctx, pts, share);
  const spark = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255, 252, 238, .95)'); g.addColorStop(0.28, `${plan.tint}aa`); g.addColorStop(1, `${plan.tint}00`); ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const along = (pts, t) => { const w = Math.min(0.9999, Math.max(0, t)) * (pts.length - 1), a = pts[Math.floor(w)], b = pts[Math.floor(w) + 1], m = w % 1; return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]; };

  /** Draws as much of the tree as has grown. The mask is small, so its edges are soft. */
  const grow = () => {
    const { left, top, width, height } = plan.picture, r = plan.vine ? plan.r * 1.15 : plan.r, L = front(grown), root = plan.foot || { x: plan.spots[0].x, y: plan.spots[0].y };
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.clearRect(0, 0, mask.width, mask.height);
    m.setTransform(M, 0, 0, M, -left * M, -top * M);
    m.lineCap = 'round'; m.lineJoin = 'round'; m.strokeStyle = '#000'; m.shadowColor = '#000';
    const pool = (x, y, rx, ry, a = 1) => { if (rx < 1) return; m.save(); m.translate(x, y); m.scale(rx, ry); const g = m.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.62, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = g; m.fillRect(-1, -1, 2, 2); m.restore(); };
    const wide = 1 - (1 - Math.min(1, grown / 0.5)) ** 2.4;
    pool(root.x, root.y + (plan.vine ? 0 : height * 0.03), width * (plan.vine ? 0.4 : 0.6) * wide, plan.vine ? r * 4 * wide : height * 0.2 * wide);
    m.shadowBlur = r * 0.5 * M;
    mine.forEach((n) => {
      const way = plan.ways[n.id], far = plan.reach[n.id];
      if (!way) return;
      [[0, 0.7], [0.1, 1.5], [0.26, 2.8]].forEach(([late, w]) => { const share = Math.min(1, (L - late) / far); if (share <= 0) return; polyline(m, way, share); m.lineWidth = r * w; m.stroke(); });
      const since = (grown / BRANCHES - (1 - (1 - far) ** (1 / CURVE))) / 0.55, open = since <= 0 ? 0 : 1 - (1 - Math.min(1, since)) ** 2.6;
      if (open) { const [x, y] = way[way.length - 1]; pool(x, y, r * 4.6 * open, r * 4.2 * open); }
    });
    const rest = Math.max(0, (grown - 0.62) / 0.38);
    if (rest) { m.setTransform(1, 0, 0, 1, 0, 0); m.shadowBlur = 0; m.globalAlpha = rest * rest * (3 - 2 * rest); m.fillStyle = '#000'; m.fillRect(0, 0, mask.width, mask.height); }
    skin.globalCompositeOperation = 'source-over'; skin.clearRect(0, 0, cover.width, cover.height);
    skin.imageSmoothingQuality = 'high'; skin.drawImage(mask, 0, 0, cover.width, cover.height);
    skin.globalCompositeOperation = 'source-in'; skin.drawImage(soft, 0, 0, cover.width, cover.height);
  };
  const place = (el) => { const { left, top, width, height } = plan.picture; Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` }); };
  const settle = () => { place(picture); if (holder.firstChild !== picture || holder.childNodes.length > 1) holder.replaceChildren(picture); };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.translate(AIR, AIR);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    const quiet = calm(), k = plan.vine ? 0.6 : Math.max(0.7, plan.r / 32);
    mine.forEach((n) => {
      const way = plan.ways[n.id];
      if (!way) return;
      if (up && grown < 1) {      // light leads the growing wood
        const share = Math.min(1, front(grown) / plan.reach[n.id]), gone = Math.max(0, 1 - Math.max(0, grown / BRANCHES - (1 - (1 - plan.reach[n.id]) ** (1 / CURVE))) * 3.4), start = Math.min(1, grown * 9);
        trace(way, share); ctx.globalAlpha = 0.34 * gone * start; ctx.strokeStyle = plan.tint; ctx.lineWidth = 2.6 * k; ctx.stroke();
        const [x, y] = along(way, share); spark(x, y, 24 * k, gone * start);
      }
      const lead = n === chosen && !n.hub, also = n === over && !lead;
      if (!lead && !also) return;
      trace(way, lead ? lit : 1);
      ctx.globalAlpha = lead ? 0.3 : 0.2; ctx.lineWidth = 13 * k; ctx.strokeStyle = plan.tint; ctx.stroke();
      ctx.globalAlpha = lead ? 0.95 : 0.7; ctx.lineWidth = (lead ? 2.8 : 1.8) * Math.max(0.8, k); ctx.strokeStyle = lead ? '#f6f1dc' : plan.tint; ctx.stroke();
      if (quiet || also) return;
      if (lit < 1) { const [x, y] = along(way, lit); spark(x, y, 34 * k, 1); return; }
      for (let q = 0; q < 3; q += 1) { const t = (time * 0.19 + q / 3) % 1, [x, y] = along(way, t); spark(x, y, 18 * k, Math.sin(t * Math.PI)); }
    });
    ctx.globalCompositeOperation = 'source-over';
    if (!quiet && up && !plan.vine) petals.forEach((p) => {
      const t = (p.t + time * p.s) % 1, x = p.x + Math.sin(time * 0.7 + p.k) * 22 + t * 60, y = p.y + (plan.h - p.y) * t;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.75; ctx.fillStyle = p.k % 3 ? '#dbe9e4' : plan.tint;
      ctx.beginPath(); ctx.ellipse(x, y, 3.8 * k, (1 + 1.6 * Math.abs(Math.sin(time * 1.9 + p.k))) * k, time * 0.8 + p.k, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  const loop = (now) => {
    raf = 0;
    if (dead || !plan) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000), quiet = calm();
    last = now; time += dt;
    if (up && grown < 1) {
      grown = quiet ? 1 : Math.min(1, grown + dt / (first ? GROW : REGROW));
      if (picture) { if (grown < 1) grow(); else settle(); }
      if (grown === 1) first = false;
    }
    lit = quiet ? 1 : Math.min(1, lit + dt * 1.7);
    draw();
    if (!quiet) raf = requestAnimationFrame(loop); else last = 0;
  };
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };

  return {
    /** Shows another tree, or the same one at another size. */
    open: (next) => {
      const other = plan?.limb !== next.limb;
      plan = next; mine = nodes.filter((n) => n.limb === next.limb);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      // Without a graphics chip the light and the growing wood are worked out smaller. The grown tree is a picture, and stays sharp.
      const fits = (w, h, most) => (gpu().on ? 9 : Math.sqrt(most / (w * h)));
      dpr = Math.min(dpr, fits(next.w + AIR * 2, next.h + AIR * 2, 7e5));
      canvas.width = Math.round((next.w + AIR * 2) * dpr); canvas.height = Math.round((next.h + AIR * 2) * dpr);
      Object.assign(canvas.style, { left: `${-AIR}px`, top: `${-AIR}px`, width: `${next.w + AIR * 2}px`, height: `${next.h + AIR * 2}px` });
      petals = next.spots.filter((s, i) => i).slice(0, 9).map((s, i) => ({ x: s.x, y: s.y, t: (i * 0.37) % 1, s: 0.05 + (i % 5) / 90, k: i }));
      if (other) { grown = 0; up = false; picture = null; holder.replaceChildren(); delete holder.parentNode.dataset.up; }
      const begin = () => { if (up || dead || plan !== next) return; up = true; holder.parentNode.dataset.up = ''; wake(); };
      const late = setTimeout(begin, 1600); // the names do not wait for a slow connection
      pictureOf(next.limb, next.kind).then(({ img, soft: flat }) => {
        clearTimeout(late);
        if (dead || plan !== next) return;
        const missed = up && !picture;
        picture = img; soft = flat;
        if (grown >= 1 || calm()) { settle(); if (missed) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' }); begin(); return; }
        const q = Math.min(window.devicePixelRatio || 1, 1.25, fits(next.picture.width, next.picture.height, 5e5));
        cover.width = Math.round(next.picture.width * q); cover.height = Math.round(next.picture.height * q);
        mask.width = Math.max(1, Math.round(next.picture.width * M)); mask.height = Math.max(1, Math.round(next.picture.height * M));
        place(cover); holder.replaceChildren(cover);
        begin();
      });
      wake();
    },
    /** The other trees, so that they open at once. */
    fetch: () => limbs.forEach((l) => pictureOf(l.id, plan.kind)),
    choose: (n) => { if (n !== chosen) lit = 0; chosen = n; wake(); },
    hover: (n) => { over = n; wake(); },
    stop: () => { dead = true; cancelAnimationFrame(raf); },
  };
}
