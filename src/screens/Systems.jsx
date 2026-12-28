import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { limbs, lineage, nodes, skillsOf } from '../data/skillTree';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';
import { onBack } from '../lib/input';
import { arrange } from '../lib/treeLayout';
import { calm } from '../lib/settings';
import { arrival, createTree } from '../lib/treeScene';
import { getWorld } from '../lib/world';
import { sky } from '../lib/sky';
import { CloseIcon } from '../ui/Icons';
import SkillIcon from '../ui/SkillIcon';
import useEnter from '../ui/useEnter';

const byId = new Map(nodes.map((n) => [n.id, n]));
const isPhone = () => window.innerWidth < 620;
/** The space the tree got the last time, so that coming back in the same window lays the page out only once. */
const last = { window: '', size: null };
const thisWindow = () => `${window.innerWidth} ${window.innerHeight}`;

/** The skill trees: one for each discipline, always whole and in full view, with the chosen skill told beside it. */
const Systems = ({ practice = false }) => {
  const root = useRef(null), box = useRef(null), canvas = useRef(null), art = useRef(null), tree = useRef(null);
  const [limb, setLimb] = useState('unreal');
  const [chosen, setChosen] = useState(() => limbs[0]);
  const [leaving, setLeaving] = useState(null); // the discipline that comes next, while the old tree fades
  const switched = useRef(false);
  const [open, setOpen] = useState(false); // phones only: the sheet with the chosen skill
  // Nothing until it has been measured, which happens before anything is painted: the tree is then laid out once, to size.
  // The loading screen only practises drawing the page, from markup that is never measured, and gets about the right size.
  const [size, setSize] = useState(() => (practice ? [Math.round(window.innerWidth * (isPhone() ? 0.9 : 0.62)), isPhone() ? 0 : Math.round(window.innerHeight * 0.68)] : last.window === thisWindow() ? last.size : null));
  const [vine, setVine] = useState(isPhone);
  const [fonts, setFonts] = useState(0);
  useEnter(root);

  const plan = useMemo(() => size && arrange(limb, size[0], size[1], vine), [limb, size, vine, fonts]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = chosen, way = lineage(n), hub = limbs.find((l) => l.id === limb);

  useLayoutEffect(() => {
    const read = () => {
      const el = box.current;
      if (!el?.clientWidth) return;
      const small = isPhone(), next = [Math.round(el.clientWidth), small ? 0 : Math.round(el.clientHeight)];
      setVine(small);
      last.window = thisWindow(); last.size = next;
      setSize((was) => (was && was[0] === next[0] && was[1] === next[1] ? was : next));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(box.current);
    // Names are measured, so measure again if the typeface arrives late.
    if (document.fonts?.status === 'loading') document.fonts.ready.then(() => setFonts(1));
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    tree.current = createTree(canvas.current, art.current);
    const t = setTimeout(() => tree.current.fetch(), 1200);
    return () => { clearTimeout(t); tree.current.stop(); };
  }, []);
  useEffect(() => {
    if (!plan) return;
    tree.current.open(plan);
    // The islet of the picture behind stands under the roots.
    if (plan.foot) { const r = box.current.getBoundingClientRect(); getWorld()?.aim('systems', { u: 0.36, v: 0.893, x: (r.left + plan.foot.x) / sky.w, y: (r.top + window.scrollY + plan.foot.y) / sky.h, zoom: 1.12 }, 1.4); }
  }, [plan]);
  useEffect(() => { tree.current.choose(chosen); }, [chosen]);

  const turn = useCallback((l) => {
    setOpen(false);
    if (l.id === limb) { setLeaving(null); setChosen(l); return; }
    switched.current = true;
    if (calm()) { setLimb(l.id); setChosen(l); } else setLeaving(l);
  }, [limb]);
  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(() => { setLimb(leaving.id); setChosen(leaving); setLeaving(null); }, 260);
    return () => clearTimeout(t);
  }, [leaving]);
  const choose = useCallback((x, tapped) => { setChosen(x); if (tapped) setOpen(true); }, []);
  // Back closes the sheet, or steps from a skill to the root of its tree, then out.
  useEffect(() => (vine ? (open ? onBack(() => setOpen(false)) : undefined) : n.hub ? undefined : onBack(() => setChosen(hub))), [n, vine, open, hub]);

  return (
    <section ref={root} className={`screen systems ${vine ? 'is-vine' : ''}`} aria-labelledby="systems-h" data-noswipe>
      <header className="systems-head">
        <h1 id="systems-h" className="h1" data-in="title">Skill tree</h1>
        <div className="emblems" role="group" aria-label="Disciplines" data-in="fade">
          {limbs.map((l) => (
            <button key={l.id} type="button" className="crest" style={{ '--tint': l.tint }} aria-pressed={(leaving?.id || limb) === l.id} data-sfx="gate" data-hint={`${skillsOf(l.id).length} skills`} onClick={() => turn(l)}>
              <i><SkillIcon name={l.id} /></i><span>{l.name}</span>
            </button>
          ))}
        </div>
      </header>

      <div ref={box} className={`tree ${leaving ? 'is-leaving' : ''}`} style={{ '--tint': hub.tint, ...(vine && plan && { height: plan.h }) }}>
        {!vine && plan && (
          <svg className="arcs" width={plan.w} height={plan.h} aria-hidden="true">
            {plan.arcs.map(({ y, drop, x0, x1 }) => { const d = `M${x0} ${y + drop}Q${(x0 + x1) / 2} ${y - drop} ${x1} ${y + drop}`; return <g key={y}><path d={d} /><path d={d} className="is-scale" /></g>; })}
          </svg>
        )}
        <div ref={art} className="wood" aria-hidden="true" />
        <canvas ref={canvas} aria-hidden="true" />
        {plan?.spots.map((s) => {
          const x = byId.get(s.id);
          return (
            <button
              key={s.id} type="button" className={`node ${x.hub ? 'is-hub' : x.kids.length ? 'is-gold' : ''} ${way.includes(x) && !n.hub ? 'is-lit' : ''}`}
              style={{ left: s.x, top: s.y, '--r': `${s.r}px`, '--d': `${arrival(plan.reach[s.id] || 0, !switched.current).toFixed(2)}s`, '--room': `${s.room || 0}px`, '--px': `${s.px}px` }}
              aria-label={x.name} aria-pressed={n === x} data-hover="drop" data-sfx={x.hub ? 'gate' : 'node'} data-first={x.hub ? true : undefined}
              onClick={() => choose(x, true)} onFocus={(e) => { if (e.target.matches(':focus-visible')) choose(x); }}
              onPointerEnter={() => tree.current?.hover(x)} onPointerLeave={() => tree.current?.hover(null)}
            ><i><SkillIcon name={x.hub ? x.id : x.name} /></i>{(vine || !x.hub) && <span>{x.name}{vine && x.hub && <small>{skillsOf(limb).length} skills, tap one to read</small>}</span>}</button>
          );
        })}
      </div>

      <article className={`skill plate ${open ? 'is-open' : ''}`} aria-live="polite" data-in="right" style={{ '--pop': n.tint }} data-lenis-prevent>
        <div key={n.id} className="skill-in swap">
          <div className="skill-head">
            <i className={n.hub ? 'is-hub' : n.kids.length ? 'is-gold' : ''} aria-hidden="true"><SkillIcon name={n.hub ? n.id : n.name} /></i>
            <div>
              <p className="skill-way">{n.hub ? `${skillsOf(n.id).length} skills` : way.slice(-2, -1).map((x) => <button key={x.id} type="button" data-hint={`Go to ${x.name}`} onClick={() => choose(x)}>{x.name}</button>)}</p>
              <h2>{n.name}</h2>
            </div>
          </div>
          <p className="skill-line">{n.line}{n.hub && '.'}</p>
          {n.did && <ul className="marks">{n.did.map((d) => <li key={d}>{d}</li>)}</ul>}
          {n.hub && <p className="skill-tip">Choose a skill to light its way up from the root and see where it was used.</p>}
          {n.used?.length > 0 && (
            <div className="used">
              <h3>Used in</h3>
              <ul>
                {n.used.map(({ project: p, system }) => (
                  <li key={p.id + system}><Link to={`/project/${p.id}`} style={themeOf(p.id)} data-hint={`Open the ${p.title} case study`}><img src={getMedia(p.id).cover.src} width="1024" height="500" alt="" /><span>{p.title}<small>{system}</small></span></Link></li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <button type="button" className="round skill-close" aria-label="Close" data-sfx="back" onClick={() => setOpen(false)}><CloseIcon /></button>
      </article>
    </section>
  );
};

export default Systems;
