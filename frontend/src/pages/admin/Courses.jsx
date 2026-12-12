import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { del, post, put } from '../../api';
import { useAction, useApi, useTitle } from '../../hooks';
import { Button, Confirm, Empty, Field, Load, Modal, Notice, PageHeader, Table } from '../../components/ui';
import { Seats } from '../../components/Seats';

function CourseForm({ course, onClose, onSaved }) {
  const [save, saving, error] = useAction(async (body) => {
    const result = course._id ? await put(`/admin/courses/${course._id}`, body) : await post('/admin/courses', body);
    onSaved();
    return result;
  }, { inline: true });
  function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    save({ code: f.code, title: f.title, department: f.department, creditHours: Number(f.creditHours), semester: Number(f.semester), totalSeats: Number(f.totalSeats) });
  }
  return (
    <Modal title={course._id ? `Edit ${course.code}` : 'Add a course'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="form-grid">
            <Field label="Code" name="code" required maxLength={20} defaultValue={course.code} spellCheck={false} />
            <Field label="Department" name="department" required defaultValue={course.department || 'Computing'} />
            <Field className="span" label="Title" name="title" required defaultValue={course.title} />
            <Field label="Credit hours" name="creditHours" type="number" min="1" max="6" required defaultValue={course.creditHours ?? 3} />
            <Field label="Semester" name="semester" type="number" min="1" max="8" required defaultValue={course.semester ?? 6} />
            <Field label="Total seats" name="totalSeats" type="number" min={Math.max(1, course.enrolledCount || 0)} max="1000" required defaultValue={course.totalSeats ?? 40}
              hint={course.enrolledCount ? `${course.enrolledCount} taken. New seats go to the waitlist first.` : undefined} />
          </div>
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={!!saving}>{course._id ? 'Save changes' : 'Add course'}</Button>
        </footer>
      </form>
    </Modal>
  );
}

export default function Courses() {
  useTitle('Courses');
  const state = useApi('/admin/courses');
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const semester = params.get('semester') || '';
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [remove, removing, removeError] = useAction(async (id) => {
    const result = await del(`/admin/courses/${id}`);
    setDeleting(null);
    state.reload(true);
    return result;
  }, { inline: true });
  const filter = (name, value) => setParams((p) => {
    if (value) p.set(name, value); else p.delete(name);
    return p;
  }, { replace: true });

  return (
    <>
      <PageHeader art="books" title="Courses" actions={<Button onClick={() => setEditing({})}>Add course</Button>}>Add courses, edit them and change the number of seats.</PageHeader>
      <div className="toolbar">
        <Field label="Find a course" type="search" name="search" value={search} placeholder="Code or title…" onChange={(e) => filter('search', e.target.value)} />
        <Field as="select" label="Semester" name="semester" value={semester} onChange={(e) => filter('semester', e.target.value)}>
          <option value="">All semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
        </Field>
      </div>
      <Load state={state} lines={9}>
        {({ courses }) => {
          const term = search.trim().toLowerCase();
          const shown = courses.filter((c) => `${c.code} ${c.title}`.toLowerCase().includes(term) && (!semester || String(c.semester) === semester));
          if (!shown.length) return <Empty title="No course found">Change the search or the semester.</Empty>;
          return (
            <Table caption="Courses" rows={shown} columns={[
              { label: 'Course', render: (c) => <span>{c.title}<small translate="no">{c.code}</small></span> },
              { label: 'Semester', key: 'semester', align: 'right' },
              { label: 'Credit hours', key: 'creditHours', align: 'right' },
              { label: 'Seats', render: (c) => <Seats total={c.totalSeats} taken={c.enrolledCount} /> },
              {
                label: 'Actions', hideLabel: true, align: 'right', render: (c) => (
                  <div className="actions">
                    <Link to={`/admin/registration?course=${c._id}`} aria-label={`Students in ${c.title}`}>Students</Link>
                    <Button variant="secondary" onClick={() => setEditing(c)} aria-label={`Edit ${c.title}`}>Edit</Button>
                    <Button variant="quiet-danger" onClick={() => setDeleting(c)} aria-label={`Delete ${c.title}`}>Delete</Button>
                  </div>
                ),
              },
            ]} />
          );
        }}
      </Load>
      {editing && <CourseForm course={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); state.reload(true); }} />}
      {deleting && (
        <Confirm danger title={`Delete ${deleting.code}?`} confirmLabel="Delete course" busy={!!removing} onConfirm={() => remove(deleting._id)} onClose={() => setDeleting(null)}>
          <p>{deleting.title} and its exams will be deleted. This cannot be undone.</p>
          {removeError && <Notice tone="danger">{removeError}</Notice>}
        </Confirm>
      )}
    </>
  );
}
