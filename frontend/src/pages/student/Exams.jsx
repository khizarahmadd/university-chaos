import { Link } from 'react-router-dom';
import { useApi, useTitle } from '../../hooks';
import { dateTime, plural } from '../../format';
import { Empty, Load, Notice, PageHeader, Status } from '../../components/ui';

function ExamAction({ exam }) {
  if (exam.canStart) {
    return <Link className="button" data-variant="primary" to={`/exams/${exam._id}`}>{exam.attempted ? 'Continue exam' : 'Take exam'}</Link>;
  }
  if (exam.attempted) {
    return (
      <>
        <Status value="registered">{exam.attemptStatus === 'auto-submitted' ? 'Submitted automatically' : 'Submitted'}</Status>
        <span>{exam.isResultPublished ? `${exam.score} of ${exam.totalMarks} marks` : 'Result not published yet'}</span>
      </>
    );
  }
  if (exam.windowStatus === 'open') return <Status value="rejected">Blocked</Status>;
  return <Status value={exam.windowStatus} />;
}

export default function Exams() {
  useTitle('Take exam');
  const state = useApi('/exams/my', { poll: 30000 });
  return (
    <>
      <PageHeader art="clock" title="Take exam">Online exams for the courses you are registered in. You can take each exam once.</PageHeader>
      <Load state={state}>
        {({ exams, feeBlocked, reason }) => (
          <div className="stack">
            {feeBlocked && <Notice tone="danger" title="You cannot take exams yet">{reason}</Notice>}
            {exams.length === 0 && <Empty title="No online exams">Exams appear here when a teacher creates one for your courses.</Empty>}
            <ul className="course-list">
              {exams.map((e) => (
                <li key={e._id} className="course">
                  <div>
                    <h2>{e.title}</h2>
                    <p><span translate="no">{e.courseCode}</span>, {plural(e.questionCount, 'question')}, {plural(e.totalMarks, 'mark')}, {plural(e.durationMinutes, 'minute')}</p>
                  </div>
                  <p>Opens {dateTime(e.opensAt)}<br />Closes {dateTime(e.closesAt)}</p>
                  <div className="course-action"><ExamAction exam={e} /></div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Load>
    </>
  );
}
