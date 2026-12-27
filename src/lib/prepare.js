/*
 * What a Three.js scene needs before its first picture: reflections, compiled materials, and everything handed to the
 * graphics chip once. Done in one go that stops the page for a good part of a second. Here it is done in small pieces, off
 * to the side, while whatever is on screen keeps moving. Used by the garden and by the models in the case studies.
 */
import * as THREE from 'three';
import { breath, frame, still } from './pieces';

const drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;
const TURNED = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

export const preparing = (renderer) => {
  // Asking whether a program is sound makes the page wait until the graphics driver has finished it.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  const shade = new THREE.WebGLRenderTarget(4, 4);

  /** Has the driver compile what `things` need when drawn into `target`, while the page carries on. */
  const early = (things, target, cam, lit) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); const done = renderer.compileAsync(things, cam, lit); renderer.setRenderTarget(was); return done; };

  /** One of each kind of thing under `root`: two things that share a program and a way of being drawn count as one. */
  const kindsOf = (root) => {
    const all = [], kinds = new Map();
    root.traverse((o) => {
      if (!drawable(o)) return;
      all.push(o);
      [].concat(o.material).forEach((m) => { const p = renderer.properties.get(m).currentProgram, kind = `${p ? p.id : m.uuid} ${o.type} ${!!o.isInstancedMesh} ${!!o.instanceColor} ${o.castShadow} ${o.receiveShadow} ${o.geometry ? Object.keys(o.geometry.attributes) : ''}`; if (!kinds.has(kind)) kinds.set(kind, o); });
    });
    return { all, first: [...new Set(kinds.values())] };
  };
  const settled = async (materials, going) => {
    const left = new Set(materials);
    for (let n = 0; left.size && n < 400 && going(); n += 1) {
      left.forEach((m) => { const { programs } = renderer.properties.get(m); if (!programs || [...programs.values()].every((p) => p.isReady())) left.delete(m); });
      if (left.size) await new Promise((r) => { setTimeout(r, 12); });
    }
  };

  /** Compiles everything under `root`, as lit in `scene` and drawn into `target` (null is the screen), its shadows too. */
  const compile = async (root, camera, scene, { target = null, going = () => true, rest = breath, ms = 7 } = {}) => {
    const { first } = kindsOf(root), used = new Set(), plains = [];
    const one = (o, into) => {
      const was = renderer.getRenderTarget(), group = { traverse: (fn) => fn(o), traverseVisible: () => {} };
      renderer.setRenderTarget(into);
      try { renderer.compile(group, camera, scene).forEach((m) => used.add(m)); } finally { renderer.setRenderTarget(was); }
    };
    // Shadows are drawn with plain materials of their own, one for each kind of thing that casts one.
    const plain = (m) => { const d = new THREE.MeshDepthMaterial({ map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest, side: m.shadowSide ?? TURNED[m.side] }); plains.push(d); return d; };
    let t = performance.now();
    const pause = async () => { if (performance.now() - t > ms) { await rest(); t = performance.now(); } };
    try {
      for (const o of first) {
        one(o, target);
        await pause();
        if (!going()) return;
        if (o.isMesh && o.castShadow) {
          const was = o.material;
          o.material = Array.isArray(was) ? was.map(plain) : plain(was);
          try { one(o, shade); } finally { o.material = was; }
          await pause();
          if (!going()) return;
        }
      }
      await settled(used, going);
    } catch { /* it compiles as it draws instead */ }
    setTimeout(() => plains.forEach((m) => m.dispose()), 1500);
  };

  /**
   * The first time the graphics chip draws with a material it has a little more to do. So each kind is drawn once before the
   * scene is shown, two in a frame, instead of all of them in the first frame that anyone sees. `draw` renders the scene.
   * This returns a function that does the next two, and says whether there are more.
   */
  const rehearsal = (root, draw) => {
    const { all, first } = kindsOf(root), was = all.map((o) => [o, o.layers.mask, o.frustumCulled]);
    const only = (few) => {
      all.forEach((o) => { o.layers.mask = 0; });
      few.forEach((o) => { o.layers.mask = 1; o.frustumCulled = false; });
      try { draw(); } finally { was.forEach(([o, mask, cull]) => { o.layers.mask = mask; o.frustumCulled = cull; }); }
    };
    let i = 0;
    return () => { if (i < first.length) only(first.slice(i, i + 2)); i += 2; return i < first.length; };
  };
  const rehearse = async (root, draw, going = () => true) => { const next = rehearsal(root, draw); do { await frame(); } while (going() && next()); };

  /** The reflections of `room`, a small scene with its own light. Resolves to nothing if `going` has said no meanwhile. */
  const reflections = async (room, blur, going = () => true) => {
    const pm = new THREE.PMREMGenerator(renderer), eye = new THREE.PerspectiveCamera();
    try {
      // A rehearsal that draws nothing: it only finds out which filters the reflections go through.
      pm._setSize(256);
      const from = pm._getSourceTarget(true), to = pm._allocateTarget(), filters = new Set(), run = new THREE.Scene(), ball = new THREE.SphereGeometry(1, 8, 6);
      pm._cubeMapGenerator.render = (t, lod, m) => filters.add(m);
      try { pm._blur(to, blur); pm._applyPMREM(to); } finally { delete pm._cubeMapGenerator.render; }
      filters.forEach((m) => run.add(new THREE.Mesh(ball, m)));
      await Promise.all([early(room, from, eye), early(run, to, eye)]);
      to.dispose(); ball.dispose();
    } catch { /* another version of Three.js: the reflections are then made in one go, with a short wait */ }
    await breath(); await still(900);
    const env = going() ? pm.fromScene(room, blur).texture : null;
    pm.dispose();
    return env;
  };

  return { compile, rehearsal, rehearse, reflections, dispose: () => shade.dispose() };
};
