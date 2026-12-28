/*
 * The loading screen's sky: a real moon, mapped from orbit, that the light crosses as the files arrive,
 * over still water that mirrors it. One picture, one shader.
 */
import moonUrl from '../art/moon.webp';
import { gpu } from './gpu';

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uMoon;
uniform vec2 uRes, uAt;
uniform float uTime, uFull, uR, uHas, uGo;
uniform vec4 uStar;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 night(vec2 q, float px, float seen) {
  float up = clamp(q.y, -1., 1.), full = uFull;
  vec3 c = mix(vec3(.020, .062, .082), vec3(.008, .016, .030), smoothstep(-.35, .75, up));
  vec2 m = q - uAt;
  float r = length(m);
  c += vec3(.20, .36, .38) * full * (exp(-r * 3.4) * .34 + exp(-r * 9.) * .22);
  // Thin cloud drifting past.
  float cl = noise(q * vec2(1.6, 5.) + vec2(uTime * .02, 0.)) * noise(q * vec2(3.1, 11.) - vec2(uTime * .013, 3.));
  c += vec3(.09, .16, .18) * smoothstep(.18, .6, cl) * (.25 + full * .75) * exp(-abs(r - uR) * 1.6);
  // Stars: one in some cells, each with its own beat.
  vec2 g = q * 46., id = floor(g), f = fract(g) - .5;
  float h = hash(id);
  if (h > .80) {
    vec2 j = (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7;
    float s = smoothstep(px * 46. * 1.2, 0., length(f - j) - (h - .80) * .10);
    c += vec3(.75, .88, 1.) * s * (h - .72) * 3. * (.65 + .35 * sin(uTime * (1. + h * 3.) + h * 90.)) * (1. - full * .4 * exp(-r));
  }
  // A shooting star: a short bright head and a tail that thins out behind it.
  if (uStar.w > 0.) {
    vec2 dir = normalize(vec2(-.86, -.5)), d = q - uStar.xy;
    float along = dot(d, -dir), side = abs(dot(d, vec2(-dir.y, dir.x)));
    float tail = smoothstep(uStar.z, 0., along) * step(0., along);
    c += vec3(.8, .95, 1.) * tail * tail * smoothstep(px * (1. + 1.4 * tail), 0., side) * uStar.w * 1.3;
  }
  // The moon.
  vec2 k = m / uR;
  float d2 = dot(k, k), edge = smoothstep(1. + px / uR, 1. - px / uR, sqrt(d2));
  if (edge * seen > 0.) {
    vec3 n = vec3(k, sqrt(max(0., 1. - d2)));
    vec2 t = vec2(atan(n.x, n.z), asin(clamp(n.y, -1., 1.))) / 3.14159;
    t = vec2(t.x + .5, .5 - t.y);
    vec3 a = texture(uMoon, t).rgb * uHas + (1. - uHas) * .5;
    // Relief: brighter slopes face the light, which matters most along the edge of night.
    float e = .0016, hx = dot(texture(uMoon, t + vec2(e, 0.)).rgb - texture(uMoon, t - vec2(e, 0.)).rgb, vec3(.33)), hy = dot(texture(uMoon, t + vec2(0., e)).rgb - texture(uMoon, t - vec2(0., e)).rgb, vec3(.33));
    vec3 nn = normalize(n + vec3(-hx, hy, 0.) * 1.5 * uHas);
    float th = mix(2.95, .10, full);
    vec3 L = normalize(vec3(sin(th), .12 * (1. - full), cos(th)));
    float lit = smoothstep(-.03, .42, dot(nn, L)) * (.35 + .65 * smoothstep(-.05, .1, dot(n, L)));
    vec3 s = pow(a, vec3(1.25)) * vec3(1.22, 1.25, 1.2) * lit * 1.18 + a * vec3(.020, .045, .058);
    c = mix(c, s, edge);
  }
  return c;
}
void main() {
  float unit = min(uRes.x, uRes.y), px = 2. / unit;
  vec2 q = (gl_FragCoord.xy * 2. - uRes) / unit;
  q = q / (1. + uGo * .7) + vec2(0., uGo * .22);
  float sea = uAt.y - uR * 1.62;
  vec3 c;
  if (q.y > sea) c = night(q, px, 1.);
  else {
    // The lake: the same sky, upside down, combed by small waves.
    float k = sea - q.y, z = 1. / (k + .03);
    float w = noise(vec2(q.x * z * 1.1, z * 2.4 + uTime * .5)) - .5, v = noise(vec2(q.x * z * 3.1 + 9., z * 7. + uTime * .9)) - .5;
    vec2 m = vec2(q.x + (w * .16 + v * .08) * (k * 1.1 + .03), sea + k * 1.08 + (w * .22 + v * .12) * k);
    c = night(m, px * 2., 0.) * vec3(.62, .74, .78) * smoothstep(1.35, 0., k);
    // Moonlight breaks into a path of glints: long thin strokes that shorten towards the horizon.
    float path = exp(-pow((q.x - uAt.x) / (uR * (.34 + k * .9)), 2.)), t = uTime * .55;
    float n1 = noise(vec2(q.x * z * 1.7 + t * .4, z * 13. + t)), n2 = noise(vec2(q.x * z * 3.6 - t * .5, z * 27. - t * 1.4));
    float glint = smoothstep(.56, .86, n1 * .62 + n2 * .46) * smoothstep(0., .035, k);
    c += vec3(.66, .84, .86) * uFull * path * (glint * .62 + .05) * smoothstep(1.1, .1, k);
    c += vec3(.16, .30, .32) * uFull * smoothstep(.02, 0., k) * .5;
  }
  vec2 s = gl_FragCoord.xy / uRes - .5;
  c *= 1. - dot(s, s) * .7;
  o = vec4(c + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 160., 1.);
}`;

export const createMoon = (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;
  const pr = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); gl.attachShader(pr, s); });
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uRes', 'uAt', 'uTime', 'uFull', 'uR', 'uHas', 'uGo', 'uStar'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  let has = 0, want = 0, dead = false;
  const im = new Image();
  im.onload = () => {
    if (dead) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((w) => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
    want = 1;
  };
  im.src = moonUrl;
  // Where the moon hangs, and how large: shared with the ring drawn around it (styles/interface.css, .boot-ring).
  const place = { x: 0, y: 0.26, r: 0.42 }, light = !gpu().on;
  let low = null;
  const size = () => {
    const k = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * k); canvas.height = Math.round(canvas.clientHeight * k);
    if (!light && !gpu().small) return;
    // Without a graphics chip the sky is worked out small and stretched. The moon itself stays sharp.
    // A small chip does so only while the start screen fades, when it has the next scene to draw as well.
    const f = Math.min(1, Math.sqrt((light ? 3.4e5 : 1e6) / (canvas.width * canvas.height || 1)));
    if (low) { gl.deleteFramebuffer(low.fb); gl.deleteTexture(low.tex); }
    low = { w: Math.max(2, Math.round(canvas.width * f)), h: Math.max(2, Math.round(canvas.height * f)), fb: gl.createFramebuffer(), tex: gl.createTexture() };
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, low.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, low.w, low.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, low.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, low.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const fill = (w, h) => { gl.viewport(0, 0, w, h); gl.uniform2f(u.uRes, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  size();
  window.addEventListener('resize', size);
  let star = null, next = 1.2;
  return {
    place,
    draw(time, full, go = 0) {
      has += (want - has) * 0.06;
      if (time > next) { star = { t: time, x: 0.4 + Math.random() * 1.5, y: 0.55 + Math.random() * 0.45, d: 0.7 + Math.random() * 0.5 }; next = time + 2.6 + Math.random() * 3.4; }
      const p = star ? (time - star.t) / star.d : 1;
      gl.uniform2f(u.uAt, place.x, place.y);
      gl.uniform1f(u.uTime, time); gl.uniform1f(u.uFull, full); gl.uniform1f(u.uR, place.r); gl.uniform1f(u.uHas, has); gl.uniform1f(u.uGo, go);
      if (p < 1) gl.uniform4f(u.uStar, star.x - p * 1.5, star.y - p * 0.87, 0.55 * Math.sin(p * Math.PI) + 0.05, Math.sin(p * Math.PI)); else gl.uniform4f(u.uStar, 0, 0, 0, 0);
      const w = canvas.width, h = canvas.height;
      if (!low || (!light && !go)) { fill(w, h); return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, low.fb); fill(low.w, low.h);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, low.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, low.w, low.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (go > 0) return;
      const half = Math.min(w, h) / 2, r = place.r * half * 1.04;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(w / 2 + place.x * half - r), Math.floor(h / 2 + place.y * half - r), Math.ceil(r * 2), Math.ceil(r * 2));
      fill(w, h);
      gl.disable(gl.SCISSOR_TEST);
    },
    stop() { dead = true; window.removeEventListener('resize', size); },
  };
};
