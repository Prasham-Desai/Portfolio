// Light sampled from each game's own art. `glow` tints the room around it, `ink` is for small text on dark.
const t = (glow, deep, ink) => ({ '--game': glow, '--game-deep': deep, '--game-ink': ink });

const themes = {
  'red-hood': t('#c33b3f', '#1b2747', '#ff9a94'),
  'jetpack-journey': t('#8f4be0', '#2a2766', '#d9b3ff'),
  'shooter-game-ui': t('#d0282c', '#3a0f1a', '#ff9d97'),
  badbot: t('#2aa3d6', '#123a55', '#9be2ff'),
  'chaos-vehicles': t('#6d6bd8', '#25265c', '#c3c3ff'),
  'crystal-cavern': t('#2f7fe6', '#14286a', '#9fd0ff'),
  'horror-game-menu': t('#7c929c', '#1d2a33', '#cfdde3'),
  'marble-run': t('#d0459f', '#2b2470', '#ffaedb'),
  'mars-marine': t('#c4713c', '#43232a', '#ffc9a3'),
  chesstrix: t('#a9b0c9', '#22253a', '#ffffff'),
  'xo-quest': t('#4c93ee', '#33243f', '#a9cfff'),
  'think-sudoku': t('#e4573a', '#222b45', '#ffb09f'),
  'spin-shot-pro': t('#1f86b8', '#0f3350', '#ffd98a'),
  zyyngo: t('#7a3fd1', '#231052', '#d8bcff'),
  'ufo-io': t('#d18a78', '#3a3563', '#ffd2c4'),
  'road-runner': t('#d8a12c', '#4a3033', '#ffe48f'),
};

export const themeOf = (id) => themes[id];
