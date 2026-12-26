/** Small things the site remembers between visits, such as a save file would. */
const slot = (key) => ({
  get: () => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set: (value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
});

export const lastGame = slot('pd-last-game');
export const bestTimes = slot('pd-garden');
