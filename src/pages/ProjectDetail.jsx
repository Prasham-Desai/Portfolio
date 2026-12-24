import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getProjectById, projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { useReveals } from '../lib/motion';
import { paletteOf, themeOf } from '../data/gameThemes';
import { scrollToId } from '../lib/scroll';
import Lightbox from '../components/Lightbox';
import { breakable } from '../lib/text';
import Reel from '../components/Reel';
import Silk from '../components/Silk';
import { ArrowIcon, GitHubIcon } from '../components/SocialIcons';

const studio = {
  name: 'Indianic Infotech Ltd',
  description: "This project was built as part of my work at Indianic Infotech Ltd, contributing to the studio's mobile game portfolio.",
  badge: 'Studio Project',
};

const Case = ({ project: p }) => {
  const root = useRef(null);
  const media = getMedia(p.id);
  const [open, setOpen] = useState(null);
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const origin = p.associatedWith || studio;
  const portrait = media.shots.length > 0 && media.shots[0].portrait;
  useReveals(root);

  useEffect(() => {
    document.title = `${p.title} | Prasham Desai`;
    return () => { document.title = 'Prasham Desai | The Architect of Play'; };
  }, [p]);

  const [system, setSystem] = useState(0);
  const pal = paletteOf(p.id);
  const nextPal = paletteOf(next.id);
  const fan = media.shots.slice(0, 2);
  const backdrop = (i) => (portrait || !media.shots.length ? media.cover : media.shots[(i + 1) % media.shots.length]);

  return (
    <article ref={root} className="case" style={themeOf(p.id)}>
      <header className="screen case-hero">
        <Silk colors={[pal.deep, pal.main, pal.pop]} seed={2} />
        <div className="wrap case-top">
          <div className="case-title">
            <Link to="/projects" className="link case-back">← All games</Link>
            <h1>{breakable(p.title)}</h1>
            <p className="case-tagline">{p.tagline}</p>
            <div className="stage-actions">
              {p.github && <a className="btn btn-game" href={p.github} target="_blank" rel="noreferrer"><GitHubIcon /> View repository</a>}
              <button type="button" className="btn" onClick={() => scrollToId('overview')}>Read the case study</button>
            </div>
          </div>
          <div className={`case-art ${portrait ? 'has-phones' : ''}`}>
            <img src={media.cover.src} width={media.cover.width} height={media.cover.height} style={{ '--ar': media.cover.width / media.cover.height }} alt={`${p.title} key art`} />
            {fan.map((s) => <img key={s.src} src={s.src} width={s.width} height={s.height} style={{ '--ar': s.width / s.height }} alt="" />)}
          </div>
          <dl className="case-meta">
            <div><dt>Engine</dt><dd>{p.engine}</dd></div>
            <div><dt>Type</dt><dd>{p.category}</dd></div>
            <div><dt>Platform</dt><dd>{p.platform}</dd></div>
            <div><dt>Year</dt><dd>{p.year}</dd></div>
          </dl>
        </div>
      </header>

      <section id="overview" className="band on-main" aria-labelledby="overview-h">
        <div className="wrap brief">
          <div>
            <h2 id="overview-h" className="case-h" data-reveal>The brief</h2>
            <p className="case-lead" data-reveal>{p.overview}</p>
          </div>
          <ol className="quest slab" data-reveal="right">
            <li><h3>The problem</h3><p>{p.problem}</p></li>
            <li><h3>The goal</h3><p>{p.goal}</p></li>
            <li><h3>The result</h3><p>{p.outcome}</p></li>
          </ol>
        </div>
      </section>

      <section id="systems" className="band" aria-labelledby="systems-h">
        <Silk mode="lines" colors={[pal.deep, pal.main, pal.pop]} seed={8} />
        <div className="wrap">
          <h2 id="systems-h" className="case-h" data-reveal>What I built</h2>
          <div className="build">
            <ul className="build-list">
              {p.systems.map((s, i) => (
                <li key={s.name} data-reveal="left">
                  <button type="button" aria-pressed={i === system} onClick={() => setSystem(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSystem(i)}>{s.name}</button>
                  <p>{s.description}</p>
                </li>
              ))}
            </ul>
            <div className="build-view slab" data-reveal="zoom">
              <div><img key={backdrop(system).src} src={backdrop(system).src} alt="" /></div>
              <p key={system} aria-live="polite">{p.systems[system].description}</p>
            </div>
          </div>
        </div>
      </section>

      {media.shots.length > 0 && (
        <section id="gallery" className="band on-second" aria-labelledby="gallery-h">
          <div className="wrap">
            <h2 id="gallery-h" className="case-h" data-reveal>Captures</h2>
            <Reel shots={media.shots} title={p.title} onOpen={setOpen} />
          </div>
        </section>
      )}

      <section id="tech-stack" className="band on-deep" aria-labelledby="tech-h">
        <div className="wrap">
          <h2 id="tech-h" className="case-h" data-reveal>Engineering</h2>
          <div className="bosses slab">
            {p.challenges.map((c) => (
              <div key={c.challenge} className="boss" data-reveal="tilt">
                <div><small>Challenge</small><h3>{c.challenge}</h3></div>
                <div><small>How I solved it</small><p>{c.solution}</p></div>
              </div>
            ))}
          </div>
          <div className="kit">
            <dl data-reveal="left">
              {p.techStack.map((t) => (
                <div key={t.category}><dt>{t.category}</dt><dd><ul className="chips">{t.items.map((i) => <li key={i}>{i}</li>)}</ul></dd></div>
              ))}
            </dl>
            <div data-reveal="right">
              <h3>Features</h3>
              <ul className="ticks">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section id="outcome" className="band on-main" aria-labelledby="outcome-h">
        <div className="wrap learned">
          <h2 id="outcome-h" className="case-h" data-reveal>What I learned</h2>
          <p className="learned-quote" data-reveal>{p.learnings}</p>
          <p className="learned-origin" data-reveal><strong>{origin.name}.</strong> {origin.description}</p>
        </div>
      </section>

      <Link to={`/project/${next.id}`} className="next" data-cursor="Next game" style={themeOf(next.id)}>
        <Silk colors={[nextPal.deep, nextPal.main, nextPal.pop]} seed={3} />
        <span className="wrap">
          <span><small>Next game</small><strong className="next-title">{breakable(next.title)}</strong><span className="next-tag">{next.tagline} <ArrowIcon /></span></span>
          <span className="next-art"><img src={getMedia(next.id).cover.src} width="1024" height="500" alt="" loading="lazy" /></span>
        </span>
      </Link>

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
