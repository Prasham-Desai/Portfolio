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

export const pipeline = [
  { step: 'Concept', detail: 'Game idea and rules' },
  { step: 'Gameplay', detail: 'C++ systems and loops' },
  { step: 'Art', detail: 'Characters, lighting, levels' },
  { step: 'UI & audio', detail: 'Screens, feedback, sound' },
  { step: 'Testing', detail: 'Automated playthroughs' },
  { step: 'Package', detail: 'Final playable build' },
];

export const history = [
  { year: '2022', title: 'CS degree begins', body: 'Enrolled at LJ Institute and started pairing computer science fundamentals with game experiments.' },
  { year: '2023', title: 'First game', body: 'Built a simple 2D platformer in Unity over a weekend and got hooked.' },
  { year: '2024', title: 'Shipping consistently', body: 'Puzzle, arcade and multiplayer titles with Firebase, AdMob, Photon and custom backends.' },
  { year: '2025', title: 'Studio work, DOTS', body: 'Joined IndiaNIC. Built UFO.io with Addressables and DOTS/ECS, and started on engine-level optimization.' },
  { year: '2026', title: 'Unreal Engine 5', body: 'Independent UE5 projects, then Game Developer at Parsewave from November.' },
];
