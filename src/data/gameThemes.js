// Each game's main colours, taken from its cover and captures with black, white and grey left out.
// deep: darkest ground, main: signature colour, second: its partner, pop: bright accent for text and marks.
const t = (deep, main, second, pop) => ({ deep, main, second, pop });

const palettes = {
  'red-hood': t('#0c2557', '#c10f19', '#1850a6', '#ffc04d'),
  'jetpack-journey': t('#260c6e', '#8525e5', '#176aca', '#f0a6ff'),
  'shooter-game-ui': t('#490507', '#d90f0e', '#950a0f', '#ff9a85'),
  badbot: t('#063b64', '#0a72a4', '#c53229', '#8cecff'),
  'chaos-vehicles': t('#141479', '#352edb', '#8a1fe8', '#b5c4ff'),
  'crystal-cavern': t('#081c7a', '#0e65e3', '#5b2cdd', '#8fdcff'),
  'horror-game-menu': t('#0b3e4c', '#227587', '#955f21', '#f2cc92'),
  'marble-run': t('#3a076a', '#c91892', '#1d61e9', '#7ff0ff'),
  'mars-marine': t('#642006', '#be440c', '#9b3d0a', '#ffd08f'),
  chesstrix: t('#2f2372', '#5e4cbd', '#a1592d', '#f8d9a8'),
  'xo-quest': t('#0b3d77', '#0d6dc6', '#cf2826', '#9fd6ff'),
  'think-sudoku': t('#232965', '#cb330d', '#ac290b', '#ffcfb5'),
  'spin-shot-pro': t('#073f69', '#0b72a5', '#aa550b', '#ffcf6b'),
  zyyngo: t('#2e0665', '#780fdf', '#8826e4', '#ffb989'),
  'ufo-io': t('#211194', '#0b70af', '#5d25e5', '#94ecff'),
  'road-runner': t('#0f389f', '#bb450c', '#916109', '#ffe04a'),
};

export const paletteOf = (id) => palettes[id];

export const themeOf = (id) => {
  const p = palettes[id];
  return {
    '--deep': p.deep, '--main': p.main, '--second': p.second, '--pop': p.pop,
    '--game': p.main, '--game-deep': p.deep, '--game-ink': p.pop,
  };
};
