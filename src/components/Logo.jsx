/* P is built around a level block, D around a play button. lib/heroScene.js extrudes the same outline. */
export const P_PATH = 'M0 0H15a10.5 10.5 0 0 1 0 21H8V32H0ZM8 7V14H15V7Z';
export const D_PATH = 'M30 0H42a16 16 0 0 1 0 32H30ZM38 8.5V23.5L50.5 16Z';

const Logo = ({ className = '' }) => (
  <svg className={`mark ${className}`} viewBox="0 0 58 32" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="mark-shine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d6e6ff" /><stop offset=".5" stopColor="#8fa4ff" /><stop offset="1" stopColor="#ff8fbe" />
      </linearGradient>
    </defs>
    <path d={P_PATH} fill="currentColor" fillRule="evenodd" />
    <path d={D_PATH} fill="url(#mark-shine)" fillRule="evenodd" />
  </svg>
);

export default Logo;
