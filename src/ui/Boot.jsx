import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import GraphicsPanel, { GraphicsChip } from './GraphicsPanel';
import SoundChip from './SoundChip';
import { profile } from '../data/profile';
import { device } from '../lib/input';
import { gpu } from '../lib/gpu';
import { createMoon } from '../lib/moon';
import { calm } from '../lib/settings';
import { loadSounds, play, unlock } from '../lib/sound';
import { getWorld } from '../lib/world';
import { projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { ArrowIcon } from './Icons';

// Some tips differ by what is in the visitor's hand.
const TIPS = [
  () => 'Sound is part of this place. Headphones help.',
  (by) => ({ touch: 'Swipe left or right to move between tabs.', pad: 'Use the bumpers to move between tabs.' }[by] || 'Press Q and E to move between tabs, or use the bumpers on a gamepad.'),
  () => 'In the garden, wardens hear you run. Walk, or throw a pebble the other way.',
  (by) => ({ touch: 'Sound and motion settings are under Options.', pad: 'Press Menu at any time to open the options.' }[by] || 'Press O at any time to open the options.'),
  () => 'The stones in the lake are the PD mark. The opening in the D is a play button.',
  () => 'Touch the water.',
];
const RING = 48, LENGTH = 2 * Math.PI * RING;

/** The start screen. Light crosses the moon as the real files arrive; at full moon, the way in opens. */
const Boot = ({ place, onReveal, onDone }) => {
  const root = useRef(null), canvas = useRef(null), stage = useRef(null), count = useRef(null), ring = useRef(null), stone = useRef(null), enter = useRef(null), leave = useRef(() => {});
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const [full, setFull] = useState(false);
  const [panel, setPanel] = useState(false);
  const by = device.useValue();
  const done = useRef(onDone), reveal = useRef(onReveal), open = useRef(false);
  done.current = onDone;
  reveal.current = onReveal;
  open.current = panel;
  // The front door waits for a press, which also lets the sound start. Other addresses open by themselves.
  const waits = place === 'title' || !gpu().on;

  useEffect(() => {
    let over = false;
    const quick = calm(), world = getWorld(), moon = createMoon(canvas.current);
    world?.veil(true);
    const image = (src) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = src; });
    const work = [
      document.fonts ? Promise.all(['600 1em "Cormorant SC"', '500 1em "Alegreya Sans"', '700 1em "Alegreya Sans"'].map((f) => document.fonts.load(f))) : null,
      world?.show({ place }, true),
      loadSounds(),
      ...(place === 'title' ? projects.slice(0, 5).map((p) => image(getMedia(p.id).cover.src)) : []),
      place === 'title' ? world?.loadFilm() : null,
      gpu().on ? import('../lib/warm').then((m) => m.warm(stage.current, () => stage.current && !over)) : null,
    ].filter(Boolean);
    let ready = 0, shown = 0, frame = 0, last = 0, settled = false;
    const go = { v: 0 }, start = performance.now(), least = quick ? 0 : place === 'title' ? 2400 : 1100;
    work.forEach((w) => Promise.resolve(w).catch(() => {}).then(() => { ready += 1; }));

    leave.current = (touched) => {
      if (over || shown < 1) return;
      over = true;
      world?.veil(false);
      if (touched) { unlock(); setTimeout(() => play('start'), 40); }
      if (quick) { reveal.current(); done.current(); return; }
      gsap.timeline({ onComplete: () => done.current() })
        .to([...root.current.querySelectorAll('.boot-foot, .boot-ring')], { opacity: 0, duration: 0.35 }, 0)
        .to(go, { v: 1, duration: 1.3, ease: 'power2.in' }, 0)
        .call(() => reveal.current(), null, 0.6)
        .to(root.current, { opacity: 0, duration: 0.75, ease: 'power1.inOut' }, 0.65);
    };
    const paint = () => {
      if (count.current) count.current.textContent = Math.round(shown * 100);
      if (ring.current) ring.current.style.strokeDashoffset = LENGTH * (1 - shown);
      if (stone.current) stone.current.style.transform = `rotate(${shown * 360}deg)`;
    };
    const finish = () => { if (settled) return; settled = true; setFull(true); if (!waits) leave.current(false); };
    const tick = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      if (shown < 1) {
        const goal = Math.min(ready / work.length, least ? (now - start) / least : 1);
        shown += (goal - shown) * (1 - Math.exp(-dt * 7));
        if ((goal === 1 && shown > 0.994) || now - start > 16000) shown = 1;
        paint();
        if (shown === 1) finish();
      }
      const e = shown * shown * (3 - 2 * shown);
      moon?.draw(((now - start) / 1000), e, go.v);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const safety = setTimeout(() => { if (shown < 1) { shown = 1; paint(); finish(); } }, 17000);   // a background tab gets no frames
    const turn = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 4200);
    const key = (e) => {
      if (open.current || shown < 1) return;
      if (e.type === 'keydown' && (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || (document.activeElement?.matches('.chip') && ['Enter', ' '].includes(e.key)))) return;
      if (e.type === 'pointerdown' && e.target.closest?.('.chip')) return;
      e.preventDefault?.();
      leave.current(true);
    };
    ['keydown', 'pointerdown', 'pad-start'].forEach((n) => window.addEventListener(n, key));
    return () => {
      over = true;
      world?.veil(false);
      cancelAnimationFrame(frame); clearTimeout(safety); clearInterval(turn); moon?.stop();
      ['keydown', 'pointerdown', 'pad-start'].forEach((n) => window.removeEventListener(n, key));
    };
  }, [place, waits]);

  useEffect(() => { if (full && waits) { if (gpu().on) enter.current?.focus({ preventScroll: true }); else setPanel(true); } }, [full, waits]);
  const shut = useCallback(() => { setTimeout(() => setPanel(false), 0); enter.current?.focus({ preventScroll: true }); }, []);

  return (
    <div ref={root} className={`boot ${full ? 'is-full' : ''}`}>
      <p className="sr" role="status">{full ? 'Ready' : 'Loading'}</p>
      <canvas ref={canvas} className="boot-sky" aria-hidden="true" />
      <div ref={stage} className="boot-warm" aria-hidden="true" inert="" />
      <svg className="boot-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={RING} />
        <circle cx="50" cy="50" r="45.6" className="boot-ticks" pathLength="314.160" />
        <g transform="rotate(-90 50 50)"><circle ref={ring} cx="50" cy="50" r={RING} className="is-done" strokeDasharray={LENGTH} strokeDashoffset={LENGTH} /></g>
        <g ref={stone} style={{ transformOrigin: '50px 50px' }}><path className="boot-stone" d="M50 .4 51.600 2 50 3.600 48.400 2Z" /></g>
      </svg>
      <div className="boot-foot">
        <p className="boot-name glint">{profile.name}</p>
        {!full && <><p className="boot-count" aria-hidden="true"><span ref={count}>0</span>%</p><p key={tip} className="boot-tip">{TIPS[tip](by)}</p></>}
        {full && waits && (
          <>
            <p className="boot-go"><button ref={enter} type="button" className="btn btn-main" data-sfx="none">Enter <ArrowIcon /></button></p>
            <p className="boot-any">{by === 'touch' ? 'or tap anywhere' : by === 'pad' ? 'or press A' : 'or press any key'}</p>
            <div className="boot-chips">
              <SoundChip />
              {(!gpu().phone || !gpu().on) && <GraphicsChip onClick={() => { unlock(); setPanel(true); }} />}
            </div>
          </>
        )}
      </div>
      {panel && <GraphicsPanel onClose={shut} />}
    </div>
  );
};

export default Boot;
