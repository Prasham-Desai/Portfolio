import { useEffect, useRef } from 'react';
import { addSilk } from '../lib/silk';
import { reducedMotion } from '../lib/motion';

/** Animated background for the section it sits in. Without WebGL the section's own CSS colour shows. */
const Silk = ({ mode = 'silk', colors, seed = 1, className = '' }) => {
  const el = useRef(null);
  const api = useRef(null);
  const key = colors.join();

  useEffect(() => {
    api.current = addSilk(el.current, { mode, colors: key.split(','), seed, still: reducedMotion() });
    return () => api.current?.remove();
    // Colour changes blend in below instead of restarting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, seed]);
  useEffect(() => { api.current?.recolor(key.split(',')); }, [key]);

  return <canvas ref={el} className={`silk ${className}`} aria-hidden="true" />;
};

export default Silk;
