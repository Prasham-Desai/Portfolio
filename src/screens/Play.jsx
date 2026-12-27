import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createGarden } from '../lib/garden';
import { bestTimes } from '../lib/memory';
import { device, onBack } from '../lib/input';
import { Loader } from '../ui/Emblem';
import { ArrowIcon } from '../ui/Icons';
import Stick from '../ui/Stick';
import Turn from '../ui/Turn';

const show = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const NIGHTS = ['one', 'two', 'three'];
const Sign = ({ on, children }) => <svg className={on ? 'is-on' : ''} viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
const Lantern = ({ on }) => <Sign on={on}><path d="M12 2v2M5 9l7-5 7 5zM8 9v7h8V9M6 16h12l-2 2.500H8zM12 18.500V22" /></Sign>;
const Wick = ({ on }) => <Sign on={on}><path d="M12 3c.500 3 4.500 5 4.500 9.500a4.500 4.500 0 0 1-9 0C7.500 10 9 9 9.500 7.500c.500 1 1 1.500 1.500 1.500 0-2 .300-4 1-6zM9 21h6" /></Sign>;
const Tool = ({ children }) => <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const SEALS = [
  ['free', 'Never caught', <path key="a" d="M12 3c.5 3 4.500 5 4.500 9.500a4.500 4.500 0 0 1-9 0C7.500 10 9 9 9.500 7.500c.500 1 1 1.500 1.500 1.500 0-2 .300-4 1-6zM9 21h6" />],
  ['unseen', 'Never chased', <path key="b" d="M3 12s3.400-5.500 9-5.500S21 12 21 12s-3.400 5.500-9 5.500S3 12 3 12zM5 19 19 5" />],
  ['swift', 'Swift', <path key="c" d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" />],
];

// Phones and tablets play it on a wide screen. Where the browser allows it, full screen turns the picture by itself.
const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
const canFill = () => window.matchMedia('(pointer: coarse)').matches && !!document.documentElement.requestFullscreen && !!window.screen.orientation?.lock;
const hand = () => (Math.min(window.screen.width, window.screen.height) >= 600 ? 'tablet' : 'phone');
const fill = async () => {
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await window.screen.orientation.lock('landscape'); } catch { /* the hint to turn it by hand is still on screen */ }
};

/** The pebble button: a press aims, sliding moves the aim, letting go throws. */
const Pebble = ({ garden, full }) => {
  const from = useRef(null);
  return (
    <button
      type="button" className="round act act-pebble" style={{ '--full': full }} disabled={full < 1} aria-label="Hold to aim a pebble, let go to throw" data-sfx="none"
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); from.current = [e.clientX, e.clientY]; garden.current.draw(); garden.current.aimBy(0, 0); }}
      onPointerMove={(e) => { if (from.current) garden.current.aimBy(e.clientX - from.current[0], e.clientY - from.current[1]); }}
      onPointerUp={() => { from.current = null; garden.current.toss(); }} onPointerCancel={() => { from.current = null; garden.current.toss(); }}
    >
      <Tool><path d="M6 14.500c0-4 3-6.500 6.500-6.500 4 0 6 3 5.500 6s-3 4.500-6.500 4.500-5.500-1.500-5.500-4zM3 7c3-4 8-5 12-3" /></Tool><b>Pebble</b>
    </button>
  );
};

/** Held down to run. */
const Run = ({ garden }) => {
  const [on, setOn] = useState(false);
  const set = (now) => { setOn(now); garden.current?.run(now); };
  return (
    <button
      type="button" className={`round act act-run ${on ? 'is-held' : ''}`} aria-label="Hold to run" data-sfx="none" onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); set(true); }} onPointerUp={() => set(false)} onPointerCancel={() => set(false)}
    >
      <Tool><path d="M5 5l7 7-7 7M12 5l7 7-7 7" /></Tool><b>Run</b>
    </button>
  );
};

/** The Lantern Garden: menu, heads-up display, pause, and results around lib/garden.js. */
const Play = () => {
  const box = useRef(null), garden = useRef(null), clock = useRef(null), card = useRef(null), said = useRef('');
  const [g, setG] = useState(null);
  const [failed, setFailed] = useState(false);
  const [best, setBest] = useState(() => bestTimes.get() || {});
  const by = device.useValue();
  const [tall, setTall] = useState(upright.matches);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const phase = g?.phase;

  useEffect(() => {
    let off = false;
    // One frame first, so the loader is on screen while the garden is planted.
    const t = setTimeout(() => {
      createGarden(box.current, { onChange: (now) => { if (!off) setG(now); }, onClock: (s) => { const now = show(s); if (clock.current && (now !== said.current || !clock.current.textContent)) { said.current = now; clock.current.textContent = now; } }, gone: () => off })
        .then((made) => { if (off) { made?.stop(); return; } garden.current = made; if (!made) setFailed(true); }, () => { if (!off) setFailed(true); });
    }, 60);
    return () => { off = true; clearTimeout(t); garden.current?.stop(); garden.current = null; };
  }, []);

  // The garden waits while the phone is upright, and gives the screen back when you leave.
  useEffect(() => {
    const turned = () => setTall(upright.matches), filled = () => setFull(!!document.fullscreenElement);
    upright.addEventListener('change', turned); document.addEventListener('fullscreenchange', filled);
    return () => {
      upright.removeEventListener('change', turned); document.removeEventListener('fullscreenchange', filled);
      try { window.screen.orientation?.unlock?.(); } catch { /* it was never locked */ }
      if (document.fullscreenElement && canFill()) document.exitFullscreen().catch(() => {});
    };
  }, []);
  const planted = !!g;
  useEffect(() => { garden.current?.hold(tall); }, [tall, planted]);

  useEffect(() => {
    if (phase !== 'won') return;
    garden.current.release();
    const [, time] = g.times.find(([n]) => n === g.night);
    setBest((b) => { const now = !b[g.night] || time < b[g.night] ? { ...b, [g.night]: time } : b; bestTimes.set(now); return now; });
    // runs once when the phase changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const live = phase === 'play' || phase === 'caught' || phase === 'intro' || phase === 'leaving';
  useEffect(() => { if (phase === 'lost') garden.current.release(); }, [phase]);
  useEffect(() => { document.documentElement.classList.toggle('is-playing', live); return () => document.documentElement.classList.remove('is-playing'); }, [live]);
  // Whatever card is up, its first choice is ready to press.
  useEffect(() => { if (phase && !live) card.current?.querySelector('[data-first]')?.focus({ preventScroll: true }); else if (live) document.activeElement?.blur(); }, [phase, live, tall]);
  useEffect(() => (phase === 'paused' || phase === 'won' || phase === 'lost' ? onBack(() => garden.current.menu()) : undefined), [phase]);

  const last = g && g.night === g.nights - 1;
  const time = g?.times.find(([n]) => n === g.night)?.[1];
  const touch = by === 'touch', pad = by === 'pad';
  const say = !g ? '' : phase === 'caught' ? 'Caught' : g.danger === 'chase' ? 'Run, and break their line of sight' : g.aiming ? 'Let go to throw' : g.hidden ? 'Hidden in the grass' : '';
  const goal = !g ? '' : g.open ? 'Leave by the moon gate' : g.lit === 0 ? 'Light the lanterns' : g.lit === g.total ? 'The moon gate is waking' : `${g.total - g.lit} more to light`;
  const keysFor = pad ? [['A', 'Run'], ['X', 'Aim a pebble'], ['B', 'Snuff a lamp'], ['Y', 'Thoughts']] : [['WASD', 'Walk'], ['Shift', 'Run'], ['Space', 'Hold to aim a pebble'], ['E', 'Snuff a lamp'], ['T', 'Thoughts']];
  return (
    <section className={`screen garden is-${phase || 'loading'} ${g ? `is-${g.danger}` : ''} ${touch ? 'is-touch' : ''}`} aria-labelledby="garden-h" data-noswipe>
      <div ref={box} className="garden-box" aria-label="The garden" role="img" />
      {!g && !failed && !tall && <div className="garden-load"><Loader label="Planting the garden" /></div>}
      {failed && <div className="garden-card plate"><h1 id="garden-h">The Lantern Garden</h1><p>This game needs WebGL, which is turned off in this browser.</p><Link className="btn btn-main" to="/games">See the games instead</Link></div>}

      <Turn wide title={`Turn your ${hand()} sideways`} say="The Lantern Garden is made for a wide screen.">
        <div className="turn-ways">
          {canFill() && !full && <button type="button" className="btn btn-main" onClick={fill}>Play in full screen</button>}
          <Link to="/" className="btn" data-sfx="back">Main menu</Link>
        </div>
        <small>If nothing turns, switch off your {hand()}’s rotation lock.</small>
      </Turn>

      {touch && phase === 'play' && <Stick onSteer={(x, y) => garden.current?.steer(x, y)} />}
      {phase === 'intro' && (
        <div className="garden-night">
          <p>Night {NIGHTS[g.night]}</p>
          <h1 id="garden-h">{g.name}</h1>
          <small>{touch ? 'Tap to begin' : 'Any key to begin'}</small>
        </div>
      )}

      {g && (phase === 'play' || phase === 'caught') && (
        <div className="hud">
          <div className="hud-goal">
            <p className="hud-lit" aria-label={`${g.lit} of ${g.total} lanterns lit`}>{Array.from({ length: g.total }, (_, i) => <Lantern key={i} on={i < g.lit} />)}</p>
            <p key={goal} className="hud-task">{goal}</p>
          </div>
          <p className="hud-say" role="status"><span key={say}>{say}</span></p>
          <div className="hud-life">
            <p className="hud-lives" aria-label={`${g.lives} tries left`}>{[0, 1, 2].map((i) => <Wick key={i} on={i < g.lives} />)}</p>
            <p className="hud-time"><span ref={clock}>0:00.0</span></p>
          </div>
          <div className="hud-act">
            {touch && <button type="button" className="round act act-snuff" disabled={!g.snuff} aria-label="Snuff the lamp" data-sfx="none" onPointerDown={(e) => { e.preventDefault(); garden.current.snuff(); }}><Tool><path d="M9 14a4 4 0 1 0 6 0M5 5l14 14M12 3c.4 2 2.600 3.600 3.600 6" /></Tool><b>Snuff</b></button>}
            {touch && <Run garden={garden} />}
            <Pebble garden={garden} full={g.pebble} />
            <button type="button" className="round act-thoughts" aria-pressed={g.thoughts} aria-label="Show what the wardens are thinking" data-sfx="none" onClick={(e) => { garden.current.thoughts(); e.currentTarget.blur(); }}><Tool><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 .01 0" /></Tool></button>
            <button type="button" className="round act-pause" aria-label="Pause" data-sfx="none" onClick={() => garden.current.pause()}><Tool><path d="M8 5v14M16 5v14" /></Tool></button>
          </div>
          {!touch && <ul className="hud-keys" aria-hidden="true">{keysFor.map(([k, t]) => <li key={k}><kbd className={`key ${pad ? 'key-pad' : ''}`}>{k}</kbd> {t}</li>)}</ul>}
        </div>
      )}

      {phase === 'ready' && !tall && (
        <div ref={card} className="garden-title">
          <h1 id="garden-h" className="h1">The Lantern Garden</h1>
          <p className="lead">Light every lantern, then leave by the moon gate. The wardens find their way with A* pathfinding, and they only know what they see and hear.</p>
          <ul className="marks">
            <li>{touch ? 'Walk with the stick. Hold Run to run, and running is heard.' : 'Walk with WASD, the arrows or a click. Shift runs, and running is heard.'}</li>
            <li>Tall grass hides you.</li>
            <li>{touch ? 'Hold Pebble and slide to aim.' : 'Hold Space to aim a pebble.'} They will go and look where it lands.</li>
            <li>{touch ? 'Come up behind a warden and press Snuff to put out their lamp.' : 'Come up behind a warden to snuff out their lamp.'}</li>
          </ul>
          <div className="nights">
            {Array.from({ length: g.nights }, (_, i) => <button key={i} type="button" className="btn" data-first={i ? undefined : true} data-sfx="none" onClick={() => garden.current.play(i)}>Night {NIGHTS[i]}<small>{best[i] ? show(best[i]) : 'Not cleared yet'}</small></button>)}
          </div>
          {canFill() && !full && <button type="button" className="link garden-fill" onClick={fill}>Play in full screen</button>}
        </div>
      )}
      {(phase === 'paused' || phase === 'won' || phase === 'lost') && !tall && (
        <div ref={card} className="garden-card plate" role="dialog" aria-label={phase}>
          {phase === 'paused' && <><h2>Paused</h2><p>{g.name}, {g.lit} of {g.total} lanterns lit.</p></>}
          {phase === 'lost' && <><h2>The garden goes dark</h2><p>The wardens caught you three times. {g.lit} of {g.total} lanterns were lit.</p></>}
          {phase === 'won' && (
            <>
              <h2>{last ? 'Every lantern is lit' : `${g.name} is lit`}</h2>
              <p className="garden-time">{show(time)}</p>
              <p>{best[g.night] && best[g.night] < time ? `Your best is ${show(best[g.night])}.` : 'Your best time yet.'}</p>
              <ul className="seals">{SEALS.map(([k, name, path]) => <li key={k} className={g.seals?.[k] ? 'is-on' : ''}><Sign on={g.seals?.[k]}>{path}</Sign>{name}</li>)}</ul>
            </>
          )}
          <div className="garden-choices">
            {phase === 'paused' && <button type="button" className="btn btn-main" data-first data-sfx="none" onClick={() => garden.current.resume()}>Carry on</button>}
            {phase === 'won' && !last && <button type="button" className="btn btn-main" data-first data-sfx="none" onClick={() => garden.current.play(g.night + 1)}>Next night <ArrowIcon /></button>}
            {phase === 'won' && last && <Link className="btn btn-main" data-first to="/games">See the games I build <ArrowIcon /></Link>}
            <button type="button" className={`btn ${phase === 'lost' ? 'btn-main' : ''}`} data-first={phase === 'lost' ? true : undefined} data-sfx="none" onClick={() => garden.current.play(g.night)}>{phase === 'lost' ? 'Try again' : 'Restart the night'}</button>
            <button type="button" className="btn" data-sfx="back" onClick={() => garden.current.menu()}>Garden menu</button>
          </div>
        </div>
      )}
    </section>
  );
};

export default Play;
