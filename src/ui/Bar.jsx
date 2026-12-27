import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Emblem from './Emblem';
import More, { MORE } from './More';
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

// Either side of the moon in the dock. Everything else is under More.
const LEFT = [TABS[0], TABS[3]], RIGHT = [TABS[4]];
const DockLink = ({ tab, at }) => <Link to={tab.path} aria-current={tab.path === at ? 'page' : undefined}><TabIcon name={tab.icon} />{tab.label}</Link>;

/** Tabs along the top on computers; the current name and a dock on phones. */
const Bar = ({ onOptions }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { fx, music } = settings.useValue();
  const last = useRef({ fx: 0.7, music: 0.45 });
  const marker = useRef(null), list = useRef(null), dock = useRef(null), light = useRef(null);
  const [more, setMore] = useState(false);
  const shut = useCallback(() => setMore(false), []);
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

  useEffect(shut, [pathname, shut]);

  // The markers slide to the current tab, in the bar and in the dock.
  useEffect(() => {
    const place = () => {
      // Both are measured before either is moved, so the page is laid out once.
      [[marker.current, list.current?.querySelector('[aria-current]')],
        [light.current, dock.current?.querySelector('[aria-expanded="true"]') || dock.current?.querySelector('[aria-current]')]]
        .map(([mark, on]) => [mark, on, on?.offsetWidth, on?.offsetLeft])
        .forEach(([mark, on, width, left]) => {
          if (!mark) return;
          mark.style.opacity = on ? 1 : 0;
          if (on) { mark.style.width = `${width}px`; mark.style.transform = `translateX(${left}px)`; }
        });
    };
    place();
    // The buttons change size a little as one of them becomes the current one, and with the window and the typeface.
    const sizes = new ResizeObserver(place);
    [...(list.current?.querySelectorAll('a, button') || []), ...(dock.current?.querySelectorAll('a, button') || [])].forEach((el) => sizes.observe(el));
    window.addEventListener('resize', place);
    return () => { sizes.disconnect(); window.removeEventListener('resize', place); };
  }, [pathname, active, more]);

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
        <>
          <More open={more} at={pathname} muted={muted} onMute={mute} onOptions={onOptions} onClose={shut} />
          <nav ref={dock} className="dock" aria-label="Quick menu" data-sfx="tab">
            <i ref={light} className="dock-light" aria-hidden="true" />
            {LEFT.map((t) => <DockLink key={t.path} tab={t} at={game || pathname === '/projects' ? '/games' : pathname} />)}
            <Link to="/" className="dock-home" data-sfx="back"><span><Emblem /></span>Menu</Link>
            {RIGHT.map((t) => <DockLink key={t.path} tab={t} at={pathname} />)}
            <button type="button" aria-expanded={more} aria-controls="more" aria-current={MORE.some((t) => t.path === pathname) ? 'true' : undefined} onClick={() => setMore((x) => !x)}><TabIcon name="more" />More</button>
          </nav>
        </>
      )}
    </>
  );
};

export default Bar;
