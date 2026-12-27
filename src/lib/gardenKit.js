/*
 * The materials, models and people of the Lantern Garden. Models are made by scripts/garden-models.py;
 * the surfaces are scans, laid on from three sides so nothing needs unwrapping.
 */
import * as THREE from 'three';
import { breath } from './pieces';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import peopleFile from '../art/garden/people.glb';
import propsFile from '../art/garden/props.glb';
import gravel from '../art/garden/gravel.webp';
import gravelNor from '../art/garden/gravel-nor.webp';
import rock from '../art/garden/stone.webp';
import rockNor from '../art/garden/stone-nor.webp';
import roof from '../art/garden/roof.webp';
import roofNor from '../art/garden/roof-nor.webp';
import plaster from '../art/garden/plaster.webp';
import plasterNor from '../art/garden/plaster-nor.webp';
import planks from '../art/garden/planks.webp';
import planksNor from '../art/garden/planks-nor.webp';
import forest from '../art/garden/forest.webp';
import forestNor from '../art/garden/forest-nor.webp';
import pebbles from '../art/garden/pebbles.webp';

const PICTURES = { gravel, gravelNor, rock, rockNor, roof, roofNor, plaster, plasterNor, planks, planksNor, forest, forestNor, pebbles };
let models = null;
const fetchModels = () => {
  models = models || Promise.all([new GLTFLoader().loadAsync(peopleFile), new GLTFLoader().loadAsync(propsFile)]).catch((e) => { models = null; throw e; });
  return models;
};
// Pictures are unpacked away from the page and arrive the right way up, so that handing one to the graphics chip takes no time.
// Safari before 17 cannot turn them over on the way.
const AS_IS = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
const plainWay = typeof createImageBitmap !== 'function' || (/^((?!chrome|android).)*safari/i.test(navigator.userAgent) && Number(navigator.userAgent.match(/Version\/(\d+)/)?.[1]) < 17);
const picture = async (name, url) => {
  let t;
  if (plainWay) t = await new THREE.TextureLoader().loadAsync(url);
  else {
    const got = await fetch(url);
    if (!got.ok) throw new Error(`${got.status} ${url}`);
    t = new THREE.Texture(await createImageBitmap(await got.blob(), AS_IS));
    t.flipY = false; t.needsUpdate = true;
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (!name.endsWith('Nor')) t.colorSpace = THREE.SRGBColorSpace;
  return [name, t];
};
/** Small chips do without the relief of a surface, so they need not fetch it. */
const fetchPictures = async (rich) => Object.fromEntries(await Promise.all(Object.entries(PICTURES).filter(([k]) => rich || !k.endsWith('Nor')).map(([k, url]) => picture(k, url))));

export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export async function loadKit(renderer, scene, rich, ready) {
  const [[people, props], pics] = await Promise.all([fetchModels(), fetchPictures(rich)]);
  // Shared by every shader: the wind, where the player stands, and a hole to see the player through.
  const wind = { value: 0 }, me = { value: new THREE.Vector4(-9, -9, 0, 0) }, see = { value: new THREE.Vector4(0, 0, 1, 0) };

  // Anything between the camera and the player thins out into a fine dither.
  const SEE = `
    { float away_ = distance(gl_FragCoord.xy, uSee.xy) / uSee.z;
      if (away_ < 1. && gl_FragCoord.z < uSee.w) {
        vec2 c_ = mod(floor(gl_FragCoord.xy), 4.); float b_ = mod(c_.x * 5. + c_.y * 7. + c_.x * c_.y * 3., 16.) / 16.;
        if (b_ > away_ * away_ * 1.15) discard;
      } }`;

  // Small graphics chips get the plain lighting model and one look at each scan instead of six.
  const Surface = rich ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const fitting = (o) => { if (!rich) ['roughness', 'metalness', 'envMapIntensity', 'normalScale', 'normalMap'].forEach((k) => delete o[k]); return o; };

  /** A scanned surface without texture coordinates. wash takes colour out of the scan so the material's own tint rules. */
  const skin = ({ map, nor, scale = 0.5, bump = 0.9, wash = 0.6, gain = 1.7, rim = 0, open = false, ...options }) => {
    const m = new Surface(fitting({ roughness: 0.92, metalness: 0, ...options }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTri: { value: map || null }, uNor: { value: nor || null }, uFit: { value: new THREE.Vector4(scale, bump, wash, gain) }, uRim: { value: rim }, uSee: see });
      s.vertexShader = `varying vec3 vWp; varying vec3 vWn;\n${s.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_ = vec4(transformed, 1.); vec3 n_ = objectNormal;
        #ifdef USE_INSTANCING
          w_ = instanceMatrix * w_; n_ = mat3(instanceMatrix) * n_;
        #endif
          vWp = (modelMatrix * w_).xyz; vWn = mat3(modelMatrix) * n_; }`);
      s.fragmentShader = `varying vec3 vWp; varying vec3 vWn; uniform sampler2D uTri; uniform sampler2D uNor; uniform vec4 uFit; uniform float uRim; uniform vec4 uSee;\n${s.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${open ? SEE : ''}`)
        .replace('#include <map_fragment>', map && !rich ? `
          vec3 tn_ = abs(vWn), tq_ = vWp * uFit.x;
          vec3 tc_ = texture2D(uTri, tn_.y > max(tn_.x, tn_.z) ? tq_.xz : tn_.x > tn_.z ? tq_.zy : tq_.xy).rgb;
          diffuseColor.rgb *= mix(tc_, vec3(dot(tc_, vec3(.3, .59, .11))), uFit.z) * uFit.w;` : map ? `
          vec3 tn_ = normalize(vWn), tb_ = pow(abs(tn_), vec3(5.)); tb_ /= tb_.x + tb_.y + tb_.z;
          vec3 tq_ = vWp * uFit.x;
          vec3 tc_ = texture2D(uTri, tq_.zy).rgb * tb_.x + texture2D(uTri, tq_.xz).rgb * tb_.y + texture2D(uTri, tq_.xy).rgb * tb_.z;
          diffuseColor.rgb *= mix(tc_, vec3(dot(tc_, vec3(.3, .59, .11))), uFit.z) * uFit.w;` : '')
        .replace('#include <normal_fragment_maps>', map && rich ? `
          { vec3 a_ = texture2D(uNor, tq_.zy).xyz * 2. - 1., b_ = texture2D(uNor, tq_.xz).xyz * 2. - 1., c_ = texture2D(uNor, tq_.xy).xyz * 2. - 1.;
            vec3 p_ = vec3(0., a_.y, a_.x) * tb_.x + vec3(b_.x, 0., b_.y) * tb_.y + vec3(c_.xy, 0.) * tb_.z;
            normal = normalize((viewMatrix * vec4(normalize(tn_ + p_ * uFit.y), 0.)).xyz) * faceDirection; }` : '#include <normal_fragment_maps>')
        .replace('#include <opaque_fragment>', `outgoingLight += vec3(.55, .82, .95) * uRim * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * smoothstep(-.4, .8, vWn.y + .35);\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `skin${map ? 1 : 0}${open ? 1 : 0}`;
    return m;
  };

  /** Leaves, grass and blossom: they move in the wind, and make way for the player. */
  const swaying = ({ sway = 0.1, part = 0, open = true, ...options }) => {
    const m = new Surface(fitting({ roughness: 0.75, side: THREE.DoubleSide, ...options }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uWind: wind, uMe: me, uSee: see });
      s.vertexShader = `uniform float uWind; uniform vec4 uMe;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 root_ = instanceMatrix[3].xz;
          transformed.x += (sin(uWind * 1.2 + root_.x * .7 + root_.y * .5) + .35 * sin(uWind * 3. + root_.x * 3.)) * ${sway.toFixed(3)} * position.y * position.y;
        #endif`).replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          { vec2 off_ = root_ - uMe.xy; float near_ = smoothstep(.72, .08, length(off_)); mvPosition.xz += normalize(off_ + .0001) * near_ * ${part.toFixed(3)} * mvPosition.y; mvPosition.y *= 1. - near_ * ${(part * 0.45).toFixed(3)}; }
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = `uniform vec4 uSee;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${open ? SEE : ''}`);
    };
    m.customProgramCacheKey = () => `sway${sway}${part}${open}`;
    return m;
  };

  /** Koi: the whole body swings from the head back, and the water dims what is below its surface. */
  const swimming = () => {
    const m = new THREE.MeshBasicMaterial({ color: '#8fb4b8', transparent: true, opacity: 0.86, depthWrite: false, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uWind = wind;
      s.vertexShader = `uniform float uWind;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float back_ = .16 - position.z; transformed.x += sin(uWind * 5.4 + position.z * 11. + instanceMatrix[0].x * 2.) * .055 * back_ * (1. + back_ * 2.2);
        #endif`);
    };
    m.customProgramCacheKey = () => 'koi';
    return m;
  };

  const spot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.12, 0.72], [0.35, 0.22], [0.65, 0.05], [1, 0]].forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const halo = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };
  const glow = (color, power = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), fog: false });

  const S = { map: pics.rock, nor: pics.rockNor }, W = { map: pics.planks, nor: pics.planksNor };
  const mats = {
    river: skin({ ...S, color: '#d3dcdf', scale: 1.3, gain: 2.3, wash: 0.8, bump: 0.7, vertexColors: true }),
    stone: skin({ ...S, color: '#9fb2b8', scale: 0.8, open: true }), stoneAo: skin({ ...S, color: '#b3c4c9', scale: 0.9, vertexColors: true, open: true }),
    slab: skin({ ...S, color: '#a8babf', scale: 0.55, gain: 1.9 }), scan: skin({ ...S, color: '#c0d2d6', scale: 1.1, gain: 1.35, wash: 0.35, vertexColors: true }),
    plaster: skin({ map: pics.plaster, nor: pics.plasterNor, color: '#9fb4ba', scale: 0.45, gain: 1.15, open: true }), plasterAo: skin({ map: pics.plaster, nor: pics.plasterNor, color: '#a9bdc2', scale: 0.45, gain: 1.2, vertexColors: true }),
    roof: skin({ map: pics.roof, nor: pics.roofNor, color: '#5f7c8a', scale: 0.7, gain: 1.7, bump: 0.5, roughness: 0.55, open: true }),
    wood: skin({ ...W, color: '#8a8580', scale: 0.8, gain: 2.2, wash: 0.4, open: true }), woodAo: skin({ ...W, color: '#c25a3a', scale: 0.6, gain: 2.6, wash: 0.75, vertexColors: true, open: true }),
    bark: skin({ ...S, color: '#5d5358', scale: 1.6, bump: 1.4, vertexColors: true, open: true }),
    cane: skin({ map: pics.plaster, nor: pics.plasterNor, color: '#5fa07f', scale: 0.8, bump: 0.2, wash: 1, gain: 1.2, roughness: 0.42, vertexColors: true, open: true }),
    leaf: swaying({ color: '#ffffff', sway: 0.1 }), grass: swaying({ color: '#ffffff', sway: 0.42, part: 0.75, open: false, vertexColors: false }), petal: swaying({ color: '#ffffff', sway: 0.2, emissive: '#51466a', emissiveIntensity: 0.55 }),
    forest: skin({ map: pics.forest, nor: pics.forestNor, color: '#7f959a', scale: 0.34, gain: 1.9, wash: 0.35, bump: 1.1, vertexColors: true }),
    fern: swaying({ color: '#ffffff', sway: 0.22, part: 0.3, vertexColors: true }), reed: swaying({ color: '#ffffff', sway: 0.3, part: 0.4, open: false }),
    pad: new Surface(fitting({ color: '#ffffff', roughness: 0.42, vertexColors: true, side: THREE.DoubleSide })), pole: skin({ map: pics.plaster, nor: pics.plasterNor, color: '#8f8f6d', scale: 0.8, bump: 0.2, wash: 1, gain: 1.3, roughness: 0.5 }),
    koi: swimming(), cap: new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe6d6').multiplyScalar(1.15), vertexColors: true }), paperLit: glow('#ffb35e', 1.15),
    far: new Surface(fitting({ color: '#12303a', roughness: 1 })), farLeaf: swaying({ color: '#184049', sway: 0.1, open: false }),
    cord: new Surface(fitting({ color: '#d9d4c2', roughness: 1, vertexColors: true })),
    paper: new Surface(fitting({ color: '#4c5a5c', roughness: 0.9 })), lit: glow('#ffcf8a', 2.6), cool: glow('#c9fff2', 2.2),
  };

  await breath();

  // ---------------------------------------------------------------- props, by name
  const shapes = {};
  props.scene.updateMatrixWorld(true);
  const parts = [];
  props.scene.traverse((o) => { if (o.geometry) parts.push(o); });
  let since = performance.now();
  for (const o of parts) {
    if (performance.now() - since > 6) { await breath(); since = performance.now(); }
    let top = o; while (top.parent && top.parent !== props.scene) top = top.parent;
    const name = top.name.replace(/[-_ ]/g, ''), geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    (shapes[name] = shapes[name] || []).push({ geo, mat: o.material?.name || '', points: !!o.isPoints });
  }

  await breath();

  // ---------------------------------------------------------------- built shapes
  const bent = (w, h, lean, rows) => { // one blade, tapering and leaning over
    const p = [], n = [], i = [];
    for (let r = 0; r <= rows; r += 1) { const t = r / rows, x = (w * (1 - t ** 1.6)) / 2; p.push(-x, h * t, lean * t * t, x, h * t, lean * t * t); n.push(-0.35, 0.75, 0.55, 0.35, 0.75, 0.55); if (r) { const k = (r - 1) * 2; i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); return g;
  };
  const leaf = (w, l) => { // pointed, folded along its middle
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w, l * 0.32, 0.03, 0, l, -0.05, -w, l * 0.32, 0.03, 0, l * 0.32, -0.01], 3)); g.setIndex([0, 1, 4, 1, 2, 4, 4, 2, 3, 0, 4, 3]); g.computeVertexNormals(); return g;
  };
  const flower = (() => { // five cupped, notched petals
    const p = [], i = [];
    for (let k = 0; k < 5; k += 1) { const a = (k / 5) * Math.PI * 2, at = (r, t, y) => p.push(Math.cos(a + t) * r, y, Math.sin(a + t) * r), b = p.length / 3; at(0.004, 0, 0); at(0.034, -0.48, 0.012); at(0.05, -0.24, 0.022); at(0.044, 0, 0.018); at(0.05, 0.24, 0.022); at(0.034, 0.48, 0.012); i.push(b, b + 2, b + 1, b, b + 3, b + 2, b, b + 4, b + 3, b, b + 5, b + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g;
  })();
  const cane = (() => { // bamboo with its joints
    const pts = []; for (let j = 0; j < 8; j += 1) { const y = j * 0.36, r = 0.047 - j * 0.0032; pts.push([r, y + 0.012], [r * 1.22, y + 0.02], [r * 1.0, y + 0.034], [r * 0.93, y + 0.18]); }
    const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 7), c = [], y = g.attributes.position;
    for (let k = 0; k < y.count; k += 1) { const v = mix(0.35, 1, smooth(0, 1.6, y.getY(k))); c.push(v, v, v); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  })();
  const painted = (p, c, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (i) g.setIndex(i); g.computeVertexNormals(); return g; };
  const fern = (() => { // arching fronds with paired leaflets that shorten toward the tip
    const p = [], c = [];
    for (let f = 0; f < 8; f += 1) {
      const a = (f / 8) * Math.PI * 2 + (f % 2) * 0.3, long = 0.52 + (f % 3) * 0.09, rise = 0.34 + ((f * 7) % 5) * 0.05, ca = Math.cos(a), sa = Math.sin(a), on = (t) => [long * t, rise * Math.sin(t * 2.3) * (1 - t * 0.25)];
      const put = (r, h, side, v) => { p.push(ca * r - sa * side, h, sa * r + ca * side); c.push(v, v, v); };
      for (let k = 0; k < 10; k += 1) {
        const t = 0.12 + (k / 10) * 0.86, [r0, h0] = on(t), [r1, h1] = on(t + 0.075), w = 0.15 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) ** 0.8 + 0.012, v = mix(0.45, 1, t);
        [-1, 1].forEach((s) => { put(r0, h0, 0, v * 0.7); put(r1, h1, 0, v * 0.7); put(r1 + 0.035, h1 - 0.035, w * s, v); });
      }
    }
    return painted(p, c);
  })();
  const pad = (() => { // a lily pad: round, notched, its rim a little raised
    const p = [0, 0, 0], c = [0.75, 0.75, 0.75], i = [], N = 18;
    for (let r = 1; r <= 2; r += 1) for (let k = 0; k <= N; k += 1) { const a = 0.17 + (k / N) * (Math.PI * 2 - 0.34), q = r === 1 ? 0.62 : 1; p.push(Math.cos(a) * q, r === 1 ? 0.012 : 0.05 + 0.03 * Math.sin(a * 5), Math.sin(a) * q); const v = r === 1 ? 0.92 : 0.62 + 0.3 * (k % 2); c.push(v, v, v); if (k < N) { const m = (r - 1) * (N + 1) + 1 + k; if (r === 1) i.push(0, m + 1, m); else { const o = m - N - 1; i.push(o, o + 1, m, o + 1, m + 1, m); } } }
    return painted(p, c, i);
  })();
  const koi = (() => { // seen from above: a tapering body, side fins and a forked tail
    const p = [], c = [], i = [], rows = [[0.17, 0.012], [0.14, 0.034], [0.08, 0.05], [0, 0.05], [-0.08, 0.034], [-0.15, 0.015], [-0.19, 0.01]];
    rows.forEach(([z, w], k) => { p.push(-w, 0, z, 0, 0.014, z, w, 0, z); const v = [1, 0.55, 1.1, 0.7, 1.1, 0.9, 1][k]; c.push(v, v, v, v * 1.15, v * 1.15, v * 1.15, v, v, v); if (k) { const a = (k - 1) * 3, b = k * 3; i.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2); } });
    const fin = (...pts) => { const b = p.length / 3; pts.forEach(([x, z]) => { p.push(x, 0.003, z); c.push(0.62, 0.62, 0.62); }); i.push(b, b + 1, b + 2); };
    fin([0, -0.18], [-0.055, -0.3], [-0.004, -0.255]); fin([0, -0.18], [0.004, -0.255], [0.055, -0.3]); fin([-0.045, 0.07], [-0.105, 0.015], [-0.046, 0.025]); fin([0.045, 0.07], [0.046, 0.025], [0.105, 0.015]);
    return painted(p, c, i);
  })();
  const rough = (g, much, tint) => { // an even shape made uneven, and mossy where it faces up
    const q = g.attributes.position, n = g.attributes.normal, c = [];
    for (let k = 0; k < q.count; k += 1) { const x = q.getX(k), y = q.getY(k), z = q.getZ(k), a = Math.sin(x * 9 + y * 3.1) * Math.sin(z * 8 - y * 2.3) + 0.5 * Math.sin(x * 21 + z * 17 + y * 5); q.setXYZ(k, x + n.getX(k) * a * much, y + n.getY(k) * a * much, z + n.getZ(k) * a * much); const [r, gg, b] = tint(x, y, z, n.getY(k)); c.push(r, gg, b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  };
  const boulder = (seed) => { // a round stone with worn flat sides, dark below and mossy on top
    const g = new THREE.SphereGeometry(0.5, 20, 14), q = g.attributes.position, c = [], d = new THREE.Vector3(), r = (n) => { const s = Math.sin(seed * 91.7 + n * 37.3) * 43758.5; return s - Math.floor(s); };
    const flats = Array.from({ length: 9 }, (_, k) => ({ n: new THREE.Vector3(r(k) - 0.5, r(k + 20) - 0.5, r(k + 40) - 0.5).normalize(), at: 0.33 + r(k + 60) * 0.1 }));
    for (let k = 0; k < q.count; k += 1) {
      d.fromBufferAttribute(q, k).normalize();
      let far = 0.5;
      flats.forEach((f) => { const t = d.dot(f.n); if (t > 0.05) { const e = f.at / t, m = Math.max(0, 0.06 - Math.abs(far - e)); far = Math.min(far, e) - m * m * 4; } });
      far += 0.012 * Math.sin(d.x * 11 + seed) * Math.sin(d.z * 9 - seed) + 0.006 * Math.sin(d.y * 23 + d.x * 17);
      q.setXYZ(k, d.x * far * 0.78, d.y * far * 0.66, d.z * far);
      const low = smooth(-0.6, 0.25, d.y), m = smooth(0.62, 1.1, d.y + 0.42 * Math.sin(d.x * 5 + seed * 3) * Math.sin(d.z * 4 + seed)) * 0.8, v = mix(0.42, 1.12, low);
      c.push(v * mix(1, 0.66, m), v * mix(1, 1.06, m), v * mix(1, 0.78, m));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  };
  await breath();
  const boulders = [];
  for (const n of [1, 2, 3, 4]) { boulders.push(boulder(n)); await breath(); }
  const trunk = (() => { // a cedar with its roots spread
    const rows = [[0.62, 0], [0.42, 0.12], [0.31, 0.34], [0.26, 0.8], [0.235, 2], [0.2, 4.2], [0.15, 7]], g = new THREE.LatheGeometry(rows.map(([x, y]) => new THREE.Vector2(x, y)), 14), q = g.attributes.position;
    for (let k = 0; k < q.count; k += 1) { const y = q.getY(k), a = Math.atan2(q.getZ(k), q.getX(k)), f = 1 + 0.34 * Math.max(0, Math.cos(a * 5 + 0.6)) * smooth(0.5, 0, y) + 0.05 * Math.cos(a * 7 + y); q.setX(k, q.getX(k) * f); q.setZ(k, q.getZ(k) * f); }
    g.computeVertexNormals();
    return rough(g, 0.012, (x, y) => { const v = mix(0.45, 1, smooth(0, 1, y)), m = smooth(1, 0.1, y); return [v * mix(1, 0.72, m), v * mix(1, 1.25, m), v]; });
  })();
  const log = rough(new THREE.CylinderGeometry(0.17, 0.21, 2.1, 14, 9).rotateZ(Math.PI / 2), 0.016, (x, y, z, up) => { const m = smooth(0.1, 0.8, up); return Math.abs(x) > 1.04 ? [2, 1.7, 1.4] : [mix(0.7, 0.62, m), mix(0.7, 1.5, m), mix(0.7, 0.95, m)]; });
  const cap = (() => { const g = mergeGeometries([new THREE.SphereGeometry(0.035, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.055, 0), new THREE.CylinderGeometry(0.008, 0.011, 0.06, 5).translate(0, 0.03, 0)]), q = g.attributes.position, c = []; for (let k = 0; k < q.count; k += 1) { const v = q.getY(k) > 0.056 ? 1 : 0.4; c.push(v, v, v); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; })();
  const step = (() => { const g = new THREE.CylinderGeometry(0.27, 0.31, 0.07, 9, 1), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  const pole = new THREE.CylinderGeometry(0.035, 0.035, 1, 8);
  const EAVE = 0.68, RISE = 0.4;
  const plainGeo = (g) => { ['uv', 'uv1', 'uv2', 'color'].forEach((k) => g.deleteAttribute(k)); return g.index ? g.toNonIndexed() : g; };
  const along = (geo, a, b) => { // a shape made along y, laid from a to b
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
    return geo.applyMatrix4(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, d.length(), 1)));
  };
  const slab = (points) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.computeVertexNormals(); return g; };
  await breath();
  /** One metre of tiled roof along x: two slopes, their rounded cover tiles with end discs, and the ridge. */
  const gable = (() => {
    const parts = [];
    [1, -1].forEach((k) => {
      parts.push(slab([[-0.5 * k, 0, EAVE * k], [0.5 * k, 0, EAVE * k], [0.5 * k, RISE, 0], [-0.5 * k, 0, EAVE * k], [0.5 * k, RISE, 0], [-0.5 * k, RISE, 0]]), slab([[-0.5 * k, -0.06, EAVE * k], [0.5 * k, -0.06, EAVE * k], [0.5 * k, 0, EAVE * k], [-0.5 * k, -0.06, EAVE * k], [0.5 * k, 0, EAVE * k], [-0.5 * k, 0, EAVE * k]]), slab([[0.5 * k, -0.06, EAVE * k], [-0.5 * k, -0.06, EAVE * k], [-0.5 * k, -0.02, 0], [0.5 * k, -0.06, EAVE * k], [-0.5 * k, -0.02, 0], [0.5 * k, -0.02, 0]]));
      for (let i = 0; i < 4; i += 1) { const x = -0.375 + i * 0.25; parts.push(plainGeo(along(new THREE.CylinderGeometry(0.052, 0.052, 1, 7), [x, 0.012, (EAVE + 0.02) * k], [x, RISE + 0.01, 0.02 * k]))); }
    });
    parts.push(plainGeo(along(new THREE.CylinderGeometry(0.085, 0.085, 1, 8), [-0.505, RISE + 0.03, 0], [0.505, RISE + 0.03, 0])));
    return mergeGeometries(parts);
  })();
  await breath();
  /** The hipped cap for corners, ends and crossings. */
  const hip = (() => {
    const c = [[-EAVE, 0, EAVE], [EAVE, 0, EAVE], [EAVE, 0, -EAVE], [-EAVE, 0, -EAVE]], parts = [], top = [0, RISE + 0.02, 0];
    c.forEach((a, i) => {
      const b = c[(i + 1) % 4], m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
      parts.push(slab([a, b, [0, RISE, 0]]), slab([[a[0], -0.06, a[2]], [b[0], -0.06, b[2]], b, [a[0], -0.06, a[2]], b, a]), plainGeo(along(new THREE.CylinderGeometry(0.062, 0.062, 1, 7), [a[0] * 1.02, 0.015, a[2] * 1.02], top)));
      [-0.42, 0, 0.42].forEach((t) => { const s = [m[0] + (b[0] - a[0]) * t * 0.62, 0.012, m[2] + (b[2] - a[2]) * t * 0.62], k = 1 - Math.abs(t) * 1.5; parts.push(plainGeo(along(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), s, [mix(s[0], (b[0] - a[0]) * t * 0.62, k), 0.012 + RISE * k, mix(s[2], (b[2] - a[2]) * t * 0.62, k)]))); });
    });
    parts.push(plainGeo(new THREE.SphereGeometry(0.1, 10, 8).translate(0, RISE + 0.06, 0)));
    return mergeGeometries(parts);
  })();

  // ---------------------------------------------------------------- light
  // Night sky with a moon in it, for the sheen on stone, tile and water.
  const dome = new THREE.Scene();
  dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main() { vec3 n = normalize(d); vec3 c = mix(vec3(.05, .11, .14), vec3(.012, .03, .055), smoothstep(-.1, .7, n.y)); c += vec3(.12, .26, .32) * pow(1. - abs(n.y), 5.); c += vec3(6., 7.4, 8.) * smoothstep(.985, .995, dot(n, normalize(vec3(-.45, .85, -.55)))); gl_FragColor = vec4(c, 1.); }' })));
  await breath();
  scene.environment = await ready.reflections(dome, 0.02);

  /** Light lying on the ground, already cut to shape by the mesh it is on. It brightens what is there instead of fogging over it. */
  const floorLight = (tint, reach, edge = 0) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { tint: { value: new THREE.Color(tint) }, on: { value: 1 }, edge: { value: edge }, thin: { value: rich ? 0 : 1 }, reach: { value: reach } },
    vertexShader: 'attribute float far; varying float f; void main() { f = far; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 tint; uniform float on, edge, thin; varying float f; void main() { float k = pow(max(0., 1. - f), 1.9) * smoothstep(1., .86, f), e = smoothstep(.94, .97, f) * smoothstep(1., .985, f) * edge; vec3 c = tint * (k * mix(.2, .34, thin) + e * .05 + edge * .01) * on; gl_FragColor = vec4(c, 1. + (1. - thin) * k * 1.15 * on); }',
  });

  // ---------------------------------------------------------------- people
  const looks = {
    player: skin({ color: '#ffffff', vertexColors: true, roughness: 0.82, rim: 0.42, side: THREE.DoubleSide }),
    warden: skin({ color: '#ffffff', vertexColors: true, roughness: 0.82, rim: 0.26, side: THREE.DoubleSide }),
  };
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const a = V(), b = V(), q1 = Q(), q2 = Q(), q3 = Q();
  const person = (who, scale) => {
    const g = new THREE.Group(), body = clone(people.scene), bones = {};
    const extra = [];
    body.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isMesh && !(o.name.includes(who) || o.parent?.name.includes(who))) extra.push(o); else if (o.isMesh) { o.material = looks[who]; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    extra.forEach((o) => o.parent.remove(o));
    body.scale.setScalar(scale);
    g.add(body);
    const mixer = new THREE.AnimationMixer(body), clip = (n) => people.animations.find((c) => c.name.startsWith(n)), acts = {};
    ['idle', 'walk', 'run'].forEach((n) => { const act = mixer.clipAction(clip(n)); act.play(); act.setEffectiveWeight(n === 'idle' ? 1 : 0); if (n !== 'idle') act.timeScale = 0; acts[n] = act; });
    let phase = Math.random(), pace = 0, low = 0;
    /** Turns a bone so that it points along a direction given in the figure's own space. */
    const aim = (bone, child, dir, k) => {
      if (k < 0.01 || !bones[bone]) return;
      const o = bones[bone];
      o.getWorldPosition(a); bones[child].getWorldPosition(b); b.sub(a).normalize();
      a.set(...dir).normalize().applyQuaternion(g.getWorldQuaternion(q3));
      q1.setFromUnitVectors(b, a).multiply(o.getWorldQuaternion(q2));
      o.parent.getWorldQuaternion(q2).invert();
      o.quaternion.slerp(q2.multiply(q1), k); o.updateMatrixWorld(true);
    };
    const pose = (dt, speed, crouch = 0) => {
      pace = mix(pace, speed, 1 - Math.exp(-dt * 10)); low = mix(low, crouch, 1 - Math.exp(-dt * 8));
      const go = smooth(0.05, 0.55 * scale, pace), run = smooth(1.35 * scale, 3.9 * scale, pace);
      phase = (phase + (pace * dt) / (mix(1.5, 2.75, run) * scale)) % 1;
      acts.idle.setEffectiveWeight(1 - go); acts.walk.setEffectiveWeight(go * (1 - run)); acts.run.setEffectiveWeight(go * run);
      acts.walk.time = phase * acts.walk.getClip().duration; acts.run.time = phase * acts.run.getClip().duration;
      mixer.update(dt);
      if (low > 0.01) { // crouching: hips down, knees and back bent
        bones.Hips.position.y *= 1 - low * 0.2;
        const bend = (n, x) => bones[n] && bones[n].quaternion.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), x * low));
        bend('Spine', 0.34); bend('Spine1', 0.24); bend('Head', -0.4); bend('LeftUpLeg', -0.62); bend('RightUpLeg', -0.62); bend('LeftLeg', 1.12); bend('RightLeg', 1.12); bend('LeftFoot', -0.5); bend('RightFoot', -0.5);
      }
      g.updateMatrixWorld(true);
    };
    return { g, bones, pose, aim, at: (bone, to) => bones[bone].getWorldPosition(to) };
  };

  /** The lamp a warden carries. It hangs straight down from the hand. */
  const handLamp = () => {
    const g = new THREE.Group(), add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; }, dark = new THREE.MeshStandardMaterial({ color: '#1b2025', roughness: 0.5, metalness: 0.4 });
    const paper = new THREE.MeshBasicMaterial({ fog: false });
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5), dark, -0.05); add(new THREE.CylinderGeometry(0.034, 0.05, 0.03, 12), dark, -0.115);
    add(new THREE.LatheGeometry([[0.045, 0], [0.072, 0.035], [0.08, 0.085], [0.072, 0.135], [0.045, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 16), paper, -0.295); add(new THREE.CylinderGeometry(0.05, 0.034, 0.025, 12), dark, -0.3);
    const shine = halo('#ffd9a0', 1, 0.6); shine.position.y = -0.21; g.add(shine);
    return { g, paper, shine };
  };

  // What every night uses, and so what stays when one of them is cleared away.
  const shared = new Set(), gather = (v) => { if (v?.isBufferGeometry) shared.add(v); else if (Array.isArray(v) || v?.constructor === Object) Object.values(v).forEach(gather); };
  gather(shapes); gather([bent, leaf, flower, cane, gable, hip, fern, pad, koi, boulders, trunk, log, cap, step, pole]);
  return { Surface, fitting, mats, shapes, shared, pics, wind, me, see, skin, swaying, halo, glow, spot, floorLight, person, handLamp, geo: { bent, leaf, flower, cane, gable, hip, fern, pad, koi, boulders, trunk, log, cap, slab: step, pole, EAVE, RISE }, dispose: () => { Object.values(mats).concat(Object.values(looks)).forEach((m) => m.dispose()); scene.environment?.dispose(); spot.dispose(); Object.values(pics).forEach((t) => { t.dispose(); t.image?.close?.(); }); } };
}
