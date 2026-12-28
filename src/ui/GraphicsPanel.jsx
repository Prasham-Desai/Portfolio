import { useEffect, useRef, useState } from 'react';
import { gpu } from '../lib/gpu';
import { play } from '../lib/sound';
import { CheckIcon, CopyIcon } from './Icons';

/** One line that says whether the graphics chip is drawing the site. It opens the panel below. */
export const GraphicsChip = ({ onClick, className = '' }) => {
  const g = gpu();
  return (
    <button type="button" className={`chip ${g.on ? '' : 'is-off'} ${className}`} onClick={onClick}>
      <i aria-hidden="true" /><span>{g.on ? `Graphics acceleration is on${g.name ? `: ${g.name}` : ''}` : 'Graphics acceleration is off. See how to turn it on'}</span>
    </button>
  );
};

/** What to switch on for the best picture, written for the visitor's own browser. */
const GraphicsPanel = ({ onClose }) => {
  const g = gpu(), box = useRef(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { box.current?.querySelector('[data-first]')?.focus({ preventScroll: true }); }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(g.browser.page); setCopied(true); play('toggle'); setTimeout(() => setCopied(false), 2200); } catch { /* the address is on screen to copy by hand */ }
  };
  return (
    <div ref={box} className="boot-gpu plate" role="dialog" aria-modal="true" aria-labelledby="gpu-h" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); } }}>
      <h2 id="gpu-h">{g.on ? 'Your picture is set' : 'Turn on graphics acceleration'}</h2>
      {g.on
        ? <p>Graphics acceleration is on{g.name && <>, and <b>{g.name}</b> is drawing this site</>}. {g.small ? 'If this computer also has a gaming graphics card, give it to the browser for an even smoother picture:' : 'If it ever feels slow, check that the switch below is still on.'}</p>
        : <p>This world is made for your graphics card, but {g.browser.name} is drawing it without one, so it will be slow. The switch takes a minute:</p>}
      {g.on && g.small
        ? <ol><li>Open Windows Settings, then System, Display, Graphics.</li><li>Choose {g.browser.name} in the list, or add it.</li><li>Set its GPU preference to High performance, then restart {g.browser.name}.</li></ol>
        : <ol>{g.browser.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
      {g.browser.page && !(g.on && g.small) && (
        <div className="boot-copy">
          <code>{g.browser.page}</code>
          <button type="button" className="round" aria-label="Copy the address" data-sfx="none" onClick={copy}>{copied ? <CheckIcon /> : <CopyIcon />}</button>
          <span className="sr" role="status">{copied ? 'Address copied' : ''}</span>
        </div>
      )}
      {!g.on && g.windows && !!g.browser.page && g.browser.name !== 'Firefox' && <p className="boot-also">Already on? Right-click the shortcut you open {g.browser.name} with, choose Properties, and delete <code>--disable-gpu</code> from Target if it is there.</p>}
      <div className="row"><button type="button" className="btn btn-main" data-first data-sfx="back" onClick={onClose}>{g.on ? 'Done' : 'Continue without it'}</button></div>
    </div>
  );
};

export default GraphicsPanel;
