// Web-sized artwork lives in src/media/<project-id>/ (see scripts/optimize-media.py).
// media.json carries intrinsic sizes so images never shift the layout.
import manifest from './media.json';

const ctx = require.context('../media', true, /\.webp$/);
const url = (path) => ctx(`./${path}`);

export const portrait = url('portrait.webp');

export const getMedia = (id) => {
  const entry = manifest[id];
  if (!entry) return null;
  const image = (name, [width, height]) => ({ src: url(`${id}/${name}.webp`), width, height });
  return {
    key: image('key', entry.key),
    cover: image('cover', entry.cover),
    icon: image('icon', entry.icon),
    shots: entry.shots.map((size, i) => {
      const n = String(i + 1).padStart(2, '0');
      return { ...image(`shot-${n}`, size), thumb: url(`${id}/thumb-${n}.webp`), portrait: size[1] > size[0] };
    }),
  };
};
