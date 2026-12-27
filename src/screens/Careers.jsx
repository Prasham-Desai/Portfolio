import { useEffect, useRef, useState } from 'react';
import { path } from '../data/profile';
import { GATES } from '../data/world';
import { getWorld } from '../lib/world';
import { onSky, sky } from '../lib/sky';
import { play } from '../lib/sound';
import useEnter from '../ui/useEnter';

const steps = path.map((x) => ({ key: x.id, title: x.role, when: x.period, where: [x.company, x.place].filter(Boolean).join(', '), points: x.points }));
// How close the camera comes to each gate, and where on the screen it stands: right of the words.
const VIEWS = [[1.55, 0.72], [1.35, 0.82], [1.6, 0.7], [1.6, 0.72]];
const upright = () => sky.upright;

/**
 * The climb. Each lit gate on the mountain is a role. Choosing one walks the camera up to it, and the
 * words stay in the open sky beside the mountain, never on top of it. On upright screens the whole
 * climb is in view above the words, so the picture stays where it is and only the lit gate changes.
 */
const Careers = () => {
  const root = useRef(null), gates = useRef([]), tabs = useRef([]), climb = useRef(null), words = useRef(null);
  const [at, setAt] = useState(steps.length - 1);
  const [near, setNear] = useState(false);
  const s = steps[at];
  useEnter(root);

  // The whole climb first, then the gate that is chosen.
  useEffect(() => { const t = setTimeout(() => setNear(true), 1900); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!near) return undefined;
    const go = () => {
      const tall = upright(), [u, v] = GATES[tall ? 'tall' : 'wide'][at];
      getWorld()?.aim('careers', tall ? { v, above: words.current.offsetTop / sky.h - 0.035 } : { u, v, x: VIEWS[at][1] + (sky.w <= 1180 ? 0.04 : 0), y: 0.46, zoom: VIEWS[at][0] }, 2.3);
    };
    go();
    return onSky(go);
  }, [at, near]);

  // Pin the markers to the gates in the picture, wherever the camera has drifted to.
  useEffect(() => {
    // What the banners keep clear of: the bar above, and the roles (the words, on phones) below.
    let sky = 0, floor = 0, tall = 0;
    const measure = () => {
      sky = document.querySelector('.bar')?.getBoundingClientRect().bottom || 0;
      const under = (upright() ? words : climb).current;
      if (!under) return;
      floor = under.offsetTop;
      tall = parseFloat(getComputedStyle(document.documentElement).fontSize) * 7;
    };
    const sizes = new ResizeObserver(measure);
    measure();
    [root.current, words.current, climb.current].forEach((el) => sizes.observe(el));
    const put = (place) => {
      GATES[upright() ? 'tall' : 'wide'].forEach(([u, v], i) => {
        const el = gates.current[i];
        if (!el) return;
        const [x, y] = place(u, v, 0.55);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.classList.toggle('is-away', y > floor - 6);
        // A gate close to the bar gets a shorter thread, so its stone never hides behind the bar.
        const pin = Math.round(Math.min(tall, Math.max(tall * 0.42, y - sky + tall * 0.12)));
        if (el.pin !== pin) { el.pin = pin; el.style.setProperty('--pin', `${pin}px`); }
      });
    };
    const world = getWorld();
    if (world) { const stop = world.watch(put); return () => { stop(); sizes.disconnect(); }; }
    const still = () => put((u, v) => [u * sky.w, v * sky.h]);
    still();
    const stop = onSky(still);
    return () => { sizes.disconnect(); stop(); };
  }, []);

  const choose = (n) => { setNear(true); setAt(n); };
  const key = (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = Math.min(steps.length - 1, Math.max(0, at + d));
    choose(n);
    tabs.current[n]?.focus();
  };

  return (
    <section ref={root} className="screen careers" aria-labelledby="careers-h">
      <div className="gates" aria-hidden="true">
        {steps.map((x, i) => (
          <button key={x.key} ref={(el) => { gates.current[i] = el; }} type="button" tabIndex={-1} className={`gate-pin ${i === at ? 'is-on' : ''}`} onClick={() => choose(i)} data-sfx="gate"><i /><span>{x.title}</span></button>
        ))}
      </div>
      <header className="careers-head">
        <h1 id="careers-h" className="h1" data-in="title">Experience</h1>
        <p className="lead" data-in="up">From Unity trainee to building complete games in Unreal Engine 5.</p>
      </header>
      <article ref={words} id="role" role="tabpanel" aria-labelledby={`step-${at}`} className="role" data-in="up">
        <div key={s.key} className="swap">
          <p className="over">{s.when}</p>
          <h2>{s.title}</h2>
          <p className="role-where">{s.where}</p>
          <ul className="marks">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </article>
      <div ref={climb} className="climb" role="tablist" aria-label="Roles, oldest first" style={{ '--at': at / (steps.length - 1) }} data-in="up">
        {steps.map((x, i) => (
          <button
            key={x.key} ref={(el) => { tabs.current[i] = el; }} id={`step-${i}`} type="button" role="tab" data-first={i === at ? true : undefined} className={i < at ? 'is-past' : ''}
            aria-selected={i === at} aria-controls="role" tabIndex={i === at ? 0 : -1} onClick={() => { choose(i); play('gate'); }} onKeyDown={key} data-sfx="none"
          ><i /><b aria-hidden="true">{x.when.split(' – ')[0]}</b><span>{x.title}<small>{x.when}</small></span></button>
        ))}
      </div>
    </section>
  );
};

export default Careers;
