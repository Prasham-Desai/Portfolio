/*
 * Recorded sounds, played through one small desk: buttons and transitions on one fader, the place you are
 * in on the other, and a shared room so everything seems to happen in the same valley.
 * Files are fetched and decoded while the loading screen shows, so the first press already answers at once.
 * Browsers only allow sound after a key press or click, so nothing plays until unlock().
 */
import { frame } from './pieces';
import { settings } from './settings';

const files = require.context('../sfx', false, /\.mp3$/);
const names = files.keys().map((k) => k.slice(2, -4));
const ready = {}, waiting = {};
let ctx = null, desk = null, made = null, stands = false, fx, music, room;
let placeName = '', lastHover = 0;

const decode = (name) => {
  if (ready[name]) return Promise.resolve(ready[name]);
  if (!waiting[name]) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    waiting[name] = !Offline ? Promise.resolve(null) : fetch(files(`./${name}.mp3`)).then((r) => r.arrayBuffer())
      .then((b) => new Offline(2, 1, 44100).decodeAudioData(b)).then((b) => { ready[name] = b; return b; }).catch(() => { delete waiting[name]; return null; });
  }
  return waiting[name];
};
/** Everything short. The long ambiences follow once the site is open. */
export const loadSounds = () => Promise.all(names.filter((n) => !n.startsWith('bed-')).map(decode)).then(prepare);

const level = () => {
  const { fx: a, music: b } = settings.get();
  fx.gain.setTargetAtTime(a * a, ctx.currentTime, 0.03);
  music.gain.setTargetAtTime(b * b, ctx.currentTime, 0.3);
};
const build = function* () {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  const c = new Audio({ latencyHint: 'interactive' });
  yield;
  const out = c.createDynamicsCompressor();
  out.threshold.value = -12; out.ratio.value = 6;
  out.connect(c.destination);
  fx = c.createGain(); music = c.createGain();
  fx.connect(out); music.connect(out);
  // The room: two seconds of a wide stone valley.
  const len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
  for (let side = 0; side < 2; side += 1) {
    const d = ir.getChannelData(side);
    let low = 0;
    for (let i = 0; i < len; i += 1) { const t = i / len; low += ((Math.random() * 2 - 1) - low) * (0.42 - 0.36 * t); d[i] = low * (1 - t) ** 3; }
    yield;
  }
  room = c.createConvolver();
  room.buffer = ir;
  const wet = c.createGain();
  wet.gain.value = 0.55;
  room.connect(wet).connect(fx);
  return c;
};
const step = () => { const s = desk.next(); if (s.done && !stands) { stands = true; made = s.value; } return !stands; };
/** The desk is built behind the loading moon, a step in each frame, so that the first press does not have to wait for it. It sleeps until then. */
const prepare = async () => {
  if (desk) return;
  desk = build();
  while (step()) await frame();
};
const setup = () => {
  desk = desk || build();
  while (!stands) step();
  if (!made) return false;
  ctx = made;
  level();
  settings.on(level);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
  return true;
};

/** One recording: how loud, how fast (which is also how high), when, and how much of the room it wakes. */
const hit = (name, { gain = 0.5, rate = 1, at = 0, send = 0, pan = 0 } = {}) => {
  const buffer = ready[name];
  if (!buffer) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffer; s.playbackRate.value = rate;
  g.gain.value = gain;
  let end = s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end = end.connect(p); }
  end.connect(fx);
  if (send) { const w = ctx.createGain(); w.gain.value = send; end.connect(w).connect(room); }
  s.start(ctx.currentTime + at);
};
const near = (v, by) => v * (1 + (Math.random() * 2 - 1) * by);
// Five notes that agree in any order, for the stones of the skill tree.
const SCALE = [0.5, 0.561, 0.667, 0.749, 0.841, 1];

const sounds = {
  hover: () => hit('hover', { gain: 0.11, rate: near(0.86, 0.05) }),
  select: () => { hit('click', { gain: 0.34, rate: 0.9 }); hit('lock', { gain: 0.1, rate: 0.7, send: 0.3 }); },
  tab: () => { hit('click', { gain: 0.2, rate: 1.05 }); hit('tab', { gain: 0.2, rate: near(0.95, 0.06) }); },
  toggle: () => hit('toggle', { gain: 0.42, rate: 1 }),
  open: () => hit('open', { gain: 0.26, rate: 0.92, send: 0.2 }),
  back: () => hit('back', { gain: 0.24, rate: 0.86, send: 0.15 }),
  error: () => hit('error', { gain: 0.34, rate: 0.85 }),
  success: () => { hit('success', { gain: 0.4, rate: 0.9, send: 0.4 }); hit('bell', { gain: 0.12, rate: 2, at: 0.1, send: 0.3 }); },
  // Moving between places, and into a game.
  travel: () => hit('air', { gain: 0.3, rate: near(0.82, 0.08) }),
  dive: () => { hit('dive', { gain: 0.6, rate: 0.92 }); hit('swell', { gain: 0.16, rate: 1.1, at: 0.1 }); },
  arrive: () => { hit('arrive', { gain: 0.2, rate: 0.75, send: 0.5 }); hit('air', { gain: 0.16, rate: 0.7 }); },
  start: () => { hit('bell', { gain: 0.5, rate: 1, send: 0.35 }); hit('swell', { gain: 0.42, rate: 0.9 }); hit('chime', { gain: 0.12, rate: 0.5, at: 0.7, send: 0.8 }); },
  gate: () => { hit('bell', { gain: 0.2, rate: 1.5, send: 0.5 }); hit('air', { gain: 0.24, rate: 0.7 }); },
  // The skill tree has a voice of its own: water when you pass a stone, a bell when you wake it.
  drop: () => hit('bubble', { gain: 0.17, rate: near(1.1, 0.2), send: 0.35 }),
  node: (n = Math.floor(Math.random() * 6)) => { hit('chime', { gain: 0.3, rate: SCALE[n % 6], send: 0.7 }); hit('bubble', { gain: 0.24, rate: 0.7 }); },
  // The garden.
  light: () => { hit('light', { gain: 0.4, rate: 0.9, send: 0.4 }); hit('chime', { gain: 0.24, rate: 0.667, at: 0.12, send: 0.8 }); },
  pebble: () => { hit('toggle', { gain: 0.5, rate: 1.7, send: 0.3 }); hit('toggle', { gain: 0.3, rate: 2.1, at: 0.11, send: 0.3 }); },
  alert: () => hit('strike', { gain: 0.24, rate: 1.15, send: 0.2 }),
  chase: () => { hit('drums', { gain: 0.6, rate: 1.05 }); hit('strike', { gain: 0.3, rate: 0.8 }); },
  lose: () => { hit('lose', { gain: 0.3, rate: 0.8, send: 0.4 }); hit('bell', { gain: 0.25, rate: 0.75 }); },
  win: () => { hit('win', { gain: 0.36, rate: 0.95, send: 0.3 }); hit('bell', { gain: 0.22, rate: 1.5 }); },
};

/** Safe to call at any time: it does nothing until the visitor has interacted. */
export const play = (name, detail) => {
  if (!ctx || ctx.state === 'closed' || !settings.get().fx || !ready.click) return;
  if (name === 'hover' || name === 'drop') {
    const now = performance.now();
    if (now - lastHover < 70 || ctx.state !== 'running') return;
    lastHover = now;
  }
  sounds[name]?.(detail);
};

// ------------------------------------------------------------------ the place you are in
const places = {
  title: { water: 0.5, waves: 0.34, hum: 0.5 }, games: { hum: 0.55, water: 0.12 }, play: { night: 0.7, trees: 0.3, water: 0.2, hum: 0.3 }, about: { trees: 0.8, wind: 0.2, hum: 0.3 },
  careers: { peak: 0.8, wind: 0.4, hum: 0.4 }, systems: { water: 0.3, hum: 0.6, wind: 0.14 }, contact: { waves: 0.75, water: 0.25, hum: 0.35 }, wall: { hum: 0.5, wind: 0.22 },
};
const beds = {};
/** A bed never repeats audibly: each pass fades in over the end of the last. */
const lay = (name) => {
  if (beds[name]) return beds[name];
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(music);
  beds[name] = g;
  decode(`bed-${name}`).then((buffer) => {
    if (!buffer) { delete beds[name]; return; }
    const fade = 3, long = buffer.duration;
    let when = ctx.currentTime + 0.05;
    const next = () => {
      const s = ctx.createBufferSource(), v = ctx.createGain();
      s.buffer = buffer;
      v.gain.setValueAtTime(0.0001, when); v.gain.linearRampToValueAtTime(1, when + fade);
      v.gain.setValueAtTime(1, when + long - fade); v.gain.linearRampToValueAtTime(0.0001, when + long);
      s.connect(v).connect(g);
      s.start(when);
      s.onended = () => { v.disconnect(); };
      when += long - fade;
      setTimeout(next, Math.max(500, (when - ctx.currentTime - 2) * 1000));
    };
    next();
  });
  return g;
};
export const ambience = (name) => {
  placeName = name;
  if (!ctx || !places[name]) return;
  const mix = places[name], t = ctx.currentTime;
  Object.keys(mix).forEach(lay);
  Object.entries(beds).forEach(([k, g]) => g.gain.setTargetAtTime((mix[k] || 0) * 1.5, t, 1.1));
};

/** Call from a key press or click. */
export const unlock = () => {
  if (!ctx && !setup()) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (!Object.keys(beds).length) ambience(placeName || 'title');
  if (!ready.click) loadSounds();
};
