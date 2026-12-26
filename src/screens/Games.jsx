import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';
import { breakable } from '../lib/text';
import { getWorld } from '../lib/world';
import { calm } from '../lib/settings';
import { play } from '../lib/sound';
import Art from '../ui/Art';
import useEnter from '../ui/useEnter';
import { ArrowIcon, OutIcon } from '../ui/Icons';

export const FILTERS = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'unreal', label: 'Unreal Engine', test: (p) => p.engine === 'Unreal Engine' },
  { key: 'unity', label: 'Unity', test: (p) => p.engine === 'Unity' },
];

// What fills the window for each game. First captures are often menus, so play footage leads.
// Games made for phones keep their key art behind, with the captures standing in front, uncropped.
const viewsOf = (p) => {
  const { cover, key, shots } = getMedia(p.id);
  const wide = shots.filter((s) => !s.portrait), tall = shots.filter((s) => s.portrait);
  const views = [...wide.slice(1, 6), ...wide.slice(0, 1)].map((s) => ({ image: s.src, thumb: s.thumb, blur: 0, gain: 0.94 }));
  for (let i = 0; i + 1 < tall.length && views.length < 6; i += 3) views.push({ image: key.src, thumb: tall[i].thumb, blur: 2.6, gain: 0.7, phones: tall.slice(i, i + 3) });
  if (!views.length) views.push({ image: cover.src, thumb: cover.src, blur: 0.6, gain: 0.9 });
  return views;
};

// Coming back from a case study returns to the game that was open.
const memory = { id: 'red-hood', filter: 'all' };

/** Game select. The chosen game becomes the world behind; the shelf below holds every cover. */
const Games = () => {
  const root = useRef(null), shelf = useRef(null), stage = useRef(null);
  const [filter, setFilter] = useState(memory.filter);
  const [id, setId] = useState(memory.id);
  const [view, setView] = useState(0);
  const list = projects.filter(FILTERS.find((f) => f.key === filter).test);
  const p = projects.find((x) => x.id === id);
  const views = useMemo(() => viewsOf(p), [p]);
  const current = views[view];
  const at = list.findIndex((x) => x.id === id);
  useEnter(root);

  const open = (next, focus) => {
    if (next === id) return;
    setId(next); setView(0);
    memory.id = next;
    if (focus) shelf.current.querySelector(`[data-id="${next}"]`)?.focus({ preventScroll: true });
  };
  const step = (d) => { play('tab'); open(list[(at + d + list.length) % list.length].id); };

  useEffect(() => {
    const t = setTimeout(() => getWorld()?.show({ image: current.image, blur: current.blur, gain: current.gain, air: 2 }), 140);
    return () => clearTimeout(t);
  }, [current]);

  // Keep the chosen cover in the middle of the shelf.
  useEffect(() => {
    const el = shelf.current.querySelector(`[data-id="${id}"]`), box = shelf.current;
    if (el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' });
  }, [id, filter]);

  // Swiping the picture moves to the next game on touch screens.
  useEffect(() => {
    const el = stage.current;
    let x = null, y = 0;
    const start = (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; };
    const end = (e) => {
      if (x === null) return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      x = null;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) el.dispatchEvent(new CustomEvent('swipe', { detail: dx < 0 ? 1 : -1 }));
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); };
  }, []);
  useEffect(() => {
    const el = stage.current, go = (e) => step(e.detail);
    el.addEventListener('swipe', go);
    return () => el.removeEventListener('swipe', go);
  });

  const pickFilter = (f) => {
    setFilter(f.key);
    memory.filter = f.key;
    if (!f.test(p)) open(projects.find(f.test).id);
  };

  return (
    <section ref={root} className="screen games" aria-labelledby="games-h" style={themeOf(id)}>
      <header className="games-head">
        <h1 id="games-h" className="h1" data-in="title">Pick a game</h1>
        <div className="seg" role="group" aria-label="Filter by engine" data-sfx="toggle" data-in="fade">
          {FILTERS.map((f) => <button key={f.key} type="button" aria-pressed={f.key === filter} onClick={() => pickFilter(f)}>{f.label} <sup>{projects.filter(f.test).length}</sup></button>)}
        </div>
        <Link to="/projects" className="link" data-in="fade" data-hint="All 16 on one page">Open the archive <ArrowIcon /></Link>
      </header>

      <div ref={stage} className="games-stage" data-noswipe>
        <div className="games-info" key={id}>
          <p className="over">{p.engine}, {p.category}</p>
          <h2 className="games-title glint">{breakable(p.title)}</h2>
          <p className="games-text">{p.shortDescription}</p>
          <ul className="marks">{p.systems.slice(0, 3).map((s) => <li key={s.name}>{s.name}</li>)}</ul>
          <div className="row">
            <Link to={`/project/${p.id}`} className="btn btn-main" data-hint={`Open the ${p.title} case study`}>Open case study <ArrowIcon /></Link>
            {p.github && <a className="btn" href={p.github} target="_blank" rel="noreferrer" data-hint="Source on GitHub, in a new tab">Repository <OutIcon /></a>}
          </div>
        </div>
        <div className="games-view" data-in="fade">
          <Link to={`/project/${p.id}`} tabIndex={-1} className="games-window" data-cursor="Open case study" aria-label={`${p.title}. Open case study`}>
            {/* On phones the picture is a window of its own; on computers it is the whole screen. */}
            {!current.phones && <Art key={current.image} src={current.image} width="1600" height="900" lazy={false} />}
            {current.phones && <span className="phones">{current.phones.map((im, i) => <span key={im.src} style={{ '--i': i }}><Art src={im.src} width={im.width} height={im.height} lazy={false} /></span>)}</span>}
          </Link>
          <div className="thumbs" role="group" aria-label={`${p.title} images`} data-sfx="toggle">
            {views.map((v, i) => <button key={v.thumb} type="button" aria-pressed={i === view} aria-label={`Picture ${i + 1}`} onClick={() => setView(i)}><img src={v.thumb} alt="" /></button>)}
          </div>
        </div>
      </div>

      <div className="shelf-wrap" data-in="up">
        <ul ref={shelf} className="shelf" aria-label="Games" data-lenis-prevent>
          {list.map((x, i) => (
            <li key={x.id}>
              <button
                type="button" data-id={x.id} data-first={x.id === id ? true : undefined} aria-pressed={x.id === id} style={themeOf(x.id)} data-sfx="toggle" data-hint={x.tagline}
                onClick={() => open(x.id)}
                onKeyDown={(e) => {
                  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                  if (!d) return;
                  e.preventDefault();
                  open(list[(i + d + list.length) % list.length].id, true);
                }}
              >
                <img src={getMedia(x.id).cover.src} width="1024" height="500" alt="" loading="lazy" draggable="false" />
                <span>{x.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Games;
