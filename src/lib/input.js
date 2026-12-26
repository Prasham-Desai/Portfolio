/*
 * One place for mouse, touch, keyboard and gamepad. It moves focus around the screen in the
 * direction pressed, tells the interface which prompts to show, and gives every control its sound.
 */
import { createStore } from './store';
import { play, unlock } from './sound';

export const device = createStore(window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse');
export const hint = createStore('');
device.on((d) => { document.documentElement.dataset.input = d; });
document.documentElement.dataset.input = device.get();

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
const backs = [];
/** Register what Escape (or B on a gamepad) does. The latest one wins. */
export const onBack = (fn) => { backs.push(fn); return () => { const i = backs.lastIndexOf(fn); if (i >= 0) backs.splice(i, 1); }; };
let shoulder = () => {};
export const onShoulder = (fn) => { shoulder = fn; return () => { shoulder = () => {}; }; };
/** While something is claimed (the game), the gamepad goes to it instead of the menus. */
let claimed = null;
export const claimPad = (fn) => { claimed = fn; return () => { if (claimed === fn) claimed = null; }; };
let openOptions = () => {};
export const onOptions = (fn) => { openOptions = fn; };

const typing = (el) => el && (el.isContentEditable || el.matches?.('textarea, select, input:not([type="radio"]):not([type="checkbox"]):not([type="range"])'));
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]'); };

const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const move = (dir) => {
  const scope = document.querySelector('dialog[open]') || document.body;
  const list = [...scope.querySelectorAll(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && !el.closest('.skip') && visible(el));
  const from = document.activeElement;
  if (!list.includes(from)) {
    (list.find((el) => el.matches('[data-first]')) || list.find((el) => el.closest('#main')) || list[0])?.focus();
    return true;
  }
  const a = from.getBoundingClientRect(), [dx, dy] = DIR[dir];
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, score = Infinity;
  list.forEach((el) => {
    if (el === from) return;
    const b = el.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay;
    const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : (dy > 0 ? b.top - a.bottom : a.top - b.bottom);
    if (ahead < -Math.min(dx ? b.width : b.height, dx ? a.width : a.height) * 0.45 || x * dx + y * dy <= 1) return;
    // Overlap across the direction of travel beats a nearer control off to one side.
    const side = dx ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
    const s = Math.max(0, ahead) + side * 3 + Math.abs(dx ? y : x) * 0.35;
    if (s < score) { score = s; best = el; }
  });
  if (!best) return false;
  best.focus();
  best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
};

const back = () => { const fn = backs[backs.length - 1]; if (fn) { play('back'); fn(); } };
const documentPage = () => document.querySelector('[data-document]') && !document.querySelector('dialog[open]');

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  unlock();
  if (e.key !== 'Shift') device.set('key');
  if (e.defaultPrevented) return;
  if (document.querySelector('.boot')) return; // the loading screen takes the first key
  const el = document.activeElement;
  if (e.key === 'Escape') { if (!document.querySelector('dialog[open]')) { e.preventDefault(); if (typing(el)) el.blur(); else back(); } return; }
  if (typing(el)) return;
  const k = e.key.toLowerCase();
  if (k === 'q' || k === 'e') { if (!document.querySelector('dialog[open]')) shoulder(k === 'q' ? -1 : 1); return; }
  if (k === 'o') { openOptions(); return; }
  if (!e.key.startsWith('Arrow') || el?.matches?.('input[type="range"], input[type="radio"], [role="tab"]')) return;
  const dir = e.key.slice(5).toLowerCase();
  // On long pages the arrows keep scrolling, as they do everywhere else.
  if (documentPage() && (dir === 'up' || dir === 'down')) return;
  if (move(dir)) e.preventDefault();
});
window.addEventListener('pointerdown', (e) => { unlock(); device.set(e.pointerType === 'touch' ? 'touch' : 'mouse'); }, { passive: true, capture: true });
window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) device.set('mouse'); }, { passive: true });

// ------------------------------------------------------------------ sound and hints for every control
let over = null;
const control = (t) => t.closest?.('a[href], button, label, [data-sfx], input[type="range"]');
const describe = (el) => hint.set(el?.closest?.('[data-hint]')?.dataset.hint || '');
document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const el = control(e.target);
  if (el !== over) { over = el; if (el && !el.disabled) play(el.dataset.hover || 'hover'); describe(el); }
  // In menus the highlight follows the pointer, as it would in a game.
  const item = e.target.closest?.('[data-follow]');
  if (item && document.activeElement !== item && device.get() === 'mouse') item.focus({ preventScroll: true });
});
document.addEventListener('focusin', (e) => {
  describe(e.target);
  if (device.get() === 'key' || device.get() === 'pad') play(e.target.dataset?.hover || 'hover');
});
document.addEventListener('click', (e) => {
  const el = control(e.target);
  if (!el || el.disabled) return;
  const name = el.closest('[data-sfx]')?.dataset.sfx || 'select';
  if (name !== 'none') play(name);
  if (device.get() === 'touch') navigator.vibrate?.(8);
}, true);

// ------------------------------------------------------------------ gamepad
let held = {}, polling = false;
const press = (id, down, fn, repeat) => {
  const now = performance.now(), h = held[id];
  if (!down) { delete held[id]; return; }
  if (!h) { held[id] = now + 380; fn(); } else if (repeat && now > h) { held[id] = now + 110; fn(); }
};
const poll = () => {
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!pad) { polling = false; return; }
  const b = (i) => pad.buttons[i]?.pressed, [x = 0, y = 0, , ry = 0] = pad.axes;
  if (pad.buttons.some((q) => q.pressed) || Math.abs(x) > 0.5 || Math.abs(y) > 0.5) device.set('pad');
  if (claimed && !document.querySelector('dialog[open]')) { claimed({ x: b(14) ? -1 : b(15) ? 1 : x, y: b(12) ? -1 : b(13) ? 1 : y, button: b }); requestAnimationFrame(poll); return; }
  [['up', b(12) || y < -0.55], ['down', b(13) || y > 0.55], ['left', b(14) || x < -0.55], ['right', b(15) || x > 0.55]].forEach(([d, on]) => press(d, on, () => {
    if (documentPage() && (d === 'up' || d === 'down') && !move(d)) window.scrollBy({ top: d === 'up' ? -260 : 260, behavior: 'smooth' }); else if (!documentPage()) move(d); else if (d === 'left' || d === 'right') move(d);
  }, true));
  press('a', b(0), () => { window.dispatchEvent(new Event('pad-start')); document.activeElement?.click?.(); });
  press('b', b(1), () => { const d = document.querySelector('dialog[open]'); if (d) d.close(); else back(); });
  press('l', b(4), () => shoulder(-1));
  press('r', b(5), () => shoulder(1));
  press('s', b(9), () => { window.dispatchEvent(new Event('pad-start')); openOptions(); });
  if (Math.abs(ry) > 0.15) window.scrollBy(0, ry * 26);
  requestAnimationFrame(poll);
};
const wake = () => { if (!polling) { polling = true; requestAnimationFrame(poll); } };
window.addEventListener('gamepadconnected', wake);
