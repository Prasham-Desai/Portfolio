import { finePointer, reducedMotion } from './motion';

/** Surfaces lean toward the pointer and carry a highlight under it. Uses `rotate`, so it never fights a reveal. */
export function startTilt() {
  if (reducedMotion() || !finePointer()) return () => {};
  let el = null;
  const reset = () => { if (el) { el.style.rotate = ''; el = null; } };
  const move = (e) => {
    const next = e.target.closest?.('[data-tilt], .tile, .card-media, .stage-frame, .case-art, .next .gloss');
    if (next !== el) reset();
    if (!next) return;
    el = next;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const max = r.width > 700 ? 3 : 7;
    el.style.rotate = `${-y} ${x} 0 ${Math.min(1, Math.hypot(x, y) * 1.6) * max}deg`;
    el.style.setProperty('--mx', `${(x + 0.5) * 100}%`);
    el.style.setProperty('--my', `${(y + 0.5) * 100}%`);
  };
  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', reset);
  return () => { reset(); window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', reset); };
}
