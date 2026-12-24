import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { profile, roles, education } from '../data/profile';
import { arsenal } from '../data/skills';
import { useReveals } from '../lib/motion';
import { scrollToId } from '../lib/scroll';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';
import SocialLinks from '../components/SocialLinks';
import { DownloadIcon } from '../components/SocialIcons';

const unrealProjects = [
  { id: 'jetpack-journey', name: 'Jetpack Journey', stack: 'UE 5.6, Blueprints, Chaos Vehicles, Enhanced Input', points: ['Built a 3D platformer with fuel-based jetpack traversal, dynamic platforms, pressure plates and level progression.', 'Configured a 4-wheel AWD Chaos vehicle with on-foot/vehicle possession and camera blending.'] },
  { id: 'shooter-game-ui', name: 'ShooterGameUI', stack: 'UE 5.6, UMG, Blueprints, Enhanced Input', points: ['Built an animated main menu and settings system with reusable UMG widgets, audio feedback and touch support.', 'Added runtime graphics presets, gamma and difficulty controls, and a Lumen-lit 3D sci-fi environment.'] },
  { id: 'red-hood', name: 'Red Hood', stack: 'UE 5.6, Blueprints, Paper2D, AI', points: ['Developed a 2D action platformer with modular dungeons, flipbook animation, combat, health and pickups.', 'Implemented patrol, chase and attack AI with AI Controllers, Behavior Trees, Blackboards and NavMesh.'] },
];

const parts = [
  { id: 'summary', label: 'Summary' },
  { id: 'skills', label: 'Technical skills' },
  { id: 'work', label: 'Work experience' },
  { id: 'unreal', label: 'Unreal Engine projects' },
  { id: 'education', label: 'Education' },
];

const Resume = () => {
  const root = useRef(null);
  const [active, setActive] = useState('summary');
  const [group, setGroup] = useState(null);
  useReveals(root);

  useEffect(() => {
    document.title = 'Résumé | Prasham Desai';
    const onScroll = () => {
      let now = parts[0].id;
      parts.forEach(({ id }) => { if (document.getElementById(`r-${id}`)?.getBoundingClientRect().top < window.innerHeight * 0.45) now = id; });
      if (window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 80) now = 'education';
      setActive(now);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.title = 'Prasham Desai | The Architect of Play';
    };
  }, []);

  return (
    <div ref={root} className="resume">
      <div className="wrap resume-grid">
        <aside className="resume-side">
          <h1 className="chrome-text">Prasham<br />Desai</h1>
          <p className="resume-role">{profile.title}<span>{profile.focus}</span></p>
          <SocialLinks />
          <div className="resume-actions">
            <a className="btn btn-solid" href={profile.resume} download="Prasham_Desai_Resume.pdf"><DownloadIcon /> Download PDF</a>
            <a className="btn" href={profile.resume} target="_blank" rel="noreferrer">Open PDF</a>
          </div>
          <nav aria-label="Résumé sections">
            {parts.map((p) => <button key={p.id} type="button" className={active === p.id ? 'is-active' : ''} onClick={() => scrollToId(`r-${p.id}`)}>{p.label}</button>)}
          </nav>
        </aside>

        <div className="resume-main slab">
          <p className="resume-print">{profile.name} · {profile.title} · {profile.location} · {profile.email}</p>
          <section id="r-summary" className="tile" data-reveal="tilt">
            <h2>Summary</h2>
            <p className="resume-lead">{profile.summary}</p>
            <ul className="resume-contact"><li>{profile.location}</li><li><a href={`mailto:${profile.email}`}>{profile.email}</a></li></ul>
          </section>

          <section id="r-skills" className="tile" data-reveal="tilt">
            <h2>Technical skills</h2>
            <dl className={`resume-skills ${group ? 'has-focus' : ''}`} onPointerLeave={() => setGroup(null)}>
              {arsenal.map((g) => (
                <div key={g.id} className={group === g.id ? 'is-on' : ''} onPointerEnter={() => setGroup(g.id)}>
                  <dt>{g.label}</dt>
                  <dd><ul className="chips">{g.items.map((i) => <li key={i}>{i}</li>)}</ul></dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="r-work" className="tile" data-reveal="tilt">
            <h2>Work experience</h2>
            {roles.map((r) => (
              <div key={r.id} className="resume-item">
                <div className="resume-row"><h3>{r.company}</h3><span>{r.period}</span></div>
                <p className="resume-sub">{r.role}, {r.place}</p>
                <ul>{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            ))}
          </section>

          <section id="r-unreal" data-reveal>
            <h2>Unreal Engine projects</h2>
            <div className="resume-projects">
              {unrealProjects.map((u) => (
                <Link key={u.id} to={`/project/${u.id}`} className="resume-project" style={themeOf(u.id)} data-cursor="Open case study" data-tilt>
                  <img src={getMedia(u.id).cover.src} width="1024" height="500" alt="" />
                  <h3>{u.name}</h3>
                  <p className="resume-sub">{u.stack}</p>
                  <ul>{u.points.map((p) => <li key={p}>{p}</li>)}</ul>
                </Link>
              ))}
            </div>
          </section>

          <section id="r-education" className="tile" data-reveal="tilt">
            <h2>Education</h2>
            <div className="resume-row"><h3>{education.degree}</h3><span>{education.period}</span></div>
            <p className="resume-sub">{education.school}, {education.place}</p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Resume;
