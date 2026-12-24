import Experience from './Experience';
import { portrait } from '../data/projectAssets';

const About = () => (
  <section id="about" className="screen about" aria-labelledby="about-title">
    <div className="wrap me">
      <figure className="me-photo" data-reveal="left">
        <img src={portrait} width="768" height="960" alt="Prasham Desai standing in front of snow-covered mountains" loading="lazy" />
      </figure>

      <div className="me-say">
        <h2 id="about-title" data-reveal>I like games that hold together: rules that make sense, systems that talk to each other cleanly, and controls that feel <em>right</em> the moment you touch them.</h2>
        <p className="me-bio" data-reveal>Game Developer with professional Unity experience, now building in Unreal Engine 5. I work on gameplay systems, multiplayer features, AI, UI and interactive experiences.</p>
      </div>

      <dl className="me-facts" data-reveal="right">
        <div className="me-count"><dt>games created in Unreal Engine 5 with AI tools at Parsewave</dt><dd><span data-count="120">120</span>+</dd></div>
        <div><dt>Engines</dt><dd>Unreal Engine 5, Unity</dd></div>
        <div><dt>Languages</dt><dd>C++, C#, Blueprints, Python tooling</dd></div>
      </dl>

      <Experience />
    </div>
  </section>
);

export default About;
