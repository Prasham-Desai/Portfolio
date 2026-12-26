/* Systems that are a journey rather than a thing: parts of the code as stations, and a call that travels between them. */
import { THREE, V, clamp, damp } from './stage';

const HALF = Math.PI / 2;
const panel = (k, g) => k.box([0.7, 0.52, 0.06], k.mat('#1a2230', { metalness: 0.5, roughness: 0.3 }), [0, 0, 0], g, { r: 0.03 });
const card = (k, g, m, x, r) => k.box([0.36, 0.52, 0.03], m, [x, 0, r * -0.12], g, { rot: [0, 0, r], r: 0.014 });
const pawn = (k, g, m, x, s) => { k.mesh(new THREE.ConeGeometry(0.17 * s, 0.38 * s, 20), m, [x, -0.1, 0], g); k.ball(0.11 * s, m, [x, 0.14 * s, 0], g); };
/** What stands on a station, made of a few simple shapes. */
const ICONS = {
  menu: (k, g, m) => { panel(k, g); [0.12, -0.02, -0.16].forEach((y, i) => k.box([i ? 0.36 : 0.5, 0.075, 0.03], m, [i ? -0.07 : 0, y, 0.05], g, { r: 0.012, cast: false })); },
  sliders: (k, g, m) => { panel(k, g); [0.13, -0.02, -0.17].forEach((y, i) => { k.box([0.5, 0.028, 0.02], k.mat('#5d6d84'), [0, y, 0.045], g, { cast: false }); k.ball(0.055, m, [[0.12, -0.14, 0.05][i], y, 0.06], g, { cast: false }); }); },
  plug: (k, g, m) => { k.ring(0.3, 0.05, m, [0, 0, 0], g); k.mesh(new THREE.OctahedronGeometry(0.17), k.mat('#ffffff', { glow: 1 }), [0, 0, 0], g); },
  gear: (k, g, m) => { const w = k.group([0, 0, 0], g); k.tube(0.23, 0.14, m, [0, 0, 0], w, { rot: [HALF, 0, 0] }); for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; k.box([0.13, 0.12, 0.13], m, [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0], w, { rot: [0, 0, a], r: 0.02 }); } k.tube(0.09, 0.16, k.mat('#10161f'), [0, 0, 0], w, { rot: [HALF, 0, 0], cast: false }); g.userData.wheel = w; },
  db: (k, g, m) => [-0.18, 0, 0.18].forEach((y) => { k.tube(0.27, 0.145, k.mat('#2b3546', { metalness: 0.6, roughness: 0.3 }), [0, y, 0], g); k.tube(0.275, 0.035, m, [0, y + 0.03, 0], g, { cast: false }); }),
  cloud: (k, g, m) => [[0, 0.04, 0.23], [-0.24, -0.05, 0.17], [0.24, -0.04, 0.18], [0.1, -0.08, 0.17], [-0.09, -0.08, 0.17]].forEach(([x, y, r]) => k.ball(r, m, [x, y, 0], g)),
  key: (k, g, m) => { k.ring(0.15, 0.05, m, [0, 0.13, 0], g); k.box([0.08, 0.4, 0.08], m, [0, -0.17, 0], g, { r: 0.02 }); [-0.2, -0.32].forEach((y) => k.box([0.14, 0.06, 0.07], m, [0.08, y, 0], g, { r: 0.015 })); },
  star: (k, g, m) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i += 1) { const a = HALF + (i * Math.PI) / 5, r = i % 2 ? 0.145 : 0.33; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } k.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 }).translate(0, 0, -0.04), m, [0, 0, 0], g); },
  people: (k, g, m) => { pawn(k, g, m, -0.17, 1); pawn(k, g, k.mat('#eaf1f8', { clear: 0.6 }), 0.17, 0.86); },
  list: (k, g, m) => { panel(k, g); [0.14, 0, -0.14].forEach((y) => { k.ball(0.04, m, [-0.23, y, 0.05], g, { cast: false }); k.box([0.34, 0.05, 0.02], k.mat('#dfe8f2'), [0.06, y, 0.045], g, { r: 0.01, cast: false }); }); },
  cards: (k, g, m) => { card(k, g, k.mat('#2b2350', { clear: 0.7 }), -0.17, 0.3); card(k, g, k.mat('#6a3fd0', { clear: 0.7 }), 0, 0); card(k, g, m, 0.17, -0.3); },
  wifi: (k, g, m) => { k.ball(0.06, m, [0, -0.2, 0], g); [0.16, 0.29, 0.42].forEach((r) => k.mesh(new THREE.TorusGeometry(r, 0.032, 12, 32, HALF).rotateZ(HALF / 2), m, [0, -0.2, 0], g)); },
  link: (k, g, m) => [-1, 1].forEach((s) => { const r = k.ring(0.17, 0.05, s > 0 ? m : k.mat('#eaf1f8', { clear: 0.6 }), [s * 0.13, 0, 0], g, { rot: [s > 0 ? HALF : 0, 0, 0] }); r.scale.x = 1.35; }),
  grid: (k, g, m) => { for (let i = 0; i < 9; i += 1) k.box([0.17, 0.17, 0.07], i % 4 ? k.mat('#f0dfc0') : m, [((i % 3) - 1) * 0.2, (1 - Math.floor(i / 3)) * 0.2, 0], g, { r: 0.02 }); },
  phone: (k, g, m) => { k.box([0.36, 0.66, 0.07], k.mat('#1a2230', { metalness: 0.6, roughness: 0.25 }), [0, 0, 0], g, { r: 0.03 }); k.box([0.3, 0.56, 0.02], m, [0, 0, 0.035], g, { cast: false, r: 0.008 }); },
  keys: (k, g, m) => [[0, 0.13], [-0.22, -0.1], [0, -0.1], [0.22, -0.1]].forEach(([x, y], i) => k.box([0.19, 0.19, 0.12], i === 0 ? m : k.mat('#dfe8f2', { clear: 0.5 }), [x, y, 0], g, { r: 0.035 })),
  touch: (k, g, m) => { ICONS.phone(k, g, k.mat('#3a4b66')); k.ring(0.11, 0.022, m, [0, -0.02, 0.09], g); k.ball(0.045, m, [0, -0.02, 0.09], g, { cast: false }); },
  hand: (k, g, m) => { k.box([0.32, 0.3, 0.1], m, [0, -0.13, 0], g, { r: 0.05 }); [-0.12, -0.04, 0.04, 0.12].forEach((x, i) => k.box([0.066, [0.28, 0.35, 0.32, 0.24][i], 0.075], m, [x, 0.12 + [0, 0.03, 0.02, -0.02][i], 0], g, { r: 0.03 })); k.box([0.07, 0.26, 0.075], m, [-0.21, -0.06, 0], g, { rot: [0, 0, 0.7], r: 0.03 }); },
};

/**
 * One journey. cols: the stations, from the first to the last. links: which of them are joined. plan(values, turn): the
 * steps of one trip, each a list of [from, to]. A trip can end early with { stop, say }.
 */
export const flow = ({ cols, links, plan, pace = 0.75, extra, needs, after }) => {
  const make = (k) => {
    const tall = k.narrow, C = cols.length, most = Math.max(...cols.map((c) => c.length)), zig = most === 1 ? 0.62 : 0, beside = tall && most === 1;
    const across = tall ? [0, 0, 2.5, 2.35, 2.15, 1.42][C] : [0, 0, 4, 3.6, 2.75, 2.25][C], side = tall ? (most > 2 ? 1.85 : 2.3) : most > 2 ? 2.15 : 2.6, nodes = {}, tone = [k.c.pop, k.c.main, k.c.second];
    const reach = (C - 1) * across, wide = (most - 1) * side + (beside ? 2.3 : 0), bright = new THREE.Color(k.c.pop);
    k.view(tall ? { y: 0, z: 0.2, w: wide + 2.6, h: reach * 0.84 + 2.5, az: 0, el: 54 } : { y: 0.15, z: 0.3, w: reach + 3.1, h: wide * 0.78 + zig * 1.4 + 3, az: -5, el: 46 });
    k.stand(tall ? wide + 2.3 : reach + 2.2, tall ? reach + 2.1 : wide + zig * 2 + 2.3, { y: -0.12 });
    cols.forEach((col, c) => col.forEach((n, i) => {
      const a = (c - (C - 1) / 2) * across, b = (i - (col.length - 1) / 2) * side + (zig ? (c % 2 ? zig : -zig) : 0), g = k.group(tall ? [b, 0, a] : [a, 0, b]), colour = n.tint || tone[c % 3];
      const lamp = k.mat(colour, { glow: 1 }).clone(); lamp.emissiveIntensity = 0.4;
      k.box([1.18, 0.16, 0.92], k.mat('#1d2634', { metalness: 0.5, roughness: 0.34 }), [0, 0.02, 0], g, { r: 0.06 }); k.box([1.23, 0.045, 0.97], lamp, [0, 0.01, 0], g, { r: 0.02, cast: false });
      const icon = k.group([0, 0.55, 0], g); if (n.icon) ICONS[n.icon](k, icon, k.mat(colour, { clear: 0.7, roughness: 0.3 }));
      const halo = k.glow(colour, 2, [0, 0.4, 0], g, 0.0001);
      const t = k.tag(n.name, g, { cls: 'is-node' }); t.on = { getWorldPosition: (v) => (beside ? v.set(g.position.x + (c % 2 ? -1.72 : 1.72), 0.15, g.position.z) : v.set(g.position.x, 0, g.position.z + 0.74)) };
      nodes[n.id] = { g, icon, lamp, halo, lit: 0, colour, spec: n };
    }));
    const lines = {}, wire = k.mat('#8fb0c8', { see: 0.3, glow: 0.5 });
    links.forEach(([a, b]) => {
      const p = nodes[a].g.position, q = nodes[b].g.position, d = tall ? V(0, 0, across * 0.45) : V(across * 0.45, 0, 0), y = V(0, 0.06, 0), curve = new THREE.CubicBezierCurve3(p.clone().add(y), p.clone().add(d).add(y), q.clone().sub(d).add(y), q.clone().add(y));
      k.mesh(new THREE.TubeGeometry(curve, 40, 0.028, 8), wire, [0, 0, 0], k.root, { cast: false, receive: false }); lines[`${a}-${b}`] = curve;
    });
    const say = k.say(), api = { nodes, say, k }, more = extra?.(k, api); let busy = false, turn = 0, wait = 0.7;
    const lightUp = (id) => { const n = nodes[id]; n.lit = 1; k.burst(n.g.position.clone().setY(0.5), n.colour, 12, { power: 1.6, size: 0.2 }); more?.reach?.(id); };
    const carry = (from, to, bad, done) => {
      const curve = lines[`${from}-${to}`] || lines[`${to}-${from}`], back = !lines[`${from}-${to}`], g = k.group(), m = k.mat(bad ? '#ff6a5a' : '#fff1c4', { glow: 1.5 });
      k.box([0.2, 0.2, 0.2], m, [0, 0, 0], g, { r: 0.04, cast: false }); k.glow(bad ? '#ff6a5a' : '#ffd27d', 1.1, [0, 0, 0], g, 0.9);
      k.tween(pace, (v, u) => { g.position.copy(curve.getPoint(back ? 1 - v : v)); g.position.y = 0.32 + Math.sin(u * Math.PI) * 0.42; g.rotation.set(u * 5, u * 4, 0); }, () => { k.root.remove(g); done(); });
    };
    const send = () => {
      if (busy) return; busy = true; say(''); const trip = plan(k.values, turn); turn += 1; lightUp(trip.steps[0][0][0]); k.sfx('pebble');
      const step = (i) => {
        if (i >= trip.steps.length) { busy = false; wait = 1.5; if (trip.say) say(trip.say); after?.(k, api, trip); return; }
        let left = trip.steps[i].length; trip.steps[i].forEach(([a, b, bad]) => carry(a, b, bad, () => { lightUp(b); k.sfx(bad ? 'error' : 'drop'); left -= 1; if (!left) step(i + 1); }));
      };
      step(0);
    };
    return {
      act: (id) => { if (['send', 'move'].includes(id)) send(); else { more?.act?.(id); if (!busy) wait = 0.2; } }, press: send,
      frame: (dt, t) => {
        Object.values(nodes).forEach((n, i) => { n.lit = damp(n.lit, 0, 1.1, dt); n.lamp.emissive.set(n.colour).lerp(bright, n.lit); n.lamp.emissiveIntensity = 0.35 + n.lit * 0.9; n.halo.material.opacity = n.lit * 0.6 + 0.06; n.icon.position.y = 0.56 + Math.sin(t * 1.5 + i) * 0.03 + clamp(n.lit) * 0.1; n.icon.rotation.y = Math.sin(t * 0.7 + i * 1.3) * 0.32; if (n.icon.userData.wheel) n.icon.userData.wheel.rotation.z = t * (0.4 + n.lit * 3); });
        more?.frame?.(dt, t); if (k.auto && !busy && (wait -= dt) < 0) { more?.auto?.(turn); send(); }
      },
    };
  };
  make.needs = needs; return make;
};

export const uiCalls = flow({
  cols: [[{ id: 'menu', name: 'Menu widget', icon: 'menu' }, { id: 'set', name: 'Settings widget', icon: 'sliders' }], [{ id: 'bpi', name: 'BPI_UI interface', icon: 'plug' }], [{ id: 'game', name: 'Game logic', icon: 'gear' }, { id: 'gfx', name: 'Graphics settings', icon: 'star' }]],
  links: [['menu', 'bpi'], ['set', 'bpi'], ['bpi', 'game'], ['bpi', 'gfx']],
  plan: (v, n) => (n % 2 ? { steps: [[['set', 'bpi']], [['bpi', 'gfx']]], say: 'The widget only knows the interface' } : { steps: [[['menu', 'bpi']], [['bpi', 'game']]], say: 'The widget only knows the interface' }),
});

export const signIn = flow({
  cols: [[{ id: 'google', name: 'Google', icon: 'key', tint: '#8fc1ff' }, { id: 'apple', name: 'Apple', icon: 'key', tint: '#e6e9ee' }], [{ id: 'auth', name: 'Firebase Auth', icon: 'people', tint: '#ffb84d' }], [{ id: 'fs', name: 'Firestore', icon: 'db', tint: '#ff9a4a' }, { id: 'rt', name: 'Realtime DB', icon: 'db', tint: '#ffcf5a' }], [{ id: 'elo', name: 'ELO rating', icon: 'star' }, { id: 'fr', name: 'Friends', icon: 'people' }, { id: 'hist', name: 'Match history', icon: 'list' }]],
  links: [['google', 'auth'], ['apple', 'auth'], ['auth', 'fs'], ['auth', 'rt'], ...['fs', 'rt'].flatMap((a) => ['elo', 'fr', 'hist'].map((b) => [a, b]))],
  plan: (v) => ({ steps: [[[v.with ? 'apple' : 'google', 'auth']], [['auth', 'fs'], ['auth', 'rt']], [['fs', 'elo'], ['rt', 'fr'], ['fs', 'hist']]], say: 'Signed in: the profile is ready' }),
  extra: (k) => ({ auto: (n) => k.set('with', n % 2) }),
});

export const sharing = flow({
  cols: [[{ id: 'p', name: 'Puzzle', icon: 'grid', tint: '#ff8a4a' }], [{ id: 'net', name: 'Network Monitor', icon: 'wifi' }], [{ id: 'dl', name: 'DeepLink Manager', icon: 'link', tint: '#8fb4ff' }], [{ id: 'ns', name: 'Native Share', icon: 'phone' }], [{ id: 'you', name: 'A friend', icon: 'people', tint: '#8fb4ff' }]],
  links: [['p', 'net'], ['net', 'dl'], ['dl', 'ns'], ['ns', 'you']],
  plan: (v) => (v.net ? { steps: [[['p', 'net']], [['net', 'p', true]]], say: 'No connection: caught before it could fail' } : { steps: [[['p', 'net']], [['net', 'dl']], [['dl', 'ns']], [['ns', 'you']]], say: 'The link opens the same puzzle' }),
  extra: (k, { nodes }) => { const red = new THREE.Color('#ff6a5a'), ring = k.ring(0.5, 0.02, k.mat(k.c.pop, { glow: 1.2 }).clone(), [0, 0.12, 0], nodes.net.g, { rot: [HALF, 0, 0] }), own = ring.material.emissive.clone(); ring.material.transparent = true; return { auto: (n) => k.set('net', n % 3 === 2 ? 1 : 0), frame: (dt, t) => { const u = (t * 0.7) % 1; ring.scale.setScalar(0.4 + u * 1.5); ring.material.opacity = 1 - u; ring.material.emissive.copy(k.values.net ? red : own); } }; },
});

export const pipeline = flow({
  cols: [[{ id: 'rc', name: 'Remote Config', icon: 'cloud', tint: '#c9b3ff' }, { id: 'fs', name: 'Firestore', icon: 'db', tint: '#ff9a4a' }], [{ id: 'fm', name: 'Firebase Manager', icon: 'gear' }], [{ id: 'so', name: 'GameContentSO', icon: 'list' }], [{ id: 'cards', name: 'Cards in play', icon: 'cards', tint: '#ffd25a' }]],
  links: [['rc', 'fm'], ['fs', 'fm'], ['fm', 'so'], ['so', 'cards']],
  plan: () => ({ steps: [[['rc', 'fm'], ['fs', 'fm']], [['fm', 'so']], [['so', 'cards']]], say: 'New cards, and no app update' }),
  extra: (k, { nodes }) => { let spin = 0; return { reach: (id) => { if (id === 'cards') spin = 1; }, frame: (dt) => { spin = Math.max(0, spin - dt * 0.8); nodes.cards.icon.rotation.y += spin * spin * Math.PI * 4; } }; },
});

export const anyInput = flow({
  needs: true,
  cols: [[{ id: 'keys', name: 'Keyboard', icon: 'keys' }, { id: 'touch', name: 'Touch', icon: 'touch' }, { id: 'hand', name: 'Hand tracking', icon: 'hand' }], [{ id: 'in', name: 'Input interface', icon: 'plug' }], [{ id: 'move', name: 'Movement' }]],
  links: [['keys', 'in'], ['touch', 'in'], ['hand', 'in'], ['in', 'move']],
  plan: (v) => ({ steps: [[[['keys', 'touch', 'hand'][v.source || 0], 'in']], [['in', 'move']]], say: 'Any source, the same jump' }),
  extra: (k, { nodes }) => {
    const me = k.person('rogue', { skin: 'orange', size: 1.15, at: [0, 0.1, 0], to: nodes.move.g, ry: k.narrow ? 0 : -0.5 }); let up = 0; me.act('Running_A');
    return { auto: (n) => k.set('source', n % 3), reach: (id) => { if (id === 'move') { up = 1; me.act('Jump_Idle', { fade: 0.08 }); } }, frame: (dt) => { if (!up) return; up = Math.max(0, up - dt * 1.35); me.g.position.y = 0.1 + Math.sin((1 - up) * Math.PI) * 0.75; if (!up) me.act('Running_A'); } };
  },
});
