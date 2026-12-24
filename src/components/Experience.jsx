import { path } from '../data/profile';

/** The professional path in one view: every job, role and detail is open at once. */
const Experience = () => (
  <div id="experience" className="path">
    <h3 className="path-title" data-reveal>Professional trajectory</h3>
    <ol className="path-steps" data-stagger="rise">
      {path.map((s) => (
        <li key={s.id} className={`path-step is-${s.id}`}>
          <p className="path-when">{s.period}</p>
          <div className="path-body">
            <h4>{s.company}</h4>
            {s.place && <p className="path-place">{s.place}</p>}
            <div className="path-roles">
              {s.roles.map((r) => (
                <section key={r.title}>
                  <h5>{r.title}</h5>
                  {r.period && <p className="path-span">{r.period}</p>}
                  <ul>{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ol>
  </div>
);

export default Experience;
