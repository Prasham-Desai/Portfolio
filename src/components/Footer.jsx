import { Link } from 'react-router-dom';
import Logo from './Logo';
import SocialLinks from './SocialLinks';
import { profile } from '../data/profile';
import { scrollToTop } from '../lib/scroll';

const Footer = () => (
  <footer className="footer">
    <div className="wrap">
      <div className="footer-brand"><Logo /><span>{profile.name}<small>{profile.title}</small></span></div>
      <nav aria-label="Footer">
        <Link to="/projects">All games</Link>
        <Link to="/resume">Résumé</Link>
      </nav>
      <SocialLinks />
      <p>© {new Date().getFullYear()} {profile.name}</p>
      <button type="button" className="btn btn-small tb-top" onClick={() => scrollToTop()}>Back to top <span aria-hidden="true">↑</span></button>
    </div>
  </footer>
);

export default Footer;
