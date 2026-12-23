import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { reducedMotion } from '../lib/motion';
import { setRunner } from '../lib/transition';

const COVER = 620;
const OPEN = 760;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Blocks climb the screen like stairs, the page swaps behind them, then they lift away. */
const PageTransition = () => {
  const [state, setState] = useState('idle');
  const navigate = useNavigate();
  const nav = useRef(navigate);
  nav.current = navigate;
  const busy = useRef(false);

  useEffect(() => {
    const run = async (path) => {
      if (reducedMotion()) { nav.current(path); return; }
      if (busy.current) return;
      busy.current = true;
      setState('cover');
      await wait(COVER);
      nav.current(path);
      await wait(120);
      for (let i = 0; i < 25 && document.querySelector('.page-loading'); i += 1) await wait(60);
      setState('open');
      await wait(OPEN);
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

  return (
    <div className={`wipe is-${state}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--i': i }} />)}
      <Logo />
    </div>
  );
};

export default PageTransition;
