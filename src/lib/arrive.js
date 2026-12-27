/*
 * Arrivals: something starts a little way off and see-through, and comes to rest in its place. The whole movement is handed
 * to the browser at once, which plays it apart from the page, so it stays even while the page is busy building the rest.
 */
import { gsap } from 'gsap';

const curves = {};
/** One of gsap's curves, in the browser's own words. */
const curve = (name) => {
  if (!curves[name]) {
    const at = gsap.parseEase(name), exact = window.CSS?.supports?.('animation-timing-function', 'linear(0, 1)');
    curves[name] = exact ? `linear(${Array.from({ length: 61 }, (_, i) => at(i / 60).toFixed(4)).join(', ')})` : 'cubic-bezier(.16, 1, .3, 1)';
  }
  return curves[name];
};

/** `x` and `y` may be numbers of pixels or CSS lengths. Until its turn comes the element waits where it starts. */
export const arrive = (el, { x = 0, y = 0, scale = 1, seconds = 0.8, delay = 0 } = {}) => {
  const px = (v) => (typeof v === 'number' ? `${v}px` : v), from = { opacity: 0, offset: 0 };
  if (x || y) from.translate = `${px(x)} ${px(y)}`;
  if (scale !== 1) from.scale = String(scale);
  return el.animate([from], { duration: seconds * 1000, delay: delay * 1000, easing: curve('expo.out'), fill: 'backwards' });
};

/** Puts every word of a line in a box of its own. Returns the boxes, and what puts the line back as it was. */
export const inWords = (el) => {
  const boxes = [], swaps = [];
  [...el.childNodes].forEach((node) => {
    if (node.nodeType !== 3 || !node.data.trim()) return;
    const parts = node.data.split(/(\s+)/).filter(Boolean).map((bit) => {
      if (!bit.trim()) return document.createTextNode(' ');
      const box = document.createElement('div');
      box.className = 'wd'; box.style.cssText = 'position: relative; display: inline-block;'; box.textContent = bit;
      boxes.push(box);
      return box;
    });
    node.replaceWith(...parts); swaps.push([node, parts]);
  });
  return { boxes, back: () => swaps.splice(0).forEach(([node, parts]) => { parts[0].replaceWith(node); parts.slice(1).forEach((p) => p.remove()); }) };
};
