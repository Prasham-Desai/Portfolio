import { createStore } from './store';

const KEY = 'pd-options';
const base = { fx: 0.7, music: 0.45, motion: 'full' };
const read = () => {
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return base; }
};

export const settings = createStore(read());
export const setOption = (patch) => {
  const next = { ...settings.get(), ...patch };
  settings.set(next);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
};

/** True when the visitor's system, or the Options menu, asks for less movement. */
export const calm = () => settings.get().motion === 'calm' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const mark = () => { document.documentElement.dataset.motion = calm() ? 'calm' : 'full'; };
mark();
settings.on(mark);
