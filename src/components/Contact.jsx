import { useState } from 'react';
import { profile } from '../data/profile';
import SocialLinks from './SocialLinks';
import { ArrowIcon, CheckIcon, CopyIcon } from './SocialIcons';

// EmailJS public identifiers (safe to ship in client code).
const SERVICE_ID = 'service_yiloj2l';
const TEMPLATE_ID = 'template_p7d29ke';
const PUBLIC_KEY = 'B8cSW7XNCqrznUZxc';

const TYPES = ['Job Opportunity', 'Freelance Project', 'Collaboration', 'Other'];
const EMPTY = { name: '', email: '', opportunity: '', company: '', message: '' };

const validate = (f) => {
  const e = {};
  if (!f.name.trim()) e.name = 'Enter your name.';
  if (!f.email.trim()) e.email = 'Enter your email so I can reply.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = 'That email address looks incomplete.';
  if (!f.opportunity) e.opportunity = 'Choose what this is about.';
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

const Contact = () => {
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
    } catch (err) {
      console.error('EmailJS error:', err);
      setStatus('error');
    }
  };

  const fallback = `mailto:${profile.email}?subject=${encodeURIComponent(form.opportunity || 'Hello')}&body=${encodeURIComponent(`Name: ${form.name}\nCompany: ${form.company}\n\n${form.message}`)}`;

  return (
    <section id="contact" className="screen contact" aria-labelledby="contact-title">
      <div className="wrap contact-grid">
          <div className="contact-say">
            <h2 id="contact-title" className="mega chrome-text">Let’s build something playable</h2>
            <p data-reveal>Open to studio roles, freelance projects and collaborations. Based in {profile.location}, open to remote work and relocation.</p>
            <div className="address" data-reveal>
              <a href={`mailto:${profile.email}`}>{profile.email.split('@')[0]}<wbr />@{profile.email.split('@')[1]}</a>
              <button type="button" className={copied ? 'is-copied' : ''} onClick={copy} aria-label="Copy email address" title="Copy email address">{copied ? <CheckIcon /> : <CopyIcon />}</button>
              <span className="sr" role="status">{copied ? 'Email address copied' : ''}</span>
            </div>
            <div data-reveal><SocialLinks size="big" /></div>
          </div>

          <div className="contact-form" data-reveal="right">
            {status === 'sent' ? (
              <div className="sent" role="status">
                <h3>Thanks for writing.</h3>
                <p>Your message is on its way. I’ll reply to the email address you gave.</p>
                <button type="button" className="btn" onClick={() => setStatus('idle')}>Send another</button>
              </div>
            ) : (
              <form className="form slab" onSubmit={submit} noValidate>
                <fieldset className={errors.opportunity ? 'has-error' : ''}>
                  <legend>What is this about?</legend>
                  <div className="topics">
                    {TYPES.map((t, i) => (
                      <label key={t}>
                        <input {...bind('opportunity')} id={i ? `c-opportunity-${i}` : 'c-opportunity'} type="radio" value={t} checked={form.opportunity === t} />
                        <span>{t}</span>
                      </label>
                    ))}
                  </div>
                  {errors.opportunity && <p id="c-opportunity-error" className="field-error">{errors.opportunity}</p>}
                </fieldset>
                <Field name="name" label="Name" error={errors.name}><input type="text" autoComplete="name" {...bind('name')} /></Field>
                <Field name="email" label="Email" error={errors.email}><input type="email" autoComplete="email" {...bind('email')} /></Field>
                <Field name="company" label="Company (optional)"><input type="text" autoComplete="organization" {...bind('company')} /></Field>
                <Field name="message" label="Message" error={errors.message}><textarea rows={3} {...bind('message')} /></Field>
                <button type="submit" className="btn btn-solid form-send" disabled={status === 'sending'}>
                  {status === 'sending' ? <><span className="spinner" /> Sending</> : <>Send message <ArrowIcon /></>}
                </button>
                <div role="alert" className="form-alert">
                  {status === 'error' && <p>The message didn’t send. <a href={fallback}>Send it from your email app</a> instead.</p>}
                  {status === 'wait' && <p>You just sent one. Try again in 30 seconds.</p>}
                </div>
              </form>
            )}
          </div>
      </div>
    </section>
  );
};

export default Contact;
