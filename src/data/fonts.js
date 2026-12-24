// Heading fonts to choose from. Files are in src/fonts; a browser downloads only the one in use.
// `weight` is the heading weight that suits each design.
export const fonts = [
  { id: 'fraunces', name: 'Fraunces', family: "'Fraunces Variable'", weight: 380 },
  { id: 'bodoni', name: 'Bodoni Moda', family: "'Bodoni Moda'", weight: 480 },
  { id: 'cormorant', name: 'Cormorant', family: "'Cormorant'", weight: 600 },
  { id: 'instrument', name: 'Instrument Serif', family: "'Instrument Serif'", weight: 400 },
  { id: 'playfair', name: 'Playfair', family: "'Playfair'", weight: 420 },
  { id: 'marcellus', name: 'Marcellus', family: "'Marcellus'", weight: 400 },
];

export const setFont = (id) => {
  const f = fonts.find((x) => x.id === id) || fonts[0];
  const root = document.documentElement.style;
  root.setProperty('--display', `${f.family}, Georgia, serif`);
  root.setProperty('--dw', f.weight);
  return f.id;
};

// Preview one with ?font=bodoni before the # in the address.
export const askedFont = new URLSearchParams(window.location.search).get('font');
if (askedFont) setFont(askedFont);
