/* The rules of chess in small: every legal move, castling, en passant and promotion, and an opponent that looks one reply ahead. */
export const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
export const newGame = () => ({ b: [...START], white: true, ep: -1, castle: 'KQkq' });
const isWhite = (p) => p !== '.' && p === p.toUpperCase();
const mine = (p, w) => p !== '.' && isWhite(p) === w;
const DIRS = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] };
DIRS.q = [...DIRS.r, ...DIRS.b]; DIRS.k = DIRS.q;

const attacked = (b, sq, byWhite) => {
  const x = sq % 8, y = sq >> 3, at = (c, r) => (c < 0 || c > 7 || r < 0 || r > 7 ? null : b[r * 8 + c]), me = (l) => (byWhite ? l.toUpperCase() : l), d = byWhite ? 1 : -1;
  if (at(x - 1, y + d) === me('p') || at(x + 1, y + d) === me('p')) return true;
  if (DIRS.n.some(([c, r]) => at(x + c, y + r) === me('n')) || DIRS.k.some(([c, r]) => at(x + c, y + r) === me('k'))) return true;
  return DIRS.q.some(([c, r], i) => { for (let n = 1; n < 8; n += 1) { const p = at(x + c * n, y + r * n); if (p === null) return false; if (p !== '.') return p === me('q') || p === me(i < 4 ? 'r' : 'b'); } return false; });
};

export const apply = (g, m) => {
  const b = [...g.b], p = b[m.from], low = p.toLowerCase();
  b[m.to] = m.up ? (g.white ? 'Q' : 'q') : p; b[m.from] = '.';
  if (m.ep) b[m.ep] = '.';
  if (m.rook) { b[m.rook[1]] = b[m.rook[0]]; b[m.rook[0]] = '.'; }
  let castle = g.castle; const drop = (s) => { castle = [...castle].filter((c) => !s.includes(c)).join(''); };
  if (low === 'k') drop(g.white ? 'KQ' : 'kq');
  [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(([s, c]) => { if (m.from === s || m.to === s) drop(c); });
  return { b, white: !g.white, castle, ep: low === 'p' && Math.abs(m.to - m.from) === 16 ? (m.to + m.from) / 2 : -1 };
};
export const inCheck = (g, white = g.white) => attacked(g.b, g.b.indexOf(white ? 'K' : 'k'), !white);

export const legal = (g, only) => {
  const out = [], w = g.white;
  g.b.forEach((p, from) => {
    if (!mine(p, w) || (only !== undefined && only !== from)) return;
    const x = from % 8, y = from >> 3, low = p.toLowerCase(), add = (to, o) => out.push({ from, to, ...o });
    if (low === 'p') {
      const d = w ? -1 : 1, up = (r) => ({ up: r === 0 || r === 7 });
      if (g.b[from + d * 8] === '.') { add(from + d * 8, up(y + d)); if (y === (w ? 6 : 1) && g.b[from + d * 16] === '.') add(from + d * 16); }
      [-1, 1].forEach((s) => { const c = x + s, to = from + d * 8 + s; if (c < 0 || c > 7) return; if (g.b[to] !== '.' && !mine(g.b[to], w)) add(to, up(y + d)); else if (to === g.ep) add(to, { ep: from + s }); });
      return;
    }
    const far = 'rbq'.includes(low) ? 7 : 1;
    DIRS[low].forEach(([c, r]) => { for (let n = 1; n <= far; n += 1) { const X = x + c * n, Y = y + r * n; if (X < 0 || X > 7 || Y < 0 || Y > 7) break; const to = Y * 8 + X; if (mine(g.b[to], w)) break; add(to); if (g.b[to] !== '.') break; } });
    if (low === 'k' && !attacked(g.b, from, !w)) {
      const free = (l) => l.every((s) => g.b[s] === '.'), safe = (l) => l.every((s) => !attacked(g.b, s, !w));
      if (g.castle.includes(w ? 'K' : 'k') && free([from + 1, from + 2]) && safe([from + 1, from + 2])) add(from + 2, { rook: [from + 3, from + 1] });
      if (g.castle.includes(w ? 'Q' : 'q') && free([from - 1, from - 2, from - 3]) && safe([from - 1, from - 2])) add(from - 2, { rook: [from - 4, from - 1] });
    }
  });
  return out.filter((m) => !inCheck(apply(g, m), w));
};

const WORTH = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 0, '.': 0 };
const score = (b) => b.reduce((s, p, i) => s + (isWhite(p) ? 1 : -1) * (WORTH[p.toLowerCase()] + (p === '.' ? 0 : 0.04 * (3.5 - Math.abs((i % 8) - 3.5) + 3.5 - Math.abs((i >> 3) - 3.5)))), 0);
/** A sensible move: it weighs every reply, so it does not simply give pieces away. */
export const think = (g) => {
  const side = g.white ? 1 : -1; let best = null, top = -1e9;
  legal(g).forEach((m) => { const a = apply(g, m), replies = legal(a); let v = replies.length ? Math.min(...replies.map((r) => side * score(apply(a, r).b))) : inCheck(a) ? 999 : 0; v += Math.random() * 0.25; if (v > top) { top = v; best = m; } });
  return best;
};
