import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { RESUME, TABS } from '../data/world';
import { onBack } from '../lib/input';
import { SoundIcon, GearIcon, TabIcon } from './Icons';

/** What the dock's More button opens: it holds every place the dock itself does not name. */
export const MORE = [TABS[1], TABS[2], TABS[5], { ...RESUME, icon: 'resume' }];

/** Phones: a sheet that rises from behind the dock. */
const More = ({ open, at, muted, onMute, onOptions, onClose }) => {
  const sheet = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    sheet.current.focus({ preventScroll: true });
    // The page under the sheet cannot be reached until it closes.
    const page = document.getElementById('main'), stop = onBack(onClose);
    page.inert = true;
    return () => { page.inert = false; stop(); };
  }, [open, onClose]);
  return (
    <>
      <div className={`more-shade ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <div ref={sheet} id="more" className={`more ${open ? 'is-open' : ''}`} role="dialog" tabIndex={-1} aria-label="More places" inert={open ? undefined : ''}>
        <ul data-sfx="tab">
          {MORE.map((t) => <li key={t.path}><Link to={t.path} aria-current={t.path === at ? 'page' : undefined} onClick={onClose}><i><TabIcon name={t.icon} /></i>{t.label}</Link></li>)}
        </ul>
        <div className="more-end" data-sfx="toggle">
          <button type="button" aria-pressed={!muted} onClick={onMute}><SoundIcon off={muted} />{muted ? 'Sound is off' : 'Sound is on'}</button>
          <button type="button" data-sfx="select" onClick={() => { onClose(); onOptions(); }}><GearIcon />Options</button>
        </div>
      </div>
    </>
  );
};

export default More;
