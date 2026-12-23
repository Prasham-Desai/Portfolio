import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { projects } from '../data/projects';
import ProjectCard from '../components/ProjectCard';
import { FILTERS } from '../components/Projects';
import { gsap, ScrollTrigger, reducedMotion, useReveals } from '../lib/motion';

const ProjectsPage = () => {
  const [params, setParams] = useSearchParams();
  const active = FILTERS.find((f) => f.key === params.get('engine')) || FILTERS[0];
  const list = projects.filter(active.test);
  const root = useRef(null);
  const grid = useRef(null);
  const first = useRef(true);
  useReveals(root);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ScrollTrigger.refresh();
    if (reducedMotion()) return;
    gsap.fromTo(grid.current.children, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.04, ease: 'power3.out', overwrite: true, clearProps: 'transform' });
  }, [active.key]);

  return (
    <div ref={root} className="archive wrap">
      <header className="head">
        <h1 className="display">Every <em>build</em></h1>
        <p>Prototypes, production mobile games and technical studies.</p>
        <div className="segmented filters" role="group" aria-label="Filter by engine">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={f.key === active.key} onClick={() => setParams(f.key === 'all' ? {} : { engine: f.key }, { replace: true })}>
              {f.label} <sup>{projects.filter(f.test).length}</sup>
            </button>
          ))}
        </div>
      </header>
      <div ref={grid} className="archive-grid">
        {list.map((p) => <ProjectCard key={p.id} project={p} />)}
      </div>
    </div>
  );
};

export default ProjectsPage;
