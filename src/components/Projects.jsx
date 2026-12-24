import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '../data/projects';
import { getMedia } from '../data/projectAssets';
import { paletteOf, themeOf } from '../data/gameThemes';
import { reducedMotion } from '../lib/motion';
import { breakable } from '../lib/text';
import Silk from './Silk';
import { ArrowIcon, OutIcon } from './SocialIcons';

export const FILTERS = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'unreal', label: 'Unreal Engine', test: (p) => p.engine === 'Unreal Engine' },
  { key: 'unity', label: 'Unity', test: (p) => p.engine === 'Unity' },
];

// Cover first, then captures. Phone captures share a frame so none of them is cropped.
const viewsOf = (p) => {
  const { cover, shots } = getMedia(p.id);
  const views = [{ label: 'Cover', images: [cover], thumb: cover.src }];
  const wide = shots.filter((s) => !s.portrait).slice(0, 5);
  const phones = shots.filter((s) => s.portrait);
  wide.forEach((s, i) => views.push({ label: `Capture ${i + 1}`, images: [s], thumb: s.thumb }));
  for (let i = 0; i < phones.length; i += 4) {
    const set = phones.slice(i, i + 4);
    if (set.length > 1) views.push({ label: `Screens ${i + 1} to ${i + set.length}`, images: set, thumb: set[0].thumb });
  }
  return views;
};

const Projects = () => {
  const [filter, setFilter] = useState('all');
  const [id, setId] = useState('red-hood');
  const [view, setView] = useState(0);
  const stage = useRef(null);
  const list = projects.filter(FILTERS.find((f) => f.key === filter).test);
  const p = projects.find((x) => x.id === id);
  const pal = paletteOf(id);
  const views = viewsOf(p);
  const current = views[view];

  const open = (next) => { setId(next); setView(0); };
  const pickTile = (next) => {
    open(next);
    // On small screens the preview sits above the tiles, so bring it back into view.
    if (window.matchMedia('(max-width: 1000px)').matches) stage.current.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  const pickFilter = (f) => {
    setFilter(f.key);
    if (!f.test(p)) open(projects.find(f.test).id);
  };

  return (
    <section id="projects" className="screen work" aria-labelledby="work-title" style={themeOf(id)}>
      <Silk colors={[pal.deep, pal.main, pal.second]} seed={5} />
      <div className="wrap">
        <header className="head" data-reveal>
          <h2 id="work-title" className="display">Pick a <em>game</em></h2>
          <div className="segmented" role="group" aria-label="Filter by engine">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" aria-pressed={f.key === filter} onClick={() => pickFilter(f)}>
                {f.label} <sup>{projects.filter(f.test).length}</sup>
              </button>
            ))}
          </div>
          <Link to="/projects" className="link">Open the archive <ArrowIcon /></Link>
        </header>

        <div ref={stage} className="stage">
          <div className="stage-media" data-reveal="left">
            <Link to={`/project/${p.id}`} className={`stage-frame gloss ${current.images.length > 1 ? 'is-phones' : ''}`} data-cursor="Open case study" aria-label={`${p.title}, ${current.label.toLowerCase()}. Open case study`}>
              {current.images.map((im) => <img key={im.src} src={im.src} width={im.width} height={im.height} alt="" />)}
            </Link>
            <div className="film" role="group" aria-label={`${p.title} images`}>
              {views.map((v, i) => (
                <button key={v.thumb + v.label} type="button" aria-pressed={i === view} aria-label={v.label} onClick={() => setView(i)}>
                  <img src={v.thumb} alt="" />
                </button>
              ))}
            </div>
          </div>
          <div className="stage-info" key={id}>
            <p className="label">{p.engine} · {p.category}</p>
            <h3>{breakable(p.title)}</h3>
            <p className="stage-text">{p.shortDescription}</p>
            <ul className="ticks">
              {p.systems.slice(0, 3).map((s) => <li key={s.name}>{s.name}</li>)}
            </ul>
            <div className="stage-actions">
              <Link to={`/project/${p.id}`} className="btn btn-solid">Open case study <ArrowIcon /></Link>
              {p.github && <a className="btn" href={p.github} target="_blank" rel="noreferrer">Repository <OutIcon /></a>}
            </div>
          </div>
        </div>

        <ul className="shelf" data-stagger="pop">
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" aria-pressed={x.id === id} onClick={() => pickTile(x.id)}>
                <img src={getMedia(x.id).cover.src} width="1024" height="500" alt="" loading="lazy" />
                <span>{x.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Projects;
