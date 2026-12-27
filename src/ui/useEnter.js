import { useLayoutEffect } from 'react';
import { arrive, inWords } from '../lib/arrive';
import { calm } from '../lib/settings';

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
    const moves = [], lines = [];
    let at = delay;
    ref.current.querySelectorAll('[data-in]').forEach((el) => {
      const how = el.dataset.in;
      if (how === 'title') {
        const line = inWords(el), words = line.boxes.map((box, i) => arrive(box, { y: '.42em', seconds: 0.95, delay: at + i * 0.07 }));
        moves.push(...words); lines.push(line);
        words[words.length - 1]?.finished.then(line.back, () => {});
        at += 0.08;
      } else if (how === 'list') {
        [...el.children].forEach((child, i) => moves.push(arrive(child, { x: -14, seconds: 0.6, delay: at + i * 0.035 })));
        at += 0.08;
      } else {
        moves.push(arrive(el, { ...FROM[how], delay: at }));
        at += 0.055;
      }
    });
    return () => { moves.forEach((m) => m.cancel()); lines.forEach((l) => l.back()); };
  }, [ref, delay, when]);
}
