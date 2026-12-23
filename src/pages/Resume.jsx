import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { profile, roles, education } from '../data/profile';
import { arsenal } from '../data/skills';
import { useReveals } from '../lib/motion';
import { DownloadIcon } from '../components/SocialIcons';

const unrealProjects = [
  { id: 'jetpack-journey', name: 'Jetpack Journey', stack: 'UE 5.6, Blueprints, Chaos Vehicles, Enhanced Input', points: ['Built a 3D platformer with fuel-based jetpack traversal, dynamic platforms, pressure plates and level progression.', 'Configured a 4-wheel AWD Chaos vehicle with on-foot/vehicle possession and camera blending.'] },
  { id: 'shooter-game-ui', name: 'ShooterGameUI', stack: 'UE 5.6, UMG, Blueprints, Enhanced Input', points: ['Built an animated main menu and settings system with reusable UMG widgets, audio feedback and touch support.', 'Added runtime graphics presets, gamma and difficulty controls, and a Lumen-lit 3D sci-fi environment.'] },
  { id: 'red-hood', name: 'Red Hood', stack: 'UE 5.6, Blueprints, Paper2D, AI', points: ['Developed a 2D action platformer with modular dungeons, flipbook animation, combat, health and pickups.', 'Implemented patrol, chase and attack AI with AI Controllers, Behavior Trees, Blackboards and NavMesh.'] },
];

const Resume = () => {
  const root = useRef(null);
  useReveals(root);

  useEffect(() => {
    document.title = 'Résumé | Prasham Desai';
    return () => { document.title = 'Prasham Desai | The Architect of Play'; };
  }, []);

  return (
    <div ref={root} className="resume wrap">
      <header className="page-head">
        <h1 className="display">{profile.name}</h1>
        <p data-reveal>{profile.title} · {profile.focus}</p>
        <div className="resume-actions" data-reveal>
          <a className="btn btn-solid" href={profile.resume} download="Prasham_Desai_Resume.pdf"><DownloadIcon /> Download PDF</a>
          <a className="btn" href={profile.resume} target="_blank" rel="noreferrer">Open PDF</a>
        </div>
      </header>

      <div className="resume-sheet">
        <ul className="resume-contact">
          <li>{profile.location}</li>
          <li><a href={`mailto:${profile.email}`}>{profile.email}</a></li>
          <li><a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
          <li><a href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
        </ul>

        <section><h2>Summary</h2><p>{profile.summary}</p></section>

        <section>
          <h2>Technical skills</h2>
          <dl className="resume-skills">
            {arsenal.map((g) => (
              <div key={g.id}><dt>{g.label}</dt><dd>{g.items.map((i) => i.name).join(', ')}</dd></div>
            ))}
          </dl>
        </section>

        <section>
          <h2>Work experience</h2>
          {roles.map((r) => (
            <div key={r.id} className="resume-item">
              <div className="resume-row"><h3>{r.role}, {r.company}</h3><span>{r.period}</span></div>
              <p className="resume-sub">{r.place}</p>
              <ul>{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ))}
        </section>

        <section>
          <h2>Unreal Engine projects</h2>
          {unrealProjects.map((u) => (
            <div key={u.id} className="resume-item">
              <div className="resume-row"><h3><Link to={`/project/${u.id}`}>{u.name}</Link></h3><span>{u.stack}</span></div>
              <ul>{u.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ))}
        </section>

        <section>
          <h2>Education</h2>
          <div className="resume-row"><h3>{education.degree}</h3><span>{education.period}</span></div>
          <p className="resume-sub">{education.school}, {education.place}</p>
        </section>
      </div>
    </div>
  );
};

export default Resume;
