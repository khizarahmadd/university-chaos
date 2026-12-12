import { Link } from 'react-router-dom';
import { useApi, useTitle } from '../../hooks';
import { plural } from '../../format';
import { Empty, Load, PageHeader, Table } from '../../components/ui';
import { Seats } from '../../components/Seats';

export default function AdminDashboard() {
  useTitle('Admin dashboard');
  const state = useApi('/admin/stats', { poll: 10000 });
  return (
    <>
      <PageHeader title="Dashboard">Numbers update by themselves every 10 seconds.</PageHeader>
      <Load state={state} lines={7}>
        {(s) => {
          const parts = [
            ['paid', 'Paid', s.challansPaid, 'paid'],
            ['unpaid', 'Unpaid', s.challansUnpaid, 'generated'],
            ['rejected', 'Rejected', s.challansRejected, 'rejected'],
          ];
          return (
            <>
              <dl className="figures">
                <div><dt>Students</dt><dd>{s.totalStudents}</dd></div>
                <div><dt>Registrations today</dt><dd>{s.registrationsToday}</dd></div>
                <div><dt>Courses</dt><dd>{s.totalCourses}</dd></div>
                <div><dt>Courses nearly full</dt><dd>{s.nearlyFullCourses.length}</dd></div>
              </dl>
              <section className="section panel">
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
                {s.nearlyFullCourses.length ? (
                  <Table caption="Nearly full courses" rows={s.nearlyFullCourses} columns={[
                    { label: 'Course', render: (c) => <span>{c.title}<small translate="no">{c.code}</small></span> },
                    { label: 'Semester', key: 'semester', align: 'right' },
                    { label: 'Seats', render: (c) => <Seats total={c.totalSeats} taken={c.enrolledCount} /> },
                    { label: 'Registrations', hideLabel: true, align: 'right', render: (c) => <Link to={`/admin/registration?course=${c._id}`} aria-label={`See ${plural(c.enrolledCount, 'registration')} in ${c.title}`}>See students</Link> },
                  ]} />
                ) : <Empty title="All courses have enough seats" />}
              </section>
            </>
          );
        }}
      </Load>
    </>
  );
}
