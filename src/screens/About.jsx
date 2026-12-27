import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { portrait } from '../data/projectAssets';
import { education, profile, roles } from '../data/profile';
import { projects } from '../data/projects';
import { nodes } from '../data/skillTree';
import { calm } from '../lib/settings';
import { play } from '../lib/sound';
import Art from '../ui/Art';
import Emblem from '../ui/Emblem';
import SkillIcon from '../ui/SkillIcon';
import useEnter from '../ui/useEnter';
import { ArrowIcon, CapIcon } from '../ui/Icons';

// The tools carried into every project, each under its own mark: [name, its skill in the tree].
const SLOTS = [['Unreal Engine 5', 'Unreal Engine'], ['Unity', 'Unity 2D/3D'], ['C++', 'C++'], ['C#', 'C#'], ['Python', 'Python'], ['Claude Code', 'Claude Code'], ['Blender', 'Blender'], ['Photon', 'Photon']]
  .map(([name, skill]) => ({ name, node: nodes.find((n) => n.name === skill) }));
const PAGES = [['story', 'Story'], ['loadout', 'Loadout'], ['feats', 'Feats'], ['education', 'Education']];
const [degree, field] = education.degree.split(' – '), years = education.period.split(' – ');

/** The portrait, as an item you can pick up: it leans with the pointer, spins when dragged, and has a back. */
const Card = () => {
  const body = useRef(null), turn = useRef(null);
  useEffect(() => {
    const el = body.current, still = calm();
    let light = null, shown = 0, lit = 0, angle = 0, speed = 0, rest = 0, lean = 0, tip = 0, wx = 0, wy = 0, from = null, moved = 0, raf = 0, last = 0, dead = false;
    const paint = () => {
      const a = angle + lean, face = Math.cos((a * Math.PI) / 180);
      el.style.transform = `rotateX(${tip.toFixed(2)}deg) rotateY(${a.toFixed(2)}deg)`;
      el.classList.toggle('is-back', face < 0);
    };
    // Light crosses the face once, corner to corner, and is gone.
    const shine = (wait) => {
      if (still) return;
      const face = el.children[Math.abs(Math.round(shown / 180)) % 2];
      light?.cancel();
      light = face?.animate?.([
        { opacity: 0, backgroundPosition: '100% 100%' }, { opacity: 1, backgroundPosition: '78% 78%', offset: 0.2 },
        { opacity: 1, backgroundPosition: '22% 22%', offset: 0.8 }, { opacity: 0, backgroundPosition: '0% 0%' },
      ], { duration: 1150, delay: wait, easing: 'cubic-bezier(.45, .05, .4, 1)', pseudoElement: '::after' });
    };
    const loop = (now) => {
      raf = 0;
      if (dead) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      if (!from) { speed += (rest - angle) * 26 * dt; speed *= Math.exp(-dt * 3.4); angle += speed * dt; }
      const k = 1 - Math.exp(-dt * 4);
      lean += ((from ? 0 : wx * 13) - lean) * k; tip += ((from ? 0 : wy * -8) - tip) * k;
      paint();
      // Turned to its other side, and nearly there: that side gets its light.
      if (!from && rest !== shown && Math.abs(rest - angle) < 34) { shown = rest; const side = Math.abs(Math.round(rest / 180)) % 2; if (side !== lit) { lit = side; shine(0); } }
      raf = requestAnimationFrame(loop);
    };
    const flip = () => { rest += 180; play('tab'); if (still) { angle = rest; paint(); } };
    turn.current = flip;
    const look = (e) => {
      if (from) {
        const dx = e.clientX - from.x;
        from.x = e.clientX; moved += Math.abs(dx);
        angle += dx * 0.55; speed = dx * 32;
      } else if (e.pointerType !== 'touch') { wx = e.clientX / window.innerWidth - 0.5; wy = e.clientY / window.innerHeight - 0.5; }
    };
    const grab = (e) => { from = { x: e.clientX }; moved = 0; };
    const drop = () => {
      if (!from) return;
      from = null;
      // Settle on whichever face is nearer, and let a flick carry it round.
      if (moved > 6) { rest = Math.round((angle + speed * 0.2) / 180) * 180; play('tab'); } else flip();
    };
    el.addEventListener('pointerdown', grab);
    window.addEventListener('pointermove', look, { passive: true });
    window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
    paint();
    shine(850);
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
      dead = true; cancelAnimationFrame(raf); light?.cancel();
      el.removeEventListener('pointerdown', grab); window.removeEventListener('pointermove', look); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop);
    };
  }, []);
  return (
    <div className="hero-card" data-in="zoom" data-noswipe>
      <div ref={body} className="hero-card-in" data-grab data-cursor="Drag to turn">
        <div className="hero-face"><Art src={portrait} width="768" height="960" alt="Prasham Desai standing in front of snow-covered mountains" lazy={false} /></div>
        <div className="hero-face hero-back">
          <div>
            <Emblem />
            <strong>{profile.name}</strong>
            <p>{profile.title}</p>
            <p>{profile.focus.split(' · ').map((x) => <span key={x}>{x}<br /></span>)}</p>
          </div>
        </div>
      </div>
      <button type="button" className="link" data-sfx="none" onClick={() => turn.current()}>Turn the card</button>
    </div>
  );
};

/** The character sheet: a card in the hand, and one panel whose size never changes. */
const About = () => {
  const root = useRef(null);
  const [page, setPage] = useState('story');
  const [slot, setSlot] = useState(0);
  const held = SLOTS[slot];
  useEnter(root);

  const key = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = PAGES[(PAGES.findIndex(([id]) => id === page) + d + PAGES.length) % PAGES.length][0];
    setPage(n);
    document.getElementById(`page-${n}`)?.focus();
  };

  return (
    <section ref={root} className="screen about" aria-labelledby="about-h">
      <Card />
      <div className="sheet plate" data-in="right">
        <header>
          <p className="over">{profile.title}</p>
          <h1 id="about-h" className="about-h glint">{profile.name}</h1>
        </header>
        <dl className="facts">
          <div><dt>Discipline</dt><dd>Gameplay programming</dd></div>
          <div><dt>Engine</dt><dd>Unreal Engine 5</dd></div>
          <div><dt>Studio</dt><dd>{roles[0].company}, {roles[0].place.toLowerCase()}</dd></div>
          <div><dt>Home</dt><dd>{profile.location}</dd></div>
        </dl>
        <div className="seg" role="tablist" aria-label="Pages" data-sfx="tab">
          {PAGES.map(([id, label]) => <button key={id} id={`page-${id}`} type="button" role="tab" aria-selected={page === id} aria-controls="about-page" tabIndex={page === id ? 0 : -1} data-first={page === id ? true : undefined} onClick={() => setPage(id)} onKeyDown={key}>{label}</button>)}
        </div>
        <div id="about-page" role="tabpanel" aria-labelledby={`page-${page}`} className="about-page" data-lenis-prevent>
          {page === 'story' && (
            <div key="story" className="swap">
              <p className="about-say">I like games that hold together: rules that make sense, systems that talk to each other cleanly, and controls that feel right the moment you touch them.</p>
              <p>Game Developer with professional Unity experience, now building in Unreal Engine 5. I work on gameplay systems, multiplayer features, AI, UI and interactive experiences.</p>
              <div className="row"><Link to="/careers" className="btn">See the path so far <ArrowIcon /></Link></div>
            </div>
          )}
          {page === 'loadout' && (
            <div key="loadout" className="swap">
              <ul className="slots" data-sfx="toggle">
                {SLOTS.map((x, i) => <li key={x.name}><button type="button" aria-pressed={i === slot} style={{ '--tint': x.node.tint }} onClick={() => setSlot(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSlot(i); }} onFocus={() => setSlot(i)}><SkillIcon name={x.node.hub ? x.node.id : x.node.name} /><span>{x.name}</span></button></li>)}
              </ul>
              <div className="slot-note" aria-live="polite">
                <div><h2>{held.name}</h2><p>{held.node.line}</p></div>
                <Link to="/systems" className="btn btn-small">Skill tree <ArrowIcon /></Link>
              </div>
            </div>
          )}
          {page === 'feats' && (
            <ul key="feats" className="feats swap">
              <li><b>120+</b><p>games created in Unreal Engine 5 with AI tools at Parsewave</p></li>
              <li><b>Nearly 40</b><p>games a week, up from a first target of 20</p></li>
              <li><b>2</b><p>mobile platforms, Android and iOS, with production games deployed on both</p></li>
              <li><b>{projects.length}</b><p>games and studies to open on this site</p></li>
            </ul>
          )}
          {page === 'education' && (
            <div key="education" className="degree swap">
              <div className="degree-seal" aria-hidden="true"><CapIcon /></div>
              <div>
                <h2>{degree}<span>{field}</span></h2>
                <p className="degree-where">{education.school}, {education.place}</p>
              </div>
              <p className="degree-years">{years.map((y) => <span key={y}>{y}</span>)}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default About;
