/*
 * Watches things come up over a line across the window, `line` being its height as a share of the window's. The browser
 * does the watching, so it costs nothing while the page scrolls.
 */
const FAR = 100000;

/** Calls `on` once for every element whose top has come above the line. `hang` is how far below its place it still is, in pixels. */
export const above = (els, line, on, hang = 0) => {
  if (!els.length) return () => {};
  const left = new Set(els);
  let eye = null, t = 0;
  const look = () => {
    eye?.disconnect();
    eye = new IntersectionObserver((seen) => seen.forEach((e) => { if (!e.isIntersecting || !left.delete(e.target)) return; eye.unobserve(e.target); on(e.target); }), { rootMargin: `${FAR}px 0px ${Math.round(hang - (1 - line) * window.innerHeight)}px 0px` });
    left.forEach((el) => eye.observe(el));
  };
  const again = () => { clearTimeout(t); t = setTimeout(() => left.size && look(), 160); };
  look();
  window.addEventListener('resize', again);
  return () => { clearTimeout(t); eye.disconnect(); window.removeEventListener('resize', again); };
};

/** Says which of the elements lies across the line, and when the first of them has gone back below it (-1). */
export const across = (els, line, on) => {
  if (!els.length) return () => {};
  const foot = `${-(1 - line) * 100}%`;
  let begun = false;
  const eye = new IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) on(els.indexOf(e.target)); }), { rootMargin: `${-line * 100}% 0px ${foot} 0px` });
  const top = new IntersectionObserver(([e]) => { if (e.isIntersecting) begun = true; else if (begun) { begun = false; on(-1); } }, { rootMargin: `${FAR}px 0px ${foot} 0px` });
  els.forEach((el) => eye.observe(el)); top.observe(els[0]);
  return () => { eye.disconnect(); top.disconnect(); };
};
