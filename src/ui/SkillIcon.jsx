import { LOGOS } from '../data/logos';

const DRAWN = {
  game: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM10 8.800v6.400l5-3.200z',
  pipeline: 'M3 7h4v4H3zM10 13h4v4h-4zM17 7h4v4h-4zM7 9h5v4M14 15h5v-4',
  platforms: 'M3 5h13v10H3zM7 19h5M9.500 15v4M18 9h3.500v10H15v-1.500',
  Blueprints: 'M3.500 5h7v5h-7zM13.500 14h7v5h-7zM10.500 7.500c5 0 0 9 3 9',
  UMG: 'M3 5h18v14H3zM3 9h18M7 13h5M7 16h3M15.500 12.500h2.500V16h-2.500z',
  'Enhanced Input': 'M7 8h10a4 4 0 0 1 4 4.500L20 17c-.500 2-2.500 2-3.500.500L15 15H9l-1.500 2.500C6.500 19 4.500 19 4 17L3 12.500A4 4 0 0 1 7 8zM8 10v3M6.500 11.500h3M15 11.500h3',
  'Animation Blueprints': 'M14 3.500a1.600 1.600 0 1 0 .01 0M7 10.500l5-2.500 3 3.500 3.500-1M12 8l-1.500 6 3.500 2v5M10.500 14L7 19',
  'C++ animation': 'M3 18c7 0 6-12 13-12h5M3 16.200a1.800 1.800 0 1 0 .01 0M10 10.500l1.700-1.700 1.700 1.700-1.700 1.700zM16 4.500h3v3h-3z',
  'Behavior Trees': 'M12 3v5M5 11V8h14v3M12 8v3M3 11h4v4H3zM10 11h4v4h-4zM17 11h4v4h-4zM5 15v5M19 15v5',
  Blackboards: 'M3 4h18v12H3zM7 8h6M7 12h10M8 20.500L10 16M16 20.500L14 16',
  NavMesh: 'M3 9l7-5 11 5-4 10-10 1zM10 4l3 9 8-4M3 9l10 4 4 6M13 13l-6 7',
  'Chaos Vehicles': 'M5 16H3v-4l2.500-1L8 7h7l3 4 3 1v4h-2M9 16h6M7 14a2 2 0 1 0 .01 0M17 14a2 2 0 1 0 .01 0',
  Paper2D: 'M3 3h10v10H3zM7 13v4h10V7h-4M11 17v4h10V11h-4',
  Lumen: 'M12 8a4 4 0 1 0 .01 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  'Gameplay systems': 'M8.500 9a3.500 3.500 0 1 0 .01 0M8.500 5v4M8.500 16v4M1.500 12.500H5M12 12.500h3.500M17.500 3.500a2.500 2.500 0 1 0 .01 0M17.500 8.500V11M17.500 1.500v2',
  Movement: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  Combat: 'M20 3.500l-1 4-8.500 8.500-2.500-2.500L16.500 5zM6 11.500L12.500 18M8 15l-4.500 4.500M3 18l3 3',
  Camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 9.500a3.500 3.500 0 1 0 .01 0',
  'UI/UX': 'M3 5h18v14H3zM6 8h6v5H6zM6 16h12M15 8.500h3M15 12h3',
  'Level design': 'M3 20v-5h5v-5h5V5h8v15zM8 15v5M13 10v10',
  Materials: 'M12 3.500a8.500 8.500 0 1 0 .01 0M12 3.500c-5 4-5 13 0 17M4 9.500c5 2.500 11 2.500 16 0',
  Lighting: 'M12 3a6 6 0 0 0-3.500 10.900c.900.700 1 1.400 1 2.600h5c0-1.200.100-1.900 1-2.600A6 6 0 0 0 12 3zM9.500 19h5M10.500 21.500h3M12 16.500V11M10 9.500l2 1.500 2-1.500',
  Audio: 'M3 10v4M7 6v12M11 3v18M15 8v8M19 5v14',
  'Unreal Editor scripting': 'M6 3h9l4 4v14H6zM15 3v4h4M9 11l2.500 2.500L9 16M13 16.500h3',
  'Automated playtesting and QA': 'M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
  DOTS: 'M4 4h3.500v3.500H4zM10.200 4h3.500v3.500h-3.500zM16.500 4H20v3.500h-3.500zM4 10.200h3.500v3.500H4zM10.200 10.200h3.500v3.500h-3.500zM16.500 10.200H20v3.500h-3.500zM4 16.500h3.500V20H4zM10.200 16.500h3.500V20h-3.500zM16.500 16.500H20V20h-3.500z',
  'REST APIs': 'M8 8h8v8H8zM2.500 12H8M16 12h5.500M12 8V2.500M12 21.500V16',
};

/** The tool's own mark where it has one, and a drawn sign for everything else. */
const SkillIcon = ({ name }) => (LOGOS[name]
  ? <svg className="icon is-brand" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={LOGOS[name]} /></svg>
  : <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={DRAWN[name]} /></svg>);

export default SkillIcon;
