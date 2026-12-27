/*
 * The size of the picture behind every screen. Phones slide their address bar away while a page scrolls,
 * which changes the height of the window over and over. The picture is measured once for the whole
 * screen, bar or no bar, and keeps that size until the phone is turned, so scrolling never moves it.
 */
import { finePointer } from './settings';

export const sky = { w: 1, h: 1, upright: false };
const watchers = new Set();
export const onSky = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };

const whole = () => {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:0;width:0;height:100vh;height:100lvh;visibility:hidden';
  document.documentElement.appendChild(el);
  const h = el.offsetHeight;
  el.remove();
  return Math.max(h, window.innerHeight);
};
const measure = () => {
  const w = window.innerWidth, h = finePointer() ? window.innerHeight : whole();
  // Same width and nearly the same height on a touch screen: that is a bar sliding, not a new window.
  if (!finePointer() && w === sky.w && Math.abs(window.innerHeight - sky.h) < sky.h * 0.24) return;
  if (w === sky.w && h === sky.h) return;
  Object.assign(sky, { w, h, upright: w / h < 0.8 });
  document.documentElement.style.setProperty('--sky', `${h}px`);
  watchers.forEach((fn) => fn());
};
measure();
window.addEventListener('resize', measure);
