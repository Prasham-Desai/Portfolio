import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import './fonts/fonts.css';
import './styles/base.css';
import './styles/interface.css';
import './styles/screens.css';
import './styles/pages.css';
import './styles/compact.css';

import Bar from './ui/Bar';
import Boot from './ui/Boot';
import Cursor from './ui/Cursor';
import Options from './ui/Options';
import Prompts from './ui/Prompts';
import Turn from './ui/Turn';
import Wipe from './ui/Wipe';
import Emblem, { Loader } from './ui/Emblem';
import Title from './screens/Title';
import Games from './screens/Games';
import About from './screens/About';
import Careers from './screens/Careers';
import Systems from './screens/Systems';
import Contact from './screens/Contact';
import { RESUME, TABS, placeOf } from './data/world';
import { profile } from './data/profile';
import { getProjectById } from './data/projects';
import { onBack, onOptions } from './lib/input';
import { scrollToTop, startSmoothScroll } from './lib/scroll';
import { ambience } from './lib/sound';
import { goTo } from './lib/transition';
import { createWorld, getWorld, stillOf } from './lib/world';
import { prefetchTree } from './lib/treeScene';

const Play = lazy(() => import('./screens/Play'));
const Archive = lazy(() => import('./screens/Archive'));
const CaseStudy = lazy(() => import('./screens/CaseStudy'));
const Resume = lazy(() => import('./screens/Resume'));

const HOME_TITLE = 'Prasham Desai | The Architect of Play';
// Links from the previous one-page site (…/#/#skills) are rewritten before the router starts.
const OLD = { projects: '/games', play: '/play', about: '/about', careers: '/careers', skills: '/systems', contact: '/contact' };
const moved = OLD[window.location.hash.match(/^#\/?#(\w+)$/)?.[1]];
if (moved) window.history.replaceState(null, '', `#${moved}`);

const NotFound = () => (
  <div className="screen lost">
    <p className="over">Error 404</p>
    <h1 className="h1">Lost in the mist</h1>
    <p className="lead">There is no page at this address.</p>
    <Link className="btn btn-main" to="/">Back to start</Link>
  </div>
);

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="screen lost">
        <p className="over">Load error</p>
        <p className="lead">This page did not load. Check your connection and try again.</p>
        <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

/** The world behind everything. Without WebGL2 it falls back to the still pictures. */
const Backdrop = ({ place }) => {
  const canvas = useRef(null);
  const [flat, setFlat] = useState(false);
  useLayoutEffect(() => { if (!getWorld() && !createWorld(canvas.current)) setFlat(true); }, []);
  return (
    <div className="backdrop" aria-hidden="true">
      <canvas ref={canvas} className={flat ? 'is-lost' : ''} />
      {flat && <img src={stillOf(place)} alt="" />}
    </div>
  );
};

const Footer = () => (
  <footer className="foot">
    <div className="wrap">
      <Emblem />
      <p>© {new Date().getFullYear()} {profile.name}</p>
      <button type="button" className="link" onClick={() => scrollToTop()}>Back to top</button>
    </div>
  </footer>
);

const Shell = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [options, setOptions] = useState(false);
  const main = useRef(null);
  const openOptions = useCallback(() => setOptions(true), []);
  const game = getProjectById(pathname.split('/project/')[1]);
  const long = pathname === '/projects' || pathname === '/resume' || !!game;
  const parent = pathname === '/' ? null : game || pathname === '/projects' ? '/games' : '/';

  useEffect(() => startSmoothScroll(), []);
  useEffect(() => onOptions(openOptions), [openOptions]);
  useEffect(() => (parent ? onBack(() => goTo(parent, navigate)) : undefined), [parent, navigate]);

  useEffect(() => {
    scrollToTop(true);
    const place = placeOf(pathname);
    // Games and case studies hang their own pictures.
    if (pathname !== '/games' && !game) getWorld()?.show({ place });
    // The garden is a scene of its own and covers the window.
    getWorld()?.rest(pathname === '/play');
    ambience(pathname === '/games' || game ? 'games' : pathname === '/play' ? 'play' : place);
    const tab = [...TABS, RESUME].find((t) => t.path === pathname);
    document.title = game ? `${game.title} | Prasham Desai` : tab ? `${tab.label} | Prasham Desai` : pathname === '/projects' ? 'Archive | Prasham Desai' : HOME_TITLE;
    if (document.activeElement === document.body && pathname !== '/') main.current?.focus({ preventScroll: true });
  }, [pathname, game]);

  // Once a screen has settled, fetch its neighbours so changing tab never waits.
  useEffect(() => {
    const t = setTimeout(() => {
      const i = TABS.findIndex((x) => x.path === pathname);
      const near = (i < 0 ? [] : [TABS[i + 1], TABS[i - 1]]).filter((x) => x && x.path !== '/games' && x.path !== '/play');
      near.forEach((x) => getWorld()?.prepare(placeOf(x.path)));
      prefetchTree();
    }, 2200);
    return () => clearTimeout(t);
  }, [pathname]);

  // Swipe between tabs on touch screens.
  useEffect(() => {
    const el = main.current;
    let from = null;
    const start = (e) => { from = e.touches.length === 1 && !e.target.closest('[data-noswipe], .shelf, .thumbs, input, textarea, [data-document]') ? [e.touches[0].clientX, e.touches[0].clientY] : null; };
    const end = (e) => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1], i = TABS.findIndex((t) => t.path === pathname);
      from = null;
      if (i < 0 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const next = TABS[i + (dx < 0 ? 1 : -1)];
      if (next) goTo(next.path, navigate);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); };
  }, [pathname, navigate]);

  return (
    <>
      <button type="button" className="skip" onClick={() => main.current.focus()}>Skip to content</button>
      <Bar onOptions={openOptions} />
      <main id="main" ref={main} tabIndex={-1} className={long ? 'is-long' : ''} data-place={placeOf(pathname)}>
        <Boundary key={pathname}>
          <Suspense fallback={<div className="screen screen-loading"><Loader /></div>}>
            <Routes>
              <Route path="/" element={<Title />} />
              <Route path="/games" element={<Games />} />
              <Route path="/play" element={<Play />} />
              <Route path="/about" element={<About />} />
              <Route path="/careers" element={<Careers />} />
              <Route path="/systems" element={<Systems />} />
              <Route path="/skills" element={<Navigate to="/systems" replace />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/projects" element={<Archive />} />
              <Route path="/project/:id" element={<CaseStudy />} />
              <Route path="/resume" element={<Resume />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Boundary>
      </main>
      {long && <Footer />}
      <Prompts back={parent && (parent === '/games' ? 'All games' : 'Main menu')} />
      <Wipe />
      {options && <Options onClose={() => setOptions(false)} />}
    </>
  );
};

const Root = () => {
  const { pathname } = useLocation();
  const [stage, setStage] = useState('boot'); // boot, then reveal, then ready
  const first = useRef(placeOf(pathname));
  return (
    <>
      <Backdrop place={placeOf(pathname)} />
      {stage !== 'boot' && <Shell />}
      {stage !== 'ready' && <Boot place={first.current} onReveal={() => setStage((s) => (s === 'boot' ? 'reveal' : s))} onDone={() => setStage('ready')} />}
      <Cursor />
      {/* The garden is the one place that is held sideways; it asks for that itself. */}
      {pathname !== '/play' && <Turn title="Turn your phone upright" say="This part of the world is made for portrait." />}
    </>
  );
};

const App = () => <HashRouter><Root /></HashRouter>;

export default App;
