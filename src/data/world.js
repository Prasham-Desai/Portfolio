// The tabs, in order, and which place (lib/world.js) each address shows.
export const TABS = [
  { path: '/games', label: 'Games', icon: 'games', hint: '16 games and studies in Unreal Engine 5 and Unity' },
  { path: '/play', label: 'Play', icon: 'play', hint: 'A stealth game in your browser: light every lantern' },
  { path: '/about', label: 'About', icon: 'about', hint: 'Who is behind the work' },
  { path: '/careers', label: 'Experience', icon: 'careers', hint: 'From Unity trainee to complete games in Unreal Engine 5' },
  { path: '/systems', label: 'Skills', icon: 'systems', hint: 'The skill tree: engines, code, pipeline and platforms' },
  { path: '/contact', label: 'Contact', icon: 'contact', hint: 'Studio roles, freelance projects and collaborations' },
];
/** The résumé has its own button beside LinkedIn and GitHub instead of a tab. */
export const RESUME = { path: '/resume', label: 'Résumé', hint: 'Read it here or download the PDF' };

export const placeOf = (path) => ({ '/': 'title', '/about': 'about', '/careers': 'careers', '/systems': 'systems', '/contact': 'contact' }[path] || 'wall');

// Where the four gates stand in the mountain picture (printed as MARKS by scripts/world.py).
export const GATES = {
  wide: [[0.63, 0.8551], [0.8723, 0.636], [0.6364, 0.4594], [0.7297, 0.3082]],
  tall: [[0.3041, 0.5878], [0.6608, 0.4067], [0.3894, 0.2763], [0.5789, 0.1664]],
};
