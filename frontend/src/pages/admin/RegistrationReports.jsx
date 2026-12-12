import { useSearchParams } from 'react-router-dom';
import { download, patch } from '../../api';
import { useAction, useApi, useTitle } from '../../hooks';
import { dateTime } from '../../format';
import { Button, Empty, Field, Load, PageHeader, Status, Table } from '../../components/ui';
import { Seats } from '../../components/Seats';

function Windows() {
  const state = useApi('/admin/window');
  const [toggle, busy] = useAction(async (semester, isOpen) => {
    const result = await patch('/admin/window', semester === 'all' ? { isOpen } : { semester, isOpen });
    await state.reload(true);
    return result;
  });
  return (
    <section>
      <div className="section-head">
        <h2>Registration window</h2>
        <div className="actions">
          <Button variant="secondary" busy={busy === 'all'} onClick={() => toggle('all', true)}>Open all</Button>
          <Button variant="secondary" busy={busy === 'all'} onClick={() => toggle('all', false)}>Close all</Button>
        </div>
      </div>
      <Load state={state} lines={2}>
        {({ windows }) => (
          <div className="windows">
            {windows.map((w) => (
              <div className="window" key={w._id}>
                <h3>Semester {w.semester}</h3>
                <Status value={w.isOpen ? 'open' : 'closed'} />
                <p className="muted">Planned: {dateTime(w.startTime)} to {dateTime(w.endTime)}</p>
                <Button variant={w.isOpen ? 'quiet-danger' : 'primary'} busy={busy === w.semester} onClick={() => toggle(w.semester, !w.isOpen)} aria-label={`${w.isOpen ? 'Close' : 'Open'} registration for semester ${w.semester}`}>{w.isOpen ? 'Close now' : 'Open now'}</Button>
              </div>
            ))}
          </div>
        )}
      </Load>
    </section>
  );
}

export default function RegistrationReports() {
  useTitle('Registration and reports');
  const [params, setParams] = useSearchParams();
  const courses = useApi('/admin/courses');
  const courseId = params.get('course') || '';
  const report = useApi(courseId ? `/admin/registrations/${courseId}` : null, { poll: courseId ? 10000 : undefined });
  const [exportCsv, exporting] = useAction(async (course) => { await download(`/admin/registrations/${course._id}/export`, `registrations-${course.code}.csv`); });
  const current = report.data && String(report.data.course._id) === courseId ? report : { ...report, data: null };

  return (
    <>
      <PageHeader art="door" title="Registration and reports">Open or close registration, and see who is in each course.</PageHeader>
      <Windows />
      <section className="section">
        <h2>Students per course</h2>
        <div className="toolbar">
          <Field as="select" label="Course" name="course" value={courseId} onChange={(e) => setParams(e.target.value ? { course: e.target.value } : {})}>
            <option value="">Choose a course</option>
            {courses.data?.courses.map((c) => <option key={c._id} value={c._id}>{c.code} {c.title}</option>)}
          </Field>
          {current.data && <Button variant="secondary" busy={!!exporting} onClick={() => exportCsv(current.data.course)}>Download CSV</Button>}
        </div>
        {!courseId && <Empty title="Choose a course">Its registered and waitlisted students appear here.</Empty>}
        {courseId && (
          <Load state={current}>
            {({ course, registrations }) => (
              <div className="stack">
                <Seats total={course.totalSeats} taken={course.enrolledCount} />
                {registrations.length ? (
                  <Table caption={`Students in ${course.title}`} rows={registrations} columns={[
                    { label: 'Roll number', render: (r) => <strong translate="no">{r.rollNumber}</strong> },
                    { label: 'Name', key: 'name' },
                    { label: 'Semester', key: 'semester', align: 'right' },
                    { label: 'Status', render: (r) => <Status value={r.status} /> },
                    { label: 'Since', render: (r) => dateTime(r.createdAt) },
                  ]} />
                ) : <Empty title="Nobody is registered yet" />}
              </div>
            )}
          </Load>
        )}
      </section>
    </>
  );
}
