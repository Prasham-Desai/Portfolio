/*
 * Long work done a little at a time, so that a slower computer can keep drawing in between. Nothing here makes an
 * animation shorter or simpler: it only keeps other work out of its way.
 */
const line = [], door = new MessageChannel();
door.port1.onmessage = () => line.shift()?.();
/** Lets the browser draw and answer the visitor, then carries on. */
export const breath = () => new Promise((r) => { line.push(r); door.port2.postMessage(0); });
/** Waits for the next picture. In a hidden tab, where there is none, a moment instead. */
export const frame = () => new Promise((r) => { let t = 0; const go = () => { clearTimeout(t); r(); }; t = setTimeout(go, 120); requestAnimationFrame(() => setTimeout(go, 0)); });

/** Runs a generator to its end, without a pause. */
export const atOnce = (work) => { let s = work.next(); while (!s.done) s = work.next(); return s.value; };
/** Runs a generator in pieces of about `ms`. `rest` is what happens between two of them; `going` can call it off. */
export const inPieces = async (work, { ms = 7, rest = breath, going = () => true } = {}) => {
  let t = performance.now();
  for (let s = work.next(); ; s = work.next()) {
    if (s.done) return s.value;
    if (performance.now() - t > ms) { await rest(); if (!going()) return undefined; t = performance.now(); }
  }
};

let moved = 0;
['scroll', 'wheel', 'touchmove'].forEach((n) => window.addEventListener(n, () => { moved = performance.now(); }, { passive: true, capture: true }));
/** Waits until the page has stopped scrolling, though never longer than `most`. */
export const still = async (most = 1500) => { const from = performance.now(); while (performance.now() - moved < 140 && performance.now() - from < most) await new Promise((r) => { setTimeout(r, 60); }); };
