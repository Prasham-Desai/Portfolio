import { Link } from 'react-router-dom';
import { profile } from '../data/profile';
import { GitHubIcon, LinkedInIcon, ResumeIcon } from './SocialIcons';

/** LinkedIn, GitHub and résumé as their logos. `size` is "bar" (navbar, footer) or "big" (contact). */
const SocialLinks = ({ size = 'bar' }) => (
  <ul className={`social social-${size}`}>
    <li><a className="is-linkedin" href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" data-tilt><LinkedInIcon /></a>{size === 'big' && <span aria-hidden="true">LinkedIn</span>}</li>
    <li><a className="is-github" href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" data-tilt><GitHubIcon /></a>{size === 'big' && <span aria-hidden="true">GitHub</span>}</li>
    <li><Link className="is-resume" to="/resume" aria-label="Résumé" title="Résumé" data-tilt><ResumeIcon /></Link>{size === 'big' && <span aria-hidden="true">Résumé</span>}</li>
  </ul>
);

export default SocialLinks;
