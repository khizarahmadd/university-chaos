import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useApi } from '../hooks';

const LINKS = {
  student: [
    ['/dashboard', 'Dashboard'], ['/fee', 'Fee and challan'], ['/registration', 'Course registration'], ['/my-courses', 'My courses'],
    ['/date-sheet', 'My date sheet'], ['/exams', 'Take exam'], ['/results', 'My results'], ['/notifications', 'Notifications'],
  ],
  admin: [
    ['/admin', 'Dashboard'], ['/admin/courses', 'Courses'], ['/admin/challans', 'Challans'], ['/admin/registration', 'Registration and reports'],
    ['/admin/exams', 'Exams and date sheet'], ['/admin/results', 'Results'], ['/admin/students', 'Students'],
  ],
  teacher: [['/admin/exams', 'Exams and date sheet'], ['/admin/results', 'Results']],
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

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar no-print" data-open={open || undefined}>
        <div className="sidebar-top">
          <span className="brand"><img src="/icon.svg" width="30" height="30" alt="" />University Chaos</span>
          <button type="button" className="menu-button" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        <div className="sidebar-body" id="main-nav">
          <nav aria-label="Main">
            {LINKS[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/admin'}>
                {label}
                {to === '/notifications' && <UnreadCount />}
              </NavLink>
            ))}
            <NavLink to="/verify">Verify a challan</NavLink>
          </nav>
          <div className="account">
            <strong>{user.name}</strong>
            <span translate="no">{user.rollNumber}</span>
            <button type="button" className="text-button" onClick={logout}>Log out</button>
          </div>
        </div>
      </aside>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
