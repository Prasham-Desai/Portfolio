import { device, hint } from '../lib/input';

const KEYS = { ok: ['Enter', 'A'], back: ['Esc', 'B'], prev: ['Q', 'LB'], next: ['E', 'RB'], options: ['O', 'Menu'] };

/** The picture of a key or gamepad button, whichever the visitor is holding. */
export const Key = ({ name }) => {
  const pad = device.useValue() === 'pad';
  return <kbd className={`key ${pad ? 'key-pad' : ''}`}>{KEYS[name][pad ? 1 : 0]}</kbd>;
};

/** The strip along the bottom: what is highlighted, and what each button does. */
const Prompts = ({ back }) => {
  const text = hint.useValue();
  return (
    <div className="prompts" aria-hidden="true">
      <p key={text} className="prompts-hint">{text}</p>
      <ul>
        <li><Key name="ok" /> Select</li>
        {back && <li><Key name="back" /> {back}</li>}
        <li><Key name="options" /> Options</li>
      </ul>
    </div>
  );
};

export default Prompts;
