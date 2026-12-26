// Categories, items and `did` follow the résumé. `versions` and `full` are only written out on the résumé page.

export const arsenal = [
  {
    id: 'unreal',
    headline: 'Complete games, from title screen to results',
    did: [
      'Created 120+ games in Unreal Engine 5 with AI tools at Parsewave.',
      'Delivered complete, playable UE 5.8 loops in C++: controls, progression, win/fail states and results screens.',
      'Built patrol, chase and attack AI with Behavior Trees, Blackboards and NavMesh.',
    ],
    label: 'Unreal Engine',
    versions: 'UE 5.6–5.8',
    items: [
      'C++', 'Blueprints', 'UMG', 'Enhanced Input',
      'Animation Blueprints', 'C++ animation', 'Behavior Trees', 'Blackboards',
      'NavMesh', 'Chaos Vehicles', 'Paper2D', 'Lumen',
    ],
  },
  {
    id: 'game',
    headline: 'Rules, feel and feedback working as one',
    did: [
      'Owned delivery of 120+ games, from concept to final packaging.',
      'Refined animation, cameras, lighting and sound, aiming for AA/AAA-style polish in every build.',
      'Built 3D traversal, vehicle possession and camera blending.',
    ],
    label: 'Game Development',
    items: [
      'Gameplay systems', 'Movement', 'Combat',
      'Camera', 'UI/UX', 'Level design',
      'Materials', 'Lighting', 'Audio',
    ],
  },
  {
    id: 'pipeline',
    headline: 'A production line that ships and checks itself',
    did: [
      'Scaled weekly production from a target of 20 games to nearly 40.',
      'Used Python tools and automated playthroughs to catch defects.',
      'Owned delivery from concept to final packaging.',
    ],
    label: 'AI & Production',
    full: 'AI & Production Pipeline',
    items: [
      'Claude Code', 'Python', 'Unreal Editor scripting', 'Blender', 'FFmpeg',
      'Automated playtesting and QA',
    ],
  },
  {
    id: 'unity',
    headline: 'Online mobile games at studio scale',
    did: [
      'Engineered online multiplayer with Photon: matchmaking, rooms, friends, leaderboards and real-time state sync.',
      'Implemented Firebase backend communication for player data, analytics and game services.',
      'Optimized large-scale gameplay with Unity DOTS, keeping mobile performance responsive.',
    ],
    label: 'Unity & Backend',
    items: [
      'Unity 2D/3D', 'C#', 'DOTS', 'Photon',
      'Firebase', 'REST APIs', 'MERN Stack',
    ],
  },
  {
    id: 'platforms',
    headline: 'Shipped where people play',
    did: [
      'Deployed multiple production Unity games on Android and iOS.',
      'Covered online systems, monetization and releases.',
      'Packaged complete, playable builds in Unreal Engine 5.',
    ],
    label: 'Platforms & Tools',
    items: [
      'Windows', 'Android', 'iOS', 'Google Play Store',
      'Xcode', 'Git', 'GitHub', 'GitLab', 'Visual Studio', 'VS Code',
    ],
  },
];
