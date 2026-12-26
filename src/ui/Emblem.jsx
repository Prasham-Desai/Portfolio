/* PD: the bowl of the P sits in a matching cut in the D, and the opening of the D is a play button.
   scripts/icons.py draws the tab and bookmark icons from these outlines, scripts/world.py the stones in the lake. */
export const P_PATH = 'M2 12H19A12.25 12.25 0 0 1 19 36.5H10.5V46L2 52ZM10.5 19.7V28.8H19A4.55 4.55 0 0 0 19 19.7Z';
export const D_PATH = 'M29.7 12H42A20 20 0 0 1 42 52H29.7V36.5A16.25 16.25 0 0 0 29.7 12ZM42.5 21.8V42.2L56.2 32Z';

const Emblem = ({ className = '' }) => (
  <svg className={`emblem ${className}`} viewBox="2 12 60 40" fillRule="evenodd" aria-hidden="true" focusable="false">
    <path className="emblem-p" d={P_PATH} /><path className="emblem-d" d={D_PATH} />
  </svg>
);

/** Small loader: a moon going through its phases. */
export const Loader = ({ label = 'Loading' }) => <span className="loader" role="status"><i aria-hidden="true" /><span className="sr">{label}</span></span>;

export default Emblem;
