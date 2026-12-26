import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { profile } from '../data/profile';
import { TABS } from '../data/world';
import { getWorld } from '../lib/world';
import useEnter from '../ui/useEnter';

let arrived = false; // the opening shot plays once per visit

/** The hero: the lake, the name, and one short menu. */
const Title = () => {
  const root = useRef(null), menu = useRef(null);
  const [open, setOpen] = useState(arrived);
  const [at, setAt] = useState(0);
  useEnter(root, { delay: 0.05, when: open });

  useEffect(() => {
    if (arrived) return undefined;
    const world = getWorld();
    let live = true;
    // The words arrive while the camera is still coming to rest.
    Promise.race([world ? world.roll() : null, new Promise((r) => setTimeout(r, 4300))]).then(() => { arrived = true; if (live) setOpen(true); });
    const skip = () => world?.skip();
    // The press that opened the site must not also skip the film it starts.
    const t = setTimeout(() => { window.addEventListener('keydown', skip); window.addEventListener('pointerdown', skip); }, 500);
    return () => { live = false; clearTimeout(t); window.removeEventListener('keydown', skip); window.removeEventListener('pointerdown', skip); };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    // The menu can only take the highlight once it is painted, so ask until it does.
    let tries = 0, t = 0;
    const take = () => {
      const first = menu.current?.querySelector('a');
      first?.focus({ preventScroll: true });
      tries += 1;
      if (first && document.activeElement !== first && tries < 20) t = setTimeout(take, 50);
    };
    t = setTimeout(take, 40);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <section ref={root} className={`screen title ${open ? 'is-open' : ''}`} aria-labelledby="title-h">
      <div className="title-copy">
        <p className="title-name" data-in="fade">{profile.name}, {profile.title}</p>
        <h1 id="title-h" className="title-h" aria-label="The Architect of Play"><span className="glint" data-in="title" aria-hidden="true">The Architect</span> <span className="glint" data-in="title" aria-hidden="true">of Play</span></h1>
        <p className="title-lede" data-in="up">I build complete, playable games in Unreal Engine 5: gameplay systems, AI, UI and the pipeline that gets them shipped.</p>
      </div>
      <nav ref={menu} className="menu" aria-label="Main menu">
        <ul data-in="list" style={{ '--at': at }}>
          {TABS.map((t, i) => (
            <li key={t.path}><Link to={t.path} data-follow data-first={i ? undefined : true} data-hint={t.hint} className={`menu-item ${i === at ? 'is-at' : ''}`} onFocus={() => setAt(i)}><span>{t.label}</span></Link></li>
          ))}
        </ul>
      </nav>
    </section>
  );
};

export default Title;
