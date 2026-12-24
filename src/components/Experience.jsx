import { useLayoutEffect, useRef } from 'react';
import { path } from '../data/profile';
import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';

const steps = path.flatMap((job) => job.roles.map((role) => ({
  key: `${job.id}-${role.title}`,
  title: role.title,
  when: role.period || job.period,
  where: [job.company, job.place].filter(Boolean).join(', '),
  points: role.points,
})));

/** Four roles as one staircase. Everything is readable at once; a block climbs to the current role. */
const Experience = () => {
  const root = useRef(null);
  const block = useRef(null);

  useLayoutEffect(() => {
    if (reducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      const stairs = gsap.utils.toArray('.stair');
      const wide = window.innerWidth > 1000;
      if (!wide) {
        stairs.forEach((el) => gsap.from(el, { opacity: 0, x: -60, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));
        return;
      }
      const last = stairs[stairs.length - 1];
      const spots = stairs.map((el) => ({ x: el.offsetLeft - last.offsetLeft, y: el.offsetTop - last.offsetTop }));
      const tl = gsap.timeline({ paused: true });
      tl.from(stairs, { y: (i, el) => el.offsetHeight + 60, duration: 1.15, ease: 'expo.out', stagger: 0.14 }, 0)
        .from('.stair-text > *', { opacity: 0, y: 18, duration: 0.6, ease: 'power2.out', stagger: 0.03 }, 0.55)
        .fromTo(block.current, { ...spots[0], opacity: 0 }, { opacity: 1, duration: 0.25 }, 1.1);
      spots.slice(1).forEach((spot, i) => {
        const at = 1.4 + i * 0.52;
        tl.to(block.current, { x: spot.x, duration: 0.46, ease: 'none' }, at)
          .to(block.current, { y: spot.y - 46, duration: 0.26, ease: 'power2.out' }, at)
          .to(block.current, { y: spot.y, duration: 0.2, ease: 'power2.in' }, at + 0.26);
      });
      ScrollTrigger.create({ trigger: root.current, start: 'top 45%', onEnter: () => tl.play() });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="careers" className="screen careers" aria-labelledby="careers-title">
      <div className="climb">
        <header className="climb-head">
          <h2 id="careers-title" className="display">Experience</h2>
          <p>From Unity trainee to building complete games in Unreal Engine 5.</p>
        </header>
        <ol className="stairs">
          {steps.map((s, i) => (
            <li key={s.key} className={`stair stair-${i + 1}`}>
              {i === steps.length - 1 && (
                <svg ref={block} className="climber" viewBox="0 0 40 44" aria-hidden="true">
                  <path className="climber-top" d="M20 0 40 11 20 22 0 11Z" />
                  <path className="climber-left" d="M0 11 20 22V44L0 33Z" />
                  <path className="climber-right" d="M40 11 20 22V44L40 33Z" />
                </svg>
              )}
              <div className="stair-text">
                <p className="stair-when">{s.when}</p>
                <h3>{s.title}</h3>
                <p className="stair-where">{s.where}</p>
                <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default Experience;
