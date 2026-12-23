import { Link } from 'react-router-dom';
import { portrait, getMedia } from '../data/projectAssets';
import { projects } from '../data/projects';
import { education, profile } from '../data/profile';

const About = () => (
  <section id="about" className="screen about dusk" aria-labelledby="about-title">
    <div className="wrap bento">
      <figure className="tile tile-photo" data-reveal="left">
        <img src={portrait} width="768" height="960" alt="Prasham Desai standing in front of snow-covered mountains" loading="lazy" />
        <figcaption><strong>{profile.name}</strong>{profile.location}</figcaption>
      </figure>

      <div className="tile tile-say" data-reveal="tilt">
        <h2 id="about-title">I like games that hold together: rules that make sense, systems that talk to each other cleanly, and controls that feel <em>right</em> the moment you touch them.</h2>
      </div>

      <div className="tile tile-bio" data-reveal="zoom">
        <p>Game Developer with professional Unity experience, now building in Unreal Engine 5. I work on gameplay systems, multiplayer features, AI, UI and interactive experiences.</p>
        <p>At Parsewave I take games from concept and rules through gameplay, art, UI, audio, testing and packaging, using AI-assisted production workflows. Before that, I shipped mobile titles on Android and iOS at IndiaNIC.</p>
      </div>

      <div className="tile tile-stat" data-reveal="right">
        <strong><span data-count="120">120</span>+</strong>
        <span>games created in Unreal Engine 5 with AI tools at Parsewave</span>
      </div>

      <dl className="tile tile-facts" data-reveal="tilt">
        <div><dt>Engines</dt><dd>Unreal Engine 5, Unity</dd></div>
        <div><dt>Languages</dt><dd>C++, C#, Blueprints, Python tooling</dd></div>
        <div><dt>Education</dt><dd>{education.degree.replace('Bachelor of Engineering', 'BE')}, LJIET</dd></div>
      </dl>

      <div className="tile tile-games" data-reveal="right">
        <p>{projects.length} projects to look through</p>
        <ul data-stagger="pop">
          {projects.map((p) => (
            <li key={p.id}>
              <Link to={`/project/${p.id}`} aria-label={p.title} data-cursor={p.title}>
                <img src={getMedia(p.id).icon.src} width="96" height="96" alt="" loading="lazy" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

export default About;
