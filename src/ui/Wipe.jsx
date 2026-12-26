import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { calm } from '../lib/settings';
import { play } from '../lib/sound';
import { createCurtain } from '../lib/curtain';
import { setRunner } from '../lib/transition';
import { getProjectById } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { paletteOf } from '../data/gameThemes';
import garden from '../art/garden.webp';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** What the loading card says for each destination that has one. */
const cardOf = (path) => {
  const p = getProjectById(path.split('/project/')[1]);
  if (p) return { over: `${p.engine}, ${p.year}`, title: p.title, note: p.tagline, image: getMedia(p.id).cover.src, plate: true, colors: paletteOf(p.id), least: 1250 };
  if (path === '/play') return { over: 'A game in your browser', title: 'The Lantern Garden', note: 'Light every lantern, then slip out through the moon gate. Stay out of the wardens’ sight.', image: garden, at: '37% 50%', colors: { main: '#3f8f8b', deep: '#0c2f38', pop: '#a7e3d5' }, least: 2300 };
  return null;
};

/**
 * Changing screen. Tabs trade places quickly while a ripple carries the world from one place to the next.
 * Opening a game floods the window with ink from where you pressed, shows a loading card, then drains.
 */
const Wipe = () => {
  const canvas = useRef(null);
  const [card, setCard] = useState(null);
  const [on, setOn] = useState(false);
  const navigate = useNavigate();
  const nav = useRef(navigate);
  nav.current = navigate;

  useEffect(() => {
    let busy = false, curtain, from = [0.5, 0.5];
    const html = document.documentElement;
    const warm = () => { if (curtain === undefined) curtain = createCurtain(canvas.current); };
    const early = setInterval(() => { warm(); if (!curtain || curtain.warm()) clearInterval(early); }, 400);

    const run = async (path) => {
      const here = window.location.hash.slice(1) || '/';
      if (path === here) return;
      if (calm()) { nav.current(path); return; }
      if (busy) return;
      busy = true;
      const next = cardOf(path);
      if (!next) {
        html.classList.add('is-leaving');
        play('travel');
        await wait(190);
        nav.current(path);
        html.classList.remove('is-leaving');
        busy = false;
        return;
      }
      warm();
      const dark = rgb(next.colors.deep).map((v) => v * 0.42), tint = rgb(next.colors.main);
      play('dive');
      setCard(null);
      setOn(true);
      const picture = new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = next.image; setTimeout(r, 4000); });
      const closed = curtain ? curtain.run({ ms: 820, open: false, from, dark, tint }) : wait(200);
      // The card surfaces through the last of the ink, so there is never an empty screen.
      await Promise.all([picture, wait(560)]);
      setCard({ ...next, ms: next.least + 350 });
      const least = wait(next.least);
      await closed;
      nav.current(path);
      await wait(80);
      for (let i = 0; i < 260 && document.querySelector('.screen-loading, .garden-load'); i += 1) await wait(50);
      await least;
      setCard((c) => c && { ...c, leaving: true });
      play('arrive');
      if (curtain) await curtain.run({ ms: 900, open: true, from: [0.5, 0.5], dark, tint });
      setOn(false);
      setCard(null);
      window.dispatchEvent(new Event('curtain-up'));
      busy = false;
    };
    setRunner(run);

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href^="#/"]');
      if (!a || a.target === '_blank') return;
      e.preventDefault();
      const r = a.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
      from = [x / window.innerWidth, y / window.innerHeight].map((v) => Math.min(1, Math.max(0, v)));
      run(a.getAttribute('href').slice(1));
    };
    // Capture, so React Router's own handler sees the click as already handled.
    document.addEventListener('click', onClick, true);
    return () => { clearInterval(early); setRunner(null); document.removeEventListener('click', onClick, true); };
  }, []);

  return (
    <div className={`wipe ${on ? 'is-on' : ''}`} aria-hidden="true" style={card ? { '--pop': card.colors.pop, '--main': card.colors.main, '--deep': card.colors.deep } : undefined}>
      <canvas ref={canvas} />
      {card && (
        <div className={`wipe-card ${card.plate ? 'has-plate' : ''} ${card.leaving ? 'is-leaving' : ''}`} style={{ '--ms': `${card.ms}ms` }}>
          <img src={card.image} alt="" style={{ objectPosition: card.at }} />
          {card.plate && <img src={card.image} alt="" className="wipe-plate" />}
          <p>{card.over}</p>
          <strong className="glint">{card.title}</strong>
          <span>{card.note}</span>
          <i className="wipe-line" />
        </div>
      )}
    </div>
  );
};

export default Wipe;
