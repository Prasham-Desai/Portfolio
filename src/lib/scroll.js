import Lenis from 'lenis';
import { gsap } from 'gsap';
import { calm, finePointer } from './settings';

let lenis = null;

/** Smooth wheel scrolling on desktop only; touch and reduced motion keep native scrolling. */
export function startSmoothScroll() {
  // After a frame that took too long, animations carry on from where they were instead of leaping ahead.
  gsap.ticker.lagSmoothing(120, 33);
  if (calm() || !finePointer()) return () => {};
  lenis = new Lenis({ lerp: 0.12 });
  const tick = (time) => lenis && lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  return () => { gsap.ticker.remove(tick); lenis.destroy(); lenis = null; };
}

export function scrollToTop(immediate = false) {
  if (lenis) { lenis.resize(); lenis.scrollTo(0, { immediate, force: true }); } else window.scrollTo({ top: 0, behavior: immediate || calm() ? 'auto' : 'smooth' });
}

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  let y = 0;
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
  const top = Math.max(0, y - (document.querySelector('.bar')?.offsetHeight || 64) - 28);
  if (lenis) { lenis.resize(); lenis.scrollTo(top, { force: true }); } else window.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' });
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  return true;
}

export function lockScroll(locked) {
  document.documentElement.classList.toggle('is-locked', locked);
  if (lenis) lenis[locked ? 'stop' : 'start']();
}
