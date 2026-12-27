import { useEffect, useRef } from 'react';

const DEAD = 0.16;

/** The left thumb. The stick waits in its corner, and comes to meet a thumb that lands anywhere else on its side. */
const Stick = ({ onSteer }) => {
  const zone = useRef(null), base = useRef(null), knob = useRef(null), held = useRef(null), steer = useRef(onSteer);
  steer.current = onSteer;
  const lay = (x, y, k) => {
    knob.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    base.current.style.setProperty('--push', k.toFixed(2));
    if (k > DEAD) base.current.style.setProperty('--way', `${Math.atan2(y, x)}rad`);
  };
  const move = (e) => {
    const h = held.current;
    if (!h || e.pointerId !== h.id) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / h.reach);
    lay((dx / l) * k * h.reach, (dy / l) * k * h.reach, k);
    // Light pushes creep, full ones walk.
    const go = k < DEAD ? 0 : 0.3 + (0.7 * (k - DEAD)) / (1 - DEAD);
    steer.current((dx / l) * go, (dy / l) * go);
  };
  const down = (e) => {
    if (held.current) return;
    e.preventDefault();
    zone.current.setPointerCapture?.(e.pointerId);
    base.current.style.translate = '';
    const z = zone.current.getBoundingClientRect(), b = base.current.getBoundingClientRect(), r = b.width / 2;
    let x = b.left + r, y = b.top + r;
    if (Math.hypot(e.clientX - x, e.clientY - y) > r * 1.15) {
      const nx = Math.min(z.right - r, Math.max(z.left + r, e.clientX)), ny = Math.min(z.bottom - r, Math.max(z.top + r, e.clientY));
      base.current.style.translate = `${nx - x}px ${ny - y}px`;
      x = nx; y = ny;
    }
    held.current = { id: e.pointerId, x, y, reach: r * 0.62 };
    base.current.classList.add('is-held');
    move(e);
  };
  const up = (e) => {
    if (e.pointerId !== held.current?.id) return;
    held.current = null;
    base.current.classList.remove('is-held');
    base.current.style.translate = '';
    lay(0, 0, 0);
    steer.current(0, 0);
  };
  useEffect(() => () => steer.current(0, 0), []);
  return (
    <div ref={zone} className="stick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} role="application" aria-label="Joystick: push to walk">
      <div ref={base} className="stick-base"><u /><i ref={knob} /></div>
    </div>
  );
};

export default Stick;
