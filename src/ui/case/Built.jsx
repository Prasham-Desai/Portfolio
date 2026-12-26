import { useCallback, useEffect, useRef, useState } from 'react';
import { builds } from '../../data/builds';
import { paletteOf } from '../../data/gameThemes';
import { calm } from '../../lib/settings';
import Art from '../Art';

/** The same hints, in the words of a touch screen. */
const forTouch = (s) => [['Point at them and press', 'Tap them'], ['Move the cursor to aim', 'Drag to aim'], ['Point at', 'Tap'], ['Point to', 'Drag to'], ['point to', 'drag to'], ['Point anywhere', 'Drag anywhere'], ['Click', 'Tap'], ['click', 'tap']].reduce((t, [a, b]) => t.replaceAll(a, b), s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One control under the stage. A press acts at once, a pick or a slide sets a value, and a hold lasts as long as you do. */
const Control = ({ c, value, first, onChange }) => {
  if (c.kind === 'press') return <button type="button" className={`btn btn-small ${first ? 'btn-main' : ''}`} data-sfx="none" onClick={() => onChange(c.id, true)}>{c.label}</button>;
  if (c.kind === 'hold') {
    const set = (on) => () => onChange(c.id, on), key = (on) => (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) onChange(c.id, on); } };
    return <button type="button" className="btn btn-small btn-main" data-sfx="none" onPointerDown={set(true)} onPointerUp={set(false)} onPointerLeave={set(false)} onPointerCancel={set(false)} onKeyDown={key(true)} onKeyUp={key(false)} onBlur={set(false)} onContextMenu={(e) => e.preventDefault()}>{c.label}</button>;
  }
  if (c.kind === 'pick') return <div className="built-pick" role="group" aria-label={c.label}><span aria-hidden="true">{c.label}</span><div>{c.options.map((o, i) => <button key={o} type="button" aria-pressed={value === i} data-sfx="toggle" onClick={() => onChange(c.id, i)}>{o}</button>)}</div></div>;
  return <label className="built-slide"><span>{c.label}</span><input type="range" min="0" max="1" step={c.step} value={value} style={{ '--v': value }} onChange={(e) => onChange(c.id, Number(e.target.value))} /></label>;
};

/**
 * What I built: every system as a small model you can work yourself (lib/toys), with the real capture beside it where one
 * shows it. The models load when this part of the page comes near, and rest whenever it is out of view.
 */
const Built = ({ id, systems, media }) => {
  const touch = window.matchMedia('(hover: none)').matches, plan = builds[id], root = useRef(null), canvas = useRef(null), layer = useRef(null), stage = useRef(null), busy = useRef(0);
  const [at, setAt] = useState(0), [near, setNear] = useState(false), [ready, setReady] = useState(false), [flat, setFlat] = useState(false), [real, setReal] = useState(false);
  const [values, setValues] = useState({});
  const s = systems[at], how = plan[at], shot = how.shot && media.shots[how.shot - 1], showShot = !!shot && (real || flat);

  // The stage is made ready in a quiet moment after the page has opened, or as soon as this part comes near.
  useEffect(() => {
    let on = true, begun = false;
    const begin = () => {
      if (begun || !on) return;
      begun = true; eye.disconnect();
      import('../../lib/toys').then(async ({ createStage, toys }) => {
        if (!on) return;
        const made = await createStage(canvas.current, layer.current, paletteOf(id), { onSet: (k, v) => setValues((was) => ({ ...was, [k]: v })) });
        if (!on) { made?.end(); return; }
        if (!made) { setFlat(true); return; }
        stage.current = { ...made, toys: toys[id] };
        if (process.env.NODE_ENV !== 'production' || window.location.hash.includes('probe')) window.toyStage = made;
        setNear(true);
      }).catch(() => on && setFlat(true));
    };
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) begin(); }, { rootMargin: '700px 0px' });
    eye.observe(root.current);
    const quiet = setTimeout(() => (window.requestIdleCallback || ((fn) => fn()))(begin), 1400);
    return () => { on = false; clearTimeout(quiet); eye.disconnect(); stage.current?.end(); stage.current = null; };
  }, [id]);

  useEffect(() => {
    if (!near) return undefined;
    const eye = new IntersectionObserver(([e]) => stage.current?.see(e.isIntersecting && !showShot), { threshold: 0.05 });
    eye.observe(canvas.current);
    return () => eye.disconnect();
  }, [near, showShot]);

  useEffect(() => {
    if (!near) return;
    const mine = (busy.current += 1), start = Object.fromEntries(plan[at].controls.filter((c) => 'value' in c).map((c) => [c.id, c.value]));
    setReady(false); setValues(start);
    (async () => {
      if (!calm()) await wait(220);
      if (mine !== busy.current || !stage.current) return;
      try { if (await stage.current.show(stage.current.toys[at], start, media)) setReady(true); } catch (e) { if (process.env.NODE_ENV !== 'production') console.error(e); setFlat(true); }
    })();
  }, [near, at, plan, media]);

  const change = useCallback((k, v) => { setValues((was) => ({ ...was, [k]: v })); stage.current?.act(k, v); }, []);
  const choose = (i) => { setAt(i); setReal(false); };

  return (
    <div ref={root} className="built">
      <div className="built-card plate">
        <ol className="built-list" data-sfx="toggle">
          {systems.map((x, i) => <li key={x.name} className={i === at ? 'is-on' : ''}><button type="button" aria-pressed={i === at} onClick={() => choose(i)}>{x.name}</button></li>)}
        </ol>
        <div className="built-words">{systems.map((x, i) => <p key={x.name} className={i === at ? 'is-on' : ''}>{x.description}</p>)}</div>
      </div>
      <div className="built-main frame">
        <div className={`built-view ${ready || flat ? 'is-ready' : ''} ${showShot ? 'is-real' : ''}`}>
          <img className="built-back" src={media.cover.src} alt="" loading="lazy" />
          <canvas ref={canvas} data-noswipe data-grab role="img" aria-label={`Interactive model: ${s.name}`} />
          <div ref={layer} className="toy-layer" aria-hidden="true" />
          {shot && <figure className="built-shot" aria-hidden={!showShot}><Art key={shot.src} src={shot.src} width={shot.width} height={shot.height} alt={showShot ? `${s.name}, in the game` : ''} /></figure>}
          {!ready && !flat && <span className="built-wait" aria-hidden="true"><i /><i /><i /></span>}
        </div>
        {shot && !flat && (
          <div className="built-swap" role="group" aria-label="View" data-sfx="tab">
            <button type="button" aria-pressed={!real} onClick={() => setReal(false)}>Model</button>
            <button type="button" aria-pressed={real} onClick={() => setReal(true)}>In the game</button>
          </div>
        )}
        <div className="built-bar">
          <p>{showShot ? 'A capture from the game itself.' : flat ? 'These models need WebGL, which this browser has turned off.' : touch ? forTouch(how.hint) : how.hint}</p>
          {!showShot && !flat && how.controls.length > 0 && <div className="built-controls">{how.controls.map((c, i) => <Control key={`${at}-${c.id}`} c={c} first={!i} value={values[c.id] ?? c.value ?? 0} onChange={change} />)}</div>}
        </div>
      </div>
    </div>
  );
};

export default Built;
