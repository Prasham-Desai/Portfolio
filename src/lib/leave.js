/*
 * Putting a page's animations away. A page that is going needs no tidying up, which would only hold up the page that
 * comes: its animations are just stopped, a moment later. A page that stays is put back as it was before they start again
 * (React runs every effect twice while developing).
 */
const waiting = new WeakMap();

/** Call this before animating `el`. */
export const fresh = (el) => { const due = waiting.get(el); waiting.delete(el); due?.forEach((d) => d.revert()); };

export const putAway = (el, stop, revert) => {
  const mine = { stop, revert }, due = waiting.get(el) || [];
  due.push(mine); waiting.set(el, due);
  setTimeout(() => {
    if (!waiting.get(el)?.includes(mine)) return;
    waiting.set(el, waiting.get(el).filter((d) => d !== mine));
    (el.isConnected ? revert : stop)();
  }, 0);
};
