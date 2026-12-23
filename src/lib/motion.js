import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger, SplitText };

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/**
 * One motion language for every page. Content is visible by default; these only add movement.
 * Keep `once: true` off these triggers: one that kills itself while the page is being measured
 * (arriving already scrolled down) throws inside ScrollTrigger and takes the page down.
 *   data-reveal          rise; also "left", "right", "tilt" and "zoom"
 *   data-stagger         children arrive one by one: "pop", "slide", "grow" or "draw"
 *   .display, .mega      headings wipe in from the left
 *   .screen              opens from an inset card as it arrives, and falls back as it leaves
 *   data-lines   headline lines slide out of a mask
 *   data-clip    image wipes open
 *   data-drift   slow parallax on the child image
 *   data-count   number counts up once
 */
export function useReveals(ref, key) {
  useLayoutEffect(() => {
    if (!ref.current || reducedMotion()) return undefined;
    const ctx = gsap.context((self) => {
      const q = self.selector;

      // On large screens a section is one composition, so its pieces start together when it arrives.
      // Elsewhere each piece waits until it is on screen itself.
      const wide = window.innerWidth > 1000;
      const cue = (el) => {
        const screen = wide && el.closest('.screen');
        return screen ? { trigger: screen, start: 'top 55%' } : { trigger: el, start: 'top 96%' };
      };

      const from = {
        '': { y: 70, scale: 0.96 },
        left: { x: -140, rotationY: 28 },
        right: { x: 140, rotationY: -28 },
        tilt: { y: 120, rotationX: -42, scale: 0.9 },
        zoom: { scale: 0.72, rotationX: 18 },
      };
      Object.entries(from).forEach(([name, vars]) => {
        const els = q(`[data-reveal="${name}"], [data-reveal="true"]`).filter((el) => (el.dataset.reveal === 'true' ? '' : el.dataset.reveal) === name && !el.matches('.display, .mega'));
        if (!els.length) return;
        gsap.set(els, { opacity: 0, transformPerspective: 1100, ...vars });
        const enter = (batch) =>
          gsap.to(batch, { opacity: 1, x: 0, y: 0, scale: 1, rotationX: 0, rotationY: 0, duration: 1.25, ease: 'expo.out', stagger: 0.1, overwrite: true, clearProps: 'transform,opacity' });
        const grouped = new Map();
        els.forEach((el) => {
          const { trigger } = cue(el);
          grouped.set(trigger, [...(grouped.get(trigger) || []), el]);
        });
        grouped.forEach((batch, trigger) => {
          ScrollTrigger.create({ ...cue(batch[0]), trigger, onEnter: () => enter(batch) });
        });
      });

      const kids = {
        pop: [{ opacity: 0, scale: 0.4, y: 50, rotationY: -50, transformPerspective: 900 }, { ease: 'back.out(1.5)', duration: 0.8, stagger: 0.045 }],
        slide: [{ opacity: 0, x: 120 }, { ease: 'expo.out', duration: 1.1, stagger: 0.1 }],
        grow: [{ yPercent: 125 }, { ease: 'back.out(1.1)', duration: 1.1, stagger: 0.13 }],
        draw: [{ opacity: 0, x: -50, scale: 0.9 }, { ease: 'back.out(1.6)', duration: 0.7, stagger: 0.12, delay: 0.35 }],
      };
      q('[data-stagger]').forEach((el) => {
        const [vars, how] = kids[el.dataset.stagger];
        const items = [...el.children];
        gsap.set(items, vars);
        ScrollTrigger.create({
          ...cue(el),
          onEnter: () => gsap.to(items, { opacity: 1, x: 0, y: 0, yPercent: 0, scale: 1, rotationY: 0, ...how, overwrite: true, clearProps: 'transform,opacity' }),
        });
      });

      // Headings only wipe: a second tween on the same element would cancel this one halfway.
      q('.display, .mega').forEach((el) => {
        gsap.fromTo(el, { clipPath: 'inset(-10% 100% -25% 0%)', x: -60, skewX: 8 }, {
          clipPath: 'inset(-10% -5% -25% 0%)', x: 0, skewX: 0, duration: 1.3, ease: 'expo.out', delay: 0.1, clearProps: 'clipPath,transform',
          scrollTrigger: cue(el),
        });
      });

      // On phones the career line fills as you scroll past it.
      if (!wide) {
        q('.entries').forEach((el) => {
          gsap.fromTo(el, { '--fill': 0 }, { '--fill': 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 70%', end: 'bottom 70%', scrub: 0.4 } });
        });
      }

      // Section to section: the next one opens out of a card while the last one sinks away.
      if (wide) {
        const screens = q('.screen');
        screens.forEach((el, i) => {
          if (i > 0) {
            gsap.fromTo(el, { clipPath: 'inset(9% 7% 0% 7% round 48px)' }, {
              clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
              scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 12%', scrub: true },
            });
          }
          const inner = el.querySelector(':scope > .wrap');
          if (inner && (screens.length === 1 || i < screens.length - 1)) {
            gsap.fromTo(inner, { yPercent: 0, scale: 1, opacity: 1 }, {
              yPercent: 16, scale: 0.88, opacity: 0.1, ease: 'none', immediateRender: false,
              scrollTrigger: { trigger: el, start: 'bottom 86%', end: 'bottom 5%', scrub: true },
            });
          }
        });
      }

      q('[data-lines]').forEach((el) => {
        SplitText.create(el, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'split-line',
          autoSplit: true,
          onSplit: (split) =>
            gsap.from(split.lines, {
              yPercent: 112,
              duration: 1.1,
              ease: 'expo.out',
              stagger: 0.09,
              scrollTrigger: { trigger: el, start: 'top 90%' },
            }),
        });
      });

      q('[data-clip]').forEach((el) => {
        const img = el.querySelector('img');
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%' } });
        tl.fromTo(el, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut', clearProps: 'clipPath' });
        if (img) tl.from(img, { scale: 1.18, duration: 1.6, ease: 'expo.out', clearProps: 'transform' }, 0.1);
      });

      q('[data-drift]').forEach((el) => {
        const img = el.querySelector('img');
        if (!img) return;
        gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      q('[data-count]').forEach((el) => {
        const end = Number(el.dataset.count);
        const state = { v: 0 };
        el.textContent = '0';
        gsap.to(state, {
          v: end,
          duration: 1.8,
          ease: 'power3.out',
          onUpdate: () => { el.textContent = Math.round(state.v); },
          scrollTrigger: cue(el),
        });
      });
    }, ref);

    return () => ctx.revert();
  }, [ref, key]);
}

/** Pulls an element a little toward the pointer. Fine pointers only. */
export function useMagnetic(ref, strength = 0.28) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !finePointer()) return undefined;
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    const move = (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * strength);
      y((e.clientY - (r.top + r.height / 2)) * strength);
    };
    const leave = () => { x(0); y(0); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.set(el, { clearProps: 'transform' });
    };
  }, [ref, strength]);
}
