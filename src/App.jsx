import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, useLocation, Link } from 'react-router-dom';

import './fonts/fonts.css';
import './styles/skin.css';
import './styles/globals.css';
import './styles/home.css';
import './styles/pages.css';
import './styles/blocks.css';
import './styles/glass.css';
import './styles/about.css';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import PalettePicker from './components/PalettePicker';
import CustomCursor from './components/CustomCursor';
import LoadingScreen from './components/LoadingScreen';
import PageTransition from './components/PageTransition';
import Home from './pages/Home';
import { ScrollTrigger } from './lib/motion';
import { startTilt } from './lib/tilt';
import { startSmoothScroll, scrollToId, scrollToTop } from './lib/scroll';

const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'));
const Resume = lazy(() => import('./pages/Resume'));

const NotFound = () => (
  <div className="wrap notfound">
    <p className="label">Error 404</p>
    <h1 className="display">Out of bounds</h1>
    <p>This page is not part of the level.</p>
    <Link className="btn btn-solid" to="/">Back to start</Link>
  </div>
);

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wrap notfound">
        <p className="label">Load error</p>
        <p>This page did not load. Check your connection and try again.</p>
        <button type="button" className="btn btn-solid" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

const Shell = () => {
  const location = useLocation();

  useEffect(() => startSmoothScroll(), []);
  useEffect(() => startTilt(), []);

  useEffect(() => {
    const id = location.hash.slice(1);
    let timer;
    let tries = 0;
    // Lazy pages mount late, so keep looking for the anchor for a moment.
    const seek = () => {
      ScrollTrigger.refresh();
      if (!scrollToId(id, { immediate: tries > 0 }) && tries < 20) {
        tries += 1;
        timer = setTimeout(seek, 80);
      }
    };
    if (id) timer = setTimeout(seek, 60);
    else {
      scrollToTop(true);
      timer = setTimeout(() => ScrollTrigger.refresh(), 250);
    }
    return () => clearTimeout(timer);
  }, [location.pathname, location.hash, location.key]);

  useEffect(() => {
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }, []);

  return (
    <>
      <button type="button" className="skip" onClick={() => document.getElementById('main').focus()}>Skip to content</button>
      <Navbar />
      <main id="main" tabIndex={-1}>
        <div className="page" key={location.pathname}>
          <Boundary key={location.pathname}>
            <Suspense fallback={<div className="page-loading" role="status"><span>Loading</span></div>}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/project/:id" element={<ProjectDetail />} />
                <Route path="/resume" element={<Resume />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Boundary>
        </div>
      </main>
      <Footer />
      <PageTransition />
    </>
  );
};

const App = () => {
  const [ready, setReady] = useState(false);
  return (
    <HashRouter>
      <LoadingScreen onDone={() => setReady(true)} />
      <div className={ready ? 'app is-ready' : 'app'}>
        <Shell />
      </div>
      <CustomCursor />
      {process.env.NODE_ENV === 'development' && <PalettePicker />}
    </HashRouter>
  );
};

export default App;
