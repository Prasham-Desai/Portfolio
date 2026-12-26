import { profile } from '../data/profile';
import { Link } from 'react-router-dom';
import { RESUME } from '../data/world';
import { GitHubIcon, LinkedInIcon, TabIcon } from './Icons';

/** The two profiles, as gems, and in the top bar the résumé beside them. */
const Socials = ({ resume = false, at = '' }) => (
  <ul className="socials">
    <li><a className="round" href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn (opens in a new tab)" data-hint="LinkedIn, in a new tab" data-cursor="LinkedIn"><LinkedInIcon /></a></li>
    <li><a className="round" href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub (opens in a new tab)" data-hint="GitHub, in a new tab" data-cursor="GitHub"><GitHubIcon /></a></li>
    {resume && <li><Link className="round round-word" to={RESUME.path} aria-current={at === RESUME.path ? 'page' : undefined} data-hint={RESUME.hint}><TabIcon name="resume" /><span>{RESUME.label}</span></Link></li>}
  </ul>
);

export default Socials;
