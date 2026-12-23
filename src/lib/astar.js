// 8-way A* over a grid, without cutting corners past walls.
export function findPath(cols, rows, walls, start, goal) {
  const idx = (x, y) => y * cols + x;
  const sx = start % cols, sy = Math.floor(start / cols);
  const gx = goal % cols, gy = Math.floor(goal / cols);
  if (walls.has(goal)) return { path: [], visited: [] };

  const h = (x, y) => {
    const dx = Math.abs(x - gx), dy = Math.abs(y - gy);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };

  const g = new Array(cols * rows).fill(Infinity);
  const came = new Array(cols * rows).fill(-1);
  const closed = new Array(cols * rows).fill(false);
  const open = [{ i: start, f: h(sx, sy) }];
  const visited = [];
  g[start] = 0;

  while (open.length) {
    let best = 0;
    for (let k = 1; k < open.length; k += 1) if (open[k].f < open[best].f) best = k;
    const { i } = open.splice(best, 1)[0];
    if (closed[i]) continue;
    closed[i] = true;
    visited.push(i);

    if (i === goal) {
      const path = [i];
      while (came[path[0]] !== -1) path.unshift(came[path[0]]);
      return { path, visited };
    }

    const x = i % cols, y = Math.floor(i / cols);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = idx(nx, ny);
        if (walls.has(n) || closed[n]) continue;
        if (dx && dy && (walls.has(idx(x + dx, y)) || walls.has(idx(x, y + dy)))) continue;
        const cost = g[i] + (dx && dy ? Math.SQRT2 : 1);
        if (cost < g[n]) {
          g[n] = cost;
          came[n] = i;
          open.push({ i: n, f: cost + h(nx, ny) * 1.001 });
        }
      }
    }
  }
  return { path: [], visited };
}
