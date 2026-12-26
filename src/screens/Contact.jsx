import { useRef, useState } from 'react';
import { gsap } from 'gsap';
import { profile } from '../data/profile';
import { play } from '../lib/sound';
import { calm } from '../lib/settings';
import { getWorld } from '../lib/world';
import useEnter from '../ui/useEnter';
import Socials from '../ui/Socials';
import { ArrowIcon, CheckIcon, CopyIcon } from '../ui/Icons';

// EmailJS public identifiers (safe to ship in client code).
const SERVICE_ID = 'service_yiloj2l';
const TEMPLATE_ID = 'template_p7d29ke';
const PUBLIC_KEY = 'B8cSW7XNCqrznUZxc';

// The words the mail carries, the words on the card, and its sign.
const TYPES = [
  ['Job Opportunity', 'Studio role', 'M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2.500'],
  ['Freelance Project', 'Freelance project', 'M4 20l3.500-1L19 7.500 16.500 5 5 16.500zM14.500 7l2.500 2.500M12 20h8'],
  ['Collaboration', 'Collaboration', 'M9 6.500a5.500 5.500 0 1 0 .01 0M15 6.500a5.500 5.500 0 1 0 .01 0'],
  ['Other', 'Something else', 'M4 5h16v11h-9l-4.500 4v-4H4zM8 10.500h.01M12 10.500h.01M16 10.500h.01'],
];
const EMPTY = { name: '', email: '', opportunity: '', company: '', message: '' };

const validate = (f) => {
  const e = {};
  if (!f.name.trim()) e.name = 'Enter your name.';
  if (!f.email.trim()) e.email = 'Enter your email.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = 'This looks incomplete.';
  if (!f.opportunity) e.opportunity = 'Choose one.';
  if (!f.message.trim()) e.message = 'Write a short message.';
  return e;
};

const Field = ({ name, label, error, children }) => (
  <div className={`field field-${name} ${error ? 'has-error' : ''}`}>
    <label htmlFor={`c-${name}`}>{label}</label>
    {children}
    {error && <p id={`c-${name}-error`} className="field-error">{error}</p>}
  </div>
);

/** A sent message leaves as a paper lantern: down from the form, onto the lake, and away. */
const release = (el, from) => {
  if (!el || calm()) return;
  const w = window.innerWidth, h = window.innerHeight, small = w <= 900 || w / h <= 0.8;
  const start = from.getBoundingClientRect(), x0 = start.left + start.width / 2, y0 = Math.min(h * 0.7, start.top + start.height * 0.3);
  const x1 = w * (small ? 0.62 : 0.46), y1 = h * (small ? 0.6 : 0.82), x2 = w * (small ? 0.72 : 0.56), y2 = h * 0.655;
  gsap.timeline()
    .set(el, { display: 'block' })
    .fromTo(el, { x: x0, y: y0, scale: 0.3, opacity: 0, rotation: -8 }, { scale: 1.5, opacity: 1, rotation: 3, duration: 0.9, ease: 'power2.out' })
    .to(el, { x: x1, duration: 2.2, ease: 'sine.inOut' }, 0.7)
    .to(el, { y: y1, scale: 1, rotation: 0, duration: 2.2, ease: 'power1.in' }, 0.7)
    .call(() => { getWorld()?.drop(x1 / w, (y1 + 20) / h, 0.9); play('light'); getWorld()?.pulse(); }, null, 2.9)
    .to(el, { x: x2, y: y2, scale: 0.2, duration: 13, ease: 'power1.out' }, 3.1)
    .to(el, { opacity: 0, duration: 2 }, 14);
};

const Contact = () => {
  const root = useRef(null), sheet = useRef(null), lantern = useRef(null);
  useEnter(root);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [lastSent, setLastSent] = useState(0);
  const [copied, setCopied] = useState(false);

  const bind = (name) => ({
    id: `c-${name}`,
    name,
    value: form[name],
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `c-${name}-error` : undefined,
    onChange: (e) => {
      setForm((f) => ({ ...f, [name]: e.target.value }));
      if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
    },
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { window.location.href = `mailto:${profile.email}`; }
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      play('error');
      document.getElementById(`c-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    if (status === 'sending') return;
    if (Date.now() - lastSent < 30000) { setStatus('wait'); return; }
    setStatus('sending');
    try {
      const { default: emailjs } = await import('@emailjs/browser');
      await emailjs.send(SERVICE_ID, TEMPLATE_ID, { ...form, company: form.company || 'Not specified' }, PUBLIC_KEY);
      setLastSent(Date.now());
      setForm(EMPTY);
      setStatus('sent');
      play('success');
      release(lantern.current, sheet.current);
    } catch (err) {
      console.error('EmailJS error:', err);
      setStatus('error');
      play('error');
    }
  };

  const fallback = `mailto:${profile.email}?subject=${encodeURIComponent(form.opportunity || 'Hello')}&body=${encodeURIComponent(`Name: ${form.name}\nCompany: ${form.company}\n\n${form.message}`)}`;

  return (
    <section ref={root} className="screen contact" aria-labelledby="contact-h">
      <div className="contact-say">
        <h1 id="contact-h" className="h1" data-in="title">Let’s build something playable</h1>
        <p className="lead" data-in="up">Open to studio roles, freelance projects and collaborations. Based in {profile.location}, open to remote work and relocation.</p>
        <div className="address" data-in="up">
          <a href={`mailto:${profile.email}`}>{profile.email.split('@')[0]}<wbr />@{profile.email.split('@')[1]}</a>
          <button type="button" className="round" onClick={copy} aria-label="Copy email address" data-hint="Copy email address">{copied ? <CheckIcon /> : <CopyIcon />}</button>
          <span className="sr" role="status">{copied ? 'Email address copied' : ''}</span>
        </div>
        <div data-in="up"><Socials /></div>
      </div>

      <div ref={sheet} className="contact-form plate" data-in="right">
        {status === 'sent' ? (
          <div className="sent" role="status">
            <h2 className="glint">It’s on the water</h2>
            <p>Thanks for writing. Your message is on its way, and I’ll reply to the email address you gave.</p>
            <button type="button" className="btn" onClick={() => setStatus('idle')}>Send another</button>
          </div>
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            <div className="form-head"><h2>Send a letter</h2></div>
            <fieldset className={errors.opportunity ? 'has-error' : ''}>
              <legend>What is this about?</legend>
              <div className="topics" data-sfx="toggle">
                {TYPES.map(([t, label, sign], i) => (
                  <label key={t}>
                    <input {...bind('opportunity')} id={i ? `c-opportunity-${i}` : 'c-opportunity'} type="radio" value={t} checked={form.opportunity === t} data-first={i ? undefined : true} />
                    <span><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={sign} /></svg>{label}</span>
                  </label>
                ))}
              </div>
              {errors.opportunity && <p id="c-opportunity-error" className="field-error">{errors.opportunity}</p>}
            </fieldset>
            <Field name="name" label="Name" error={errors.name}><input type="text" autoComplete="name" {...bind('name')} /></Field>
            <Field name="email" label="Email" error={errors.email}><input type="email" autoComplete="email" {...bind('email')} /></Field>
            <Field name="company" label={<>Company <small>optional</small></>}><input type="text" autoComplete="organization" {...bind('company')} /></Field>
            <Field name="message" label="Message" error={errors.message}><textarea rows={4} data-lenis-prevent {...bind('message')} /></Field>
            <div className="form-end">
            <button type="submit" className="btn btn-main form-send" disabled={status === 'sending'}>
              {status === 'sending' ? <><span className="spin" /> Sending</> : <>Send message <ArrowIcon /></>}
            </button>
            <div role="alert" className="form-alert">
              {status === 'error' && <p>The message didn’t send. <a href={fallback}>Send it from your email app</a> instead.</p>}
              {status === 'wait' && <p>You just sent one. Try again in 30 seconds.</p>}
            </div>
            </div>
          </form>
        )}
      </div>
      <div ref={lantern} className="lantern" aria-hidden="true"><i /></div>
    </section>
  );
};

export default Contact;
