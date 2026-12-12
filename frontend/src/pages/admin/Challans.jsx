import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { patch, post } from '../../api';
import { useAction, useApi, useTitle } from '../../hooks';
import { dateTime, day, rupees } from '../../format';
import { Button, Confirm, Empty, Field, Load, Modal, Notice, PageHeader, Pagination, Status, Table } from '../../components/ui';

const FILTERS = [['', 'All'], ['paid', 'Paid'], ['generated', 'Unpaid'], ['rejected', 'Rejected']];

export default function Challans() {
  useTitle('Challans');
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = params.get('page') || '1';
  const state = useApi(`/admin/challans?limit=15&page=${page}${status ? `&status=${status}` : ''}`);
  const [rejecting, setRejecting] = useState(null);
  const [issuing, setIssuing] = useState(false);
  const [reject, rejectBusy, rejectError] = useAction(async (id) => {
    const result = await patch(`/admin/challans/${id}/reject`);
    setRejecting(null);
    state.reload(true);
    return result;
  }, { inline: true });
  const [issue, issueBusy, issueError] = useAction(async (body) => {
    const result = await post('/admin/challans', body);
    setIssuing(false);
    state.reload(true);
    return { message: `${result.data.challan.challanNumber} issued` };
  }, { inline: true });
  const go = (next) => setParams(Object.fromEntries(Object.entries({ status, page, ...next }).filter(([, v]) => v && v !== '1')));

  return (
    <>
      <PageHeader art="fee" title="Challans" actions={<Button onClick={() => setIssuing(true)}>Issue challan</Button>}>One active challan per student and term.</PageHeader>
      <div className="tabs" role="group" aria-label="Filter by status">
        {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => go({ status: value, page: '' })}>{label}</button>)}
      </div>
      <Load state={state} lines={10}>
        {({ challans, pagination }) => (challans.length ? (
          <>
            <Table caption="Challans" rows={challans} columns={[
              { label: 'Challan', render: (c) => <strong className="nowrap" translate="no">{c.challanNumber}</strong> },
              { label: 'Student', render: (c) => <span>{c.studentName}<small translate="no">{c.rollNumber}</small></span> },
              { label: 'Amount', align: 'right', render: (c) => rupees(c.amount) },
              { label: 'Due', render: (c) => <span className="nowrap">{day(c.dueDate)}</span> },
              { label: 'Status', render: (c) => <span><Status value={c.status} />{c.status === 'paid' && <small>{dateTime(c.paidAt)}</small>}</span> },
              { label: 'Action', hideLabel: true, align: 'right', render: (c) => c.status !== 'rejected' && <Button variant="quiet-danger" onClick={() => setRejecting(c)} aria-label={`Reject ${c.challanNumber}`}>Reject</Button> },
            ]} />
            <Pagination info={pagination} onPage={(p) => go({ page: String(p) })} />
          </>
        ) : <Empty title="No challans here">Choose another status.</Empty>)}
      </Load>
      {rejecting && (
        <Confirm danger title={`Reject ${rejecting.challanNumber}?`} confirmLabel="Reject challan" busy={!!rejectBusy} onConfirm={() => reject(rejecting._id)} onClose={() => setRejecting(null)}>
          <p>{rejecting.studentName} will not be able to register or take exams, and the Verify page will show this challan as rejected. This cannot be undone, but you can issue a new challan.</p>
          {rejectError && <Notice tone="danger">{rejectError}</Notice>}
        </Confirm>
      )}
      {issuing && (
        <Modal title="Issue a challan" onClose={() => setIssuing(false)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            issue({ rollNumber: f.rollNumber, amount: Number(f.amount), dueDate: f.dueDate });
          }}>
            <div className="modal-body">
              {issueError && <Notice tone="danger">{issueError}</Notice>}
              <p>Use this after a challan was rejected. The challan number is created automatically.</p>
              <div className="form-grid">
                <Field className="span" label="Roll number" name="rollNumber" required spellCheck={false} placeholder="FA24-BCS-001…" />
                <Field label="Amount in rupees" name="amount" type="number" min="1" max="10000000" required />
                <Field label="Due date" name="dueDate" type="date" required />
              </div>
            </div>
            <footer>
              <Button variant="secondary" onClick={() => setIssuing(false)}>Cancel</Button>
              <Button type="submit" busy={!!issueBusy}>Issue challan</Button>
            </footer>
          </form>
        </Modal>
      )}
    </>
  );
}
