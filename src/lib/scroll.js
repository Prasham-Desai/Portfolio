import Lenis from 'lenis';
import { gsap, ScrollTrigger, reducedMotion, finePointer } from './motion';

let lenis = null;

/** Smooth wheel scrolling on desktop only; touch and reduced-motion keep native scrolling. */
export function startSmoothScroll() {
  if (reducedMotion() || !finePointer()) return () => {};
  lenis = new Lenis({ lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time) => lenis && lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
    lenis = null;
  };
}

export function scrollToTop(immediate = false) {
  if (lenis) lenis.scrollTo(0, { immediate, force: true });
  else window.scrollTo({ top: 0, behavior: immediate || reducedMotion() ? 'auto' : 'smooth' });
}

export function scrollToId(id, { immediate = false } = {}) {
  const el = document.getElementById(id);
  if (!el) return false;
  // Full-screen sections already leave room for the nav bar; anything else lands just below it.
  const nav = el.classList.contains('screen') ? 0 : document.querySelector('.nav')?.offsetHeight || 64;
  const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - nav);
  // Lenis measures the page lazily; a new route would otherwise clamp to the old height.
  if (lenis) { lenis.resize(); lenis.scrollTo(top, { immediate, force: true }); }
  else window.scrollTo({ top, behavior: immediate || reducedMotion() ? 'auto' : 'smooth' });
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  return true;
}

export function lockScroll(locked) {
  document.documentElement.classList.toggle('is-locked', locked);
  if (lenis) lenis[locked ? 'stop' : 'start']();
}
