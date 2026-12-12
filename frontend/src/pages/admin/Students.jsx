import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { patch } from '../../api';
import { useAction, useApi, useTitle } from '../../hooks';
import { plural } from '../../format';
import { Button, Empty, Field, Load, PageHeader, Pagination, Status, Table } from '../../components/ui';

export default function Students() {
  useTitle('Students');
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const page = params.get('page') || '1';
  const [text, setText] = useState(search);
  const state = useApi(`/admin/students?limit=15&page=${page}&search=${encodeURIComponent(search)}`);
  const [setFlag, busy] = useAction(async (id, feeDefaulter) => {
    const result = await patch(`/admin/students/${id}/defaulter`, { feeDefaulter });
    await state.reload(true);
    return result;
  });

  // Searches 300 ms after the last key, not on every key.
  useEffect(() => {
    if (text.trim() === search) return undefined;
    const timer = setTimeout(() => setParams(text.trim() ? { search: text.trim() } : {}, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [text, search, setParams]);

  return (
    <>
      <PageHeader art="people" title="Students">Search by name or roll number.</PageHeader>
      <div className="toolbar"><Field label="Find a student" type="search" name="search" value={text} placeholder="Ayesha or FA24-BCS…" spellCheck={false} onChange={(e) => setText(e.target.value)} /></div>
      <Load state={state} lines={10}>
        {({ students, pagination }) => (students.length ? (
          <>
            <p className="muted" style={{ marginBottom: '0.75rem' }} role="status">{plural(pagination.total, 'student')}</p>
            <Table caption="Students" rows={students} columns={[
              { label: 'Roll number', render: (s) => <strong className="nowrap" translate="no">{s.rollNumber}</strong> },
              { label: 'Name', render: (s) => <span>{s.name}<small>{s.email}</small></span> },
              { label: 'Semester', key: 'semester', align: 'right' },
              { label: 'Fee', render: (s) => (s.challanStatus ? <Status value={s.challanStatus} /> : 'No challan') },
              { label: 'Defaulter', render: (s) => (s.feeDefaulter ? <Status value="rejected">Defaulter</Status> : 'No') },
              { label: 'Action', hideLabel: true, align: 'right', render: (s) => <Button variant="secondary" busy={busy === s._id} onClick={() => setFlag(s._id, !s.feeDefaulter)} aria-label={`${s.feeDefaulter ? 'Clear defaulter mark of' : 'Mark as defaulter:'} ${s.name}`}>{s.feeDefaulter ? 'Clear mark' : 'Mark defaulter'}</Button> },
            ]} />
            <Pagination info={pagination} onPage={(p) => setParams({ ...(search && { search }), page: String(p) })} />
          </>
        ) : <Empty title="No student found">Check the spelling, or search for a part of the roll number.</Empty>)}
      </Load>
    </>
  );
}
