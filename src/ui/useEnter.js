import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { calm } from '../lib/settings';

gsap.registerPlugin(SplitText);

const FROM = {
  up: { y: 18 }, down: { y: -14 }, left: { x: -26 }, right: { x: 26 }, zoom: { scale: 0.97 }, fade: {},
};

/**
 * How a screen assembles itself. Mark elements with data-in="up|down|left|right|zoom|fade|title|list";
 * they arrive in document order. "title" arrives word by word, "list" staggers its children.
 * Only position and opacity move, so the graphics chip does all the work.
 */
export default function useEnter(ref, { delay = 0.05, when = true } = {}) {
  useLayoutEffect(() => {
    if (!ref.current || !when || calm()) return undefined;
    const splits = [];
    const ctx = gsap.context((self) => {
      const tl = gsap.timeline({ delay, defaults: { ease: 'expo.out', duration: 0.8, force3D: true } });
      const clear = { clearProps: 'transform,opacity' };
      let at = 0;
      self.selector('[data-in]').forEach((el) => {
        const how = el.dataset.in;
        if (how === 'title') {
          const s = SplitText.create(el, { type: 'words', wordsClass: 'wd', aria: 'none' });
          splits.push(s);
          tl.from(s.words, { opacity: 0, y: '0.42em', duration: 0.95, stagger: 0.07, onComplete: () => s.revert() }, at);
          at += 0.08;
        } else if (how === 'list') {
          tl.from(el.children, { opacity: 0, x: -14, duration: 0.6, stagger: 0.035, ...clear }, at);
          at += 0.08;
        } else {
          tl.from(el, { opacity: 0, ...FROM[how], ...clear }, at);
          at += 0.055;
        }
      });
    }, ref);
    return () => { ctx.revert(); splits.forEach((s) => s.revert()); };
  }, [ref, delay, when]);
}
