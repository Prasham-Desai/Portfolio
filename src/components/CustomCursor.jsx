import { useEffect, useRef } from 'react';
import { gsap, finePointer, reducedMotion } from '../lib/motion';

/* The system cursor stays. This adds a label that follows it over project media. */
const CustomCursor = () => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer() || reducedMotion()) return undefined;
    const x = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' });
    let label = '';
    const set = (next) => {
      if (next === label) return;
      label = next;
      if (next) el.firstChild.textContent = next;
      el.classList.toggle('is-on', Boolean(next));
    };
    const move = (e) => {
      x(e.clientX);
      y(e.clientY);
      set(e.target.closest?.('[data-cursor]')?.dataset.cursor || '');
    };
    const clear = () => set('');
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', clear, { passive: true });
    window.addEventListener('click', clear);
    document.documentElement.addEventListener('pointerleave', clear);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', clear);
      window.removeEventListener('click', clear);
      document.documentElement.removeEventListener('pointerleave', clear);
    };
  }, []);

  return (
    <div ref={ref} className="cursor" aria-hidden="true"><span /></div>
  );
};

export default CustomCursor;
