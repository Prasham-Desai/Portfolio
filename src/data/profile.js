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

/** Work experience, word for word as in the résumé, newest first. */
export const roles = [
  {
    id: 'parsewave',
    company: 'Parsewave',
    role: 'Game Developer',
    period: 'Nov 2026 – Present',
    place: 'Remote',
    points: [
      'Created 120+ games in Unreal Engine 5 using AI tools, owning delivery from concept to final packaging.',
      'Scaled weekly production from a target of 20 games to nearly 40, aiming for AA/AAA-style polish in every build.',
      'Delivered complete, playable UE 5.8 loops in C++: controls, progression, win/fail states and results screens.',
      'Refined animation, cameras, lighting and sound, using Python tools and automated playthroughs to catch defects.',
    ],
  },
  {
    id: 'indianic-junior',
    company: 'IndiaNIC Infotech Ltd.',
    role: 'Junior Game Developer',
    period: 'Nov 2025 – Apr 2026',
    place: 'Ahmedabad, India',
    points: [
      'Deployed multiple production Unity games on Android and iOS, covering online systems, monetization and releases.',
      'Engineered online multiplayer with Photon: matchmaking, rooms, friends, leaderboards and real-time state sync.',
      'Optimized large-scale gameplay with Unity DOTS, keeping mobile performance responsive.',
    ],
  },
  {
    id: 'indianic-trainee',
    company: 'IndiaNIC Infotech Ltd.',
    role: 'Game Developer Trainee',
    period: 'May 2025 – Oct 2025',
    place: 'Ahmedabad, India',
    points: [
      'Developed gameplay and UI/UX for Android and iOS mobile games with Unity and C#.',
      'Implemented Firebase backend communication for player data, analytics and game services.',
    ],
  },
];

export const education = {
  school: 'LJ Institute of Engineering and Technology',
  degree: 'Bachelor of Engineering – Computer Science',
  period: 'Nov 2022 – Aug 2026',
  place: 'Ahmedabad',
};

/** The months of independent study between the two studios. Shown on the climb, not on the résumé. */
export const study = {
  id: 'unreal',
  company: 'Independent',
  role: 'Unreal Engine Specialization',
  period: 'May 2026 – Nov 2026',
  points: [
    'Architected diverse gameplay experiences in Unreal Engine 5, spanning 2D action platformers to 3D vehicle simulators.',
    'Engineered complex modular systems, from physics-driven Chaos Vehicles to dynamic AI behaviors using Behavior Trees and NavMesh.',
    'Designed production-ready UMG interfaces, seamless camera blending, and robust interactions with Blueprint visual scripting.',
  ],
};

/** The climb on the Experience screen, oldest first: one step for each gate on the mountain. */
export const path = [roles[2], roles[1], study, roles[0]];
