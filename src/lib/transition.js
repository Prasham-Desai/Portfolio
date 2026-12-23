// Lets any component leave a page through the block wipe (components/PageTransition.jsx).
let runner = null;
export const setRunner = (fn) => { runner = fn; };
export const transitionTo = (path, navigate) => (runner ? runner(path) : navigate(path));
