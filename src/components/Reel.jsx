import { useRef, useState } from 'react';
import { ArrowIcon } from './SocialIcons';

const PHONES = 4;

/** Captures: one large picture (or a row of phones) beside its index. Nothing is cropped or tilted. */
const Reel = ({ shots, title, onOpen }) => {
  const [at, setAt] = useState(0);
  const drag = useRef(null);
  const swiped = useRef(false);
  const tall = !!shots[0].portrait;
  const move = (d) => setAt((i) => (i + d + shots.length) % shots.length);
  const from = tall ? Math.max(0, Math.min(at, shots.length - PHONES)) : at;
  const shown = shots.slice(from, from + (tall ? PHONES : 1));

  return (
    <div
      className={`shots slab ${tall ? 'is-tall' : ''}`}
      role="group"
      aria-label={`${title} captures`}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}
    >
      <div
        className="shots-stage"
        onPointerDown={(e) => { drag.current = e.clientX; swiped.current = false; }}
        onPointerUp={(e) => {
          const dx = drag.current === null ? 0 : e.clientX - drag.current;
          drag.current = null;
          if (Math.abs(dx) > 45) { swiped.current = true; move(dx < 0 ? 1 : -1); }
        }}
      >
        {shown.map((s, n) => {
          const i = from + n;
          return (
            <button key={s.src} type="button" className={i === at ? 'is-front' : ''} aria-label={`Enlarge capture ${i + 1}`} data-cursor="Enlarge" onClick={() => { if (!swiped.current) onOpen(i); }}>
              <img src={s.src} width={s.width} height={s.height} alt={`${title} capture ${i + 1}`} draggable="false" />
            </button>
          );
        })}
      </div>
      <div className="shots-side">
        <p className="shots-count" aria-live="polite"><b>{at + 1}</b> / {shots.length}</p>
        <ul className="shots-index">
          {shots.map((s, i) => (
            <li key={s.src}>
              <button type="button" aria-pressed={i === at} aria-label={`Show capture ${i + 1}`} onClick={() => setAt(i)}><img src={s.thumb} alt="" loading="lazy" /></button>
            </li>
          ))}
        </ul>
        <div className="shots-move">
          <button type="button" className="is-back" onClick={() => move(-1)} aria-label="Previous capture"><ArrowIcon /></button>
          <button type="button" onClick={() => move(1)} aria-label="Next capture"><ArrowIcon /></button>
        </div>
      </div>
    </div>
  );
};

export default Reel;
