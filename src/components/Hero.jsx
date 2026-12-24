import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { gsap, reducedMotion, useMagnetic } from '../lib/motion';
import { transitionTo } from '../lib/transition';
import { scrollToId } from '../lib/scroll';
import { profile } from '../data/profile';
import { getProjectById } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { usePaletteTurn } from '../data/palettes';
import { ArrowIcon } from './SocialIcons';

const orbit = ['jetpack-journey', 'red-hood', 'marble-run', 'shooter-game-ui', 'crystal-cavern', 'road-runner', 'badbot', 'chaos-vehicles', 'ufo-io', 'spin-shot-pro'];

/** Runs once the boot screen has handed over; returns a cancel. */
const whenReady = (fn) => {
  const app = document.querySelector('.app');
  if (app.classList.contains('is-ready')) { fn(); return () => {}; }
  const observer = new MutationObserver(() => {
    if (app.classList.contains('is-ready')) { observer.disconnect(); fn(); }
  });
  observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};

const Hero = () => {
  const turn = usePaletteTurn();
  const root = useRef(null);
  const host = useRef(null);
  const cta = useRef(null);
  const navigate = useNavigate();
  const go = useRef(navigate);
  go.current = navigate;
  const [state, setState] = useState('loading');
  const [hover, setHover] = useState(null);
  useMagnetic(cta);

  useEffect(() => {
    let dead = false;
    let hero;
    // Three.js loads after the headline has painted.
    import('../lib/heroScene')
      .then(({ createHero }) => {
        if (dead) return;
        hero = createHero(host.current, {
          games: orbit.map((id) => ({ id, title: getProjectById(id).title, src: getMedia(id).cover.src })),
          still: reducedMotion(),
          onHover: (g) => setHover(g && g.title),
          onOpen: (g) => transitionTo(`/project/${g.id}`, go.current),
        });
        setState('ready');
        whenReady(() => !dead && hero.start());
      })
      .catch(() => !dead && setState('failed'));
    return () => { dead = true; hero?.dispose(); };
  }, [turn]);

  // The intro starts when the boot screen hands over.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let ctx;
    const play = () => {
      ctx = gsap.context(() => {
        gsap.timeline({ defaults: { ease: 'expo.out' } })
          .from('.hero-title .w', { opacity: 0, y: 60, rotateX: -50, duration: 1.3, stagger: 0.11 }, 0.1)
          .from('[data-intro]', { opacity: 0, y: 22, duration: 0.9, stagger: 0.08 }, 0.5);
      }, root);
    };
    const cancel = whenReady(play);
    return () => { cancel(); ctx?.revert(); };
  }, []);

  return (
    <section ref={root} id="hero" className="screen hero">
      <div className="hero-light" aria-hidden="true" />
      <div ref={host} className={`hero-scene is-${state}`}>
        {state === 'failed' && (
          <div className="hero-fallback" aria-hidden="true">
            {orbit.slice(0, 3).map((id) => <img key={id} src={getMedia(id).cover.src} alt="" />)}
          </div>
        )}
      </div>
      <div className="wrap hero-copy">
        <p className="hero-kicker" data-intro><i className="live" />{profile.name}, {profile.title}</p>
        <h1 className="hero-title">
          <span className="w">The</span>{' '}<span className="w">Architect</span>{' '}<span className="w">of <em>Play</em></span>
        </h1>
        <p className="hero-lede" data-intro>
          I build complete, playable games in Unreal Engine 5: gameplay systems, AI, UI and the pipeline that gets them shipped.
        </p>
        <div className="hero-actions" data-intro>
          <button ref={cta} type="button" className="btn btn-solid" onClick={() => scrollToId('projects')}>See the games <ArrowIcon /></button>
          <Link className="btn" to="/resume">Read résumé</Link>
        </div>
      </div>
      {state === 'ready' && <p className="hero-hint">{hover ? <><b>{hover}</b> · click to open</> : 'Drag to spin. Click a game to open it.'}</p>}
    </section>
  );
};

export default Hero;
