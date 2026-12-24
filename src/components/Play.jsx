import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../lib/motion';
import { usePaletteTurn } from '../data/palettes';

const messages = {
  ready: 'Click a tile to send the agent there.',
  moving: 'Path found. Agent moving.',
  arrived: 'Arrived. Pick another tile.',
  blocked: 'No route to that tile. Remove a wall.',
  edited: 'Level edited. Paths update around walls.',
  wall: 'That tile is a wall. Switch to Build to lower it.',
  reset: 'Level reset.',
};

const Level = () => {
  const turn = usePaletteTurn();
  const host = useRef(null);
  const api = useRef(null);
  const [mode, setMode] = useState('move');
  const [stats, setStats] = useState({ status: 'ready', visited: 0, length: 0, walls: 0 });
  const [state, setState] = useState('loading');

  useEffect(() => {
    let dead = false;
    const small = window.matchMedia('(max-width: 760px)').matches;
    // Three.js loads after the headline has painted.
    import('../lib/levelScene')
      .then(({ createLevel }) => {
        if (dead) return;
        api.current = createLevel(host.current, {
          cols: small ? 10 : 15,
          rows: small ? 10 : 13,
          still: reducedMotion(),
          onStats: (next) => setStats((prev) => ({ ...prev, ...next })),
        });
        setState('ready');
      })
      .catch(() => !dead && setState('failed'));
    return () => {
      dead = true;
      api.current?.dispose();
      api.current = null;
    };
  }, [turn]);

  const pickMode = (next) => {
    setMode(next);
    api.current?.setMode(next);
  };

  return (
    <div className="level">
      <div ref={host} className="level-canvas">
        {state === 'failed' && <div className="level-fallback" />}
      </div>
      {state === 'ready' && (
        <div className="hud slab">
          <div className="hud-head">
            <span className="label">A* pathfinding</span>
            <span className="hud-dot" />
          </div>
          <p className="hud-msg" aria-live="polite">
            {mode === 'build' && stats.status === 'ready' ? 'Click a tile to raise or lower a wall.' : messages[stats.status]}
          </p>
          <dl className="hud-stats">
            <div><dt>Nodes searched</dt><dd>{stats.visited}</dd></div>
            <div><dt>Path steps</dt><dd>{stats.length}</dd></div>
            <div><dt>Walls</dt><dd>{stats.walls}</dd></div>
          </dl>
          <div className="hud-actions">
            <div className="segmented" role="group" aria-label="Click action">
              <button type="button" aria-pressed={mode === 'move'} onClick={() => pickMode('move')}>Move</button>
              <button type="button" aria-pressed={mode === 'build'} onClick={() => pickMode('build')}>Build</button>
            </div>
            <button type="button" onClick={() => api.current?.randomTarget()}>Random goal</button>
            <button type="button" onClick={() => api.current?.reset()}>Reset</button>
          </div>
        </div>
      )}
    </div>
  );
};

const Play = () => (
  <section id="play" className="screen play" aria-labelledby="play-title">
    <div className="wrap play-grid">
      <header className="play-copy" data-reveal>
        <h2 id="play-title" className="display">Play with the <em>AI</em></h2>
        <p>This is A* pathfinding running in your browser. Send the agent to a tile, or switch to Build and put walls in its way.</p>
      </header>
      <Level />
    </div>
  </section>
);

export default Play;
