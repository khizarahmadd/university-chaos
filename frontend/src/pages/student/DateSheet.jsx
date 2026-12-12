import { useAuth } from '../../auth';
import { useApi, useTitle } from '../../hooks';
import { day, timeRange } from '../../format';
import { Button, Empty, Load, Notice, PageHeader, Status, Table } from '../../components/ui';

export default function DateSheet() {
  useTitle('My date sheet');
  const { user } = useAuth();
  const state = useApi('/exams/datesheet/my');
  return (
    <>
      <PageHeader art="calendar" title="My date sheet" actions={state.data?.exams.length > 0 && <Button variant="secondary" onClick={() => window.print()}>Print date sheet</Button>}>
        {user.name}, <span translate="no">{user.rollNumber}</span>
      </PageHeader>
      <Load state={state}>
        {({ exams, examEntryBlocked, reason }) => (
          <div className="stack">
            {examEntryBlocked && <Notice tone="danger" title={/unpaid/.test(reason) ? 'Exam entry blocked: fee unpaid' : 'Exam entry blocked'}>{reason}</Notice>}
            {exams.length ? (
              <Table
                caption="Exams sorted by date" rows={exams}
                columns={[
                  { label: 'Date', render: (e) => <strong className="nowrap">{day(e.date)}</strong> },
                  { label: 'Time', render: (e) => <span className="nowrap">{timeRange(e.startTime, e.durationMinutes)}</span> },
                  { label: 'Course', render: (e) => <span>{e.courseTitle}<small translate="no">{e.courseCode}</small></span> },
                  { label: 'Type', render: (e) => (e.type === 'final' ? 'Final' : e.type === 'midterm' ? 'Midterm' : 'Quiz') },
                  { label: 'Room', render: (e) => <strong>{e.room}</strong> },
                  { label: 'Note', render: (e) => (e.revised ? <Status value="revised" /> : 'No change') },
                ]}
              />
            ) : <Empty title="No exams to show">The date sheet appears here after it is published. It contains only the courses you are registered in.</Empty>}
          </div>
        )}
      </Load>
    </>
  );
}
