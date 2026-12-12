import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { homeFor, useAuth } from '../auth';
import { useTitle } from '../hooks';
import { Button, Field, Notice } from '../components/ui';
import Scene, { Logo } from '../components/Scene';
import { loadPages } from './PortalPage';

const DOORS = {
  student: {
    title: 'Student log in', text: 'Use your roll number or university email.', picture: 'gate', placeholder: 'FA24-BCS-001…',
    other: 'admin', question: 'Admin or teacher?', link: 'Use the admin log in',
  },
  admin: {
    title: 'Admin log in', text: 'For admins and teachers.', picture: 'campus', placeholder: 'ADMIN-001…',
    other: 'student', question: 'Student?', link: 'Use the student log in',
  },
};

function LoginForm({ kind }) {
  const door = DOORS[kind];
  useTitle(door.title);
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const form = useRef(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { loadPages(kind).catch(() => {}); }, [kind]);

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
      const loggedIn = await login(rollNumber.trim(), password, kind);
      return navigate(from || homeFor(loggedIn), { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
      return setBusy(false);
    }
  }

  return (
    <Scene picture={door.picture}>
      <main className="entry frame">
        <Logo />
        <h1>{door.title}</h1>
        <p>{door.text}</p>
        <form ref={form} onSubmit={submit} noValidate>
          {errors.form && <Notice tone="danger">{errors.form}</Notice>}
          <Field label="Roll number or email" name="rollNumber" autoComplete="username" spellCheck={false} autoCapitalize="none" placeholder={door.placeholder} error={errors.rollNumber} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
          <Button type="submit" busy={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
        </form>
        <p>{door.question} <Link to={`/login/${door.other}`}>{door.link}</Link></p>
      </main>
    </Scene>
  );
}

export default function Login() {
  const kind = useParams().kind === 'admin' ? 'admin' : 'student';
  return <LoginForm key={kind} kind={kind} />;
}
