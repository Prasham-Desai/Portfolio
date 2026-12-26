import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Emblem from './Emblem';
import { ArrowIcon, GearIcon, SoundIcon, TabIcon } from './Icons';
import Socials from './Socials';
import { Key } from './Prompts';
import { RESUME, TABS } from '../data/world';
import { chaptersOf } from '../data/chapters';
import { themeOf } from '../data/gameThemes';
import { profile } from '../data/profile';
import { onShoulder } from '../lib/input';
import { goTo } from '../lib/transition';
import { scrollToId } from '../lib/scroll';
import { settings, setOption } from '../lib/settings';

/** Tabs along the top on computers; the current name and a dock on phones. */
const Bar = ({ onOptions }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { fx, music } = settings.useValue();
  const last = useRef({ fx: 0.7, music: 0.45 });
  const marker = useRef(null), list = useRef(null);
  const [active, setActive] = useState('');
  const title = pathname === '/';
  const game = pathname.startsWith('/project/') ? pathname.split('/')[2] : null;
  const chapters = game ? chaptersOf(game) : null;
  const tab = TABS.findIndex((t) => t.path === pathname);
  const muted = !fx && !music;

  useEffect(() => onShoulder((d) => {
    if (chapters) {
      const i = chapters.findIndex((c) => c.id === active);
      const n = Math.min(chapters.length - 1, Math.max(0, i + d));
      scrollToId(chapters[n].id);
    } else goTo(TABS[(Math.max(tab, d > 0 ? -1 : 0) + d + TABS.length) % TABS.length].path, navigate);
  }), [tab, navigate, chapters, active]);

  // The marker slides to the current tab.
  useEffect(() => {
    const place = () => {
      const on = list.current?.querySelector('[aria-current]');
      if (!marker.current) return;
      marker.current.style.opacity = on ? 1 : 0;
      if (on) { marker.current.style.width = `${on.offsetWidth}px`; marker.current.style.transform = `translateX(${on.offsetLeft}px)`; }
    };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [pathname, active]);

  useEffect(() => {
    const onScroll = () => {
      document.documentElement.classList.toggle('is-scrolled', window.scrollY > 20);
      if (!chapters) return;
      let now = '';
      chapters.forEach(({ id }) => { if ((document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < window.innerHeight * 0.45) now = id; });
      setActive(now);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
    // chapters follow from the path
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const mute = () => {
    if (muted) setOption(last.current); else { last.current = { fx, music }; setOption({ fx: 0, music: 0 }); }
  };

  const name = chapters ? 'Case study' : tab >= 0 ? TABS[tab].label : pathname === '/projects' ? 'Archive' : pathname === RESUME.path ? RESUME.label : '';
  return (
    <>
      <header className={`bar ${title ? 'is-title' : ''}`} style={chapters ? themeOf(game) : undefined}>
        {chapters
          ? <Link to="/games" className="bar-home is-back" data-sfx="back" data-hint="Back to all games"><ArrowIcon /><Emblem /><span>All games</span></Link>
          : <Link to="/" className="bar-home" aria-label={`${profile.name}, main menu`} data-sfx="back" data-hint="Main menu"><Emblem /><span>{profile.name}</span></Link>}
        {!title && (
          <nav className="bar-tabs" aria-label={chapters ? 'Case study sections' : 'Sections'}>
            <Key name="prev" />
            <div ref={list} className="bar-list" data-sfx="tab">
              {chapters
                ? chapters.map((c) => <button key={c.id} type="button" className="tab" aria-current={active === c.id ? 'location' : undefined} onClick={() => scrollToId(c.id)}>{c.label}</button>)
                : TABS.map((t) => <Link key={t.path} to={t.path} className="tab" aria-current={t.path === pathname ? 'page' : undefined} data-hint={t.hint}>{t.label}</Link>)}
              {!chapters && <i ref={marker} className="bar-marker" />}
            </div>
            <Key name="next" />
          </nav>
        )}
        <p className="bar-name" aria-hidden="true">{name}{tab >= 0 && <span>{TABS.map((t, i) => <i key={t.path} className={i === tab ? 'is-on' : ''} />)}</span>}</p>
        <div className="bar-end">
          <Socials resume at={pathname} />
          <i aria-hidden="true" />
          <button type="button" className="round" aria-pressed={!muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} data-hint={muted ? 'Sound is off' : 'Sound is on'} onClick={mute}><SoundIcon off={muted} /></button>
          <button type="button" className="round" aria-label="Options" data-hint="Sound, motion and controls" onClick={onOptions}><GearIcon /></button>
        </div>
      </header>
      {!title && (
        <nav className="dock" aria-label="Quick menu" data-sfx="tab">
          {[TABS[0], TABS[1]].map((t) => <Link key={t.path} to={t.path} aria-current={t.path === pathname ? 'page' : undefined}><TabIcon name={t.icon} />{t.label}</Link>)}
          <Link to="/" className="dock-home" data-sfx="back"><span><Emblem /></span>Menu</Link>
          {[TABS[2], TABS[5]].map((t) => <Link key={t.path} to={t.path} aria-current={t.path === pathname ? 'page' : undefined}><TabIcon name={t.icon} />{t.label}</Link>)}
        </nav>
      )}
    </>
  );
};

export default Bar;
