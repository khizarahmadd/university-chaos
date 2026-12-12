import { useAuth } from '../../auth';
import { useApi, useTitle } from '../../hooks';
import { dateTime, day, gpa, plural, rupees } from '../../format';
import { Load, Status } from '../../components/ui';
import Home from '../../components/Home';

// The three steps of a term, in order: pay, register, exam. Only the first open
// step is shown on top, so the student always knows the one thing to do now.
function nextStep({ challan, reason, courses, mine, exams }) {
  const registered = mine.registered.length > 0;
  const done = Number(challan?.status === 'paid') + Number(registered);
  const step = { done, total: 3 };
  const openExam = exams.find((e) => e.canStart);
  const upcoming = exams.find((e) => e.windowStatus === 'upcoming');
  if (challan?.status === 'generated') {
    return { ...step, title: 'Pay your fee.', text: `${rupees(challan.amount)} is due on ${day(challan.dueDate)}. Registration and exams open after that.`, to: '/fee', action: 'Pay fee' };
  }
  if (reason) return { ...step, title: 'Contact the fee office.', text: reason, to: '/fee', action: 'See challan' };
  if (!registered && courses.window?.isOpen) {
    return { ...step, title: 'Choose your courses.', text: 'Registration is open and seats are limited.', to: '/registration', action: 'Choose courses' };
  }
  if (openExam) {
    return { ...step, title: `Take your ${openExam.courseCode} exam.`, text: `It is open until ${dateTime(openExam.closesAt)}.`, to: '/exams', action: 'Go to exam' };
  }
  return { ...step, title: 'You are up to date.', text: upcoming ? `Your next online exam, ${upcoming.courseCode}, opens ${dateTime(upcoming.opensAt)}.` : 'There is nothing you need to do now.' };
}

export default function Dashboard() {
  useTitle('My portal');
  const { user } = useAuth();
  const challan = useApi('/fees/my-challan');
  const courses = useApi('/courses?limit=1');
  const mine = useApi('/registrations/my');
  const exams = useApi('/exams/my');
  const cgpa = useApi('/results/cgpa');
  const notes = useApi('/notifications/my', { poll: 20000 });
  const all = [challan, courses, mine, exams, cgpa, notes];
  const optional = (s) => s === challan && s.error?.status === 404; // no challan issued yet
  const state = {
    data: all.every((s) => s.data || optional(s)) || null,
    error: all.find((s) => s.error && !s.data && !optional(s))?.error,
    reload: () => all.forEach((s) => s.reload()),
  };

  return (
    <Load state={state} lines={8}>
      {() => {
        const slip = challan.data?.challan;
        const { registered, waitlisted, totalCreditHours, maxCreditHours } = mine.data;
        const open = exams.data.exams.filter((e) => e.canStart).length;
        const { unread } = notes.data;
        const { slot } = courses.data;
        const windowOpen = courses.data.window?.isOpen;
        return (
          <Home
            facts={[
              ['Registration number', <span key="roll" translate="no">{user.rollNumber}</span>], ['Semester', user.semester],
              ['Department', user.department], ['CGPA', gpa(cgpa.data.cgpa)],
            ]}
            next={nextStep({ challan: slip, reason: exams.data.reason, courses: courses.data, mine: mine.data, exams: exams.data.exams })}
            boxes={[
              { to: '/fee', art: 'fee', title: 'Fee and challan', badge: slip && <Status value={slip.status} />, info: slip ? `${rupees(slip.amount)}, due ${day(slip.dueDate)}.` : 'No challan yet.' },
              { to: '/registration', art: 'seats', title: 'Course registration', badge: <Status value={windowOpen ? 'open' : 'closed'} />, info: windowOpen ? `${plural(maxCreditHours - totalCreditHours, 'credit hour')} left to use.` : 'You can look, but not register now.' },
              { to: '/my-courses', art: 'books', title: 'My courses', info: `${plural(registered.length, 'course')} registered${waitlisted.length ? `, ${waitlisted.length} on the waitlist` : ''}.` },
              { to: '/date-sheet', art: 'calendar', title: 'My date sheet', info: 'Dates, times and rooms of your exams.' },
              { to: '/exams', art: 'clock', title: 'Take exam', badge: open > 0 && <Status value="open">{open} open</Status>, info: open ? 'You have one attempt for each exam.' : 'No exam is open now.' },
              { to: '/results', art: 'cap', title: 'My results', info: `CGPA ${gpa(cgpa.data.cgpa)} after ${plural(cgpa.data.totalCreditHours, 'credit hour')}.` },
              { to: '/notifications', art: 'bell', title: 'Notifications', badge: unread > 0 && <Status value="revised">{unread} new</Status>, info: unread ? 'Seats and exam changes for you.' : 'Nothing new.' },
              { to: '/verify', art: 'verify', title: 'Verify a challan', info: 'Check if a fee slip is genuine.' },
            ]}
          >
            {slot.slotStart && <p className="muted">Your registration slot: {dateTime(slot.slotStart)} to {dateTime(slot.slotEnd)}. Slots keep the portal fast for everyone.</p>}
          </Home>
        );
      }}
    </Load>
  );
}
