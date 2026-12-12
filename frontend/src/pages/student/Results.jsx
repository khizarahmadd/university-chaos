import { useApi, useTitle } from '../../hooks';
import { gpa } from '../../format';
import { Empty, Load, PageHeader, Table } from '../../components/ui';

const columns = [
  { label: 'Course', render: (r) => <span>{r.courseTitle}<small><span translate="no">{r.courseCode}</span>{r.examTitle ? `, ${r.examTitle}` : ''}</small></span> },
  { label: 'Credit hours', key: 'creditHours', align: 'right' },
  { label: 'Marks', align: 'right', render: (r) => `${r.marks} of ${r.totalMarks}` },
  { label: 'Percentage', align: 'right', render: (r) => `${r.percentage}%` },
  { label: 'Grade', align: 'right', render: (r) => <strong>{r.grade}</strong> },
  { label: 'Points', align: 'right', render: (r) => gpa(r.gradePoints) },
];

export default function Results() {
  useTitle('My results');
  const state = useApi('/results/my');
  return (
    <>
      <PageHeader art="cap" title="My results">Published results, newest semester first.</PageHeader>
      <Load state={state} lines={8}>
        {({ semesters, cgpa, gradingScale }) => (
          <>
            {semesters.length === 0 && <Empty title="No results yet">Results appear here after they are published.</Empty>}
            {semesters.length > 0 && <dl className="figures"><div><dt>CGPA</dt><dd>{gpa(cgpa)}</dd></div></dl>}
            {[...semesters].reverse().map((s) => (
              <section className="section" key={s.semester}>
                <div className="section-head">
                  <h2>Semester {s.semester}</h2>
                  <div className="gpa-line"><span>GPA <b>{gpa(s.gpa)}</b></span><span>CGPA up to here <b>{gpa(s.runningCgpa)}</b></span></div>
                </div>
                <Table caption={`Results of semester ${s.semester}`} rows={s.results} columns={columns} />
              </section>
            ))}
            <section className="section scale">
              <h2>Grading scale</h2>
              <Table caption="Grading scale" rowKey="grade" rows={gradingScale} columns={[
                { label: 'Percentage', render: (g) => (g.minMarks ? `${g.minMarks}% and above` : 'Below 50%') },
                { label: 'Grade', align: 'right', render: (g) => <strong>{g.grade}</strong> },
                { label: 'Points', align: 'right', render: (g) => gpa(g.gradePoints) },
              ]} />
              <p className="muted" style={{ marginTop: '0.9rem' }}>CGPA is the sum of points × credit hours, divided by all credit hours. Marks of several exams in one course are added together first.</p>
            </section>
          </>
        )}
      </Load>
    </>
  );
}
