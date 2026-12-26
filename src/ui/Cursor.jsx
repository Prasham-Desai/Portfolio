import { useEffect, useRef } from 'react';
import { calm, finePointer, settings } from '../lib/settings';

/*
 * The pointer itself is a CSS cursor (styles/base.css), so it never lags behind the hand. This adds a
 * label where one helps, and a small spark where something was pressed. It draws nothing while idle.
 */
const Cursor = () => {
  const label = useRef(null), sparks = useRef(null);
  const { motion } = settings.useValue();

  useEffect(() => {
    if (calm()) return undefined;
    const tag = label.current, html = document.documentElement;
    let raf = 0, last = 0, text = '';
    const at = { x: 0, y: 0 }, lag = { x: 0, y: 0 };
    const step = (now) => {
      const dt = Math.min(0.05, (now - (last || now - 8)) / 1000), k = 1 - Math.exp(-dt * 16);
      last = now;
      lag.x += (at.x - lag.x) * k; lag.y += (at.y - lag.y) * k;
      tag.style.transform = `translate3d(${lag.x.toFixed(1)}px, ${lag.y.toFixed(1)}px, 0)`;
      raf = text || Math.hypot(at.x - lag.x, at.y - lag.y) > 0.5 ? requestAnimationFrame(step) : 0;
      if (!raf) last = 0;
    };
    const move = (e) => {
      if (e.pointerType === 'touch' || !finePointer()) return;
      at.x = e.clientX; at.y = e.clientY;
      const say = e.target.closest?.('[data-cursor]')?.dataset.cursor || '';
      if (say === text) return;
      if (!text) { lag.x = at.x; lag.y = at.y; }
      text = say;
      if (say) tag.firstChild.textContent = say;
      tag.classList.toggle('is-on', !!say);
      if (!raf) raf = requestAnimationFrame(step);
    };
    const down = (e) => {
      if (!e.target.closest?.('a[href], button, label')) return;
      const s = document.createElement('i');
      s.className = 'spark'; s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`;
      s.onanimationend = () => s.remove();
      sparks.current.appendChild(s);
    };
    const gone = () => { tag.classList.remove('is-on'); text = ''; };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    html.addEventListener('pointerleave', gone);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', down); html.removeEventListener('pointerleave', gone);
    };
  }, [motion]);

  return (
    <div className="cursor" aria-hidden="true">
      <div ref={label} className="cursor-label"><span /></div>
      <div ref={sparks} />
    </div>
  );
};

export default Cursor;
