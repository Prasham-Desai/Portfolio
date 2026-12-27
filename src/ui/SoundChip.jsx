import { useState } from 'react';
import { settings, setOption } from '../lib/settings';
import { play, unlock } from '../lib/sound';
import { SoundIcon } from './Icons';

/** Asks for the sound. Pressing it switches the sound on and plays something, so the volume can be set by ear. */
const SoundChip = () => {
  const { fx, music } = settings.useValue();
  const [heard, setHeard] = useState(false);
  const off = !fx && !music;
  const hear = () => {
    unlock();
    if (off) setOption({ fx: 0.7, music: 0.45 });
    setHeard(true);
    setTimeout(() => play('success'), 60);
  };
  return (
    <button type="button" className={`chip chip-sound ${off ? 'is-off' : heard ? 'is-heard' : ''}`} data-sfx="none" onClick={hear}>
      <SoundIcon off={off} /><span>{heard && !off ? 'Sound is on. Press to hear it again' : 'Turn on your sound for the best experience'}</span>
    </button>
  );
};

export default SoundChip;
