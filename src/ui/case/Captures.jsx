import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { calm } from '../../lib/settings';
import Art from '../Art';
import { ArrowIcon } from '../Icons';

/**
 * The captures stand in a half circle, like games on a console shelf. Drag them, or pick one from the row below.
 * Pictures are never cropped.
 */
const Captures = ({ shots, title, onOpen }) => {
  const n = shots.length, tall = !!shots[0].portrait;
  const [at, setAt] = useState(0);
  const ring = useRef(null), pos = useRef({ v: 0 }), hold = useRef(null), dragged = useRef(false);

  const lay = useCallback(() => {
    const { v } = pos.current, step = tall ? 104 : 64, edge = Math.min(tall ? 3 : 2, n / 2);
    [...ring.current.children].forEach((el, i) => {
      let d = (((i - v) % n) + n) % n;
      if (d > n / 2) d -= n;
      const a = Math.abs(d), s = Math.sign(d), near = Math.min(1, a), far = Math.max(0, a - 1);
      const hide = a > edge + 0.02;
      el.style.visibility = hide ? 'hidden' : 'visible';
      if (hide) return;
      el.style.zIndex = String(50 - Math.round(a * 10));
      el.style.opacity = String(Math.min(1, Math.max(0, (edge - a) * 3 + (n <= 2 ? 1 : 0))));
      el.style.setProperty('--veil', String(Math.min(0.72, a * 0.5)));
      el.style.transform = `translateX(${s * (near * step + far * (tall ? 76 : 26))}%) translateZ(${-near * 210 - far * 130}px) rotateY(${-s * near * (tall ? 28 : 36)}deg)`;
    });
  }, [n, tall]);

  const go = useCallback((target) => {
    gsap.to(pos.current, { v: target, duration: calm() ? 0 : 0.75, ease: 'power3.out', overwrite: true, onUpdate: lay, onComplete: lay });
    setAt(((Math.round(target) % n) + n) % n);
  }, [lay, n]);
  const near = (i) => { let d = (i - pos.current.v) % n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return pos.current.v + d; };
  const move = (d) => go(Math.round(pos.current.v) + d);
  useEffect(() => { lay(); const p = pos.current; return () => gsap.killTweensOf(p); }, [lay]);

  const down = (e) => { if (e.button) return; gsap.killTweensOf(pos.current); hold.current = { x: e.clientX, v: pos.current.v, t: e.timeStamp, id: e.pointerId }; dragged.current = false; };
  const drag = (e) => {
    const h = hold.current;
    if (!h) return;
    const dx = e.clientX - h.x;
    if (!dragged.current && Math.abs(dx) < 7) return;
    if (!dragged.current) { dragged.current = true; ring.current.setPointerCapture(h.id); }
    pos.current.v = h.v - (dx / ring.current.clientWidth) * (tall ? 4 : 1.7);
    lay();
  };
  const up = (e) => {
    const h = hold.current;
    hold.current = null;
    if (!h || !dragged.current) return;
    const flick = (h.x - e.clientX) / Math.max(60, e.timeStamp - h.t);
    go(Math.round(pos.current.v + Math.max(-0.45, Math.min(0.45, flick * 0.5))));
  };

  return (
    <div className={`shots ${tall ? 'is-tall' : ''}`} role="group" aria-label={`${title} captures`} data-sfx="toggle">
      <div ref={ring} className="shots-ring" data-noswipe data-grab onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
        {shots.map((s, i) => (
          <button
            key={s.src} type="button" className={i === at ? 'is-front' : ''} tabIndex={i === at ? 0 : -1} aria-hidden={i !== at}
            aria-label={`Enlarge capture ${i + 1}`} data-cursor={i === at ? 'Enlarge' : undefined}
            onClick={() => { if (dragged.current) { dragged.current = false; return; } if (i === at) onOpen(i); else go(near(i)); }}
          >
            <Art src={s.src} width={s.width} height={s.height} alt={i === at ? `${title} capture ${i + 1}` : ''} />
          </button>
        ))}
      </div>
      <div className="shots-bar">
        <button type="button" className="round is-back" onClick={() => move(-1)} aria-label="Previous capture"><ArrowIcon /></button>
        <ul className="thumbs">
          {shots.map((s, i) => <li key={s.src}><button type="button" aria-pressed={i === at} aria-label={`Show capture ${i + 1}`} onClick={() => go(near(i))}><img src={s.thumb} alt="" loading="lazy" /></button></li>)}
        </ul>
        <button type="button" className="round" onClick={() => move(1)} aria-label="Next capture"><ArrowIcon /></button>
        <p aria-live="polite"><b>{at + 1}</b> / {n}</p>
      </div>
    </div>
  );
};

export default Captures;
