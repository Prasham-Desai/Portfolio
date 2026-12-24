// Facts below come from the résumé dated December 2026. Edit here, and every page follows.
export const profile = {
  name: 'Prasham Desai',
  title: 'Game Developer',
  focus: 'Unreal Engine 5 · Gameplay Programming',
  location: 'Ahmedabad, India',
  email: 'prashamdesai9114@gmail.com',
  github: 'https://github.com/Prasham-Desai',
  linkedin: 'https://linkedin.com/in/prasham-desai-602094269',
  resume: `${process.env.PUBLIC_URL}/Prasham_Desai_Resume.pdf`,
  summary:
    'Game Developer building polished, end-to-end playable games in Unreal Engine 5 with AI-assisted production workflows, with 120+ games created at Parsewave. Prior professional experience shipping Unity mobile games on Android and iOS, with strengths in gameplay systems, multiplayer networking and performance optimization.',
};

export const roles = [
  {
    id: 'parsewave',
    company: 'Parsewave',
    role: 'Game Developer',
    period: 'Nov 2026 – Present',
    place: 'Remote',
    current: true,
    points: [
      'Created 120+ games in Unreal Engine 5 using AI tools, owning delivery from concept and game rules through gameplay, art, UI, audio, testing and final packaging.',
      'Scaled weekly production from an initial target of 20 games to nearly 40, while aiming for a highly polished, AA/AAA-style standard in every build.',
      'Delivered complete, playable loops in UE 5.8 with C++ gameplay: title and controls, level progression, win and fail states, restart and results screens.',
      'Refined characters, animation, cameras, lighting, level design and sound through quality reviews.',
      'Used a reusable pipeline of Python tools, automated playthroughs and checks to catch defects.',
    ],
  },
  {
    id: 'indianic',
    company: 'IndiaNIC Infotech Ltd.',
    role: 'Unity 3D Programmer',
    period: 'May 2025 – April 2026',
    place: 'Ahmedabad, India',
    points: [
      'Developed and deployed multiple production mobile games on Android and iOS with Unity and C#, covering gameplay, online systems, UI/UX, monetization and release pipelines.',
      'Engineered end-to-end online multiplayer with Photon: matchmaking, room lifecycle, player sessions, connection states, friends, leaderboards and real-time state synchronization.',
      'Implemented Firebase backend communication for player data, analytics and game services.',
      'Optimized large-scale gameplay with Unity DOTS, keeping mobile performance responsive.',
    ],
  },
];

export const education = {
  school: 'LJ Institute of Engineering and Technology',
  degree: 'Bachelor of Engineering – Computer Science',
  period: 'Nov 2022 – Aug 2026',
  place: 'Ahmedabad',
};

/** The professional path shown in the About section, oldest first. */
export const path = [
  {
    id: 'indianic', company: 'IndiaNIC Infotech Ltd.', period: 'May 2025 – Apr 2026', place: 'Ahmedabad, India',
    roles: [
      { title: 'Game Developer Trainee', period: 'May 2025 – Oct 2025', points: [
        'Built and polished gameplay systems in Unity for casual and multiplayer mobile titles.',
        'Implemented UI flows, balancing tweaks, and content iteration based on internal playtests.',
        'Supported bug fixing, optimization passes, and feature integration across active game builds.',
      ] },
      { title: 'Jr Game Developer', period: 'Nov 2025 – Apr 2026', points: [
        'Owned feature implementation from prototype to production, including gameplay loops and progression systems.',
        'Integrated backend-connected systems such as leaderboards, matchmaking, analytics, and live game data.',
        'Collaborated with design and QA to ship stable builds while improving performance on Android and iOS devices.',
      ] },
    ],
  },
  {
    id: 'unreal', company: 'Independent', period: 'May 2026 – Nov 2026',
    roles: [
      { title: 'Unreal Engine Specialization', points: [
        'Architected diverse gameplay experiences in Unreal Engine 5, spanning 2D action platformers to 3D vehicle simulators.',
        'Engineered complex modular systems, from physics-driven Chaos Vehicles to dynamic AI behaviors using Behavior Trees and NavMesh.',
        'Designed production-ready UMG interfaces, seamless camera blending, and robust interactions with Blueprint visual scripting.',
      ] },
    ],
  },
  { id: 'parsewave', company: roles[0].company, period: roles[0].period, place: roles[0].place, roles: [{ title: roles[0].role, points: roles[0].points.slice(0, 4) }] },
];
