import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { download, patch, post } from '../../api';
import { useAuth } from '../../auth';
import { useAction, useApi, useTitle } from '../../hooks';
import { plural } from '../../format';
import { Button, Confirm, Empty, Field, Load, Modal, Notice, PageHeader, Status, Table } from '../../components/ui';

function MarksForm({ exam, result, onClose, onSaved }) {
  const [save, saving, error] = useAction(async (marks, rollNumber) => {
    const response = result._id
      ? await patch(`/admin/results/${result._id}`, { marks })
      : await post('/admin/results', { examId: exam._id, rollNumber, marks });
    onSaved();
    return response;
  }, { inline: true });
  return (
    <Modal title={result._id ? `Correct marks of ${result.name}` : 'Enter marks'} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save(Number(f.get('marks')), f.get('rollNumber'));
      }}>
        <div className="modal-body">
          {error && <Notice tone="danger">{error}</Notice>}
          {!result._id && <Field label="Roll number" name="rollNumber" required spellCheck={false} placeholder="FA24-BCS-001…" hint={`The student must be registered in ${exam.courseCode}.`} />}
          <Field label={`Marks out of ${result.totalMarks || exam.totalMarks}`} name="marks" type="number" min="0" max={result.totalMarks || exam.totalMarks} step="0.5" required defaultValue={result.marks} />
          {result._id && <p>GPA and CGPA of the student change at once.</p>}
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={!!saving}>Save marks</Button>
        </footer>
      </form>
    </Modal>
  );
}

export default function ManageResults() {
  useTitle('Results');
  const isAdmin = useAuth().user.role === 'admin';
  const [params, setParams] = useSearchParams();
  const examId = params.get('exam') || '';
  const exams = useApi('/admin/exams');
  const exam = exams.data?.exams.find((e) => String(e._id) === examId);
  const report = useApi(exam ? `/admin/results/${exam.courseId}?examId=${exam._id}` : null);
  const state = report.path === (exam && `/admin/results/${exam.courseId}?examId=${exam._id}`) ? report : { ...report, data: null };
  const [editing, setEditing] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const refresh = () => { setEditing(null); setPublishing(false); report.reload(true); exams.reload(true); };
  const [publish, publishBusy, publishError] = useAction(async (id) => {
    const result = await patch('/admin/results/publish', { examId: id });
    refresh();
    return result;
  }, { inline: true });
  const [exportCsv, exporting] = useAction(async () => { await download(`/admin/results/${exam.courseId}/export?examId=${exam._id}`, `results-${exam.courseCode}.csv`); });

  return (
    <>
      <PageHeader art="cap" title="Results">Check the marks of an exam{isAdmin ? ', then publish them to the students' : '. The admin publishes them'}.</PageHeader>
      <Load state={exams}>
        {({ exams: list }) => (
          <div className="toolbar">
            <Field as="select" label="Exam" name="exam" value={examId} onChange={(e) => setParams(e.target.value ? { exam: e.target.value } : {})}>
              <option value="">Choose an exam</option>
              <optgroup label="Online exams">{list.filter((e) => e.questionCount).map((e) => <option key={e._id} value={e._id}>{e.title} ({plural(e.attemptCount, 'attempt')})</option>)}</optgroup>
              <optgroup label="Written exams">{list.filter((e) => !e.questionCount).map((e) => <option key={e._id} value={e._id}>{e.courseCode} {e.title}</option>)}</optgroup>
            </Field>
          </div>
        )}
      </Load>
      {!exam && exams.data && <Empty title="Choose an exam">Its marks, average, highest and lowest appear here.</Empty>}
      {exam && (
        <Load state={state}>
          {(r) => (
            <div className="stack">
              <div className="section-head" style={{ marginBottom: 0 }}>
                <div><h2>{exam.title}</h2><Status value={exam.isResultPublished ? 'published' : 'hidden'} /></div>
                <div className="actions">
                  {!exam.questionCount && <Button variant="secondary" onClick={() => setEditing({})}>Enter marks</Button>}
                  {r.count > 0 && <Button variant="secondary" busy={!!exporting} onClick={() => exportCsv()}>Download CSV</Button>}
                  {isAdmin && r.count > 0 && !exam.isResultPublished && <Button onClick={() => setPublishing(true)}>Publish results</Button>}
                </div>
              </div>
              {r.count > 0 ? (
                <>
                  <dl className="figures">
                    <div><dt>Results</dt><dd>{r.count}</dd></div>
                    <div><dt>Average</dt><dd>{r.average}%</dd></div>
                    <div><dt>Highest</dt><dd>{r.highest}%</dd></div>
                    <div><dt>Lowest</dt><dd>{r.lowest}%</dd></div>
                  </dl>
                  <Table caption={`Results of ${exam.title}`} rows={r.results} columns={[
                    { label: 'Roll number', render: (x) => <strong translate="no">{x.rollNumber}</strong> },
                    { label: 'Name', key: 'name' },
                    { label: 'Marks', align: 'right', render: (x) => `${x.marks} of ${x.totalMarks}` },
                    { label: 'Percentage', align: 'right', render: (x) => `${x.percentage}%` },
                    { label: 'Grade', align: 'right', render: (x) => <strong>{x.grade}</strong> },
                    ...(isAdmin ? [{ label: 'Action', hideLabel: true, align: 'right', render: (x) => <Button variant="secondary" onClick={() => setEditing(x)} aria-label={`Correct marks of ${x.name}`}>Correct</Button> }] : []),
                  ]} />
                </>
              ) : <Empty title="No marks yet">{exam.questionCount ? 'Marks appear when students submit the exam.' : 'Enter the marks of each student.'}</Empty>}
            </div>
          )}
        </Load>
      )}
      {editing && <MarksForm exam={exam} result={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      {publishing && (
        <Confirm title="Publish these results?" confirmLabel="Publish results" busy={!!publishBusy} onConfirm={() => publish(exam._id)} onClose={() => setPublishing(false)}>
          <p>Students see their marks at once, and their GPA and CGPA include them.</p>
          {publishError && <Notice tone="danger">{publishError}</Notice>}
        </Confirm>
      )}
    </>
  );
}
