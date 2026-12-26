import { useEffect, useRef, useState } from 'react';
import { settings, setOption } from '../lib/settings';
import { play, unlock } from '../lib/sound';
import { getWorld } from '../lib/world';
import { CloseIcon } from './Icons';
import { lockScroll } from '../lib/scroll';
import GraphicsPanel, { GraphicsChip } from './GraphicsPanel';

const Slider = ({ id, label, value, onChange }) => (
  <div className="opt">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="range" min="0" max="1" step="0.05" value={value} style={{ '--v': value }} aria-valuetext={`${Math.round(value * 100)}%`} onChange={(e) => onChange(Number(e.target.value))} data-sfx="none" />
    <output>{Math.round(value * 100)}</output>
  </div>
);

const CONTROLS = [
  ['Move the highlight', 'Arrow keys', 'D-pad or left stick'],
  ['Select', 'Enter', 'A'],
  ['Back', 'Esc', 'B'],
  ['Previous or next tab', 'Q / E', 'LB / RB'],
  ['Scroll', 'Wheel or arrows', 'Right stick'],
  ['Options', 'O', 'Menu'],
];

const Options = ({ onClose }) => {
  const dialog = useRef(null);
  const now = settings.useValue();
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [panel, setPanel] = useState(false);

  useEffect(() => {
    const el = dialog.current, opener = document.activeElement;
    if (!el.open) el.showModal();
    lockScroll(true);
    const onFull = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFull);
    return () => { lockScroll(false); document.removeEventListener('fullscreenchange', onFull); opener?.focus?.({ preventScroll: true }); };
  }, []);

  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  const motion = (m) => { setOption({ motion: m }); getWorld()?.wake(); };

  return (
    <dialog ref={dialog} className="options" aria-labelledby="options-title" onClose={onClose} onCancel={() => play('back')} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }} data-lenis-prevent>
      <div className="options-in plate">
        <header>
          <h2 id="options-title">Options</h2>
          <button type="button" className="round" aria-label="Close options" data-sfx="back" onClick={() => dialog.current.close()}><CloseIcon /></button>
        </header>
        <Slider id="o-fx" label="Menu sounds" value={now.fx} onChange={(fx) => { unlock(); setOption({ fx }); play('toggle'); }} />
        <Slider id="o-music" label="Ambience" value={now.music} onChange={(music) => { unlock(); setOption({ music }); }} />
        <div className="opt">
          <span id="o-motion">Motion</span>
          <div className="seg" role="group" aria-labelledby="o-motion" data-sfx="toggle">
            <button type="button" aria-pressed={now.motion === 'full'} onClick={() => motion('full')}>Full</button>
            <button type="button" aria-pressed={now.motion === 'calm'} onClick={() => motion('calm')}>Reduced</button>
          </div>
        </div>
        <div className="opt"><span>Graphics</span><GraphicsChip className="opt-gpu" onClick={() => setPanel(true)} /></div>
        {document.fullscreenEnabled && (
          <div className="opt">
            <span id="o-full">Fullscreen</span>
            <div className="seg" role="group" aria-labelledby="o-full" data-sfx="toggle">
              <button type="button" aria-pressed={full} onClick={() => !full && toggleFull()}>On</button>
              <button type="button" aria-pressed={!full} onClick={() => full && toggleFull()}>Off</button>
            </div>
          </div>
        )}
        <table className="controls">
          <thead><tr><th scope="col">Controls</th><th scope="col">Keyboard</th><th scope="col">Gamepad</th></tr></thead>
          <tbody>{CONTROLS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody>
        </table>
      </div>
      {panel && <GraphicsPanel onClose={() => setPanel(false)} />}
    </dialog>
  );
};

export default Options;
