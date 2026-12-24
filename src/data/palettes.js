import { useEffect, useState } from 'react';
import { site } from './palette';

// Colour sets to compare on the real pages. The site opens with the first one (also written in styles/skin.css).
export const palettes = [
  { id: 'midnight', name: 'Midnight', hero: 'deep',
    css: { ink: '#060d1a', soft: '#e0e8f1', hi: '255 255 255', cream: '#0b182b', hero: '#152841', hero2: '#0b182b', about: '#0b182b', careers: '#081222', s1: '#152841', s2: '#2a476b', s3: '#7493b8', s4: '#d0dcea', deep: '#152841', play: '#253f60', panel: '#152841', 'deep-2': '#0b182b', accent: '#d0dcea', butter: '#d0dcea', 'on-deep': '#e0e8f1', 'lv-floor': '#7493b8', 'lv-floor-b': '#6280a5', 'lv-floor-line': '#bac9dc', 'lv-seen': '#acbed4', 'lv-path': '#eaeff6', 'lv-goal': '#152841', 'lv-agent': '#e3eaf2' },
    site: { ink: '#060d1a', deep: '#0b182b', ground: '#152841', mid: '#2a476b', glow: '#7493b8', accent: '#d0dcea', ice: '#ecf1f7' } },
  { id: 'ocean', name: 'Deep ocean', hero: 'deep',
    css: { ink: '#03121d', soft: '#dbedf7', hi: '255 255 255', cream: '#062334', hero: '#0a3a55', hero2: '#062334', about: '#062334', careers: '#041a28', s1: '#0a3a55', s2: '#145c82', s3: '#62a5ca', s4: '#c8e3f2', deep: '#0a3a55', play: '#125477', panel: '#0a3a55', 'deep-2': '#062334', accent: '#c8e3f2', butter: '#c8e3f2', 'on-deep': '#dbedf7', 'lv-floor': '#62a5ca', 'lv-floor-b': '#4e93b8', 'lv-floor-line': '#b0d2e4', 'lv-seen': '#a1c9df', 'lv-path': '#e6f2f9', 'lv-goal': '#0a3a55', 'lv-agent': '#deeef7' },
    site: { ink: '#03121d', deep: '#062334', ground: '#0a3a55', mid: '#145c82', glow: '#62a5ca', accent: '#c8e3f2', ice: '#e9f4fa' } },
  { id: 'plum', name: 'Royal plum', hero: 'deep',
    css: { ink: '#170919', soft: '#f1e3f3', hi: '255 255 255', cream: '#2a1030', hero: '#431b4b', hero2: '#2a1030', about: '#2a1030', careers: '#200c24', s1: '#431b4b', s2: '#68336f', s3: '#ab7eb2', s4: '#e9d4ec', deep: '#431b4b', play: '#5f2d66', panel: '#431b4b', 'deep-2': '#2a1030', accent: '#e9d4ec', butter: '#e9d4ec', 'on-deep': '#f1e3f3', 'lv-floor': '#ab7eb2', 'lv-floor-b': '#9a6ba1', 'lv-floor-line': '#d5bed8', 'lv-seen': '#cdb2d1', 'lv-path': '#f5ecf6', 'lv-goal': '#431b4b', 'lv-agent': '#f2e5f4' },
    site: { ink: '#170919', deep: '#2a1030', ground: '#431b4b', mid: '#68336f', glow: '#ab7eb2', accent: '#e9d4ec', ice: '#f6eef7' } },
  { id: 'cocoa', name: 'Dark cocoa', hero: 'deep',
    css: { ink: '#140b08', soft: '#f4eae3', hi: '255 255 255', cream: '#25150f', hero: '#3e251c', hero2: '#25150f', about: '#25150f', careers: '#1c100c', s1: '#3e251c', s2: '#633f32', s3: '#ab8776', s4: '#eedfd4', deep: '#3e251c', play: '#5a382c', panel: '#3e251c', 'deep-2': '#25150f', accent: '#eedfd4', butter: '#eedfd4', 'on-deep': '#f4eae3', 'lv-floor': '#ab8776', 'lv-floor-b': '#997565', 'lv-floor-line': '#d5c3ba', 'lv-seen': '#cdb7ad', 'lv-path': '#f7f1ec', 'lv-goal': '#3e251c', 'lv-agent': '#f5ece5' },
    site: { ink: '#140b08', deep: '#25150f', ground: '#3e251c', mid: '#633f32', glow: '#ab8776', accent: '#eedfd4', ice: '#f8f2ee' } },
  { id: 'mulberry', name: 'Mulberry', hero: 'deep',
    css: { ink: '#17060f', soft: '#f5e2ec', hi: '255 255 255', cream: '#2a0c1e', hero: '#431531', hero2: '#2a0c1e', about: '#2a0c1e', careers: '#200916', s1: '#431531', s2: '#6b274f', s3: '#b56f97', s4: '#efd2e2', deep: '#431531', play: '#612248', panel: '#431531', 'deep-2': '#2a0c1e', accent: '#efd2e2', butter: '#efd2e2', 'on-deep': '#f5e2ec', 'lv-floor': '#b56f97', 'lv-floor-b': '#a25d85', 'lv-floor-line': '#dab7cb', 'lv-seen': '#d3a9c1', 'lv-path': '#f8ebf2', 'lv-goal': '#431531', 'lv-agent': '#f5e4ee' },
    site: { ink: '#17060f', deep: '#2a0c1e', ground: '#431531', mid: '#6b274f', glow: '#b56f97', accent: '#efd2e2', ice: '#f9edf3' } },
  { id: 'indigo', name: 'Indigo ink', hero: 'deep',
    css: { ink: '#090a1c', soft: '#e6e7f6', hi: '255 255 255', cream: '#121433', hero: '#1f2250', hero2: '#121433', about: '#121433', careers: '#0e0f28', s1: '#1f2250', s2: '#383d7d', s3: '#8389c6', s4: '#d8daf1', deep: '#1f2250', play: '#323672', panel: '#1f2250', 'deep-2': '#121433', accent: '#d8daf1', butter: '#d8daf1', 'on-deep': '#e6e7f6', 'lv-floor': '#8389c6', 'lv-floor-b': '#7076b4', 'lv-floor-line': '#c1c4e2', 'lv-seen': '#b5b8dd', 'lv-path': '#edeef9', 'lv-goal': '#1f2250', 'lv-agent': '#e8e9f7' },
    site: { ink: '#090a1c', deep: '#121433', ground: '#1f2250', mid: '#383d7d', glow: '#8389c6', accent: '#d8daf1', ice: '#eff0f9' } },
  { id: 'rosewood', name: 'Rosewood', hero: 'deep',
    css: { ink: '#150a0b', soft: '#f4e6e6', hi: '255 255 255', cream: '#281416', hero: '#432427', hero2: '#281416', about: '#281416', careers: '#1e0f10', s1: '#432427', s2: '#6d4044', s3: '#b58387', s4: '#eed8d9', deep: '#432427', play: '#62393d', panel: '#432427', 'deep-2': '#281416', accent: '#eed8d9', butter: '#eed8d9', 'on-deep': '#f4e6e6', 'lv-floor': '#b58387', 'lv-floor-b': '#a37276', 'lv-floor-line': '#dac1c3', 'lv-seen': '#d3b5b7', 'lv-path': '#f7edee', 'lv-goal': '#432427', 'lv-agent': '#f5e8e8' },
    site: { ink: '#150a0b', deep: '#281416', ground: '#432427', mid: '#6d4044', glow: '#b58387', accent: '#eed8d9', ice: '#f8eff0' } },
  { id: 'smoke', name: 'Smoked mauve', hero: 'deep',
    css: { ink: '#100c10', soft: '#f1ebf0', hi: '255 255 255', cream: '#1f191f', hero: '#362c36', hero2: '#1f191f', about: '#1f191f', careers: '#181218', s1: '#362c36', s2: '#5c4d5c', s3: '#a493a3', s4: '#e9e0e8', deep: '#362c36', play: '#524552', panel: '#362c36', 'deep-2': '#1f191f', accent: '#e9e0e8', butter: '#e9e0e8', 'on-deep': '#f1ebf0', 'lv-floor': '#a493a3', 'lv-floor-b': '#928291', 'lv-floor-line': '#d2c9d1', 'lv-seen': '#c8bec8', 'lv-path': '#f5f1f5', 'lv-goal': '#362c36', 'lv-agent': '#f2ecf1' },
    site: { ink: '#100c10', deep: '#1f191f', ground: '#362c36', mid: '#5c4d5c', glow: '#a493a3', accent: '#e9e0e8', ice: '#f6f3f6' } },
];

export const setPalette = (id) => {
  const p = palettes.find((x) => x.id === id) || palettes[0];
  Object.entries(p.css).forEach(([k, v]) => document.documentElement.style.setProperty(`--${k}`, v));
  document.documentElement.dataset.hero = p.hero;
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
