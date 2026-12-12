import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { del, post } from '../../api';
import { useApi, useTitle } from '../../hooks';
import { useToast } from '../../components/Toast';
import { dateTime, plural } from '../../format';
import { Button, Confirm, Empty, Field, Load, Notice, PageHeader, Status } from '../../components/ui';
import { Seats } from '../../components/Seats';

export function CreditMeter({ used, max }) {
  return (
    <div className="meter">
      <span><strong>{used} of {max}</strong> credit hours used</span>
      <span className="meter-track" aria-hidden="true">{Array.from({ length: max }, (_, i) => <i key={i} data-on={i < used || undefined} />)}</span>
    </div>
  );
}

export default function Registration() {
  useTitle('Course registration');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  // Seats are refreshed every 5 seconds, so students see them fill up.
  const list = useApi('/courses?limit=100', { poll: 5000 });
  const mine = useApi('/registrations/my', { poll: 15000 });
  const fee = useApi('/exams/my'); // tells if the fee blocks this student
  const [busy, setBusy] = useState(null);
  const [errors, setErrors] = useState({});
  const [dropping, setDropping] = useState(null);

  async function change(course, request) {
    if (busy) return;
    setBusy(course._id);
    setErrors((e) => ({ ...e, [course._id]: null }));
    try {
      toast.success((await request()).message);
    } catch (err) {
      setErrors((e) => ({ ...e, [course._id]: err.message }));
    }
    await Promise.all([list.reload(true), mine.reload(true)]);
    setBusy(null);
    setDropping(null);
  }
  const register = (course) => change(course, () => post('/registrations', { courseId: course._id }));
  const drop = (course) => change(course, () => del(`/registrations/${course.registrationId}`));

  const positions = new Map(mine.data?.waitlisted.map((w) => [w.courseId, w.position]));
  const term = search.trim().toLowerCase();

  return (
    <>
      <PageHeader art="seats" title="Course registration">Choose your courses for this semester. Seats update by themselves.</PageHeader>
      <Load state={list} lines={7}>
        {({ courses, window: period, slot }) => {
          const isOpen = !!period?.isOpen;
          const shown = courses.filter((c) => `${c.code} ${c.title}`.toLowerCase().includes(term));
          return (
            <div className="stack">
              {!isOpen && <Notice tone="danger" title="The registration window is closed">You can see the courses, but you cannot register or drop now.</Notice>}
              {isOpen && fee.data?.reason && <Notice tone="warn" title="You cannot register yet">{fee.data.reason}</Notice>}
              {list.error && <Notice tone="warn">The seat numbers may be old. {list.error.message}</Notice>}
              {slot.slotStart && <p className="muted">Your slot: {dateTime(slot.slotStart)} to {dateTime(slot.slotEnd)}</p>}
              {mine.data && <CreditMeter used={mine.data.totalCreditHours} max={mine.data.maxCreditHours} />}
              <div className="toolbar" style={{ marginBottom: 0 }}>
                <Field label="Find a course" type="search" name="search" value={search} placeholder="Code or title…"
                  onChange={(e) => setParams(e.target.value ? { search: e.target.value } : {}, { replace: true })} />
              </div>
              {shown.length === 0 && <Empty title="No course found">{term ? 'Try a different code or title.' : 'No courses are offered for your semester yet.'}</Empty>}
              <ul className="course-list">
                {shown.map((c) => (
                  <li key={c._id} className="course" data-status={c.registrationStatus}>
                    <div>
                      <h2>{c.title}</h2>
                      <p><span translate="no">{c.code}</span>, {plural(c.creditHours, 'credit hour')}</p>
                    </div>
                    <Seats total={c.totalSeats} taken={c.enrolledCount} />
                    <div className="course-action">
                      {c.registrationStatus && <Status value={c.registrationStatus}>{c.registrationStatus === 'waitlisted' && positions.get(c._id) ? `Waitlist, number ${positions.get(c._id)}` : undefined}</Status>}
                      {c.registrationStatus
                        ? <Button variant="quiet-danger" disabled={!isOpen} onClick={() => setDropping(c)} aria-label={`${c.registrationStatus === 'waitlisted' ? 'Leave waitlist for' : 'Drop'} ${c.title}`}>{c.registrationStatus === 'waitlisted' ? 'Leave waitlist' : 'Drop'}</Button>
                        : <Button variant={c.seatsRemaining ? 'primary' : 'secondary'} disabled={!isOpen} busy={busy === c._id} onClick={() => register(c)} aria-label={`${c.seatsRemaining ? 'Register in' : 'Join waitlist for'} ${c.title}`}>{c.seatsRemaining ? 'Register' : 'Join waitlist'}</Button>}
                    </div>
                    {errors[c._id] && <p className="course-error" role="alert">{errors[c._id]}</p>}
                  </li>
                ))}
              </ul>
              {dropping && (
                <Confirm danger title={dropping.registrationStatus === 'waitlisted' ? `Leave the waitlist for ${dropping.code}?` : `Drop ${dropping.code}?`}
                  confirmLabel={dropping.registrationStatus === 'waitlisted' ? 'Leave waitlist' : 'Drop course'} busy={busy === dropping._id}
                  onConfirm={() => drop(dropping)} onClose={() => setDropping(null)}>
                  <p>{dropping.registrationStatus === 'waitlisted'
                    ? 'You lose your place in the queue. If you join again, you start at the end.'
                    : 'Your seat goes to the next student on the waitlist. You may not get it back.'}</p>
                </Confirm>
              )}
            </div>
          );
        }}
      </Load>
    </>
  );
}
