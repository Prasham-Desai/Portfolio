/*
 * Where everything in a skill tree stands. The trees are modelled and rendered in 3D (scripts/trees.py) from the shapes
 * worked out here, one for wide windows, one for squarer ones and a climbing vine for phones. On the page a shape is
 * fitted to the space there is, and stones and names are sized to it, so the whole tree can always be read at once.
 */
import { nodes } from '../data/skillTree';

const leaves = (n) => (n.kids.length ? n.kids.reduce((s, k) => s + leaves(k), 0) : 1);
const under = (n) => 1 + n.kids.reduce((s, k) => s + under(k), 0);
const between = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const bez = (a, b, c, d, t) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; };
const curve = (p, q, r, s, wave, n = 30) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, w = Math.sin(t * Math.PI) * Math.sin(t * 5.2 + wave * 2.1) * Math.hypot(s[0] - p[0], s[1] - p[1]) * 0.03;
  return [bez(p[0], q[0], r[0], s[0], t) + w, bez(p[1], q[1], r[1], s[1], t) + w * 0.4];
});

/** The size each kind of tree is modelled at. The picture has this much air around it. */
export const MARGIN = 60;
const SIZES = { wide: [1120, 580], square: [700, 560] };
const HUB = 52, STONE = 34, U = 18; // U: the unit of the vine, one line of text
const CROWN = 40, SPREAD = { wide: 46, square: 32 }; // how far the blossoms reach above a shape, and past its sides

const rising = (list, [w, h]) => {
  const hub = list[0], cols = leaves(hub), tiers = Math.max(...list.map((n) => n.depth)), col = Math.min(w / cols, 250), at = new Map([[hub, { x: w / 2, y: h - HUB * 2.15 }]]);
  const root = at.get(hub), step = (root.y - STONE * 1.75) / tiers, arc = Math.min(step * 0.4, 62), drop = (x) => arc * ((x - w / 2) / (w / 2)) ** 2;
  const place = (n, from) => {
    let a = from;
    n.kids.forEach((k) => { place(k, a); a += leaves(k); });
    if (n.hub) return;
    const x = n.kids.length ? (at.get(n.kids[0]).x + at.get(n.kids[n.kids.length - 1]).x) / 2 : w / 2 + (from + 0.5 - cols / 2) * col;
    at.set(n, { x, y: root.y - n.depth * step + drop(x) });
  };
  place(hub, 0);
  const branches = list.slice(1).map((n, i) => {
    const b = at.get(n), a = at.get(n.parent), dx = b.x - a.x, dy = a.y - b.y;
    return { id: n.id, from: n.parent.id, depth: n.depth, under: under(n), leaf: !n.kids.length, pts: curve([a.x, a.y], n.parent.hub ? [a.x + dx * 0.34, a.y - dy * 0.42] : [a.x + dx * 0.42, a.y - dy * 0.3], [b.x - dx * 0.04, b.y + dy * 0.5], [b.x, b.y], i) };
  });
  return { w, h, at, branches, step, col, arc, foot: h - 8, tiers: Array.from({ length: tiers }, (_, i) => root.y - (i + 1) * step) };
};

const climbing = (list) => {
  const hubR = U * 1.75, x0 = hubR * 1.5, first = hubR * 1.5, row = U * 3.4, indent = U * 2.05;
  const at = new Map(list.map((n, i) => [n, n.hub ? { x: x0, y: first } : { x: x0 + n.depth * indent, y: first + hubR * 0.9 + (i - 0.35) * row }]));
  const branches = list.slice(1).map((n, i) => {
    const b = at.get(n), a = at.get(n.parent), bend = indent * 0.95, pts = [];
    for (let y = a.y; y < b.y - bend; y += 7) pts.push([a.x + Math.sin(y * 0.031 + a.x) * 2.4, y]);
    return { id: n.id, from: n.parent.id, depth: n.depth, under: under(n), leaf: !n.kids.length, pts: [...pts, ...curve([a.x, b.y - bend], [a.x, b.y - bend * 0.3], [a.x + bend * 0.3, b.y], [b.x, b.y], i, 12)] };
  });
  return { w: x0 + 3 * indent + U * 2.4, h: first + hubR * 0.9 + (list.length - 0.35) * row + 6, at, branches, step: row, col: indent, arc: 0, foot: 0, tiers: [] };
};

const known = new Map();
/** The shape a tree is modelled in: 'wide', 'square' or 'vine'. */
export const shapeOf = (limb, kind) => {
  const key = `${limb}-${kind}`;
  if (!known.has(key)) { const list = nodes.filter((n) => n.limb === limb); known.set(key, { list, ...(kind === 'vine' ? climbing(list) : rising(list, SIZES[kind])) }); }
  return known.get(key);
};

let pen = null;
/** How many lines a name takes in the room it has. */
const lines = (text, room, px) => {
  if (!pen) pen = document.createElement('canvas').getContext('2d');
  pen.font = `700 ${px}px "Alegreya Sans", "Segoe UI", sans-serif`;
  const gap = pen.measureText(' ').width;
  let count = 1, now = 0;
  text.split(' ').forEach((word) => { const w = pen.measureText(word).width; if (now && now + gap + w > room) { now = w; count += 1; } else now += (now ? gap : 0) + w; });
  return count;
};

const byName = (s, id) => s.list.find((n) => n.id === id).name;

/** Fits one tree to a box of w by h. A vine takes the height it needs. */
export const arrange = (limb, w, h, vine) => {
  const kind = vine ? 'vine' : w / h > 1.56 ? 'wide' : 'square', s = shapeOf(limb, kind), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 17;
  // The picture may be stretched a little to fill the box, never enough to see it.
  const fit = vine ? between(rem, 16.5, 20) / U : Math.min(w / (s.w + SPREAD[kind] * 2), h / (s.h + CROWN)), sx = vine ? fit : Math.min(w / (s.w + SPREAD[kind] * 2), fit * 1.12), sy = vine ? fit : Math.min(h / (s.h + CROWN), fit * 1.09);
  const left = vine ? 0 : (w - s.w * sx) / 2, top = vine ? 0 : h - s.h * sy, X = (x) => left + x * sx, Y = (y) => top + y * sy;
  const col = s.col * sx, step = s.step * sy, px = vine ? rem * (w < 345 ? 0.96 : 1.1) : col < rem * 5.8 || step < rem * 5.2 ? Math.max(14.5, rem * 0.88) : rem, room = Math.min(col - 6, rem * 10);
  // A name may run wider than its column where nothing stands beside it.
  const roomOf = (n) => {
    const p = s.at.get(n), beside = s.list.filter((m) => m !== n && !m.hub && Math.abs(s.at.get(m).y - p.y) < s.step * 0.8).map((m) => Math.abs(s.at.get(m).x - p.x) * sx - 6);
    return Math.max(room, Math.min(rem * 10, 2 * Math.min(X(p.x), w - X(p.x)) - 8, ...beside));
  };
  const most = Math.max(...s.list.map((n) => (n.hub || vine ? 1 : lines(n.name, roomOf(n) - 16, px))));
  const r = vine ? U * 1.16 * fit : between(Math.min((step - most * px * 1.12 - 14) / 2.75, col * 0.35), 16.5, 44);
  const spots = s.list.map((n) => { const p = s.at.get(n); return { id: n.id, x: X(p.x), y: Y(p.y), r: n.hub ? (vine ? U * 1.75 : HUB) * fit : n.kids.length && !vine ? r * 1.06 : r, room: vine || n.hub ? undefined : roomOf(n), px: vine && n.hub ? rem * 1.5 : px }; });
  // A name just above the root moves up a little, clear of the root's ring.
  if (!vine) spots.slice(1).forEach((q) => {
    const hub = spots[0], tall = lines(byName(s, q.id), q.room - 16, px) * px * 1.12 + 10, half = q.room / 2;
    if (Math.abs(q.x - hub.x) < hub.r * 1.3 + half * 0.6) q.y -= between(q.y + q.r * 1.3 + tall - (hub.y - hub.r * 1.36), 0, 18);
  });
  // The way the light takes from the root to each skill.
  const ways = {};
  s.branches.forEach((b) => { ways[b.id] = [...(ways[b.from] || []), ...b.pts.map(([x, y]) => [X(x), Y(y)])]; });
  // How long each way is, as a share of the longest: when the growing wood gets there.
  const reach = {};
  Object.entries(ways).forEach(([id, p]) => { reach[id] = p.reduce((sum, q, i) => (i ? sum + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0); });
  const longest = Math.max(1, ...Object.values(reach));
  Object.keys(reach).forEach((id) => { reach[id] /= longest; });
  return {
    reach,
    limb, kind, vine: !!vine, tint: s.list[0].tint, w, h: vine ? s.h * fit : h, r, spots, ways, foot: vine ? null : { x: X(s.w / 2), y: Y(s.foot) },
    arcs: s.tiers.map((y) => ({ y: Y(y), drop: s.arc * sy, x0: left, x1: left + s.w * sx })),
    picture: { left: X(-MARGIN), top: Y(-MARGIN), width: (s.w + MARGIN * 2) * sx, height: (s.h + MARGIN * 2) * sy },
  };
};
