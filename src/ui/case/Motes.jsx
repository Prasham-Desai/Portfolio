import { useEffect, useRef } from 'react';
import { calm } from '../../lib/settings';
import { onSky, sky } from '../../lib/sky';

const COUNT = 34;

/** Sparks in the game's own colour, drifting between the backdrop and the page. They lean with the pointer and stretch as you scroll. */
const Motes = ({ colour }) => {
  const canvas = useRef(null);
  useEffect(() => {
    if (calm()) return undefined;
    const el = canvas.current, ctx = el.getContext('2d'), glow = document.createElement('canvas');
    glow.width = 32; glow.height = 32;
    const g = glow.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, '#fffdf2'); r.addColorStop(0.22, colour); r.addColorStop(1, `${colour}00`);
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    const motes = Array.from({ length: COUNT }, (_, i) => ({ x: Math.random(), y: Math.random(), d: 0.25 + (i / COUNT) * 0.75, k: Math.random() * 7 }));
    let raf = 0, last = 0, w = 0, h = 0, px = 0, tx = 0, y = window.scrollY, scroll = y, speed = 0;
    const size = () => { w = sky.w; h = sky.h; el.width = w; el.height = h; };
    const lean = (e) => { tx = e.clientX / w - 0.5; }, moved = () => { y = window.scrollY; };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      speed += ((y - scroll) - speed) * 0.18; scroll = y;
      px += (tx - px) * Math.min(1, dt * 3);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      motes.forEach((m) => {
        m.y = (m.y - dt * 0.03 * m.d - (speed / h) * 0.35 * m.d + 2) % 1;
        const s = 5 + m.d * 10, x = m.x * w + Math.sin(now / 2600 + m.k) * 26 * m.d - px * 60 * m.d, tall = s + Math.min(60, Math.abs(speed) * m.d * 1.1);
        ctx.globalAlpha = (0.16 + 0.4 * m.d) * (0.65 + 0.35 * Math.sin(now / 900 + m.k * 3));
        ctx.drawImage(glow, x - s / 2, m.y * h - tall / 2, s, tall);
      });
      raf = requestAnimationFrame(loop);
    };
    size();
    const stop = onSky(size);
    window.addEventListener('pointermove', lean, { passive: true }); window.addEventListener('scroll', moved, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); stop(); window.removeEventListener('pointermove', lean); window.removeEventListener('scroll', moved); };
  }, [colour]);
  return <canvas ref={canvas} className="motes" aria-hidden="true" />;
};

export default Motes;
