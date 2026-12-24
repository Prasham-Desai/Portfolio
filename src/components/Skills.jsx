import { useState } from 'react';
import { arsenal } from '../data/skills';

/* Drawn like an engine node graph: one source node, an exec wire to each capability group. */
const ROW = 5.4; // rem

const Skills = () => {
  const [group, setGroup] = useState(0);
  const current = arsenal[group];
  const mid = (arsenal.length * ROW) / 2;

  const pick = setGroup;

  return (
    <section id="skills" className="screen arsenal" aria-labelledby="arsenal-title">
      <div className="wrap">
        <header className="head" data-reveal>
          <h2 id="arsenal-title" className="display">Systems, <em>wired together</em></h2>
          <p>Pick a node to trace what it drives.</p>
        </header>

        <div className="graph">
          <div className="graph-source" data-reveal="left" style={{ '--h': `${arsenal.length * ROW}rem` }}>
            <div className="node slab node-source">
              <span className="node-title">Event BeginPlay</span>
              <span className="node-sub">Prasham Desai</span>
            </div>
          </div>
          <svg className="graph-wires" viewBox={`0 0 100 ${arsenal.length * ROW}`} preserveAspectRatio="none" aria-hidden="true">
            {arsenal.map((g, i) => {
              const y = i * ROW + ROW / 2;
              const d = `M0 ${mid} C 55 ${mid}, 45 ${y}, 100 ${y}`;
              return <path key={g.id} d={d} className={i === group ? 'is-live' : ''} vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          <div className="graph-nodes" data-stagger="draw" role="tablist" aria-label="Capability groups" aria-orientation="vertical">
            {arsenal.map((g, i) => (
              <button
                key={g.id}
                id={`tab-${g.id}`}
                type="button"
                role="tab"
                aria-selected={i === group}
                aria-controls="arsenal-panel"
                tabIndex={i === group ? 0 : -1}
                className="node slab"
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  const next = (i + step + arsenal.length) % arsenal.length;
                  pick(next);
                  document.getElementById(`tab-${arsenal[next].id}`).focus();
                }}
              >
                <span className="pin" />
                <span className="node-title">{g.label}</span>
                <span className="node-sub">{g.pin}</span>
              </button>
            ))}
          </div>

          <div id="arsenal-panel" className="inspector slab" data-reveal="right" role="tabpanel" aria-labelledby={`tab-${current.id}`}>
            <div className="skill" key={current.id}>
              <div className="skill-top">
                <h3>{current.headline}</h3>
                <ul className="skill-items">
                  {current.items.map((i, n) => <li key={i} style={{ '--n': n }}>{i}</li>)}
                </ul>
              </div>
              <ol className="skill-did">
                {current.did.map((d, n) => <li key={d} style={{ '--n': n }}>{d}</li>)}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Skills;
