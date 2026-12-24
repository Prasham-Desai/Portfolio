import { site } from '../data/palette';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { reducedMotion } from '../lib/motion';
import { setRunner } from '../lib/transition';
import { getProjectById } from '../data/projects';
import { paletteOf } from '../data/gameThemes';

/*
 * The play button from the logo becomes a doorway: it grows until it fills the screen, names where
 * you are going in that game's colours, then opens from its own centre onto the new page.
 */
const SITE = { get deep() { return site.deep; }, get main() { return site.mid; }, get pop() { return site.accent; } };
const COVER = 780, OPEN = 900;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const clamp = (x) => Math.max(0, Math.min(1, x));

const describe = (path) => {
  const project = getProjectById(path.split('/project/')[1]);
  if (project) return { title: project.title, note: project.category, colors: paletteOf(project.id) };
  if (path.startsWith('/projects')) return { title: 'All games', colors: SITE };
  if (path.startsWith('/resume')) return { title: 'Résumé', colors: SITE };
  return { title: 'Prasham Desai', colors: SITE };
};

const triangle = (cx, cy, r) => {
  const pt = (a) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  return `M${pt(0)}L${pt((Math.PI * 2) / 3)}L${pt((Math.PI * 4) / 3)}Z`;
};

const PageTransition = () => {
  const [state, setState] = useState('idle');
  const [info, setInfo] = useState(describe('/'));
  const layers = useRef([]);
  const navigate = useNavigate();
  const nav = useRef(navigate);
  nav.current = navigate;
  const busy = useRef(false);

  useEffect(() => {
    const animate = (ms, draw) => new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const p = clamp((now - start) / ms);
        draw(p);
        if (p < 1 && layers.current[0]) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
      // Frames stop in a background tab; the page must still change.
      setTimeout(() => { draw(1); resolve(); }, ms + 1200);
    });
    const sweep = (open) => (p) => {
      const w = window.innerWidth, h = window.innerHeight;
      const full = Math.hypot(w, h) * 1.1;
      layers.current.forEach((el, i) => {
        if (!el) return;
        // Going in, the bright edge leads. Coming out, the front layer opens first and leaves a rim.
        const lag = (open ? 2 - i : i) * 0.07;
        const r = inOut(clamp((p - lag) / 0.86)) * full;
        const hole = triangle(w / 2, h / 2, r);
        el.setAttribute('d', open ? `M-60 -60H${w + 60}V${h + 60}H-60Z${hole}` : hole);
      });
    };

    const run = async (path) => {
      if (reducedMotion()) { nav.current(path); return; }
      if (busy.current) return;
      busy.current = true;
      setInfo(describe(path));
      setState('cover');
      await animate(COVER, sweep(false));
      nav.current(path);
      await wait(260);
      for (let i = 0; i < 25 && document.querySelector('.page-loading'); i += 1) await wait(60);
      setState('open');
      await animate(OPEN, sweep(true));
      setState('idle');
      busy.current = false;
    };
    setRunner(run);
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href^="#/"]');
      if (!a || a.target === '_blank') return;
      const path = a.getAttribute('href').slice(1);
      const here = window.location.hash.slice(1).split('#')[0] || '/';
      if (path.split('#')[0] === here) return;
      e.preventDefault();
      run(path);
    };
    // Capture, so React Router's own handler sees the click as already handled.
    document.addEventListener('click', onClick, true);
    return () => { setRunner(null); document.removeEventListener('click', onClick, true); };
  }, []);

  const { deep, main, pop } = info.colors;
  return (
    <div className={`portal is-${state}`} aria-hidden="true" style={{ '--pop': pop }}>
      <svg>
        <defs>
          <linearGradient id="portal-front" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={main} /><stop offset=".55" stopColor={deep} /></linearGradient>
        </defs>
        {[pop, main, 'url(#portal-front)'].map((fill, i) => (
          <path key={i} ref={(el) => { layers.current[i] = el; }} fill={fill} stroke={fill} strokeWidth="26" strokeLinejoin="miter" fillRule="evenodd" />
        ))}
      </svg>
      <div className="portal-text">
        <Logo />
        <strong>{info.title}</strong>
        {info.note && <span>{info.note}</span>}
      </div>
    </div>
  );
};

export default PageTransition;
