import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../auth';
import { useApi } from '../hooks';
import Art from './Art';
import { Logo } from './Scene';

const LINKS = {
  student: [
    ['/dashboard', 'My portal', 'columns'], ['/fee', 'Fee and challan', 'fee'], ['/registration', 'Course registration', 'seats'], ['/my-courses', 'My courses', 'books'],
    ['/date-sheet', 'My date sheet', 'calendar'], ['/exams', 'Take exam', 'clock'], ['/results', 'My results', 'cap'], ['/notifications', 'Notifications', 'bell'],
  ],
  admin: [
    ['/admin', 'Admin portal', 'columns'], ['/admin/courses', 'Courses', 'books'], ['/admin/challans', 'Challans', 'fee'], ['/admin/registration', 'Registration and reports', 'door'],
    ['/admin/exams', 'Exams and date sheet', 'calendar'], ['/admin/results', 'Results', 'cap'], ['/admin/students', 'Students', 'people'],
  ],
  teacher: [['/admin/exams', 'Exams and date sheet', 'calendar'], ['/admin/results', 'Results', 'cap']],
};

function UnreadCount() {
  const { data, reload } = useApi('/notifications/my', { poll: 20000 });
  useEffect(() => {
    const refresh = () => reload(true);
    window.addEventListener('notifications-read', refresh);
    return () => window.removeEventListener('notifications-read', refresh);
  }, [reload]);
  return data?.unread ? <span className="count">{data.unread}<span className="sr-only"> unread</span></span> : null;
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  // The portal home shows the sections as boxes, so it needs no side menu.
  // Opening a section swings the menu in like a gate (see theme.css).
  if (user.role !== 'teacher' && pathname === homeFor(user)) {
    return <main id="main" className="home" tabIndex={-1}><Outlet /></main>;
  }

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar marble no-print" data-open={open || undefined}>
        <div className="sidebar-top">
          <Link className="brand" to={homeFor(user)} aria-label="Portal home"><Logo light /></Link>
          <button type="button" className="menu-button" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        <div className="sidebar-body" id="main-nav">
          <nav aria-label="Main">
            {[...LINKS[user.role], ['/verify', 'Verify a challan', 'verify']].map(([to, label, art], i) => (
              <NavLink key={to} to={to} end={to === '/admin'} style={{ '--i': i }}>
                <Art name={art} />
                <span>{label}</span>
                {to === '/notifications' && <UnreadCount />}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <strong>{user.name}</strong>
            <span translate="no">{user.rollNumber}</span>
            <button type="button" className="text-button" onClick={logout}>Log out</button>
          </div>
        </div>
      </aside>
      <main id="main" className="page" key={pathname} tabIndex={-1}>
        {children || <Outlet />}
      </main>
    </div>
  );
}
