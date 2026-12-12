import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { patch, post } from '../../api';
import { useApi, useTitle } from '../../hooks';
import { plural } from '../../format';
import { Button, Confirm, Empty, Load, Notice, PageHeader } from '../../components/ui';

const SUBMIT_EARLY_MS = 1500; // submit just before the deadline, so the answers arrive in time

// Saves every answer on the server. Only one save runs at a time and the newest
// answers always win, so a slow connection cannot overwrite a later choice.
function useAutosave(examId, onTimeOver) {
  const [saveState, setSaveState] = useState('saved'); // saved | saving | failed
  const pending = useRef(null);
  const running = useRef(false);
  const timer = useRef(null);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (running.current || !pending.current) return;
    running.current = true;
    const answers = pending.current;
    pending.current = null;
    setSaveState('saving');
    try {
      await patch(`/exams/${examId}/answers`, { answers });
      running.current = false;
      if (pending.current) flush();
      else setSaveState('saved');
    } catch (err) {
      running.current = false;
      if (err.status === 409) return onTimeOver(err.message);
      pending.current = pending.current || answers;
      setSaveState('failed');
      timer.current = setTimeout(flush, 3000); // try again until it works
    }
    return undefined;
  }, [examId, onTimeOver]);

  useEffect(() => () => clearTimeout(timer.current), []);
  const save = useCallback((answers) => {
    pending.current = answers;
    flush();
  }, [flush]);
  const stop = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = null;
  }, []);
  return { saveState, save, stop };
}

function useSecondsLeft(attempt) {
  // The browser clock may be wrong, so the difference to the server clock is used.
  const [clockDifference] = useState(() => Date.parse(attempt.serverTime) - Date.now());
  const left = useCallback(() => Date.parse(attempt.deadline) - (Date.now() + clockDifference), [attempt.deadline, clockDifference]);
  const [ms, setMs] = useState(left);
  useEffect(() => {
    const timer = setInterval(() => setMs(left()), 250);
    return () => clearInterval(timer);
  }, [left]);
  return ms;
}

const asClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function Paper({ attempt, onDone }) {
  const { exam, questions } = attempt;
  const [answers, setAnswers] = useState(attempt.answers);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const submitted = useRef(false);
  const { saveState, save, stop } = useAutosave(exam._id, useCallback((message) => onDone({ late: true, message }), [onDone]));
  const ms = useSecondsLeft(attempt);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setError(null);
    stop();
    try {
      const { data, message } = await post(`/exams/${exam._id}/submit`, { answers });
      onDone({ ...data, message });
    } catch (err) {
      if (err.status === 409) return onDone({ late: true, message: err.message });
      submitted.current = false;
      setSubmitting(false);
      setConfirming(false);
      setError(err.message);
      save(answers);
    }
    return undefined;
  }, [answers, exam._id, onDone, save, stop]);

  const timeOver = ms <= SUBMIT_EARLY_MS;
  useEffect(() => { if (timeOver) submit(); }, [timeOver, submit]);

  function choose(question, option) {
    const next = answers.map((a, i) => (i === question ? option : a));
    setAnswers(next);
    save(next);
  }

  const answered = answers.filter((a) => a !== null).length;
  const open = questions.length - answered;
  const minutes = Math.ceil(ms / 60000);
  return (
    <>
      <PageHeader art="clock" title={exam.title}><span translate="no">{exam.courseCode}</span>, {plural(exam.totalMarks, 'mark')}</PageHeader>
      <div className="exam-bar" data-low={ms < 60000 || undefined}>
        <span className="timer" role="timer" aria-label="Time left">{asClock(ms)}</span>
        <span className="sr-only" aria-live="assertive">{minutes === 5 ? '5 minutes left' : minutes === 1 ? '1 minute left' : ''}</span>
        <span>{answered} of {questions.length} answered</span>
        <span role="status">{{ saved: 'All answers saved', saving: 'Saving…', failed: 'Not saved, trying again…' }[saveState]}</span>
        <Button variant="secondary" style={{ color: 'var(--ink)' }} busy={submitting} onClick={() => setConfirming(true)}>Submit exam</Button>
      </div>
      {error && <Notice tone="danger" title="Your exam was not submitted">{error} {timeOver ? 'Trying again…' : 'Your time is still running.'}</Notice>}
      {questions.map((q) => (
        <fieldset key={q.index} className="question" disabled={submitting}>
          <legend>{q.index + 1}. {q.question}<small>{plural(q.marks, 'mark')}</small></legend>
          {q.options.map((text, i) => (
            <label key={i} className="option">
              <input type="radio" name={`question-${q.index}`} checked={answers[q.index] === i} onChange={() => choose(q.index, i)} />
              <span>{text}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <Button busy={submitting} onClick={() => setConfirming(true)}>Submit exam</Button>
      {confirming && (
        <Confirm title="Submit the exam?" confirmLabel="Submit exam" busy={submitting} onConfirm={submit} onClose={() => setConfirming(false)}>
          <p>{open > 0 ? `${plural(open, 'question')} ${open === 1 ? 'is' : 'are'} not answered. ` : 'You answered every question. '}You cannot change your answers after this.</p>
        </Confirm>
      )}
    </>
  );
}

export default function TakeExam() {
  useTitle('Exam');
  const { id } = useParams();
  const list = useApi('/exams/my');
  const [attempt, setAttempt] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const exam = list.data?.exams.find((e) => String(e._id) === id);

  const start = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      setAttempt((await post(`/exams/${id}/start`)).data);
    } catch (err) {
      setError(err.message);
    }
    setStarting(false);
  }, [id]);

  // After a page refresh the running attempt opens again by itself, with the
  // saved answers and the same deadline.
  const resume = exam?.attemptStatus === 'in-progress' && exam.canStart;
  useEffect(() => { if (resume) start(); }, [resume, start]);

  if (done) {
    return (
      <div className="message-page">
        <h1>{done.late ? 'Your time is over' : 'Exam submitted'}</h1>
        <p>{done.message}</p>
        {done.score !== null && done.score !== undefined && <p><strong>{done.score} of {done.totalMarks} marks</strong></p>}
        <Link className="button" data-variant="primary" to="/exams">Back to exams</Link>
      </div>
    );
  }
  if (attempt) return <Paper attempt={attempt} onDone={setDone} />;

  return (
    <Load state={list}>
      {({ reason }) => {
        if (!exam) return <Empty title="You cannot open this exam">You are not registered in its course. <Link to="/exams">See your exams</Link></Empty>;
        return (
          <>
            <PageHeader art="clock" title={exam.title}><span translate="no">{exam.courseCode}</span>, {exam.courseTitle}</PageHeader>
            <div className="stack">
              {error && <Notice tone="danger" title="The exam did not start">{error}</Notice>}
              {exam.canStart ? (
                <>
                  <ul>
                    <li>You have {plural(exam.durationMinutes, 'minute')} for {plural(exam.questionCount, 'question')}.</li>
                    <li>The time starts when you press the button, and it does not stop.</li>
                    <li>Every answer is saved at once. If the page closes, open it again and continue.</li>
                    <li>You can take this exam only once.</li>
                  </ul>
                  <div><Button busy={starting || resume} onClick={start}>{resume ? 'Opening your exam…' : 'Start exam'}</Button></div>
                </>
              ) : (
                <Empty title={exam.attempted ? 'You have already taken this exam' : 'This exam cannot be started'}>
                  {!exam.attempted && (reason || { upcoming: 'It is not open yet.', closed: 'It is closed.' }[exam.windowStatus])} <Link to="/exams">See your exams</Link>
                </Empty>
              )}
            </div>
          </>
        );
      }}
    </Load>
  );
}
