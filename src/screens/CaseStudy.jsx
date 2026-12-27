import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getProjectById, projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { paletteOf, themeOf } from '../data/gameThemes';
import { above, across } from '../lib/above';
import { arrive } from '../lib/arrive';
import { fresh, putAway } from '../lib/leave';
import { frame } from '../lib/pieces';
import { breakable } from '../lib/text';
import { calm, finePointer } from '../lib/settings';
import { scrollToId } from '../lib/scroll';
import { getWorld } from '../lib/world';
import { lastGame } from '../lib/memory';
import Art from '../ui/Art';
import Lightbox from '../ui/Lightbox';
import SkillIcon from '../ui/SkillIcon';
import useEnter from '../ui/useEnter';
import Built from '../ui/case/Built';
import Captures from '../ui/case/Captures';
import Motes from '../ui/case/Motes';
import { signOf } from '../ui/case/tools';
import { ArrowIcon, CheckIcon, GitHubIcon } from '../ui/Icons';

gsap.registerPlugin(ScrollTrigger);

const studio = {
  name: 'IndiaNIC Infotech Ltd.',
  description: "This project was built as part of my work at IndiaNIC Infotech Ltd., contributing to the studio's mobile game portfolio.",
};

const Sign = ({ d }) => <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>;
const SIGNS = {
  problem: 'M12 3.5 21.500 20h-19zM12 9.500v5M12 17.300v.200',
  goal: 'M12 3a9 9 0 1 0 .01 0M12 7.500a4.500 4.500 0 1 0 .01 0M12 11.500a.5.5 0 1 0 .01 0M12 1v4M12 19v4M1 12h4M19 12h4',
  result: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H3.500c0 3.500 1.500 5 3.900 5.200M17 5.500h3.500c0 3.500-1.500 5-3.900 5.200M12 14v4M8 20.500h8M9.500 18h5',
  trial: 'M4 3.500l9.500 9.500M20 3.500L10.500 13M3.500 13.500l7 7M20.500 13.500l-7 7M5 17l-2 2.500 1.500 1.500L7 19M19 17l2 2.500-1.500 1.500L17 19',
};

/** The cover leans toward the pointer and catches the light, like a game case in the hand. */
const useTilt = (ref) => useEffect(() => {
  const el = ref.current;
  if (calm() || !finePointer()) return undefined;
  const to = (v, u) => gsap.quickTo(el, v, { duration: 0.7, ease: 'power3', ...u });
  const rx = to('rotationX'), ry = to('rotationY');
  gsap.set(el, { transformPerspective: 1100 });
  const lean = (e) => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / window.innerWidth, y = (e.clientY - r.top - r.height / 2) / window.innerHeight;
    ry(x * 24); rx(-y * 18);
    el.style.setProperty('--shine', `${50 + x * 120}%`);
  };
  const area = el.closest('.case-top');
  area.addEventListener('pointermove', lean, { passive: true });
  return () => { area.removeEventListener('pointermove', lean); gsap.killTweensOf(el); };
}, [ref]);

const Case = ({ project: p }) => {
  const root = useRef(null), cover = useRef(null);
  const media = getMedia(p.id);
  const [open, setOpen] = useState(null);
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const origin = p.associatedWith || studio;
  const wide = media.shots.filter((s) => !s.portrait);
  // First captures are often menus, so play footage goes behind the title.
  const behind = wide[1] || wide[0] || media.cover;
  useEnter(root, { delay: 0.2 });
  useTilt(cover);

  useEffect(() => { lastGame.set(p.id); }, [p.id]);

  useLayoutEffect(() => {
    // Behind the title the picture is clear. Below it, each section hangs its own, blurred and dark enough to read on.
    const front = () => getWorld()?.show({ image: behind.src, blur: wide.length ? 0 : 2.6, gain: 0.74, air: 2 });
    const dim = (i) => getWorld()?.show({ image: wide.length ? wide[(i + 2) % wide.length].src : media.key.src, blur: 2.6, gain: 0.5, air: 1 });
    front();
    const still = calm(), el = root.current, watch = [];
    let gone = false;
    fresh(el);
    const ctx = gsap.context((self) => {
      watch.push(across(self.selector('.case-body > section'), 0.6, (i) => (i < 0 ? front() : dim(i))));
      const done = (x) => x.classList.add('is-done'), marks = self.selector('.case-body section > .h2, .trial'), steps = self.selector('.quest li');
      if (still) { [...marks, ...steps].forEach(done); return; }
      watch.push(above(marks, 0.72, done));
      // These follow the scroll bar and lie below the first view, so each is set up in a frame of its own while the page arrives.
      const follow = [
        () => gsap.fromTo('.quest', { '--way': 0 }, { '--way': 1, ease: 'none', scrollTrigger: { trigger: '.quest', start: 'top 74%', end: 'top 30%', scrub: 0.5, onUpdate: ({ progress }) => steps.forEach((x, i) => x.classList.toggle('is-done', progress > (i / steps.length) * 0.96)) } }),
        () => gsap.fromTo('.learned-quote span', { color: '#8ba1a9' }, { color: '#f1f4ea', stagger: 0.1, duration: 0.3, ease: 'none', scrollTrigger: { trigger: '.learned-quote', start: 'top 80%', end: 'bottom 48%', scrub: 0.4 } }),
        () => gsap.fromTo('.next img', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.next', start: 'top bottom', end: 'bottom top', scrub: true } }),
        () => gsap.to('.case-top .wrap', { yPercent: -7, opacity: 0.25, ease: 'none', scrollTrigger: { trigger: '.case-top', start: 'bottom 72%', end: 'bottom 12%', scrub: true } }),
      ];
      (async () => { for (const make of follow) { await frame(); if (gone) return; self.add(make); } })();
      const rises = self.selector('[data-rise]');
      const wait = (x, on) => { x.style.opacity = on ? 0 : ''; x.style.translate = on ? '0 34px' : ''; };
      rises.forEach((x) => wait(x, true));
      watch.push(above(rises, 0.88, (x) => { wait(x, false); arrive(x, { y: 34, delay: (Number(x.dataset.rise) || 0) * 0.09 }); }, 34), () => rises.forEach((x) => wait(x, false)));
    }, root);
    const refresh = () => ScrollTrigger.refresh();
    const t = setTimeout(refresh, 600);
    window.addEventListener('load', refresh);
    return () => { gone = true; clearTimeout(t); window.removeEventListener('load', refresh); watch.forEach((stop) => stop()); putAway(el, () => ctx.kill(), () => ctx.revert()); };
    // the page is keyed by project, so this runs once per game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <article ref={root} className="case" style={themeOf(p.id)} data-document>
      <Motes colour={paletteOf(p.id).pop} />
      <header className="case-top">
        <div className="wrap">
          <div className="case-title">
            <p className="over" data-in="fade">{p.engine}, {p.year}</p>
            <h1 className="case-h1 glint" data-in="up">{breakable(p.title)}</h1>
            <p className="lead" data-in="up">{p.tagline}</p>
            <div className="row" data-in="up">
              <button type="button" className="btn btn-main" onClick={() => scrollToId('overview')}>Read the case study</button>
              {p.github && <a className="btn" href={p.github} target="_blank" rel="noreferrer"><GitHubIcon /> View repository</a>}
            </div>
          </div>
          <div className="case-art" data-in="zoom"><div ref={cover} className="case-tilt frame"><Art src={media.cover.src} width={media.cover.width} height={media.cover.height} alt={`${p.title} key art`} lazy={false} /></div></div>
          <dl className="case-meta" data-in="list">
            <div><dt>Engine</dt><dd>{p.engine}</dd></div>
            <div><dt>Type</dt><dd>{p.category}</dd></div>
            <div><dt>Platform</dt><dd>{p.platform}</dd></div>
            <div><dt>Year</dt><dd>{p.year}</dd></div>
          </dl>
        </div>
      </header>

      <div className="case-body">
        <section id="overview" className="wrap brief" aria-labelledby="overview-h">
          <h2 id="overview-h" className="h2" data-rise>The brief</h2>
          <p className="case-lead" data-rise>{p.overview}</p>
          <ol className="quest">
            {[['problem', 'The problem', p.problem], ['goal', 'The goal', p.goal], ['result', 'The result', p.outcome]].map(([id, name, text], i) => (
              <li key={id} data-rise={i}><span className="quest-sign"><Sign d={SIGNS[id]} /></span><div className="plate"><h3>{name}</h3><p>{text}</p></div></li>
            ))}
          </ol>
        </section>

        <section id="systems" className="wrap" aria-labelledby="systems-h2">
          <h2 id="systems-h2" className="h2" data-rise>What I built</h2>
          <div data-rise><Built id={p.id} systems={p.systems} media={media} /></div>
        </section>

        {media.shots.length > 0 && (
          <section id="gallery" className="wrap" aria-labelledby="gallery-h">
            <h2 id="gallery-h" className="h2" data-rise>Captures</h2>
            <div data-rise><Captures shots={media.shots} title={p.title} onOpen={setOpen} /></div>
          </section>
        )}

        <section id="tech-stack" className="wrap" aria-labelledby="tech-h">
          <h2 id="tech-h" className="h2" data-rise>Engineering</h2>
          <div className="trials">
            {p.challenges.map((c) => (
              <div key={c.challenge} className="trial plate" data-rise>
                <div><p className="over"><Sign d={SIGNS.trial} /> Challenge</p><h3>{c.challenge}</h3></div>
                <i className="trial-way" aria-hidden="true" />
                <div><p className="over">How I solved it</p><p>{c.solution}</p></div>
                <span className="trial-seal" aria-hidden="true"><CheckIcon /></span>
              </div>
            ))}
          </div>
          <div className="kit">
            <div data-rise>
              <h3>Tools</h3>
              <ul className="tools">
                {p.techStack.flatMap((t) => t.items.map((i) => <li key={t.category + i} className="tool"><SkillIcon name={signOf(t.category, i)} /><span><small>{t.category}</small>{i}</span></li>))}
              </ul>
            </div>
            <div className="plate" data-rise>
              <h3>Features</h3>
              <ul className="marks">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </div>
          </div>
        </section>

        <section id="outcome" className="wrap learned" aria-labelledby="outcome-h">
          <h2 id="outcome-h" className="h2" data-rise>What I learned</h2>
          <p className="learned-quote">{p.learnings.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>
          <p className="learned-origin" data-rise><strong>{origin.name}.</strong> {origin.description}</p>
        </section>

        <Link to={`/project/${next.id}`} className="next" data-cursor="Next game" data-sfx="none" style={themeOf(next.id)}>
          <img src={getMedia(next.id).cover.src} width="1024" height="500" alt="" loading="lazy" />
          <span className="wrap"><small>Next game</small><strong className="glint">{breakable(next.title)}</strong><span>{next.tagline} <ArrowIcon /></span></span>
        </Link>
      </div>

      {open !== null && <Lightbox images={media.shots} index={open} title={p.title} onChange={setOpen} onClose={() => setOpen(null)} />}
    </article>
  );
};

const CaseStudy = () => {
  const { id } = useParams();
  const project = getProjectById(id);
  if (!project) {
    return (
      <div className="screen lost">
        <p className="over">Error 404</p>
        <h1 className="h1">Project not found</h1>
        <Link className="btn btn-main" to="/projects">See all projects</Link>
      </div>
    );
  }
  return <Case key={project.id} project={project} />;
};

export default CaseStudy;
