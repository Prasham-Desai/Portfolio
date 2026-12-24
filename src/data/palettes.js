import { useEffect, useState } from 'react';
import { site } from './palette';

// Colour sets to compare on the real pages. The site opens with the first one (also written in styles/skin.css).
export const palettes = [
  { id: 'cobalt', name: 'Cobalt & butter',
    css: { ink: '#0a1733', soft: '#33415f', hi: '10 23 51', cream: '#faf7ee', sky: '#cbdff2', deep: '#113c9c', 'deep-2': '#0a1733', panel: '#f7ecbb', 'panel-accent': '#113c9c', accent: '#1746b4', butter: '#f9e79a', 'on-deep': '#dbe7fa', step: '#f7ecbb', cta: '#f9e79a', 'lv-floor': '#8db8e6', 'lv-floor-b': '#6f9fd6', 'lv-floor-line': '#d9e9fa', 'lv-seen': '#cfe5fb', 'lv-goal': '#ff7fa3' },
    site: { ink: '#0a1733', deep: '#113c9c', mid: '#2f6fd0', glow: '#f7ecbb', accent: '#f9e79a', ice: '#eef5ff' } },
  { id: 'burgundy', name: 'Ice blue & burgundy',
    css: { ink: '#2a0c17', soft: '#5b3a45', hi: '42 12 23', cream: '#f8f3ec', sky: '#c4dced', deep: '#5a1128', 'deep-2': '#5a1128', panel: '#c4dced', 'panel-accent': '#7a1836', accent: '#84193b', butter: '#c4dced', 'on-deep': '#f0dfe3', step: '#eed3d8', cta: '#c4dced', 'lv-floor': '#a9cbe2', 'lv-floor-b': '#8bb4d1', 'lv-floor-line': '#e4f1fa', 'lv-seen': '#dcedf8', 'lv-goal': '#e8537a' },
    site: { ink: '#2a0c17', deep: '#5a1128', mid: '#7ba9ca', glow: '#eed3d8', accent: '#c4dced', ice: '#f5fbff' } },
  { id: 'champagne', name: 'Navy & champagne',
    css: { ink: '#0a1f3d', soft: '#3c4e68', hi: '10 31 61', cream: '#fbf7ee', sky: '#e9dcc0', deep: '#0a1f3d', 'deep-2': '#0a1f3d', panel: '#c9d6e4', 'panel-accent': '#1c4a7e', accent: '#1c4a7e', butter: '#e3cd98', 'on-deep': '#dfe6ef', step: '#c9d6e4', cta: '#e3cd98', 'lv-floor': '#4e76a3', 'lv-floor-b': '#3a608c', 'lv-floor-line': '#a9c0d8', 'lv-seen': '#b9cfe4', 'lv-goal': '#e07f98' },
    site: { ink: '#0a1f3d', deep: '#0a1f3d', mid: '#445d7a', glow: '#e9dcc0', accent: '#e3cd98', ice: '#f6f9fc' } },
  { id: 'chocolate', name: 'Chocolate & baby blue',
    css: { ink: '#2b1812', soft: '#5a453d', hi: '43 24 18', cream: '#f9f4ec', sky: '#b7d6ec', deep: '#42261d', 'deep-2': '#42261d', panel: '#e9dccb', 'panel-accent': '#1f5f92', accent: '#1f5f92', butter: '#b7d6ec', 'on-deep': '#eaded5', step: '#e9dccb', cta: '#b7d6ec', 'lv-floor': '#8fbbda', 'lv-floor-b': '#74a4c6', 'lv-floor-line': '#dcecf7', 'lv-seen': '#d3e8f6', 'lv-goal': '#f08aa0' },
    site: { ink: '#2b1812', deep: '#42261d', mid: '#5b93bb', glow: '#e9dccb', accent: '#b7d6ec', ice: '#f4fafe' } },
  { id: 'aubergine', name: 'Aubergine & butter',
    css: { ink: '#2a1026', soft: '#584055', hi: '42 16 38', cream: '#faf6ec', sky: '#f5e8ab', deep: '#451a3d', 'deep-2': '#451a3d', panel: '#cddff0', 'panel-accent': '#6b2459', accent: '#7a2a66', butter: '#f7e69a', 'on-deep': '#eddfea', step: '#cddff0', cta: '#f7e69a', 'lv-floor': '#9dbfdf', 'lv-floor-b': '#82a7cb', 'lv-floor-line': '#e0edf8', 'lv-seen': '#d9e9f7', 'lv-goal': '#f07fae' },
    site: { ink: '#2a1026', deep: '#451a3d', mid: '#7fa3c8', glow: '#cddff0', accent: '#f7e69a', ice: '#fbf8ff' } },
];

export const setPalette = (id) => {
  const p = palettes.find((x) => x.id === id) || palettes[0];
  Object.entries(p.css).forEach(([k, v]) => document.documentElement.style.setProperty(`--${k}`, v));
  Object.assign(site, p.site);
  window.dispatchEvent(new Event('palette'));
  return p.id;
};

// Preview one with ?colors=burgundy before the # in the address.
export const askedPalette = new URLSearchParams(window.location.search).get('colors');
if (askedPalette) setPalette(askedPalette);

/** Counts palette changes, so the 3D scenes can rebuild in the new colours. */
export const usePaletteTurn = () => {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const next = () => setTurn((t) => t + 1);
    window.addEventListener('palette', next);
    return () => window.removeEventListener('palette', next);
  }, []);
  return turn;
};
