import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { homeFor, useAuth } from '../auth';
import { useTitle } from '../hooks';
import { Button, Field, Notice } from '../components/ui';
import { Slip } from '../components/Slip';

// The old paper queue in four seconds: a slip is printed, filled in and stamped.
function PrintedSlip() {
  const scope = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power2.out' } })
        .from('.slip', { yPercent: -103, duration: 1.5, ease: 'steps(14)' })
        .from('dd', { autoAlpha: 0, x: -10, duration: 0.3, stagger: 0.12 }, '-=0.1')
        .fromTo('.stamp', { autoAlpha: 0, scale: 2.4, rotation: -22 }, { autoAlpha: 1, scale: 0.96, rotation: -9, duration: 0.28, ease: 'power3.in' }, '+=0.25')
        .to('.stamp', { scale: 1, duration: 0.2 })
        .fromTo('.slip', { y: 4, rotation: 0.5 }, { y: 0, rotation: 0, duration: 0.4 }, '<-0.05');
    });
  }, { scope });

  return (
    <div className="printer" ref={scope} aria-hidden="true">
      <div className="printer-slot" />
      <div className="printer-paper">
        <Slip
          status="paid" title="Fee challan" number="CH-2027S-00000"
          rows={[['Student', 'Your name'], ['Term', 'Spring 2027'], ['Fee', 'Received'], ['Seat', 'Reserved'], ['Queue', 'None']]}
          stamp={<div className="stamp" data-tone="ink">Paid</div>}
        />
      </div>
    </div>
  );
}

export default function Login() {
  useTitle('Log in');
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const form = useRef(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from || homeFor(user)} replace />;

  async function submit(e) {
    e.preventDefault();
    const { rollNumber, password } = Object.fromEntries(new FormData(e.currentTarget));
    const missing = {
      ...(!rollNumber.trim() && { rollNumber: 'Enter your roll number or email' }),
      ...(!password && { password: 'Enter your password' }),
    };
    setErrors(missing);
    const first = Object.keys(missing)[0];
    if (first) return form.current.elements[first].focus();
    setBusy(true);
    try {
      const loggedIn = await login(rollNumber.trim(), password);
      return navigate(from || homeFor(loggedIn), { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
      return setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="login-form">
        <span className="brand"><img src="/icon.svg" width="30" height="30" alt="" />University Chaos</span>
        <h1><span>Skip the queue.</span> <span>Keep your seat.</span></h1>
        <p>Pay your fee, register for courses and see your results.</p>
        <form ref={form} onSubmit={submit} noValidate>
          {errors.form && <Notice tone="danger">{errors.form}</Notice>}
          <Field label="Roll number or email" name="rollNumber" autoComplete="username" spellCheck={false} autoCapitalize="none" placeholder="FA24-BCS-001…" error={errors.rollNumber} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
          <Button type="submit" busy={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
        </form>
        <p className="login-verify">Received a challan from someone? <Link to="/verify">Check that it is genuine</Link></p>
      </div>
      <PrintedSlip />
    </main>
  );
}
