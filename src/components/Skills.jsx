import { useState } from 'react';
import { Link } from 'react-router-dom';
import { arsenal, projectsUsing, evidence } from '../data/skills';
import { getMedia } from '../data/projectAssets';

/* Drawn like an engine node graph: one source node, an exec wire to each capability group. */
const ROW = 5; // rem

const Skills = () => {
  const [group, setGroup] = useState(0);
  const [item, setItem] = useState('Blueprints');
  const current = arsenal[group];
  const selected = current.items.find((i) => i.name === item) || current.items[0];
  const used = projectsUsing(selected);
  const shown = used.slice(0, 4);
  const rest = used.slice(4);
  const mid = (arsenal.length * ROW) / 2;

  const first = (g) => (g.items.find((i) => projectsUsing(i).length) || g.items[0]).name;
  const pick = (i) => { setGroup(i); setItem(first(arsenal[i])); };

  return (
    <section id="skills" className="screen arsenal" aria-labelledby="arsenal-title">
      <div className="wrap">
        <header className="head" data-reveal>
          <h2 id="arsenal-title" className="display">Systems, <em>wired together</em></h2>
          <p>Pick a node, then a skill, to see where I used it.</p>
        </header>

        <div className="graph">
          <div className="graph-source" data-reveal="left" style={{ '--h': `${arsenal.length * ROW}rem` }}>
            <div className="node node-source">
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
                className="node"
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

          <div id="arsenal-panel" className="inspector" data-reveal="right" role="tabpanel" aria-labelledby={`tab-${current.id}`}>
            <ul className="pins" key={current.id}>
              {current.items.map((i, n) => (
                <li key={i.name} style={{ '--n': n }}>
                  <button type="button" aria-pressed={i.name === selected.name} onClick={() => setItem(i.name)}>
                    {i.name}
                    {projectsUsing(i).length > 0 && <sup>{projectsUsing(i).length}</sup>}
                  </button>
                </li>
              ))}
            </ul>
            <div className="refs" aria-live="polite" key={selected.name}>
              <h3>{selected.name}</h3>
              <p>{used.length ? `Used in ${used.length} ${used.length === 1 ? 'case study' : 'case studies'}.` : `Part of my ${current.label} toolkit. No single case study is tagged with it.`}</p>
              {shown.length > 0 && (
                <ul className="proof">
                  {shown.map((p) => (
                    <li key={p.id}>
                      <Link to={`/project/${p.id}`} data-cursor="Open case study">
                        <img src={getMedia(p.id).cover.src} alt="" width="1024" height="500" loading="lazy" />
                        <strong>{p.title}</strong>
                        <span>{evidence(selected, p)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {rest.length > 0 && (
                <ul className="proof-rest" aria-label="Also used in">
                  {rest.map((p) => (
                    <li key={p.id}><Link to={`/project/${p.id}`}><img src={getMedia(p.id).icon.src} alt="" width="28" height="28" loading="lazy" />{p.title}</Link></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Skills;
