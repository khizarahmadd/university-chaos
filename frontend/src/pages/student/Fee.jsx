import { useState } from 'react';
import { Link } from 'react-router-dom';
import { post } from '../../api';
import { useAuth } from '../../auth';
import { useAction, useApi, useTitle } from '../../hooks';
import { rupees } from '../../format';
import { Button, Confirm, Empty, Load, Notice, PageHeader } from '../../components/ui';
import { ChallanSlip } from '../../components/Slip';

export default function Fee() {
  useTitle('Fee and challan');
  const { user } = useAuth();
  const state = useApi('/fees/my-challan');
  const [confirming, setConfirming] = useState(false);
  const [justPaid, setJustPaid] = useState(false);
  const [pay, paying, payError] = useAction(async (id) => {
    const result = await post(`/fees/pay/${id}`);
    setJustPaid(!result.data.alreadyPaid);
    setConfirming(false);
    await state.reload(true);
    return result;
  }, { inline: true });

  if (state.error?.status === 404) {
    return (
      <>
        <PageHeader art="fee" title="Fee and challan" />
        <Empty title="No challan yet">The fee office has not issued a challan for you. Contact them to get one.</Empty>
      </>
    );
  }

  return (
    <>
      <PageHeader art="fee"
        title="Fee and challan"
        actions={state.data?.challan.status === 'paid' && <Button variant="secondary" onClick={() => window.print()}>Print or save as PDF</Button>}
      >
        Your fee slip for this term.
      </PageHeader>
      <Load state={state} lines={7}>
        {({ challan }) => (
          <div className="stack">
            <ChallanSlip challan={challan} user={user} justPaid={justPaid} />
            {challan.status === 'generated' && (
              <div><Button onClick={() => setConfirming(true)}>Pay {rupees(challan.amount)}</Button></div>
            )}
            {challan.status === 'paid' && !user.feeDefaulter && (
              <p className="no-print">Your fee is clear. You can now <Link to="/registration">register for courses</Link>.</p>
            )}
            {challan.status === 'paid' && user.feeDefaulter && (
              <Notice tone="warn" title="You still have older dues">You are marked as a fee defaulter. Contact the fee office to clear this before you register.</Notice>
            )}
            {challan.status === 'rejected' && (
              <Notice tone="danger" title="This challan was rejected">It cannot be paid or used. Contact the fee office for a new one.</Notice>
            )}
            {confirming && (
              <Confirm title="Pay this challan?" confirmLabel={`Pay ${rupees(challan.amount)}`} busy={!!paying} onConfirm={() => pay(challan._id)} onClose={() => setConfirming(false)}>
                <p>This is a simulated payment. No real money is used, and no card details are needed.</p>
                {payError && <Notice tone="danger">{payError}</Notice>}
              </Confirm>
            )}
          </div>
        )}
      </Load>
    </>
  );
}
