import { useSyncExternalStore } from 'react';

/** A value outside React that components can read with `useValue()`. */
export const createStore = (value) => {
  const subs = new Set();
  const on = (f) => { subs.add(f); return () => subs.delete(f); };
  const get = () => value;
  const useValue = () => useSyncExternalStore(on, get, get);
  return {
    get,
    set: (next) => { if (next !== value) { value = next; subs.forEach((f) => f(value)); } },
    on,
    useValue,
  };
};
