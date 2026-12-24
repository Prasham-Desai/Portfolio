/*
 * Living backgrounds. One small WebGL canvas renders for every section and the result is copied
 * into the sections that are on screen, so the page never holds more than one extra GL context.
 * Modes: silk (folded glass), tiles (a lit isometric floor), lines (contours of light).
 */
const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uMouse;
uniform float uTime, uSeed, uGlow;
uniform int uMode;
uniform vec3 uA, uB, uC;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

float folds(vec2 p, float t) {
  for (float i = 1.0; i < 5.0; i++) {
    p.x += 0.62 / i * sin(i * 1.35 * p.y + t * 0.9 + i * 1.7 + uSeed);
    p.y += 0.54 / i * cos(i * 1.55 * p.x - t * 0.7 + i * 2.3 + uSeed * 1.7);
  }
  return sin(p.x * 1.3 + p.y * 1.1) * 0.5 + 0.5;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(asp, 1.0);
  vec2 m = (uMouse - 0.5) * vec2(asp, 1.0);
  float near = exp(-dot(p - m, p - m) * 7.0) * uGlow;
  float t = uTime * 0.16;
  vec3 c;

  if (uMode == 1) {
    // Isometric floor: tiles rise in light as waves cross them, and answer the pointer.
    vec2 q = vec2(p.x + p.y * 1.8, p.y * 1.8 - p.x) * 5.2 + vec2(uSeed);
    vec2 id = floor(q), f = fract(q);
    vec2 wm = vec2(m.x + m.y * 1.8, m.y * 1.8 - m.x) * 5.2 + vec2(uSeed);
    float edge = min(min(f.x, f.y), min(1.0 - f.x, 1.0 - f.y));
    float wave = pow(0.5 + 0.5 * sin(id.x * 0.75 + id.y * 0.5 - uTime * 0.9 + hash(id) * 1.6), 5.0);
    float touch = exp(-dot(id + 0.5 - wm, id + 0.5 - wm) * 0.22) * uGlow;
    float lit = clamp(wave * 0.75 + touch, 0.0, 1.0);
    c = mix(uA, uB, 0.18 + 0.6 * lit + 0.12 * hash(id + 3.0));
    c = mix(c, uC, lit * lit * 0.32);
    c += vec3(0.8, 0.86, 1.0) * smoothstep(0.55, 1.5, f.x + f.y) * (0.05 + 0.16 * lit);
    float rim = smoothstep(0.035, 0.012, edge);
    c = mix(c, mix(uB, vec3(1.0), 0.35), rim * (0.25 + 0.6 * lit));
    c *= 0.62 + 0.38 * smoothstep(1.25, 0.1, length(p * vec2(0.75, 1.0)));
  } else if (uMode == 2) {
    // Contours: a height map drawn as fine lit lines, like a level being surveyed.
    float h = folds(p * 0.95, t * 0.55) + near * 0.16;
    float k = h * 13.0, g = fwidth(k);
    float line = 1.0 - smoothstep(0.0, 1.5, abs(fract(k - 0.5) - 0.5) / g);
    float band = floor(k) / 13.0;
    c = mix(uA, uB, band * 0.62);
    float run = pow(0.5 + 0.5 * sin(floor(k + 0.5) * 1.9 + p.x * 3.0 - uTime * 1.1), 6.0);
    c += mix(uB, uC, h) * line * (0.28 + 0.95 * run);
    c += uC * near * 0.12;
  } else {
    // Satin: folds lit from above, with a tight highlight along each crest.
    vec2 e = vec2(0.012, 0.0), s = p * 1.15;
    float h = folds(s, t), hx = folds(s + e.xy, t), hy = folds(s + e.yx, t);
    vec3 n = normalize(vec3((h - hx) / e.x, (h - hy) / e.x, 1.7));
    vec3 l = normalize(vec3(-0.45 + m.x * 0.5, 0.75 + m.y * 0.4, 0.7));
    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 38.0);
    c = mix(uA * 0.72, uB, smoothstep(0.12, 1.0, diff) * 0.85);
    c = mix(c, uC, smoothstep(0.62, 1.0, h) * smoothstep(0.3, 0.95, diff) * 0.42);
    c += mix(uC, vec3(1.0), 0.55) * spec * (0.2 + 0.25 * near);
  }
  c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 128.0;
  o = vec4(c, 1.0);
}`;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const MODES = { silk: 0, tiles: 1, lines: 2 };
const items = new Set();
let gl = null, canvas = null, at = null, frame = 0, last = 0, broken = false;
const pointer = { x: 0, y: 0, on: 0 };

const setup = () => {
  if (gl || broken) return !broken;
  canvas = document.createElement('canvas');
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) { broken = true; return false; }
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('Background shader unavailable'); broken = true; return false; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  at = Object.fromEntries(['uRes', 'uMouse', 'uTime', 'uSeed', 'uGlow', 'uMode', 'uA', 'uB', 'uC'].map((n) => [n, gl.getUniformLocation(program, n)]));
  canvas.addEventListener('webglcontextlost', () => { broken = true; gl = null; });
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = e.pointerType === 'touch' ? 0 : 1; }, { passive: true });
  return true;
};

const paint = (it, now) => {
  const { el, ctx } = it;
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  // Soft shapes survive a low resolution, so this stays cheap on large screens. Line work gets more.
  const scale = Math.min(it.mode === 0 ? 0.75 : 1.25, (it.mode === 0 ? 1440 : 2400) / Math.max(w, h));
  const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
  if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
  if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
  it.now.forEach((c, i) => c.forEach((v, j) => { c[j] = v + (it.goal[i][j] - v) * (it.still ? 1 : 0.06); }));
  const r = el.getBoundingClientRect();
  it.mx += ((pointer.x - r.left) / r.width - it.mx) * 0.08;
  it.my += (1 - (pointer.y - r.top) / r.height - it.my) * 0.08;
  gl.viewport(0, 0, W, H);
  gl.uniform2f(at.uRes, W, H);
  gl.uniform2f(at.uMouse, it.mx, it.my);
  gl.uniform1f(at.uTime, now / 1000 + it.seed * 9);
  gl.uniform1f(at.uSeed, it.seed);
  gl.uniform1f(at.uGlow, it.still ? 0 : pointer.on);
  gl.uniform1i(at.uMode, it.mode);
  gl.uniform3fv(at.uA, it.now[0]); gl.uniform3fv(at.uB, it.now[1]); gl.uniform3fv(at.uC, it.now[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H);
};

const loop = (now) => {
  frame = 0;
  if (!gl) return;
  const live = [...items].filter((it) => it.visible && !it.still);
  if (now - last > 30) { last = now; live.forEach((it) => paint(it, now)); }
  if (live.length && !document.hidden) frame = requestAnimationFrame(loop);
};
const wake = () => { if (!frame && gl) frame = requestAnimationFrame(loop); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

export function addSilk(el, { mode, colors, seed, still }) {
  if (!setup()) return null;
  const it = { el, ctx: el.getContext('2d'), mode: MODES[mode], seed, still, visible: false, mx: 0.5, my: 0.5, now: colors.map(rgb), goal: colors.map(rgb) };
  items.add(it);
  const io = new IntersectionObserver(([e]) => {
    it.visible = e.isIntersecting;
    if (!it.visible) return;
    if (still && gl) paint(it, 0); else wake();
  }, { rootMargin: '10%' });
  io.observe(el);
  return {
    recolor(next) { it.goal = next.map(rgb); if (still && gl && it.visible) paint(it, 0); },
    remove() { io.disconnect(); items.delete(it); },
  };
}
