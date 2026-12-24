import { finePointer, reducedMotion } from './motion';

export const METAL = '.tile, .inspector, .hud, .node, .gloss, .boss, .build-view, .resume-project, .rack-stage .is-front, .level-frame';

/** Metal edges catch the light: they turn toward the pointer, and roll as the page scrolls. */
export function startShine() {
  if (reducedMotion()) return () => {};
  const mouse = finePointer();
  let frame = 0, x = window.innerWidth * 0.6, y = 0;
  const draw = () => {
    frame = 0;
    const h = window.innerHeight;
    const seen = [];
    document.querySelectorAll(METAL).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < h) seen.push([el, r]);
    });
    seen.forEach(([el, r]) => {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const turn = mouse ? Math.atan2(x - cx, cy - y) * 57.3 : -50 + (cy / h) * 150;
      el.style.setProperty('--turn', `${turn.toFixed(1)}deg`);
    });
  };
  const ask = () => { if (!frame) frame = requestAnimationFrame(draw); };
  const move = (e) => { x = e.clientX; y = e.clientY; ask(); };
  if (mouse) window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('scroll', ask, { passive: true });
  ask();
  return () => { cancelAnimationFrame(frame); window.removeEventListener('pointermove', move); window.removeEventListener('scroll', ask); };
}
