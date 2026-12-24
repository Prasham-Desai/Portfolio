import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../lib/motion';
import { roles, pipeline, education, history } from '../data/profile';

/* Months since October 2022: every point and bar sits at its real date. */
const at = (year, month) => (year - 2022) * 12 + month - 10;
const END = at(2027, 7);
const pct = (m) => `${(m / END) * 100}%`;
const NOW = at(2026, 12) + 0.75;
const HOLD = 2600;
const [parsewave, indianic] = roles;
const year = (y) => history.find((h) => h.year === y);

const steps = [
  { id: 'edu', from: at(2022, 11), to: at(2026, 9), title: 'Computer Science degree', short: 'Computer Science', where: 'LJ Institute of Engineering and Technology', period: education.period, place: education.place, points: [`${education.degree}, ${education.school}.`, year('2022').body] },
  { id: 'first', from: at(2023, 1), to: at(2025, 1), title: 'First games', short: 'First games', where: 'Personal projects', period: '2023 – 2024', place: 'Unity', points: [year('2023').body, year('2024').body] },
  { id: 'indianic', from: at(2025, 5), to: at(2026, 5), title: indianic.role, short: 'IndiaNIC', where: indianic.company, period: indianic.period, place: indianic.place, points: indianic.points },
  { id: 'solo', from: at(2026, 1), to: at(2026, 11), title: 'Unreal Engine specialization', short: 'Unreal Engine 5', where: 'Independent', period: '2026', place: 'Unreal Engine 5', points: ['Built projects spanning 2D action platformers, 3D platforming and vehicle simulation.', 'Worked through Chaos Vehicles, Behavior Trees and NavMesh AI, UMG interfaces and camera blending in Blueprints.'] },
  { id: 'parsewave', from: at(2026, 11), to: NOW, title: parsewave.role, short: 'Parsewave', where: parsewave.company, period: parsewave.period, place: parsewave.place, now: true, points: parsewave.points.slice(1) },
];

const Experience = () => {
  const [step, setStep] = useState(steps.length - 1);
  const [playing, setPlaying] = useState(false);
  const root = useRef(null);
  const now = steps[step];

  // The first time the section arrives, the line runs from 2022 to today and stops there.
  useEffect(() => {
    if (reducedMotion() || window.innerWidth <= 1000) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setStep(0);
      setPlaying(true);
    }, { threshold: 0.6 });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    if (step === steps.length - 1) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setStep(step + 1), HOLD);
    return () => clearTimeout(t);
  }, [playing, step]);

  const pick = (i) => { setPlaying(false); setStep(i); };
  const toggle = () => {
    if (playing) { setPlaying(false); return; }
    setStep(0);
    setPlaying(true);
  };

  return (
    <section ref={root} id="experience" className="screen career" aria-labelledby="exp-title">
      <div className="wrap">
        <header className="head">
          <h2 id="exp-title" className="display">Career <em>timeline</em></h2>
          <button type="button" className="btn btn-small line-play" onClick={toggle}>{playing ? 'Pause' : 'Replay'}</button>
        </header>

        <div className="line" data-reveal style={{ '--at': pct(now.from), '--from': pct(now.from), '--span': pct(now.to - now.from) }}>
          <div className="line-rail" aria-hidden="true">
            <i className="line-fill" />
            <i className="line-span" key={now.id} />
            <i className="line-comet" />
            {[2023, 2024, 2025, 2026, 2027].map((y) => <span key={y} style={{ left: pct(at(y, 1)) }}>{y}</span>)}
          </div>
          <ol>
            {steps.map((s, i) => (
              <li key={s.id} className={i % 2 ? 'is-low' : ''} style={{ left: pct(s.from) }}>
                <button type="button" aria-pressed={i === step} className={i <= step ? 'is-lit' : ''} onClick={() => pick(i)}>
                  <i aria-hidden="true" />
                  <span><strong>{s.short}</strong><small>{s.period}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <ol className="entries">
          {steps.map((s, i) => (
            <li key={s.id} className={`entry slab ${i === step ? 'is-on' : ''}`}>
              <div className="entry-head">
                <p className="entry-when">{s.period}</p>
                <h3>{s.where}</h3>
                <p>{s.title}</p>
                <p className="entry-place">{s.place}</p>
              </div>
              <div className="entry-body">
                <ul className="points">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
                {s.now && <p className="entry-flow">{pipeline.map((x) => <span key={x.step}>{x.step}</span>)}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default Experience;
