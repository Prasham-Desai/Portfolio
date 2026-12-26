/*
 * The little stage on which a case study shows its systems. Each system is a "toy": a function that builds a scene from the
 * parts below and returns what happens each frame, on a tap, a drag or a control. One stage serves a whole page.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import peopleUrl from '../../art/toys/people.glb';
import thingsUrl from '../../art/toys/things.glb';
import { calm } from '../settings';
import { play } from '../sound';

const skins = require.context('../../art/toys', false, /\.webp$/);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const ease = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
/** Moves toward a goal at the same speed at any frame rate. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const turnTo = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
export const seeded = (s = 7) => { let a = s * 7919 + 1; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
export { THREE };

let models = null;
/** The characters and props, fetched once, when a page first needs them. */
export const loadModels = () => {
  if (!models) {
    const get = (u) => new GLTFLoader().loadAsync(u);
    models = Promise.all([get(peopleUrl), get(thingsUrl)]).then(([p, t]) => ({ people: p.scene, clips: p.animations.map((c) => { c.tracks = c.tracks.filter((t) => !/IK|control/.test(t.name)); return c; }), things: t.scene })).catch((e) => { models = null; throw e; });
  }
  return models;
};

const softBox = (scene, colour, power, pos, size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); scene.add(m); };

export async function createStage(canvas, layer, colours, { onSet }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  // Asking whether a program is sound makes the page wait until the graphics driver has finished it.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  /** Has the driver compile what `things` need when drawn into `target`, while the page carries on. */
  const early = (things, target, cam, lit) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); const done = renderer.compileAsync(things, cam, lit); renderer.setRenderTarget(was); return done; };

  // A photo studio in the game's own colours, for the sheen on everything.
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(20), new THREE.MeshBasicMaterial({ color: new THREE.Color(colours.deep).multiplyScalar(0.5), side: THREE.BackSide })));
  softBox(studio, '#ffffff', 5, [0, 9, 2], [9, 5]); softBox(studio, '#eaf4ff', 3, [-8, 4, 6], [3, 6]); softBox(studio, colours.main, 5, [9, 2, -4], [4, 7]); softBox(studio, colours.second, 4, [-9, 1, -6], [4, 6]); softBox(studio, colours.pop, 1.6, [0, 1, -10], [12, 1.4]);
  const pm = new THREE.PMREMGenerator(renderer), eye = new THREE.PerspectiveCamera();
  try {
    // A rehearsal that draws nothing: it only finds out which filters the reflections go through.
    pm._setSize(256);
    const from = pm._getSourceTarget(true), to = pm._allocateTarget(), filters = new Set(), run = new THREE.Scene();
    pm._cubeMapGenerator.render = (t, lod, m) => filters.add(m);
    try { pm._blur(to, 0.03); pm._applyPMREM(to); } finally { delete pm._cubeMapGenerator.render; }
    filters.forEach((m) => run.add(new THREE.Mesh(studio.children[0].geometry, m)));
    await Promise.all([early(studio, from, eye), early(run, to, eye)]);
    to.dispose();
  } catch { /* another version of Three.js: the reflections are then made in one go, with a short wait */ }
  if (!canvas.isConnected) { pm.dispose(); renderer.dispose(); return null; }
  const env = pm.fromScene(studio, 0.03).texture;
  pm.dispose();

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1.7, 0.1, 200), ray = new THREE.Raycaster();
  scene.environment = env; scene.environmentIntensity = 0.44;
  const sun = new THREE.DirectionalLight('#fff4e4', 2.6), rim = new THREE.DirectionalLight(colours.pop, 1.1), sky = new THREE.HemisphereLight('#cfe4ff', colours.deep, 0.42);
  sun.position.set(-5, 11, 7); rim.position.set(6, 5, -8); sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 32 });
  scene.add(sun, sun.target, rim, sky);

  // ---------------------------------------------------------------- one toy at a time
  let toy = null, k = null, raf = 0, last = 0, time = 0, seen = false, dead = false, token = 0, aspect = 1.7, kit = null, top = 0, topAt = 0, bar = null, rolled = 0, odd = false;
  const size = { W: 1, H: 1 };
  const lean = { x: 0, y: 0 }, view = { x: 0, y: 0, z: 0, w: 10, h: 6, az: 0, el: 34, roll: 0, fov: 28 }, goal = { ...view, speed: 3 };
  const pointer = { x: 0, y: 0, on: false, down: false, ground: V(), at: -99 }, flat = new THREE.Plane(V(0, 1, 0), 0), tmp = V(), soft = { tex: null };
  const glowMap = () => { if (soft.tex) return soft.tex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.5)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); soft.tex = new THREE.CanvasTexture(c); return soft.tex; };

  // Never shown: it has the program for sparks compiled along with everything else, before the first ones fly.
  const spark = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), new THREE.PointsMaterial({ map: glowMap(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  spark.visible = false; scene.add(spark);

  // Fine uneven speckle, so that earth, grass and stone do not look like plastic.
  const grits = {};
  const grit = (n) => {
    if (grits[n]) return grits[n];
    const c = document.createElement('canvas'), x = c.getContext('2d'), r = seeded(11); c.width = c.height = 256; x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i += 1) { const v = Math.floor(120 + r() * 135), q = 0.5 + r() ** 5 * 13; x.fillStyle = `rgba(${v},${v},${v},${q > 4 ? 0.13 : 0.4})`; const a = r() * 256, b = r() * 256; [-256, 0, 256].forEach((dx) => [-256, 0, 256].forEach((dy) => { if (a + dx > -14 && a + dx < 270 && b + dy > -14 && b + dy < 270) { if (q < 1.6) { x.fillRect(a + dx - q * 0.9, b + dy - q * 0.9, q * 1.8, q * 1.8); return; } x.beginPath(); x.arc(a + dx, b + dy, q, 0, 7); x.fill(); } })); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; grits[n] = t; return t;
  };

  // The readings sit over the top of the picture, so every scene is framed in the part below them.
  const place = () => {
    const safe = size.H - top, aspect = size.W / safe;
    const f = Math.tan((view.fov * Math.PI) / 360), d = Math.max(view.h / 2 / f, view.w / 2 / f / aspect), az = ((view.az + lean.x * 7) * Math.PI) / 180, el = ((view.el + lean.y * 3) * Math.PI) / 180;
    camera.fov = view.fov; camera.setViewOffset(size.W, safe, 0, -top, size.W, size.H);
    camera.position.set(view.x + Math.sin(az) * Math.cos(el) * d, view.y + Math.sin(el) * d, view.z + Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(view.x, view.y, view.z);
    if (view.roll) camera.rotateZ(view.roll);
    camera.updateMatrixWorld();
  };

  const makeKit = () => {
    const root = new THREE.Group(), cache = new Map(), tags = [], tops = { t: -1, boxes: [] }, mixers = [], bin = new Set(), loose = [];
    scene.add(root);
    const keep = (x) => { bin.add(x); return x; };
    const hud = document.createElement('div'); hud.className = 'toy-hud'; layer.replaceChildren(hud); bar = hud; topAt = -1;
    const box = {
      root, canvas, c: colours, scene, camera, sun, rim, sky, renderer, p: pointer, narrow: aspect < 1.25, values: {}, time: 0,
      get auto() { return !calm() && performance.now() / 1000 - pointer.at > 7; },
      sfx: (name) => { if (performance.now() / 1000 - pointer.at < 1.5) play(name); },
      set: (id, v) => { box.values[id] = v; onSet(id, v); },
      // ------------------------------------------------ materials and shapes
      mat: (colour, o = {}) => {
        const key = colour + JSON.stringify(o);
        if (!cache.has(key)) { const { glow, clear, see, grain, ...rest } = o; cache.set(key, keep(new THREE.MeshPhysicalMaterial({ color: glow && !see ? '#000000' : colour, roughness: 0.48, metalness: 0.1, ...(glow && { emissive: colour, emissiveIntensity: see ? glow : Math.min(1.15, 0.62 + glow * 0.24) }), ...(clear && { clearcoat: clear, clearcoatRoughness: 0.2 }), ...(see && { transparent: true, opacity: see, depthWrite: false }), ...(grain && { map: grit(grain), bumpMap: grit(grain), bumpScale: 1.6 }), ...rest }))); }
        return cache.get(key);
      },
      mesh: (geo, mat, at = [0, 0, 0], to = root, o = {}) => { const m = new THREE.Mesh(keep(geo), mat); m.position.set(...at); m.castShadow = o.cast !== false && !mat.transparent; m.receiveShadow = o.receive !== false; if (o.rot) m.rotation.set(...o.rot); to.add(m); return m; },
      box: (size, mat, at, to, o = {}) => box.mesh(new RoundedBoxGeometry(...size, 3, Math.min(o.r ?? 0.05, Math.min(...size) * 0.48)), mat, at, to, o),
      ball: (r, mat, at, to, o) => box.mesh(new THREE.SphereGeometry(r, 32, 22), mat, at, to, o),
      tube: (r, h, mat, at, to, o = {}) => box.mesh(new THREE.CylinderGeometry(o.top ?? r, r, h, o.sides || 36), mat, at, to, o),
      ring: (r, thick, mat, at, to, o) => box.mesh(new THREE.TorusGeometry(r, thick, 14, 64), mat, at, to, { cast: false, ...o }),
      lathe: (pts, mat, at, to, o) => box.mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32), mat, at, to, o),
      group: (at = [0, 0, 0], to = root) => { const g = new THREE.Group(); g.position.set(...at); to.add(g); return g; },
      many: (geo, mat, n, to = root, o = {}) => { const m = new THREE.InstancedMesh(keep(geo), mat, n); m.castShadow = !!o.cast; m.receiveShadow = o.receive !== false; m.frustumCulled = false; to.add(m); keep(m); return m; },
      /** The stand every scene rests on: dark metal with a line of light round it. */
      stand: (w, d, o = {}) => {
        const g = box.group([0, o.y || 0, 0]), top = o.top || box.mat('#141b24', { roughness: 0.55, metalness: 0.35 });
        if (o.round) { box.tube(w / 2, 0.3, top, [0, -0.15, 0], g, { sides: 72 }); box.ring(w / 2 + 0.01, 0.022, box.mat(colours.pop, { glow: 1.4 }), [0, -0.05, 0], g, { rot: [Math.PI / 2, 0, 0] }); box.tube(w / 2 - 0.25, 0.22, box.mat('#0a0e13', { metalness: 0.6 }), [0, -0.4, 0], g, { sides: 72 }); }
        else { box.box([w, 0.3, d], top, [0, -0.15, 0], g, { r: 0.09 }); box.box([w + 0.05, 0.035, d + 0.05], box.mat(colours.pop, { glow: 1.1 }), [0, -0.2, 0], g, { r: 0.017, cast: false }); box.box([w - 0.4, 0.24, d - 0.4], box.mat('#0a0e13', { metalness: 0.6 }), [0, -0.42, 0], g); }
        // Its light falls on whatever is below. A flat pool, so that it can never lie across the floor.
        const pool = keep(new THREE.MeshBasicMaterial({ map: glowMap(), color: colours.main, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        box.mesh(new THREE.PlaneGeometry(w * 1.9, d * 2.4), pool, [0, -0.9, 0], g, { rot: [-Math.PI / 2, 0, 0], cast: false, receive: false });
        return g;
      },
      glow: (colour, size, at = [0, 0, 0], to = root, power = 1) => { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowMap(), color: colour, transparent: true, opacity: power, blending: THREE.AdditiveBlending, depthWrite: false }))); s.position.set(...at); s.scale.set(size, size, 1); to.add(s); return s; },
      wire: (pts, colour, width = 2, o = {}) => {
        const geo = keep(new LineGeometry()), mat = keep(new LineMaterial({ color: colour, linewidth: width, transparent: true, opacity: o.opacity ?? 1, dashed: !!o.dash, dashSize: o.dash || 1, gapSize: o.gap || o.dash || 1 })), line = new Line2(geo, mat), put = (list) => { geo.setPositions(list.flatMap((q) => (q.isVector3 ? [q.x, q.y, q.z] : q))); if (o.dash) line.computeLineDistances(); };
        put(pts); line.set = (list) => { if (line.count !== list.length) { line.geometry.dispose(); geo.instanceCount = Infinity; } line.count = list.length; put(list); }; line.count = pts.length; line.frustumCulled = false; (o.to || root).add(line); return line;
      },
      /** A name that floats over something. It is page text, so it is always sharp. */
      tag: (text, on, o = {}) => { const el = document.createElement('span'); el.className = `toy-tag ${o.cls || ''}`; el.textContent = text; layer.append(el); const t = { el, on, dy: o.dy || 0, show: true, text: (s) => { if (el.textContent !== s) el.textContent = s; } }; tags.push(t); return t; },
      // ------------------------------------------------ readings at the top of the stage
      states: (names) => { const ul = document.createElement('p'); ul.className = 'toy-states'; ul.append(...names.map((n) => { const i = document.createElement('span'); i.textContent = n; return i; })); hud.append(ul); let was = -1; return (i) => { if (i === was) return; was = i; [...ul.children].forEach((e, q) => e.classList.toggle('is-on', q === i)); }; },
      meter: (name, o = {}) => { const p = document.createElement('p'), b = document.createElement('b'), i = document.createElement('i'); p.className = `toy-meter ${o.bar ? 'has-bar' : ''}`; p.append(name, b); if (o.bar) p.append(i); hud.append(p); let was; return (v, text) => { const s = text ?? (o.bar ? '' : String(v)); if (o.bar) i.style.setProperty('--v', clamp(v).toFixed(3)); if (s !== was) { b.textContent = s; was = s; } }; },
      say: () => { const p = document.createElement('p'); p.className = 'toy-say'; hud.append(p); return (s) => { if (p.textContent !== s) p.textContent = s; }; },
      // ------------------------------------------------ camera
      view: (v, seconds) => { Object.assign(goal, { x: 0, y: 0, z: 0, az: 0, roll: 0, fov: 28 }, v); goal.speed = seconds ? 3.2 / seconds : 3; if (!seconds) { Object.assign(view, goal); delete view.speed; } },
      now: view,
      // ------------------------------------------------ pointer
      hit: (list, deep = true) => { camera.updateMatrixWorld(); ray.setFromCamera(pointer, camera); return ray.intersectObjects(list, deep)[0]; },
      plane: (plane) => { ray.setFromCamera(pointer, camera); return ray.ray.intersectPlane(plane, V()); },
      ray,
      // ------------------------------------------------ models
      thing: (name, { size, scale = 1, at = [0, 0, 0], to = root, ry = 0, tint, keepUp } = {}) => {
        const src = kit.things.getObjectByName(name), inner = src.clone(true), g = new THREE.Group();
        inner.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(inner), s = size ? size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) : scale;
        inner.scale.multiplyScalar(s); inner.position.set(-((b.min.x + b.max.x) / 2) * s, keepUp ? 0 : -b.min.y * s, -((b.min.z + b.max.z) / 2) * s);
        inner.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.userData.shared = true; const key = `${o.material.uuid}${tint || ''}`; if (!cache.has(key)) { const m = keep(o.material.clone()); m.roughness = 0.62; m.metalness = 0.12; if (tint) m.color.set(tint); cache.set(key, m); } o.material = cache.get(key); });
        g.add(inner); g.position.set(...at); g.rotation.y = ry; to.add(g); g.inner = inner; g.tall = (b.max.y - b.min.y) * s; return g;
      },
      car: (name, { size = 1.5, at, to, tint, ry } = {}) => {
        const g = box.thing(name, { size, at, to, tint, ry }), all = []; g.inner.traverse((o) => all.push(o));
        const wheels = ['front_left', 'front_right', 'rear_left', 'rear_right'].map((n) => all.find((o) => o.name.endsWith(`wheel_${n}`))), body = all.find((o) => o.isMesh && !o.name.includes('wheel')), hold = body.parent.children.includes(body) ? body : body.parent;
        if (tint && !cache.has('tyre')) { const m = keep(wheels[0].material.clone()); m.color.set('#4a4e5c'); m.roughness = 0.75; cache.set('tyre', m); }
        wheels.forEach((w) => { w.rotation.order = 'YXZ'; w.userData.y = w.position.y; if (tint) w.material = cache.get('tyre'); }); hold.userData.y = hold.position.y;
        const unit = 1 / g.inner.scale.x;
        return { g, wheels, body: hold, unit, roll: 0, drive: (dist, steer = 0) => { g.roll = (g.roll || 0) + (dist * unit) / 0.13; wheels.forEach((w, i) => { w.rotation.x = g.roll % (Math.PI * 2); if (i < 2) w.rotation.y = steer; }); }, lift: (i, y) => { wheels[i].position.y = wheels[i].userData.y + y * unit; }, sway: (y, pitch, roll) => { hold.position.y = hold.userData.y + y * unit; hold.rotation.set(pitch, 0, roll); } };
      },
      person: (who, { skin, size = 1, at = [0, 0, 0], to = root, ry = 0 } = {}) => {
        const src = kit.people.getObjectByName(who), body = clone(src), g = new THREE.Group(), bones = {}, mats = new Map();
        body.traverse((o) => {
          o.name = o.name.replace(/_\d+$/, ''); // the loader numbers names that repeat, but every character moves to the same clips
          if (o.isBone || /handslot|head|hips|chest/.test(o.name)) bones[o.name.replace(/[.\s]/g, '')] = o;
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.shared = true;
          if (!mats.has(o.material)) { const m = keep(o.material.clone()); m.roughness = 0.7; m.metalness = 0.05; if (skin) { const t = keep(new THREE.TextureLoader().load(skins(`./${skin}.webp`))); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; m.map = t; } mats.set(o.material, m); }
          o.material = mats.get(o.material);
        });
        body.scale.setScalar(size / 2.4);
        g.add(body); g.position.set(...at); g.rotation.y = ry; to.add(g);
        const mixer = new THREE.AnimationMixer(body); mixers.push(mixer);
        let now = null;
        const act = (name, { fade = 0.18, once, speed = 1, again } = {}) => {
          const clip = kit.clips.find((c) => c.name === name), a = mixer.clipAction(clip);
          if (now === a && !again) { a.timeScale = speed; return a; }
          a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.play();
          if (now && now !== a) now.crossFadeTo(a, fade, false); else a.fadeIn(now ? 0 : 0.01);
          now = a; return a;
        };
        act('Idle');
        return { g, act, bones, mixer, mats: [...mats.values()] };
      },
      /** Something held: it goes where the hand goes, but keeps pointing where its owner faces. */
      held: (who, prop, bone = 'handslotr', at = [0, 0.1, 0.16]) => { who.g.add(prop); loose.push(() => { who.bones[bone].getWorldPosition(tmp); who.g.worldToLocal(tmp); prop.position.set(tmp.x + at[0], tmp.y + at[1], tmp.z + at[2]); return true; }); return prop; },
      // ------------------------------------------------ sparks
      burst: (at, colour, n = 14, o = {}) => {
        const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
        for (let i = 0; i < n; i += 1) { pos.set([at.x, at.y, at.z], i * 3); const a = Math.random() * 6.3, u = Math.random() * 1.4 - 0.2; vel.push(V(Math.cos(a), u, Math.sin(a)).multiplyScalar((0.5 + Math.random()) * (o.power || 2.4))); }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const m = new THREE.PointsMaterial({ color: colour, map: glowMap(), size: o.size || 0.24, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), pts = new THREE.Points(geo, m);
        pts.frustumCulled = false; root.add(pts); keep(geo); keep(m);
        let t = 0; const life = o.life || 0.8;
        loose.push((dt) => { t += dt; for (let i = 0; i < n; i += 1) { vel[i].y -= dt * (o.fall ?? 5); pos[i * 3] += vel[i].x * dt; pos[i * 3 + 1] += vel[i].y * dt; pos[i * 3 + 2] += vel[i].z * dt; } geo.attributes.position.needsUpdate = true; m.opacity = clamp(1 - t / life); if (t < life) return true; root.remove(pts); return false; });
      },
      /** Runs something over a while: fn(0 to 1), eased. */
      tween: (seconds, fn, done) => { let t = 0; const f = (dt) => { t += dt / seconds; fn(ease(t), clamp(t)); if (t < 1) return true; done?.(); return false; }; if (calm()) { fn(1, 1); done?.(); } else { fn(0, 0); loose.push(f); } },
      /** A flat screen to draw on, as sharp as the stage. */
      screen: (w, h, px, draw, o = {}) => {
        // Kept in ordinary memory: a picture that lives on the graphics card is several times slower to hand over.
        const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true }); c.width = px; c.height = Math.round((px * h) / w);
        const tex = keep(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        let want = null, last = -1, quick = 0;
        const mat = keep(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: !!o.see })), m = box.mesh(new THREE.PlaneGeometry(w, h), mat, o.at || [0, 0, 0], o.to || root, { cast: false, receive: false });
        m.ctx = ctx; m.tex = tex;
        // Sending a picture to the graphics card is slow, so one that keeps changing is sent 30 times a second at most.
        const paint = () => { draw(ctx, c.width, c.height, ...want); want = null; tex.needsUpdate = true; };
        m.redraw = (...a) => { want = a; if (last < 0) { last = 0; paint(); } else if (tex.generateMipmaps && last < 0.1 && (quick += 1) > 4) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.dispose(); } };
        loose.push((dt) => { last += dt; if (want && last > 0.031) { last = 0.0001; paint(); } return true; });
        if (!o.wait) m.redraw(); return m;
      },
      picture: (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }),
      tick: (dt) => {
        mixers.forEach((m) => m.update(dt));
        for (let i = loose.length - 1; i >= 0; i -= 1) if (!loose[i](dt)) loose.splice(i, 1);
      },
      /** Every label follows its part, and gives way to the readings above and to its neighbours. */
      label: (dt = 1) => {
        const W = canvas.clientWidth, H = canvas.clientHeight, seen = [];
        if (tops.t < 0 || time - tops.t > 0.25) {
          // What stands along the top: the readings, and the switch between the model and the game.
          const at = canvas.getBoundingClientRect(), swap = layer.closest('.built-main')?.querySelector('.built-swap');
          tops.t = time;
          tops.boxes = [...bar.children, ...(swap ? [swap] : [])].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.top - at.top < H * 0.4)
            .map((r) => ({ l: r.left - at.left - 4, r: r.right - at.left + 4, b: r.bottom - at.top + 5 }));
        }
        tags.forEach((t) => {
          if (t.on.isVector3) tmp.copy(t.on); else { t.on.getWorldPosition(tmp); }
          tmp.y += t.dy; tmp.project(camera);
          if (!t.w || t.said !== t.el.textContent) { t.said = t.el.textContent; t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
          const half = t.w / 2 + 5; t.y = (-tmp.y * 0.5 + 0.5) * H; t.x = clamp((tmp.x * 0.5 + 0.5) * W, half, W - half); t.to = 0;
          const on = t.show && tmp.z < 1 && t.y > -20 && t.y < H + 20;
          t.el.style.opacity = on ? 1 : 0;
          if (on) { t.min = t.h / 2 + 2; tops.boxes.forEach((o) => { if (t.x + t.w / 2 > o.l && t.x - t.w / 2 < o.r) t.min = Math.max(t.min, o.b + t.h / 2); }); seen.push(t); } else t.off = undefined;
        });
        const keepIn = (t) => { t.to = clamp(t.y + t.to, t.min, Math.max(t.min, H - t.h / 2 - 2)) - t.y; };
        seen.forEach(keepIn);
        for (let n = 0; n < 8; n += 1) { seen.forEach((u, i) => { for (let j = 0; j < i; j += 1) {
          const o = seen[j], d = u.y + u.to - o.y - o.to, over = (u.h + o.h) / 2 + 3 - Math.abs(d);
          if (over > 0 && Math.abs(u.x - o.x) < (u.w + o.w) / 2 + 3) { const by = (d < 0 ? -over : over) / 2; u.to += by; o.to -= by; }
        } }); seen.forEach(keepIn); }
        tags.forEach((t) => {
          t.off = t.off === undefined ? t.to : damp(t.off, t.to, 16, dt);
          t.el.style.transform = `translate3d(${t.x.toFixed(1)}px, ${(t.y + t.off).toFixed(1)}px, 0) translate(-50%, -50%)`;
        });
      },
      end: () => {
        scene.remove(root); mixers.forEach((m) => { m.stopAllAction(); m.uncacheRoot(m.getRoot()); }); bin.forEach((x) => x.dispose?.()); layer.replaceChildren();
        sun.position.set(-5, 11, 7); sun.intensity = 2.6; sun.color.set('#fff4e4'); sky.intensity = 0.42; rim.intensity = 1.1; scene.environmentIntensity = 0.44; sun.castShadow = true; scene.fog = null;
      },
    };
    return box;
  };

  const loop = (now) => {
    raf = 0;
    if (dead || !seen || !k) { last = 0; return; }
    // While the page itself is moving, every other frame is enough.
    if (window.scrollY !== rolled) { rolled = window.scrollY; if ((odd = !odd)) { raf = requestAnimationFrame(loop); return; } }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now; time += dt;
    if (k && toy) {
      k.time = time;
      const s = calm() ? 1 : 1 - Math.exp(-goal.speed * dt);
      Object.keys(view).forEach((q) => { view[q] = lerp(view[q], goal[q], s); });
      const still = calm();
      lean.x = damp(lean.x, still || !pointer.on ? 0 : pointer.x, 3, dt); lean.y = damp(lean.y, still || !pointer.on ? 0 : -pointer.y, 3, dt);
      if (now - topAt > 250) { const fresh = topAt < 0, want = Math.min(size.H * 0.3, aspect < 1.25 ? (bar.childElementCount ? bar.offsetHeight + 8 : 0) : 36); topAt = now; place.to = fresh ? want : Math.max(place.to, want); if (fresh) top = want; }
      top = damp(top, place.to, 6, dt);
      place();
      if (pointer.on) { ray.setFromCamera(pointer, camera); ray.ray.intersectPlane(flat, pointer.ground); }
      toy.frame?.(dt, time);
      k.tick(dt);
      renderer.render(scene, camera);
      k.label(dt);
    }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && seen && !dead && k) raf = requestAnimationFrame(loop); };

  // ---------------------------------------------------------------- pointer
  const read = (e) => { const r = canvas.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = 1 - ((e.clientY - r.top) / r.height) * 2; pointer.on = true; ray.setFromCamera(pointer, camera); ray.ray.intersectPlane(flat, pointer.ground); };
  const touched = () => { pointer.at = performance.now() / 1000; };
  const move = (e) => { read(e); if (e.pointerType === 'mouse' && !pointer.down && !toy?.hover) { return; } touched(); if (pointer.down) toy?.drag?.(pointer); else toy?.hover?.(pointer); };
  const down = (e) => { if (e.button) return; read(e); touched(); pointer.down = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } toy?.press?.(pointer); };
  const up = (e) => { if (!pointer.down) return; read(e); touched(); pointer.down = false; toy?.release?.(pointer); if (e.pointerType !== 'mouse') pointer.on = false; };
  const leave = () => { if (!pointer.down) { pointer.on = false; toy?.leave?.(); } };
  const lost = () => { pointer.down = false; pointer.on = false; toy?.release?.(pointer); };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('pointercancel', lost);

  let showing = null, turn = 0, soon = null;
  const clear = () => { [soon, k && { made: toy, next: k }].forEach((x) => { if (x) { x.made.end?.(); x.next.end(); } }); soon = null; k = null; toy = null; };
  // Shadows are drawn with plain materials of their own, one for each kind of thing that casts one.
  const shade = new THREE.WebGLRenderTarget(4, 4), turned = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  const shadows = (root, made) => {
    const cast = [];
    root.traverse((o) => { if (o.isMesh && o.castShadow) cast.push(o); });
    const plain = (m) => { const d = new THREE.MeshDepthMaterial({ map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest, side: m.shadowSide ?? turned[m.side] }); made.push(d); return d; };
    return { traverseVisible: () => {}, traverse: (fn) => cast.forEach((o) => { const was = o.material; o.material = Array.isArray(was) ? was.map(plain) : plain(was); fn(o); o.material = was; }) };
  };
  // The first time the graphics chip draws with a material it has a little more to do. So each kind is drawn once before the
  // scene is shown, two in a frame, instead of all of them in the first frame that anyone sees.
  const rehearse = async (root, going) => {
    const all = [], kinds = new Map();
    root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      all.push([o, o.layers.mask, o.frustumCulled]);
      [].concat(o.material).forEach((m) => { const p = renderer.properties.get(m).currentProgram, kind = `${p ? p.id : m.uuid} ${o.type} ${o.castShadow} ${o.geometry ? Object.keys(o.geometry.attributes) : ''}`; if (!kinds.has(kind)) kinds.set(kind, o); });
    });
    const back = () => all.forEach(([o, mask, cull]) => { o.layers.mask = mask; o.frustumCulled = cull; }), first = [...new Set(kinds.values())];
    all.forEach(([o]) => { o.layers.mask = 0; });
    for (let i = 0; i < first.length && going(); i += 2) {
      first.slice(i, i + 2).forEach((o) => { o.layers.mask = 1; o.frustumCulled = false; });
      renderer.render(scene, camera);
      first.slice(i, i + 2).forEach((o) => { o.layers.mask = 0; });
      await new Promise((ok) => { const t = setTimeout(ok, 90); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });
    }
    back();
  };
  // The shaders are prepared off to the side, so that neither the page nor the scene before it stutters.
  const build = async () => {
    const mine = (turn += 1);
    clear();
    pointer.at = -99; pointer.down = false;
    const next = makeKit(); next.values = { ...showing.values }; next.media = showing.media;
    const made = showing.make(next);
    soon = { made, next }; place();
    const shades = [];
    try { await Promise.all([renderer.compileAsync(scene, camera), early(shadows(next.root, shades), shade, camera, scene)]); } catch { /* it compiles as it draws instead */ }
    setTimeout(() => shades.forEach((m) => m.dispose()), 1500);
    const going = () => !dead && mine === turn;
    if (going()) await rehearse(next.root, going);
    if (!going()) return false;
    soon = null; k = next; toy = made; wake(); return true;
  };
  let fitting = false;
  const fit = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    const was = aspect < 1.25, now = W / H < 1.25; aspect = W / H; size.W = W; size.H = H; topAt = -1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, W > 900 ? 1.5 : 2));
    renderer.setSize(W, H, false);
    if (showing && was !== now && !fitting) build();
    wake();
  };
  const watch = new ResizeObserver(fit);
  watch.observe(canvas);

  return {
    /** Puts another toy on the stage. Resolves when it is ready to be seen. */
    show: async (make, values, media) => {
      const mine = (token += 1);
      if (make.needs) kit = await loadModels();
      if (dead || mine !== token) return false;
      canvas.style.touchAction = make.free ? 'none' : ''; showing = { make, values, media }; fitting = true; fit(); fitting = false;
      return build();
    },
    act: (id, v) => { touched(); const x = k ? { made: toy, next: k } : soon; if (!x) return; x.next.values[id] = v; x.made.act?.(id, v); wake(); },
    see: (on) => { seen = on; last = 0; wake(); },
    end: () => { dead = true; cancelAnimationFrame(raf); watch.disconnect(); clear(); env.dispose(); soft.tex?.dispose(); shade.dispose(); spark.geometry.dispose(); spark.material.dispose(); Object.values(grits).forEach((t) => t.dispose()); renderer.dispose(); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('pointercancel', lost); },
    get info() { return { toy, k, view, renderer, scene }; },
  };
}
