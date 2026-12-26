// Lets any component change screen through the ripple or the ink (ui/Wipe.jsx).
let runner = null;
export const setRunner = (fn) => { runner = fn; };
export const goTo = (path, navigate) => (runner ? runner(path) : navigate(path));
