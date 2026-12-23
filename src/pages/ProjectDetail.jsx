import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getProjectById, projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { useReveals } from '../lib/motion';
import { themeOf } from '../data/gameThemes';
import { scrollToId } from '../lib/scroll';
import Lightbox from '../components/Lightbox';
import { breakable } from '../lib/text';
import { ArrowIcon, OutIcon } from '../components/SocialIcons';

const studio = {
  name: 'Indianic Infotech Ltd',
  description: "This project was built as part of my work at Indianic Infotech Ltd, contributing to the studio's mobile game portfolio.",
  badge: 'Studio Project',
};

const chapters = [
  { id: 'overview', label: 'Brief' },
  { id: 'systems', label: 'Systems' },
  { id: 'gallery', label: 'Captures' },
  { id: 'tech-stack', label: 'Engineering' },
  { id: 'outcome', label: 'Results' },
];

const Case = ({ project: p }) => {
  const root = useRef(null);
  const media = getMedia(p.id);
  const [open, setOpen] = useState(null);
  const [active, setActive] = useState('overview');
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const origin = p.associatedWith || studio;
  const portrait = media.shots.length > 0 && media.shots[0].portrait;
  useReveals(root);

  useEffect(() => {
    document.title = `${p.title} | Prasham Desai`;
    const onScroll = () => {
      let current = 'overview';
      chapters.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) current = id;
      });
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.title = 'Prasham Desai | The Architect of Play';
    };
  }, [p]);

  const [shot, setShot] = useState(0);
  const main = media.shots[shot];

  return (
    <article ref={root} className="case" style={themeOf(p.id)}>
      <header className="screen case-hero">
        <div className="work-light" aria-hidden="true"><img src={media.cover.src} alt="" /></div>
        <div className="wrap case-top">
          <div className="case-title">
            <Link to="/projects" className="link case-back">← All games</Link>
            <h1 className="display">{breakable(p.title)}</h1>
            <p className="case-tagline">{p.tagline}</p>
            <dl className="case-meta">
              <div><dt>Engine</dt><dd>{p.engine}</dd></div>
              <div><dt>Type</dt><dd>{p.category}</dd></div>
              <div><dt>Platform</dt><dd>{p.platform}</dd></div>
              <div><dt>Year</dt><dd>{p.year}</dd></div>
            </dl>
            <div className="stage-actions">
              {p.github && <a className="btn btn-solid" href={p.github} target="_blank" rel="noreferrer">View repository <OutIcon /></a>}
              <button type="button" className="btn" onClick={() => scrollToId('overview')}>Read the case study</button>
            </div>
          </div>
          <div className="case-art gloss"><img src={media.cover.src} width={media.cover.width} height={media.cover.height} alt={`${p.title} key art`} /></div>
        </div>
      </header>

      <nav className="chapters" aria-label="Case study sections">
        <div className="wrap">
          {chapters.filter((c) => c.id !== 'gallery' || media.shots.length).map((c) => (
            <button key={c.id} type="button" className={active === c.id ? 'is-active' : ''} onClick={() => scrollToId(c.id)}>{c.label}</button>
          ))}
        </div>
      </nav>

      <section id="overview" className="band" aria-labelledby="overview-h">
        <div className="wrap">
          <h2 id="overview-h" className="sr">Brief</h2>
          <p className="case-lead" data-reveal>{p.overview}</p>
          <div className="flow">
            <div className="tile" data-reveal="tilt"><h3>The problem</h3><p>{p.problem}</p></div>
            <div className="tile" data-reveal="tilt"><h3>The goal</h3><p>{p.goal}</p></div>
            <div className="tile is-lit" data-reveal="tilt"><h3>The result</h3><p>{p.outcome}</p></div>
          </div>
        </div>
      </section>

      <section id="systems" className="band dusk" aria-labelledby="systems-h">
        <div className="wrap">
          <h2 id="systems-h" className="display" data-reveal>What I built</h2>
          <ul className="systems">
            {p.systems.map((s) => <li key={s.name} className="tile" data-reveal="tilt"><h3>{s.name}</h3><p>{s.description}</p></li>)}
          </ul>
        </div>
      </section>

      {main && (
        <section id="gallery" className="band" aria-labelledby="gallery-h">
          <div className="wrap">
            <h2 id="gallery-h" className="display" data-reveal>In the <em>engine</em></h2>
            {portrait ? (
              <ul className="phones" data-stagger="pop">
                {media.shots.map((s, i) => (
                  <li key={s.src}><button type="button" onClick={() => setOpen(i)} aria-label={`Enlarge capture ${i + 1}`} data-cursor="Enlarge"><img src={s.src} width={s.width} height={s.height} alt={`${p.title} capture ${i + 1}`} loading="lazy" /></button></li>
                ))}
              </ul>
            ) : (
              <div className="viewer" data-reveal="zoom">
                <button type="button" className="viewer-main gloss" onClick={() => setOpen(shot)} aria-label={`Enlarge capture ${shot + 1}`} data-cursor="Enlarge">
                  <img key={main.src} src={main.src} width={main.width} height={main.height} alt={`${p.title} capture ${shot + 1}`} />
                </button>
                <ul className="viewer-list">
                  {media.shots.map((s, i) => (
                    <li key={s.src}><button type="button" aria-pressed={i === shot} aria-label={`Show capture ${i + 1}`} onClick={() => setShot(i)}><img src={s.thumb} width={s.width} height={s.height} alt="" loading="lazy" /></button></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <section id="tech-stack" className="band is-raised" aria-labelledby="tech-h">
        <div className="wrap eng">
          <div>
            <h2 id="tech-h" className="display" data-reveal>Engineering</h2>
            <dl className="stack">
              {p.techStack.map((t) => (
                <div key={t.category} data-reveal>
                  <dt>{t.category}</dt>
                  <dd><ul className="chips">{t.items.map((i) => <li key={i}>{i}</li>)}</ul></dd>
                </div>
              ))}
            </dl>
            <h3 data-reveal>Features</h3>
            <ul className="ticks features">
              {p.features.map((f) => <li key={f} data-reveal>{f}</li>)}
            </ul>
          </div>
          <div className="hard">
            <h3 data-reveal>The hard {p.challenges.length > 1 ? 'parts' : 'part'}</h3>
            {p.challenges.map((c) => (
              <div key={c.challenge} className="tile" data-reveal="tilt">
                <h4>{c.challenge}</h4>
                <p>{c.solution}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="outcome" className="band dusk" aria-labelledby="outcome-h">
        <div className="wrap closing">
          <div data-reveal>
            <h2 id="outcome-h" className="display">What I learned</h2>
            <p className="case-lead">{p.learnings}</p>
            <p><strong>{origin.name}.</strong> {origin.description}</p>
          </div>
          <Link to={`/project/${next.id}`} className="next" data-cursor="Next game" data-reveal="right">
            <span className="gloss"><img src={getMedia(next.id).cover.src} width="1024" height="500" alt="" loading="lazy" /></span>
            <span className="next-title">Next: {breakable(next.title)} <ArrowIcon /></span>
          </Link>
        </div>
      </section>

      {open !== null && <Lightbox images={media.shots} index={open} title={p.title} onChange={setOpen} onClose={() => setOpen(null)} />}
    </article>
  );
};

const ProjectDetail = () => {
  const { id } = useParams();
  const project = getProjectById(id);
  if (!project) {
    return (
      <div className="wrap notfound">
        <p className="label">Error 404</p>
        <h1 className="display">Project not found</h1>
        <Link className="btn btn-solid" to="/projects">See all projects</Link>
      </div>
    );
  }
  return <Case key={project.id} project={project} />;
};

export default ProjectDetail;
