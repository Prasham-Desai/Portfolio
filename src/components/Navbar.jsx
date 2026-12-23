import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { transitionTo } from '../lib/transition';
import { scrollToId, scrollToTop, lockScroll } from '../lib/scroll';
import Logo from './Logo';
import { profile } from '../data/profile';

export const sections = [
  { id: 'projects', label: 'Games' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Systems' },
  { id: 'experience', label: 'Career' },
  { id: 'contact', label: 'Contact' },
];

const Navbar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const bar = useRef(null);
  const progress = useRef(null);
  const menu = useRef(null);
  const toggle = useRef(null);
  const home = pathname === '/';

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      bar.current.classList.toggle('is-scrolled', y > 24);
      if (home) {
        let current = '';
        sections.forEach(({ id }) => {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top < window.innerHeight * 0.45) current = id;
        });
        setActive(current);
      }
    };
    setActive('');
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [home, pathname]);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    lockScroll(true);
    const main = document.getElementById('main');
    main?.setAttribute('inert', '');
    menu.current.querySelector('button, a')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      lockScroll(false);
      main?.removeAttribute('inert');
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const go = (id) => {
    setOpen(false);
    lockScroll(false);
    if (home) scrollToId(id);
    else transitionTo(`/#${id}`, navigate);
  };

  const logoClick = () => {
    setOpen(false);
    if (home) scrollToTop();
  };

  const links = sections.map(({ id, label }) => (
    <button key={id} type="button" className={`nav-link ${active === id ? 'is-active' : ''}`} aria-current={active === id ? 'location' : undefined} onClick={() => go(id)}>
      {label}
    </button>
  ));

  return (
    <header ref={bar} className={`nav ${open ? 'is-open' : ''}`}>
      <div className="nav-inner">
        <Link to="/" className="logo" onClick={logoClick} aria-label={`${profile.name}, home`}>
          <Logo />
          <span className="logo-name">{profile.name}</span>
        </Link>
        <nav className="nav-links" aria-label="Sections">{links}</nav>
        <div className="nav-end">
          <Link to="/resume" className={`btn btn-small ${pathname === '/resume' ? 'is-current' : ''}`}>Résumé</Link>
          <button ref={toggle} type="button" className="nav-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
            <span className="sr">{open ? 'Close menu' : 'Open menu'}</span>
            <i /><i />
          </button>
        </div>
      </div>
      <span ref={progress} className="nav-progress" />
      {open && (
        <div ref={menu} id="menu" className="menu" data-lenis-prevent>
          <nav aria-label="Menu">
            {links}
            <Link to="/projects" className="nav-link">All projects</Link>
          </nav>
          <div className="menu-foot">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <a href={profile.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
