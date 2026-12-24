import { getProjectById } from './projects';
import { getMedia } from './projectAssets';

const all = [
  { id: 'overview', label: 'Brief' },
  { id: 'systems', label: 'Systems' },
  { id: 'gallery', label: 'Captures' },
  { id: 'tech-stack', label: 'Engineering' },
  { id: 'outcome', label: 'Results' },
];

/** Sections of a case study, for the navigation bar. Null when the project does not exist. */
export const chaptersOf = (id) => {
  if (!getProjectById(id)) return null;
  return all.filter((c) => c.id !== 'gallery' || getMedia(id).shots.length);
};
