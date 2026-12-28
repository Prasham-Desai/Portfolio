/*
 * The curtain between the menus and a game: ink that floods the window from where it was touched, with a
 * bright wet edge, and later drains the same way. Drawn at full sharpness by the graphics chip.
 */
import { gpu } from './gpu';

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uFrom;
uniform vec3 uDark, uTint;
uniform float uAt, uOpen, uTime, uSeed;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
void main() {
  vec2 uv = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes, asp = vec2(uRes.x / uRes.y, 1.);
  vec2 q = (uv - uFrom) * asp, far = max(uFrom, 1. - uFrom) * asp;
  float curl = fbm(q * 2.3 + uSeed), fine = fbm(q * 7. + curl * 2.4 - uSeed);
  // How soon the front reaches this point.
  float when = length(q) / length(far) * .78 + (curl - .5) * .75 + (fine - .5) * .22 + .12;
  float d = uAt * 1.36 - .16 - when;
  if (uOpen > .5) d = -d;
  float px = fwidth(d) + .002, a = smoothstep(-px, px * 2.5, d);
  float rim = exp(-abs(d) * 46.), glow = exp(-max(d, 0.) * 6.);
  float smoke = fbm(q * 1.7 + vec2(uTime * .06, -uTime * .04) + curl);
  vec3 c = uDark * (.55 + smoke * .9) + uTint * (glow * .16 + smoke * smoke * .12) + mix(uTint, vec3(1.), .55) * rim * .85;
  a = max(a, rim * .55 * step(-.06, d));
  o = vec4(c * a, a);
}`;

export const createCurtain = (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  // Compiled in the background, where the browser offers that; asking for the result too soon would hold the page.
  const quiet = gl.getExtension('KHR_parallel_shader_compile');
  const pr = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); });
  gl.bindAttribLocation(pr, 0, 'p');
  gl.linkProgram(pr);
  let u = null, seed = 0;
  const ready = () => {
    if (u) return;
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) console.warn(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['uRes', 'uFrom', 'uDark', 'uTint', 'uAt', 'uOpen', 'uTime', 'uSeed'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  };

  /** Moves the ink. The promise settles when it has covered, or left, the window. */
  const run = ({ ms, open, from = [0.5, 0.5], dark, tint }) => new Promise((done) => {
    ready();
    // Ink in motion has soft edges: a small chip draws it with fewer pixels, and without a chip fewer still.
    const chip = gpu(), most = !chip.on ? 2.5e5 : chip.small ? 1.1e6 : 9e6;
    const k = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(most / (window.innerWidth * window.innerHeight)));
    canvas.width = Math.round(window.innerWidth * k); canvas.height = Math.round(window.innerHeight * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!open) seed = Math.random() * 40;
    const start = performance.now();
    let over = false;
    const draw = (now, at) => {
      gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uFrom, from[0], from[1]);
      gl.uniform3f(u.uDark, ...dark.map((v) => v / 255)); gl.uniform3f(u.uTint, ...tint.map((v) => v / 255));
      gl.uniform1f(u.uAt, at); gl.uniform1f(u.uOpen, open ? 1 : 0); gl.uniform1f(u.uTime, now / 1000 % 1000); gl.uniform1f(u.uSeed, seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const step = (now) => {
      if (over) return;
      const p = Math.min(1, (now - start) / ms), at = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      draw(now, at);
      if (p < 1) { requestAnimationFrame(step); return; }
      over = true; done();
    };
    requestAnimationFrame(step);
    // Frames stop in a background tab; the screen must still change.
    setTimeout(() => { if (!over) { over = true; done(); } }, ms + 1200);
  });
  /** Finishes setting up once the program is there. False while it is still being compiled. */
  const warm = () => { if (!quiet) return true; if (!gl.getProgramParameter(pr, quiet.COMPLETION_STATUS_KHR)) return false; ready(); return true; };
  return { run, warm };
};
