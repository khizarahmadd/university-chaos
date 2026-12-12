import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useTitle } from '../hooks';
import { dateTime, rupees } from '../format';
import { Button, Field, Notice, PageHeader, Skeleton } from '../components/ui';
import Layout from '../components/Layout';
import Scene, { Logo } from '../components/Scene';
import { Slip, Stamp } from '../components/Slip';

const ANSWERS = {
  GENUINE_PAID: { status: 'paid', stamp: 'Genuine', tone: 'ink', title: 'This challan is genuine and paid' },
  UNPAID: { status: 'generated', stamp: 'Unpaid', tone: 'red', title: 'This challan exists but has not been paid', help: 'Do not accept it as proof of payment.' },
  INVALID_CODE: { status: 'rejected', stamp: 'Invalid', tone: 'red', title: 'The verification code is wrong', help: 'Check the code for typing mistakes. If it is still wrong, do not accept the challan.' },
  REJECTED: { status: 'rejected', stamp: 'Rejected', tone: 'red', title: 'The university rejected this challan', help: 'Do not accept it. The student should contact the fee office.' },
  NOT_FOUND: { status: 'rejected', stamp: 'Fake', tone: 'red', title: 'No challan has this number', help: 'Check the number for typing mistakes. If it is correct, the challan is fake.' },
};

export default function Verify() {
  useTitle('Verify a challan');
  const { user, status } = useAuth();
  const [params, setParams] = useSearchParams();
  const number = params.get('number') || '';
  const code = params.get('code') || '';
  const [state, setState] = useState({});
  const [missing, setMissing] = useState(false);
  const request = useRef(0);

  // The URL holds the question, so the QR code on a challan opens the answer directly.
  const check = useCallback(async () => {
    const id = ++request.current;
    if (!number) return setState({});
    setState({ loading: true });
    try {
      const { data } = await api(`/fees/verify/${encodeURIComponent(number)}?code=${encodeURIComponent(code)}`);
      if (id === request.current) setState({ data });
    } catch (err) {
      if (id === request.current) setState({ error: err.message });
    }
    return undefined;
  }, [number, code]);
  useEffect(() => { check(); }, [check]);

  function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const next = { number: form.number.trim().toUpperCase(), code: form.code.trim().toUpperCase() };
    setMissing(!next.number);
    if (!next.number) return e.currentTarget.elements.number.focus();
    if (next.number === number && next.code === code) return check();
    return setParams(next);
  }

  const answer = state.data && ANSWERS[state.data.result];
  const d = state.data;
  const intro = 'Type the number and the code printed on the challan.';
  const Body = user ? 'div' : 'main';
  const body = (
    <Body className="verify-body">
      <div className="entry frame">
        {!user && <><Logo /><h1>Verify a fee</h1><p>{intro}</p></>}
        <form onSubmit={submit} key={`${number}|${code}`} noValidate>
          <Field label="Challan number" name="number" defaultValue={number} spellCheck={false} autoCapitalize="characters" placeholder="CH-2027S-00001…" error={missing && 'Enter the challan number'} />
          <Field label="Verification code" name="code" defaultValue={code} spellCheck={false} autoCapitalize="characters" maxLength={20} placeholder="8 characters…" hint="An unpaid challan has no code. Leave it empty." />
          <Button type="submit" busy={state.loading}>Check challan</Button>
        </form>
      </div>
      <div className="verify-answer" aria-live="polite">
        {state.loading && <Skeleton lines={5} />}
        {state.error && <Notice tone="danger" title="The check did not work" action={<Button variant="secondary" onClick={check}>Try again</Button>}>{state.error}</Notice>}
        {answer && (
          <>
            <h2>{answer.title}</h2>
            {answer.help && <p>{answer.help}</p>}
            <Slip
              key={`${number}|${code}`}
              status={answer.status} title="Fee challan" number={d.challanNumber}
              stamp={<Stamp tone={answer.tone} animate delay={0.15}>{answer.stamp}</Stamp>}
              rows={d.genuine ? [
                ['Student', d.studentName], ['Roll number', d.rollNumber], ['Term', `${d.term}, semester ${d.semester}`],
                ['Amount', <strong className="amount">{rupees(d.amount)}</strong>], ['Paid on', dateTime(d.paidAt)],
              ] : [['Student', 'Hidden'], ['Amount', 'Hidden'], ['Payment', answer.status === 'generated' ? 'Not received' : 'Not confirmed']]}
            />
          </>
        )}
        {!state.loading && !state.error && !answer && (
          <Slip status="blank" title="Fee challan" number="CH-" rows={[['Student', ' '], ['Term', ' '], ['Amount', ' '], ['Paid on', ' ']]} label="The result will appear here" />
        )}
      </div>
    </Body>
  );

  if (status === 'loading') return <main className="message-page"><Skeleton /></main>;
  // Inside the portal the side menu stays, so the way back is always visible.
  if (user) return <Layout><PageHeader title="Verify a challan" art="verify">{intro}</PageHeader>{body}</Layout>;
  return <Scene>{body}</Scene>;
}
