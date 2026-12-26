import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { profile, roles, education } from '../data/profile';
import { arsenal } from '../data/skills';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';
import Art from '../ui/Art';
import SkillIcon from '../ui/SkillIcon';
import useEnter from '../ui/useEnter';
import { DownloadIcon, OutIcon } from '../ui/Icons';

const unrealProjects = [
  { id: 'jetpack-journey', name: 'Jetpack Journey', stack: 'UE 5.6, Blueprints, Chaos Vehicles, Enhanced Input', points: ['Built a 3D platformer with fuel-based jetpack traversal, dynamic platforms, pressure plates and level progression.', 'Configured a 4-wheel AWD Chaos vehicle with on-foot/vehicle possession and camera blending.'] },
  { id: 'shooter-game-ui', name: 'ShooterGameUI', stack: 'UE 5.6, UMG, Blueprints, Enhanced Input', points: ['Built an animated main menu and settings system with reusable UMG widgets, audio feedback and touch support.', 'Added runtime graphics presets, gamma and difficulty controls, and a Lumen-lit 3D sci-fi environment.'] },
  { id: 'red-hood', name: 'Red Hood', stack: 'UE 5.6, Blueprints, Paper2D, AI', points: ['Developed a 2D action platformer with modular dungeons, flipbook animation, combat, health and pickups.', 'Implemented patrol, chase and attack AI with AI Controllers, Behavior Trees, Blackboards and NavMesh.'] },
];

/** The résumé as a two-column document: the work on the left, what it was done with on the right. */
const Resume = () => {
  const root = useRef(null);
  useEnter(root);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <div ref={root} className="resume wrap" data-document>
      <header className="resume-head">
        <div>
          <h1 className="h1" data-in="title">{profile.name}</h1>
          <p className="lead" data-in="up">{profile.title}, {profile.focus.split(' · ').join(' and ')}</p>
        </div>
        <div className="resume-actions" data-in="up">
          <a className="btn btn-main" href={profile.resume} download="Prasham_Desai_Resume.pdf"><DownloadIcon /> Download PDF</a>
          <a className="btn" href={profile.resume} target="_blank" rel="noreferrer">Open PDF <OutIcon /></a>
        </div>
        <ul className="resume-contact" data-in="up">
          <li>{profile.location}</li>
          <li><a className="link" href={`mailto:${profile.email}`}>{profile.email}</a></li>
          <li><a className="link" href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
          <li><a className="link" href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
        </ul>
      </header>

      <div className="resume-main plate" data-in="up">
        <section aria-labelledby="r-summary">
          <h2 id="r-summary">Summary</h2>
          <p className="resume-lead">{profile.summary}</p>
        </section>

        <section aria-labelledby="r-work">
          <h2 id="r-work">Work experience</h2>
          <ol className="resume-work">
            {roles.map((r) => (
              <li key={r.id}>
                <div className="resume-row"><h3>{r.role}</h3><span>{r.period}</span></div>
                <p className="resume-sub">{r.company}, {r.place}</p>
                <ul className="marks">{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="r-unreal">
          <h2 id="r-unreal">Unreal Engine projects</h2>
          <div className="resume-projects">
            {unrealProjects.map((u) => (
              <Link key={u.id} to={`/project/${u.id}`} className="resume-project" style={themeOf(u.id)} data-sfx="none" data-hint={`Open the ${u.name} case study`}>
                <Art src={getMedia(u.id).cover.src} width="1024" height="500" />
                <div>
                  <h3>{u.name}</h3>
                  <p className="resume-sub">{u.stack}</p>
                  <ul className="marks">{u.points.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <aside className="resume-side plate" data-in="up">
        <section aria-labelledby="r-skills">
          <h2 id="r-skills">Technical skills</h2>
          <dl className="resume-skills">
            {arsenal.map((g) => (
              <div key={g.id}>
                <dt><SkillIcon name={g.id} /> {g.full || g.label}</dt>
                <dd>{[g.versions, ...g.items].filter(Boolean).join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="r-education">
          <h2 id="r-education">Education</h2>
          <h3>{education.degree}</h3>
          <p>{education.school}, {education.place}</p>
          <p className="resume-sub">{education.period}</p>
        </section>
      </aside>
    </div>
  );
};

export default Resume;
