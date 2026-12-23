/* A greybox level drawn in axonometric projection. Visitors send an agent across it
   (real A* pathfinding) or raise walls. One instanced draw call for the floor. */
import {
  BoxGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, OctahedronGeometry, OrthographicCamera, Raycaster, RingGeometry, Scene,
  ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { findPath } from './astar';

const vertex = /* glsl */ `
  attribute vec3 aFill;
  attribute vec3 aLine;
  varying vec2 vUv;
  varying vec3 vFill;
  varying vec3 vLine;
  varying float vShade;
  void main() {
    vUv = uv;
    vFill = aFill;
    vLine = aLine;
    vShade = normal.y > 0.5 ? 1.0 : (abs(normal.x) > 0.5 ? 0.46 : 0.66);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vFill;
  varying vec3 vLine;
  varying float vShade;
  void main() {
    vec2 d = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(0.0001));
    float edge = 1.0 - smoothstep(0.4, 1.5, min(d.x, d.y));
    vec3 c = mix(vFill * vShade, vLine * (0.55 + 0.45 * vShade), edge);
    // Polished top faces catch a soft diagonal highlight.
    c += vec3(0.6, 0.7, 1.0) * smoothstep(0.9, 1.7, vUv.x + vUv.y) * 0.28 * vShade;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

// Colours come from the --lv-* tokens in styles/globals.css.
const palette = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => new Color(css.getPropertyValue(`--lv-${name}`).trim());
  return {
    floor: v('floor'), floorLine: v('floor-line'), floorB: v('floor-b'), floorLineB: v('floor-line-b'),
    wall: v('wall'), wallLine: v('wall-line'), seen: v('seen'), seenLine: v('seen-line'),
    path: v('path'), pathLine: v('path-line'), goal: v('goal'), goalLine: v('goal-line'),
    hover: v('hover'), hoverLine: v('hover-line'), agent: v('agent'), agentWire: v('agent-wire'),
  };
};

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createLevel(host, { cols, rows, still = false, onStats }) {
  const C = palette();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cols > 12 ? 1.75 : 1.5));
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  camera.position.set(30, 30 * Math.SQRT1_2 * 1.05, 30);
  camera.lookAt(0, 0, 0);

  const count = cols * rows;
  const geometry = new BoxGeometry(0.9, 1, 0.9);
  const fill = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const line = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('aFill', fill);
  geometry.setAttribute('aLine', line);
  const material = new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment });
  const floor = new InstancedMesh(geometry, material, count);
  floor.instanceMatrix.setUsage(DynamicDrawUsage);
  floor.frustumCulled = false;
  scene.add(floor);

  const cx = (i) => (i % cols) - (cols - 1) / 2;
  const cz = (i) => Math.floor(i / cols) - (rows - 1) / 2;
  const at = (x, y) => y * cols + x;

  // Hand-laid layout: a few walls so the first path has something to solve.
  const defaultWalls = () => {
    const w = new Set();
    const bar = (x, y, dx, dy, len) => {
      for (let k = 0; k < len; k += 1) {
        const px = x + dx * k, py = y + dy * k;
        if (px >= 0 && py >= 0 && px < cols && py < rows) w.add(at(px, py));
      }
    };
    bar(Math.round(cols * 0.28), 1, 0, 1, Math.round(rows * 0.55));
    bar(Math.round(cols * 0.28), 1, 1, 0, 3);
    bar(Math.round(cols * 0.6), Math.round(rows * 0.4), 0, 1, Math.round(rows * 0.55));
    bar(Math.round(cols * 0.6), Math.round(rows * 0.4), 1, 0, 3);
    return w;
  };
  let walls = defaultWalls();

  // The floor shifts from one hue to another across the board.
  const tint = (i) => ((i % cols) + Math.floor(i / cols)) / (cols + rows - 2);
  const floorFill = Array.from({ length: count }, (_, i) => C.floor.clone().lerp(C.floorB, tint(i)));
  const floorEdge = Array.from({ length: count }, (_, i) => C.floorLine.clone().lerp(C.floorLineB, tint(i)));

  const state = Array.from({ length: count }, (_, i) => ({
    h: 0.3, lift: still ? 0 : 7 + hash(i, 3) * 3, born: still ? 0 : 0.1 + (cx(i) + cz(i) + (cols + rows) / 2) * 0.035,
    fill: floorFill[i].clone(), line: floorEdge[i].clone(),
  }));

  // Agent and goal marker
  const agent = new Group();
  const bodyGeo = new OctahedronGeometry(0.36);
  const bodyMat = new MeshBasicMaterial({ color: C.agent });
  const body = new Mesh(bodyGeo, bodyMat);
  const coreGeo = new OctahedronGeometry(0.38);
  const coreMat = new MeshBasicMaterial({ color: C.agentWire, wireframe: true });
  body.add(new Mesh(coreGeo, coreMat));
  const ringGeo = new RingGeometry(0.42, 0.5, 40);
  const ringMat = new MeshBasicMaterial({ color: C.agent, transparent: true, opacity: 0.9 });
  const ring = new Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  body.position.y = 0.62;
  body.scale.y = 1.3;
  agent.add(body, ring);
  scene.add(agent);

  let here = at(cols - 3, rows - 3);
  agent.position.set(cx(here), 0.3, cz(here));
  let path = [];
  let seen = [];
  let seenShown = 0;
  let segment = 0;
  let progress = 0;
  let goal = -1;
  let hover = -1;
  let mode = 'move';
  let time = 0;
  let idle = 0;
  let touched = false;

  const stats = (extra) => onStats && onStats({ walls: walls.size, ...extra });

  const go = (target, byUser = true) => {
    if (byUser) touched = true;
    idle = 0;
    if (byUser && walls.has(target)) stats({ status: 'wall' });
    if (target < 0 || walls.has(target) || target === here) return;
    const from = path.length && segment < path.length - 1 ? path[segment + 1] : here;
    const t0 = performance.now();
    const result = findPath(cols, rows, walls, from, target);
    const ms = performance.now() - t0;
    if (!result.path.length) {
      stats({ status: 'blocked', visited: result.visited.length, length: 0, ms });
      return;
    }
    if (from !== here) result.path.unshift(here);
    path = result.path;
    seen = result.visited;
    seenShown = still ? seen.length : 0;
    goal = target;
    segment = 0;
    progress = 0;
    stats({ status: 'moving', visited: result.visited.length, length: path.length - 1, ms });
    if (still) {
      here = target;
      agent.position.set(cx(here), 0.3, cz(here));
      stats({ status: 'arrived', visited: seen.length, length: path.length - 1, ms });
    }
    wake();
  };

  const randomTarget = (byUser = true) => {
    const far = [];
    for (let i = 0; i < count; i += 1) {
      if (!walls.has(i) && Math.abs(cx(i) - cx(here)) + Math.abs(cz(i) - cz(here)) > (cols + rows) / 4) far.push(i);
    }
    if (far.length) go(far[Math.floor(Math.random() * far.length)], byUser);
  };

  const toggleWall = (i) => {
    touched = true;
    idle = 0;
    if (i < 0 || i === here || (path.length && path.includes(i) && goal >= 0 && i === path[segment + 1])) return;
    if (walls.has(i)) walls.delete(i);
    else walls.add(i);
    stats({ status: 'edited' });
    if (goal >= 0 && goal !== here && !walls.has(goal)) go(goal);
    else if (goal >= 0 && walls.has(goal)) { path = []; seen = []; goal = -1; }
    wake();
  };

  const reset = () => {
    walls = defaultWalls();
    path = []; seen = []; goal = -1; segment = 0; progress = 0;
    here = at(cols - 3, rows - 3);
    agent.position.set(cx(here), 0.3, cz(here));
    idle = 0;
    stats({ status: 'reset', visited: 0, length: 0 });
    wake();
  };

  // Picking
  const ray = new Raycaster();
  const pointer = new Vector2();
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(floor, false)[0];
    return hit ? hit.instanceId : -1;
  };

  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    down = null;
    const i = pick(e);
    if (mode === 'build' || e.shiftKey) toggleWall(i);
    else go(i);
  };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const i = pick(e);
    if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'crosshair' : 'default'; wake(); }
  };
  const onLeave = () => { hover = -1; wake(); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);

  const matrix = new Matrix4();
  const scale = new Vector3();
  const tmpFill = new Color();
  const tmpLine = new Color();

  const update = (dt) => {
    time += dt;
    let pathSet = null, seenSet = null;
    if (path.length) pathSet = new Set(path.slice(segment + 1));
    if (seen.length) {
      seenShown = Math.min(seen.length, seenShown + dt * Math.max(90, seen.length * 2.4));
      seenSet = new Set(seen.slice(0, Math.floor(seenShown)));
    }

    for (let i = 0; i < count; i += 1) {
      const s = state[i];
      const wall = walls.has(i);
      let h = wall ? 1.25 + hash(i, 9) * 0.35 : 0.3;
      let f = wall ? C.wall : floorFill[i];
      let l = wall ? C.wallLine : floorEdge[i];
      if (!wall) {
        if (seenSet && seenSet.has(i)) { f = C.seen; l = C.seenLine; }
        if (pathSet && pathSet.has(i)) { f = C.path; l = C.pathLine; h = 0.36; }
        if (i === goal && i !== here) { f = C.goal; l = C.goalLine; h = 0.46; }
      }
      if (i === hover) { h += 0.22; if (!wall && i !== goal) { f = C.hover; } l = C.hoverLine; }

      const born = still || time >= s.born;
      s.lift = still ? 0 : born ? damp(s.lift, 0, 7, dt) : s.lift;
      s.h = still ? h : damp(s.h, h, 12, dt);
      s.fill.lerp(f, still ? 1 : 1 - Math.exp(-14 * dt));
      s.line.lerp(l, still ? 1 : 1 - Math.exp(-14 * dt));

      const wire = Math.min(1, s.lift / 4);
      tmpFill.copy(s.fill).multiplyScalar(1 - wire * 0.85);
      tmpLine.copy(s.line).lerp(C.wallLine, wire);
      fill.setXYZ(i, tmpFill.r, tmpFill.g, tmpFill.b);
      line.setXYZ(i, tmpLine.r, tmpLine.g, tmpLine.b);
      scale.set(1, born ? s.h : 0.001, 1);
      matrix.makeScale(scale.x, scale.y, scale.z);
      matrix.setPosition(cx(i), s.h / 2 + s.lift, cz(i));
      floor.setMatrixAt(i, matrix);
    }
    fill.needsUpdate = true;
    line.needsUpdate = true;
    floor.instanceMatrix.needsUpdate = true;
    floor.computeBoundingSphere();

    // Walk the path once most of the search has been drawn.
    if (path.length > 1 && seenShown >= seen.length * 0.7) {
      const a = path[segment], b = path[segment + 1];
      const length = Math.hypot(cx(b) - cx(a), cz(b) - cz(a));
      progress += (dt * 6.5) / length;
      while (progress >= 1 && segment < path.length - 1) {
        progress -= 1;
        segment += 1;
        here = path[segment];
      }
      if (segment >= path.length - 1) {
        here = path[path.length - 1];
        agent.position.set(cx(here), 0.3, cz(here));
        stats({ status: 'arrived', visited: seen.length, length: path.length - 1 });
        path = []; seen = []; goal = -1; segment = 0; progress = 0;
      } else {
        const p = path[segment], n = path[segment + 1];
        agent.position.set(cx(p) + (cx(n) - cx(p)) * progress, 0.3, cz(p) + (cz(n) - cz(p)) * progress);
      }
    }
    agent.visible = still || time > 1.5;
    body.rotation.y = still ? 0.6 : time * 1.4;
    body.position.y = still ? 0.62 : 0.64 + Math.sin(time * 2.6) * 0.07;
    const pulse = still ? 1 : 1 + Math.sin(time * 3.2) * 0.08;
    ring.scale.set(pulse, pulse, 1);

    // Attract mode: keep the level alive until someone takes over.
    if (!still && !path.length && time > 2) {
      idle += dt;
      if (idle > (touched ? 9 : 0.8)) randomTarget(false);
    }
  };

  let frame = 0;
  let last = 0;
  let visible = true;
  const loop = (now) => {
    frame = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
  };
  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(loop);
  }

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const spanW = (cols + rows) * Math.SQRT1_2;
    const spanH = spanW * 0.6 + 2.2;
    const viewW = Math.max(spanW * 1.04, spanH * aspect);
    const viewH = viewW / aspect;
    camera.left = -viewW / 2; camera.right = viewW / 2;
    camera.top = viewH / 2 + 0.3; camera.bottom = -viewH / 2 + 0.3;
    camera.updateProjectionMatrix();
    update(0);
    renderer.render(scene, camera);
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    if (visible) wake();
  });
  io.observe(host);
  const onVisibility = () => { last = 0; if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  stats({ status: 'ready', visited: 0, length: 0 });

  return {
    setMode(next) { mode = next; },
    randomTarget,
    reset,
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      [geometry, material, bodyGeo, bodyMat, coreGeo, coreMat, ringGeo, ringMat].forEach((o) => o.dispose());
      floor.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
