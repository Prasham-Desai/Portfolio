import { arsenal } from './skills';
import { getProjectById } from './projects';

/*
 * How the skills in skills.js grow out of each other: [skill, grows from, what it does, where it was used].
 * "Where" pairs a project with one of its own systems. Skills without a project show a résumé line instead: its number in `did`, or the words.
 */
const GROWTH = {
  unreal: [
    ['Blueprints', null, 'Visual scripting: gameplay logic wired together as readable graphs.', [['red-hood', 'Combo Attack System'], ['jetpack-journey', 'Fuel System'], ['mars-marine', 'Endless Spawning System']]],
    ['C++', null, 'Gameplay code at engine level, for complete loops with win, fail and restart states.', 1],
    ['NavMesh', null, 'The walkable map that lets characters find their own way.', [['red-hood', 'Enemy AI'], ['mars-marine', 'NavMesh AI']]],
    ['Lumen', null, 'Global illumination that answers in real time as lights move.', [['shooter-game-ui', '3D Environment Backdrop'], ['badbot', 'Environment Rendering']]],
    ['UMG', 'Blueprints', 'Menus, settings and on-screen displays built from reusable widgets.', [['shooter-game-ui', 'UMG Main Menu'], ['horror-game-menu', 'Reusable Button Blueprint']]],
    ['Enhanced Input', 'Blueprints', 'Actions and mapping contexts, so one control scheme can hand over to another.', [['jetpack-journey', 'Possession & Camera Blending'], ['badbot', 'Floating Pawn Movement']]],
    ['Paper2D', 'Blueprints', 'Sprites, flipbooks and tile sets for 2D games.', [['red-hood', 'Tileset-Based Map Design']]],
    ['Animation Blueprints', 'Blueprints', 'State machines that decide which movement plays, and when.'],
    ['C++ animation', 'C++', 'Animation driven straight from gameplay code.'],
    ['Behavior Trees', 'NavMesh', 'Decisions for enemies: patrol, chase, attack.', [['red-hood', 'Enemy AI']]],
    ['Blackboards', 'Behavior Trees', 'The shared memory a behavior tree reads before it decides.', [['red-hood', 'Enemy AI']]],
    ['Chaos Vehicles', 'Enhanced Input', 'Wheels, suspension and torque, simulated.', [['chaos-vehicles', 'Chaos Vehicle Setup'], ['jetpack-journey', 'Chaos Vehicle System'], ['crystal-cavern', 'Vehicle Simulation']]],
  ],
  game: [
    ['Gameplay systems', null, 'The rules, and how they talk to each other.', [['jetpack-journey', 'Fuel System'], ['xo-quest', 'Power-Up Framework'], ['spin-shot-pro', 'Combo & Multiplier System']]],
    ['Level design', null, 'Spaces that teach, test and reward.', [['red-hood', 'Tileset-Based Map Design'], ['spin-shot-pro', 'Procedural Level Generation'], ['marble-run', 'Environmental Hazards']]],
    ['UI/UX', null, 'Clear menus, and feedback on every press.', [['shooter-game-ui', 'UMG Main Menu'], ['zyyngo', 'Advanced UI Carousels'], ['think-sudoku', 'Multi-step Onboarding (FTU)']]],
    ['Movement', 'Gameplay systems', 'Weight, reach and response: how it feels to move.', [['jetpack-journey', 'Character Movement'], ['badbot', 'Floating Pawn Movement'], ['marble-run', 'Physics Movement Control']]],
    ['Combat', 'Movement', 'Combos, aiming, hits and health.', [['red-hood', 'Combo Attack System'], ['badbot', 'Combat & Progression'], ['mars-marine', 'Cursor Aiming Controller']]],
    ['Camera', 'Movement', 'Follow cameras, and blends between points of view.', [['jetpack-journey', 'Possession & Camera Blending'], ['crystal-cavern', 'Dynamic Follow Cam']]],
    ['Materials', 'Level design', 'Surfaces that set the mood of a place.', [['horror-game-menu', 'Video Background Widget']]],
    ['Lighting', 'Level design', 'Light that shows the way and sets the tone.', [['badbot', 'Environment Rendering'], ['shooter-game-ui', '3D Environment Backdrop']]],
    ['Audio', 'Level design', 'Sound that answers what the player does.', 1],
  ],
  pipeline: [
    ['Claude Code', null, 'AI-assisted production, from first rules to final package.', 'Created 120+ games in Unreal Engine 5 with AI tools at Parsewave.'],
    ['Blender', null, 'Models and scenes made ready for the engine. This site’s world was rendered in it.'],
    ['Python', 'Claude Code', 'Reusable scripts that take the repetition out of making games.', 1],
    ['Unreal Editor scripting', 'Python', 'The editor itself, driven by code.'],
    ['FFmpeg', 'Blender', 'Video captured, cut and encoded from the command line.'],
    ['Automated playtesting and QA', 'Python', 'Playthroughs and checks that catch defects before a person has to.', 1],
  ],
  unity: [
    ['C#', null, 'The language behind every Unity project here.', [['chesstrix', 'Custom Chess Engine'], ['think-sudoku', 'Singleton Manager Architecture'], ['road-runner', 'Input Abstraction Layer']]],
    ['REST APIs', null, 'Games that talk to servers.'],
    ['Unity 2D/3D', 'C#', 'Production mobile games, from board games to endless runners.', [['xo-quest', 'Dynamic Grid System'], ['spin-shot-pro', 'Spin Physics System'], ['zyyngo', 'Distinct Game Modes']]],
    ['DOTS', 'Unity 2D/3D', 'Data laid out so that thousands of things can move at once.', [['ufo-io', 'DOTS & ECS Architecture'], ['ufo-io', 'Job System Multithreading']]],
    ['Photon', 'Unity 2D/3D', 'Real-time multiplayer: matchmaking, rooms and state sync.', [['chesstrix', 'Real-time Multiplayer']]],
    ['Firebase', 'REST APIs', 'Player data, sign-in, analytics and remote content.', [['chesstrix', 'Backend & Authentication'], ['zyyngo', 'Dynamic Content Pipeline'], ['xo-quest', 'Progression System']]],
    ['MERN Stack', 'REST APIs', 'MongoDB, Express, React and Node, for the web side of a game.'],
  ],
  platforms: [
    ['Git', null, 'Every change kept, and every mistake reversible.'],
    ['Visual Studio', null, 'Where the C++ is written and debugged.'],
    ['Windows', null, 'Packaged builds for PC.', [['jetpack-journey', 'Character Movement'], ['chaos-vehicles', 'Physics & Torque'], ['mars-marine', 'Endless Spawning System']]],
    ['Android', null, 'Mobile builds, tuned to stay responsive.', [['chesstrix', 'UI & Theming Engine'], ['xo-quest', 'Monetization Layer'], ['think-sudoku', 'Native Integrations']]],
    ['iOS', null, 'The same games on iPhone.', [['spin-shot-pro', 'Bullet Pattern Engine'], ['zyyngo', 'Advanced UI Carousels'], ['ufo-io', 'Addressables & Remote Content Delivery']]],
    ['GitHub', 'Git', 'Where the source of these projects lives.'],
    ['GitLab', 'Git', 'Hosting and reviews for team repositories.'],
    ['VS Code', 'Visual Studio', 'A light editor for scripts and web work.'],
    ['Google Play Store', 'Android', 'Store releases, start to finish.', 1],
    ['Xcode', 'iOS', 'Signing and shipping builds for iOS.'],
  ],
};

// In the order of the emblems above the tree, each with its colour.
const LIMBS = [
  { id: 'unreal', tint: '#8fd9c8' },
  { id: 'game', tint: '#e8d29c' },
  { id: 'pipeline', tint: '#c3b8f0' },
  { id: 'unity', tint: '#8fd0e2' },
  { id: 'platforms', tint: '#98c6f0' },
];

/** Every skill, linked to what it grows from. The first of each limb is its root. */
export const nodes = LIMBS.flatMap((limb) => {
  const group = arsenal.find((g) => g.id === limb.id), rows = GROWTH[limb.id];
  if (process.env.NODE_ENV !== 'production') {
    const drift = [...group.items.filter((i) => !rows.some((r) => r[0] === i)), ...rows.filter((r) => !group.items.includes(r[0])).map((r) => r[0])];
    if (drift.length) console.warn(`skillTree.js and skills.js disagree on ${limb.id}:`, drift);
  }
  const hub = { id: limb.id, limb: limb.id, name: group.label, hub: true, tint: limb.tint, kids: [], line: group.headline, did: group.did, depth: 0 };
  const mine = new Map([[null, hub]]);
  rows.forEach(([name, parentName, line, where]) => {
    const parent = mine.get(parentName);
    const n = { id: `${limb.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, limb: limb.id, name, line, tint: limb.tint, parent, kids: [], depth: parent.depth + 1 };
    if (Array.isArray(where)) n.used = where.map(([id, system]) => ({ project: getProjectById(id), system }));
    else if (where !== undefined) n.did = [typeof where === 'number' ? group.did[where] : where];
    parent.kids.push(n);
    mine.set(name, n);
  });
  // Written down branch by branch, so the arrow keys and screen readers follow the tree.
  const walk = (n) => [n, ...n.kids.flatMap(walk)];
  return walk(hub);
});

export const limbs = nodes.filter((n) => n.hub);
export const skillsOf = (limb) => nodes.filter((n) => n.limb === limb && !n.hub);
export const lineage = (n) => { const out = []; for (let x = n; x; x = x.parent) out.unshift(x); return out; };
