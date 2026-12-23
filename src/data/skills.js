import { projects } from './projects';

// Categories and items follow the résumé. `match` lists the words used in project data,
// so each capability can point at real case studies.
const s = (name, match) => ({ name, match: match || [] });

export const arsenal = [
  {
    id: 'unreal',
    label: 'Unreal Engine',
    pin: 'UE 5.6–5.8',
    items: [
      s('C++'), s('Blueprints', ['Blueprints']), s('UMG', ['UMG']), s('Enhanced Input', ['Enhanced Input']),
      s('Animation Blueprints'), s('C++ animation'), s('Behavior Trees', ['Behavior Tree']), s('Blackboards', ['Blackboard']),
      s('NavMesh', ['NavMesh']), s('Chaos Vehicles', ['Chaos']), s('Paper2D', ['Paper2D']), s('Lumen', ['Lumen']),
    ],
  },
  {
    id: 'game',
    label: 'Game Development',
    pin: 'Systems',
    items: [
      s('Gameplay systems'), s('Character movement', ['Movement']), s('Combat', ['Combat', 'combat', 'Combo Attack']),
      s('Camera', ['Camera']), s('UI/UX', ['UI/UX', 'UI ']), s('Level design', ['Level Design', 'Tileset', 'cavern levels', 'maze']),
      s('Materials and lighting', ['Lumen', 'Material']), s('Audio integration', ['Audio', 'SFX']), s('Game state management', ['state management', 'State']),
    ],
  },
  {
    id: 'pipeline',
    label: 'AI & Production',
    pin: 'Pipeline',
    items: [
      s('Claude Code'), s('Python tooling'), s('Unreal Editor scripting'), s('Blender'), s('FFmpeg'),
      s('Automated playtesting and QA'), s('Game packaging'),
    ],
  },
  {
    id: 'unity',
    label: 'Unity & Backend',
    pin: 'Mobile + online',
    items: [
      s('Unity 2D/3D', ['Unity']), s('C#', ['C#']), s('DOTS', ['DOTS']), s('Photon', ['Photon']),
      s('Firebase', ['Firebase']), s('REST APIs'), s('MERN Stack'),
    ],
  },
  {
    id: 'platforms',
    label: 'Platforms & Tools',
    pin: 'Ship',
    items: [
      s('Windows', ['Windows']), s('Android', ['Android']), s('iOS', ['iOS']), s('Google Play Store', ['Play Store']),
      s('Xcode'), s('Git'), s('GitHub'), s('GitLab'), s('Visual Studio'), s('VS Code'),
    ],
  },
];

const haystack = projects.map((p) => ({
  project: p,
  text: [
    p.platform, p.engine, p.outcome, p.goal, ...p.tags,
    ...p.techStack.flatMap((t) => t.items),
    ...p.systems.flatMap((x) => [x.name, x.description]),
    ...p.features,
  ].join(' | '),
}));

export const projectsUsing = (item) =>
  item.match.length
    ? haystack.filter(({ text }) => item.match.some((m) => text.includes(m))).map(({ project }) => project)
    : [];

/** What a project used the skill for: the system that mentions it, or else the tool on its stack. */
export const evidence = (item, p) => {
  const has = (text) => item.match.some((m) => text.includes(m));
  const system = p.systems.find((x) => has(`${x.name} ${x.description}`));
  if (system) return system.name;
  const stack = p.techStack.find((t) => t.items.some(has));
  return stack && stack.category !== 'Engine' ? stack.category : p.category;
};
