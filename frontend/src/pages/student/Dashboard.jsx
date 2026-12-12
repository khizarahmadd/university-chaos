import { Link } from 'react-router-dom';
import { useAuth } from '../../auth';
import { useApi, useTitle } from '../../hooks';
import { dateTime, day, gpa, plural, rupees } from '../../format';
import { Load, PageHeader } from '../../components/ui';

// The four things a student does in a term, in order. The one to do now is highlighted.
function buildSteps({ challan, reason, courses, mine, exams }) {
  const paid = challan?.status === 'paid';
  const openExam = exams.find((e) => e.canStart);
  const nextExam = exams.find((e) => e.windowStatus === 'upcoming');
  const hasCourses = mine.registered.length > 0;
  const windowOpen = courses.window?.isOpen;

  const fee = paid
    ? { state: 'done', title: 'Fee paid', text: `${rupees(challan.amount)} received on ${dateTime(challan.paidAt)}.`, to: '/fee', action: 'See challan' }
    : challan?.status === 'generated'
      ? { state: 'now', title: 'Pay your fee', text: `${rupees(challan.amount)} is due on ${day(challan.dueDate)}. Registration and exams open after payment.`, to: '/fee', action: 'Pay fee' }
      : { state: 'blocked', title: 'Contact the fee office', text: reason || 'You have no valid challan for this term.', to: '/fee', action: 'See challan' };

  let register;
  if (reason) register = { state: paid ? 'blocked' : 'later', title: 'Register for courses', text: paid ? reason : 'Opens for you after the fee is paid.' };
  else if (!windowOpen) register = { state: hasCourses ? 'done' : 'later', title: hasCourses ? `Registered in ${plural(mine.registered.length, 'course')}` : 'Register for courses', text: `The registration window for semester ${courses.window?.semester ?? ''} is closed.`, to: '/my-courses', action: 'See my courses' };
  else register = { state: hasCourses ? 'done' : 'now', title: hasCourses ? `Registered in ${plural(mine.registered.length, 'course')}` : 'Register for courses', text: `${mine.totalCreditHours} of ${mine.maxCreditHours} credit hours used${mine.waitlisted.length ? `, ${plural(mine.waitlisted.length, 'course')} on the waitlist` : ''}. The window is open.`, to: '/registration', action: hasCourses ? 'Change courses' : 'Choose courses' };

  const exam = openExam
    ? { state: 'now', title: `Take ${openExam.courseCode} exam`, text: `Open until ${dateTime(openExam.closesAt)}. You have one attempt.`, to: '/exams', action: 'Go to exam' }
    : { state: 'later', title: 'Take exams', text: nextExam ? `Next: ${nextExam.courseCode} opens ${dateTime(nextExam.opensAt)}.` : 'No online exam is open for you now.', to: '/exams', action: 'See exams' };
  return [fee, register, exam];
}

export default function Dashboard() {
  useTitle('Dashboard');
  const { user } = useAuth();
  const challan = useApi('/fees/my-challan');
  const courses = useApi('/courses?limit=1');
  const mine = useApi('/registrations/my');
  const exams = useApi('/exams/my');
  const cgpa = useApi('/results/cgpa');
  const all = [challan, courses, mine, exams, cgpa];
  const noChallan = challan.error?.status === 404;
  const failed = all.find((s) => s.error && !s.data && !(s === challan && noChallan));
  const ready = all.every((s) => s.data || (s === challan && noChallan));
  const state = {
    data: ready ? true : null,
    error: failed?.error,
    reload: () => all.forEach((s) => s.reload()),
  };

  return (
    <>
      <PageHeader title={`Hello, ${user.name}`}>{`${user.department}, semester ${user.semester}`}</PageHeader>
      <Load state={state} lines={6}>
        {() => {
          const steps = buildSteps({ challan: challan.data?.challan, reason: exams.data.reason, courses: courses.data, mine: mine.data, exams: exams.data.exams });
          return (
            <>
              <ol className="steps">
                {steps.map((s, i) => (
                  <li key={s.title} data-state={s.state}>
                    <span className="mark" aria-hidden="true">{s.state === 'done' ? '✓' : i + 1}</span>
                    <div>
                      <h2>{s.title}{s.state === 'done' && <span className="sr-only"> (done)</span>}</h2>
                      <p>{s.text}</p>
                    </div>
                    {s.to && <Link className="button" data-variant={s.state === 'now' ? 'primary' : 'secondary'} to={s.to}>{s.action}</Link>}
                  </li>
                ))}
              </ol>
              <section className="section">
                <h2>So far</h2>
                <dl className="figures">
                  <div><dt>CGPA</dt><dd>{gpa(cgpa.data.cgpa)}</dd></div>
                  <div><dt>Credit hours completed</dt><dd>{cgpa.data.totalCreditHours}</dd></div>
                  <div><dt>Credit hours this term</dt><dd>{mine.data.totalCreditHours}</dd></div>
                </dl>
              </section>
              {courses.data.slot.slotStart && (
                <section className="section">
                  <h2>Your registration slot</h2>
                  <p>{dateTime(courses.data.slot.slotStart)} to {dateTime(courses.data.slot.slotEnd)}. Slots keep the portal fast, because not everybody registers at the same moment.</p>
                </section>
              )}
            </>
          );
        }}
      </Load>
    </>
  );
}
