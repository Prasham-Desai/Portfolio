import { site } from '../data/palette';
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Path, Points, Raycaster, Scene,
  ShaderMaterial, Shape, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer, ACESFilmicToneMapping, LinearMipmapLinearFilter,
} from 'three';

/* The PD mark in polished chrome, with the games orbiting it over a mirror floor. */

const COVER = 1024 / 500;
const W = 2.35;
const H = W / COVER;

// Same outline as components/Logo.jsx, y pointing up, centred on the origin.
const markShapes = () => {
  const x = (v) => v - 29, y = (v) => 16 - v;
  const p = new Shape();
  p.moveTo(x(0), y(0)); p.lineTo(x(15), y(0));
  p.absarc(x(15), y(10.5), 10.5, Math.PI / 2, -Math.PI / 2, true);
  p.lineTo(x(8), y(21)); p.lineTo(x(8), y(32)); p.lineTo(x(0), y(32)); p.closePath();
  const block = new Path();
  block.moveTo(x(8), y(7)); block.lineTo(x(8), y(14)); block.lineTo(x(15), y(14)); block.lineTo(x(15), y(7)); block.closePath();
  p.holes.push(block);
  const d = new Shape();
  d.moveTo(x(30), y(0)); d.lineTo(x(42), y(0));
  d.absarc(x(42), y(16), 16, Math.PI / 2, -Math.PI / 2, true);
  d.lineTo(x(30), y(32)); d.closePath();
  const play = new Path();
  play.moveTo(x(38), y(8.5)); play.lineTo(x(38), y(23.5)); play.lineTo(x(50.5), y(16)); play.closePath();
  d.holes.push(play);
  return [p, d];
};

// Soft boxes in a dark studio: this is what the chrome reflects.
const studio = (renderer) => {
  const room = new Scene();
  const made = [];
  // Horizon: pale sky, a bright band, deep blue below.
  const dome = new SphereGeometry(30, 32, 24);
  const sky = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; void main() {
      float y = vP.y;
      vec3 c = mix(vec3(0.02, 0.08, 0.2), vec3(0.6, 0.84, 1.15), smoothstep(-0.02, 0.5, y));
      c += vec3(1.5, 1.6, 1.9) * smoothstep(0.1, 0.0, abs(y - 0.06));
      c = mix(c, vec3(0.1, 0.32, 0.55), smoothstep(-0.15, -0.7, y));
      c *= 0.75 + 0.45 * sin(vP.x * 5.0 + 0.8);
      gl_FragColor = vec4(c, 1.0); }`,
  });
  room.add(new Mesh(dome, sky));
  made.push(dome, sky);
  const box = (color, gain, w, h, px, py, pz) => {
    const g = new PlaneGeometry(w, h);
    const m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(gain), side: DoubleSide });
    const mesh = new Mesh(g, m);
    mesh.position.set(px, py, pz);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    made.push(g, m);
  };
  box('#ffffff', 9, 9, 1.6, 0, 7, 3);
  box('#ffffff', 7, 0.9, 9, -7, 1, 3.5);
  box(site.glow, 6, 3, 8, 8, 0, 1);
  box(site.accent, 5, 8, 1.8, 2, -6, 4);
  box(site.ice, 5, 1, 7, 4, 2, 7);
  box(site.mid, 4, 8, 4, 0, 1, -8);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.025);
  pmrem.dispose();
  made.forEach((o) => o.dispose());
  return target;
};

const panelVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  varying float vWorldY;
  varying float vFacing;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldY = world.y;
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    vFacing = normalize(normalMatrix * normal).x;
    gl_Position = projectionMatrix * mv;
  }
`;
const panelFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uReady, uHover, uMirror, uNear, uFar, uFloor, uTime;
  varying vec2 vUv;
  varying float vDepth;
  varying float vWorldY;
  varying float vFacing;
  void main() {
    vec2 uv = vUv;
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
    vec2 size = vec2(${COVER.toFixed(3)}, 1.0);
    vec2 q = abs(uv - 0.5) * size - (size * 0.5 - 0.07);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.07;
    float aa = max(fwidth(d), 0.0008);
    float shape = 1.0 - smoothstep(-aa, aa, d);
    if (shape < 0.01) discard;
    vec3 c = mix(vec3(0.03, 0.035, 0.09), texture2D(uMap, uv).rgb, uReady);
    // A band of studio light that slides across the glass as the panel turns.
    float band = uv.x * 0.75 + uv.y * 0.55 + vFacing * 1.5 - 0.35;
    c += vec3(0.75, 0.83, 1.0) * smoothstep(0.22, 0.0, abs(band - 0.5)) * 0.2;
    c += vec3(1.0) * smoothstep(0.02, 0.0, abs(band - 0.78)) * 0.16;
    float rim = smoothstep(-0.018 - aa, -0.004, d);
    c = mix(c, vec3(0.72, 0.8, 1.0), rim * (0.45 + 0.55 * uHover));
    float depth = smoothstep(uNear, uFar, vDepth);
    c *= mix(1.0, gl_FrontFacing ? 0.34 : 0.2, depth) * (1.0 + 0.12 * uHover);
    float alpha = shape;
    if (uMirror > 0.5) alpha *= 0.3 * smoothstep(3.4, 0.0, uFloor - vWorldY);
    gl_FragColor = vec4(c, alpha);
    #include <colorspace_fragment>
  }
`;

const glintVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime, uScale;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float t = sin(uTime * (0.5 + aSeed * 1.3) + aSeed * 40.0);
    vA = pow(max(t, 0.0), 6.0);
    gl_PointSize = uScale * (0.35 + aSeed * 0.65) * (0.4 + vA) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const glintFragment = /* glsl */ `
  varying float vA;
  void main() {
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    float star = 0.012 / (p.x * p.y + 0.012) * smoothstep(1.0, 0.1, length(p));
    gl_FragColor = vec4(vec3(0.85, 0.91, 1.0), star * vA);
  }
`;

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createHero(host, { games, still = false, onHover, onOpen }) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const trash = [];
  const keep = (o) => { trash.push(o); return o; };
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 20);
  const env = keep(studio(renderer));
  scene.environment = env.texture;

  const root = new Group();
  const stage = new Group();
  const mirror = new Group();
  const FLOOR = -2.6;
  mirror.scale.y = -1;
  mirror.position.y = FLOOR * 2;
  root.add(stage, mirror);
  scene.add(root);

  // Chrome mark
  const markGeo = keep(new ExtrudeGeometry(markShapes(), { depth: 6.5, bevelEnabled: true, bevelThickness: 1.3, bevelSize: 1, bevelOffset: -1, bevelSegments: 6, curveSegments: 40 }));
  markGeo.translate(0, 0, -3.25);
  const chrome = { color: '#f2f8ff', metalness: 1, roughness: 0.1, iridescence: 0, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420, envMapIntensity: 1.25 };
  const markMat = keep(new MeshPhysicalMaterial(chrome));
  const markMirrorMat = keep(new MeshPhysicalMaterial({ ...chrome, transparent: true, opacity: 0.14, depthWrite: false }));
  // Cushion the flat faces so reflections roll across them instead of flashing on and off.
  [markMat, markMirrorMat].forEach((m) => {
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal + vec3(position.x * 0.016, position.y * 0.034, 0.0) * abs(objectNormal.z));');
    };
  });
  const mark = new Mesh(markGeo, markMat);
  const markMirror = new Mesh(markGeo, markMirrorMat);
  [mark, markMirror].forEach((m) => m.scale.setScalar(0.072));
  stage.add(mark);
  mirror.add(markMirror);

  // Orbiting covers
  const n = games.length;
  const R = (n * W * 1.13) / (Math.PI * 2);
  const theta = W / R;
  const panelGeo = keep(new CylinderGeometry(R, R, H, 28, 1, true, -theta / 2, theta));
  const orbit = new Group(), orbitMirror = new Group();
  [orbit, orbitMirror].forEach((g) => { g.rotation.set(0.3, 0, -0.15, 'ZXY'); });
  stage.add(orbit);
  mirror.add(orbitMirror);
  const spin = new Group(), spinMirror = new Group();
  orbit.add(spin);
  orbitMirror.add(spinMirror);
  const loader = new TextureLoader();
  const time = { value: 0 };
  const range = { near: { value: 15 }, far: { value: 25 }, floor: { value: 0 } };
  const panels = games.map((g, i) => {
    const map = keep(loader.load(g.src, () => { uniforms.uReady.value = 1; wake(); }));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.minFilter = LinearMipmapLinearFilter;
    const uniforms = { uMap: { value: map }, uReady: { value: 0 }, uHover: { value: 0 }, uMirror: { value: 0 }, uNear: range.near, uFar: range.far, uFloor: range.floor, uTime: time };
    const make = (u) => keep(new ShaderMaterial({ vertexShader: panelVertex, fragmentShader: panelFragment, uniforms: u, side: DoubleSide, transparent: true, depthWrite: u.uMirror.value < 0.5 }));
    const mesh = new Mesh(panelGeo, make(uniforms));
    const twin = new Mesh(panelGeo, make({ ...uniforms, uMirror: { value: 1 } }));
    mesh.rotation.y = twin.rotation.y = (i / n) * Math.PI * 2;
    mesh.userData = { game: g, uniforms };
    spin.add(mesh);
    spinMirror.add(twin);
    return mesh;
  });

  // Glints
  const count = 70;
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < count; i += 1) {
    pos.set([(rnd(i, 1) - 0.5) * 15, (rnd(i, 2) - 0.42) * 8, (rnd(i, 3) - 0.5) * 9], i * 3);
    seed[i] = rnd(i, 4);
  }
  const glintGeo = keep(new BufferGeometry());
  glintGeo.setAttribute('position', new BufferAttribute(pos, 3));
  glintGeo.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const glintScale = { value: 500 };
  root.add(new Points(glintGeo, keep(new ShaderMaterial({ vertexShader: glintVertex, fragmentShader: glintFragment, uniforms: { uTime: time, uScale: glintScale }, transparent: true, depthWrite: false, blending: AdditiveBlending }))));

  // Pointer
  const ray = new Raycaster();
  const ndc = new Vector2(9, 9);
  let hover = null, drag = null, moved = 0, velocity = 0, angle = 0.25, aimX = 0, aimY = 0, lookX = 0, lookY = 0, intro = still ? 1 : 0;
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([mark, ...panels], false)[0];
    return hit && hit.object !== mark ? hit.object : null;
  };
  const setHover = (next) => {
    if (next === hover) return;
    hover = next;
    canvas.style.cursor = next ? 'pointer' : 'grab';
    onHover?.(next ? next.userData.game : null);
  };
  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  const onMove = (e) => {
    place(e);
    if (e.pointerType !== 'touch') { aimX = ndc.x; aimY = ndc.y; }
    if (drag !== null) {
      const dx = e.clientX - drag;
      drag = e.clientX;
      moved += Math.abs(dx);
      angle += dx * 0.0045;
      velocity = dx * 0.2;
    } else if (e.pointerType !== 'touch') setHover(pick());
    wake();
  };
  const onDown = (e) => { drag = e.clientX; moved = 0; velocity = 0; };
  const onUp = (e) => {
    if (drag === null) return;
    drag = null;
    if (moved < 7) { place(e); const hit = pick(); if (hit) onOpen?.(hit.userData.game); }
    wake();
  };
  const onLeave = () => { aimX = aimY = 0; setHover(null); wake(); };
  const onCancel = () => { drag = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  let baseScale = 1;
  const update = (dt) => {
    time.value += dt;
    intro = Math.min(1, intro + dt / 2.2);
    const ease = 1 - (1 - intro) ** 4;
    velocity = damp(velocity, 0, 2.2, dt);
    if (!still && drag === null) angle += dt * (hover ? 0.03 : 0.16) + velocity * dt;
    spin.rotation.y = spinMirror.rotation.y = angle - (1 - ease) * 2.6;
    lookX = damp(lookX, aimX, 4, dt);
    lookY = damp(lookY, aimY, 4, dt);
    const sway = still ? -0.35 : Math.sin(time.value * 0.55) * 0.42 - 0.12;
    mark.rotation.set(-0.08 - lookY * 0.18, sway + lookX * 0.5 - (1 - ease) * 3.4, 0);
    markMirror.rotation.copy(mark.rotation);
    mark.position.y = markMirror.position.y = still ? 0.1 : 0.1 + Math.sin(time.value * 0.9) * 0.08;
    root.rotation.set(0.04 - lookY * 0.05, lookX * 0.1, 0);
    root.scale.setScalar(baseScale * (0.72 + 0.28 * ease));
    panels.forEach((m) => {
      const u = m.userData.uniforms.uHover;
      u.value = damp(u.value, m === hover ? 1 : 0, 9, dt);
      m.scale.setScalar(1 + u.value * 0.05);
    });
  };

  let frame = 0, last = 0, visible = true, held = true; // held until the loader opens, so the entrance is seen
  const loop = (now) => {
    frame = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  function wake() { if (!frame && visible && !held) frame = requestAnimationFrame(loop); }

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const vh = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    const vw = vh * camera.aspect;
    // Beside the headline on wide screens, centred on its own on narrow ones.
    const wide = w > 1000;
    const room = wide ? 0.6 : 1;
    baseScale = Math.min((vw * room) / 10.6, vh / 7);
    root.position.set(wide ? vw * 0.205 : 0, vh * 0.045, 0);
    range.near.value = 20 - (R + 0.4) * baseScale;
    range.far.value = 20 + R * baseScale;
    range.floor.value = root.position.y + FLOOR * baseScale;
    glintScale.value = h * renderer.getPixelRatio() * 0.62;
    update(0);
    renderer.render(scene, camera);
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; if (visible) wake(); });
  io.observe(host);
  const onVisibility = () => { last = 0; if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVisibility);
  resize();

  return {
    start() { held = false; last = 0; wake(); },
    dispose() {
      cancelAnimationFrame(frame);
      visible = false;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      trash.forEach((o) => o.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
