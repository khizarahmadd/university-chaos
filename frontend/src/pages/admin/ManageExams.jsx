import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { patch, post, put } from '../../api';
import { useAuth } from '../../auth';
import { useAction, useApi, useTitle } from '../../hooks';
import { dateTime, day, plural, readable, timeRange } from '../../format';
import { Button, Empty, Field, Load, Modal, Notice, PageHeader, Status, Table } from '../../components/ui';

const MIN_QUESTIONS = 10;

const CourseSelect = ({ courses }) => (
  <Field as="select" className="span" label="Course" name="courseId" required defaultValue="">
    <option value="" disabled>Choose a course</option>
    {courses.map((c) => <option key={c._id} value={c._id}>{c.code} {c.title}</option>)}
  </Field>
);

function ExamForm({ exam, courses, onClose, onSaved }) {
  const [save, saving, error] = useAction(async (body) => {
    const result = exam._id ? await put(`/admin/exams/${exam._id}`, body) : await post('/admin/exams', body);
    onSaved();
    return result;
  }, { inline: true });
  function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    save({ ...f, courseId: f.courseId ? Number(f.courseId) : undefined, durationMinutes: Number(f.durationMinutes), totalMarks: Number(f.totalMarks) });
  }
  return (
    <Modal title={exam._id ? `Edit ${exam.courseCode} exam` : 'Add to date sheet'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          {error && <Notice tone="danger" title="The exam was not saved">{readable(error)}</Notice>}
          {exam.isDateSheetPublished && <Notice tone="warn">This exam is published. Changes mark it as revised and notify the students.</Notice>}
          <div className="form-grid">
            {!exam._id && <CourseSelect courses={courses} />}
            <Field className="span" label="Title" name="title" required defaultValue={exam.title} placeholder="Midterm Exam…" />
            <Field as="select" label="Type" name="type" defaultValue={exam.type || 'midterm'}><option value="midterm">Midterm</option><option value="final">Final</option></Field>
            <Field label="Date" name="date" type="date" required defaultValue={exam.date} />
            <Field label="Start time" name="startTime" type="time" required defaultValue={exam.startTime || '09:00'} />
            <Field label="Minutes" name="durationMinutes" type="number" min="1" max="600" required defaultValue={exam.durationMinutes || 120} />
            <Field label="Room" name="room" required maxLength={50} defaultValue={exam.room} placeholder="LH-1…" />
            <Field label="Total marks" name="totalMarks" type="number" min="1" max="1000" required defaultValue={exam.totalMarks || 100} />
          </div>
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={!!saving}>{exam._id ? 'Save changes' : 'Add exam'}</Button>
        </footer>
      </form>
    </Modal>
  );
}

const emptyQuestion = () => ({ key: crypto.randomUUID(), question: '', options: ['', '', '', ''], correctIndex: null, marks: 1 });

function OnlineExamForm({ courses, onClose, onSaved }) {
  const [questions, setQuestions] = useState(() => Array.from({ length: MIN_QUESTIONS }, emptyQuestion));
  const [save, saving, error] = useAction(async (body) => {
    const result = await post('/admin/exams', body);
    onSaved();
    return result;
  }, { inline: true });
  const change = (key, part) => setQuestions((list) => list.map((q) => (q.key === key ? { ...q, ...part } : q)));
  function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    save({
      courseId: Number(f.courseId), title: f.title, type: f.type, durationMinutes: Number(f.durationMinutes),
      opensAt: new Date(f.opensAt).toISOString(), closesAt: new Date(f.closesAt).toISOString(),
      questions: questions.map(({ key, ...q }) => ({ ...q, marks: Number(q.marks) })),
    });
  }
  // Ten questions are a lot of typing, so closing by mistake must not lose them.
  const close = () => {
    const started = questions.some((q) => q.question || q.options.some(Boolean));
    if (!started || window.confirm('Close without saving? The questions you typed will be lost.')) onClose();
  };
  const total = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  return (
    <Modal wide title="Create an online exam" onClose={close}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <div className="form-grid">
            <CourseSelect courses={courses} />
            <Field className="span" label="Title" name="title" required placeholder="Quiz 2…" />
            <Field as="select" label="Type" name="type" defaultValue="quiz"><option value="quiz">Quiz</option><option value="midterm">Midterm</option><option value="final">Final</option></Field>
            <Field label="Minutes" name="durationMinutes" type="number" min="1" max="600" required defaultValue={15} />
            <Field className="wide" label="Opens" name="opensAt" type="datetime-local" required />
            <Field className="wide" label="Closes" name="closesAt" type="datetime-local" required />
          </div>
          <p>Write at least {MIN_QUESTIONS} questions with 4 options each, and select the correct option.</p>
          {questions.map((q, i) => (
            <fieldset className="question-editor" key={q.key}>
              <legend>Question {i + 1}</legend>
              <Field as="textarea" label="Question" required maxLength={1000} value={q.question} onChange={(e) => change(q.key, { question: e.target.value })} />
              <div className="options">
                {q.options.map((text, n) => (
                  <div key={n}>
                    <input type="radio" required name={`correct-${q.key}`} checked={q.correctIndex === n} onChange={() => change(q.key, { correctIndex: n })} aria-label={`Option ${n + 1} is correct`} />
                    <input type="text" required maxLength={500} autoComplete="off" value={text} placeholder={`Option ${n + 1}…`} aria-label={`Question ${i + 1}, option ${n + 1}`}
                      onChange={(e) => change(q.key, { options: q.options.map((o, x) => (x === n ? e.target.value : o)) })} />
                  </div>
                ))}
              </div>
              <div className="actions" style={{ alignItems: 'end' }}>
                <Field label="Marks" type="number" min="0.5" max="100" step="0.5" required value={q.marks} onChange={(e) => change(q.key, { marks: e.target.value })} />
                {questions.length > MIN_QUESTIONS && <Button variant="quiet-danger" onClick={() => setQuestions((list) => list.filter((x) => x.key !== q.key))}>Remove question {i + 1}</Button>}
              </div>
            </fieldset>
          ))}
          <div><Button variant="secondary" onClick={() => setQuestions((list) => [...list, emptyQuestion()])}>Add question</Button></div>
          {error && <Notice tone="danger" title="The exam was not created">{error}</Notice>}
        </div>
        <footer>
          <span style={{ marginRight: 'auto', alignSelf: 'center' }}>{plural(questions.length, 'question')}, {plural(total, 'mark')}</span>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" busy={!!saving}>Create exam</Button>
        </footer>
      </form>
    </Modal>
  );
}

// Only the admin can see all clashes and publish.
function PublishPanel({ clashes, unpublished, onChange }) {
  const [publish, busy] = useAction(async () => {
    const result = await patch('/admin/datesheet/publish');
    onChange();
    return result;
  });
  if (!clashes.data) return <Load state={clashes} lines={1}>{() => null}</Load>;
  const list = clashes.data.clashes;
  if (list.length) {
    return (
      <Notice tone="danger" title={`Fix ${plural(list.length, 'clash', 'clashes')} before you publish`}>
        <ul>{list.map((c) => <li key={c.message}>{readable(c.message)}</li>)}</ul>
      </Notice>
    );
  }
  if (!unpublished) return <Notice title="The date sheet is published">Students see their own exams. If you change one, it is marked as revised.</Notice>;
  return <Notice title="No clashes found" action={<Button busy={!!busy} onClick={() => publish()}>Publish date sheet</Button>}>{plural(unpublished, 'exam')} not published yet. Students cannot see them.</Notice>;
}

export default function ManageExams() {
  useTitle('Exams and date sheet');
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [params, setParams] = useSearchParams();
  const online = params.get('view') === 'online';
  const exams = useApi('/admin/exams');
  const courses = useApi('/admin/courses');
  const clashes = useApi(isAdmin ? '/admin/datesheet/clashes' : null);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const refresh = () => {
    setEditing(null);
    setCreating(false);
    exams.reload(true);
    if (isAdmin) clashes.reload(true);
  };

  return (
    <>
      <PageHeader art="calendar" title="Exams and date sheet" actions={courses.data && (online
        ? <Button onClick={() => setCreating(true)}>Create online exam</Button>
        : <Button onClick={() => setEditing({})}>Add to date sheet</Button>)}
      >
        Written exams have a room and a time. Online exams have questions and an open period.
      </PageHeader>
      <div className="tabs" role="group" aria-label="Kind of exam">
        <button type="button" aria-pressed={!online} onClick={() => setParams({})}>Date sheet</button>
        <button type="button" aria-pressed={online} onClick={() => setParams({ view: 'online' })}>Online exams</button>
      </div>
      <Load state={exams} lines={9}>
        {({ exams: all }) => {
          if (online) {
            const list = all.filter((e) => e.questionCount > 0);
            if (!list.length) return <Empty title="No online exams yet">Create one to let students take it here.</Empty>;
            return (
              <Table caption="Online exams" rows={list} columns={[
                { label: 'Exam', render: (e) => <span>{e.title}<small translate="no">{e.courseCode}</small></span> },
                { label: 'Open', render: (e) => <span>{dateTime(e.opensAt)}<small>to {dateTime(e.closesAt)}</small></span> },
                { label: 'Questions', key: 'questionCount', align: 'right' },
                { label: 'Minutes', key: 'durationMinutes', align: 'right' },
                { label: 'Marks', key: 'totalMarks', align: 'right' },
                { label: 'Attempts', key: 'attemptCount', align: 'right' },
                { label: 'Result', render: (e) => <Status value={e.isResultPublished ? 'published' : 'hidden'} /> },
              ]} />
            );
          }
          const list = all.filter((e) => e.date);
          const inClash = new Set(clashes.data?.clashes.flatMap((c) => c.examIds));
          return (
            <div className="stack">
              {isAdmin
                ? <PublishPanel clashes={clashes} unpublished={list.filter((e) => !e.isDateSheetPublished).length} onChange={refresh} />
                : <Notice>Clashes are checked when you save. The admin publishes the date sheet.</Notice>}
              {list.length ? (
                <Table caption="Date sheet" rows={list} columns={[
                  { label: 'Date', render: (e) => <span className="nowrap"><strong>{day(e.date)}</strong><small>{timeRange(e.startTime, e.durationMinutes)}</small></span> },
                  { label: 'Course', render: (e) => <span>{e.courseTitle}<small><span translate="no">{e.courseCode}</span>, {e.type}</small></span> },
                  { label: 'Semester', key: 'semester', align: 'right' },
                  { label: 'Room', render: (e) => <strong className="nowrap">{e.room}</strong> },
                  {
                    label: 'Status', render: (e) => (
                      <span className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                        {inClash.has(e._id) && <Status value="rejected">Clash</Status>}
                        {e.revised ? <Status value="revised" /> : <Status value={e.isDateSheetPublished ? 'published' : 'hidden'} />}
                      </span>
                    ),
                  },
                  { label: 'Action', hideLabel: true, align: 'right', render: (e) => <Button variant="secondary" onClick={() => setEditing(e)} aria-label={`Edit ${e.courseCode} exam`}>Edit</Button> },
                ]} />
              ) : <Empty title="The date sheet is empty">Add the first exam.</Empty>}
            </div>
          );
        }}
      </Load>
      {editing && <ExamForm exam={editing} courses={courses.data?.courses || []} onClose={() => setEditing(null)} onSaved={refresh} />}
      {creating && <OnlineExamForm courses={courses.data.courses} onClose={() => setCreating(false)} onSaved={refresh} />}
    </>
  );
}
