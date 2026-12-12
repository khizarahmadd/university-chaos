import { useState } from 'react';
import { Link } from 'react-router-dom';
import { del } from '../../api';
import { useAuth } from '../../auth';
import { useAction, useApi, useTitle } from '../../hooks';
import { dateTime } from '../../format';
import { Button, Confirm, Empty, Load, Notice, PageHeader, Table } from '../../components/ui';
import { CreditMeter } from './Registration';

export default function MyCourses() {
  useTitle('My courses');
  const { user } = useAuth();
  const state = useApi('/registrations/my', { poll: 15000 });
  const [leaving, setLeaving] = useState(null);
  const [drop, dropping, dropError] = useAction(async (id) => {
    const result = await del(`/registrations/${id}`);
    await state.reload(true);
    setLeaving(null);
    return result;
  }, { inline: true });

  const base = [
    { label: 'Code', render: (r) => <span translate="no">{r.code}</span> },
    { label: 'Course', key: 'title' },
    { label: 'Credit hours', key: 'creditHours', align: 'right' },
  ];
  const action = (label) => ({
    label: 'Action', hideLabel: true, align: 'right',
    render: (r) => <div className="actions no-print"><Button variant="quiet-danger" onClick={() => setLeaving(r)} aria-label={`${label} ${r.title}`}>{label}</Button></div>,
  });

  return (
    <>
      <PageHeader art="books" title="My courses" actions={state.data?.registered.length > 0 && <Button variant="secondary" onClick={() => window.print()}>Print registration slip</Button>}>
        {user.name}, <span translate="no">{user.rollNumber}</span>, semester {user.semester}
      </PageHeader>
      <Load state={state}>
        {(data) => (
          <>
            <CreditMeter used={data.totalCreditHours} max={data.maxCreditHours} />
            <section className="section">
              <h2>Registered</h2>
              {data.registered.length
                ? <Table caption="Registered courses" rows={data.registered} columns={[...base, { label: 'Registered on', render: (r) => dateTime(r.createdAt) }, action('Drop')]} />
                : <Empty title="No courses yet"><Link to="/registration">Choose your courses</Link></Empty>}
            </section>
            {data.waitlisted.length > 0 && (
              <section className="section">
                <h2>On the waitlist</h2>
                <Table caption="Waitlisted courses" rows={data.waitlisted} columns={[...base, { label: 'Your place', key: 'position', align: 'right' }, action('Leave waitlist')]} />
                <p className="section muted no-print" style={{ marginTop: '0.9rem' }}>When a seat becomes free, the first student in the queue gets it automatically and receives a notification.</p>
              </section>
            )}
            {leaving && (
              <Confirm danger title={`${leaving.status === 'waitlisted' ? 'Leave the waitlist for' : 'Drop'} ${leaving.code}?`} confirmLabel={leaving.status === 'waitlisted' ? 'Leave waitlist' : 'Drop course'}
                busy={!!dropping} onConfirm={() => drop(leaving._id)} onClose={() => setLeaving(null)}>
                <p>{leaving.status === 'waitlisted' ? 'You lose your place in the queue.' : 'Your seat goes to the next student on the waitlist. You may not get it back.'}</p>
                {dropError && <Notice tone="danger">{dropError}</Notice>}
              </Confirm>
            )}
          </>
        )}
      </Load>
    </>
  );
}
