import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';
import { breakable } from '../lib/text';
import { calm } from '../lib/settings';
import Art from '../ui/Art';
import useEnter from '../ui/useEnter';
import { FILTERS } from './Games';

const Archive = () => {
  const [params, setParams] = useSearchParams();
  const active = FILTERS.find((f) => f.key === params.get('engine')) || FILTERS[0];
  const root = useRef(null), grid = useRef(null);
  useEnter(root);

  useEffect(() => {
    if (calm()) return undefined;
    const t = gsap.fromTo(grid.current.children, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.7, delay: 0.15, stagger: 0.035, ease: 'expo.out', clearProps: 'transform,opacity' });
    return () => t.revert();
  }, [active.key]);

  return (
    <div ref={root} className="archive wrap" data-document>
      <header className="archive-head">
        <h1 className="h1" data-in="title">Every build</h1>
        <p className="lead" data-in="up">Prototypes, production mobile games and technical studies.</p>
        <div className="seg" role="group" aria-label="Filter by engine" data-sfx="toggle" data-in="fade">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={f.key === active.key} onClick={() => setParams(f.key === 'all' ? {} : { engine: f.key }, { replace: true })}>{f.label} <sup>{projects.filter(f.test).length}</sup></button>
          ))}
        </div>
      </header>
      <ul ref={grid} className="archive-grid">
        {projects.filter(active.test).map((p) => (
          <li key={p.id}>
            <Link to={`/project/${p.id}`} className="card" style={themeOf(p.id)} data-sfx="none" data-hint={p.tagline}>
              <Art src={getMedia(p.id).cover.src} width="1024" height="500" />
              <h2>{breakable(p.title)}</h2>
              <p>{p.tagline}</p>
              <span>{p.engine}, {p.platform}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Archive;
