/** A phone that turns over and over, and lights the garden on its screen once it lies the right way. */
const Phone = () => (
  <svg className="turn-sign" viewBox="0 0 240 240" aria-hidden="true">
    <defs>
      <clipPath id="turn-glass"><rect x="32" y="81" width="176" height="78" rx="8" /></clipPath>
      <linearGradient id="turn-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c2430" /><stop offset="1" stopColor="#1d5058" /></linearGradient>
      <linearGradient id="turn-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6e9c4" /><stop offset=".45" stopColor="#9c8450" /><stop offset="1" stopColor="#e9d8a8" /></linearGradient>
      <radialGradient id="turn-glow"><stop offset="0" stopColor="#ffd592" /><stop offset=".3" stopColor="#ffb765" stopOpacity=".55" /><stop offset="1" stopColor="#ffb765" stopOpacity="0" /></radialGradient>
    </defs>
    <g className="turn-arc"><path d="M48 50A100 100 0 0 1 192 50" /><path d="M192 50l-2-13M192 50l-13 1" /></g>
    <g className="turn-scene" clipPath="url(#turn-glass)">
      <rect x="30" y="80" width="180" height="80" fill="url(#turn-sky)" />
      <circle cx="162" cy="101" r="11" fill="#eef1e6" />
      <path d="M30 128l26-20 18 13 24-25 30 27 22-15 32 21 28-13v44H30z" fill="#0b2029" />
      <path d="M30 141h180v20H30z" fill="#081820" />
      {[62, 104, 146].map((x, i) => (
        <g key={x} className="turn-lamp" style={{ '--i': i }}>
          <circle cx={x} cy="131" r="22" fill="url(#turn-glow)" />
          <path d={`M${x - 6} 126l6-5 6 5zM${x - 4} 127h8v8h-8zM${x - 2} 136h4v11h-4z`} fill="#2b4a50" />
          <path className="turn-wick" d={`M${x - 3} 128h6v6h-6z`} fill="#ffdca0" />
        </g>
      ))}
    </g>
    <g className="turn-body"><rect x="73" y="22" width="94" height="196" rx="16" fill="none" stroke="url(#turn-rim)" strokeWidth="4" /><path d="M110 31h20" stroke="#dcc596" strokeWidth="2.500" strokeLinecap="round" /></g>
  </svg>
);

/** Covers the window until the screen is held the right way: wide for the game, upright for the rest of the site on phones. */
const Turn = ({ wide = false, title, say, children }) => (
  <div className={`turn ${wide ? 'turn-wide' : 'turn-tall'}`} role="status">
    <Phone />
    <strong>{title}</strong>
    <p>{say}</p>
    {children}
  </div>
);

export default Turn;
