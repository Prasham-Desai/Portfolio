/*
 * The place behind every screen. Each picture comes with a map: red is depth, so the camera can lean
 * and mist can sit between near and far; green is open water, so the lake can answer the pointer.
 * Changing place sends one wide ripple across the screen, and the next place rises inside it.
 * WebGL2, no libraries beyond gsap for the camera.
 */
import { gsap } from 'gsap';
import { calm, finePointer } from './settings';
import { gpu } from './gpu';
import { onSky, sky } from './sky';

const art = require.context('../art', false, /\.(webp|mp4)$/);
const file = (name) => { try { return art(`./${name}`); } catch { return null; } };

// fx: mist, glow of the lights, softness (only behind upright captures), parallax · mist colour · brightness · what drifts in the air
// stand: on an upright screen the whole picture stands at the top, and may end behind the words below it
// focus: point of interest (phone: the same for upright screens) · sea: height of the horizon, where there is water
export const PLACES = {
  title: { fx: [0.4, 0.5, 0, 0.016], fog: [0.3, 0.5, 0.56], gain: 1.04, air: 3, focus: [0.62, 0.5], mid: [0.66, 0.5], phone: [0.5, 0.5], sea: 0.694, seaTall: 0.617, tall: true, sky: 1 },
  about: { art: 'grove', fx: [0.5, 0.7, 0, 0.02], fog: [0.14, 0.46, 0.42], gain: 0.86, air: 0, focus: [0.5, 0.5], phone: [0.52, 0.5] },
  careers: { art: 'path', fx: [0.5, 0.4, 0, 0.014], fog: [0.2, 0.42, 0.5], gain: 1.06, air: 1, focus: [0.5, 0.5], zoom: 1.02, tall: true, sky: 1, stand: true },
  systems: { art: 'night', fx: [0.32, 0.4, 0, 0.012], fog: [0.1, 0.34, 0.4], gain: 0.94, air: 2, focus: [0.5, 0.5], phone: [0.62, 0.5], sea: 0.706, sky: 1 },
  contact: { art: 'shore', fx: [0.4, 0.7, 0, 0.016], fog: [0.2, 0.42, 0.46], gain: 1, air: 0, focus: [0.5, 0.5], mid: [0.36, 0.5], phone: [0.29, 0.5], phoneZoom: 1.05, sea: 0.652, sky: 1 },
  wall: { art: 'wall', fx: [0, 0, 0, 0.008], fog: [0, 0, 0], gain: 0.7, air: 2, focus: [0.62, 0.5], phone: [0.73, 0.5] },
};

const DROPS = 10, TAPS = 3, STARS = 2;
const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uA, uB, uAd, uBd;
uniform vec2 uRes, uSizeA, uSizeB, uFocusA, uFocusB, uLook, uFrom;
uniform vec4 uFxA, uFxB, uDrop[${DROPS}], uTap[${TAPS}], uStar[${STARS}];
uniform vec3 uFogA, uFogB;
uniform float uTime, uMix, uGainA, uGainB, uPulse, uZoomA, uZoomB, uSeaA, uSeaB, uPlain, uSkyA, uSkyB, uPx;
uniform int uEase;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }

vec2 cover(vec2 uv, vec2 size, vec2 focus, float zoom) {
  float ra = uRes.x / uRes.y, ri = size.x / size.y;
  vec2 s = (ra > ri ? vec2(1., ri / ra) : vec2(ra / ri, 1.)) / zoom;
  return focus + (uv - .5) * s;
}
// Nine soft taps on a small mip: a wide, smooth blur for very little work.
vec3 soft(sampler2D tex, vec2 p, float lod) {
  vec2 e = exp2(lod) / vec2(textureSize(tex, 0));
  vec3 s = vec3(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += textureLod(tex, p + vec2(x, y) * e, lod).rgb * float((2 - abs(x)) * (2 - abs(y)));
  return s / 16.;
}
// Slope of the lake at a point of the picture, worked out on the water itself so rings lie flat.
vec2 lake(vec2 p, float sea, float asp) {
  float k = max(p.y - sea, .006);
  vec2 w = vec2((p.x - .5) * asp, 1.7) / k;
  vec2 push = (vec2(noise(vec2(w.x * 2.2, w.y * 1.1 - uTime * .5)), noise(vec2(w.x * 2.6 + 9., w.y * 1.4 + uTime * .42))) - .5) * .05;
  for (int i = 0; i < ${DROPS}; i++) {
    if (i >= (uEase > 0 ? 4 : ${DROPS})) break;
    vec4 d = uDrop[i];
    if (d.w <= 0.) continue;
    vec2 v = w - vec2((d.x - .5) * asp, 1.7) / max(d.y - sea, .006);
    float r = length(v), f = r - d.z * 1.35;
    push += v / (r + .02) * d.w * exp(-f * f * 5. - d.z * 1.15) * cos(f * 20.);
  }
  return push;
}
vec3 shot(sampler2D tex, sampler2D dep, vec2 uv, vec2 size, vec2 focus, vec4 fx, vec3 fog, float gain, float zoom, float sea, float sky) {
  vec2 p = cover(uv, size, focus, zoom);
  float d = texture(dep, p).r;
  d = texture(dep, p - uLook * fx.w * (d - .25)).r;
  p -= uLook * fx.w * (d - .25);
  float shine = 0.;
  if (sea > 0. && p.y > sea) {
    float wet = texture(dep, p).g;
    if (wet > .02) {
      float asp = size.x / size.y;
      vec2 push = lake(p, sea, asp);
      p += push * vec2(1. / asp, .6) * (p.y - sea) * .36 * wet;
      shine = max(0., dot(push, vec2(.45, -1.))) * wet;
    }
  }
  vec3 c = fx.z > 0. ? soft(tex, p, fx.z) : texture(tex, p).rgb;
  vec3 around = textureLod(tex, p, 5.).rgb;
  float lum = max(around.r, max(around.g, around.b));
  // Lanterns and the moon breathe, slowly.
  if (fx.y > 0.) c *= 1. + smoothstep(.4, .95, lum) * fx.y * (.12 * sin(uTime * .9 + p.x * 9.) + uPulse * .9);
  c += shine * (.05 + around * .9) * 1.5;
  float far = sky > 0. ? sky * smoothstep(.4, .8, texture(dep, p).b) * (1. - smoothstep(.3, .55, lum)) : 0.;
  if (far > 0.) {
    // Stars flicker, and now and then one falls.
    vec3 spark = max(c - around * 1.15, 0.);
    c += spark * far * .9 * sin(uTime * (1.4 + 2.6 * hash(floor(p * 420.))) + 40. * hash(floor(p * 420.) + 3.));
    for (int i = 0; i < ${STARS}; i++) {
      vec4 s = uStar[i];
      if (s.w <= 0.) continue;
      vec2 q = (p - s.xy) * vec2(size.x / size.y, 1.), dir = normalize(vec2(s.z < 0. ? .88 : -.88, .47));
      float along = -dot(q, dir), side = abs(dot(q, vec2(-dir.y, dir.x))), len = .24 * s.w;
      float tail = smoothstep(len, 0., along) * smoothstep(-uPx * 2., 0., along);
      float w = uPx * (.7 + 1.5 * tail);
      c += far * vec3(.78, .94, 1.) * s.w * (tail * tail * smoothstep(w, 0., side) * 1.25 + exp(-dot(q, q) * 9000.) * .7 + tail * exp(-side * 260.) * .07);
    }
  }
  if (fx.x > 0. && uEase < 2) {
    float f = fbm(vec2(p.x * 3.1 - uTime * .016, p.y * 6.4 + uTime * .005)) * fbm(vec2(p.x * 5.3 + uTime * .01, p.y * 9. + 4.));
    float band = smoothstep(.02, .3, d) * smoothstep(1., .42, d) + .35 * (1. - d) * smoothstep(.2, .7, p.y);
    c = mix(c, fog * (.4 + dot(c, vec3(.5))), clamp((f - .1) * 4., 0., 1.) * band * fx.x * (1. - .9 * smoothstep(.42, .8, lum)));
  }
  return c * gain;
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes;
  vec2 asp = vec2(uRes.x / uRes.y, 1.);
  // A touch anywhere bends the whole picture for a moment.
  for (int i = 0; i < ${TAPS}; i++) {
    if (uTap[i].w <= 0.) continue;
    vec2 v = (uv - uTap[i].xy) * asp;
    float r = length(v), f = r - uTap[i].z * .5;
    uv += v / (r + 1e-3) / asp * uTap[i].w * sin(f * 80.) * exp(-f * f * 420. - uTap[i].z * 2.6) * .011;
  }
  vec3 c;
  if (uMix <= 0.) c = shot(uA, uAd, uv, uSizeA, uFocusA, uFxA, uFogA, uGainA, uZoomA, uSeaA, uSkyA);
  else if (uPlain > .5) c = mix(shot(uA, uAd, uv, uSizeA, uFocusA, uFxA, uFogA, uGainA, uZoomA, uSeaA, uSkyA), shot(uB, uBd, uv, uSizeB, uFocusB, uFxB, uFogB, uGainB, uZoomB, uSeaB, uSkyB), uMix);
  else {
    vec2 q = (uv - uFrom) * asp, far = max(uFrom, 1. - uFrom) * asp;
    float r = length(q), f = r - uMix * (length(far) + .5) + .12 + (noise(q * 4. + uTime * .3) - .5) * .1;
    float band = exp(-f * f * 26.), wave = sin(f * 38.) * band;
    uv += q / (r + 1e-3) / asp * wave * .03;
    float k = smoothstep(.1, -.1, f);
    vec3 a = k < 1. ? shot(uA, uAd, uv, uSizeA, uFocusA, uFxA, uFogA, uGainA, uZoomA, uSeaA, uSkyA) : vec3(0.);
    vec3 b = k > 0. ? shot(uB, uBd, uv, uSizeB, uFocusB, uFxB, uFogB, uGainB, uZoomB, uSeaB, uSkyB) : vec3(0.);
    c = mix(a, b, k) * (1. - band * .2) + vec3(.6, .86, .84) * max(0., wave) * .1;
  }
  vec2 v = uv - .5;
  c *= 1. - dot(v, v) * .5;
  o = vec4(c + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 170., 1.);
}`;

// Particles have no memory: every position follows from a seed and the time.
// 0 fireflies, 1 falling mist, 2 dust in moonlight, 3 blossom.
const PVERT = `#version 300 es
in vec4 s;
uniform float uTime, uKind, uFade, uUnit, uAspect;
uniform vec2 uHand;
out float vA, vKind, vTurn, vTone;
void main() {
  float t = uTime, y, x, a = 1., size;
  vKind = uKind; vTone = s.w; vTurn = t * (.7 + s.w * 1.8) + s.x * 6.;
  if (uKind < .5) { x = s.x + sin(t * (.13 + .1 * s.w) + s.y * 30.) * .06; y = s.y * .75 + sin(t * (.17 + .12 * s.z) + s.x * 20.) * .07; size = 2. + 5. * s.z * s.z; a = smoothstep(.25, 1., sin(t * (.5 + s.w) + s.x * 50.)) * step(s.z, .6); }
  else if (uKind < 1.5) { y = 1. - fract(s.y + t * (.012 + .03 * s.z)); x = fract(s.x - t * (.01 + .02 * s.z) + sin(t * .3 + s.w * 9.) * .02); size = 1. + 4. * s.z * s.z * s.z; a = .6 * (.35 + .65 * s.z); }
  else if (uKind < 2.5) { y = fract(s.y + sin(t * .11 + s.w * 6.) * .06 + t * .003); x = fract(s.x + sin(t * .09 + s.z * 7.) * .07 + t * .004); size = 1. + 3. * s.z * s.z; a = .5 * (.5 + .5 * sin(t * .6 + s.x * 40.)) * sin(y * 3.14); }
  else { float f = fract(s.x + t * (.018 + .026 * s.z)); x = -.08 + f * 1.16; y = s.y - f * .3 + sin(t * (.6 + s.w * .6) + s.x * 20.) * .04; size = 4. + 9. * s.z * s.z; a = smoothstep(0., .08, f) * smoothstep(1., .9, f) * step(s.w, .55); }
  vec2 p = vec2(x, y) * 2. - 1.;
  vec2 d = (p - uHand) * vec2(uAspect, 1.);
  p += normalize(d + 1e-4) * .14 * exp(-dot(d, d) * 20.) / vec2(uAspect, 1.);
  vA = a * uFade;
  gl_Position = vec4(p, 0., 1.);
  gl_PointSize = size * uUnit;
}`;
const PFRAG = `#version 300 es
precision highp float;
in float vA, vKind, vTurn, vTone;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float r = dot(p, p);
  if (vKind < .5) { float g = exp(-r * 4.) * smoothstep(1., .5, r); o = vec4(mix(vec3(.35, .8, .66), vec3(.9, 1., .95), g) * g * vA, 0.); }
  else if (vKind < 2.5) { float g = exp(-r * 3.) * smoothstep(1., .4, r); o = vec4(vec3(.72, .9, .92) * g * vA * .8, 0.); }
  else { float c = cos(vTurn), s = sin(vTurn); p = mat2(c, -s, s, c) * p; p.y /= .3 + .34 * abs(sin(vTurn * .7)); p.x += p.y * p.y * .2;
    float g = smoothstep(1., .5, dot(p, p)); if (g < .01) discard; vec3 k = mix(vec3(.5, .52, .74), vec3(.88, .84, .96), vTone * 1.8) * (.5 + .4 * abs(cos(vTurn * .7))); o = vec4(k * g * vA, g * vA); }
}`;

let world = null;
export const getWorld = () => world;

export function createWorld(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const compile = (vs, fs, names) => {
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    return { pr, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(pr, n)])) };
  };
  const main = compile(VERT, FRAG, ['uA', 'uB', 'uAd', 'uBd', 'uRes', 'uSizeA', 'uSizeB', 'uFocusA', 'uFocusB', 'uLook', 'uFrom', 'uFxA', 'uFxB', 'uDrop', 'uTap', 'uFogA', 'uFogB', 'uTime', 'uMix', 'uGainA', 'uGainB', 'uPulse', 'uZoomA', 'uZoomB', 'uSeaA', 'uSeaB', 'uPlain', 'uSkyA', 'uSkyB', 'uPx', 'uEase', 'uStar']);
  const dust = compile(PVERT, PFRAG, ['uTime', 'uKind', 'uFade', 'uUnit', 'uAspect', 'uHand']);
  if (!main || !dust) return null;

  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pAt = gl.getAttribLocation(main.pr, 'p');
  gl.enableVertexAttribArray(pAt); gl.vertexAttribPointer(pAt, 2, gl.FLOAT, false, 0, 0);
  const COUNT = finePointer() ? 130 : 60;
  const motes = gl.createVertexArray();
  gl.bindVertexArray(motes);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: COUNT * 4 }, Math.random), gl.STATIC_DRAW);
  const sAt = gl.getAttribLocation(dust.pr, 's');
  gl.enableVertexAttribArray(sAt); gl.vertexAttribPointer(sAt, 4, gl.FLOAT, false, 0, 0);

  const flat = (r, g) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, r, 255]));
    return { tex, w: 16, h: 9 };
  };
  const none = flat(8, 8), even = flat(64, 0);
  const cache = new Map();
  // Pictures arriving together take turns: one strip a frame between them.
  let line = Promise.resolve();
  const turn = () => { line = line.then(() => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); })); return line; };
  const load = (url, mips = true) => {
    if (!url) return Promise.resolve(even);
    if (cache.has(url)) { const hit = cache.get(url); cache.delete(url); cache.set(url, hit); return hit; }
    // Decoded away from the main thread, so a large picture never holds up a frame.
    const job = fetch(url).then((r) => r.blob())
      .then((b) => (window.createImageBitmap ? createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) : new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; })))
      .then(async (im) => {
        // Handed to the graphics chip in strips, one a frame: a 4K picture in one go would hold everything up.
        const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, tex = gl.createTexture(), rows = Math.max(64, Math.ceil(7e5 / w));
        const at = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); };
        at();
        gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
        for (let y = 0; y < h; y += rows) {
          if (w * h > 1e6) await turn();
          at();
          gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(rows, h - y), gl.RGBA, gl.UNSIGNED_BYTE, im);
          gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        }
        if (mips) { await turn(); at(); gl.generateMipmap(gl.TEXTURE_2D); }
        const made = { tex, w, h };
        im.close?.();
        job.made = made;
        return made;
      }).catch(() => { cache.delete(url); return none; });
    cache.set(url, job);
    // Keep the last few places; graphics memory is not endless.
    if (cache.size > 14) {
      const old = [...cache.entries()].find(([, j]) => j.made && ![cur, next].some((q) => q && (q.img === j.made || q.depth === j.made)));
      if (old) { gl.deleteTexture(old[1].made.tex); cache.delete(old[0]); }
    }
    return job;
  };

  let cur = null, next = null, mix = 0, plain = false, wanted = 0, W = 1, H = 1, scale = 1, ease = gpu().small ? 2 : 0, resting = false; // a small chip starts where it would settle anyway
  let video = null, rolling = null, ordered = null;
  // While the start screen covers everything, the scene behind it is drawn a few times to have it ready, and then waits.
  let veiled = false, readied = 0;
  const look = { x: 0, y: 0, tx: 0, ty: 0 }, hand = { x: 9, y: 9 };
  /*
   * Without a graphics chip the processor works out every pixel. Showing a large picture costs it little, but working
   * one out sixty times a second is too much. So a picture at rest is kept, and freshened a few rows at a time: it stays
   * sharp and the water still moves. While the picture itself moves, a smaller one is drawn and stretched.
   */
  let light = !gpu().on, sheets = null, work = 2.4e5, row = 0, whole = false, blank = true, was = '';
  const sheet = (w, h) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, w, h, drop: () => { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); } };
  };
  const paper = () => {
    if (sheets && sheets.full.w === W && sheets.full.h === H) return sheets;
    sheets?.full.drop(); sheets?.low.drop();
    const k = Math.min(1, Math.sqrt(5.1e5 / (W * H)));
    sheets = { full: sheet(W, H), low: sheet(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k))) };
    row = 0; whole = false; blank = true;
    return sheets;
  };
  const drops = new Float32Array(DROPS * 4), taps = new Float32Array(TAPS * 4);
  const from = [0.5, 0.5];
  const stars = new Float32Array(STARS * 4), falls = Array.from({ length: STARS }, () => ({ at: 0, long: 0 }));
  let dropAt = 0, tapAt = 0, lastDrop = [0, 0];
  let pulse = 0, time = Math.random() * 60, last = 0, frame = 0, slow = 0, frames = 0, stuck = 0;
  const watchers = new Set();
  const portrait = () => sky.upright;
  // Under a thumb the picture holds still: no sway, no bending, and one place melts into the next.
  const touch = !finePointer();
  const sharp = () => Math.min(window.devicePixelRatio || 1, finePointer() ? 2 : 2.2);
  /** The smallest copy of a picture that still has a pixel for every pixel of this window. */
  const pick = (base, tall) => {
    const w = sky.w * sharp(), h = sky.h * sharp();
    const need = tall ? Math.max(w, h * 9 / 16) : Math.max(w, h * 16 / 9), name = tall ? `${base}-tall` : base;
    return (need <= (tall ? 1000 : 1500) && file(`${name}-small.webp`)) || (!tall && need <= (light ? 2700 : 2300) && file(`${name}-mid.webp`)) || file(`${name}.webp`);
  };

  const source = (name) => {
    const p = PLACES[name], base = p.art || name;
    if (p.tall && portrait()) return [pick(base, true), file(`${base}-tall-depth.webp`)];
    return [pick(base, false), file(`${base}-depth.webp`)];
  };

  /** Fetches the picture for a place without showing it. */
  const prepare = (name) => Promise.all([load(source(name)[0]), load(source(name)[1], false)]);

  /** How much of a picture fits on screen at a zoom, as fractions of its width and height. */
  const span = (q, zoom) => {
    const ra = sky.w / sky.h, ri = q.img.w / q.img.h;
    return ra > ri ? [1 / zoom, ri / ra / zoom] : [ra / ri / zoom, 1 / zoom];
  };
  const held = (q) => { const s = span(q, q.cam.zoom), low = 1 - s[1] / 2 + (q.stand && portrait() ? 0.5 : 0); return [Math.min(1 - s[0] / 2, Math.max(s[0] / 2, q.cam.x)), Math.min(low, Math.max(s[1] / 2, q.cam.y))]; };
  /** Where the camera of a place rests. */
  const homeOf = (p) => {
    if (p.stand && portrait()) {
      const wide = sky.w / sky.h / (9 / 16), zoom = Math.max(0.84, Math.min(1, wide) / 0.985);
      return { x: 0.5, y: 0.012 + Math.min(1, 1 / wide) / zoom / 2, zoom };
    }
    const f = (portrait() && p.phone) || (sky.w <= 1180 && p.mid) || p.focus;
    return { x: f[0], y: f[1], zoom: (portrait() ? p.phoneZoom : p.zoom) || 1.045 };
  };

  async function show(what, instant) {
    const ticket = (wanted += 1);
    const p = what.image ? { fx: [0, 0, what.blur ?? 0, 0.014], fog: [0, 0, 0], gain: what.gain ?? 0.6, air: what.air ?? 2, focus: what.focus || [0.5, 0.5] } : PLACES[what.place];
    const tall = p.tall && portrait(), key = what.image || `${what.place}${tall ? '-tall' : ''}`;
    if ((next || cur)?.key === key) return;
    const [img, depth] = what.image ? [await load(what.image), even] : await prepare(what.place);
    if (ticket !== wanted) return;
    if (next) { cur = next; next = null; mix = 0; }
    const spec = { ...p, img, depth, key, name: what.place, sea: (tall && p.seaTall) || p.sea || 0, cam: homeOf(p), home: homeOf(p) };
    if (!cur || instant || calm()) { cur = spec; next = null; mix = 0; } else { next = spec; mix = 0.0001; plain = touch; }
    if (ordered && ordered.name === what.place) aim(...ordered.args);
    ordered = null;
    wake();
  }

  /**
   * Moves the camera of a place so that a point of its picture lands on a point of the screen.
   * Without a point it goes home. If the place is still loading, the move waits for it.
   * With `above`, it stays home as long as the point is higher on the screen than that, and otherwise moves just enough.
   */
  function aim(name, to, seconds = 2.1) {
    const q = next || cur;
    if (q?.name !== name) { ordered = { name, args: [name, to, seconds] }; return; }
    let goal = q.home;
    if (to?.above) {
      const s = span(q, goal.zoom), over = (to.v - goal.y) / s[1] + 0.5 - to.above;
      if (over > 0) goal = { ...goal, y: goal.y + over * s[1] };
    } else if (to) {
      const s = span(q, to.zoom), clamp = (v, h) => Math.min(1 - h / 2, Math.max(h / 2, v));
      goal = { zoom: to.zoom, x: clamp(to.u - (to.x - 0.5) * s[0], s[0]), y: clamp(to.v - (to.y - 0.5) * s[1], s[1]) };
    }
    gsap.to(q.cam, { ...goal, duration: calm() ? 0 : seconds, ease: 'power3.inOut', overwrite: true, onComplete: () => { if (calm()) draw(0); } });
    wake();
  }

  // ---------------------------------------------------------------- the opening shot
  const filmUrl = file('title.mp4');   // the opening shot, at the size of a 1440p screen
  const canRoll = () => filmUrl && !light && !portrait() && !calm() && finePointer() && !navigator.connection?.saveData;
  /** Loads the opening shot. It ends exactly on the still picture. */
  const loadFilm = () => new Promise((done) => {
    if (!canRoll()) { done(false); return; }
    video = document.createElement('video');
    Object.assign(video, { src: filmUrl, muted: true, playsInline: true, preload: 'auto' });
    video.addEventListener('canplaythrough', () => done(true), { once: true });
    video.addEventListener('error', () => { video = null; done(false); }, { once: true });
    setTimeout(() => done(!!video && video.readyState > 2), 7000);
  });
  /** Plays it. The promise settles when the picture has come to rest, or was skipped. */
  const roll = () => new Promise((done) => {
    if (!video || !cur || cur.name !== 'title') { done(); return; }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    const still = cur, live = { ...still, key: 'film', img: { tex, w: video.videoWidth, h: video.videoHeight }, fx: [still.fx[0], 0, 0, 0], sea: 0 };
    const end = (skipped) => {
      if (!rolling) return;
      rolling = null;
      // The film ends on the still, give or take a blade of grass: dissolve. If it was skipped, let the water carry it.
      if (cur === live) { next = still; mix = 0.0001; plain = !skipped; from[0] = from[1] = 0.5; if (plain) still.ease = 0; }
      video.pause();
      setTimeout(() => { if (cur !== live && next !== live) gl.deleteTexture(tex); }, 4000);
      done();
    };
    rolling = { live, end, at: -1 };
    video.addEventListener('ended', () => end(false), { once: true });
    video.play().then(() => { if (rolling) { rolling.go = true; wake(); } }).catch(() => end(false));
  });
  const filmFrame = () => {
    if (!rolling?.go || video.readyState < 2 || rolling.at === video.currentTime) return;
    gl.bindTexture(gl.TEXTURE_2D, rolling.live.img.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    rolling.at = video.currentTime;
    if (cur.name === 'title') cur = rolling.live;
  };

  const resize = () => {
    // One pixel drawn for every pixel shown, up to 4K.
    const { w, h } = sky, k = Math.min(sharp(), 3840 / Math.max(w, h, 1)) * scale;
    W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const q = next || cur, name = q?.name;
    if (name && !rolling) {
      const p = PLACES[name];
      if (p.tall && q.key !== `${name}${portrait() ? '-tall' : ''}`) show({ place: name }, true);
      else { const was = q.home; q.home = homeOf(p); if (q.cam.x === was.x && q.cam.y === was.y) Object.assign(q.cam, q.home); }
    }
    if (calm()) draw(0);
  };

  const bind = (unit, tex, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex.tex); gl.uniform1i(loc, unit); };
  const send = (q, s) => {
    const u = main.u;
    bind(s === 'A' ? 0 : 2, q.img, u[`u${s}`]);
    bind(s === 'A' ? 1 : 3, q.depth, u[`u${s}d`]);
    gl.uniform2f(u[`uSize${s}`], q.img.w, q.img.h);
    gl.uniform2f(u[`uFocus${s}`], ...held(q));
    gl.uniform4f(u[`uFx${s}`], q.fx[0], q.fx[1], q.fx[2], calm() ? 0 : q.fx[3] * (q.ease ?? 1));
    gl.uniform3f(u[`uFog${s}`], ...q.fog);
    gl.uniform1f(u[`uGain${s}`], q.gain);
    gl.uniform1f(u[`uZoom${s}`], q.cam.zoom);
    gl.uniform1f(u[`uSea${s}`], q.sea || 0);
    gl.uniform1f(u[`uSky${s}`], q.sky && !calm() ? 1 : 0);
  };
  const drift = (kind, fade) => {
    gl.uniform1f(dust.u.uKind, kind);
    gl.uniform1f(dust.u.uFade, fade);
    gl.drawArrays(gl.POINTS, 0, COUNT);
  };

  function draw(dt) {
    if (!cur) return;
    time += dt;
    if (next) { mix += dt / 1.7; if (mix >= 1) { cur = next; next = null; mix = 0; plain = false; } }
    if (cur.ease < 1) cur.ease = Math.min(1, cur.ease + dt * 0.6);
    const idle = calm() || touch ? 0 : 1;
    if (light) look.tx = look.ty = 0;
    look.x += (look.tx + Math.sin(time * 0.23) * 0.22 * idle - look.x) * Math.min(1, dt * 2.2);
    look.y += (look.ty + Math.sin(time * 0.17) * 0.16 * idle - look.y) * Math.min(1, dt * 2.2);
    pulse *= Math.exp(-dt * 0.9);
    for (let i = 0; i < DROPS; i += 1) { drops[i * 4 + 2] += dt; if (drops[i * 4 + 2] > 5) drops[i * 4 + 3] = 0; }
    for (let i = 0; i < TAPS; i += 1) { taps[i * 4 + 2] += dt; if (taps[i * 4 + 2] > 2) taps[i * 4 + 3] = 0; }
    // A falling star every few seconds. x, y, direction, brightness.
    for (let i = 0; i < STARS; i += 1) {
      const f = falls[i];
      if (time > f.at + f.long) { f.at = time + 2.5 + Math.random() * 8; f.long = 0.6 + Math.random() * 0.6; f.dir = Math.random() < 0.7 ? 1 : -1; f.x = f.dir > 0 ? 0.35 + Math.random() * 0.65 : Math.random() * 0.6; f.y = 0.03 + Math.random() * 0.25; f.go = 0.22 + Math.random() * 0.2; }
      const t = (time - f.at) / f.long;
      stars.set(t > 0 && t < 1 && !light ? [f.x - f.dir * t * f.go * 0.88, f.y + t * f.go * 0.47 * 1.78, f.dir, Math.sin(t * Math.PI)] : [0, 0, 0, 0], i * 4);
    }
    filmFrame();
    gl.disable(gl.BLEND);
    gl.useProgram(main.pr);
    gl.bindVertexArray(quad);
    const u = main.u;
    gl.uniform2f(u.uLook, look.x, look.y);
    gl.uniform2f(u.uFrom, from[0], from[1]);
    gl.uniform4fv(u.uDrop, drops); gl.uniform4fv(u.uTap, taps); gl.uniform4fv(u.uStar, stars);
    gl.uniform1i(u.uEase, light ? 2 : ease);
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uMix, next ? mix * mix * (3 - 2 * mix) : 0); gl.uniform1f(u.uPulse, pulse); gl.uniform1f(u.uPlain, plain ? 1 : 0);
    const own = light && !calm() ? paper() : null; // before the pictures are handed over: making one borrows their place
    send(cur, 'A'); send(next || cur, 'B');
    const fill = (w, h) => { gl.viewport(0, 0, w, h); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uPx, 1 / h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (own) {
      const { full, low } = own, c = (next || cur).cam, now = `${(next || cur).key} ${c.x} ${c.y} ${c.zoom}`;
      const moving = blank || !!next || now !== was;
      was = now; blank = false;
      if (moving) { whole = false; row = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, low.fb); fill(low.w, low.h); } else {
        const rows = Math.min(H, Math.max(8, Math.ceil(work / W)));
        gl.bindFramebuffer(gl.FRAMEBUFFER, full.fb);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, row, W, rows);
        fill(W, H);
        gl.disable(gl.SCISSOR_TEST);
        row += rows;
        if (row >= H) { row = 0; whole = true; }
      }
      const from = whole ? full : low;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, whole ? gl.NEAREST : gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
    } else fill(W, H);
    if (!calm()) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(dust.pr); gl.bindVertexArray(motes);
      gl.uniform1f(dust.u.uTime, time); gl.uniform1f(dust.u.uUnit, (H / 900) * (portrait() ? 0.95 : 1.5)); gl.uniform1f(dust.u.uAspect, W / H);
      gl.uniform2f(dust.u.uHand, hand.x, hand.y);
      drift(cur.air, next ? 1 - mix : 1);
      if (next) drift(next.air, mix);
    }
    watchers.forEach((f) => f(place));
  }

  /** Where a point of the current picture (0–1, from its top left) sits on the page, in CSS pixels. */
  const place = (u, v, depth = 0.4) => {
    const q = next || cur;
    if (!q) return [0, 0];
    const s = span(q, q.cam.zoom), f = held(q), k = calm() ? 0 : q.fx[3] * (depth - 0.25);
    return [((u + look.x * k - f[0]) / s[0] + 0.5) * sky.w, ((v + look.y * k - f[1]) / s[1] + 0.5) * sky.h];
  };

  /** Lets something fall on the lake at a point of the screen, 0–1. Nothing happens where there is no water. */
  const drop = (x, y, strength = 0.5) => {
    const q = next || cur;
    if (!q?.sea || light || calm()) return;
    const s = span(q, q.cam.zoom), f = held(q), v = f[1] + (y - 0.5) * s[1];
    if (v < q.sea + 0.012) return;
    drops.set([f[0] + (x - 0.5) * s[0], v, 0, strength], dropAt * 4);
    dropAt = (dropAt + 1) % DROPS;
  };

  let scrolled = 0;
  const loop = (now) => {
    frame = 0;
    // While a thumb scrolls the page the picture rests, and the phone has only the page to move.
    if (touch && !next && now - scrolled < 160) { last = 0; frame = requestAnimationFrame(loop); return; }
    const real = (now - (last || now)) / 1000, dt = Math.min(0.05, real);
    last = now;
    draw(dt);
    if (veiled && cur && !next && (readied += 1) > 3) return;
    // If the machine cannot keep up, drop the costly extras first (mist, spare ripples) and keep the picture sharp.
    if (real > 0 && real < 0.2 && !rolling) { frames += 1; if (real > 0.021) slow += 1; if (frames >= 70) { if (slow > (light ? 9 : 32)) { if (light) work = Math.max(4e4, work * 0.65); else if (ease < 2) ease += 1; else if (scale > 0.76) { scale *= 0.87; resize(); } else if (finePointer() && (stuck += 1) > 2) { light = true; scale = 1; resize(); } } else stuck = 0; frames = slow = 0; } }
    if (!calm() && !document.hidden && !resting) frame = requestAnimationFrame(loop);
  };
  function wake() { if (!frame && !resting && !(veiled && readied > 3)) { last = 0; frame = requestAnimationFrame(loop); } }

  const fits = () => document.scrollingElement.scrollHeight <= window.innerHeight + 4;
  window.addEventListener('pointermove', (e) => {
    const x = e.clientX / sky.w, y = e.clientY / sky.h;
    if (touch && !fits()) return;
    if (Math.hypot(e.clientX - lastDrop[0], e.clientY - lastDrop[1]) > 46) { lastDrop = [e.clientX, e.clientY]; drop(x, y, 0.13); }
    if (e.pointerType === 'touch') return;
    look.tx = x * 2 - 1; look.ty = y * 2 - 1;
    hand.x = look.tx; hand.y = -look.ty;
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    const x = e.clientX / sky.w, y = e.clientY / sky.h;
    from[0] = x; from[1] = y;   // the next place opens from here
    if (calm() || touch || light) return;
    drop(x, y, 0.55);
    taps.set([x, y, 0, 1], tapAt * 4);
    tapAt = (tapAt + 1) % TAPS;
  }, { passive: true });
  window.addEventListener('keydown', () => {
    const r = document.activeElement?.getBoundingClientRect();
    if (r?.width && r.width < sky.w * 0.8) { from[0] = (r.left + r.width / 2) / sky.w; from[1] = Math.min(1, Math.max(0, (r.top + r.height / 2) / sky.h)); } else from[0] = from[1] = 0.5;
  }, { passive: true });
  if (touch) {
    // A tap still lands on the water. The start of a scroll does not.
    window.addEventListener('click', (e) => { if (!calm()) drop(e.clientX / sky.w, e.clientY / sky.h, 0.55); }, { passive: true });
    window.addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
  }
  onSky(resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(frame); canvas.classList.add('is-lost'); });
  resize();

  world = {
    show, prepare, place, wake, aim, drop, loadFilm, roll,
    skip: () => rolling?.end(true),
    /** The lights swell once: something good happened. */
    pulse: () => { pulse = 1; wake(); },
    /** The start screen covers the scene, or lets go of it. */
    veil: (on) => { veiled = on; readied = 0; wake(); },
    /** Stops drawing while another scene covers the whole window. */
    rest: (on) => { resting = on; if (!on) wake(); },
    watch: (f) => { watchers.add(f); if (calm()) f(place); return () => watchers.delete(f); },
  };
  return world;
}

/** The still for a place, for browsers without WebGL2. */
export const stillOf = (name) => file(`${PLACES[name].art || name}.webp`);
