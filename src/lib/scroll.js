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

let settling = [];
const stopSettling = () => { settling.forEach(clearTimeout); settling = []; };
if (typeof window !== 'undefined') ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => window.addEventListener(e, stopSettling, { passive: true }));

export function scrollToTop(immediate = false) {
  stopSettling();
  if (lenis) lenis.scrollTo(0, { immediate, force: true });
  else window.scrollTo({ top: 0, behavior: immediate || reducedMotion() ? 'auto' : 'smooth' });
}

const topOf = (el) => {
  // Full-screen sections already leave room for the nav bar; anything else lands just below it.
  const nav = el.classList.contains('screen') ? 0 : document.querySelector('.nav')?.offsetHeight || 64;
  // Layout position, not getBoundingClientRect: a section still waiting to animate in is shifted by a transform.
  let y = 0;
  for (let node = el; node; node = node.offsetParent) y += node.offsetTop;
  const gap = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  return Math.max(0, y - nav - gap);
};

export function scrollToId(id, { immediate = false } = {}) {
  const el = document.getElementById(id);
  if (!el) return false;
  const top = topOf(el);
  // Lenis measures the page lazily; a new route would otherwise clamp to the old height.
  if (lenis) { lenis.resize(); lenis.scrollTo(top, { immediate, force: true }); }
  else window.scrollTo({ top, behavior: immediate || reducedMotion() ? 'auto' : 'smooth' });
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  // Pictures and fonts can still change the height above. Land again unless the visitor has moved on.
  stopSettling();
  settling = [1100, 2200, 3600].map((ms) => setTimeout(() => {
    const goal = topOf(el);
    if (!el.isConnected || Math.abs(window.scrollY - goal) < 3) return;
    if (lenis) { lenis.resize(); lenis.scrollTo(goal, { immediate: true, force: true }); }
    else window.scrollTo({ top: goal, behavior: 'auto' });
  }, ms));
  return true;
}

export function lockScroll(locked) {
  document.documentElement.classList.toggle('is-locked', locked);
  if (lenis) lenis[locked ? 'stop' : 'start']();
}
