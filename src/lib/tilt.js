import { finePointer, reducedMotion } from './motion';

/** Slabs turn toward the pointer and catch its light. Uses `rotate`, so it never fights a reveal or the hover lift. */
export function startTilt() {
  if (reducedMotion() || !finePointer()) return () => {};
  let el = null, frame = 0, x = 0, y = 0;
  const reset = () => { if (el) { el.style.rotate = ''; el = null; } };
  const draw = () => {
    frame = 0;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (x - r.left) / r.width - 0.5, py = (y - r.top) / r.height - 0.5;
    // Big slabs move less, so text on them stays easy to read.
    const max = Math.max(1.4, Math.min(7, 1700 / r.width));
    el.style.rotate = `${-py} ${px} 0 ${Math.min(1, Math.hypot(px, py) * 1.6) * max}deg`;
    el.style.setProperty('--mx', `${(px + 0.5) * 100}%`);
    el.style.setProperty('--my', `${(py + 0.5) * 100}%`);
  };
  const move = (e) => {
    const next = e.target.closest?.('.slab');
    if (next !== el) reset();
    if (!next) return;
    el = next; x = e.clientX; y = e.clientY;
    if (!frame) frame = requestAnimationFrame(draw);
  };
  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', reset);
  return () => { cancelAnimationFrame(frame); reset(); window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', reset); };
}
