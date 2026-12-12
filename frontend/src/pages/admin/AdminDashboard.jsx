import { Link } from 'react-router-dom';
import { useApi, useTitle } from '../../hooks';
import { plural } from '../../format';
import { Empty, Load, Table } from '../../components/ui';
import { Seats } from '../../components/Seats';
import Home from '../../components/Home';

export default function AdminDashboard() {
  useTitle('Admin portal');
  const state = useApi('/admin/stats', { poll: 10000 });
  return (
    <Load state={state} lines={8}>
      {(s) => {
        const parts = [
          ['paid', 'Paid', s.challansPaid, 'paid'],
          ['unpaid', 'Unpaid', s.challansUnpaid, 'generated'],
          ['rejected', 'Rejected', s.challansRejected, 'rejected'],
        ];
        const full = s.nearlyFullCourses.length;
        return (
          <Home
            facts={[['Students', s.totalStudents], ['Challans paid', s.challansPaid], ['Challans unpaid', s.challansUnpaid], ['Registrations today', s.registrationsToday], ['Courses nearly full', full]]}
            boxes={[
              { to: '/admin/courses', art: 'books', title: 'Courses', info: `${plural(s.totalCourses, 'course')}, ${full} nearly full.` },
              { to: '/admin/challans', art: 'fee', title: 'Challans', info: `${s.challansUnpaid} unpaid, ${s.challansRejected} rejected.` },
              { to: '/admin/registration', art: 'door', title: 'Registration and reports', info: 'Open or close the window, export lists.' },
              { to: '/admin/exams', art: 'calendar', title: 'Exams and date sheet', info: 'Plan exams, find clashes and publish.' },
              { to: '/admin/results', art: 'cap', title: 'Results', info: 'Check, correct and publish marks.' },
              { to: '/admin/students', art: 'people', title: 'Students', info: `Search ${plural(s.totalStudents, 'student')}, mark defaulters.` },
              { to: '/verify', art: 'verify', title: 'Verify a challan', info: 'Check if a fee slip is genuine.' },
            ]}
          >
            <section className="panel">
              <h2>Fee challans</h2>
              <div className="split" aria-hidden="true">{parts.map(([key, , n]) => n > 0 && <i key={key} className={`c-${key}`} style={{ flexGrow: n }} />)}</div>
              <ul className="legend">
                {parts.map(([key, label, n, status]) => (
                  <li key={key}><i className={`c-${key}`} aria-hidden="true" /><Link to={`/admin/challans?status=${status}`}>{label}</Link> <strong>{n}</strong></li>
                ))}
              </ul>
            </section>
            <section className="section">
              <h2>Courses with 5 seats or fewer</h2>
              {full ? (
                <Table caption="Nearly full courses" rows={s.nearlyFullCourses} columns={[
                  { label: 'Course', render: (c) => <span>{c.title}<small translate="no">{c.code}</small></span> },
                  { label: 'Semester', key: 'semester', align: 'right' },
                  { label: 'Seats', render: (c) => <Seats total={c.totalSeats} taken={c.enrolledCount} /> },
                  { label: 'Registrations', hideLabel: true, align: 'right', render: (c) => <Link to={`/admin/registration?course=${c._id}`} aria-label={`See ${plural(c.enrolledCount, 'registration')} in ${c.title}`}>See students</Link> },
                ]} />
              ) : <Empty title="All courses have enough seats" />}
            </section>
          </Home>
        );
      }}
    </Load>
  );
}
