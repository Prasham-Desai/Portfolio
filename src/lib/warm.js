/*
 * Draws every screen once behind the loading moon, too faint to see.
 *
 * The first time a browser meets a new kind of gradient, ring or shadow it has to compile a small graphics program
 * for it, and holds the page still meanwhile. Games do that work while they load, and so does this one: the screens
 * are written out as plain markup (nothing in them runs), shown one after another, and thrown away. The code for the 3D parts
 * is read through as well, which a slower computer would otherwise do in the middle of a page change.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import About from '../screens/About';
import Careers from '../screens/Careers';
import CaseStudy from '../screens/CaseStudy';
import Contact from '../screens/Contact';
import Resume from '../screens/Resume';
import Systems from '../screens/Systems';
import { projects } from '../data/projects';
import { rehearseTree } from './treeScene';

const SCREENS = [['/systems', Systems], ['/about', About], ['/resume', Resume], ['/careers', Careers], ['/contact', Contact], [`/project/${projects[0].id}`, CaseStudy, '/project/:id']];
// Small things that fade by themselves: key hints, diamonds, fine lines. Each is drawn on the page and on a layer of its own.
const BITS = [
  'border-radius:5px;background:linear-gradient(135deg,#fdf4d8,#b89d61)',
  'transform:rotate(45deg);background:linear-gradient(135deg,#fdf4d8,#b89d61)',
  'transform:rotate(45deg);background:#f0e2bf;box-shadow:0 0 0 2px #071219',
  'background:linear-gradient(90deg,color-mix(in srgb,#8cf 60%,#123),color-mix(in srgb,#8cf 30%,transparent))',
].flatMap((css) => ['', 'will-change:transform;'].map((own) => `<i style="position:absolute;left:50%;bottom:40px;width:20px;height:20px;opacity:.5;${own}${css}"></i>`)).join('');
const KEYS = `<div style="position:absolute;left:40%;bottom:12px">${'<kbd class="key" style="opacity:.5">E</kbd> '.repeat(3)}</div>${BITS}`;
const frame = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });

/** Two frames to lay out and hand over, and a little time for the graphics chip to finish. */
const settle = async () => { await frame(); await frame(); await new Promise((r) => { setTimeout(r, 60); }); };

const markup = (at, Screen, path = at) => {
  const say = console.error;
  // React warns, in development only, that effects do not run in plain markup. That is the point here.
  console.error = () => {};
  try { return renderToStaticMarkup(<MemoryRouter initialEntries={[at]}><Routes><Route path={path} element={<Screen practice />} /></Routes></MemoryRouter>); } finally { console.error = say; }
};

/** Draws the screens into `box` one by one. `going` tells whether there is still time. */
export const warm = async (box, going) => {
  for (const [at, Screen, path] of SCREENS) {
    if (!going()) break;
    // The key hints of the bottom bar fade in and out on their own, so a few come along.
    box.innerHTML = markup(at, Screen, path) + KEYS;
    box.querySelector('.tree')?.classList.add('is-warm');
    // Once whole and once half faded, as things are while a screen assembles itself. Long pages: what lies further down as well.
    const fade = (on) => box.querySelectorAll('[data-in], [data-in="list"] > *, [data-rise]').forEach((e) => { e.style.opacity = on ? 0.5 : ''; e.style.transform = on && e.dataset.rise !== undefined ? 'translate3d(0, 12.4px, 0)' : ''; });
    for (let n = 0; n < 5 && going(); n += 1) {
      if (n) { if (box.scrollHeight - box.clientHeight <= box.scrollTop + 60) break; box.scrollTop = n * box.clientHeight * 0.85; }
      fade(false); await settle();
      fade(true); await settle();
    }
    box.scrollTop = 0;
  }
  box.innerHTML = '';
  // On a slow connection this carries on by itself, and nobody waits for it.
  if (going() && !navigator.connection?.saveData) await Promise.race([Promise.all([import('../screens/Play'), import('./toys'), rehearseTree()]).catch(() => {}), new Promise((r) => { setTimeout(r, 1600); })]);
};
